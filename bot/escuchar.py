# -*- coding: utf-8 -*-
"""LAS LLAVES, DETECTADAS SOLAS EN LOS CANALES DE DISCORD.

    python bot/escuchar.py            que encontro, sin escribir nada
    python bot/escuchar.py --detalle  ademas, la llave parseada
    python bot/escuchar.py --dirigido solo los canales ya conocidos
    python bot/escuchar.py --auto     el self-check del detector

⚠️ DOS CADENCIAS, Y ESO ES LO QUE HACE QUE ENTRE UN CICLO POR HORA.
Medido el 21/09/2026, las dos corridas seguidas:

    completo   45,5 s   130 canales   1.710 mensajes   25 llaves
    dirigido    0,6 s     2 canales      36 mensajes   25 llaves

**Las mismas 25**, en el 1,3 % del tiempo. Corriendo cada hora eso es la
diferencia entre ~720 min/mes y ~6, de los 2.000 que da Actions. El
dirigido no reemplaza al completo: sin el completo, un servidor nuevo
—o un canal nuevo en uno viejo— **no se descubre jamas**, y eso no
falla. Ver `conocidos()`.

🔴 POR QUE NO SE CONFIGURA NADA NI SE LE PIDE UN COMANDO A NADIE.

Dlx, 21/09/2026: *«te dije que todo deberia ser automatizado no?»*. La
version anterior de esta idea pedia una de dos cosas: que cada servidor
declarara su canal de llaves, o que el organizador escribiera `/cargar`.
Las dos son manuales y las dos sobran.

**Una llave se reconoce por su contenido, no por donde esta.** Medido el
21/09/2026 sobre **129 canales y 1.728 mensajes** de los cuatro
servidores donde esta el bot:

    mensajes que dan LLAVE     28  (1,6 %)
      FFA      ✦🔐︱llaves      21 de 25
      LIVONIA  『🔐』𝑳𝑳𝑨𝑽𝑬𝑺       7 de 11

**Cero falsos positivos en los otros 127 canales** — charla, staff,
anuncios, bots. Y el caso que cierra la discusion: buscar canales *por
nombre* decia que LIVONIA no tenia ninguno, porque el suyo se llama
`𝑳𝑳𝑨𝑽𝑬𝑺` en unicode estilizado. El contenido lo encontro igual, en un
servidor que nadie configuro.

⚠️ **LA FIRMA SON DOS CONDICIONES, NO UNA.** Con solo «dice OCTAVOS»
entra cualquier charla que mencione la palabra; con solo «tiene lineas
con vs» entra cualquiera que escriba «yo vs vos». Dos rondas distintas
**y** dos lineas de batalla es lo que da 1,6 % en vez de ruido.

COMO SALE EL GANADOR
--------------------
Dlx: *«Octavos: A vs B. Cuartos: B vs C. ¿Quien gano en octavos? Es
simple no?»*. Exacto: **quien aparece en la ronda siguiente gano en la
anterior**. Medido sobre 100 mensajes reales de #llaves:

    un solo ganador, por la ronda siguiente    421  (63 %)
    la final, por la linea CAMPEON:             66  (10 %)
    ── resuelto                                487  (73 %)

    no aparece nadie de esa batalla             61
    pasan DOS o mas (no hay «un» ganador)       28
    ultima ronda y sin campeon                  91

De las batallas que **tienen** ronda siguiente, el **83 %** deja un solo
ganador. Lo que no cierra va a `Pendientes`, nunca a una suposicion:
puntos equivocados no se ven y se propagan al ranking, al rango y a las
cuatro cartas.

🔴 **Y ESA REGLA ESTABA ESCRITA Y ROTA.** La rama de la linea CAMPEON
hacia `_parecido(camp, b) or camp`, o sea que cuando el texto capturado
no enganchaba con nadie **devolvia el texto crudo como ganador**.
Medido el 21/09/2026 sobre las 25 llaves vivas: **8 de 202 batallas**
salian con un ganador que no peleo — `'DEL TORNEO ``🏆``'`,
`'__** <@1345962362615894027>…'`, `'GEOKA 🇦🇷 + CYK 🇦🇷 + AGUS 🇦🇷'`. Eso
no es un hueco, es peor: es una suposicion disfrazada de dato.

    antes              176 de 202 «resueltas»  — 8 de ellas inventadas
    sin inventar       168 de 202 resueltas    — 0 inventadas
    + el padron        170 de 202              — 0
    + equipo=conjunto  172 de 202              — 0
    + el renglon abajo 174 de 202  (86 %)      — 0

⚠️ **LA MENCION SI SE RESUELVE, Y NO CON EL TEXTO.** Tres finales dicen
`CAMPEON: <@979878316846768139>` mientras los competidores van por
nombre; `norm()` borra la mencion entera, asi que no se parece a nadie.
El padron tiene **498 Discord ID**, o sea que el ID *es* un nombre:
`resolver(..., ids=...)` recupera 2 de los 3 — y son **finales**, o sea
el campeon de dos eventos, el resultado que mas puntos vale.

⚠️ **SE SIGUE EXIGIENDO QUE EL NOMBRE SALGA DE LA BATALLA.** El padron
tiene un ID repetido —`979878316846768139` figura como Oasis y como
Fullylo4ded— asi que `ids` es una **lista** y el que decide no es el
orden de lectura sino cual de los dos peleo.

La que queda sin resolver es el campeon que es un **equipo** de tres, y
va a `Pendientes` con su motivo.

⚠️ **Y UN EQUIPO ES UN CONJUNTO, NO UNA CADENA.** `makma+lilñaño` en
octavos y `lil ñaño+makma` en semis son los mismos dos; comparados
enteros no se parecen y el ganador se perdia. Con igualdad **exacta de
conjuntos** —no parecido— entran 2 mas. Aflojar eso seria volver al
ganador inventado por otro camino, asi que un integrante suelto NO
alcanza: `A+B` no gana porque `A+Z` este en la ronda siguiente.

⚠️ **Y EL A/B SE HACE CONTRA UNA COPIA, NO CONTRA DISCORD.** Dos
mediciones con media hora de diferencia dieron **202 y 187** batallas
sin que cambiara el codigo. **La causa quedo sin identificar**: se
comprobo despues que `resolver()` devuelve exactamente una entrada por
batalla, y que en una hora los 25 mensajes no cambiaron ni un
caracter. O sea que la explicacion facil —«se editan»— no se verifico.
Lo que si quedo claro es la regla: comparando dos versiones del codigo
contra el vivo se miden **las dos cosas a la vez** y no se sabe cual
se movio. Las mediciones de arriba son todas contra una misma copia
guardada.

⚠️ **Y LA MODALIDAD SALE DE LA LLAVE, NO DEL ANUNCIO.** Llegue a decir
que hacia falta leer el `MODALIDAD:` del canal de eventos para aplicar
la regla de Dlx —los duelos solo cuentan en 1v1—. No hace falta: la
linea se describe sola. Medido: 351 batallas de 2, 81 de 3, 59 de 4, 15
de 5. Dos nombres es 1v1; tres o mas, no. Ademas el anuncio estructurado
resulto ser **un organizador de un servidor**, asi que depender de el
habria sido depender del banco de pruebas.
"""
import collections
import contextlib
import datetime
import difflib
import io
import json
import os
import re
import sys
import time
import unicodedata

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, SCR)
sys.path.insert(0, BASE)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

import requests                                          # noqa: E402

# ⚠️ EL ORDEN ES LO QUE DEFINE «LA RONDA SIGUIENTE», asi que no es una
# lista decorativa: si `SEMIFINALES` quedara antes que `CUARTOS`, el
# ganador se buscaria en la ronda equivocada y saldrian ganadores dados
# vuelta sin un solo error.
ORDEN = ['FILTROS', 'CLASIFICATORIAS', 'PRELIMINARES', 'DIECISEISAVOS',
         'OCTAVOS',
         'CUARTOS', 'SEMIFINALES', 'LLAVE DE GANADORES', 'LLAVE DE PERDEDORES',
         'TERCER LUGAR', 'FINAL']
#: la ronda de antes, para la primera que viene sin título (`_rondas_crudas()`)
RONDA_ANTERIOR = {'OCTAVOS': 'DIECISEISAVOS', 'CUARTOS': 'OCTAVOS', 'SEMIFINALES': 'CUARTOS', 'FINAL': 'SEMIFINALES'}
# 🔴 Y EL PLURAL CON ESPACIO: Urban Freestyle escribe `-SEMI FINALES-` (COMPE
# DEL VACILE #1, 28/09/2026). La ronda se leía con ese nombre, fuera de
# `ORDEN`, y el motor no le encontraba valor en la escala: los que perdían la
# semi cobraban 0.
ALIAS = {'CLASIFICATORIA': 'CLASIFICATORIAS', 'CUARTOS DE FINAL': 'CUARTOS',
         'FILTRO': 'FILTROS',
         'SEMI - FINAL': 'SEMIFINALES', 'SEMI-FINAL': 'SEMIFINALES',
         'SEMI FINAL': 'SEMIFINALES', 'SEMIFINAL': 'SEMIFINALES',
         'SEMI - FINALES': 'SEMIFINALES', 'SEMI-FINALES': 'SEMIFINALES',
         'SEMI FINALES': 'SEMIFINALES',
         'SEMIS': 'SEMIFINALES', 'SEMI': 'SEMIFINALES',
         'GRAN FINAL': 'FINAL',
         # 🔢 y en singular: «CUARTO DE FINAL» se leía FINAL (ver `RONDA_NUMERO`)
         'CUARTO DE FINAL': 'CUARTOS', 'OCTAVO DE FINAL': 'OCTAVOS'}

# 🔑 DOBLE ELIMINACIÓN. Dlx, 07/10/2026, con la plantilla de 8 de PLEXKITS: *«haz que el bot reconozca este tipo de
# llaves y formato»*, y a las preguntas: el puesto «por dónde cae» y las batallas de las dos llaves cuentan como duelos.
# Hay dos llaves —la de GANADORES y la de PERDEDORES— y la GRAN FINAL: el que pierde en la de ganadores baja a la de
# perdedores, y el que pierde ahí queda afuera. O sea que el que pierde TAMBIÉN sigue, y «el que pasó» deja de decir
# quién ganó: ver `_resolver_doble()`. Lo que paga cada uno lo decide `sheet/motor.py` (`lugares_doble()`).
# ⚠️ SÓLO CON «LLAVE/BRACKET DE» O «WINNER/LOSER BRACKET»: «GANADORES» suelto es una palabra de cualquier llave
# («los ganadores pasan a semis»), y como encabezado partiría una llave común en dos.
DOBLE_G, DOBLE_P = 'LLAVE DE GANADORES', 'LLAVE DE PERDEDORES'


def _doble(e):
    """El nombre de la ronda, con las dos llaves de la doble eliminación en el suyo."""
    if re.search(r'GANADOR|WINNER|UPPER', e or ''):
        return DOBLE_G
    if re.search(r'PERDEDOR|LOSER|LOST|LOWER', e or ''):
        return DOBLE_P
    return e


# 🔑 EL CYPHER CON BATALLAS ES LA FASE PREVIA, como los filtros: POESÍA CRUDA
# (Urban Freestyle, 01/10/2026) escribe `[ CYPHER ]` y abajo grupos de tres
# —`⌞A⌝ vs. ⌞B⌝ vs. ⌞C⌝`— antes de los cuartos. Sin ser ronda, esos grupos
# caían antes del primer encabezado y se tiraban: en vivo la página no tenía
# nada que mostrar, y al cargarse los que cayeron ahí quedaban sin puntos.
#
# ⚠️ SÓLO EL ENCABEZADO SOLO, NO LA PALABRA: «CYPHER KINGS VOL 2» es el nombre de
# un evento y su llave cuenta (§14.2); con `CYPHER` en `RONDA` el título pasaba
# a ser la fase previa y `fase_sin_batallas()` descartaba el evento entero. Y el
# cypher SIN batallas sigue siendo lo que era: la nave de funa (`funa_de()`) o la
# fase que la guía descarta (§12).
CYPHER_ENC = re.compile(r'^[\W_]*(?:(?:fase|ronda)\s+(?:de\s+)?)?c[iy]pher[\W_]*$', re.I)

# 🔴 `FINAL(?:ES)?` Y NO `FINALES?`. El patron decia `SEMI…FINALES?`, o sea
# «FINALE» con la S opcional: la E era obligatoria. `SEMIFINALES` y `SEMI -
# FINAL` andaban por otros caminos (la segunda por `SEMIS?`), pero una llave
# que escribiera `[SEMIFINAL]` a secas no tenia encabezado y su semi se
# sumaba a la ronda anterior. Encontrado el 24/09/2026 probando el caso.
#
# ⚠️ Y `FILTROS` ES UNA RONDA. La guia de formatos de Dlx (§3.6) dice que
# aparece en ~18 de 78 eventos; sin esto sus batallas quedaban antes del
# primer encabezado reconocido y se tiraban enteras.
#
# 🔢 «8VOS DE FINAL» NO ES LA FINAL (#562 FMS ZZZ, LKR, 02/11/2026). `RONDA` conocía «OCTAVOS» y «CUARTOS DE FINAL» con
# letras; escrito con el número —«8vos de Final», «4tos», «16avos», «1/8 de final»— lo único que encontraba era el
# «FINAL» del final del renglón, y cada ronda de la llave pasaba a ser una final. En el #562 el ciclo leyó UNA ronda
# «Final» con 8 batallas, una con ganador, y la cargó: Calíz cobró campeón (10.000) por ganar una batalla de primera
# ronda, y Leonart subcampeón (3.750). Su texto ya no existe —se borró de Discord antes de la corrida siguiente—, así
# que es la causa probable y no la comprobada; la forma sí está en el caché del lector: FMS DAY de FDS (26 y
# 27/04/2026) titula «## 8vos de Final :» y «## 4tos de Final :»: el 26 se leía FINAL ×8, FINAL ×2 y la semi, y
# el 27, FINAL ×3 y la semi. El freno de después, por si otra forma lo vuelve a hacer, es
# `llaves_a_entrada.tiene_campeon()`.
# ⚠️ LA FRACCIÓN, SÓLO CON «FINAL» DETRÁS: «RAP EXHIBITION 1/8» (Snake Rap, 22/09/2026) es la edición 1 de 8, no los
# octavos. Y EL ORDINAL, SÓLO EN PLURAL: «4to lugar» es el podio (`CUARTO`) y «3ERO Y 4TO», el tercer puesto
# (`TERCER_ENC`). El singular con letras va sólo con «DE FINAL» («CUARTO DE FINAL»), que es lo que hoy se leía FINAL.
# El nombre de la ronda lo da `nombre_de_ronda()`.
RONDA_NUMERO = (r'(?:16|8)\s*-?\s*A?VOS|4\s*-?\s*TOS|1\s*/\s*(?:16|8|4|2)\s*(?:DE\s+)?FINAL(?:ES)?|'
                r'(?:OCTAVO|CUARTO)\s+DE\s+FINAL')
RONDA = re.compile(
    r'\b((?:LLAVES?|BRACKETS?|CUADROS?|LADOS?)\s+DE\s+(?:LOS\s+)?(?:GANADORES|PERDEDORES)|'
    # 🔑 COMO LO ESCRIBE FFA (Doble Eliminación Vol. 2, 07/10/2026): «Winner's Final», «Lost Bracket 1st round»,
    # «Loser's Final». Sin esto «Winner's Final» se leía FINAL —la gran final— y la de perdedores no se veía
    r'(?:WINNER|LOSER)[\x27\u2019]?S?\s+FINAL|'
    r'(?:WINNERS?|LOSERS?|LOST|UPPER|LOWER)\s*-?\s*BRACKETS?|' + RONDA_NUMERO + '|'
    r'FILTROS?|CLASIFICATORIAS?|PRELIMINARES|DIECISEISAVOS|OCTAVOS|'
    r'CUARTOS(?:\s+DE\s+FINAL)?|SEMI\s*-?\s*FINAL(?:ES)?|SEMIS?|'
    r'TERCER\s+LUGAR|GRAN\s+FINAL|FINAL)\b', re.I)
#: 🔢 la ronda que dice el número: «8vos» y «1/8 de final» son octavos (`RONDA_NUMERO`)
_RONDA_DE_NUMERO = {'16': 'DIECISEISAVOS', '8': 'OCTAVOS', '4': 'CUARTOS', '2': 'SEMIFINALES'}


def nombre_de_ronda(e):
    """El nombre de la ronda —el de `ORDEN`, o el que traía— de lo que encontró `RONDA` (`m.group(1)`).

    🔢 Existe por `RONDA_NUMERO`: «8vos de Final» y «1 / 8 de final» se escriben de mil maneras y no entran en
    `ALIAS`, que busca el texto exacto. Los lectores que arman rondas pasan por acá —`_rondas_crudas()`,
    `llaves_de_veredictos()` y `llaves_a_entrada.fase_sin_batallas()`—, y la página por su gemela, `nombreDeRonda()` de
    `bot/paginas/llave_vivo.js`."""
    e = re.sub(r'\s+', ' ', str(e or '').upper()).strip()
    m = re.match(r'(?:1\s*/\s*)?(16|8|4|2)(?!\d)', e)
    if m:
        return _RONDA_DE_NUMERO[m.group(1)]
    return ALIAS.get(e, e)

# 🔑 EL «PLAY-OFF» DE FDS ES LA PREVIA, NO LOS OCTAVOS. GG SANGRERAP #6 (#529, 26/10/2026) abre con `PLAY - OFF | 4x4 -
# 4 entradas` y abajo dos batallas —Raizer vs Teo, Tokio vs giansito vs Miniboy— por dos lugares en los cuartos; los
# otros seis entraban directo. Sin título, esas dos batallas quedaban antes del primer encabezado, y la regla de la
# primera ronda sin título (`_rondas_crudas()`) las nombraba OCTAVOS porque comparten dos nombres con los cuartos: los
# seis que entraron directo salían «Walk-in 1» y cobraban la mitad (NXUZ 2.500, OKAM 1.750, y Vilca, Artezzy, CrisZJ
# y Leyenda 1.000 cada uno). En RANKED 2 (#632, 13/11/2026) el play-off es UNA batalla —SOSATR vs Nxuz vs Dios, y en
# #veredictos «# PLAY - OFF»—, así que ni eso: se tiraba, y SOSATR y Nxuz quedaban fuera del evento.
# ⚠️ NO VA EN `RONDA`, porque las ligas escriben PLAYOFFS para la fase final, después de la tabla, y ahí son los
# cuartos o las semis de verdad. Es la previa (`FILTROS`) SÓLO si es el primer bloque con título y tiene menos
# batallas que lugares tiene la ronda siguiente —la previa que no llena la siguiente, la misma prueba que hace
# `llaves_a_entrada.marcar_walkins()`—; si no, la línea se lee como antes, como si no fuera un título. Una ronda
# entera nunca pasa esa prueba: N batallas dejan N que pasan, y llenan N lugares.
# ⚠️ Y «REPECHAJE» NO ES ESTO: en la T1 es una ronda de segunda oportunidad —entre cuartos y semis (Shaoling Battles,
# FDS, 03/09), dentro de octavos (qcyo rapeen 17, FFA, 15/11)— o el nombre de un cupo («[REPECHAJE] VS [KRISH]», CEU).
PLAY_OFF = re.compile(r'^[\W_]*play\s*-?\s*offs?\b', re.I)

# ⚠️ CUATRO ESTILOS MEDIDOS, no inventados. Sobre 100 mensajes:
# `⌞x⌝` 52 %, nada reconocible 29 %, `[x]` 12 %, `vs` suelto 7 %.
# ⚠️ `{1,30}` Y NO `{2,30}`: HAY NOMBRES DE UNA LETRA. Nacio pidiendo dos
# caracteres y con datos reales no se notaba, porque los nombres de las
# llaves que mire eran largos. Lo destapo el self-check — y no es un caso
# inventado: **«7» es una persona de verdad**, tiene sus cartas en R2.
# 🔴 SIN LOS MARCOS ADENTRO: `⌞(.+?)⌝` pedía un carácter y, con el hueco
# vacío de la plantilla —`⌞⌝ 🆚 ⌞⌝`, las rondas que todavía no se jugaron—,
# la captura saltaba del primer ⌞ al siguiente ⌝ y daba un lado llamado
# «⌝ 🆚 ⌞». Es la fila rara de la captura de SEVEN STREET DUPLAS en vivo
# (Dlx, 27/09/2026).
# 🔴 Y UN `[x]` CON `+` ADENTRO ES UN EQUIPO, Y UN EQUIPO PUEDE SER LARGO. En el
# MULTIVERSE cada uno va solo o en equipo del tamaño que quiera —Dlx,
# 28/09/2026: *«puede haber 2v2, 1v3 o 8v1»*—, y `[A 🇦🇷 + B 🇨🇱 + … + H 🇺🇾]`
# pasa de 30: el lado se perdía y la línea se pegaba con la de abajo.
DELIMS = (re.compile(r'⌞([^⌞⌝]+?)⌝'),
          re.compile(r'\[([^\[\]\n]{1,30}|[^\[\]\n]*[+&][^\[\]\n]*)\]'))
# ⚠️ `:vsf:` TAMBIEN: hay llaves que mezclan el emoji `<:VSF:…>` con su
# shortcode en la MISMA linea (EL RAP FECHA 5, #349), y sin el segundo dos
# equipos quedaban pegados en uno de seis.
SEP = re.compile(r'🆚|<a?:VSF?:\d+>|:vsf?:|\bvs\.?\b', re.I)
#: `• Cruce 1:` / `• Semifinal 2:` al principio de una batalla: ver `nombres_de_linea()`
#: ⚠️ con la viñeta sola también: `traducir()` ya saca «Cruce 1:» y dejaba «• JULIX» como nombre
#: 🔑 y «Ganado #» / «Ganador:» delante del primero (MORTAL KOMBAT MAPACHE CUP, DDF, 11/10/2026: `• Ganado # 19🇲🇦 vs
#: CHOP🇭🇳` en la final, y `• Semifinal 2: # GROOMER🇧🇴 vs 19🇲🇦`): «Ganado # 19» era una persona. Sólo con `#` o `:` detrás,
#: para no comerse a alguien que se llame así
#: 🔑 Y CON UN EMOJI DELANTE, O EN SIGLA (19 CUP FUTCARD, DDF, 21 y 23/10/2026): `🟢 Batalla 2: Mco vs Miniboy`, `🔴 Semi 1:
#: CARLOS vs MINIBOY`, `🔹 C3: ISAC vs SHADOW`, `💥 SF2: ISAC vs MAKMA`. El ancla pedía una viñeta y el emoji no lo es, así
#: que «🟢 Batalla 2: Mco» y «🔹 C3: ISAC» entraron al ranking como personas: MCO perdió su evento, «ISAC» salió dos veces, y
#: Carlosss cobró la mitad del campeonato por «walk-in» (no era el «🟢 Batalla 1: Carlos» de cuartos).
#: (El emoji sin etiqueta, delante de un lado, lo saca `_sin_marcas()`.)
#: ⚠️ LO QUE PARECE EMOJI Y NO LO ES: las banderas (`🇨🇱 PANCHOK` es el país de alguien, y `🏴‍☠️` también), `🆚` (U+1F19A: es
#: el separador) y los marcos `⌞⌝` `❰❱`. Por eso son rangos y no «todo lo que no sea una letra».
#: ⚠️ LOS DOS PUNTOS PEGADOS A UN NOMBRE NO SON UNA ETIQUETA: `C4:Espana: vs D4` trae su bandera en shortcode (como el «tnr
#: :Espana:» de FFA, 11/10) y `C4: 🇦🇷 vs D4` no dejaría a nadie de ese lado. Y una sigla sin dos puntos (`C4 vs D4`, `M1 vs
#: X`, `g8 vs X`) es una persona: hay gente que se llama así
_EMOJI_ETIQUETA = '\u2190-\u21FF\u25A0-\u25FF\u2600-\u2767\u2776-\u27BF\u2B00-\u2BFF\uFE0F\u200D' \
                  '\U0001F000-\U0001F0FF\U0001F200-\U0001F3F2\U0001F3F5-\U0001FAFF'
_PALABRA_ETIQUETA = (r'cruce|batalla|duelo|combate|llave|match|partid[oa]|enfrentamiento|game|ronda|round|pelea|'
                     r'dieciseisavos?|octavos?(?:\s+de\s+final)?|cuartos?(?:\s+de\s+final)?|'
                     r'semi\s*-?\s*final(?:es)?|semis?|(?:gran\s+)?final(?:es)?')
_DESPUES_ETIQUETA = (r'[:：](?![^\s:：]+[:：])(?!\s*(?:[\U0001F1E6-\U0001F1FF]{2}\s*)?(?:vs\b|🆚|<a?:vsf?:))'
                     r'\s*(?:\*\*|__|~~)?\s*')
ETIQUETA_CRUCE = re.compile(r'^\s*(?:[•·▸➢]\s*|-\s+)*'
                            r'(?:(?:[' + _EMOJI_ETIQUETA + r']\s*|\*\*|__|~~|-?#{1,3}\s+|>\s*|\*\s+)*'
                            r'(?:(?:' + _PALABRA_ETIQUETA + r')\s*#?\s*\d*\s*|[a-z]{1,3}[ -]?\d{1,2})'
                            + _DESPUES_ETIQUETA + r')?'
                            r'(?:(?:ganad[oa]|ganador(?:a)?|gan[oó])\s*[#:]\s*)?(?:#\s+)?', re.I)
#: el «vs» al principio del renglón: `A` arriba y ` vs B` abajo. Ver `unir_continuadas()`
VS_ADELANTE = re.compile(r'^\s*(?:🆚|<a?:VSF?:\d+>|:vsf?:|vs\.?(?=\s|$))', re.I)
#: 🔑 el renglón que CUENTA algo de una batalla y no es una batalla: «MOMENTO DE LA NOCHE: AM vs Xclusivo», debajo del
#: podio de GALACTICOS DEL FREESTYLE VOL.15 (DDF, 02/11/2026). Se leía como una segunda final: un duelo que no existió
#: y una persona llamada «MOMENTO DE LA NOCHE: AM». ⚠️ Con su frase entera: «Batalla 1:» y «Final:» sí son una batalla
LINEA_DESTACADA = re.compile(r'^\W*(?:(?:momento|batalla|duelo|cruce|pelea|rima)\s+(?:de\s+la|del|de)\s+'
                             r'(?:noche|evento|torneo|fecha|jornada|competencia)'
                             r'|mejor(?:es)?\s+(?:batalla|duelo|cruce|momento|rima)s?)\b', re.I)
#: `[Nombre del equipo (A y B)]` -> `[A + B]`: ver `nombres_de_linea()`
EQUIPO_NOMBRADO = re.compile(r'([\[⌞])[^\[\]⌞⌝()+&\n]*\s\(([^()\[\]⌞⌝\n]+?(?:\s+(?:y|e)\s+|\s*[+&]\s*)'
                             r'[^()\[\]⌞⌝\n]+?)\)\s*([\]⌝])', re.I)

# 🔴 `[SUPLENTE]` ES UN CUPO VACIO, NO UNA PERSONA. Guía de formatos, Parte 2
# (§9.4): *«ALGORITMOS cuartos: … 𝐕𝐒 [SUPLENTE]. Eso es un cupo vacío → 0
# puntos y NO cuenta como participante. El rapero real avanza»*. Leído como
# nombre, `SUPLENTE` cobraba la ronda y sumaba uno al plantel —que es lo que
# elige la escala—.
VACIO = {'suplente'}

# 🔴 EL POKEMON: aparece en la llave y NO PELEÓ. Guía, Parte 2 (§9.7, §10.2 a
# §10.4): la marca es `(P)` o la palabra *pokemon* al lado del nombre. Esa
# aparición no paga, no da puesto —ni la medalla— y no entra al divisor del
# equipo; lo que ganó antes lo conserva ENTERO, porque no es un revivido.
POKEMON = re.compile(r'\(\s*(?:P|pok[eé]mon)\s*\)|\bpok[eé]mon\b', re.I)

# ⚠️ EL DRAFT: el ganador elige a un perdedor para su equipo (§11.1). Quien
# vuelve así cobra su eliminación Y su parte del equipo al 100 % (§9.1); el
# revivido cobra la mitad de su puesto final (§3.7). En la llave se ven
# igual —alguien que perdió y reaparece en un equipo—, así que lo único que
# los separa es que la llave diga que el formato es de draft.
# 🔑 Y LAS PANDILLAS SON UN DRAFT (Dlx, 14/10/2026, con la LA BELLA ARTE DE LA
# DESGRACIA VOL 6 PANDILLAS: «¿por qué hay revividos ahí? El formato de
# pandillas: si tú ganas, eliges a quien quieres llevarte… no es revivido, así
# es el formato»). La guía ya lo decía (§4.1, «drafteados de pandilla»), pero
# esto no miraba la palabra: Oasis, Zignos, Mr Still Ballin y Six salían
# «Revivido» y cobraban la mitad de su puesto. Sólo pesa dentro de un equipo
# (`marcar_revividos()`): quien vuelve SOLO sigue siendo un revivido
DRAFT = re.compile(r'draft|reclut|absorbid|pandilla', re.I)

# ⚠️ EL INVITADO DE HONOR entra en ronda avanzada y cobra el 100 % (§9.2):
# no es un walk-in.
INVITADO = re.compile(r'invitad[oa]', re.I)


def _sin_pokemon(lado):
    """El lado sin sus integrantes pokemon: `Ana + Beto (P)` -> `Ana`."""
    if not POKEMON.search(lado or ''):
        return lado
    return ' + '.join(x.strip() for x in re.split(r'[+,&]', lado)
                      if x.strip() and not POKEMON.search(x))


#: 🔤 LAS LETRAS DE FANTASÍA Y DE OTROS ALFABETOS viven en `bot/nombres.py` desde el 18/10/2026: son el escalón 1 del
#: reconocimiento de nombres de TODO el sistema, no sólo de las llaves (Dlx: «¿por qué no en general?»). Acá se
#: importan con los mismos nombres, así que todo lo que usaba `escuchar.plano()` sigue igual
from nombres import cual_de_dos as _cual_de_dos  # noqa: E402
from nombres import PARECIDAS, _ADORNOS, _NEGATIVAS, _PARECIDAS, _letra, _negativas, plano  # noqa: E402,F401


# ── los dialectos de los otros servidores ─────────────────────────────
#: un emoji propio que en el nombre dice VS: `<:VS1:…>`, `<:VS6:…>`. El
#: `<:VSF:…>` de FFA no: `SEP` ya lo lee, y su llave queda como vino.
#: 🔑 Y `versus` ENTERO: DIMENSIÓN DEL FREESTYLE (03/10/2026) separa con
#: `<:versus_:…>`, que no lleva «vs» adentro —v-e-r-s-u-s—. Sin esto sus
#: llaves no tenían ninguna batalla.
#: ⚠️ DESPUÉS DEL «VS», A LO SUMO UNA LETRA, CIFRAS O `_` (`VS1`, `VSr`, `versus_`): FVS (12/10/2026) titula con
#: `<:VSCUP:…>` —una copa— y `<:VSGlobalSeries:…>` —su serie—, y como separador el título «# FVS UNDER <:VSCUP:…>»
#: se pegaba a la primera batalla. Medido sobre las llaves del contrato: VSF, VS1, VS2, VS6 y versus_, todas entran
#: 🔴 …PERO «VERSUS» ES UNA PALABRA Y NO UNA SIGLA: después de ella va cualquier cosa (16/11/2026). DDF estrenó su canal
#: «⚔️『𝐋𝐋𝐀𝐕𝐄𝐒』» con la llave de Red Bull Batalla separada con `<:VERSUSbatalla:…>`, y como «batalla» son siete letras
#: no entraba: la llave no tenía ninguna batalla y no se leyó. «VS» sigue con su tope: `<:VSCUP:…>` es la copa de FVS
VS_PROPIO = re.compile(r'<a?:(?!VSF?:)(?:\w*?versus\w*|\w*?vs[a-z]?[\d_]*):\d+>', re.I)
#: 🏛️ EL MISMO EMOJI, ESCRITO COMO TEXTO: `:VSr:`. Es como le llega al bot un emoji de un servidor donde no
#: está —la RED BULL CREW de la ACADEMIA, 04/10/2026—. `:vs:` y `:vsf:` no: ya los lee `SEP`
VS_TEXTO = re.compile(r'(?<![<\w]):(?!vsf?:)(?:\w*?versus\w*|\w*?vs[a-z]?[\d_]*):(?!\d)', re.I)
#: y el podio igual: `:1erPuesto: <@…>`
PODIO_TEXTO = re.compile(r'(?<![<\w]):([123])[a-z\u00ba\u00b0]*_?puesto\w*:(?!\d)', re.I)
#: cualquier emoji propio del servidor
PROPIO = r'<a?:\w+:\d+>'
#: el negrito y el subrayado de Discord pegados a un marco
_MD = r'(?:\*\*|__)?'
#: 🐍 LOS MARCOS Y LOS «VS» QUE TODAVÍA NO SE VIERON, PERO SON LA MISMA IDEA (Dlx, 07/10/2026, después de que Snake Rap
#: escribiera `(< A >) ⚔️ (< B >)` y la llave no entrara: *«agrega también soporte para formatos similares q no han
#: sido agregados todavía»*). Un marco pasa a `⌞x⌝` sólo EN PAR, en la misma línea y con alguna letra o número
#: adentro; un «vs» cuenta sólo ENTRE DOS MARCOS, así que un adorno suelto no parte nada.
#: ⚠️ Afuera a propósito: `«»` (títulos: `«------•`), `｢｣` (FFA decora con `｢ <emoji> ｣`), ❌ (la nave de funa
#: marca así al eliminado) y 🔥 (adorno de línea: `🔥-------------🔥`). Atado a `llave_vivo.js` por `llaves_casos`
#: 🌲 y los de adorno (EL BOSQUE DE ARTEMISA, Snake Rap, 12/10/2026: `❰ VERC 🇨🇱 ❱ <:VS8:…> ❰ **ZIGNOS 🇩🇴** ❱`): sin
#: ellos los nombres entraban con el marco pegado. Van todos los pares de ese tipo, no sólo el que apareció
MARCOS_MAS = ('【】', '〔〕', '［］', '《》', '⟨⟩', '⟦⟧', '〖〗', '⦗⦘',
              '❰❱', '❮❯', '❬❭', '❨❩', '❪❫', '❲❳', '❴❵', '⟪⟫', '⟬⟭', '⟮⟯', '⦅⦆', '〘〙', '〚〛', '⸨⸩', '⁅⁆')
#: 🔑 EL VS ANIMADO Y CON SIGLA, EN LAS LÍNEAS SIN MARCOS (CH, VERSO ELITE VOL.1, 15/11/2026): `mats 🇺🇾<a:vsgif:…>
#: THO🇦🇷` en octavos y `MATS (RESPIRACIÓN) <a:VS_UL:…> GEOKA (EZE)` en la final. No entraban, así que quedaban cuartos
#: y semis, y el podio («PRIMER LUGAR», «SEGUNDO LUGAR») caía sobre las semis como si fueran la final.
#: ⚠️ SÓLO SIN MARCOS: entre dos marcos cualquier emoji ya separa, y ADENTRO de uno no (PANDILLAS VOL 2, también de CH:
#: `[ Seko Boy🇨🇴 <a:vsgif:…> Lamborguini 🇦🇷 - Makma 🇻🇪 ]` es un equipo con el emoji puesto por error)
VS_ANIMADO = re.compile(r'<a?:(?!VSF?:)\w*?vs(?:_?gif\w*|_[a-z]{1,4}\d*):\d+>', re.I)
_CON_MARCO = re.compile('[' + re.escape('[]⌞⌝「」『』' + ''.join(MARCOS_MAS)) + ']')
VS_ENTRE = (r'(?:(?:[\N{CROSSED SWORDS}\N{DAGGER KNIFE}\N{HEAVY MULTIPLICATION X}\N{MULTIPLICATION X}\N{BALLOT X}'
            r'\N{MULTIPLICATION SIGN}\N{HIGH VOLTAGE SIGN}\N{COLLISION SYMBOL}\N{BOXING GLOVE}\N{RIGHT-FACING FIST}'
            r'\N{LEFT-FACING FIST}\N{HOCHO}]\N{VARIATION SELECTOR-16}?)+'
            r'|(?<!\w)(?:versus|vrs|v/s|v\.s\.?|contra|x)(?!\w))')
#: el podio con emoji propio: `<:1erPuesto:…>`, `<:2oPuesto:…>`, `<:3erPuesto:…>`
PODIO_PROPIO = re.compile(r'<a?:([123])[a-z\u00ba\u00b0]*_?puesto\w*:\d+>', re.I)
#: `3er PUESTO`, `3er Y 4º PUESTO`: un ENCABEZADO, si lo que sigue es una batalla
#: \ud83d\udd11 y escrito con letras, `\ud83e\udd49 TERCER PUESTO` (19 CUP, DDF, 10/10/2026): sin esto la batalla por el tercero quedaba
#: sumada a las semifinales
#: 🥉 Y COMO LO ESCRIBE DDS, SIN «PUESTO»: `••• 3ERO Y 4RTO •••` (DISCORD STYLE ED. 15, #578, 07/10/2026, y otras 12 de DDS
#: y la ACADEMIA). No se leía, y la batalla por el tercero quedaba como una TERCERA SEMIFINAL: en #604 (MF DOOM, 10/11)
#: CrisZJ cobró dos semis, 7.000 en vez de los 3.000 del 4.º, y el 3.º que el podio sí nombra no cobraba Tercero.
#: ⚠️ SIN «PUESTO», SÓLO CON LOS DOS ORDINALES ESCRITOS (`3ero y 4to`, `tercero y cuarto`): un «3 y 4» suelto puede ser
#: cualquier cosa arriba de una batalla («GRUPO 3 Y 4»), y ese renglón pasaría a ser el tercer puesto
TERCER_ENC = re.compile(
    r'\b(?:(?:3\s*(?:ero|er|ro|\u00ba|\u00b0)?|tercer[oa]?)\s*(?:y\s*(?:4\s*(?:rto|to|\u00ba|\u00b0|o)?|cuarto)\s*)?'
    r'(?:puesto|lugar)'
    r'|(?:3\s*(?:ero|er|ro|\u00ba|\u00b0)|tercer[oa]?)\s*y\s*(?:4\s*(?:rto|to|\u00ba|\u00b0)|cuarto))\b', re.I)
_BANDERA = '[\U0001F1E6-\U0001F1FF]'

#: el país que nombra un emoji propio. Lo que dicen de verdad los nombres de
#: los servidores (`<a:ARG:…>`, `<a:bn_ARG:…>`, `<a:Uruguay:…>`,
#: `<a:REPUBLICADOMINICANA:…>`) y los códigos de tres letras de siempre.
#: ⚠️ LOS CÓDIGOS DE TRES LETRAS, SÓLO EN MAYÚSCULAS: así los escriben los
#: servidores (`ARG`, `PAN`, `bn_ARG`), y `pan`, `par` o `esa` en minúscula
#: son palabras. Una bandera inventada le cambia el país a alguien.
PAIS_DE_EMOJI = {
    'ar': ('ARG', 'ARGENTINA'), 'bo': ('BOL', 'BOLIVIA'),
    'br': ('BRA', 'BRASIL', 'BRAZIL'), 'cl': ('CHI', 'CHL', 'CHILE'),
    'co': ('COL', 'COLOMBIA'), 'cr': ('CRC', 'CRI', 'COSTARICA'),
    'cu': ('CUB', 'CUBA'),
    'do': ('DOM', 'DOMINICANA', 'REPUBLICADOMINICANA', 'REPDOM'),
    'ec': ('ECU', 'ECUADOR'), 'es': ('ESP', 'ESPANA', 'SPAIN'),
    'gt': ('GUA', 'GTM', 'GUATEMALA'), 'hn': ('HON', 'HND', 'HONDURAS'),
    'mx': ('MEX', 'MEXICO'), 'ni': ('NCA', 'NIC', 'NICARAGUA'),
    'pa': ('PAN', 'PANAMA'), 'pe': ('PER', 'PERU'),
    'pr': ('PUR', 'PRI', 'PUERTORICO'), 'py': ('PAR', 'PRY', 'PARAGUAY'),
    'sv': ('SLV', 'ESA', 'ELSALVADOR', 'SALVADOR'),
    'us': ('USA', 'EEUU', 'ESTADOSUNIDOS'),
    'uy': ('URU', 'URY', 'URUGUAY'), 've': ('VEN', 'VENEZUELA'),
}
_PAIS = {n: cc for cc, ns in PAIS_DE_EMOJI.items() for n in ns}
#: 🔑 EL CÓDIGO CON SÓLO LA PRIMERA EN MAYÚSCULA TAMBIÉN ES UN PAÍS: DIMENSIÓN
#: DEL FREESTYLE (03/10/2026) escribe `CRIZJ<a:Per:…>`. ⚠️ Salvo los que son
#: palabras: un `<:Pan:…>` es un pan antes que Panamá, y un `<:Bol:…>` un bol.
PALABRAS_PAIS = {'PAN', 'PAR', 'ESA', 'VEN', 'COL', 'BOL', 'USA', 'BRA', 'CHI', 'CUB', 'DOM'}
#: `S E M I F I N A L`: cuatro letras o más, cada una separada por UN espacio
ESPACIADA = re.compile(r'(?<!\w)(?:[^\W\d_] ){3,}[^\W\d_](?!\w)')
#: un `[x]` con sólo emojis adentro: `[<:carts:…>]`, `[👑]`, `[⚜️]`. Sin letras, números
#: ni menciones no es nadie
ADORNO = re.compile(r'\[[ \t]*(?:<a?:\w+:\d+>[ \t]*)+\]|\[[ \t]*[^\x00-\x7F\w\s\[\]⌞⌝]+[ \t]*\]')


def _sin_espaciar(l):
    """`[ G R A N - F I N A L]` -> `[ GRAN - FINAL]`, si así se lee una ronda.

    🔑 DIMENSIÓN DEL FREESTYLE (03/10/2026) escribe los encabezados con las
    letras separadas: `# [<:yinyang:…>] S E M I F I N A L [<:yinyang:…>]`.
    Sin encabezado, la semi y la final se sumaban a los cuartos.

    ⚠️ SÓLO SI JUNTAS DICEN UNA RONDA Y SEPARADAS NO: un renglón con nombres
    queda como vino, aunque alguien se llame con letras sueltas.

    🥉 Y EL TERCER PUESTO CUENTA COMO RONDA: DDS escribe `🥉 T E R C E R   P U E S T O 🥉` (MASTER STYLE REMAKE, #581,
    27/10/2026, y otras cinco). Junto dice «TERCER   PUESTO», que no es `RONDA` (ésa lee `TERCER LUGAR`) sino
    `TERCER_ENC`, así que quedaba separado y la batalla de abajo era una tercera semifinal.
    """
    if not ESPACIADA.search(l):
        return l
    j = ESPACIADA.sub(lambda m: m.group(0).replace(' ', ''), l)

    def _ronda(x):
        return RONDA.search(x) or TERCER_ENC.search(x)
    return j if _ronda(j) and not _ronda(l) else l


def _bandera(cc):
    """`'uy'` -> 🇺🇾"""
    return ''.join(chr(0x1F1E6 + ord(c) - ord('a')) for c in cc.lower())


def _pais_del_emoji(m):
    """El emoji propio pasado a bandera si su nombre es un país; si no, igual.

    🔴 SEVEN STREET (FFA, 26/09/2026) ESCRIBE LAS BANDERAS ASÍ: `「Number
    <a:Uruguay:…>」`. Sin esto el nombre llegaba con el código pegado
    —«Number <a:Uruguay:1163705608025939978>»— y, peor, SIN PAÍS: la
    bandera es identidad (CLAUDE.md), y un emoji propio no lo es para
    nadie más que para ese servidor.

    ⚠️ EL NOMBRE ENTERO O UNA DE SUS PARTES, nunca un pedazo: `bn_ARG`
    es ARG, pero `flechaROJA` no es nada aunque termine en letras que
    podrían ser un código.
    """
    nom = unicodedata.normalize('NFKD', m.group(1))
    nom = ''.join(c for c in nom if not unicodedata.combining(c))
    partes = [x for x in re.split(r'[^A-Za-z]+', nom) if x]
    for k in [''.join(partes)] + partes:
        K = k.upper()
        if K in _PAIS and (len(k) > 3 or k.isupper()
                           or (re.fullmatch(r'[A-Z][a-z]+', k) and K not in PALABRAS_PAIS)):
            return _bandera(_PAIS[K])
    # 🔑 y el de DOS letras, en mayúsculas y solo: `NOXVELL<a:CL:…>` (DIMENSIÓN
    # DEL FREESTYLE). Solo: `bn_ARG` es ARG, pero `GG_CL` no se adivina
    if len(partes) == 1 and re.fullmatch(r'[A-Z]{2}', partes[0]) and partes[0].lower() in PAIS_DE_EMOJI:
        return _bandera(partes[0].lower())
    return m.group(0)


#: 🏛️ EL EMOJI DEL SERVIDOR HACIENDO DE «VS», DETRÁS DE UNA VIÑETA (ACAD, «Opening Especial Pashion #1», 26/11/2026):
#: `<:emoji_7:…> Eclipse🇨🇱 <:emoji_4:…> alter🇵🇸`. El del medio se llama «emoji_4» (ni `vs` ni `versus`), así que no
#: lo veía ningún separador: la llave «tenía rondas y nombres» y salía sin una batalla, el bot en vivo no la guardó hasta
#: que apareció el campeón y la grabación de ese evento dio «0 batallas». Ver `_vs_de_vineta()`
VINETA_VS = re.compile(r'^([ \t>*_#]*<a?:(\w+):\d+>[ \t]*)([^<\n]*?[^\W_][^<\n]*?)[ \t]*(<a?:(\w+):\d+>)'
                       r'[ \t]*([^<\n]*?[^\W_][^<\n]*?)[ \t*_]*$')


def _vs_de_vineta(l):
    """`<:viñeta:…> A <:otro:…> B` -> `<:viñeta:…> A 🆚 B`: el segundo emoji propio separa (ver `VINETA_VS`).

    ⚠️ SÓLO ASÍ, ENTERA: la línea ARRANCA con un emoji propio, trae EXACTAMENTE dos, el del medio es otro (dos iguales son
    un marco: `<:OEP_CUP:…> título <:OEP_CUP:…>`), tiene nombre de los dos lados, no es una bandera (`<a:ARG:…>`) ni
    un podio (`<:1erPuesto:…>`), y la línea no tiene ya un «vs» ni un marco. Con cualquier otra cosa queda como vino.
    """
    m = VINETA_VS.match(l)
    if not m:
        return _vs_repetido(l)
    if m.group(2) == m.group(5) or _CON_MARCO.search(l) or _CONTRA_T.search(l):
        return l
    medio = re.match(r'<a?:(\w+):\d+>', m.group(4))
    if PODIO_PROPIO.match(m.group(4)) or _pais_del_emoji(medio) != medio.group(0):
        return l
    return m.group(1) + m.group(3) + ' 🆚 ' + m.group(6)


def _vs_repetido(l):
    """🔁 `<:viñeta:…> A <:e:…> B <:e:…> C` -> `<:viñeta:…> A 🆚 B 🆚 C`: un triple con el emoji del servidor de «vs».

    🔴 OPENING ESPECIAL PASHION 3 (ACAD, #821, 16/12/2026): los uno contra uno se leían (`_vs_de_vineta()`) y el único
    triple —`<:emoji_7:…>**Last** <:emoji_4:…>~~ Dominick ~~ <:emoji_4:…> ~~Dios ~~`— no, porque pedía exactamente dos
    emojis. Dominick y Dios quedaron afuera, Last salió «walk-in» y, con 7 personas en vez de 9, el evento entero se pagó
    con la escala chica.

    ⚠️ Las mismas condiciones que la de dos, y una más: todos los de después de la viñeta son EL MISMO emoji, con un nombre
    entre cada uno. Dos emojis distintos entre los nombres son adornos, no separadores."""
    es = list(re.finditer(r'<a?:(\w+):\d+>', l))
    if len(es) < 3 or l[:es[0].start()].strip(' \t>*_#') or _CON_MARCO.search(l) or _CONTRA_T.search(l):
        return l
    vs = es[1:]
    if len({m.group(1) for m in vs}) != 1 or vs[0].group(1) == es[0].group(1):
        return l
    if PODIO_PROPIO.match(vs[0].group(0)) or _pais_del_emoji(vs[0]) != vs[0].group(0):
        return l
    partes, desde = [], 0
    for m in vs + [None]:
        partes.append(l[desde:m.start() if m else len(l)])
        desde = m.end() if m else desde
    if not all(re.search(r'[^\W_]', re.sub(r'<a?:\w+:\d+>', '', p)) for p in partes):
        return l
    return ' 🆚 '.join(p.strip() for p in partes)


#: « x » ENTRE NOMBRES, ADENTRO DE UN MARCO (ver `_equipo_con_x()`)
_X_EQUIPO = re.compile(r'[ \t]+[xX][ \t]+')


def _equipo_con_x(s):
    """`Nemi x presagio x dantedelux🇦🇷 🇦🇷 🇦🇷` -> `Nemi + presagio + dantedelux🇦🇷 🇦🇷 🇦🇷`.

    🔑 PRITTY FREE (FFA, 07/10/2026), MULTIVERSE 1-4. Dlx: *«estas son 3
    personas diferentes… pero la página no lo detectó»*: el equipo quedaba
    como UNA persona llamada «Nemi x presagio x dantedelux».

    ⚠️ SÓLO CON UNA BANDERA POR CADA UNO, como mínimo. Una «x» suelta puede
    ser parte de un nombre, y ENTRE marcos ya es un «vs» (`VS_ENTRE`); adentro
    de un marco y con tantas banderas como nombres, son personas. Las
    banderas quedan donde vinieron, como en `lord+camila+dxg🇲🇽🇨🇴🇨🇴`.
    """
    if re.search(r'[+,/&]', s):
        return s
    partes = [p for p in _X_EQUIPO.split(s) if p.strip()]
    if len(partes) < 2 or len(re.findall(_BANDERA + '{2}', s)) < len(partes):
        return s
    return _X_EQUIPO.sub(' + ', s)


#: `Prosu y colesito y bloody` (FVS, #771, 08/12/2026): con dos «y» o más, y de a una o dos palabras, es un equipo aunque no
#: tenga banderas. Con una sola «y» lo decide la llave entera: ver `equipos.con_y()`
_Y_VARIAS = re.compile(r'^[ \t]*\S+(?:[ \t]+(?!y[ \t])\S+)?(?:[ \t]+y[ \t]+(?!y[ \t])\S+(?:[ \t]+(?!y[ \t])\S+)?){2,}[ \t]*$', re.I)


def _equipo_con_ys(s):
    return re.sub(r'[ \t]+y[ \t]+', ' + ', s, flags=re.I) if _Y_VARIAS.match(s) and not re.search(r'[+,/&]', s) else s


def _equipo_de_banderas(s):
    """`HASSAN🇦🇷 ABYSSUS🇵🇦` -> `HASSAN🇦🇷 + ABYSSUS🇵🇦`, si no hay otro separador.

    ⚠️ HACEN FALTA DOS BANDERAS: una sola es el país de una persona
    (`PROSU 🇨🇴`), y dos pegadas son las dos de una misma persona
    (`dxg🇲🇽🇨🇴`). Lo que separa es el espacio DESPUÉS de una bandera y
    ANTES de una letra.
    """
    if len(re.findall(_BANDERA + '{2}', s)) < 2 or re.search(r'[+,/]', s):
        return s
    # 🔴 Y DOS PEDAZOS CON LETRAS, NO DOS BANDERAS: `🇨🇱 Joaco 🇨🇱` (FVS UNDER, 26/09/2026) es UNA persona con la
    # bandera a los dos lados, y el espacio después de la primera la partía en «+ Joaco»
    if len([p for p in re.split(_BANDERA + '{2}', s) if re.search(r'[^\W_]', p)]) < 2:
        return s
    # 🔑 Y EL `&` ENTRE BANDERAS TAMBIÉN: `MAKMA🇻🇪&PRRR🇦🇴` (AGREEMENT
    # DOOMSDAY, FFA, 26/09/2026). `sheet/equipos.py` no parte por `&` a
    # propósito —«Snow & Velatz» podría ser un nombre—, pero con una
    # bandera a cada lado son dos personas: es la misma regla de arriba.
    #
    # ⚠️ CON EL NEGRITO EN EL MEDIO TAMBIÉN: `**FULLY🇨🇱**&DXG🇲🇽` (la misma
    # llave, en semis: el negrito marca a uno solo de cada equipo). Sin
    # esto el `**` separaba la bandera del `&` y el equipo quedaba como UNA
    # persona llamada «FULLY&DXG».
    s = re.sub('(?<=' + _BANDERA + r')(' + _MD + r')[ \t]*&[ \t]*(?=' + _MD + r'\w)',
               r'\1 + ', s)
    # 🔑 Y EL GUION ENTRE DOS NOMBRES CON BANDERA: `Eliot🇲🇽 - Respawm🇭🇳` (MULTIVERSE, FFA, 08/10/2026) era UNA
    # persona en octavos —y un duelo de «Eliot - Respawm» contra Krinkross—. Con espacios a los dos lados: un guion
    # pegado es parte del nombre (`Agustín-51`)
    s = re.sub('(?<=' + _BANDERA + r')(' + _MD + r')[ \t]+[-–—][ \t]+(?=' + _MD + r'\w)', r'\1 + ', s)
    # 🔑 Y LA BANDERA PEGADA ENTRE DOS NOMBRES, SIN ESPACIO: `tam🇧🇫baggio🇮🇹` (PRITTY FREE, FFA, 05/10/2026) era UNA
    # persona campeona con 10.000 (auditoría del 14/10). Sólo con una letra justo después de la bandera
    s = re.sub('(?<=[^\\W\\d_]' + _BANDERA + '{2})(?=[^\\W\\d_])', ' + ', s)
    s = re.sub('(?<=' + _BANDERA + r')(' + _MD + r')[ \t]+(?=' + _MD + r'\w)', r'\1 + ', s)
    # 🤝 y la «y» del último: `LIZENINN 🇦🇷 JEIXDER 🇦🇷 Y DREXX🇵🇪` (CH, #784) dejaba a alguien llamado «Y DREXX»
    return re.sub(r'(\+[ \t]*)y[ \t]+(?=[^\W_])', r'\1', s, flags=re.I)


#: 🔑 EL PODIO CON MEDALLAS AL PIE DE LA LLAVE (ONE PIECE - REGRESO A SABAODY,
#: FFA, 30/09/2026): `# 🏆 |PRAISERIZA 🇻🇪`, `## 🥈 |Pichulamc 🇦🇷`, `### 🥉
#: |Skratch 🇨🇱 + Makhma 🇻🇪`. Sin la palabra CAMPEÓN el lector no lo veía y
#: la final quedaba «sin campeón» con el campeón escrito (Dlx: «asegurate de
#: chequear bien las llaves»). Se traduce a la forma de FFA, `CAMPEÓN: X`.
#: 🎖️ también es la medalla del campeón (LKR, PUTA CUP del 10/11/2026: «🎖️ UNDER 🇨🇴 / 🥈 MONET 🇲🇽»; 17/11/2026)
#: 👑 Y LA CORONA (auditoría de los lectores del 19/11/2026, punto 24): FAT BATTLES PALOOZA EDICIÓN HALOWEEN (ACAD, #617,
#: 31/10/2026) termina con «PANCHOK 🇨🇱 vs MILO 🇲🇽» y abajo «# 👑 MILO 🇲🇽», sin la palabra CAMPEÓN. La final quedaba «sin
#: campeón» y R24 les pagó el promedio a los dos: Milo cobra 1.250 de menos y Panchok 1.250 de más. ELITE FESTIVAL VOL. 1
#: (ACAD, #630, 13/11/2026) cierra igual, «# 👑CARLOS👑», y ése ya estaba bien por #veredictos.
#: ⚠️ LA CORONA VALE SÓLO AL PIE Y NOMBRANDO A UN FINALISTA (`_corona_de_finalista()`): en 47 de los 49 mensajes de
#: llaves del caché que la traen es adorno —«👑 ••• FINAL ••• 👑», «👑 MVP | RAIBLES», y abajo de la final de DDF «👑 ¡QUE COMIENCE LA
#: BATALLA! 👑» (CLASIFICATORIA DE RED BULL #1 a #3, 14 y 15/11/2026), que hoy no se lee sólo porque su podio ya dice
#: CAMPEÓN—. Una frase como campeón no es un hueco: es «la línea CAMPEÓN no coincide con nadie», que le cierra el paso a la
#: negrita y a R24.
#: 🔴 Y NUNCA «GANA EL LADO CON LA 👑 PEGADA»: en GG SANGRERAP 4 (FDS, #525, 22/10/2026) «Vilca🇵🇪👑» la lleva en todas las
#: rondas y PERDIÓ la final («CAMPEÓN: [ Last 🇺🇾 ] / SUBCAMPEÓN: [ Vilca🇵🇪👑 ]»). Acá sólo cuenta el renglón que EMPIEZA
#: con la corona, abajo de la última batalla
CORONA = '\U0001F451'
MEDALLA_PODIO = {'\U0001F3C6': 'CAMPEÓN', '\U0001F947': 'CAMPEÓN', '\U0001F396': 'CAMPEÓN', CORONA: 'CAMPEÓN',
                 '\U0001F948': 'SUBCAMPEÓN', '\U0001F949': '3ER PUESTO'}
_PUNTAS_PODIO = ' .·▪️*_`:-–—️|┋'
#: 🔢 lo que una medalla al pie CUENTA no es un puesto (Backtime, FFA, 25/11/2026: los cuartos venían sin título y
#: cerraban con «🏆 8 PARTICIPANTES» / «🔥 4 CLASIFICADOS A SEMIFINALES»: el 🏆 los volvía «CAMPEÓN: 8 PARTICIPANTES»).
#: Un número solo sigue siendo un nombre («🏆 23»): hace falta la palabra que dice qué se cuenta
CONTEO_PODIO = re.compile(r'^\d{1,3}\s+(?:participantes|clasificad[oa]s|jugadores|inscrit[oa]s|cupos|competidores'
                          r'|raperos|batallas|mcs?)\b', re.I)


def _corona_de_finalista(resto, lados):
    """👑 ¿Lo que sigue a la corona es uno de los que pelearon la última batalla? El mismo nombre para `norm()` —sin la
    bandera ni la otra corona: «CARLOS👑» es «CARLOS 🇪🇨»— o la misma mención. Sin parecidos: un alias distinto queda
    como hoy, sin campeón, y lo decide R24 o Dlx. Igual en `llave_vivo.js` (`coronaDeFinalista()`)."""
    k, ms = norm(resto), set(MENCION.findall(resto))
    return any((k and k == norm(n)) or (ms & set(MENCION.findall(n))) for n in lados)


def _podio_con_medallas(ls):
    """Los renglones `🏆 |X` del podio, como `CAMPEÓN: X` (y 🥈, 🥉 igual).

    ⚠️ SÓLO DEBAJO DE LA ÚLTIMA BATALLA, y sólo el puesto que la llave no
    escribe ya con palabras: un `🏆 PREMIO: …` de arriba no es el campeón, y
    una línea `CAMPEÓN:` de verdad manda sobre la medalla. Sin nombre, sin
    tocar: `🏆 FINAL 🏆` es un encabezado. 👑 La corona, además, sólo si
    nombra a un finalista (ver `CORONA`).
    """
    ult = -1
    for i, l in enumerate(ls):
        if CONTRA.search(l) and nombres_de_linea(l):
            ult = i
    if ult < 0:
        return ls
    todo = '\n'.join(ls)
    # 🥉 EL 3.º «YA ESCRITO» ES EL QUE NOMBRA A ALGUIEN (`_terceros_del_podio()`), no cualquier `TERCER LUGAR`: GG
    # SANGRERAP #6 (FDS, #529, 26/10/2026) titula `TERCER LUGAR |` arriba de su batalla, y por eso el `🥉 [ sosa 🇺🇾 ]`
    # del pie no se leía: sosa y okam cobraban el promedio. Lo mismo en ocho llaves más de FDS, FFA y LKR
    ya = {'CAMPEÓN': bool(CAMPEON.search(todo)), 'SUBCAMPEÓN': bool(SUBCAMPEON.search(todo)),
          '3ER PUESTO': next(_terceros_del_podio(todo), None) is not None}
    for i in range(ult + 1, len(ls)):
        s = ls[i].strip().lstrip('>#*_ ')
        et = MEDALLA_PODIO.get(s[:1])
        if not et or ya[et] or PODIO.search(s) or RONDA.search(s) or CONTRA.search(s):
            continue
        # la misma medalla a los dos lados es el marco, no parte del nombre: «# 👑CARLOS👑» (ACAD, #630)
        resto = _sin_marcas(s[1:].strip(_PUNTAS_PODIO + s[:1]))
        if not (norm(resto) or MENCION.search(resto)) or CONTEO_PODIO.match(resto):
            continue
        if s[:1] == CORONA and not _corona_de_finalista(resto, nombres_de_linea(ls[ult])):
            continue
        ls[i] = '%s: %s' % (et, resto)
        ya[et] = True
    return ls


def _podio_partido(l):
    """`SUBCAMPEÓN: ABRAHAM 🥉 | VILCA` -> `SUBCAMPEÓN: ABRAHAM` y, en otro renglón, `🥉 | VILCA`.

    🥉 DDS ESCRIBE EL 2.º Y EL 3.º EN UN SOLO RENGLÓN (DISCORD STYLE ED. 15, #578, 07/10/2026, y #579, #580, #583 y
    #584). El 🥉 no estaba al principio, así que `_podio_con_medallas()` no lo veía: el 3.º que la llave nombra no se
    leía —en #578 la pregunta por «Vilka 🆚 CRIZJ» sigue abierta con el podio diciendo «🥉 | VILCA»—.
    ⚠️ SÓLO SI ANTES DE LA MEDALLA YA HAY UN PUESTO CON SU NOMBRE: `SUBCAMPEÓN 🥈: X` es una etiqueta con su medalla."""
    m = re.search(r'[ \t]+(?=[\U0001F948\U0001F949][ \t]*[|:┋])', l)
    if not m:
        return l
    antes = l[:m.start()]
    p = CAMPEON.search(antes) or SUBCAMPEON.search(antes)
    if not p or not norm(p.group(1)):
        return l
    return antes + '\n' + l[m.end():]


#: «MATCH 1:», «PARTIDA 3 -», «CRUCE #2)» al principio del renglón. Ver `traducir()`. ⚠️ Sin «BATALLA»: hay llaves
#: que lo usan como nombre de ronda, y sin «M1»: hay gente que se llama así
MATCH_N = re.compile(r'(?im)^([ \t>*_▪️•·-]*)(?:MATCH|PARTIDA|PARTIDO|COMBATE|ENFRENTAMIENTO|CRUCE|GAME)'
                     r'[ \t]*#?[ \t]*\d{1,3}[ \t]*[:.)\-–—][ \t]*')


# 📦 EL DIALECTO DE CAJA (FMS Ceuta, RED BULL BATALLA, 10 a 15/11/2026): cada batalla en TRES renglones dentro de un
# marco dibujado con los caracteres de caja (U+2500 a U+257F):
#
#     ╭━━━━━━━━━━╮
#     ┃ ALFINPAPA
#     ┃     ⚔️ 𝐕𝐒 ⚔️
#     ┃   TMAX
#     ┣━━━━━━━━━━┫
#
# y el podio en una tabla: `║ 🥇 CAMPEÓN: ║ MATS`. El lector tomaba cada renglón ENTERO como un rapero —«┃ MAJIZTRAL
# ┣━━━━┫ ┃ MATS ┃ ⚡» contra «Marcos»—: la del 15/11 entró con 5 participantes de 8 y un campeón que no existe. Se traduce a
# lo que el lector ya sabe leer: sin el dibujo, el renglón que sólo dice «VS» pasa a ser `🆚` (y `unir_continuadas()` lo
# junta con el de arriba y el de abajo, como ya hacía con «A» / «vs B»), y los bordes, renglones vacíos que separan cruces.
# ⚠️ SÓLO SI LA LLAVE ESTÁ DIBUJADA: tres renglones o más que empiezan con `┃`, `║` o `│`. Un `━━━` suelto de adorno
# (`🐂━━━━🐂`, el `╎` de un título) no la vuelve de este dialecto, y las llaves de los demás no cambian
CAJA = re.compile('[\u2500-\u257f]')
CAJA_RENGLON = re.compile(r'(?m)^[ \t]*[┃║│]')
#: el lugar todavía sin nombre de la plantilla dibujada: «PARTICIPANTE 1», «GANADOR CUARTO 1», «FINALISTA 2» (Krish, 10/11,
#: la publicó vacía antes de jugarse). Es el `⌞⌝ 🆚 ⌞⌝` de las otras llaves: un cupo, no un rapero que cobra
#: un cruce `⌞A⌝ ❄️ ⌞B` con el segundo marco sin cerrar hasta el final del renglón (ver `traducir()`)
MARCO_SIN_CERRAR = re.compile(r'^[ \t]*⌞[^⌞⌝\n]*[^\W_][^⌞⌝\n]*⌝[ \t]*[^\w\s⌞⌝]{1,4}[ \t]*⌞[^⌞⌝\n]*[^\W_][^⌞⌝\n]*$')
CAJA_CUPO = re.compile(r'^(?:participante|jugador|competidor|rapero|finalista|ganador|perdedor)\b[\w \t]{0,20}?#?[ \t]*\d{1,2}$', re.I)


def _caja(texto):
    if len(CAJA_RENGLON.findall(texto)) < 3:
        return texto
    out = []
    for l in texto.split('\n'):
        if not CAJA.search(l):
            out.append(l)
            continue
        # el número en círculo de adelante es la etiqueta del cruce («┃ ① TEITO»: la semi 1), no parte del nombre
        s = re.sub(r'^[\u2460-\u24ff\u2776-\u2793]\s*', '', re.sub(r'[ \t]{2,}', ' ', CAJA.sub(' ', l)).strip())
        letras = re.sub(r'[\W_]', '', s)
        # «VS» solo, o `🆚` solo (`║ 🆚` en la caja de la final): el separador
        out.append('🆚' if letras.upper() == 'VS' or (not letras and '🆚' in s) else s if letras and not CAJA_CUPO.match(s) else '')
    return '\n'.join(out)


# 🔢 EL DIALECTO DE LKR (22/11/2026, la llave de MC GLOCK, MOLUSCO, LIZE…: dos avisos «🧩 No pude leer una llave de LKR» a
# las 7:21 PM, y el grabador con tres eventos sin ubicar ninguna batalla). Escribe así:
#
#     # Enfrentamiento
#     1    🇲🇽 MC GLOCK 🆚 MOLUSCO🇦🇷
#     2   🇵🇪 DOMINICK 🆚  MINIBOY🇨🇱
#     …
#     CUARTOS
#     1  🇦🇷 MOLUSCO VS MCO🇦🇷
#     2 🇦🇷 : LIZE VS HEDORAH🇨🇱
#     …
#     FINAL MOLUSCO🇦🇷 VS SOUL B🇨🇱
#
# y el lector tropezaba tres veces: el número de la batalla quedaba en el nombre («1  🇦🇷 MOLUSCO» no era el MOLUSCO de
# arriba, así que la primera ronda no se unía a la llave), «Enfrentamiento» no es una ronda (con sólo esa ronda publicada no
# había ninguna batalla) y la final iba pegada a su título («FINAL MOLUSCO» era una persona de semis). Las tres se traducen
# a lo que el lector ya entiende (`_numeradas()`, `_ronda_pegada()`, `_enfrentamiento()`); `rondas_de()` no cambia.

#: el número suelto de la batalla adelante del primer lado, SIN punto ni paréntesis: «1    MC GLOCK 🆚 MOLUSCO». El que sí
#: lo lleva («1. 🇨🇱 PANCHOK») ya lo saca `_sin_numeracion()`. ⚠️ Nunca un número que es un lado: «19 vs CHOP», «7 🆚 X»
NUM_SUELTO = re.compile(r'^([ \t>*_#]*)(\d{1,2})[ \t]+(?!🆚|vs\b)(?=\S)', re.I)
#: un renglón que trae un «contra»: lo que `_numeradas()` y `_enfrentamiento()` cuentan como batalla
_CONTRA_T = re.compile(r'🆚|<a?:VSF?:\d+>|:vsf?:|\bvs\.?\b|\bversus\b', re.I)
_BANDERA_T = '[\U0001F1E6-\U0001F1FF]{2}'


def _numeradas(t):
    """Las batallas numeradas sin punto, sin su número: «1    🇲🇽 MC GLOCK 🆚 MOLUSCO🇦🇷» → «🇲🇽 MC GLOCK 🆚 MOLUSCO🇦🇷».

    ⚠️ SÓLO EN TIRA: dos batallas o más seguidas que arrancan en 1 y suben de a uno (los renglones en blanco no cortan la
    tira; cualquier otro renglón, sí). Un nombre que empieza con un número —«19», «7»— no va en secuencia desde el 1.
    Y los dos puntos sueltos que quedan entre la bandera y el nombre («2 🇦🇷 : LIZE») se van con el número."""
    ls = t.split('\n')
    tira, esperado = [], 0

    def cerrar():
        if len(tira) >= 2:
            for i, m in tira:
                resto = re.sub(r'^((?:' + _BANDERA_T + r')?)[ \t]*[:：][ \t]*', r'\1 ', ls[i][m.end():]).lstrip()
                ls[i] = m.group(1) + resto
        del tira[:]

    for i, l in enumerate(ls):
        if not l.strip():
            continue
        m = NUM_SUELTO.match(l) if _CONTRA_T.search(l) else None
        n = int(m.group(2)) if m else 0
        if m and n == esperado + 1 and tira:
            tira.append((i, m))
            esperado = n
            continue
        cerrar()
        tira, esperado = ([(i, m)], 1) if m and n == 1 else ([], 0)
    cerrar()
    return '\n'.join(ls)


#: la ronda pegada a su batalla, sin dos puntos: «FINAL MOLUSCO🇦🇷 VS SOUL B🇨🇱». Con dos puntos («Final: A vs B») es una
#: etiqueta, y ésa la lee `ETIQUETA_CRUCE` como siempre. 🏆 Y con un emoji de adorno adelante: «🏆 FINAL Panchok 🇨🇱  🆚 1200 🇨🇱»
#: (WOF, 30/12/2026) era una tercera semi de «FINAL Panchok», y el evento, con su campeón escrito, no contaba
RONDA_PEGADA = re.compile(r'^((?:[ \t>*_#]|[' + _EMOJI_ETIQUETA + r'])*)(GRAN[ \t]+FINAL|SEMI[ \t]*-?[ \t]*FINAL(?:ES)?|SEMIS?|CUARTOS(?:[ \t]+DE[ \t]+FINAL)?'
                          r'|OCTAVOS|TERCER[ \t]+LUGAR|FINAL)[ \t]+(?=\S)(?![:：\-–])(.*)$', re.I)


def _lado_n(x):
    """Un lado para comparar: sin banderas, marcas ni espacios, en minúsculas y sin tildes."""
    x = unicodedata.normalize('NFKD', x or '').lower()
    return re.sub(r'[^a-z0-9]', '', ''.join(c for c in x if not unicodedata.combining(c)))


def _ronda_pegada(t):
    """«FINAL MOLUSCO🇦🇷 VS SOUL B🇨🇱» → «FINAL» y abajo «MOLUSCO🇦🇷 VS SOUL B🇨🇱».

    ⚠️ SÓLO SI LOS DOS LADOS YA PELEARON ARRIBA: la final se juega entre los que ganaron antes. Así «Final Boss vs Semi»
    —una persona que se llama así— sigue siendo una batalla."""
    ls = t.split('\n')
    vistos = set()
    for i, l in enumerate(ls):
        if not _CONTRA_T.search(l):
            continue
        m = RONDA_PEGADA.match(l)
        lados = [_lado_n(x) for x in _CONTRA_T.split(m.group(3))] if m else []
        if m and len(lados) >= 2 and all(x and x in vistos for x in lados):
            ls[i] = m.group(1) + m.group(2) + '\n' + m.group(3)
            continue
        vistos.update(_lado_n(x) for x in _CONTRA_T.split(l))
    return '\n'.join(ls)


#: «# Enfrentamiento» solo en su renglón: el título de la primera ronda, sin decir cuál
ENFRENTA_ENC = re.compile(r'^[\W_]*enfrentamientos?[\W_]*$', re.I)
#: la ronda que es, por cuántas batallas trae
RONDA_POR_BATALLAS = {16: 'DIECISEISAVOS', 8: 'OCTAVOS', 4: 'CUARTOS', 2: 'SEMIFINALES'}


def _enfrentamiento(t):
    """«# Enfrentamiento» y ocho batallas abajo, SIN NINGUNA OTRA RONDA EN LA LLAVE → «OCTAVOS» (4 → CUARTOS…).

    Es la llave recién sorteada, antes de que se juegue nada: sin esto no tenía ninguna batalla, y ni el bot en vivo ni el
    grabador la veían. ⚠️ Con otra ronda escrita no se toca: ahí la de arriba es la ronda de antes de la primera con
    título, si comparten gente (`_rondas_crudas()`). Y un solo título, y 2, 4, 8 o 16 batallas: «ENFRENTAMIENTO 1», «2»…
    con un grupo cada uno es la fase de grupos (`FASE_GRUPO`), y lleva número."""
    if RONDA.search(t):
        return t
    ls = t.split('\n')
    encs = [i for i, l in enumerate(ls) if ENFRENTA_ENC.match(l.strip())]
    if len(encs) != 1:
        return t
    n = 0
    for l in ls[encs[0] + 1:]:
        if not l.strip():
            continue
        if not _CONTRA_T.search(l):
            break
        n += 1
    if n in RONDA_POR_BATALLAS:
        ls[encs[0]] = RONDA_POR_BATALLAS[n]
    return '\n'.join(ls)


# ── 🏁 LO QUE LA LLAVE DICE EN EL MISMO RENGLÓN, Y LO QUE PARECE GENTE Y NO LO ES (19/12/2026) ─────────────────────
# Dlx, 19/12/2026: «asegúrate que el bot esté leyendo muy bien las llaves, porque he visto errores y quisiera que
# mejoremos muchísimo el detector de las llaves». Medido leyendo a mano las 150 llaves del 17/11 al 18/12 contra lo que
# quedó en el ranking. Cada regla de acá abajo salió de una llave de verdad, y está en `_check_renglon()`:
#
#   el campeón escrito y no leído   UFLUC pone `<:PrimerPuesto:…> Monet` (#684, #725, #747); WOF, «Ganador PANCHOK 🏆»
#                                   (#732), «GANADOR» y abajo «PANCHOOOK» (#745), «Primero: 1200 🏆» (#801); CEU, la 👑
#                                   en la final (#791). Los seis quedaron «sin campeón»: los dos finalistas cobraron el
#                                   promedio con el resultado a la vista
#   el código del cruce             `[SF1] KUNI [1] 🆚 WALKER [2] ➔ Ganador: WALKER` (19 CUP DISCORD, DDF, #789): «SF2»
#                                   fue campeón con 7.500 y Walker, que lo ganó, cobró los cuartos
#   un título que parece batalla    `•••CUARTOS•••<:VS:…>` (FVS, #758, #771, #787): «•••CUARTOS•••» cobró 2.000 tres veces
#   FINAL DE BRONCE                 se leía como otra final (UFLUC, #754)
#   dos batallas en un renglón      `[Jaber] 🆚 [soul] [shikamaru] 🆚 [snow]` (FFA, #736) era un triple con una dupla
#   quién ganó, al final            `[Masino] 🆚 [Gus] = Masino` (WOF, #712), `➔ Ganador: KUNI` (DDF), `[Fin 🏆] 🆚 [X]`
#                                   (WOF, #713): se tiraba, y cuando el que perdió volvía, la batalla desaparecía
#
# ⚠️ ES TEXTO A TEXTO, como todo `traducir()`: sale en la forma que el lector ya entiende (`CAMPEÓN: X`, la negrita en el
# que ganó), y así vale igual para la página en vivo, que tiene su gemela en `bot/paginas/llave_vivo.js`.

#: `<:PrimerPuesto:…> Monet`: el puesto con letras en el emoji (el de número es `PODIO_PROPIO`). ⚠️ Sólo si el renglón
#: nombra a alguien y no lo dice ya con palabras: `<:PrimerPuesto:…> Campeón: Last` es de los que se leían bien
PODIO_PALABRA = re.compile(r'(?:<a?:|(?<![<\w]):)(primer|segund|tercer)[oa]?_?(?:puesto|lugar)[a-z]*:(?:\d+>|(?!\d))'
                           r'(?=[^\n]*[^\W_])(?![^\n]*(?:CAMPE|PUESTO|LUGAR))', re.I)
#: 👻 los caracteres invisibles que se pegan al copiar (`[\ufeffVilca 🇵🇪 ]`, la plantilla de UFLUC, #777): quedaban adentro
#: del nombre, y quien no está en la Lista entraba al ranking con uno. ⚠️ Sin el ZWJ, que arma emojis, ni `DICHO`
INVISIBLES = re.compile('[\u200b\u2060\ufeff]')
#: y «DarnBless 🇨🇴vs8Ball Pool», «Darnbless 🇨🇴vVSEfimero» (WOF, 14 y 16/12/2026)
VS_PEGADO = re.compile('([\U0001F1E6-\U0001F1FF])v?vs(?=[^\\W_])', re.I)
#: 🔗 y el «vs» pegado a una letra: «Crisz vsMi lidel» (WOF, #818, 01/12/2026) era el NOMBRE del evento, y Crisz no estaba en
#: la llave; «sosaVSquasimoto», «onzas VSmolusco», «Oasis VsNc» (WOF y DDF, noviembre). ⚠️ SÓLO DONDE CAMBIA LA CAJA —`vsM`,
#: `VSm`, `VsN`, o el VS en mayúsculas entre minúsculas—: «vsauce», «EVSON» y «1VS1» quedan como están. Ver `_vs_pegado()`
#: 🏳️‍🌈 y el pegado a un emoji que no es de un país: «Fin 🏳️‍⚧️🏳️‍🌈vsAssuan🇨🇱» era la final de FMS VRG (KUR, 01/01/2027), y sin final no
#: había campeón: ocho personas sin sus puntos. Ahí no hace falta que cambie la caja: delante de un nombre no hay otra palabra
VS_LETRA = re.compile('(?:(\\s)(?:vs(?=[A-ZÁÉÍÓÚÑ])|VS(?=[a-záéíóúñ])|Vs(?=[A-ZÁÉÍÓÚÑ]))'
                      '|([a-z0-9áéíóúñ])VS(?=[A-Za-zÁÉÍÓÚÑáéíóúñ])'
                      '|([a-záéíóúñ])VS(?=[ \\t]+[^\\W_])'              # «onzasVS 1200»: era la final entera (WOF, 26/10)
                      '|([\u2600-\u27BF\uFE0F\U0001F300-\U0001FAFF])[vV][sS](?=[^\\W_]))')
#: ✏️ el lugar que la plantilla de Snake Rap trae sin llenar: `[SINEDITAR]<:ins:…>[SINEDITAR]` (SNAKE NAVIRAP, #831,
#: 21/12/2026) entró como un evento de 16 con «SINEDITSR» eliminado en octavos. Es un lugar vacío, `[ ]`, como los de las
#: demás plantillas. La palabra entera, con la errata incluida; con espacio, sólo adentro de un marco
SIN_EDITAR = re.compile(r'(?<![^\W_])sinedit[a-z]{1,3}(?![^\W_])|(?<=[\[⌞「『])[ \t]*sin[ \t]+editar[ \t]*(?=[\]⌝」』])', re.I)
#: la final por el tercer puesto con otro nombre
FINAL_BRONCE = re.compile(r'\bFINAL\s+(?:DE|POR(?:\s+EL)?)\s+(?:EL\s+)?(?:BRONCE|TERCER\s+(?:PUESTO|LUGAR)|CONSOLACI[OÓ]N)\b',
                          re.I)
#: `WALKER ---FINAL--- MARTINEZ` (19 CUP X GDF, DDF, 02/12/2026): la final entera en un renglón
FINAL_EN_MEDIO = re.compile(r'(?m)^([ \t>*_#]*[^\W_][^\n]*?)[ \t]*[-─━—]{2,}[ \t]*FINAL[ \t]*[-─━—]{2,}[ \t]*([^\W_][^\n]*)$',
                            re.I)
#: el código del cruce entre corchetes: `[1]`, `[SF2]`, `[LLAVE 3]`. ⚠️ Sólo si cada lado tiene su nombre AFUERA: en
#: `[7] 🆚 [L]` son dos personas
COD_CRUCE = re.compile(r'\[\s*(?:\d{1,2}|(?:SF|QF|CF|OF|C|S|B|M|G)\s*\d{1,2}|(?:LLAVE|SEMIS?|SEMI\s*-?\s*FINAL|CUARTOS?|'
                       r'OCTAVOS?|BATALLA|CRUCE|MATCH|DUELO|FINAL)\s*#?\s*\d{0,2})\s*\][ \t]*', re.I)
#: la aclaración de la réplica, que trae su propio «VS»: `➔ WALKER (EN REPLICA VS DOMINICK)` (DDF, #789)
REPLICA_PAR = re.compile(r'[ \t]*\([^()\n]*r[eé]plica[^()\n]*\)', re.I)
#: la etiqueta del cruce pegada al primer nombre, con punto o paréntesis: «Semifinal 1. Meta» (WOF, #795)
ETIQ_CRUCE = re.compile(r'^([ \t>*_]*(?:[-•*·▪▸►]|\d{1,2}[.)])?[ \t]*)'
                        r'(?:semi[ \t]*-?[ \t]*final(?:es)?|semis?|cuartos?(?:[ \t]+de[ \t]+final)?|'
                        r'octavos?(?:[ \t]+de[ \t]+final)?|batalla|cruce)[ \t]*#?[ \t]*\d{1,2}[ \t]*[.)][ \t]+(?=\S)', re.I)
#: la anotación del final del renglón: `➔ Ganador: KUNI`, `= CrisZJ`, `➡️ [MAKMA🇻🇪]`
COLA_GANADOR = re.compile(r'[ \t]*(?:➔|➜|➡\ufe0f?|→|⇒|=>|->|(?<=[\]⌝ \t])=(?=[ \t]|$))[ \t]*([^\n]*)$')
_DICHO = re.compile(r'^[\W_]*(?:ganador(?:a|es)?|ganan?|gan[oó]|pasa|winner|campe[oó]n(?:es)?)(?![^\W_])[\W_]*', re.I)
#: 🏆 el trofeo adentro del marco del que ganó: `[Fin🏆] 🆚 [SHIKAMARU]`. ⚠️ La 👑 no: ver `CORONA`
TROFEO_LADO = re.compile(r'([\[⌞])([^\[\]⌞⌝\n]*?[^\W_][^\[\]⌞⌝\n]*?)[ \t]*(?:(?:\U0001F3C6\ufe0f?|:trophy:)[ \t]*)+([\]⌝])')
_MARCO_LLENO = re.compile(r'\[[^\[\]\n]*[^\W_][^\[\]\n]*\]|⌞[^⌞⌝\n]*[^\W_][^⌞⌝\n]*⌝')


def _vs_pegado(l):
    """«Crisz vsMi lidel» -> «Crisz 🆚 Mi lidel». Ver `VS_LETRA`. Sólo en un renglón sin otro «vs» ni marcos ni un link, y
    si queda un nombre de cada lado."""
    if _CONTRA_T.search(l) or _CON_MARCO.search(l) or '://' in l or not VS_LETRA.search(l):
        return l
    n = VS_LETRA.sub(lambda m: (m.group(1) or m.group(2) or m.group(3) or m.group(4)) + ' 🆚 ', l)
    return n if all(re.search(r'[^\W_]', x) for x in n.split('🆚')) else l


def _vs_que_falta(ls):
    """`[Makmah] 🆚 [Cinexfilo] [Last]` -> `[Makmah] 🆚 [Cinexfilo] 🆚 [Last]`: el triple al que le falta un «vs».

    🔴 LIGA FENIX (UFLUC, #806, 17/12/2026). Dos marcos juntos son una dupla, y así se leyó en una llave de uno contra uno:
    el que siguió en semis fue Last SOLO, así que «Cinexfilo + Last» no aparecía después y se preguntó en ✅ Decidir.

    ⚠️ SÓLO SI LA LLAVE LO PRUEBA, y son las cuatro cosas: ese renglón es el único con dos marcos de un lado, todos los demás
    son de a uno (dos batallas o más), de los dos juntos sigue más abajo UNO SOLO, y el del otro lado no sigue. Con menos es
    una dupla —las hay de verdad en llaves de a uno: `[Scot] 🆚 [Mathias][Martinez]`— y queda como vino."""
    bat = [(i, [[x[1:-1].strip() for x in _MARCO_LLENO.findall(s)] for s in SEP.split(l)])
           for i, l in enumerate(ls) if SEP.search(l) and _MARCO_LLENO.search(l)]
    raros = [(i, ms) for i, ms in bat if any(len(m) > 1 for m in ms)]
    if len(raros) != 1 or len(bat) < 3 or any(re.search(r'[+&,]', x) for _i, ms in bat for m in ms for x in m):
        return ls
    i, ms = raros[0]
    if sorted(len(m) for m in ms) != [1, 2]:
        return ls
    # ⚠️ de una ronda de más abajo: en la misma ronda no es «el que siguió»
    prox = next((j for j in range(i + 1, len(ls)) if RONDA.search(ls[j]) and not SEP.search(ls[j])), None)
    if prox is None:
        return ls
    luego = {norm(x) for j, mm in bat if j > prox for m in mm for x in m} - {''}
    dos = next(m for m in ms if len(m) == 2)
    uno = next(m for m in ms if len(m) == 1)
    if norm(uno[0]) in luego or sum(norm(x) in luego for x in dos) != 1:
        return ls
    out = list(ls)
    marcos = list(_MARCO_LLENO.finditer(ls[i]))
    a = next(k for k, m in enumerate(marcos[:-1])
             if not SEP.search(ls[i][m.end():marcos[k + 1].start()]))
    out[i] = ls[i][:marcos[a].end()] + ' 🆚 ' + ls[i][marcos[a + 1].start():]
    return out


def _titulo_con_vs(l):
    """`•••CUARTOS•••<:VS:…>` -> `•••CUARTOS•••`: el «VS» de adorno de un título no es una batalla. Sólo si, sacando la
    ronda, no queda ninguna letra de ningún lado."""
    if not SEP.search(l) or not (RONDA.search(l) or TERCER_ENC.search(l)):
        return l
    con = [x for x in SEP.split(l) if norm(x)]
    if len(con) != 1:
        return l
    m = RONDA.search(con[0]) or TERCER_ENC.search(con[0])
    if not m or norm(con[0][:m.start()] + con[0][m.end():]):
        return l
    return SEP.sub('', l).rstrip()


def _dos_batallas(l):
    """`[A] 🆚 [B] [C] 🆚 [D]` -> dos renglones. Un solo marco en cada punta, dos en el medio, y al partir ahí quedan
    batallas del mismo tamaño. ⚠️ `[A] [B] 🆚 [C] [D]` son dos duplas: tienen dos marcos en las puntas y no se tocan."""
    cortes, desde, cuantos = [], 0, []
    for m in list(SEP.finditer(l)) + [None]:
        fin = m.start() if m else len(l)
        ms = list(_MARCO_LLENO.finditer(l, desde, fin))
        cuantos.append(len(ms))
        if len(ms) == 2:
            cortes.append(ms[0].end())
        desde = m.end() if m else fin
    if len(cuantos) < 3 or cuantos[0] != 1 or cuantos[-1] != 1 or 2 not in cuantos or set(cuantos) - {1, 2}:
        return [l]
    tam, cur = [], 1
    for x in cuantos[1:]:
        cur += 1
        if x == 2:
            tam.append(cur)
            cur = 1
    tam.append(cur)
    if len(set(tam)) != 1:
        return [l]
    out, a = [], 0
    for c in cortes:
        out.append(l[a:c])
        a = c
    return out + [l[a:].lstrip()]


#: 🧩 el casillero que dice entre paréntesis quién lo llenó: «Ganador (Jaber 🇪🇸) vs Ganador (Julda 🇨🇴)» (COMPE DE FREESTYLE,
#: WOF, 19/12/2026). El lector sacaba el paréntesis y quedaba «Ganador 🆚 Ganador», que el bot le preguntó al organizador
CASILLERO_LLENO = re.compile(r'(?<![^\W_])(?:ganador(?:a|es)?|winner)(?:[ \t]+(?:de[ \t]+)?(?:la[ \t]+|el[ \t]+)?(?:batalla|semi[ \t]*final|semis?|'
                             r'cuartos?|octavos?|llave|cruce)?[ \t]*#?\d{0,2})?[ \t]*\([ \t]*([^()\n]*[^\W\d_][^\W_][^()\n]*)\)', re.I)


#: 🧩 y el que lo dice sin paréntesis, con su bandera: «Ganador kuni 🇦🇷 🆚 panchok 🇨🇱» (WOF, 30/12/2026) es Kuni. Contaba 10
#: raperos donde compitieron 8, y en la página pasaba de cuartos «Ganador kuni». ⚠️ Con bandera y sin dos puntos: «Ganador
#: semifinal 1» es un casillero, y «Ganador: WALKER», el resultado
CASILLERO_CON_NOMBRE = re.compile(r'(?<![^\W_])ganador(?:a|es)?[ \t]+(?!(?:(?:del?|la|el|batalla|semi\w*|cuartos?|octavos?|llave|cruce|ronda|'
                                  r'previa|[sqco]f)[ \t]*#?\d{0,2}|#?\d{1,2})(?![^\W_]))'
                                  r'(?=[^\W_](?:(?!\bvs\b|🆚)[^\n:])*?[\U0001F1E6-\U0001F1FF\U0001F3F3])', re.I)


#: el número de la batalla pegado al nombre: «3.Hanzo vs DarnBless» (WOF, 14/12/2026), al lado de «1. Meta» y «2. RanaMexica»
NUM_PEGADO = re.compile(r'^([ \t>*_]*)\d{1,2}\.(?=[^\W\d_]{2})')


def _sin_codigos(l):
    """El renglón de una batalla sin los códigos `[SF1]`, la etiqueta «Semifinal 1.» ni el «Ganador (…)» que ya dice quién
    es. Ver `COD_CRUCE` y `CASILLERO_LLENO`."""
    l = REPLICA_PAR.sub('', ETIQ_CRUCE.sub(r'\1', NUM_PEGADO.sub(r'\1', l, count=1), count=1))
    l = CASILLERO_CON_NOMBRE.sub('', CASILLERO_LLENO.sub(lambda m: m.group(1).strip(), l))
    if not COD_CRUCE.search(l):
        return l
    sin = COD_CRUCE.sub('', l)
    # ⚠️ y sin ningún otro marco: en `[nc] [g8] 🆚 [Mau Kc] [Denik]` (CARABOBO, FFA) «g8» es una persona
    return sin if not re.search(r'[\[⌞]', sin) and all(re.search(r'[^\W_]', x) for x in SEP.split(sin)) else l


def _lado_dicho(dicho, lados):
    """El lado que nombra lo que dice el final del renglón: el mismo nombre, o uno solo que se le parezca. `None` si no."""
    k = norm(dicho)
    if not k:
        return None
    ig = [n for n in lados if norm(n) == k]
    if len(ig) == 1:
        return ig[0]
    pa = [n for n in lados if _parecido(dicho, [n])]
    return pa[0] if len(pa) == 1 and not ig else None


#: ✍️ la marca, adentro de la negrita, de que la llave lo dice con PALABRAS («➔ Ganador: KUNI», «= Masino») y no sólo con un
#: adorno: es un carácter invisible. Una negrita se gana la confianza en su llave (`_por_negrita()`); lo escrito, no
DICHO = '\u2063'


def _en_negrita(seg, dicho=False):
    """El pedazo de renglón de un lado, en negrita: `[KUNI]` -> `[**KUNI**]`, `KUNI` -> `**KUNI**`."""
    if '**' in seg:
        return seg
    d = DICHO if dicho else ''
    if len(_MARCO_LLENO.findall(seg)) == 1:
        return re.sub(r'([\[⌞])[ \t]*([^\[\]⌞⌝\n]*[^\W_][^\[\]⌞⌝\n]*?)[ \t]*([\]⌝])', r'\1**' + d + r'\2**\3', seg, count=1)
    m = re.match(r'^([ \t>*_•·▪️\-–—#]*)(.*?)([ \t]*)$', seg)
    return m.group(1) + '**' + d + m.group(2) + '**' + m.group(3)


def _quien_gano_en_el_renglon(l):
    """`(renglón, ganador)`: el renglón sin la anotación del final ni el trofeo, con el que ganó en negrita, y su nombre
    (`None` si no lo dice). Ver `COLA_GANADOR` y `TROFEO_LADO`."""
    seps = list(SEP.finditer(l))
    if not seps:
        return l, None
    dicho = None
    cola = l[seps[-1].end():]
    m = COLA_GANADOR.search(cola)
    if m and re.search(r'[^\W_]', cola[:m.start()]):
        dicho = re.sub(r'[\[\]⌞⌝]', ' ', re.sub(r'\([^()\n]*\)?', ' ', m.group(1)))
        dicho = _sin_marcas(_DICHO.sub('', dicho).strip(_PUNTAS_PODIO))
        l = l[:seps[-1].end()] + cola[:m.start()].rstrip()
    con_palabras = bool(dicho and norm(dicho))
    trofeos = TROFEO_LADO.findall(l)
    if trofeos:
        l = TROFEO_LADO.sub(r'\1\2\3', l)
        if not dicho and len(trofeos) == 1:
            dicho = _sin_marcas(trofeos[0][1])
    lados = nombres_de_linea(l) if dicho else []
    g = _lado_dicho(dicho, lados) if len(lados) >= 2 else None
    if g is None:
        return l, None
    segs, sp = SEP.split(l), [x.group(0) for x in SEP.finditer(l)]
    if len(segs) == len(lados):
        segs[lados.index(g)] = _en_negrita(segs[lados.index(g)], con_palabras)
        l = segs[0] + ''.join(a + b for a, b in zip(sp, segs[1:]))
    return l, g


def _renglones(ls):
    """Cada renglón de la llave, con lo de arriba resuelto. El ganador de la FINAL dicho en su renglón pasa a ser la línea
    `CAMPEÓN: X`, si la llave no trae otra."""
    out, final, camp = [], False, None
    for l0 in ls:
        l0 = _titulo_con_vs(l0)
        if not SEP.search(l0):
            m = RONDA.search(l0)
            if m:
                final = nombre_de_ronda(m.group(1)) == 'FINAL'
            elif TERCER_ENC.search(l0):
                final = False
            out.append(l0)
            continue
        for l in _dos_batallas(l0):
            l, g = _quien_gano_en_el_renglon(_sin_codigos(l))
            out.append(l)
            if final and g:
                camp = (len(out), g)
    if camp and not CAMPEON.search('\n'.join(out)):
        out.insert(camp[0], 'CAMPEÓN: ' + camp[1])
    return out


#: «Ganador PANCHOK 🏆», «Primero: 1200 🏆», «1: TOKIO 🇦🇷»: el podio sin la palabra CAMPEÓN, debajo de la final
PODIO_SUELTO = re.compile(r'^[\W_]*(?:(ganador(?:a|es)?|primer[oa]|1\s*[°º]?)|(segund[oa]|2\s*[°º]?)|(tercer[oa]|3\s*[°º]?))'
                          r'[ \t]*(?:[*_`]*[ \t]*[:.)\-–—][ \t]*|[ \t]+|$)(.*)$', re.I)


def _es_finalista(resto, lados):
    """¿Lo que dice el podio es uno de los que pelearon la final? El mismo nombre, con las letras repetidas juntas
    («PANCHOOOK» es Panchok), la misma mención o el mismo equipo. Sin parecidos, como `_corona_de_finalista()`."""
    junta = lambda x: re.sub(r'(.)\1+', r'\1', norm(HISTORIA.sub('', x)))     # noqa: E731
    k = junta(resto)
    return _corona_de_finalista(resto, lados) or bool(k and any(k == junta(n) for n in lados)) \
        or bool(_equipo(resto) and any(_equipo(resto) == _equipo(n) for n in lados))


def _podio_sin_campeon(ls, _junto=False):
    """La llave que dice quién ganó la final sin escribir CAMPEÓN: `Ganador X`, `Primero: X`, `1: X`, o la 👑 que aparece
    recién en la final. ⚠️ SÓLO SI NOMBRA A UN FINALISTA y abajo de la final: «GANADOR DEL ROL: …» no es nadie.

    👑 La corona pegada a un lado: GG SANGRERAP 4 (FDS, #525) la lleva en todas las rondas y ese lado PERDIÓ la final (es
    el campeón anterior), así que sólo vale si en toda la llave está nada más que en la final (SUPREMACIA 1, CEU, #791:
    «7️⃣ Geoka🇦🇷 👑 🆚 Fin🏳️‍⚧️», sin podio)."""
    if CAMPEON.search('\n'.join(ls)) or not any(CORONA in l or PODIO_SUELTO.match(l) for l in ls):
        return ls
    ifin, final = -1, False
    for i, l in enumerate(ls):
        ns = nombres_de_linea(l)
        m = RONDA.search(l)
        if m and not ns:
            final = nombre_de_ronda(m.group(1)) == 'FINAL'
        elif CONTRA.search(l) and len(ns) >= 2 and (final or (m and nombre_de_ronda(m.group(1)) == 'FINAL')):
            ifin = i
    if ifin < 0:
        # la final escrita en tres renglones («ojos» / «vs» / «player», WOF): se mira con los renglones ya juntos
        junto = unir_continuadas('\n'.join(ls)).split('\n') if not _junto else ls
        return _podio_sin_campeon(junto, True) if junto != ls and len(junto) < len(ls) else ls
    lados, out = nombres_de_linea(ls[ifin]), list(ls)
    puesto = False
    i = ifin + 1
    while i < len(out):
        m = PODIO_SUELTO.match(out[i])
        if m and not CONTRA.search(out[i]):
            et = 'CAMPEÓN' if m.group(1) else 'SUBCAMPEÓN' if m.group(2) else '3ER PUESTO'
            resto, j = _sin_marcas(m.group(4).strip(_PUNTAS_PODIO + CORONA + '\U0001F3C6\U0001F947')), i
            if not norm(resto) and m.group(1) and m.group(1)[:1] in 'gG':
                j = next((k for k in range(i + 1, len(out)) if out[k].strip()), i)
                resto = _sin_marcas(out[j].strip(_PUNTAS_PODIO + CORONA + '\U0001F3C6\U0001F947')) if j > i else ''
            if et == 'CAMPEÓN' and not puesto and norm(resto) and _es_finalista(resto, lados):
                out[i:j + 1] = ['CAMPEÓN: ' + resto]
                puesto = True
            elif puesto and et != 'CAMPEÓN' and norm(resto) and (et == '3ER PUESTO' or _es_finalista(resto, lados)):
                out[i] = et + ': ' + resto
        i += 1
    if not puesto:
        con = [n for n in lados if CORONA in n]
        antes = '\n'.join(l for k, l in enumerate(ls) if k != ifin and CONTRA.search(l))
        if len(con) == 1 and CORONA not in antes:
            out.insert(ifin + 1, 'CAMPEÓN: ' + con[0].replace(CORONA, '').strip())
    return out


#: 👯 el marcador de un equipo con su número: «Dupla 4», «Equipo #2», «TEAM 3». Ver `_duplas_numeradas()`. ⚠️ «Grupo N» no: es una
#: fase de todos contra todos (`GRUPO_CAB`), no los que rapean juntos
_NUM_EQUIPO = r'(?:duplas?|d[uú]os?|parejas?|equipos?|teams?|bandos?|tr[ií]os?)[ \t]*(?:n[°º][ \t]*)?#?[ \t]*(\d{1,2})(?![^\W_])'
_NUM_INICIO = re.compile(r'[ \t]*' + _NUM_EQUIPO + r'[ \t]*[:：]?[ \t]*', re.I)
#: el renglón que dice quiénes son: «Dupla 1: Ana 🇦🇷 + Beto 🇨🇱»
_NUM_QUIENES = re.compile(r'^[^\w\n(\[⌞]*' + _NUM_EQUIPO + r'[ \t]*[:：.)\-–—=][ \t]*(\S.*)$', re.I)
#: el adorno de las puntas de un lado, que se queda donde está (el negrito dice quién pasó)
_PUNTAS = re.compile(r'^([\s*_~`>#•·▪\-–—]*)(.*?)([\s*_~`\-–—]*)$', re.S)
#: el podio con el equipo detrás de los dos puntos: «🏆 CAMPEONES: Dupla 1 (Ana & Beto)», «🥉tercer puesto: (Ana & Beto)»
_PODIO_DOS_PUNTOS = re.compile(r'^([^:：\n]*(?:campe[oó]n|ganador|puesto|lugar|finalista)[^:：\n]*[:：][ \t]*)(\S.*)$', re.I)


def _entre_parentesis(s):
    """Lo de adentro si TODO `s` es un paréntesis —con sus paréntesis anidados bien contados—, o `None`."""
    s = s.strip()
    if s[:1] != '(' or s[-1:] != ')':
        return None
    hondo = 0
    for i, c in enumerate(s):
        hondo += (c == '(') - (c == ')')
        if not hondo and i < len(s) - 1:
            return None
    return None if hondo else s[1:-1]


def _pareja(s):
    """«Ana 🇦🇷 & Beto (suplente) 🇨🇱» -> «Ana 🇦🇷 + Beto 🇨🇱», o `None` si ahí no hay dos o más."""
    ms = [re.sub(r'[ \t]+', ' ', x).strip() for x in re.split(r'[+&]', re.sub(r'\([^()]*\)', ' ', s))]
    return ' + '.join(ms) if len(ms) > 1 and all(norm(x) for x in ms) else None


def _lado_con_numero(s, quienes):
    """Un lado escrito «Dupla 4 (Ana & Beto)», «(Ana & Beto)» o «Dupla 4», con sus integrantes; o `None` si no es eso.

    ⚠️ Lo que dice el paréntesis manda sobre la lista de arriba: en la final va el suplente, no el que se anotó."""
    pre, medio, pos = _PUNTAS.match(s).groups()
    n, resto = None, medio
    while True:
        m = _NUM_INICIO.match(resto)
        if not m:
            break
        n, resto, anterior = m.group(1), resto[m.end():], n
        if anterior and not resto:
            return None                       # «Dupla 3 Dupla 1» y nada más: no se sabe cuál
    dentro = _entre_parentesis(resto)
    e = _pareja(dentro) if dentro is not None else (quienes.get(int(n)) if n and not resto else None)
    return '%s⌞%s⌝%s' % (pre, e, pos) if e else None


def _duplas_numeradas(t):
    """👯 LA LLAVE DE DUPLAS QUE LAS NOMBRA POR SU NÚMERO, Y LA PAREJA ENTERA ENTRE PARÉNTESIS.

    🔴 PUERTAS TORCIDAS (WOF, #841, 25/12/2026). La lista de arriba dice «Dupla 4: marcos 🇪🇸 + hvnzo 🇨🇱» y los cruces
    «(Julda 🇨🇴 & Soul B 🇮🇶) VS Dupla 4 (marcos 🇪🇸 & hanzo 🇨🇱)». Para este lector —y para el motor— un paréntesis es
    historia, «a quién le ganó»: borraba a los integrantes y quedaba el marcador. «Dupla 4» cobró la semifinal como una
    persona, y de «(Juancito//MCO 🇦🇷 & hanzo (suplente) 🇨🇱)», con un paréntesis adentro del otro, quedó «🇨🇱)», campeón
    con 7.500. Los ocho que rapearon, en cero.

    Un lado que es ENTERO un paréntesis con dos o más nombres, con o sin el marcador adelante, son sus integrantes; y el
    marcador solo, los que dice su renglón de la lista. ⚠️ `gekto🇦🇷(chianluka+makma)` no cambia: ahí hay alguien
    delante, y lo de adentro sigue siendo a quién le ganó. Un marcador que nadie explica queda como vino, y el motor no
    le paga (`equipos.es_marcador()`)."""
    ls = t.split('\n')
    quienes = {}
    for l in ls:
        m = _NUM_QUIENES.match(l)
        if not m or SEP.search(l):
            continue
        r = _PUNTAS.match(m.group(2)).group(2)
        dentro = _entre_parentesis(r)
        e = _pareja(r if dentro is None else dentro)
        if e:
            quienes.setdefault(int(m.group(1)), e)
    for i, l in enumerate(ls):
        corte = SEP.search(l)
        if corte:
            lados = SEP.split(l)
            nuevos = [_lado_con_numero(x, quienes) for x in lados]
            if any(nuevos):
                # el que ya se entendía va en el mismo marco: un renglón mitad con marco y mitad sin él pierde un lado
                ls[i] = ' 🆚 '.join(n or (x if re.search(r'[⌞\[]', x) or not norm(x) else
                                         '%s⌞%s⌝%s' % _PUNTAS.match(x).groups()) for n, x in zip(nuevos, lados))
            continue
        m = _PODIO_DOS_PUNTOS.match(l)
        n = _lado_con_numero(m.group(2), quienes) if m else None
        if n:
            ls[i] = m.group(1) + n
    return '\n'.join(ls)


#: ↩️ UNA TIRA DE ESPACIOS ES UN RENGLÓN (DISCORD TIENE LETRA VOL 1, FFA, #838, 27/11/2026). Quien la escribió separó los
#: renglones con más de cien espacios en vez de bajar de línea: «MR STILL VS DYNOCO ····· CAMPEON: MR STILL BALLIN» era una
#: batalla contra «DYNOCO CAMPEON: MR STILL BALLIN», que cobró una semi, y la llave quedó sin campeón. ⚠️ Cuarenta, y no
#: menos: el lugar vacío de una plantilla (`[              ]`) también son espacios
TIRA_DE_ESPACIOS = re.compile(r'(?<=\S)[ \t\u00a0\u2000-\u200a\u2800\u3000]{40,}(?=\S)')
#: 📣 y en la misma, «DYNOCO VS LAST <@&1503…>»: el aviso a un rol al final de una batalla no es parte del nombre
ROL_AL_FINAL = re.compile(r'(?im)^(.*(?:🆚|\bvs\b).*?\S)[ \t]*(?:<@&\d+>[ \t]*)+$')


def traducir(texto):
    """La llave escrita en el dialecto de otro servidor, en el que este lector lee.

    🔴 LAS TRES LLAVES DE SNAKE RAP NO ENTRABAN, Y NADA FALLABA. Medido el
    27/09/2026 sobre su canal `［🔑］llaves`: RAP EXHIBITION (22/09), GENESIS
    BATTLES (25/09) y SNAKE INSIGNIA 3/8 (26/09) — cero filas, cero
    avisos, cero en la página. El lector se escribió mirando FFA, y Snake
    Rap escribe otro dialecto:

        el separador    `<:VS1:…>`, `<:VS6:…>`, `<:ins:…>`  (FFA: 🆚 o `<:VSF:…>`)
        el marco        `〈SOSA〉`, `「HASSAN🇦🇷」`           (FFA: `⌞x⌝` o `[x]`)
        el equipo       `「HASSAN🇦🇷 ABYSSUS🇵🇦」`, sin `+`  (FFA: `⌞A + B⌝`)
        y con `&`       `[MAKMA🇻🇪&PRRR🇦🇴]` (AGREEMENT DOOMSDAY, de FFA)
        el podio        `<:1erPuesto:…> <@…>`              (FFA: `CAMPEÓN: …`)
        el tercero      `『3er Y 4º PUESTO』` de encabezado  (FFA: `TERCER LUGAR`)
        el cuarto       `[ tkl ] <:ins:…> ( MCO )`, y MCO pasó a cuartos
        la bandera      `<a:Uruguay:…>` (SEVEN STREET, de FFA)  (FFA: 🇺🇾)

    Y los de DIMENSIÓN DEL FREESTYLE (03/10/2026), que tampoco entraban:

        el separador    `<:versus_:…>`, `<<:versus_:…>>`
        el marco        `『PICHULAMC🇱🇰』`
        la ronda        `S E M I F I N A L`, `[ G R A N - F I N A L]`
        la bandera      `<a:Per:…>`, `<a:CL:…>`

    🔑 SE TRADUCE EL TEXTO Y NO SE TOCA EL LECTOR. Cada regla de abajo
    convierte una forma de Snake Rap en la forma de FFA que el lector ya
    sabe leer, así que todo lo que el lector aprendió con FFA —triples,
    revividos, pokémon, el podio que manda— vale igual para ellos. Y la
    prueba de que no se rompe nada es concreta: las llaves de FFA de la
    T1 salen **idénticas, fila por fila**, antes y después.

    ⚠️ LOS MARCOS NUEVOS PASAN A `⌞x⌝` Y NO A `[x]`: `[x]` tiene un tope de
    30 letras (ver `DELIMS`) y un equipo de tres con banderas ya son 30.
    Uno de cuatro se perdería entero y en silencio.

    ⚠️ Y ES IDEMPOTENTE: traducir algo ya traducido no lo cambia, así que
    no importa si alguien lo llama dos veces.
    """
    if not texto:
        return texto or ''
    # 🔴 Y LA TILDE SUELTA, JUNTA CON SU LETRA: «🪙 𝓒𝓪𝓶𝓹𝓮𝓸́𝓷 : JAVIER MILEI» (Opening Especial Pashion, ACAD, #798, 15/12/2026)
    # queda «Campeo´n», con la tilde en un carácter aparte, y no era la palabra CAMPEÓN: el ciclo le dio el título al
    # subcampeón (por un veredicto), y las otras cuatro ediciones quedaron «sin campeón»
    # ↩️ y la tira de espacios que hace de renglón, y el rol pegado al nombre: ver `TIRA_DE_ESPACIOS`
    texto = ROL_AL_FINAL.sub(r'\1', TIRA_DE_ESPACIOS.sub('\n', texto))
    texto = _caja(unicodedata.normalize('NFC', INVISIBLES.sub('', texto)))
    # 🏁 el tercer puesto con otro nombre y la final en un solo renglón (19/12/2026): ver `_renglones()`
    texto = FINAL_EN_MEDIO.sub(r'FINAL\n\1 vs \2', FINAL_BRONCE.sub('TERCER LUGAR', texto))
    # 🔢 el dialecto de LKR: ver `_numeradas()`
    texto = _enfrentamiento(_ronda_pegada(_numeradas(texto)))
    # 🔑 el emoji entre dos `<>` de más: `『A』<<:versus_:…>> 『B』` (DIMENSIÓN DEL FREESTYLE)
    t = re.sub(r'<(<a?:\w+:\d+>)>', r'\1', texto)
    # 🔑 «MATCH 1: P vs L» (la plantilla de doble eliminación, y lo que la IA escribe de una llave en imagen): el
    # número del cruce no es parte del nombre
    t = MATCH_N.sub(r'\1', t)
    t = '\n'.join(l if _CON_MARCO.search(l) else VS_ANIMADO.sub(' 🆚 ', l) for l in t.split('\n'))
    t = VS_PROPIO.sub(' 🆚 ', t)
    # 🏛️ LA RED BULL CREW DE LA ACADEMIA (04/10/2026): `➢〘 PANCHOK 🇨🇱〘:VSr:] KOCHI 🇨🇱〙`. El VS llega como
    # texto, los marcos 〘〙 vienen mal anidados —se sacan: el VS ya separa los lados— y la viñeta ➢ no es nadie
    t = VS_TEXTO.sub(' 🆚 ', t)
    # 🔗 y el «vs» pegado a la bandera y al nombre: `Dios 🇲🇽vsLast 🇺🇾` (WOF, 16/12/2026) era una persona y la final no estaba
    t = VS_PEGADO.sub(r'\1 🆚 ', t)
    # ✏️ el lugar sin llenar de la plantilla de Snake Rap (#831), y el «vs» pegado a la letra de al lado (#818)
    t = SIN_EDITAR.sub(' ', t)
    t = '\n'.join(_vs_pegado(l) for l in t.split('\n'))
    t = re.sub(r'[〘〙]', ' ', t)
    t = re.sub(r'(?m)^[ \t]*[➢➤]+[ \t]*', '', t)
    t = '\n'.join(_vs_de_vineta(l) for l in t.split('\n'))
    t = re.sub(r'<a?:(\w+):\d+>', _pais_del_emoji, t)
    t = re.sub(r':flag_([a-z]{2}):', lambda m: _bandera(m.group(1)), t)
    t = '\n'.join(_sin_espaciar(l) for l in t.split('\n'))
    # el podio: el emoji dice el puesto, y el marco que lo rodea sobra
    t = PODIO_PALABRA.sub(lambda m: ' %s PUESTO: ' % {'p': '1ER', 's': '2DO', 't': '3ER'}[m.group(1)[0].lower()], t)
    t = PODIO_PROPIO.sub(
        lambda m: ' %s PUESTO: ' % {'1': '1ER', '2': '2DO', '3': '3ER'}[m.group(1)], t)
    t = PODIO_TEXTO.sub(
        lambda m: ' %s PUESTO: ' % {'1': '1ER', '2': '2DO', '3': '3ER'}[m.group(1)], t)
    t = re.sub(r'[『「〈][ \t]*(\d(?:ER|DO) PUESTO:)[ \t]*[』」〉]', r'\1', t)
    # los marcos, con el negrito que los envuelve
    t = re.sub(_MD + r'[「〈][ \t]*', '⌞', t)
    t = re.sub(r'[ \t]*[」〉]' + _MD, '⌝', t)
    # 🔑 Y `『x』`, SÓLO EN PAR Y EN LA MISMA LÍNEA: DIMENSIÓN DEL FREESTYLE
    # (03/10/2026) escribe `**『PICHULAMC🇱🇰』<:versus_:…> 『BETELGEUSE🇵🇰』**`.
    # ⚠️ En par porque también hay uno suelto —`『SHADOW🇪🇨 』 『<:versus_:…>
    # 『KASIVA 🇵🇪 』`—, y un `⌞` sin cerrar pegaría la línea de abajo (ver
    # `unir_continuadas()`). ⚠️ Y SIN COMERSE EL NEGRITO de afuera: en DDF
    # envuelve la línea entera, y `**『A』** 🆚 『B』` diría quién pasó
    t = re.sub(r'『[ \t]*([^『』\n]*?)[ \t]*』', '⌞\\1⌝', t)
    # ⚠️ y el que queda solo es un tipeo: `『19🇭🇳 <:versus_:…> 『TUCA🇦🇷』` daba «『19🇭🇳»
    t = re.sub(r'[『』]', '', t)
    # 🔑 el marco con un emoji y nada más es adorno: `CAMPEÓN [<:MEDALLAPRIMERLUGAR:…>] :
    # KASIVADOLARES GRUMITOS HITLER🇻🇪` (DDF). El código del emoji se comía los 60
    # caracteres de `CAMPEON` y el nombre llegaba cortado: «KASIVADOLAR», que no es nadie
    t = ADORNO.sub('', t)
    # 🔑 Y LAS LLAVES `{x}`: Urban Freestyle escribe `**{MHS🇦🇷} VS
    # {Cinexfilo🇻🇪}**` (COMPE DEL VACILE #1, 28/09/2026). Sin esto la llave
    # se leía igual —`VS` separa— pero los nombres quedaban con las llaves
    # pegadas, `{Steven🇨🇴}`, y así entraban al ranking y a ✅ Decidir.
    # ⚠️ SÓLO EN PAR Y EN LA MISMA LÍNEA: una llave vieja de Snake Rap
    # (TOKYO VOL.5) trae una `}` suelta en el título.
    t = re.sub(r'\{[ \t]*([^{}\n]*?)[ \t]*\}', '⌞\\1⌝', t)
    # 🐍 Y `(< x >)` CON ⚔️ EN EL MEDIO: el organizador nuevo de Snake Rap (GALLOS DEL UNDER AMATEUR I, 07/10/2026)
    # escribe `** (< Alexiz 🇦🇷 >) ⚔️ (< Cronox 🇨🇱 >)**` y el cupo vacío `(< >)`, y la llave no entraba: ni el bot ni
    # la página la veían en vivo. ⚠️ Sólo en par y en la misma línea, y nunca una mención (`(<@id>)`); los emojis
    # propios ya se tradujeron arriba. ⚠️ Y la espada separa sólo ENTRE dos marcos: `### ⚔️ ENFRENTAMIENTO 1` es un
    # encabezado
    t = re.sub(r'\([ \t]*<(?![@#:])[ \t]*([^<>()\n]*?)[ \t]*>[ \t]*\)', '⌞\\1⌝', t)
    # 🔑 Y LOS PARECIDOS QUE TODAVÍA NO APARECIERON (Dlx, 07/10/2026: *«agrega también soporte para formatos similares
    # q no han sido agregados todavía»*): ver `MARCOS_MAS` y `VS_ENTRE`
    for a, c in MARCOS_MAS:
        t = re.sub(r'%s[ \t]*([^%s%s\n]*?[^\W_][^%s%s\n]*?)[ \t]*%s' % (a, a, c, a, c, c), '⌞\\1⌝', t)
    t = re.sub(r'(?<=[⌝\]])[ \t]*' + _MD + r'[ \t]*' + VS_ENTRE + r'[ \t]*(?=' + _MD + r'[ \t]*[⌞\[])', ' 🆚 ', t,
               flags=re.I)
    # el cuarto entre paréntesis, DESPUÉS de un separador: es un lado.
    # ⚠️ Sólo con un emoji delante: `(BLOODY) [Cj] [Zignos]` es un refuerzo
    # que no peleó (guía §4.2), y ése no lleva separador.
    t = re.sub(r'(?<=[⌝\]])[ \t]*' + PROPIO + r'[ \t]*\([ \t]*([^()\n]{2,30}?)[ \t]*\)',
               r' 🆚 ⌞\1⌝', t)
    # un emoji propio ENTRE dos marcos es el separador de ese servidor
    # (`<:VSF:…>` no: `SEP` ya lo lee, y la llave de FFA queda como vino)
    t = re.sub(r'(?<=[⌝\]])[ \t]*' + _MD + r'[ \t]*(?!<a?:(?i:vsf?):)' + PROPIO
               + r'[ \t]*(?=' + _MD + r'[⌞\[])', ' 🆚 ', t)
    # 🤝 EL EMOJI DE VS ADENTRO DEL SEGUNDO CORCHETE ES UN SEPARADOR DE EQUIPO: `[A] <vs> [Seko Boy🇨🇴 <vs> Lamborguini 🇦🇷 -
    # Makma 🇻🇪]` (PANDILLAS, Cypherhood, 20/10/2026). La batalla ya tiene su separador afuera, y al borrar el emoji quedaban
    # «Seko Boy» y «Lamborguini» como una persona
    t = re.sub(r'(\][ \t]*🆚[ \t]*\[[^\[\]\n]*?' + _BANDERA + r'{2})[ \t]*<a?:\w*[vV][sS]\w*:\d+>[ \t]*(?=[^\W\d_])',
               r'\1 - ', t)
    # el equipo sin `+`: con « x » entre los nombres, o con una bandera entre cada uno
    t = re.sub(r'⌞([^⌞⌝\n]{1,80})⌝',
               lambda m: '⌞' + _equipo_de_banderas(_equipo_con_x(_equipo_con_ys(m.group(1)))) + '⌝', t)
    # 🤝 80 Y NO 40: un equipo de cuatro con banderas no entraba y quedaba como UNA persona («JD 🇪🇨 - TONY 🇦🇷 - LEITAN 🇦🇷 -
    # Makma 🇻🇪», campeona con 10.000 en la PANDILLAS de Cypherhood, 05/11/2026). Los corchetes de `⌞⌝` ya eran de 80
    t = re.sub(r'\[([^\[\]\n]{1,80})\]',
               lambda m: '[' + _equipo_de_banderas(_equipo_con_x(_equipo_con_ys(m.group(1)))) + ']', t)
    # 👯 «Dupla 4 (A & B)», «(A & B)» y «Dupla 4»: los integrantes en vez del marcador
    t = _duplas_numeradas(t)
    # `3er Y 4º PUESTO` como encabezado: sólo si abajo hay una batalla,
    # así la línea del podio (`3ER PUESTO: X`) no cambia.
    # ⚠️ `split` y no `splitlines`: el salto del final se queda donde estaba
    # 🔧 EL `⌝` QUE FALTA AL FINAL DEL CRUCE (ME QUISIERA MORIR… MULTIVERSE VOL.1, FMS Ceuta, 27/10/2026): `⌞Teo ⌝ ❄️ ⌞ ZiarKI 🇪🇸`
    # sin cerrar, y `unir_continuadas()` le pegaba los tres cruces de abajo: UN cruce de ocho. Si el renglón ya trae un marco
    # cerrado, un separador y el segundo abierto hasta el final, y el que sigue arranca otro marco, el `⌝` era un tipeo
    ls = [_podio_partido(l) for l in t.split('\n')]
    ls = '\n'.join(ls).split('\n')
    for i, l in enumerate(ls):
        if MARCO_SIN_CERRAR.match(l) and next((x for x in ls[i + 1:] if x.strip()), '').lstrip().startswith('⌞'):
            ls[i] = l.rstrip() + '⌝'
    # 🏁 el título con «VS», el código del cruce, dos batallas en un renglón y quién ganó dicho al final (19/12/2026)
    ls = _podio_sin_campeon(_podio_con_medallas(_vs_que_falta(_renglones(ls))))
    for i, l in enumerate(ls):
        # 🔑 Y LA MEDALLA SOLA DE ENCABEZADO: `# ••• 🥉 •••` arriba de la batalla
        # por el tercero (ONE PIECE, FFA 30/09/2026). Sin letras ni números:
        # la batalla de abajo quedaba sumada a las semifinales
        if '\U0001F949' in l and not re.search(r'[^\W_]', l):
            sig = next((x for x in ls[i + 1:] if x.strip()), '')
            if nombres_de_linea(sig):
                ls[i] = 'TERCER LUGAR'
            continue
        m = TERCER_ENC.search(l)
        if not m or RONDA.search(l) or nombres_de_linea(l):
            continue
        # ⚠️ `3ER PUESTO: X` ES EL PODIO, aunque abajo venga una batalla
        if re.match(r'\s*[:：]\s*[^\s*_`~|]', l[m.end():]):
            continue
        sig = next((x for x in ls[i + 1:] if x.strip()), '')
        if nombres_de_linea(sig):
            ls[i] = TERCER_ENC.sub('TERCER LUGAR', l, count=1)
    return '\n'.join(ls)


# 🔴 `(?<!SUB)` Y `(?<!SUB-)` NO SON ADORNO: `SUBCAMPEON: PIPE` matchea
# `CAMPEON:` y devuelve al **segundo** como campeon. Hoy no se nota
# porque la linea del campeon va siempre arriba y `search` se queda con
# la primera, o sea que anda **por el orden en que la gente escribe**.
# Una llave que anuncie primero el subcampeon —o que solo lo anuncie a
# el— daria el ganador dado vuelta, sin fallar.
#
# ⚠️ Y `1ER PUESTO` TAMBIEN ES UNA FORMA REAL, medida: de las 25 llaves
# de hoy, 24 dicen `CAMPEON` y una dice `:1ER PUESTO:┋ …`. Estaba
# contada como «ultima ronda y no dice campeon».
CAMPEON = re.compile(
    r'(?:(?<!SUB)(?<!SUB-)(?<!SUB )CAMPE[OÓ]N'
    r'|\b(?:1\s*(?:ER|RO)|PRIMER)\s+(?:PUESTO|LUGAR))'
    r'\s*:?\s*[*_`~|┋]*\s*([^\n]{1,60})', re.I)
MENCION = re.compile(r'<@!?(\d+)>')


def busca_campeon(texto):
    """El `CAMPEON.search()` de una llave, sin el del TÍTULO: «VENEZUELA CAMPEON DEL MUNDIAL DE COMIDAS» (DW, #670, 27/09/2026)
    decía que el campeón era «DEL MUNDIAL DE COMIDAS», y el de verdad, escrito abajo, no se miraba. Es el primero de abajo
    de la primera batalla; si no hay ninguno ahí, el primero de todos, como antes."""
    t = texto or ''
    m = CAMPEON.search(t)
    if not m:
        return None
    desde = 0
    for l in t.split('\n'):
        if SEP.search(l) and len(nombres_de_linea(l)) >= 2:
            break
        desde += len(l) + 1
    else:
        return m
    return m if m.start() >= desde else CAMPEON.search(t, desde) or m


#: una linea de podio: campeon, subcampeon, tercero, cuarto, MVP. Nunca
#: es una batalla, aunque traiga dos nombres entre corchetes.
CONTRA = re.compile(r'🆚|\bvs\.?\b', re.I)
PODIO = re.compile(
    r'CAMPE[OÓ]N|\bPUESTO\b|\bLUGAR\b|M\.?\s*V\.?\s*P\b', re.I)
#: el segundo puesto. Sirve para deducir al campeon cuando su linea no
#: engancha con nadie: en una final de dos, el otro lado.
# ⚠️ Y `SEGUNDO LUGAR`: así lo escribe DIMENSIÓN DEL FREESTYLE (03/10/2026)
SUBCAMPEON = re.compile(
    r'(?:SUB[\s\-]*CAMPE[OÓ]N|\b(?:2\s*(?:DO|DO\.)|SEGUNDO)\s+(?:PUESTO|LUGAR))'
    r'\s*:?\s*[*_`~|┋]*\s*([^\n]{1,60})', re.I)
# los shortcodes de emoji de Discord: `:flag_ve:`, `:ownerroleicon:`
CORTO = re.compile(r':[a-z0-9_+\-]{2,32}:')
#: el negrito, el subrayado, el tachado y el spoiler de Discord
MARCAS = re.compile(r'\*\*|__|~~|\|\|')


#: lo que cuelga del final de un nombre y no es parte de él. Ver `_sin_marcas()`
COLGADO = re.compile(r'(?:[ \t]*(?::[ \t]*(?:arrow_\w+|trophy|crown|fire|white_check_mark):|[{}]|\U0001F3C6\ufe0f?|➡\ufe0f?|✅))+$')


def _sin_marcas(x):
    """El nombre sin el negrito de Discord: `**PARK JI-SUNG 🇯🇵**` -> `PARK JI-SUNG 🇯🇵`.

    🔴 EL NEGRITO LLEGABA AL RANKING. El 27/09/2026 el pool de temporada
    tenía a alguien llamado `**PARK JI-SUNG **`, con los asteriscos, y en
    el #359 figuraban `**OKAM🇨🇷**` y `OKAM🇨🇷` como dos nombres. `norm()`
    ya los ignoraba para comparar, así que ninguna cuenta estaba mal: lo
    que estaba mal era lo que se MOSTRABA, que es lo que ve la gente.
    """
    # ⚠️ Y SIN EL EMOJI PROPIO QUE NO ERA UNA BANDERA: un nombre nunca
    # contiene `<a:x:123>`, y `norm()` ya lo borraba para comparar.
    # ⚠️ Con el espacio de ANTES y nada más: juntar todos los espacios dobles
    # cambiaba filas de FFA que ya estaban cargadas (TOKYO VOL.13).
    x = re.sub(r'[ \t]*<a?:\w+:\d+>', '', MARCAS.sub('', x)).replace(DICHO, '').strip(' *`')
    # 🏛️ «## 🇵🇪 SOSA 🆚 YOR 🇪🇸»: la ACADEMIA (04/10/2026) escribe cada batalla como un encabezado
    # de Discord y la bandera ADELANTE del primero. El «##» llegaba al nombre —«## 🇵🇪 SOSA» era otra
    # persona que «SOSA 🇵🇪»— y la bandera adelante se mostraba así. Va al final, como en el resto
    # ❝ y la cita de Discord: `> Force 🇲🇽 VS > …` (REGIONAL LA HABANA, UFLUC, #804, 17/12/2026) dejó de campeón a «> Force»
    x = re.sub(r'^(?:(?:#{1,3}|>{1,3})[ \t]+)+', '', x)
    # y lo que quedó colgando del final: la llave sin abrir (`sosa }`), el trofeo o la flecha (`teito: arrow_right:`, WOF)
    x = COLGADO.sub('', x) or x
    # 🔑 Y EL EMOJI DE ADORNO DELANTE DEL NOMBRE: `💀 Carlosmo`, `⚔️ Steve de minecraft` (19 CUP HALLOWEEN, DDF, 31/10/2026).
    # `norm()` ya lo ignoraba para comparar; lo que quedaba mal era lo que se mostraba, y a quien no está en la Lista lo
    # dejaba en el ranking con el emoji pegado. ⚠️ Las banderas no: son el país (y por eso son rangos, ver `_EMOJI_ETIQUETA`)
    x = re.sub('^[%s]+[ \t]*' % _EMOJI_ETIQUETA, '', x)
    m = re.match('^((?:%s{2}[ \t]*)+)(\\S.*)$' % _BANDERA, x)
    if m:
        # 🔑 y la misma bandera a los dos lados, una vez: `🇪🇸Rfran🇪🇸` (FVS) es «Rfran🇪🇸», no «Rfran🇪🇸 🇪🇸»
        adelante = re.sub(r'\s', '', m.group(1))
        x = m.group(2).rstrip() if m.group(2).rstrip().endswith(adelante) else \
            m.group(2).rstrip() + ' ' + adelante
    return x.strip(' *`')


def norm(s):
    """El nombre sin emojis, menciones, tildes ni puntuacion.

    ⚠️ LOS EMOJIS SE SACAN PORQUE SON LA BANDERA, no el nombre. `andre 🇨🇱`
    en cuartos y `andre` en semis son la misma persona, y compararlos con
    el emoji adentro los separa.
    """
    s = re.sub(r'<a?:\w+:\d+>', '', s or '')
    s = MENCION.sub('', s)
    # ⚠️ Y LOS SHORTCODES TAMBIEN SON BANDERA. `CAMPEON:OG:flag_ve:` daba
    # `ogflagve`, que contra `OG` saca 0,40 de parecido y no engancha con
    # nadie. Es el mismo motivo que el emoji personalizado: lo que sobra
    # es el pais, no el nombre.
    s = CORTO.sub('', s)
    s = ''.join(c for c in s if not (0x1F000 <= ord(c) <= 0x1FAFF))
    s = unicodedata.normalize('NFKD', s.lower())
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]', '', s)


#: la semilla adelante del nombre: «`05` **Lrs**» (DEM UZBEKISTAN FECHA 3, FFA, 13/10/2026)
SEMILLA = re.compile(r'^\s*`\s*\d{1,3}\s*`\s*')
#: el nombre escrito y su cuenta al lado: «**Lrs** 🇦🇷 - <@1385…>»
NOMBRE_Y_MENCION = re.compile(r'^(.*?\S)\s+[-–—]\s+(<@!?\d+>)\s*$')


def _semilla_mencion(x):
    """🔑 `` `05` **Lrs** 🇦🇷 - <@1385…> `` -> `<@1385…>🇦🇷`: sin la semilla, y por la CUENTA.

    DEM UZBEKISTAN FECHA 3 (FFA, 13/10/2026) escribe cada lado así, y el nombre salía «05\\` Lrs 🇦🇷 - LRS»: no era el
    «LRS» de cuartos, y la tabla tuvo cinco personas que no existen («01\\` asuka la homosexual 🇪🇸 - Marcos», «06\\` Trot
    🇪🇸 - Trot»…). La mención es quién es —«asuka la homosexual» es el apodo de Marcos esa noche—, así que queda la
    forma que el lector ya sabe leer (`[<@…>🇪🇨]`, la de MARRUECOS EN VENTA), con su bandera."""
    s = SEMILLA.sub('', x or '')
    m = NOMBRE_Y_MENCION.match(s)
    if m and norm(m.group(1)):
        b = re.findall('[\U0001F1E6-\U0001F1FF]{2}', m.group(1))
        return m.group(2) + (b[0] if b else '')
    return s


def nombres_de_linea(l):
    """Los competidores de una linea, en orden. [] si no es una batalla.

    🔑 CADA `🆚` SEPARA UN LADO, Y LOS NOMBRES ENMARCADOS JUNTOS DENTRO DE
    UN LADO SON UN EQUIPO. Es lo que dice la notacion, y es lo que la guia
    de formatos de Dlx (23/09/2026, §3.3) llama formato hibrido:

        [MINIBOY] 🆚 [SNOW] 🆚 [VELATZ] 🆚 [GUS]      cuatro individuales
        [SNOW] [VELATZ] 🆚 [PRR] [SIX]               dos duplas
        [PRR] [SIX] [SNOW] 🆚 [COLESITO] [BLOODY] [MAKMA]   dos trios
        [Sudaka] [Adachi] 🆚 [L] [Shadow] 🆚 [Mcnadie] [nc]  tres duplas

    🔴 HASTA EL 24/09/2026 SE CONTABAN LOS MARCOS Y NO LOS LADOS. `[nc] [g8]
    🆚 [Mau Kc] [Denik]` salia como una batalla de CUATRO donde pasan dos,
    y cada eliminado cobraba la ronda completa. Es una dupla: por la regla
    §3.2 de la guia —«los puntos SE DIVIDEN»— cada uno cobra la mitad. O
    sea que las duplas perdedoras de CARABOBO cobraban el doble, y por eso
    su campeon quedaba por debajo de un semifinalista.

    ⚠️ EL MARCO SIGUE SIRVIENDO SIN SEPARADOR, y sigue sirviendo PARA LEER
    CADA LADO: en `⌞fokox⌝ <:VSF:…> ⌞Sin limites⌝ <:VSF:…> nhp` cada lado
    tiene un marco o ninguno, y el que no tiene marco tambien es un lado
    —`nhp` fue el que paso—. Lo que se tira es lo que esta afuera de los
    marcos DE UN LADO QUE SI LOS TIENE: `(BLOODY) [Cj] [Zignos]` es el
    equipo Cj + Zignos, y `(BLOODY)` un refuerzo que no peleo (§4.2).
    """
    # 🔑 EL EQUIPO CON NOMBRE Y SUS INTEGRANTES ENTRE PARÉNTESIS: `[El hijo y el primo del sol (Nemi y
    # Personality)]`, octavos de FFA del 08/10/2026. Pasaba de los 30 del marco y no tenía `+`, así que el
    # lado se caía entero y Nemi y Personality no figuraban. Los que pelean son los de adentro
    # ⚠️ Y SI LO DE AFUERA TIENE SU BANDERA ES UNA PERSONA, NO EL NOMBRE DE UN EQUIPO: `『 Usagi 🇨🇴 ( Mau Kc 🇨🇴 + Gutan 🇲🇽 )
    # 』 🆚 『 CJ 🇻🇪 ( Bloody 🇨🇴 + Volk 🇲🇽 ) 』` (DW, #670, 27/09/2026) es la final de Usagi contra CJ con sus refuerzos; leída
    # así, la jugaban los refuerzos y el campeón (CJ) no estaba
    l = EQUIPO_NOMBRADO.sub(lambda m: m.group(0) if re.search(_BANDERA + '{2}', m.group(0)[:m.start(2) - m.start()]) else
                            m.group(1) + re.sub(r'\s+(?:y|e)\s+|\s*&\s*', ' + ', m.group(2)) + m.group(3), l)
    # la viñeta se mira antes de que la etiqueta del cruce se la lleve: ver `_lado_corto_vale()`
    con_vineta = l
    # 🔑 Y LA ETIQUETA DEL CRUCE: `• Cruce 1: JULIX vs NUMBER`, `• Semifinal 1: PICHULA vs CRISZJ` (19 CUP, DDF,
    # 10/10/2026). «• Semifinal 1: PICHULA» era una persona: el campeón de la VOL. 2 no salía de su semi, y CrisZJ
    # —tercero en el podio—, Jeixder, Lrs y Keider se quedaban sin puntos
    if SEP.search(l):
        l = ETIQUETA_CRUCE.sub('', l)
    if SEP.search(l):
        lados, cortos = [], []
        segs = SEP.split(l)
        for seg in segs:
            enm = []
            for d in DELIMS:
                enm = [x.strip() for x in d.findall(seg) if norm(x)]
                if enm:
                    break
            # ⚠️ UN MARCO QUE YA ES UN EQUIPO NO SE JUNTA CON OTRO: no
            # existen equipos de equipos. Si un separador no se reconoce,
            # dos equipos caen en el mismo pedazo; juntarlos daria uno de
            # seis. Cada uno queda como su propio lado.
            if len(enm) >= 2 and any(re.search(r'[+,&]', x) for x in enm):
                lados.extend(enm)
            elif len(enm) >= 2:
                lados.append(' + '.join(enm))
            elif len(enm) == 1:
                lados.append(enm[0])
            else:
                t = re.sub(r'[⌞⌝\[\]]', '', seg).strip(' .·▪️♠︎-–—*_`')
                # 🔴 UN EQUIPO SE MIDE POR INTEGRANTE, NO ENTERO. El tope de 28
                # es para que un texto suelto no pase por nombre; aplicado al
                # equipo entero, uno de cuatro entraba justo (27) y uno de
                # ocho se caía. Ver `DELIMS`.
                partes = [p for p in re.split(r'[+&]', t) if norm(p)]
                if (len(partes) > 1 and all(len(norm(p)) <= 28 for p in partes)) \
                        or 1 < len(norm(t)) <= 28:
                    lados.append(t)
                # 🔑 el lado de un carácter, `- L VS LIZENINN` (LKR, #597): se queda sólo si `_lado_corto_vale()`
                elif len(norm(t)) == 1:
                    cortos.append(len(lados))
                    lados.append(t)
        if cortos and not _lado_corto_vale(con_vineta, len(segs), lados, cortos):
            lados = [x for i, x in enumerate(lados) if i not in cortos]
        # el cupo vacío no es un lado: `X 🆚 [SUPLENTE]` es X que pasa solo
        n_lados = len(lados)
        lados = [x for x in lados if norm(x) not in VACIO]
        if len(lados) >= 2:
            # 🔑 sin el refuerzo ni la «R» suelta: ver `sin_refuerzos()`
            return [sin_refuerzos(_sin_marcas(_semilla_mencion(x))) for x in lados]
        if len(lados) < n_lados:
            return []
        # 🔑 UN LADO Y EL OTRO VACÍO A LA VISTA (`⌞Geoka 🇦🇷⌝ 🆚 ⌞⌝`): un cruce
        # que espera rival. Dos Generaciones Vol 2 (FFA, 01/10/2026) puso así a
        # dos ganadores de Octavos: sin esto no estaban en Cuartos y su grupo
        # quedaba sin ganador. No es una fila —`filas_de()` pide dos lados— y
        # sin ganador tampoco es una duda: no hay a quién preguntar
        if len(lados) == 1 and VACIO_MARCO.search(l):
            return [sin_refuerzos(_sin_marcas(_semilla_mencion(lados[0])))]
    # ⚠️ SIN NOMBRE NO HAY LADO: el hueco `⌞ + ⌝` o `［ ］` de la plantilla daba
    # lados «+» o vacíos, una batalla que nadie ganó —y la página creía que
    # se jugaba la final mientras iban los cuartos—. 🔴 Pero una MENCIÓN sí es
    # alguien, aunque `norm()` la borre: MARRUECOS EN VENTA escribe sus
    # octavos sólo con `[<@…>🇪🇨]`, y sin esto se caían sin preguntar.
    for d in DELIMS:
        hay = [x.strip() for x in d.findall(l)
               if (norm(x) or MENCION.search(x)) and norm(x) not in VACIO]
        if len(hay) >= 2:
            return [sin_refuerzos(_sin_marcas(_semilla_mencion(x))) for x in hay]
    return []


#: el lugar vacío de la plantilla: `⌞⌝`, `⌞ ⌝`, `[ ]`. El rival que todavía no se sabe
VACIO_MARCO = re.compile(r'⌞\s*⌝|\[\s*\]')

#: 🔑 la viñeta de una lista de batallas: `- L VS LIZENINN` (RED BULL COLOMBIA, LKR, #597, 09/11/2026). Ver
#: `_lado_corto_vale()`. ⚠️ El `*` sólo con espacio detrás: `**L**` es negrita, no una viñeta. ⚠️ Y sin la cita `> `
#: delante: la etiqueta del cruce no la saca, y el lado salía «> - L»
VINETA = re.compile(r'^\s*(?:[-–—•·▪▫▸►➢➤◦‣]|\*\s)')


def _lado_corto_vale(l, segs, lados, cortos):
    """🔑 ¿El lado de UN carácter de este renglón es una persona? `l` es el renglón como vino, `segs` cuántos pedazos dejó
    el «vs», `lados` los lados con nombre y `cortos` las posiciones de los de un carácter dentro de `lados`.

    🔴 RED BULL COLOMBIA (LKR, #597, 09/11/2026) escribe `- L VS LIZENINN`, `- L VS MINIBOY` y `- RICARD VS L`. Un lado
    sin marco pedía dos caracteres —el tope es para que un texto suelto no pase por nombre—, así que «L» se caía y con
    él el renglón entero: L, Lizeninn, Majiztral y Number VE quedaban sin fila, el evento contaba 14 personas en vez de
    16 (escala 8-15 y no 16+, la de todos), Majiztral vs RICARD quedó sin ganador y la duda de octavos «Miniboy vs
    NUMBER» le llegó al organizador cuando la llave ya la contestaba. Es lo que Dlx vio en la 5.79 —*«una compe de
    cuartos no debería tener 8 personas?»*—: el octavo era L.

    Vale sólo así, que es la forma de una batalla y no la de un texto suelto:
    - el renglón empieza con una viñeta (`VINETA`) y tiene el «vs» (`SEP`);
    - hay UN lado corto y todos los demás pedazos son nombres: `① [  ] vs [  ]` (la plantilla de FDS) no, porque del
      otro lado no hay nadie, y `- L VS` (el rival abajo) tampoco;
    - y no es una modalidad: `- 1 VS 1`, `- 2 VS 2 | 4 minutos` (un número contra algo que empieza con un número).
    ⚠️ NO SÓLO LETRAS: «7» es una persona de verdad (FFA, #355 y #462), así que se pide un carácter y no una letra.
    Entre marcos ya entraba (`DELIMS` acepta uno); sin marco se habría caído igual que L.
    ⚠️ Y «DENTRO DE UNA RONDA» LO PONE EL LECTOR, no este renglón: `_rondas_crudas()` toma una batalla debajo de un
    título de ronda, y las de antes del primero sólo si forman una ronda (la previa sin título de FVS UNDER, el play-in)
    o, sin ningún título, la escalera de una llave (`_rondas_por_forma()`, `_rondas_por_mitades()`). Un renglón así
    suelto arriba de todo no pasa a ser una batalla.
    🔴 PERO DEJA DE SER EL TÍTULO DEL EVENTO (`llaves_a_entrada.titulo()` salta las batallas), y eso es identidad: LKR
    del 16/11/2026 (msg 1572068382935875685) se llamaba «- L VS MOSQUI» por su renglón «- 🇨🇴L VS MOSQUI🇦🇷» y pasa a
    «(sin titulo)», como la #654 de ese mismo día. Ver el punto 2 de la auditoría del 19/11 y `llaves_web.limpio()`."""
    if len(cortos) != 1 or len(lados) != segs or segs < 2 or not VINETA.match(l):
        return False
    corto = norm(lados[cortos[0]])
    otros = [norm(x) for i, x in enumerate(lados) if i != cortos[0]]
    if any(len(o) < 2 for o in otros):
        return False
    return not (corto.isdigit() and any(o[:1].isdigit() for o in otros))


def unir_continuadas(texto):
    """Junta las lineas que son la continuacion de la de arriba.

    🔴 UN EQUIPO PARTIDO EN DOS LINEAS SE PERDIA ENTERO, y costo la
    mitad de la primera llave de la T1. Medido el 22/09/2026 sobre
    «EL RAP FECHA 5» (FFA, #349), comparando el mensaje contra lo que
    entro al Sheet:

        cuartos          4 en el mensaje  ->  2 cargadas
        semis            2                ->  2
        final            1                ->  0
        campeon/subcampeon   declarados   ->  ninguno

    O sea que los **10.000 puntos del campeon y los 7.500 del
    subcampeon no se asignaron a nadie**, y el resto entro a medias:
    `⌞Hassan🇪🇬 +` se cargo asi, sin sus dos companeros, porque el `⌝`
    estaba en la linea siguiente.

    ⚠️ NO FALLABA. Salian 4 batallas de 7, el evento quedaba ✅ en
    `Eventos Procesados` y nadie tenia con que darse cuenta. Es la forma
    de siempre: un resultado plausible en vez de un error.

    ⚠️ LA REGLA ES EL BALANCE DE `⌞ ⌝`, no una heuristica de «parece
    corta». Si una linea abre mas de lo que cierra, lo que sigue es
    suyo. Es exacto y no pide ningun umbral — la misma clase de regla
    que separa estructura de dibujo en las banderas.

    ⚠️ Y SE CORTA EN UNA LINEA VACIA O EN UN ENCABEZADO DE RONDA. Un
    `⌝` que falta por un error de tipeo pegaria el resto del mensaje a
    esa linea: el limite evita que un descuido se coma la llave entera.
    """
    def _abiertas(s):
        return s.count('⌞') - s.count('⌝')

    def _sigue(s):
        """¿Esta linea esta a medias? Tres señales, todas exactas.

        ⚠️ NINGUNA ES «la linea parece corta». Un umbral acá haria que
        el resultado dependa de como escriba cada uno.
        """
        # 1 · un delimitador abierto sin cerrar
        if _abiertas(s) > 0:
            return True
        # 2 · hay un «vs» y NO hay dos competidores: falta el rival.
        #     Es `⌞lord+camila+dxg⌝ <VS>` con el rival abajo — los
        #     delimitadores cuadran, asi que el balance no lo agarra.
        #     🔴 SALVO QUE EL RIVAL ESTÉ VACÍO A LA VISTA: `⌞Geoka 🇦🇷⌝ VS ⌞⌝`
        #     es un cruce esperando a su rival, no un renglón a medias. Dos
        #     Generaciones Vol 2 (FFA, 01/10/2026) tenía dos así en Cuartos y
        #     se pegaban en UN cruce, «Geoka vs Cinexfilo», que no existe
        if SEP.search(s) and len(nombres_de_linea(s)) < 2 and not VACIO_MARCO.search(s):
            return True
        # 3 · termina en el separador de equipos. Es la linea del
        #     campeon: `**CAMPEON:**Hassan🇪🇬 +` y los otros dos abajo.
        if s.rstrip().endswith('+'):
            return True
        return False

    def _cuelga(s):
        """¿Termina en un «vs», con el rival en el renglón de abajo?"""
        ult = list(SEP.finditer(s))
        return bool(ult) and not s[ult[-1].end():].strip()

    def _completa(s):
        """¿Ya es un cruce entero? Un «vs» con alguien de cada lado, y sin un `+` colgando al final."""
        partes = SEP.split(s, maxsplit=1)
        if len(partes) < 2 or s.rstrip().endswith('+'):
            return False
        return all(re.search(r'[^\W_]', re.sub(r'[⌞⌝\[\]]', '', p)) for p in partes)

    salida, buf = [], None
    for l in (texto or '').splitlines():
        if buf is not None:
            # ⚠️ SE CORTA EN UNA LINEA VACIA O EN UN ENCABEZADO DE RONDA.
            # Un `⌝` que falta por un tipeo pegaria el resto del mensaje
            # a esa linea: el limite evita que un descuido se coma la
            # llave entera.
            if (not l.strip()) or (RONDA.search(l)
                                   and not nombres_de_linea(l)):
                salida.append(buf)
                salida.append(l)
                buf = None
                continue
            # 🔴 Y TAMPOCO SE PEGA UN CRUCE A OTRO CRUCE (07/10/2026). La WETTSIDDEE #2 de FFA escribió
            # `⌞tuca  vs.   ⌞malasia⌝` —le falta el `⌝` de tuca— y los dos cuartos de abajo se le pegaban: salía UN
            # cruce de cuatro («tuca · malasia + soneto · makma + agus · nc»). Si lo de arriba ya tiene alguien de cada
            # lado del «vs» y esta línea es un cruce entero, el `⌞` abierto era un tipeo, no un equipo que sigue
            if _completa(buf) and SEP.search(l) and len(nombres_de_linea(l)) >= 2:
                salida.append(buf)
                buf = None
                if _sigue(l):
                    buf = l
                else:
                    salida.append(l)
                continue
            # 🔺 el tercero de un triple es un nombre: el podio o un adorno de abajo no se le pega al cruce
            if len(nombres_de_linea(buf)) >= 2 and _cuelga(buf) and (PODIO.search(l) or not re.search(r'[^\W_]', l)):
                salida += [buf, l]
                buf = None
                continue
            buf = buf.rstrip() + ' ' + l.strip()
            if not _sigue(buf):
                salida.append(buf)
                buf = None
            continue
        # 🔑 Y EL «vs» QUE EMPIEZA EL RENGLÓN ES DEL DE ARRIBA (19 CUP HALLOWEEN 2026, DDF, 31/10/2026): `⚔️ MaYeuTyK 🇺🇾` y
        # abajo ` vs Homelander 🇲🇽`. El lado de arriba quedaba solo y el «vs B» no era nadie: se perdieron 7 de sus 8 octavos,
        # siete personas sin cobrar, y los que pasaron salían walk-in: el campeón, con la cuarta parte. Sólo si lo de arriba
        # tiene letras y no es el título de una ronda
        if VS_ADELANTE.match(l) and salida and re.search(r'[^\W_]', salida[-1]) \
                and not (RONDA.search(salida[-1]) and not nombres_de_linea(salida[-1])):
            buf = salida.pop().rstrip() + ' ' + l.strip()
            # 🔺 EL TRIPLE CON CADA UNO EN SU RENGLÓN (WOF, #814, 11/12/2026): «Cast / VS / efimero / vs / porfirio». Con dos ya
            # era un cruce entero, y al tercero nadie lo juntaba: porfirio y molusco no estaban en la llave
            if not _sigue(buf) and not _cuelga(buf):
                salida.append(buf)
                buf = None
            continue
        # ⚠️ un «vs B» sin nadie arriba tampoco se pega a lo de abajo: no hay de quién es
        if _sigue(l) and not VS_ADELANTE.match(l):
            buf = l
        else:
            salida.append(l)
    if buf is not None:
        salida.append(buf)
    return '\n'.join(salida)


def rondas_de(texto):
    """[(ronda, [[competidor,...],...])] en el orden en que aparecen."""
    return _sin_numeracion(_equipos_con_espacios(_equipos_con_guiones([(r, [n for n, _l in bats])
                                                                       for r, bats in _rondas_crudas(texto)])))


#: el número de la batalla adelante del primer lado: «1. 🇨🇱 PANCHOK», «7) ATR», «2 ALVA»
_NUM_BAT = re.compile(r'^[ \t]*(\d{1,2})[ \t]*([.)\-–]?)[ \t]+(?=\S)')


def _sin_numeracion(rs):
    """Las rondas sin el número de cada batalla pegado al primer lado.

    🔴 FAT BATTLES PALOOZA T.3 FECHA 6 (la ACADEMIA, 09/10/2026) numera sus octavos —«## 1. 🇨🇱 PANCHOK 🆚 DAMIAN 🇵🇪»
    … «## 8. 🇦🇷 FLAMA 🆚 CALIZ 🇲🇽»— y el número quedaba en el nombre: «6. 🇨🇴 VR» y «7. 🇺🇾 ATR» entraron al ranking
    como dos personas, y «## 2 ALVA» (sin el punto) no era el «EMILIO ALVA» de cuartos, que salió walk-in y cobró la
    mitad, y SHADOW se quedó sin su octavos.

    ⚠️ SÓLO SI LA RONDA ESTÁ NUMERADA: dos batallas o más con «N.» o «N)», y cada número igual a su lugar (1, 2, 3…).
    Ahí el «2» sin punto también es numeración. «19» o «27» se llaman así: no llevan punto ni van en secuencia.

    🔑 Y LA BANDERA QUE QUEDA ADELANTE VA ATRÁS, como en cualquier otro nombre (`_sin_marcas()`): con el número delante no
    se la veía, y en esa misma llave quedó «🇺🇾 ATR» en vez de «ATR 🇺🇾»."""
    out = []
    for r, bats in rs:
        nums = [_NUM_BAT.match(b[0]) if b and b[0] else None for b in bats]
        con_punto = sum(1 for m in nums if m and m.group(2))
        en_orden = all(m is None or int(m.group(1)) == i + 1 for i, m in enumerate(nums))
        if con_punto >= 2 and en_orden:
            bats = [[_sin_marcas(b[0][m.end():].strip())] + list(b[1:]) if m and b[0][m.end():].strip() else b
                    for b, m in zip(bats, nums)]
        out.append((r, bats))
    return out


#: 🔢 las rondas que se pueden escribir con un título por cruce («SEMIFINAL 1», «SEMIFINAL 2»): ver `_rondas_crudas()`
RONDA_NUMERADA = ('DIECISEISAVOS', 'OCTAVOS', 'CUARTOS', 'SEMIFINALES')
#: 🔢 el número del cruce al principio del renglón, en las formas que `_NUM_BAT` no veía: «1\.» (el punto escapado de
#: Discord), «1️⃣» (el keycap), «A.» y «II.». Lo de adelante —viñetas, `#`, negrita, un emoji de adorno— se deja, salvo
#: la flecha «》», que es del número. ⚠️ Nunca una bandera adelante: «- 🇨🇱99 VS LARRIX» (LKR, 12/11/2026) es «99», una
#: persona, y por eso los emojis son los de `_EMOJI_ETIQUETA` y no «todo lo que no sea una letra». ⚠️ Y `🔟` no es
#: adorno: es el 10. Ver `_sin_numero_de_cruce()`
#: ⚠️ `[0-9]` y no `\d`, que en Python también es «٣»: igual que `NUMERO_CRUCE` de `llave_vivo.js`
NUMERO_CRUCE = re.compile(r'^(?P<lead>(?:[ \t>#*_~•·▪▸►➢➤◦‣\-–—》»]|(?!\U0001F51F)[' + _EMOJI_ETIQUETA + r'])*?)'
                          r'(?:(?P<k>[0-9])\ufe0f?\u20e3|(?P<diez>\U0001F51F)'
                          r'|(?P<n>[0-9]{1,2})[ \t]*(?P<p>\\?[.)\-–])?'
                          r'|(?P<r>VIII|VII|VI|IV|V|III|II|I)\\?[.)]|(?P<a>[A-Za-z])\\?[.)])[ \t]+(?=\S)')
#: los números romanos que una llave usa para numerar sus cruces (de I a VIII)
_ROMANOS = {'I': 1, 'II': 2, 'III': 3, 'IV': 4, 'V': 5, 'VI': 6, 'VII': 7, 'VIII': 8}


def _valores_del_numero(m):
    """`(marcado, [(serie, valor)])` de un `NUMERO_CRUCE`: «2.» es `(True, [('n', 2)])`, «2» `(False, [('n', 2)])`.
    La «I» y la «V» pueden ser letra o romano: van las dos, y elige el orden de la llave."""
    if m.group('k') or m.group('diez'):
        return True, [('n', int(m.group('k') or 10))]
    if m.group('n'):
        return bool(m.group('p')), [('n', int(m.group('n')))]
    if m.group('r'):
        r = m.group('r')
        return True, [('r', _ROMANOS[r])] + ([('a', ord(r) - 64)] if len(r) == 1 else [])
    return True, [('a', ord(m.group('a').upper()) - 64)]


#: 🏷️ la etiqueta del cruce SIN los dos puntos: «Llave 1 k-oz 🇨🇱🆚 Ztiven 🇵🇷». Ver `_sin_etiqueta_suelta()`
ETIQUETA_SUELTA = re.compile(r'^(?P<lead>(?:[ \t>#*_~•·▪▸►➢➤◦‣\-–—]|[' + _EMOJI_ETIQUETA + r'])*?)'
                             r'(?P<p>cruce|batalla|duelo|combate|llave|match|partid[oa]|enfrentamiento)[ \t]*#?[ \t]*'
                             r'(?P<n>[0-9]{1,2})(?:(?P<f>[ \t]*[:：.)])|(?=[ \t]))[ \t]*(?=\S)', re.I)


def _sin_etiqueta_suelta(lineas):
    """🏷️ Los renglones que dicen «Llave 1 k-oz 🆚 Ztiven», sin los dos puntos, si la llave numera así sus cruces.

    🔴 DEBUT/WOF, #853, 29/12/2026: «Llave 1 k-oz 🇨🇱🆚 Ztiven 🇵🇷», «Llave 2:marcocks…», «Llave 3: Jaber…». A la primera se
    le olvidaron los dos puntos, `ETIQUETA_CRUCE` los pide, y «Llave 1 k-oz» entró al ranking como una persona: K-Oz no
    cobró sus cuartos. Hacen falta DOS cruces de esa llave con la misma palabra y otro número: un nombre que empiece con
    «Batalla 1» y no tenga hermanos queda como está. Y sin la etiqueta tienen que quedar los mismos lados: «Match 7 vs
    ATR» es alguien contra ATR."""
    vistos, sueltas = {}, []
    for i, l in enumerate(lineas):
        m = ETIQUETA_SUELTA.match(l)
        if not m or not SEP.search(l):
            continue
        vistos.setdefault(m.group('p').lower(), set()).add(int(m.group('n')))
        if not m.group('f'):
            sueltas.append((i, m))
    out = list(lineas)
    for i, m in sueltas:
        nuevo = m.group('lead') + lineas[i][m.end():]
        if len(vistos[m.group('p').lower()]) > 1 and len(nombres_de_linea(nuevo)) == len(nombres_de_linea(lineas[i])):
            out[i] = nuevo
    return out


def _sin_numero_de_cruce(lineas):
    """🔢 Los renglones de la llave sin el número de cada cruce adelante, si la llave ENTERA está numerada en orden.

    🔴 Tres llaves tenían el número adentro del nombre (auditoría de los lectores del 19/11/2026, punto 33), porque
    `_NUM_BAT` sólo conocía «1.» y «1)»:
    - ELITE FESTIVAL VOL. 1 (ACAD, #630, 13/11/2026) escribe «1\\.  MINIBOY 🇨🇱 vs MAYEUTYK 🇺🇾», con el punto escapado
      de Discord. «3\\. CHOP», «5\\. CARLOS» y «6\\. DREXX» no eran los de cuartos: en la página quedaban sin ganador
      tres octavos y el evento contaba 28 personas en vez de 24. El ciclo lo salvaba por parecido, de casualidad, y
      «3\\. CHOP» terminó de aka de Chop.
    - no se k poner style (DDS, #616, 28/10/2026) escribe «》 A.  nc vs bootrax humilde vs miniboy»: la página mostraba
      «》 A.  nc» y dos cuartos sin ganador, y contaba 19 donde jugaron 17.
    - SUPREMACIA 1 (Fms ceuta, 16/11/2026) numera con keycaps —«1️⃣ Last 🇺🇾 🆚 Geoka 🇦🇷»— y perdía los cuartos
      enteros: sin título, son la ronda de antes de las semis sólo si comparten dos nombres con ellas
      (`_rondas_crudas()`), y «5️⃣ Geoka» no era «Geoka». Por eso va ANTES de armar las rondas y no después, como
      `_sin_numeracion()`: ahí la ronda ya se había perdido.

    ⚠️ EL ORDEN SE MIRA SOBRE TODA LA LLAVE, NO POR RONDA: SUPREMACIA sigue contando de una ronda a la otra (cuartos 1 a
    4, semis 5 y 6, la final 7), y la ACADEMIA vuelve a 1 en cada ronda (FAT BATTLES, 31/10/2026). Vale cada número que
    sigue al anterior (de la misma serie: 1·2·3, A·B·C, I·II) o que vuelve a empezar (1, A o I). Y hacen falta dos
    marcados —con punto, paréntesis o keycap— y ninguno marcado fuera de orden: un «04.» suelto (FFA, 02/11/2026) o
    un «II.» después de una «D.» dejan la llave como estaba. El número sin punto («## 2 ALVA», FAT BATTLES T.3, 09/10)
    sale sólo si sigue el orden; si no, es un nombre: «19» y «7» son personas.
    ⚠️ Y SÓLO SI EL RENGLÓN SIGUE TENIENDO LOS MISMOS LADOS sin el número: «7 vs ATR» es 7 contra ATR, no un cruce
    numerado de ATR solo.
    ⚠️ «B. DEMON🇪🇨» (DDF, 14/11/2026) es un nombre y no esto: va adentro del marco, y en octavos es «B.DEMON»."""
    cambios, prev, marcados = {}, None, 0
    for i, l in enumerate(lineas):
        m = NUMERO_CRUCE.match(l)
        if not m:
            continue
        antes = nombres_de_linea(l)
        if not antes:
            continue
        nuevo = m.group('lead').replace('》', '').replace('»', '') + l[m.end():]
        marcado, valores = _valores_del_numero(m)
        if len(nombres_de_linea(nuevo)) != len(antes):
            if marcado:
                return lineas
            continue
        sigue = [v for v in valores if prev and v[0] == prev[0] and v[1] == prev[1] + 1]
        elegido = (sigue or [v for v in valores if v[1] == 1] or [None])[0]
        if elegido is None:
            # un número marcado fuera de orden: la llave no está numerada, y no se toca nada
            if marcado:
                return lineas
            continue
        prev = elegido
        marcados += marcado
        cambios[i] = nuevo
    if marcados < 2:
        return lineas
    return [cambios.get(i, l) for i, l in enumerate(lineas)]


#: la ronda previa que se nombra en el texto y no como título: «Los 3 ganadores de Play-In avanzan a OCTAVOS»
PLAY_IN = re.compile(r'\bplay[\s-]?in\b|\bpreliminar(?:es)?\b|\bprevias?\b', re.I)


def _lugares(bats):
    """Cuántos lugares tiene una ronda `[(competidores, línea)]`: un lado de cada batalla, solo o en equipo."""
    return sum(len(ns) for ns, _l in bats)


def _rondas_crudas(texto, _play_off=True):
    """Lo de `rondas_de()` con la LÍNEA de cada batalla al lado:
    `[(ronda, [(competidores, línea), …])]`, antes de partir los equipos con
    espacios —que no cambia ni cuántas batallas hay ni su orden—. Existe para
    que `_negritas()` mire exactamente las mismas líneas.

    `_play_off=False` es la segunda lectura, la de cuando el «PLAY-OFF» de arriba no resultó la previa: ver
    `PLAY_OFF`."""
    out, actual, bats = [], None, []
    previas = []
    # 🔑 el primer título fue un «PLAY-OFF» (`PLAY_OFF`): se confirma abajo, con la ronda siguiente
    play_off = False
    # 🌲 las batallas de antes de cualquier título, partidas por los renglones que no son batallas: ver `_rondas_por_forma()`
    bloques = [[]]
    texto = plano(texto)
    # ⚠️ PRIMERO SE UNEN LAS CONTINUADAS. Ver `unir_continuadas()`: sin
    # esto, un equipo partido en dos lineas se pierde y la ronda entera
    # puede quedar a medias sin que nada falle.
    # 🔢 y sin el número de cada cruce («1\.», «1️⃣», «A.»), antes de armar las rondas: ver `_sin_numero_de_cruce()`
    # 🏷️ ni la etiqueta a la que se le olvidaron los dos puntos («Llave 1 k-oz»): ver `_sin_etiqueta_suelta()`
    for l in _sin_numero_de_cruce(_sin_etiqueta_suelta(unir_continuadas(texto).splitlines())):
        # 🔑 lo que cuenta algo de una batalla no es una batalla: ver `LINEA_DESTACADA`
        if LINEA_DESTACADA.match(l):
            continue
        m = RONDA.search(l)
        nombres = nombres_de_linea(l)
        # ⚠️ UNA LINEA QUE TRAE LOS DOS es una batalla, no un encabezado:
        # `FINAL: A vs B` existe y perderla corta la llave al medio.
        # 🔑 y `[ CYPHER ]` solo en su renglón es la fase previa: ver `CYPHER_ENC`
        cy = not nombres and not m and CYPHER_ENC.match(l.strip())
        # 🔑 y `PLAY - OFF | 4x4` como PRIMER título es la previa, si no llena la ronda siguiente: ver `PLAY_OFF`
        po = _play_off and actual is None and not nombres and not m and PLAY_OFF.match(l.strip())
        if (m or cy or po) and not nombres:
            e = 'FILTROS' if (cy or po) else nombre_de_ronda(m.group(1))
            # 🔢 el nombre de la ronda, también la que dice el número («8vos de Final»): ver `nombre_de_ronda()`
            # 🔢 «SEMIFINAL 1» Y «SEMIFINAL 2» SON UNA SOLA RONDA (Backtime, FFA, 25/11/2026): con un título por batalla
            # la ronda salía partida en dos, y los cuartos miraban sólo la primera para saber quién pasó: Monet y Drex,
            # que estaban en la segunda, «no aparecían después». Sólo con el número del cruce en el título y en las
            # rondas de antes de la final: `RONDA_NUMERADA`
            if (m and actual and _doble(ALIAS.get(e, e)) == actual and actual in RONDA_NUMERADA
                    and re.search(r'\d', l[m.end(1):])):
                continue
            if actual and bats:
                out.append((actual, bats))
            actual, bats = _doble(e), []
            play_off = play_off or bool(po)
            continue
        # 🔴 LA LINEA DEL PODIO NO ES UNA BATALLA. `CAMPEÓN: [Cj] [Zignos]`
        # trae dos nombres entre corchetes y cae dentro de la seccion
        # FINAL, asi que se leia como una final mas —Cj contra Zignos,
        # que son COMPAÑEROS— y entraba a `1v1` como un duelo que nunca
        # existio. Medido el 24/09/2026 en CARABOBO: tres «finales», una
        # real y dos fantasmas, la del campeon y la del subcampeon.
        #
        # ⚠️ Y NO SE VEIA POR OTRO BUG. Hasta ese dia la canonizacion
        # contra las inscripciones (corte 0.66) convertia `ZIGNOS` en el
        # equipo `Zignos + CJ`, asi que el fantasma salia como equipo y
        # quedaba afuera de los duelos por accidente. Arreglar aquel dejo
        # a la vista este: un bug tapaba al otro.
        # ⚠️ solo si NO trae un «contra»: una linea de podio nunca lo
        # tiene, y un tercer puesto escrito en linea —`3ER PUESTO: A 🆚 B`—
        # si es una batalla
        if nombres and actual and not (PODIO.search(l)
                                       and not CONTRA.search(l)):
            bats.append((nombres, l))
        elif nombres and actual is None and not (PODIO.search(l) and not CONTRA.search(l)):
            previas.append((nombres, l))
            bloques[-1].append((nombres, l))
        elif actual is None and l.strip() and bloques[-1]:
            bloques.append([])
    if actual and bats:
        out.append((actual, bats))
    # 🔑 el «PLAY-OFF» es la previa sólo si tiene batallas y no llena la ronda siguiente (#529: 2 batallas y 10
    # lugares en cuartos). Si no —la fase final de una liga, PLAYOFFS y abajo los cuartos enteros—, se lee de nuevo
    # sin él, como antes
    if play_off and not (len(out) >= 2 and out[0][0] == 'FILTROS' and len(out[0][1]) < _lugares(out[1][1])):
        return _rondas_crudas(texto, _play_off=False)
    if not out:
        return _rondas_por_forma([b for b in bloques if b]) or _rondas_por_mitades(previas)
    # 🔑 LA PRIMERA RONDA SIN ENCABEZADO (FVS UNDER, FVS, 26/09/2026): cuatro tríos `「Rfran」 vs 「Force」 vs 「Draax」`
    # arriba de `-# CUARTOS`, sin título. Se tiraban: Force, Sosa, Agustín 51 y Molusco quedaban afuera de la llave.
    # Son la ronda de ANTES de la primera que tiene título, si son dos batallas o más y su gente sigue en esa ronda
    # (dos nombres iguales o más): una línea suelta de arriba —el título, un aviso— no es una ronda
    if len(previas) >= 2 and out and out[0][0] in RONDA_ANTERIOR:
        antes = {norm(HISTORIA.sub('', m)) for ns, _l in previas for x in ns for m in re.split(r'[+&]', x)}
        primera = {norm(HISTORIA.sub('', m)) for ns, _l in out[0][1] for x in ns for m in re.split(r'[+&]', x)}
        if len((antes & primera) - {''}) >= 2:
            out.insert(0, (RONDA_ANTERIOR[out[0][0]], previas))
        # 🔑 Y EL PLAY-IN SIN TÍTULO ES LA PREVIA (DEM UZBEKISTAN FECHA 3, FFA, 13/10/2026): tres batallas arriba de
        # `[ OCTAVOS ]` y abajo «Los 3 ganadores de Play-In avanzan a OCTAVOS». Sus ganadores no siguen en octavos sino
        # en cuartos, así que la regla de arriba no los veía: seis personas afuera y Colesito «walk-in». Si la llave
        # dice que es un play-in, una previa o una preliminar, es la previa (`FILTROS`), que no hace walk-in a nadie
        elif PLAY_IN.search(texto):
            out.insert(0, ('FILTROS', previas))
    return _titulos_repetidos(out)


#: 🌲 las rondas de una llave de eliminación, de la primera a la última
ESCALERA = ('DIECISEISAVOS', 'OCTAVOS', 'CUARTOS', 'SEMIFINALES', 'FINAL')


def _gente_de(bats):
    """Las personas de unas batallas `[(competidores, línea)]`, normalizadas y sin equipos."""
    return {norm(HISTORIA.sub('', m)) for ns, _l in bats for x in ns for m in re.split(r'[+&]', x)} - {''}


def _rondas_por_forma(bloques):
    """🌲 LAS RONDAS POR LA FORMA, CUANDO NINGÚN TÍTULO SE PUDO LEER: `[(ronda, [(competidores, línea)])]` o `[]`.

    La segunda red de EL BOSQUE DE ARTEMISA (Snake Rap, 12/10/2026). Sus rondas venían en letras cheroqui, y eso ya lo
    resuelve `plano()`; pero la próxima puede venir en otra cosa —un alfabeto que no está en `PARECIDAS`, sólo emojis,
    una imagen de título— y la llave entera volvería a no existir. Dlx: *«asegurate de prevenir este tipo de cosas»*.

    Una llave de eliminación tiene una forma que no depende de cómo se escriban los títulos: bloques de batallas
    separados por un renglón que no es batalla, cada uno MÁS CHICO que el anterior, y con gente del anterior adentro
    (los que pasaron). Si es así, la primera ronda se nombra por su tamaño —8 batallas son octavos, 4 cuartos— y las
    demás siguen la escalera.

    ⚠️ ESTRICTAMENTE MÁS CHICO, y con gente en común entre cada bloque y el siguiente: un fixture de liga (fechas del
    mismo tamaño), dos grupos de la misma ronda o una cartelera de batallas sueltas no son una llave."""
    if len(bloques) < 2:
        return []
    tam = [len(b) for b in bloques]
    if any(b >= a for a, b in zip(tam, tam[1:])):
        return []
    if any(not (_gente_de(a) & _gente_de(b)) for a, b in zip(bloques, bloques[1:])):
        return []
    n = tam[0]
    i = ESCALERA.index('FINAL' if n <= 1 else 'SEMIFINALES' if n == 2 else 'CUARTOS' if n <= 4
                       else 'OCTAVOS' if n <= 8 else 'DIECISEISAVOS')
    if i + len(bloques) > len(ESCALERA):
        return []
    return [(ESCALERA[i + k], b) for k, b in enumerate(bloques)]


def _titulos_repetidos(out):
    """🪜 EL MISMO TÍTULO EN DOS RONDAS SEGUIDAS: `out` con la ronda que cada una es, o igual si no es ese caso. Pura.

    DISCORD TIENE LETRA VOL 1 (FFA, #838, 27/11/2026): «[ CUARTOS ]» con 8 batallas, «[ CUARTOS ]» con 4, «[ SEMIS ]» con 2 y
    «[ SEMIS ]» con 1. Copió el título de arriba y no lo cambió. La escalera la dicen los tamaños, no los títulos: si van de
    mayor a menor, terminan en UNA batalla y cada ronda tiene gente de la anterior, la última es la final y las demás van
    hacia atrás.

    ⚠️ Sólo si no hay ninguna FINAL escrita, todas son de la escalera y ninguna se corre más de un escalón de lo que su
    título decía: un título repetido en una liga, en dos grupos o en una revancha no cumple eso."""
    rs = [r for r, _b in out]
    if (not any(a == b for a, b in zip(rs, rs[1:])) or 'FINAL' in rs or not set(rs) <= set(ESCALERA)
            or len(rs) > len(ESCALERA)):
        return out
    tam = [len(b) for _r, b in out]
    if tam[-1] != 1 or any(b >= a for a, b in zip(tam, tam[1:])):
        return out
    if any(not (_gente_de(a) & _gente_de(b)) for (_x, a), (_y, b) in zip(out, out[1:])):
        return out
    bien = ESCALERA[-len(rs):]
    if any(abs(ESCALERA.index(a) - ESCALERA.index(b)) > 1 for a, b in zip(rs, bien)):
        return out
    return [(r, b) for r, (_x, b) in zip(bien, out)]


def _rondas_por_mitades(bats):
    """🌲 LA TERCERA RED: UNA SOLA TIRA DE BATALLAS, SIN TÍTULOS NI RENGLONES QUE LAS SEPAREN. `[(ronda, bats)]` o `[]`.

    MULTIVERS VIDA O MUERTE (LKR, 12/11/2026): siete `## A 🆚 B` seguidos, separados sólo por renglones en blanco —4, 2
    y 1, con un triple en el primero—. `_rondas_por_forma()` pide bloques separados por un renglón escrito, así que era
    uno solo y la llave no existía: el evento quedó sin puntos y su nombre se le pegó a otra llave.

    Se parte la tira en tramos que van a la mitad (4·2·1, 8·4·2·1, 3·2·1…) y vale SÓLO si cada tramo sale entero del
    anterior: cada batalla de un tramo deja pasar exactamente a UNO de los suyos, y todo el que está en el siguiente
    estaba en ése. Una cartelera de batallas sueltas o dos fixtures no cumplen eso."""
    n = len(bats)
    if n < 3:
        return []
    gente = [_gente_de([b]) for b in bats]
    for s0 in range(n - 1, 1, -1):
        tam = [s0]
        while tam[-1] > 1:
            tam.append((tam[-1] + 1) // 2)
        if sum(tam) != n:
            continue
        tramos, k = [], 0
        for t in tam:
            tramos.append(list(range(k, k + t)))
            k += t
        ok = True
        for a, b in zip(tramos, tramos[1:]):
            sig = set().union(*(gente[j] for j in b))
            antes = set().union(*(gente[j] for j in a))
            if not sig <= antes or any(len(gente[j] & sig) != 1 for j in a):
                ok = False
                break
        if not ok:
            continue
        i = ESCALERA.index('SEMIFINALES' if s0 == 2 else 'CUARTOS' if s0 <= 4 else 'OCTAVOS' if s0 <= 8 else 'DIECISEISAVOS')
        if i + len(tramos) != len(ESCALERA):
            continue
        return [(ESCALERA[i + j], [bats[x] for x in t]) for j, t in enumerate(tramos)]
    return []


def _es_negrita(pedazo):
    """¿El lado de este pedazo de línea está ENTERO en negrita? `[**X**]`,
    `**[X]**` o `**X**`. Medio lado no cuenta: `⌞DYNOCO + **GEOKA⌝` marca a un
    integrante (GENESIS BATTLES: el que se suma al equipo del ganador)."""
    s = re.sub(r'<a?:\w+:\d+>', '', pedazo or '').strip(' \t▪️•·-–—')
    if len(s) > 4 and s.startswith('**') and s.endswith('**'):
        return True
    m = re.search(r'[\[⌞]\s*(.+?)\s*[\]⌝]', s)
    adentro = m.group(1).strip() if m else ''
    return len(adentro) > 4 and adentro.startswith('**') and adentro.endswith('**')


def _negritas_de_linea(l, nombres):
    """`[bool]`, uno por lado de `nombres`: cuál está en negrita. `None` si no
    se puede saber qué pedazo de la línea es cada lado."""
    if SEP.search(l):
        pedazos = SEP.split(l)
    else:
        # sin separador: cada marco con lo que lo rodea hasta el siguiente
        d = next((d for d in DELIMS if len(d.findall(l)) >= 2), None)
        if d is None:
            return None
        ms = list(d.finditer(l))
        pedazos = []
        for j, m in enumerate(ms):
            a = ms[j - 1].end() if j else 0
            z = ms[j + 1].start() if j + 1 < len(ms) else len(l)
            antes, despues = l[a:m.start()].rstrip(), l[m.end():z].lstrip()
            pedazos.append(('**' if antes.endswith('**') else '') + m.group(0)
                           + ('**' if despues.startswith('**') else ''))
    out, desde = [], 0
    for n in nombres:
        k, ids = norm(n), MENCION.findall(n)
        j = next((j for j in range(desde, len(pedazos))
                  if (k and k in norm(pedazos[j]))
                  or (ids and set(ids) <= set(MENCION.findall(pedazos[j])))), None)
        if j is None:
            return None
        # 2 = lo dice con palabras: ver `DICHO`
        out.append((2 if DICHO in pedazos[j] else True) if _es_negrita(pedazos[j]) else False)
        desde = j + 1
    return out


def _negritas(texto):
    """`[(ronda, [[bool por lado] | None, …])]`, alineado con `rondas_de()`."""
    return [(r, [_negritas_de_linea(l, n) for n, l in bats]) for r, bats in _rondas_crudas(texto)]


# ── la NAVE DE FUNA (CYPHER, aniquilación) ─────────────────────────────
#: el encabezado de la fase: `[ FASE DE ELIMINACIÓN ]`, `nave de funa:`, `[ CYPHER ]`
#: 🔑 y la NAVE DE EXTERMINACIÓN (FFA, 03/10/2026, Dlx: «no detectó las llaves de nave de exterminación, la ronda
#: de exterminación»): el mismo formato con otro nombre. Sin esto la llave quedaba con las semis y la final —4 raperos
#: de 17— y los otros 13 no existían
#: 💀 y «CHYPHER», con la H de más (LA SUPERVIVENCIA DEL MÁS FUERTE, FFA, 05/11/2026: `[ORDEN DEL CHYPHER]`, la 💀 en los que
#: cayeron y el podio abajo, sin batallas). Dlx, 09/11: *«puede ser parecido a NAVE DE EXTERMINACIÓN, pero si es sólo CYPHER
#: que sea sólo participación»*: ver `llaves_a_entrada.filas_funa()`
FUNA = re.compile(r'FASE\s+DE\s+ELIMINACI[OÓ]N|NAVE\s+DE\s+FUNA|ANIQUILACI[OÓ]N|EXTERMINACI[OÓ]N|\bCH?[IY]PH?ER\b',
                  re.I)
#: quién cayó en la fase: ❌ ✖ ✗ ✘ ❎ 🚫 💀
CAYO = re.compile('[❌✖✗✘❎\U0001F6AB\U0001F480]')
#: …o la palabra: «ELIMINADO #3», «eliminado #1» y «ELIMNINADO #6», con la letra de más (la de EXTERMINACIÓN). El
#: número dice en qué orden cayeron; hoy se lee como la ❌: cayó
ELIMINADO = re.compile(r'\bELIM\w{0,4}NAD[OA]S?\b(?:\s*#?\s*\d+)?', re.I)
#: el adorno que sigue en el mismo renglón: `▪️Molusco 🚱 ELIMINADO #5        ●❯────｢💥｣────❮●`
COLA = re.compile(r'\s*(?:[─━═]{3,}|●❯|❮●).*$')
#: «Shisui (VELATZ)»: un nombre y, entre paréntesis, otro (ver `funa_de()`)
_PAREN = re.compile(r'^(.+?)\s*\(\s*([^()]+?)\s*\)(.*)$')
#: un nombre suelto en su marco: `『NC🇦🇷』`, `⌞ Dnk🇦🇷 ⌝`, `[Tam]`, `「X」`
_UNO = re.compile(r'[『「⌞\[]\s*([^』」⌝\]]+?)\s*[』」⌝\]]')
#: las medallas del podio, cuando el renglón no dice CAMPEÓN ni PUESTO: `🥇 tam`
MEDALLA = {'\U0001F947': 1, '\U0001F948': 2, '\U0001F949': 3}
#: 🏅 el cuarto del podio (LA SUPERVIVENCIA, 05/11/2026: `🏅 :vandu`). Aparte de `MEDALLA` a propósito: en la fase va pegada al
#: nombre (`VANDU 🏅 **4to lugar**`) y ahí no corta la lista
CUARTO = '\U0001F3C5'


def uno_de_renglon(l):
    """`(nombre, cayó)` de un renglón de la fase de una nave de funa, o None."""
    s = re.sub(r'^[>\s]+', '', plano(l or '').strip())      # la cita de Discord
    s = COLA.sub('', s)
    cayo = bool(CAYO.search(s) or ELIMINADO.search(s))
    s = ELIMINADO.sub('', CAYO.sub('', s))
    s = re.sub(r'<@&\d+>|@everyone|@here|▋', '', s)          # el rol del aviso
    s = re.sub(r'^\s*(?:\d{1,3}\s*[-.)–—]\s*|[▪️•·*\-–—]+\s*)', '', s)
    # 🏅 y lo que la sigue: `VANDU 🏅 **4to lugar**` es Vandu (el lugar lo dice el podio, `medallas_de()`)
    s = re.sub(CUARTO + '.*$', '', s)
    m = _UNO.search(s)
    t = _sin_marcas(m.group(1) if m else s).strip(' .·▪️*_`:-–—️')
    if not (norm(t) or MENCION.search(t)) or len(norm(t)) > 28:
        return None
    if SEP.search(t) or RONDA.search(t) or PODIO.search(t) or FUNA.search(t):
        return None
    return (t, cayo)


def funa_de(texto):
    """La fase de eliminación de una NAVE DE FUNA: `[(nombre, cayó)]`, o None.

    🔑 Dlx, 29/09/2026: *«el formato CYPHER o mejor conocido como NAVE DE FUNA
    o aniquilación… los raperos rapean rondas de beats y al finalizar el
    nombre que tiene más reacciones en Discord es eliminado. Así hasta que el
    formato lo elija»*, con tres llaves de ejemplo. La fase es una LISTA, un
    nombre por renglón —`『NC🇦🇷』`, `> ⌞ Dnk🇦🇷 ⌝ ❌`, `4 - [Tam]`—, con ❌ en
    los que cayeron. Lo que sigue (la final de dos o de tres, las semis, el
    podio) es lo que el organizador decida, y se lee como cualquier llave.

    🔴 HASTA HOY LA FASE NO LA LEÍA NADIE: la llave quedaba con la final
    sola, de 2 o 3 personas —«no hay escala», el mínimo es 4— y los otros
    9 a 13 no existían.

    ⚠️ LA LISTA NO DICE EN QUÉ ORDEN CAYERON: la ❌ dice quién, no cuándo.
    Los que cayeron empatan (ver `motor`, la fase de eliminación).
    ⚠️ Un encabezado y al menos 4 nombres sueltos hasta la ronda o el podio
    que siguen: un evento que se LLAMA «Cypher algo» y trae su llave con
    batallas no es esto.
    """
    fu = _funa(texto)
    return [(n, c) for n, c, _r in fu] if fu else None


def funa_rondas(texto):
    """En qué ronda cayó cada uno de la fase, en el orden de `funa_de()`: `[1, 2, None, …]`, o None si no lo dice.

    🔑 Dlx, 03/10/2026, con la NAVE DE EXTERMINACIÓN: *«¿podrías dar más detalles? no siempre va a haber muchos
    detalles, pero en este caso sí»*. «ELIMINADO #3» dice en qué ronda de la fase cayó: la página la muestra ronda
    por ronda. ⚠️ Sólo se MUESTRA: los puntos de la fase siguen siendo un empate (`motor`) hasta que Dlx diga otra cosa.
    """
    fu = _funa(texto)
    rs = [r for _n, _c, r in fu] if fu else []
    return rs if any(rs) else None


def _ronda_de(l):
    """El número de «ELIMINADO #3» de un renglón (3), o None."""
    m = ELIMINADO.search(COLA.sub('', plano(l or '')))
    d = re.search(r'\d+', m.group(0)) if m else None
    return int(d.group(0)) if d else None


def _funa(texto):
    """`[(nombre, cayó, ronda)]` de la fase, o None. Ver `funa_de()`."""
    ls = plano(texto or '').splitlines()
    for i, l in enumerate(ls):
        if not FUNA.search(l) or nombres_de_linea(l):
            continue
        out = []
        fin = len(ls)
        for j in range(i + 1, len(ls)):
            # 🏅 `VANDU 🏅 **4to lugar**`: lo de la medalla en adelante no es del renglón de la fase (su «lugar» cortaba la lista)
            l2 = ls[j].split(CUARTO)[0] if not ls[j].lstrip(' >#*_').startswith(CUARTO) else ls[j]
            if not l2.strip():
                continue
            if FUNA.search(l2) and not nombres_de_linea(l2):
                continue                         # otro encabezado de la fase
            if nombres_de_linea(l2) or RONDA.search(l2) or PODIO.search(l2) \
                    or any(x in l2 for x in MEDALLA):
                fin = j
                break
            u = uno_de_renglon(l2)
            if u:
                out.append((u[0], u[1], _ronda_de(l2) if u[1] else None))
        if len(out) >= 4:
            # 🔑 «Shisui (VELATZ)» (NAVE DE EXTERMINACIÓN, FFA, 03/10/2026): el de los paréntesis es quien sigue en la
            # llave —VELATZ juega la semi— y el de afuera no aparece más. Entonces es él. Si no, queda como vino.
            # Lo confirmó la inscripción: «Shisui 🇯🇵» la escribió la cuenta de Velatz
            despues = {norm(n) for l3 in ls[fin:] for n in nombres_de_linea(l3)}
            return [(_quien_sigue(n, despues), c, r) for n, c, r in out]
    return None


#: ⚽ LA FASE DE GRUPOS: el encabezado de cada grupo («### 🏆 Grupo 1», «GRUPO A») y la marca de quien pasa
GRUPO_CAB = re.compile(r'^[\W_]*grupo\s*([a-z0-9]{1,2})[\W_]*$', re.I)
PASA_GRUPO = ('⚽', '✅', '✔', '➡', '⭐', '🔝')


def grupos_de(texto):
    """⚽ La FASE DE GRUPOS de una llave: `[(grupo, nombre, pasa)]`, o None.

    🔑 Nace con el MUNDIALITO de LCW (17/10/2026), que Dlx vio raro: *«chequeá las últimas llaves de LCW, siento que
    hay algo raro»*. La llave abre con «### 🏆 Grupo 1» y cuatro renglones `* PANCHOK 🇨🇱 ⚽️`, cuatro grupos, y después
    semis y final. Nadie leía los grupos: entraban los 4 de semis y final, la escala salía de «4 a 7» y los otros 9
    no existían —y el evento se llamaba «Grupo 1»—. Es la forma de la NAVE DE FUNA (`funa_de()`) con la marca al revés:
    ⚽ (o ✅) dice quién PASA, y los demás cayeron en su grupo, sin orden entre ellos (empatan, como en la funa).

    ⚠️ Desde dos grupos y seis nombres: un «Grupo 1» suelto con dos nombres no es una fase. Se corta en la primera
    ronda (SEMIS, FINAL…), batalla o podio. Un nombre repetido en dos grupos (pasa, el organizador reusa a quien
    sobra) se cuenta una vez: lo hace quien lo lee.
    """
    out, g = [], None
    for l in plano(texto or '').splitlines():
        s = re.sub(r'<a?:\w+:\d+>', ' ', l).strip()
        if not s:
            continue
        m = GRUPO_CAB.match(s)
        if m:
            g = m.group(1).upper()
            continue
        if g is None:
            continue
        if nombres_de_linea(l) or RONDA.search(l) or PODIO.search(l) or any(x in l for x in MEDALLA):
            break
        u = uno_de_renglon(l)
        if not u:
            continue
        pasa = any(x in l for x in PASA_GRUPO)
        n = u[0]
        for x in PASA_GRUPO:
            n = n.replace(x, ' ')
        n = re.sub(r'\s+', ' ', n.replace('\ufe0f', ' ')).strip(' *-•·')
        if norm(n):
            out.append((g, n, pasa))
    return out if len({x[0] for x in out}) >= 2 and len(out) >= 6 else None


def _quien_sigue(n, despues):
    """`Shisui (VELATZ)` -> `VELATZ` si VELATZ está en las rondas que siguen y Shisui no; si no, `n`."""
    m = _PAREN.match(n)
    if not m:
        return n
    afuera, adentro = m.group(1).strip(), m.group(2).strip()
    if norm(adentro) and norm(adentro) in despues and norm(afuera) not in despues:
        return adentro
    return n


def medallas_de(texto):
    """`{1: nombre, 2: nombre, 3: nombre}` de los renglones `🥇 tam` del podio.

    ⚠️ SÓLO LOS QUE NO DICEN CAMPEÓN, PUESTO NI LUGAR: `🥇 𝄆 CAMPEÓN: X` ya lo
    lee la línea del campeón, y leerlo dos veces daría «𝄆 CAMPEÓN: X» de nombre.
    """
    out = {}
    for l in plano(texto or '').splitlines():
        s = l.strip().lstrip('>#*_ ')
        n = MEDALLA.get(s[:1]) or (4 if s[:1] == CUARTO else None)
        if not n or n in out or PODIO.search(s):
            continue
        t = _sin_marcas(s[1:].strip(' .·▪️*_`:-–—️'))
        if norm(t) or MENCION.search(t):
            out[n] = t
    return out


#: 👥 el guion que une a los integrantes de un equipo: `PANCHOK-DLX-MAURO`, `TONY - DARNBLESS - THO`
GUION_EQUIPO = re.compile(r'\s*[-–—]\s*')
#: qué parte de los lados de una ronda tiene que ser de equipo (con `+`, `,`, `&` o guiones) para leer sus guiones
#: como «+», y cuántos lados de equipo tiene que tener la llave entera (ver `_equipos_con_guiones()`)
GUION_MINIMO = 0.75
GUION_LADOS = 4


def _piezas_guion(lado):
    """Los integrantes de un lado escrito con guiones (`PANCHOK-DLX-MAURO` -> 3), o `[]` si no tiene esa forma.

    ⚠️ CADA PIEZA ES UN NOMBRE: dos letras o más y no sólo números. Así no tienen esa forma `R-Flow`, `Millonari-O`,
    `VALLES-T`, `DO-C`, `K-OZ` ni `Agustín-51`, la viñeta (`- L`) ni el número de la batalla (`1 - Panchok`). Un lado
    que ya trae `+`, `,`, `&` o un paréntesis tampoco: ya es un equipo, o la historia de alguien (`Park-Ji Sung(Fokox)`)."""
    if not lado or re.search(r'[+,&()（）]', lado):
        return []
    ps = [p.strip() for p in GUION_EQUIPO.split(lado)]
    if len(ps) < 2:
        return []
    for p in ps:
        n = norm(p)
        # 🔢 sólo números NO es un nombre (el número de la batalla, `1 - Panchok`)… salvo con su bandera: «223🇦🇹» es
        # alguien (#492, OKINAWA V.2: «223🇦🇹-LIBERIA🇦🇪» es Six + Liberia, y quedaban sin cobrar su tercer puesto)
        if len(n) < 2 or (n.isdigit() and not re.search(_BANDERA, p)):
            return []
    return ps


#: 👥 la « x » que une a los de un equipo sin banderas: `ERIK X NEMI X DELUX` (ver `_piezas_x()`)
X_EQUIPO = re.compile(r'\s+[xX]\s+')


def _piezas_x(lado):
    """Los integrantes de un lado escrito con « x » (`ERIK X NEMI X DELUX` -> 3), o `[]`. Cada pieza, un nombre (dos
    letras o más). Con una bandera por cada uno ya lo parte `_equipo_con_x()` en `traducir()`; esto es el que viene
    sin banderas, y sólo se parte si cada pieza ya estuvo antes en la llave (ver `_equipos_con_guiones()`)."""
    if not lado or re.search(r'[+,&()（）]', lado):
        return []
    ps = [p.strip() for p in X_EQUIPO.split(lado)]
    if len(ps) < 2:
        return []
    for p in ps:
        n = norm(p)
        # 🔢 sólo números NO es un nombre (el número de la batalla, `1 - Panchok`)… salvo con su bandera: «223🇦🇹» es
        # alguien (#492, OKINAWA V.2: «223🇦🇹-LIBERIA🇦🇪» es Six + Liberia, y quedaban sin cobrar su tercer puesto)
        if len(n) < 2 or (n.isdigit() and not re.search(_BANDERA, p)):
            return []
    return ps


def _equipos_con_guiones(rs):
    """Las rondas, con los equipos escritos con guiones partidos en `+`.

    🔴 WORLD OF FREE TOURNAMENT (#724, WOF, 28/11/2026) y CELEBRITY DEATH MATCH Vol. V (#731, CH, 29/11/2026) escriben
    sus pandillas así: `[Panchok-bloody-Lisenin] 🆚 [Colesito-Fabris-marcos]`, `[TONY - DARNBLESS - THO - COLESITO]`.
    El guion no separaba, así que cada equipo era UNA persona: «Panchok-bloody-Lisenin» campeón con 10.000 y Panchok,
    Bloody y Lisenin en cero; en el #731, «TONY - DARNBLESS - THO» campeón y «MAKMAH - LEITER - ZAFE» subcampeón.
    Trelok (staff), vía Dlx, 30/11/2026: *«cuando en una llave coloquen PANCHOK-DLX-MAURO significa que es un team»*.

    ⚠️ PERO UN GUION TAMBIÉN ES PARTE DE NOMBRES REALES —`YIN-SON`, `Park-Ji Sung`—, así que no se parte por el guion
    solo. Se parte en dos casos, los dos con lo que dice LA LLAVE (la página lee igual, sin la Lista):
      · la RONDA es de equipos: al menos `GUION_MINIMO` de sus lados son equipos (con `+`, `,`, `&` o guiones) y la
        llave tiene `GUION_LADOS` o más lados de equipo. Es la regla de `equipos.con_y()` para «SOL Y SADIK»: el
        formato lo dice la llave, no un nombre suelto;
      · o cada pieza ya peleó SOLA en una ronda anterior —la regla exacta de `_equipos_con_espacios()`—: el equipo de
        una pandilla se arma con los que ganaron antes.
    Y nunca si el nombre entero ya apareció solo antes: ése es una persona (`YIN-SON` en cuartos sigue siéndolo en la
    semi). Ver `_piezas_guion()` para lo que no es un lado con guiones.

    👥 Y LA « X » SIN BANDERAS (01/12/2026, las pandillas de la T1): DEM UZBEKISTAN FECHA 2 (#468, FFA, 13/10) tiene en
    cuartos el equipo `NEMI + DELUX + ERIK`, en la semi `ERIK X NEMI X DELUX` y en la final `NEMI X DELUX`. Leídos
    enteros, el lector los llevaba a Delux solo: Delux cobró el subcampeonato entero (7.500), Nemi y Erik nada, y la
    semi y la final quedaron como duelos de Delux en `1v1`. La « x » sólo se parte si CADA pieza ya estuvo antes en
    esta llave, sola o adentro de un equipo (`en_equipo`): «Ed x Edd» de la nada sigue siendo un nombre. Y lo mismo
    vale desde ahora para el guion: una pieza que peleó antes adentro de un equipo también «ya estuvo»."""
    def de_equipo(x):
        return bool(re.search(r'[+,&]', x or '')) or bool(_piezas_guion(x))
    total = sum(1 for _r, bats in rs for b in bats for x in b if de_equipo(x))
    vistos, en_equipo, out = set(), set(), []
    for ronda, bats in rs:
        lados = [x for b in bats for x in b if norm(HISTORIA.sub('', x or ''))]
        eq = [x for x in lados if de_equipo(x)]
        formato = total >= GUION_LADOS and len(lados) >= 2 and len(eq) >= GUION_MINIMO * len(lados)
        antes = vistos | en_equipo

        def partir(x):
            ps = _piezas_guion(x)
            if ps:
                if norm(x) in vistos:
                    return x
                if formato or all(norm(p) in antes for p in ps):
                    return ' + '.join(ps)
                return x
            px = _piezas_x(x)
            if px and norm(x) not in vistos and all(norm(p) in antes for p in px):
                return ' + '.join(px)
            return x
        out.append((ronda, [[partir(x) for x in b] for b in bats]))
        # ⚠️ LO QUE QUEDÓ DESPUÉS DE PARTIR, no lo que vino: un equipo ya partido no es «alguien que peleó solo», y si
        # se anotara tal cual, el mismo `PANCHOK-DLX-MAURO` de la final parecería una persona ya vista
        for b in out[-1][1]:
            for x in b:
                if not re.search(r'[+,&]', x or ''):
                    vistos.add(norm(HISTORIA.sub('', x or '')))
                else:
                    en_equipo.update(norm(p) for p in re.split(r'[+,&]', HISTORIA.sub('', x or '')))
        vistos.discard('')
        en_equipo.discard('')
    return out


def _equipos_con_espacios(rs):
    """Las rondas, con los equipos escritos sin `+` ya partidos.

    🔴 URBAN FREESTYLE ESCRIBE LOS EQUIPOS CON ESPACIOS: `YINN FRANKY 🆚
    HASSAN SEBITAS`, y el podio `CAMPEÓN 🏆 : YINN HASSAN SEBITAS`. Sin `+`,
    sin marcos y sin banderas, cada lado era UNA persona llamada «HASSAN
    SEBITAS» — que no existe, y que dejaba a Hassan y a Sebitas sin su
    semifinal. Medido el 27/09/2026 sobre sus 46 llaves viejas: las dudas
    bajan de 25 a 21, y la que las mostró —la del 09/09— se lee entera.

    ⚠️ LA REGLA ES EXACTA, NO UN PARECIDO: un lado es un equipo si se
    puede partir ENTERO en nombres que ya aparecieron SOLOS en una ronda
    anterior de esta misma llave. HASSAN y SEBITAS pelearon cuartos cada
    uno por su lado, así que «HASSAN SEBITAS» en semis son los dos.

    ⚠️ Y SI EL NOMBRE COMPLETO YA APARECIÓ, ES UNA PERSONA: «POLLO SPORT»
    que peleó octavos solo sigue siendo uno en cuartos, aunque existiera
    alguien llamado POLLO. La primera ronda nunca se parte: no tiene con
    qué compararse.
    """
    vistos, out = set(), []
    for ronda, bats in rs:
        out.append((ronda, [[_partir_equipo(x, vistos) for x in b] for b in bats]))
        # 🔴 LO YA PARTIDO, NO LO CRUDO (SNAKE NAVIRAP, SR, 25/12/2026, #842): la semi «masino prosu» se partía bien, pero quedaba
        # anotada entera como si fuera alguien, y la final «masino prosu juanpa» salía `masino prosu + juanpa`: un campeón que no
        # existe, con Masino y Prosu cobrando sólo la semi
        for b in out[-1][1]:
            for x in b:
                if not re.search(r'[+,&]', x):
                    vistos.add(norm(HISTORIA.sub('', x)))
        vistos.discard('')
    return out


def _partir_equipo(lado, vistos):
    """`HASSAN SEBITAS` -> `HASSAN + SEBITAS` si los dos ya pelearon solos."""
    if not vistos or re.search(r'[+,&()（）⌞⌝\[\]]', lado or ''):
        return lado
    pal = lado.split()
    if len(pal) < 2 or norm(lado) in vistos:
        return lado
    # la partición con menos pedazos donde cada pedazo es alguien ya visto
    mejor = [[]] + [None] * len(pal)
    for i in range(1, len(pal) + 1):
        for j in range(i):
            if mejor[j] is not None and norm(' '.join(pal[j:i])) in vistos:
                c = mejor[j] + [' '.join(pal[j:i])]
                if mejor[i] is None or len(c) < len(mejor[i]):
                    mejor[i] = c
    g = mejor[-1]
    return ' + '.join(g) if g and len(g) >= 2 else lado


def es_llave(texto):
    """La firma: dos rondas distintas Y dos lineas de batalla."""
    rs = rondas_de(texto)
    # ✏️ la plantilla sin editar: si en la mitad de las batallas o más pelea alguien contra sí mismo («[NOMBRE] 🆚 [NOMBRE]»),
    # todavía no hay nadie en la llave (la de Snake Rap entró como un evento de 16, #831: ver `SIN_EDITAR`)
    bats = [b for _, bs in rs for b in bs]
    solos = sum(1 for b in bats if len(b) >= 2 and norm(b[0]) and len({x.strip().lower() for x in b}) == 1)
    if solos >= 2 and 2 * solos >= len(bats):
        return False
    return len(rs) >= 2 and len(bats) >= 2


#: el campeón dicho en su renglón, al principio: `🏆 CAMPEÓN: verc`. ⚠️ Al principio y con los dos puntos: «el campeón
#: se lleva un rol» es un anuncio, no un resultado
CAMPEON_RENGLON = re.compile(r'^\W*(?<!SUB)CAMPE[OÓ]N\s*[:\-–—]\s*\S', re.I | re.M)


def es_cypher(texto):
    """🎤 Un cypher jugado entero SIN batallas: la lista de la fase (`funa_de()`) y el podio con su campeón.

    🔴 LA SUPERVIVENCIA DEL MÁS FUERTE (FFA, 05/11/2026) NO ENTRABA, Y EL ARREGLO DEL CYPHER ESTABA A MEDIAS. `barrer()`
    sólo toma un mensaje si `es_llave()` —dos rondas y dos batallas—, y esa llave es una lista con 💀 y un podio
    🥇🥈🥉🏅: ninguna batalla. `llaves_a_entrada.filas_funa()` ya sabía pagarla (Dlx, 09/11: *«si es sólo CYPHER que
    sea sólo participación»*), pero nunca le llegaba: la prueba la llamó directo y se salteó esta puerta.

    ⚠️ CON CAMPEÓN, NO CUALQUIER LISTA: una lista de nombres sola es también el orden que se publica ANTES de jugar
    (o la fase previa de una llave que viene en otro mensaje: `fase_previa()`). El podio dice que se jugó."""
    if es_llave(texto) or not funa_de(texto):
        return False
    return 1 in medallas_de(texto) or bool(CAMPEON_RENGLON.search(plano(texto or '')))


#: `A(B+C)`: lo de adentro es a quien le gano A, no parte de su nombre.
#: Solo al FINAL del lado, y el cierre es opcional porque hay llaves
#: que lo cortan. Es el mismo criterio que `sheet/equipos._PAREN`.
HISTORIA = re.compile(r'\s*[(\uff08][^()\uff08\uff09]*[)\uff09]?\s*$')

#: \ud83d\udd01 el r\u00f3tulo de la batalla pegado al principio de un lado sin marco: \u00ab\u300b A.  nc\u00bb, \u00ab3\. CHOP \ud83c\udded\ud83c\uddf3\u00bb, \u00abII. delux\u00bb,
#: \u00ab5\ufe0f\u20e3 Geoka\ud83c\udde6\ud83c\uddf7\u00bb. S\u00d3LO para anotar el `parecido` de `resolver()` (revisi\u00f3n del punto 8, 20/11/2026): ah\u00ed \u00ab\u300b A.  nc\u00bb y
#: \u00abnc\ud83c\uddf0\ud83c\uddf7\u00bb son el mismo nombre, y anotarlo como otra graf\u00eda ensuciaba `identidad_llaves.json`
#: \u26a0\ufe0f la letra o el n\u00famero romano, S\u00d3LO detr\u00e1s del adorno (\u00ab\u300b A.\u00bb, \u00ab\u300b II.\u00bb): suelto, \u00abB. DEMON\U0001f1ea\U0001f1e8\u00bb (CLASIFICATORIA
#: DE RED BULL #2, DDF, 14/11) es un nombre, y sin el adorno se le com\u00eda la \u00abB.\u00bb
_ROTULO_LADO = re.compile(r'^\s*(?:[\u300b\u00bb>\u2022\u00b7*|\-\u2013\u2014]+\s*(?:[A-Za-z]|[IVX]{1,4}|\d{1,2})\s*\\?[.)]\s+|\d{1,2}\s*\\?[.)]\s+|[0-9#*]\ufe0f?\u20e3\s*)')
#: \u2026 y el equipo escrito con \u00abY\u00bb entre dos nombres, que `_equipo()` no parte a prop\u00f3sito: \u00abCRIZJ(REMPLAZO) Y NEXUS\u00bb
_Y_EQUIPO = re.compile(r'\S\s+(?:y|Y)\s+\S')

#: \ud83d\udd11 EL REFUERZO ADENTRO DEL MARCO: alguien entre par\u00e9ntesis, CON SU BANDERA,
#: al principio del lado o al final con un espacio delante. Las finales de
#: DESGRACIAS EN TOKYO (FFA) suman as\u00ed a uno que ya qued\u00f3 afuera para que
#: ayude \u2014`[ENEK \ud83c\uddea\ud83c\uddf8 + NEO \ud83c\udde6\ud83c\uddf7  (EZE \ud83c\udde6\ud83c\uddf7)]`, `[(EZE \ud83c\udde6\ud83c\uddf7) PICHULITA \ud83c\udde6\ud83c\uddf7 + SIX \ud83c\udde6\ud83c\uddf7]`\u2014
#: y no es del lado: es el refuerzo que no pele\u00f3 de la gu\u00eda (\u00a74.2), el mismo
#: que `(BLOODY) [Cj] [Zignos]` escribe afuera del marco.
#:
#: \ud83d\udd34 ADENTRO ROMP\u00cdA LA RONDA ANTERIOR, Y COSTABA PUNTOS. El equipo de la final
#: era `{enek, neo (eze)}`, ya no `{neo, enek}`, as\u00ed que \u00abno pasaba nadie\u00bb de
#: la semi y la semi no se escrib\u00eda: medido el 01/10/2026 en la VOL 18 2VS2,
#: **Molusco, Gian, Eze y Zignos sin sus puntos de semifinal**. En la VOL.13 Dlx
#: tuvo que contestarlo a mano en \u2705 Decidir: *\u00abgan\u00f3 neo y enek porque ellos
#: avanzaron a la final, no?\u00bb*.
#:
#: \u26a0\ufe0f LA HISTORIA `gekto\ud83c\udde6\ud83c\uddf7(chianluka\ud83c\udde6\ud83c\uddf7)` NO ES ESTO: va pegada, sin espacio, y
#: dice a qui\u00e9n le gan\u00f3. Esa la sigue sacando `HISTORIA` donde hace falta.
_PAR_A, _PAR_C = '(' + chr(0xFF08), ')' + chr(0xFF09)
REFUERZO_INI = re.compile(r'^\s*[' + _PAR_A + r'][^' + _PAR_A + _PAR_C + r']*' + _BANDERA
                          + r'[^' + _PAR_A + _PAR_C + r']*[' + _PAR_C + r']\s*')
REFUERZO_FIN = re.compile(r'\s+[' + _PAR_A + r'][^' + _PAR_A + _PAR_C + r']*' + _BANDERA
                          + r'[^' + _PAR_A + _PAR_C + r']*[' + _PAR_C + r']\s*$')
#: \ud83d\udd11 Y LA \u00abR\u00bb SUELTA DESPU\u00c9S DE LA BANDERA: `SIX \ud83c\udde6\ud83c\uddf7 R`, `GOCHO \ud83c\udde8\ud83c\uddf4 R` (VOL 18
#: 2VS2). Es una marca, no el nombre: \u00abSIX R\u00bb llegaba a \u2705 Decidir como alguien
#: desconocido y \u00abRICKYFORT \ud83c\udde6\ud83c\uddf7 R\u00bb entraba as\u00ed al ranking. \u26a0\ufe0f S\u00f3lo se limpia el
#: nombre: qui\u00e9n es revivido lo sigue diciendo `marcar_revividos()`, por la
#: notaci\u00f3n de la gu\u00eda \u2014`(R)`, `1R`\u2014 o por aparecer dos veces.
R_SUELTA = re.compile(r'(?<=' + _BANDERA + r')\s+R\s*$')
#: el pokémon entre paréntesis al final de un equipo (`sin_refuerzos()`), y las marcas que NO son él
POKEMON_PEGADO = re.compile(r'\s*[' + _PAR_A + r']([^' + _PAR_A + _PAR_C + r']+)[' + _PAR_C + r']\s*$')
MARCA_PAR = re.compile(r'^\s*(?:\d*\s*[RP]|pok[eé]mon)\s*$', re.I)


def sin_refuerzos(lado):
    """El lado sin el refuerzo `(X \ud83c\udff3\ufe0f)` del principio o del final, y cada
    integrante sin la \u00abR\u00bb suelta. `[(EZE \ud83c\udde6\ud83c\uddf7) PICHULITA \ud83c\udde6\ud83c\uddf7 + SIX \ud83c\udde6\ud83c\uddf7 R]` ->
    `PICHULITA \ud83c\udde6\ud83c\uddf7 + SIX \ud83c\udde6\ud83c\uddf7`. Si no queda nada, el lado tal cual vino."""
    s = REFUERZO_FIN.sub('', REFUERZO_INI.sub('', lado or ''))
    # 🔑 Y EL `+` QUE LO SUMABA: `YINN 🇲🇦 + (PICHULITAMC 🇦🇷)` en #votaciones de FFA
    # (DESGRACIAS EN TOKYO VOL 21, 03/10/2026). Dlx: lo de entre paréntesis es el
    # COMODÍN —«cualquier persona literal», elegida para rapear sólo esa ronda, haya
    # jugado la llave o no— y no cobra nada: es un pokémon
    if s != (lado or ''):
        s = re.sub(r'^\s*[+&,]\s*|\s*[+&,]\s*$', '', s)
    # 🔑 Y EL POKÉMON PEGADO AL FINAL DE UN EQUIPO: `Zignos 🇩🇴 + Presagio 🇦🇷(SIX)` y
    # `fleivaman🇨🇦 + belleza🇮🇨(SNOW)`, la final de FFA del 08/10/2026. Dlx: «los que están en ()
    # son pokemon… son llamados para batallar también. no ganan nada». Leído como nombre,
    # «belleza(SNOW)» era alguien nuevo y el equipo de la final no era el de la semi.
    # ⚠️ SÓLO EN UN EQUIPO: en un uno contra uno `gekto🇦🇷(chianluka🇦🇷)` es la historia y se
    # queda; `El hijo y el primo del sol (Nemi y Personality)` no tiene `+` afuera —ahí el
    # paréntesis SON los integrantes—; y `(R)`, `(1R)`, `(P)` son marcas que se leen después.
    m = POKEMON_PEGADO.search(s)
    if m and re.search(r'[+&]', s[:m.start()]) and not MARCA_PAR.match(m.group(1)):
        s = s[:m.start()].rstrip()
    partes = re.split(r'(\s*[+&]\s*)', s)
    s = ''.join(R_SUELTA.sub('', p) if i % 2 == 0 else p for i, p in enumerate(partes)).strip()
    return s if norm(s) or MENCION.search(s) else (lado or '')

_PERSONAS = [None]


_DISTINTOS = [None]


def _distintos():
    """Los pares declarados «no confundir», como claves normalizadas."""
    if _DISTINTOS[0] is None:
        out = set()
        try:
            with io.open(os.path.join(BASE, 'datos', 'akas.json'),
                         encoding='utf-8') as f:
                for x in (json.load(f) or {}).get('no_confundir') or []:
                    if len(x) >= 2 and norm(x[0]) and norm(x[1]):
                        out.add(frozenset((norm(x[0]), norm(x[1]))))
        except (OSError, ValueError):
            pass
        _DISTINTOS[0] = out
    return _DISTINTOS[0]


def _personas():
    """Los nombres (normalizados) de gente que YA EXISTE. Se cachea.

    Sale del padron y del mapa de AKAs —los dos lados de cada alias—,
    que es lo que el resto del sistema llama «una persona». Si falta
    alguno de los dos archivos se sigue con lo que haya: el parecido
    queda igual de estricto por el corte.
    """
    if _PERSONAS[0] is None:
        out = set()
        try:
            with io.open(os.path.join(BASE, 'datos', 'padron.json'),
                         encoding='utf-8') as f:
                for x in json.load(f) or []:
                    out.add(norm(x.get('raw') or ''))
        except (OSError, ValueError):
            pass
        try:
            with io.open(os.path.join(BASE, 'datos', 'akas.json'),
                         encoding='utf-8') as f:
                al = (json.load(f) or {}).get('alias') or {}
            for a, r in al.items():
                out.add(norm(a))
                out.add(norm(r))
        except (OSError, ValueError):
            pass
        out.discard('')
        _PERSONAS[0] = out
    return _PERSONAS[0]


def _grupo_campeon(camp, b):
    """Los lados de `b` que nombra la linea del campeon, si son VARIOS.

    Devuelve la lista (en el orden de `b`) solo si la linea nombra a dos
    o mas lados, a cada uno por separado, y deja al menos uno afuera —o
    sea, si describe un equipo ganador contra el resto—. Si no, `[]`.

    ⚠️ SE PARTE LA LINEA Y SE BUSCA CADA PEDAZO, no se pregunta si el
    nombre «esta adentro». `nc` esta adentro de muchas palabras; un
    pedazo que es exactamente `Nc` no.
    """
    if len(b) < 3:
        return []
    partes = [x for x in re.split(r'[+&,\[\]]|\s+y\s+', camp or '')
              if norm(x)]
    if len(partes) < 2:
        return []
    elegidos = []
    for x in partes:
        g = _parecido(x, [n for n in b if n not in elegidos], corte=0.8)
        if g is None:
            return []
        elegidos.append(g)
    if len(elegidos) < 2 or len(elegidos) >= len(b):
        return []
    return [n for n in b if n in elegidos]


class Batalla(tuple):
    """`(ronda, lados, ganador, razon)` — una tupla de cuatro, igual que
    siempre — que ademas puede decir quienes **pasaron**.

    ⚠️ ES UNA TUPLA A PROPOSITO. Todos los que llaman desarman cuatro
    valores (`for ronda, lados, gan, razon in resolver(...)`); agregar un
    quinto los rompe a todos juntos. Con esto el que no pregunta por
    `.pasan` no se entera de que existe.
    """
    def __new__(cls, t, pasan=()):
        o = super().__new__(cls, t)
        o.pasan = list(pasan)
        return o


def _parecido(x, candidatos, corte=0.72):
    nx = norm(x)
    if not nx:
        return None
    mapa = {norm(c): c for c in candidatos}
    if nx in mapa:
        return mapa[nx]
    cerca = difflib.get_close_matches(nx, list(mapa), n=1, cutoff=corte)
    return mapa[cerca[0]] if cerca else None


#: 👥 LOS LADOS QUE SU LLAVE ESCRIBE CON « Y », de la llave que se está leyendo: las claves (`_clave_y()`) de los que
#: `equipos.con_y()` marca. Lo pone `resolver()` —y lo devuelve como estaba al terminar— y `llave_con_y()`, para quien
#: mira los lados de una llave afuera de `resolver()` (`llaves_a_entrada.marcar_walkins()`). Ver `_con_su_y()`.
_CON_Y = [frozenset()]
_EQ = [None]


def _equipos():
    """`sheet/equipos.py`, que es donde vive la regla de la « y » (`con_y()`): se importa, no se copia."""
    if _EQ[0] is None:
        hoja = os.path.join(BASE, 'sheet')
        if hoja not in sys.path:
            sys.path.append(hoja)
        import equipos
        _EQ[0] = equipos
    return _EQ[0]


def _clave_y(s):
    return ' '.join(str(s or '').split()).casefold()


def _lados_con_y(lados):
    """Las claves de los lados de UNA llave que `equipos.con_y()` lee como equipos con « y »; `frozenset()` si no es una
    llave así. Con la historia `A(B)` y sin ella: `resolver()` pregunta de las dos formas."""
    ys = _equipos().con_y([x for x in lados or () if isinstance(x, str)])
    return frozenset(k for x in ys for k in (_clave_y(x), _clave_y(HISTORIA.sub('', x))))


def _con_su_y(s):
    """`s` con « + » donde dice « y », si es uno de los lados que su llave escribe así (`_CON_Y`); si no, `s` tal cual.

    👥 DUO STYLE 2 VS 2 EDICION 4 (DDS, #602, 10/10/2026) escribe sus equipos «[TOBALSILLO Y MARK]», y en cuartos el
    mismo equipo al revés, «[MARK Y TOBALSILLO]». `_equipo()` no parte por « y » —a propósito, ver ahí—, así que para el
    lector eran dos «personas» distintas: el octavo quedó sin ganador y `llaves_a_entrada.marcar_walkins()` le puso
    «Walk-in 1» al equipo en cuartos. Mark98 y TOBALSILLO cobraron 625 cada uno en vez de 1.250. El motor ya los partía
    (`equipos.con_y()`, Dlx 12/11/2026: «Sí, arréglalo»): el lector no.
    ⚠️ SÓLO LOS LADOS QUE `con_y()` MARCA EN ESA LLAVE (cuatro o más, el 75 % con « y », ningún otro separador): un
    nombre suelto con « y » sigue siendo un nombre. Lo usan `_equipo()` y `_miembros()`, las dos que dicen qué es un
    lado-equipo: para ellas, adentro de esa llave el lado vale lo mismo que escrito con « + ». Ni el texto del lado ni
    lo que se muestra cambian: «SOL Y SADIK» sigue diciendo «SOL Y SADIK», y lo parte el motor."""
    if _CON_Y[0] and _clave_y(s) in _CON_Y[0]:
        return _equipos()._Y.sub(' + ', str(s))
    return s


@contextlib.contextmanager
def llave_con_y(*grupos):
    """Mientras dura, `_equipo()` y `_miembros()` parten por « y » los lados que `equipos.con_y()` marca en cada grupo
    de `grupos` (cada uno, los lados de UNA llave). Al salir vuelve lo de antes: una llave no le presta su « y » a otra."""
    antes = _CON_Y[0]
    _CON_Y[0] = frozenset().union(*(_lados_con_y(g) for g in grupos))
    try:
        yield
    finally:
        _CON_Y[0] = antes


def _equipo(s):
    """Un equipo como CONJUNTO de sus integrantes. `frozenset()` si es uno.

    ⚠️ UN EQUIPO NO TIENE ORDEN, Y ESO NO ES UNA SUPOSICION: es lo que
    significa. `makma+lilñaño` en octavos y `lil ñaño+makma` en semis
    son los mismos dos, y comparados como cadena entera no se parecen
    —`makmalilnano` contra `lilnanomakma`— asi que el ganador de esa
    batalla se perdia. Medido: **2 de 202** se recuperan con esto.

    ⚠️ SOLO `+` Y `&`, Y SOLO IGUALDAD EXACTA. Se probaron tambien `/`
    y ` y `: resuelven los mismos 2 y agregan formas de partir un
    nombre que no es un equipo. Y la comparacion es por conjuntos
    **iguales**, no parecidos: aflojar acá es volver al ganador
    inventado por otro camino.

    👥 SALVO LA « Y » DE UNA LLAVE QUE ESCRIBE ASÍ SUS EQUIPOS: ver
    `_con_su_y()` (DDS, #602). La regla de arriba sigue para el nombre
    suelto: se parte la llave, no la palabra.
    """
    s = _con_su_y(s)
    partes = [norm(p) for p in re.split(r'[+&]', s or '')]
    partes = [p for p in partes if p]
    return frozenset(partes) if len(partes) > 1 else frozenset()


def _mismos_integrantes(a, b, corte=0.85):
    """¿`a` y `b` son el mismo equipo, salvo un typo por integrante?

    🔴 EL PARECIDO DEL NOMBRE ENTERO NO ALCANZA PARA UN EQUIPO. En
    DESGRACIAS EN TOKYO VOL 15 MULTIVERSE (FFA, 28/09/2026) pelearon
    `BOOTRAX HUMILDE + TROT + TOKIO + TUCA`, y la inscripción era del trío
    sin Tuca: pegados dan 0.92, arriba del corte, así que el lado se
    «corregía» al trío y **Tuca se quedaba sin sus puntos**. Un typo cambia
    una letra; no saca ni agrega a nadie. Por eso: la misma cantidad, y
    cada integrante parecido a uno distinto del otro.
    """
    ma = sorted(_equipo(HISTORIA.sub('', a or '')))
    mb = list(_equipo(HISTORIA.sub('', b or '')))
    if len(ma) != len(mb):
        return False
    for x in ma:
        c = difflib.get_close_matches(x, mb, n=1, cutoff=corte)
        if not c:
            return False
        mb.remove(c[0])
    return True


#: «TEAM ANDRES», «EQUIPO DE MCO»: el equipo nombrado por uno de sus integrantes
TEAM_DE = re.compile(r'^\s*(?:TEAM|EQUIPO)\s+(?:DE(?:L)?\s+)?(.+)$', re.I)


def equipo_de_uno(linea, b):
    """El lado-equipo de `b` que tiene a la persona de «TEAM X» (`linea`), si lo tiene uno solo; si no, `None`.

    Ver la línea CAMPEÓN en `resolver()`: DIMENSIÓN DEL FREESTYLE escribe `CAMPEÓN : TEAM ANDRES🇨🇱🇨🇱🇲🇽` contra
    el lado `LEONAR-T + CRONOX + ANDRES`. Las banderas del final son las del equipo, no un nombre."""
    m = TEAM_DE.match(MENCION.sub('', MARCAS.sub('', linea or '')).strip(' *`:'))
    quien = norm(HISTORIA.sub('', m.group(1))) if m else ''
    if not quien:
        return None
    lados = [n for n in b if _miembros(n) and any(norm(x) == quien for x in _miembros(n))]
    return lados[0] if len(lados) == 1 else None


def _miembros(lado):
    """Los integrantes de un lado-equipo, como se escribieron: `A + B` -> [A, B].

    `[]` si el lado es una sola persona. La historia `A(B+C)` se saca
    antes de partir, por lo mismo que en la progresión de `resolver()`.
    👥 Y la « y » de una llave que escribe así sus equipos: `_con_su_y()`.
    """
    ms = [x.strip() for x in re.split(r'[+&]', _con_su_y(HISTORIA.sub('', lado or ''))) if norm(x)]
    return ms if len(ms) > 1 else []


def canonizador(conocidos):
    """La canonización de `resolver()`: un nombre de la llave, como se anotó (`conocidos`). `None` sin conocidos.

    Vive afuera para que la use también la llave de #veredictos (`llaves_a_entrada.hallazgo_de_veredicto()`,
    02/10/2026): sus nombres llegan como los escribió el organizador en #votaciones —«Kurlw🇦🇷»— y sin esto no
    pasaban por la inscripción —«kurl 🇦🇷», que es Jult— y entraban como alguien nuevo.

    🔴 ENTRE VARIAS INSCRIPCIONES CON EL MISMO NOMBRE, LA ÚLTIMA DE LA LISTA NO ALCANZA. Hasta el 19/11/2026 esto era
    `{norm(c): c for c in conocidos}`, que se queda con la última, y `conocidos` llega de la más nueva a la más vieja
    (`llaves_a_entrada.inscriptos_de()`, el orden de `datos/anuncios.json`): ganaba **la más vieja**, dijera lo que
    dijera la llave. Tres eventos cobraban mal por eso:
      · ELITE FESTIVAL VOL. 1 (#630, ACAD, 13/11): la llave dice «SOSA 🇺🇾» y ganaba un «sosa» sin bandera del 27/10.
        Sin la bandera, `por_bandera()` no podía decir que era .SosaATR y le pagaba 1.250 a Sosa 🇦🇷;
      · JKWODJAKB V.1 (#595, FFA, 09/11): Kravitz jugó solo y ganaba «<@…>🇪🇸+KRAVITZ🇨🇷», la pareja con Zaik que
        Kravitz anotó el 18/10. `norm()` borra la mención, así que daba «kravitz», y `_equipo()` no la cuenta, así que
        pasaba por uno solo: Zaik cobraba 2.625 sin haber jugado;
      · MULTIVERS VIDA O MUERTE (#658, LKR, 12/11): «Lizzenin 🇦🇷» pasaba a la inscripción que otro escribió con una
        mención adelante, y cobraba la semifinal «1469704413013737585 Lizzenin 🇦🇷», un nombre que no es nadie (eso lo
        arregla `llaves_a_entrada.sin_mencion()`, antes de llegar acá).
    Ahora, entre las del mismo nombre y la misma forma, y nunca una con una mención que el lado de la llave no trae
    —la mención es otra cuenta—: la que trae la bandera que escribe la llave; si ninguna, la de siempre.

    ⚠️ «LA DE SIEMPRE» ES LA MÁS VIEJA, Y NO LA MÁS NUEVA, A PROPÓSITO. La auditoría del 19/11 pedía la más nueva,
    para que el resultado no dependa de qué inscripción se cae de la ventana. Medido con `herramientas/comparar_lector.py`
    sobre las 242 llaves del caché: la más nueva cambiaba **587 filas en 121 eventos**, y en 95 de ellos lo que cambiaba
    era la BANDERA escrita —«Monet 🇲🇽» pasaba a «Monet 🇨🇳», «Mco 🇮🇱» a «MCO 🇦🇷», «Last🇬🇶» a «Last🇺🇾»—, que es
    justo lo que `por_bandera()` usa para separar a dos personas con el mismo nombre. Con la más vieja de desempate
    cambian sólo los eventos donde la llave trae una bandera que la más vieja no tiene, o donde la más vieja es de otra
    cuenta: 108 filas en 44 eventos, casi todas la bandera de la llave que vuelve al nombre, y QUIÉN cobra (la `clave()`
    de cada nombre y de cada nota, que es lo que mira el motor) cambia sólo en el #630 y el #595. Pasar a la más nueva
    va después de que la fila guarde la bandera de la llave tal como está escrita.

    🔴 Y EL #630 SIGUE COLGADO DE LA VENTANA DE `anuncios.json` (revisión del 20/11/2026). Lo arregla «sosa🇺🇾», la
    inscripción de ACAD del 13/11 a las 21:16, y `anuncios.json` guarda sólo las 4.000 más nuevas: el 20/11 la ventana
    iba del 17/10 al 20/11, unos 34 días, así que ésa se cae a mediados de diciembre. Desde ahí, releer la llave o
    `herramientas/recalcular_t1.py` (que relee todo con el `anuncios.json` de ese día) le vuelve a poner «sosa» —la del
    15/11, sin bandera— a «SOSA 🇺🇾», y Sosa 🇦🇷 vuelve a cobrar los 1.250. Ni «la más vieja» ni «la más nueva» lo
    resuelven: cuando ninguna inscripción trae la bandera de la llave, cualquiera de las dos tira o cambia esa bandera.
    Queda para un punto aparte, medido antes con `comparar_lector`: no dejar que la canonización saque o cambie la
    bandera que escribe la llave cuando ninguna inscripción la trae, o leer `datos/inscritos_hist.json`, que no se cae.
    """
    if not conocidos:
        return None
    canon = {}
    mapa = {}
    for c in conocidos:
        if norm(c):
            mapa.setdefault(norm(c), []).append(c)
    personas = _personas()
    distintos = _distintos()

    def _de(k, n):
        """La inscripción de nombre `k` que le toca al lado `n`, o None. Ver arriba."""
        forma, suyas = bool(_equipo(n)), set(MENCION.findall(n))
        # 🔴 LA FORMA Y LA MENCIÓN, ANTES DE ELEGIR: ver la regla 1 de abajo («27 🇺🇸 + PIYI 🇲🇽») y el #595
        cands = [c for c in mapa.get(k) or () if bool(_equipo(c)) == forma and set(MENCION.findall(c)) <= suyas]
        # la bandera es la del nombre, no la de la historia `A(B🇦🇷)`: esa es de a quién le ganó
        bs = set(_banderas(HISTORIA.sub('', n)))
        con = [c for c in cands if bs and bs <= set(_banderas(c))]
        # la última de la lista, la más vieja: la de siempre (ver arriba por qué no la más nueva)
        return (con or cands or [None])[-1]

    def _c(n):
        # 🔴 EL PARECIDO PUEDE CORREGIR UN TYPO, PERO NUNCA CONVERTIR A
        # UNA PERSONA EN OTRA. Hasta el 24/09/2026 esto era
        # `_parecido(n, conocidos, corte=0.66) or n`, y medido sobre
        # las 38 llaves de FFA hacia cuatro cosas distintas mal:
        #
        #   persona -> OTRA persona   MASINO->Rumasi, OASIS->Sin limites,
        #                             CRK->Rumasi, VANDU->Volk, MARK->Makma
        #   equipo  -> uno solo       makma+colesito->colesito (13 casos)
        #   uno     -> equipo         ZIGNOS->«Zignos + CJ» (5 casos)
        #   ganador -> perdedor       nhp(sin limites)->Sin limites
        #
        # El peor: `masino` contra `rumasi` comparten `masi` y dan
        # 2·4/12 = **0.667**, un pelo arriba del corte. Masino GANO
        # DESGRACIAS EN TOKYO VOL.10 y se quedo sin fila: sus semis
        # salian a nombre de Rumasi y la linea «CAMPEÓN: MASINO» ya
        # no coincidia con nadie, asi que la final se tiraba entera
        # —y con ella el campeon y el subcampeon—. Dlx lo vio desde
        # afuera: *«si Makma esta top 1, no ha ganado mas de un
        # duelo?»*.
        #
        # ⚠️ Y NO SUMABA NADA. Medido el mismo dia: sin esta
        # canonizacion se resuelven **las mismas 241 batallas** y dos
        # finales MAS (28 contra 26 de 36). El paso que tenia que
        # arreglar nombres solo los cambiaba de dueno.
        #
        # Tres reglas, las tres baratas:
        #  1. igual a una inscripcion -> esa (es la cuenta que firmo);
        #  2. si el nombre ya ES alguien del padron, se queda: un
        #     parecido no puede pisar una identidad que existe;
        #  3. si no, parecido a 0.85 y con la misma forma —equipo
        #     con equipo, uno con uno—. `kminan`/`Kaminan` da 0.92 y
        #     pasa; `masino`/`rumasi` da 0.67 y no.
        #
        # ⚠️ LA HISTORIA `A(B+C)` NO ES EL NOMBRE: es a quien le gano
        # A. Se compara sin ella, porque con ella adentro `nhp(sin
        # limites)` se parecia mas al perdedor que al ganador.
        if n in canon:
            return canon[n]
        nb = norm(HISTORIA.sub('', n))
        r = n
        # 🔴 LA REGLA 1 TAMBIÉN RESPETA LA FORMA. `norm()` borra el «+»,
        # así que el lado «27 🇺🇸 + PIYI 🇲🇽» (VOL 16 2VS2, FFA,
        # 28/09/2026) era igual a la inscripción «27 🇺🇸 Piyi 🇲🇽» —la
        # pareja escrita sin «+»— y la canonización lo dejaba así: el
        # equipo campeón pasaba a ser UNA persona con los 10.000 enteros.
        if nb in mapa:
            r = _de(nb, n) or n
        elif nb and nb not in personas:
            cerca = difflib.get_close_matches(nb, list(mapa), n=1,
                                              cutoff=0.85)
            # ⚠️ Y NUNCA SOBRE UN PAR DECLARADO DISTINTO. La guía de
            # Dlx (parte 5) lista nombres parecidos que son dos
            # personas —`Blood`/`Bloody` da 0.91, `Luck`/`Lucky` y
            # `Erik`/`Erika` 0.89—, todos por encima de este corte.
            if cerca and frozenset((nb, cerca[0])) in distintos:
                cerca = []
            # ⚠️ Y UN EQUIPO, SÓLO CON UN EQUIPO DE LOS MISMOS: ver
            # `_mismos_integrantes()` — el trío inscripto se comía al
            # cuarto integrante (el MULTIVERSE del 28/09/2026). La forma
            # ya la mira `_de()`.
            c = _de(cerca[0], n) if cerca else None
            if c and (not _equipo(n) or _mismos_integrantes(n, c)):
                r = c
        # 🔴 Y EL EQUIPO SE QUEDA CON SU «+». LA REDENCION (FFA, 10/10/2026): la llave dice «OASIS🇨🇱 LETRAO🇨🇱»
        # —la pareja con dos banderas, que el lector lee como equipo— y la inscripción «Oasis🇨🇱 & Letrao🇨🇱». La
        # regla 1 le ponía el nombre de la inscripción con su «&», y el motor (`sheet/equipos.py`) no parte por «&»
        # a propósito: el campeón entraba como UNA persona con los 10.000 enteros
        if r != n and _equipo(r):
            r = re.sub(r'\s*&\s*', ' + ', r)
        canon[n] = r
        return r

    def _integrantes(n, del_evento=()):
        """👥 El lado-equipo `n` con cada integrante que nadie conoce llevado a su inscripción. `n` si no cambia nada.

        Auditoría del 19/11/2026, punto 20. PANDILLAS DE RAP VOL.1 (#629, ACAD, 13/11): en cuartos va solo «Park ji
        sunk🇰🇷» y la regla 3 de `_c()` lo lleva a «Park-Ji Sung🇰🇷» —la inscripción que la cuenta de Oasis escribió 13
        minutos antes—; en la semi va «Park ji sunk🇰🇷 + Chuwin🇪🇸», y como equipo no se parece a ninguna inscripción
        (la única pareja con Park-Ji Sung es con Sebita), así que quedaba como estaba. El motor lo partía y «Park ji
        sunk» cobraba la semifinal, 2.625, como alguien que no existe, y Oasis 2.500 en vez de 5.125.

        Cada integrante va con la regla 3 del mismo nombre solo —parecido a 0.85 con la inscripción de UNA persona
        (`_de()` mira la forma: nunca la de una pareja), nunca sobre un par distinto—, pero más estricta en dos cosas:
          · SÓLO CONTRA LAS INSCRIPCIONES DE ESTE EVENTO (`del_evento`, los nombres normalizados que se anotaron para
            él: `llaves_a_entrada.inscritos_del_evento()`). Medido sobre los «Nombre desconocido» pendientes del
            19/11: contra las de todo el servidor, «Habraham 🇭🇳» de la 2v2 1 (#621, FDS, 25/09) pasaba a «Abraham»,
            una inscripción sin bandera de otro día, y sin la bandera el motor se lo habría dado al Abraham 🇻🇪 de la
            Lista;
          · y si la llave escribe una bandera y la inscripción trae otra, no.
        Y SÓLO el que nadie conoce: el que ya es alguien de la Lista, o tiene una inscripción con ese nombre exacto, se
        queda como lo escribió la llave —cambiarle la grafía no cambia quién es, y sí la bandera escrita—. Los
        separadores, también como los escribió la llave. Con la historia `A(B+C)` o una mención adentro no se parte.

        ⚠️ NO VA ANTES DE LA PROGRESIÓN, A PROPÓSITO: lo llama `llaves_a_entrada.filas_de()` sobre las filas ya
        resueltas. Medido en la #629: canonizado antes, «Park-Ji Sung + Chuwin» quedaba ENTERO adentro del equipo de la
        final y la regla del equipo que llega con uno más le daba la semi, cuando #veredictos dice que la ganaron
        Leyenda + monet (1–0). Con la grafía de la llave la progresión no ve a nadie y decide el veredicto, como
        siempre; la canonización cambia sólo cómo se llama quien cobra.
        """
        if not del_evento or not _equipo(n) or HISTORIA.search(n) or MENCION.search(n):
            return n
        del_ev = [k for k in mapa if k in set(del_evento)]
        partes = re.split(r'(\s*[+&]\s*)', n)
        for i in range(0, len(partes), 2):
            m = partes[i]
            nm = norm(m)
            if not nm or nm in personas or nm in mapa:
                continue
            cerca = difflib.get_close_matches(nm, del_ev, n=1, cutoff=0.85)
            if cerca and frozenset((nm, cerca[0])) not in distintos:
                c = _de(cerca[0], m)
                bs, bc = set(_banderas(m)), set(_banderas(c or ''))
                if c and not _equipo(c) and not (bs and bc and not bs <= bc):
                    # el espacio de alrededor es del separador, y se queda
                    partes[i] = m[:len(m) - len(m.lstrip())] + c.strip() + m[len(m.rstrip()):]
        return ''.join(partes)
    _c.integrantes = _integrantes
    return _c


def _explicado(x, bats):
    """¿Algún lado de esta ronda ES `x` por su propio nombre, igual o parecido?

    Lo pregunta `quien` en `resolver()`: un nombre de la ronda siguiente que ya
    tiene dueño por su nombre no se le da a otro por ser «la misma persona».
    """
    xl = HISTORIA.sub('', x)
    return any(_parecido(n, [x]) or _parecido(HISTORIA.sub('', n), [xl])
               for bb in bats for n in bb)


def _por_mencion(bats, sig, ids=None):
    """`{lado de esta ronda: (lado con el que pasa, Discord ID que eso enseña o None)}`: los que pasaron por una
    MENCIÓN de la ronda siguiente (`sig`, sus lados EN LISTA: un lado repetido cuenta dos veces). Lo usa `resolver()`,
    antes de mirar ningún parecido entre los lados.

    🔑 COMPE CHOP NUEVO CEO (CH, #656, 13/11/2026) escribe casi todos sus lados como `<@id>`, y `norm()` borra la mención
    entera: `<@Gocho>` juega octavos y otra vez cuartos, y el lector no veía que había pasado. ✅ Decidir preguntaba 8
    batallas (#20 a #27) desde hacía 6 días y cobraban 8 de las 17 personas. La mención ya se seguía en la línea
    CAMPEÓN («la misma mención que un lado») y, con el padrón, de una mención de esta ronda a un NOMBRE de la siguiente
    (MARRUECOS EN VENTA). Faltaban las otras dos:

      · LA MISMA `<@id>` EN UN SOLO LADO DE LA RONDA SIGUIENTE: pasó. Es el mismo número, así que no hace falta saber
        de quién es. Pasa con el lado de después si es la misma mención (`[<@A>🇪🇨]` → `<@A>`), y con el suyo si allá
        va adentro de un equipo. En #656: Gocho, NC, Makmah y astrid en octavos, y OG en la semi.
      · UN NOMBRE DE ESTA RONDA QUE `ids` LE DA A UNA MENCIÓN DE LA SIGUIENTE (el padrón, sus alias, la inscripción y
        lo que Discord trae con la mención): pasó, y con la mención, «como lo escribieron después», igual que el resto
        de `resolver()`. En #656, `makma` es uno de los nombres de `<@Makmah>` en la final, y `The Og` se parece a
        `the0g.`, el usuario de `<@OG>` en la semi: el único de los siete que sale por parecido.

    ⚠️ SÓLO LO QUE NO SE PRESTA A DUDA:
      · la mención tiene que estar en UN solo lado de esta ronda —dos veces es un revivido, y quién es cuál lo dice el
        orden (guía §3.7), no el número— y en UN solo lado de la siguiente;
      · el nombre se busca sólo contra las menciones sueltas de la siguiente que NO están en esta ronda (ésas ya tienen
        dueño por su número), y sólo si no pasa por su propio nombre. Uno a uno: si un nombre toca dos menciones, o
        una mención dos nombres, nada;
      · los nombres de 1 y 2 letras, sólo iguales (son los cortos de `llaves_a_entrada.personas()`), y nunca contra la
        inscripción de una pareja (`Ezze 🇦🇷 + OG 🇻🇪`).
    Mark contra Mito, las dos menciones, sigue para Dlx: ninguna de las dos está en cuartos, donde entra Thebradty sin
    haber jugado octavos.
    """
    def _m(s):
        return set(MENCION.findall(s or ''))
    out = {}
    if not sig:
        return out
    en_ronda = collections.Counter(d for bb in bats for n in bb for d in _m(n))
    for bb in bats:
        for n in bb:
            ms = _m(n)
            if not ms or any(en_ronda[d] > 1 for d in ms):
                continue
            xs = [x for x in sig if ms & _m(x)]
            if len(xs) == 1 and ms <= _m(xs[0]):
                out[n] = (xs[0] if _m(xs[0]) == ms else n, None)
    if not ids:
        return out
    sig_l = {HISTORIA.sub('', x) for x in sig}
    miembros = {m.strip() for x in sig for m in re.split(r'[+&]', HISTORIA.sub('', x)) if norm(m)}
    sueltas = {}
    en_sig = collections.Counter(d for x in sig for d in _m(x))
    for x in sig:
        ms = _m(x)
        if len(ms) != 1 or norm(MENCION.sub('', HISTORIA.sub('', x))) or ms & set(en_ronda) \
                or en_sig[next(iter(ms))] > 1:
            continue
        did = next(iter(ms))
        cs = [c for c in ids.get(did) or [] if norm(c) and not _equipo(c)]
        if cs:
            sueltas[x] = (did, cs)
    tomados = {}
    for bb in bats:
        for n in bb:
            nl = HISTORIA.sub('', n)
            k = norm(nl)
            if not k or _m(n) or _equipo(n) or \
                    _parecido(n, sig) or _parecido(nl, sig_l) or _parecido(nl, miembros):
                continue
            xs = [x for x, (_d, cs) in sueltas.items()
                  if (k in {norm(c) for c in cs} if len(k) < 3 else _parecido(nl, cs))]
            if len(xs) == 1:
                tomados.setdefault(xs[0], []).append(n)
    for x, ns in tomados.items():
        if len(ns) == 1:
            out[ns[0]] = (x, sueltas[x][0])
    return out


def es_doble(rs):
    """¿`rondas_de()` es una llave de doble eliminación? La que tiene llave de perdedores. Ver `DOBLE_G`."""
    return any(r == DOBLE_P for r, _b in rs)


def _resolver_doble(rs, camp, camp2=None):
    """`[Batalla]` de una llave de DOBLE ELIMINACIÓN, en el orden de la llave. Ver `DOBLE_G`.

    Quién ganó sale de DÓNDE aparece después, porque acá el que pierde también sigue:
      · en la de ganadores, gana el que sigue en la de ganadores; en la última, el que no baja a perdedores;
      · en la de perdedores, gana el que sigue —en perdedores o en la final—: el que pierde ahí queda afuera;
      · la gran final, la línea del CAMPEÓN; y si se jugó dos veces (el «reset»), la primera la ganó el que venía de
        perdedores: si no, no habría segunda.
    Lo que no se puede saber queda sin ganador y va a ✅ Decidir, como cualquier batalla."""
    # 🔑 LAS RONDAS DE SIEMPRE SON DE LA LLAVE DE GANADORES: FFA escribe «Llaves de Ganadores» arriba y abajo OCTAVOS,
    # CUARTOS, Semifinal y «Winner's Final» (Doble Eliminación Vol. 2, 07/10/2026). Todo lo que no es perdedores ni la
    # gran final es de ganadores (`G`)
    def grupo(r):
        return 'P' if r == DOBLE_P else 'F' if r == 'FINAL' else 'G'
    bats = [(grupo(r), r, b) for r, bs in rs for b in bs]

    def k(x):
        return norm(HISTORIA.sub('', x or ''))

    def aparece(x, desde, grupos, hasta=None):
        kx = k(x)
        return bool(kx) and any(kx in {k(y) for y in b2} for g2, _r2, b2 in bats[desde:hasta] if g2 in grupos)

    finales = [i for i, (g, _r, _b) in enumerate(bats) if g == 'F']
    out = []
    for i, (g, r, b) in enumerate(bats):
        gan = None
        # un cruce con un solo nombre —`⌞LITKUNAI⌝ 🆚 ⌞⌝`— espera a su rival: todavía no ganó nadie
        if len(b) < 2:
            out.append(Batalla((r, b, None, 'espera a su rival')))
            continue
        if g == 'G':
            sig = [x for x in b if aparece(x, i + 1, ('G',))]
            if len(sig) != 1:
                # la última de ganadores: el que no bajó a perdedores, y llegó a la final
                sig = [x for x in b if not aparece(x, i + 1, ('P',))
                       and (not finales or aparece(x, i + 1, ('F',)))]
            gan = sig[0] if len(sig) == 1 else None
            razon = '' if gan else 'doble eliminación: no se ve quién siguió en la llave de ganadores'
        elif g == 'P':
            sig = [x for x in b if aparece(x, i + 1, ('P', 'F'))]
            gan = sig[0] if len(sig) == 1 else None
            razon = '' if gan else 'doble eliminación: no se ve quién siguió en la llave de perdedores'
        else:
            if i != finales[-1]:
                # la primera de dos: la ganó el que venía de perdedores (si no, no hay «reset»)
                sig = [x for x in b if aparece(x, 0, ('P',), i)]
            else:
                sig = []
                for c in (camp, camp2):
                    if c and len(sig) != 1:
                        p = _parecido(c, b)
                        sig = [p] if p else [x for x in b if k(x) and k(x) in k(c)]
            gan = sig[0] if len(sig) == 1 else None
            razon = '' if gan else 'doble eliminación: la final todavía no dice el campeón'
        out.append(Batalla((r, b, gan, razon)))
    return out


def resolver(texto, conocidos=None, ids=None, quien=None, separar=None, sin_canon=None):
    """[(ronda, [competidores], ganador|None, por_que)] de una llave.

    `quien(nombre)` —opcional— da el conjunto de personas de un nombre (ver
    `llaves_a_entrada.personas()`): con él, quien cambia de nombre de una
    ronda a otra sigue siendo quien es. Sin él, se lee como siempre.

    `conocidos` son los nombres de los inscriptos de ese evento. Cuando
    estan, el parecido se busca contra ~16 candidatos en vez de contra
    todo el texto, y `Kaminan` vs `kminan` deja de ser una apuesta.

    🔴 ESTE PARAMETRO ESTUVO DECLARADO Y DOCUMENTADO SIN USARSE. El
    docstring prometia esto y el cuerpo lo ignoraba: la firma decia una
    cosa y el codigo hacia otra, que es la misma forma que este repo ya
    documenta tres veces. Ahora canoniza de verdad.

    ⚠️ CANONIZAR ANTES DE COMPARAR, no comparar dos veces. Si `Kaminan`
    de cuartos y `kminan` de semis se mapean los dos al mismo inscripto,
    la comparacion posterior es **exacta** y deja de depender de un
    umbral de parecido. Sin inscriptos se cae al comportamiento de antes.

    👥 `separar` —opcional— son los nombres normalizados que en ESTA llave son dos personas que sólo distingue la
    bandera (`llaves_a_entrada.homonimos_de_ronda()`, 19/11/2026). Esos no se canonizan —la inscripción cambiaba la
    bandera escrita, y con ella quién es cada uno— y pasan de ronda sólo con SU bandera. Ver `_sigue_con_su_bandera()`.
    🪪 `sin_canon` —opcional— son los que se quedan como los escribió la llave, sin lo estricto de `separar`: pasan de ronda por
    su nombre, como siempre (`llaves_a_entrada.de_la_cuenta()`, 02/01/2027).
    👥 Y CON LA « Y » DE SU LLAVE: si la llave escribe sus equipos «SOL Y
    SADIK» (`equipos.con_y()`), sus lados son equipos para `_equipo()` y
    `_miembros()`, igual que con « + ». Ver `_con_su_y()` (DDS, #602).
    """
    texto = plano(texto)
    rs = rondas_de(texto)
    # ⚠️ ANTES DE CANONIZAR: la canonización también pregunta quién es un equipo (`canonizador()`)
    with llave_con_y([n for _r, bats in rs for b in bats for n in b]):
        return _resolver(texto, rs, conocidos, ids, quien, separar, sin_canon)


def _resolver(texto, rs, conocidos, ids, quien, separar=None, sin_canon=None):
    """El cuerpo de `resolver()`, con la « y » de su llave puesta (`llave_con_y()`)."""
    # 🔑 LO QUE LA LLAVE DICE DE QUIÉN ES QUIÉN, para ✅ Decidir: la mención que
    # pasó con un nombre, y el nombre que creció de una ronda a otra. Ver
    # `Resueltas` y `llaves_a_entrada.identidad_de_grupo()`.
    cambios = []
    _c = canonizador(conocidos)
    separar = frozenset(separar or ())
    # 👥 LA BANDERA ESCRITA, ANTES DE CANONIZAR (auditoría del 19/11/2026). MANIJA Y NUEVA ERA VOL.1 (CH, 29/09) tiene
    # «Number 🇺🇾» y «Number 🇻🇪» en dos batallas de octavos, y la única inscripción de CH es «Number 🇻🇪»: el canonizador
    # le ponía esa a los dos, y los cuartos del uruguayo los cobraba Number VE. En GG SANGRERAP 1 (FDS, 14/10) «Abraham 🇻🇪»
    # y «Abraham 🇭🇳» pasaban los dos a la inscripción «Abraham», sin bandera, y salía un solo «Revivido: Abraham».
    # El que la bandera separa se queda como lo escribió la llave
    crudos = separar | frozenset(sin_canon or ())
    if _c is not None and crudos:
        _c0 = _c

        def _c(n):
            return n if norm(HISTORIA.sub('', n)) in crudos else _c0(n)
    if _c is not None:
        rs = [(ronda, [[_c(n) for n in b] for b in bats])
              for ronda, bats in rs]
    mc = busca_campeon(texto)
    camp = mc.group(1).strip() if mc else None
    # 🥈 LA LLAVE QUE SÓLO DICE EL SEGUNDO TAMBIÉN DICE EL PRIMERO (WOF, 09/12/2026: «ganador: player / subcampeon: ojos»):
    # en una final de dos es el otro lado. La regla ya estaba, pero colgaba de que hubiera una línea CAMPEÓN
    solo_sub = camp is None and SUBCAMPEON.search(texto or '') is not None
    if solo_sub:
        camp = '-'
    # ⚠️ Y A VECES EL NOMBRE ESTA EN LA LINEA DE ABAJO. Medido: una
    # llave escribe ```🏆`` CAMPEÓN DEL TORNEO ``🏆``` como **titulo** y
    # el nombre en el renglon siguiente. La captura da «DEL TORNEO 🏆»,
    # que no es nadie. Se guarda la linea de abajo como segundo
    # candidato — y sigue teniendo que coincidir con alguien de la
    # batalla, asi que no puede inventar.
    camp2 = None
    if mc:
        resto = (texto or '')[mc.end():].split('\n')
        camp2 = next((l.strip() for l in resto[1:3] if l.strip()), None)
        # 🔴 PERO NO SI EL RENGLÓN DE ABAJO ES EL DEL SEGUNDO. Urban
        # Freestyle escribe `CAMPEÓN 🏆 : …` y abajo `SEGUNDO … : POLLO
        # MARTYNEZ NC`: cuando el campeón no enganchaba, este respaldo
        # tomaba al SUBCAMPEÓN como ganador de la final — el resultado
        # dado vuelta, que es el error más caro que hay. Lo encontró el
        # 27/09/2026 una llave vieja de Urban Freestyle.
        if camp2 and re.search(r'SEGUND|SUB[\s\-]*CAMPE|\b2\s*(?:DO|ND|°|º)\b|'
                               r'\bPUESTO\b|\bLUGAR\b|M\.?\s*V\.?\s*P\b', camp2, re.I):
            camp2 = None
    # 🔑 DOBLE ELIMINACIÓN: el que pierde también sigue, así que «el que pasó» no alcanza. Ver `_resolver_doble()`
    if es_doble(rs):
        res = Resueltas(_resolver_doble(rs, camp, camp2))
        res.cambios = cambios
        return res
    out = []
    for i, (ronda, bats) in enumerate(rs):
        # 🔴 `rs[i + 1][1]`, NO `rs[i + 1]`. La primera version iteraba la
        # TUPLA, o sea que comparaba los nombres contra las letras de
        # «CLASIFICATORIAS» — y los nombres cortos matcheaban. Daba 77 %
        # de aciertos que no existian. El numero real es 73 %.
        # 🔴 EL TERCER PUESTO NO ES UN PASO DE LA LLAVE, Y SE SALTEA.
        # Es un partido aparte entre los dos que perdieron la semi:
        # nadie avanza desde ahi. Pero aparece ESCRITO entre las semis y
        # la final, y como «la ronda siguiente» se toma por posicion, los
        # de cuartos se buscaban ahi adentro — dos personas— y no
        # aparecian. Medido el 21/09/2026: **9 cuartos y 4 semis** que
        # fallaban por esto, de 22 sin resolver.
        #
        # ⚠️ Y su propio ganador sigue sin salir de la progresion, porque
        # de verdad no tiene ronda siguiente. Eso no es confusion, es la
        # forma del torneo, asi que lleva su motivo propio y no ensucia
        # `Pendientes`.
        sig, sig_lados = set(), []
        for j in range(i + 1, len(rs)):
            if rs[j][0] == 'TERCER LUGAR':
                continue
            for b in rs[j][1]:
                # 🔴 EL POKEMON NO PASÓ DE RONDA: aparece sin pelear (guía,
                # Parte 2, §10.2). Quien pierde la semi y es pokemon en la
                # final aparecía «pasando», así que su semi quedaba con dos
                # que avanzan, sin resolver — y perdía la semifinal que la
                # guía dice que conserva ENTERA (§10.3).
                sig.update(x for x in (_sin_pokemon(l) for l in b) if x)
                sig_lados += [x for x in (_sin_pokemon(l) for l in b) if x]
            break
        # 🔑 los que pasan por una mención de la ronda siguiente, sin parecidos (CH, #656, 13/11/2026): `_por_mencion()`.
        # ⚠️ Con los lados en lista y no en `sig`, que es un conjunto: la misma mención dos veces en la ronda siguiente
        # es un solo elemento ahí, y «en un solo lado» se tiene que poder contar
        por_id = _por_mencion(bats, sig_lados, ids) if sig and ronda != 'TERCER LUGAR' else {}
        for _ib, b in enumerate(bats):
            # el tercer puesto no puede salir de la progresion: su motivo
            # es propio para que no se lea como una duda del sistema
            if ronda == 'TERCER LUGAR':
                out.append((ronda, b, None,
                            'el tercer puesto no tiene ronda siguiente'))
                continue
            if sig:
                # 🔴 LA HISTORIA ENTRE PARENTESIS NO ES PARTE DEL NOMBRE, y
                # comparada adentro rompia justo la pregunta de esta linea.
                # `SAITO` pasa de octavos y en cuartos aparece como
                # `SAITO(blody)`: `saito` contra `saitoblody` da 0.67, abajo
                # del corte, asi que «no aparece nadie despues» y la
                # batalla se iba a Pendientes. Medido el 24/09/2026: 4
                # octavos de FFA caian por esto.
                sig_l = {HISTORIA.sub('', x) for x in sig}
                # 🔴 Y UN INDIVIDUAL PUEDE PASAR A UNA RONDA DE EQUIPOS. En
                # el formato híbrido (guía §3.3) los que ganan cuartos
                # arman duplas en semis: `[SNOW]` pasa y aparece como
                # `[SNOW] [VELATZ]`. Contra el texto del equipo `snow` no
                # se parece a nada, así que nadie «pasaba» y los cuartos
                # de TOKYO VOL.12 se perdían enteros. Se busca también
                # entre los integrantes de los equipos de la ronda
                # siguiente — sólo para lados individuales.
                # ⚠️ LA HISTORIA SE SACA ANTES DE PARTIR: `gekto(chianluka
                # +makma)` partido por `+` dejaba un «integrante» `makma)`
                # y Makma aparecía pasando a semis en ELRAP FECHA 6 —con
                # lo que su derrota en cuartos se borraba—.
                miembros = {m.strip() for x in sig
                            for m in re.split(r'[+&]', HISTORIA.sub('', x))
                            if norm(m)}
                ganan = [n for n in b if _parecido(n, sig)
                         or _parecido(HISTORIA.sub('', n), sig_l)
                         or (not _equipo(n)
                             and _parecido(HISTORIA.sub('', n), miembros))]
                # 👥 EL QUE LA BANDERA SEPARA PASA SÓLO CON SU BANDERA: en la MANIJA, «Number 🇻🇪» de octavos «pasaba» a
                # cuartos porque ahí estaba «Number 🇺🇾». Ver `_sigue_con_su_bandera()`
                if separar:
                    ganan = [n for n in ganan if _sigue_con_su_bandera(n, sig, miembros, separar)]
                # 🔑 LA MISMA `<@id>` EN LA RONDA SIGUIENTE, Y EL NOMBRE QUE ES LA MENCIÓN DE DESPUÉS (CH, COMPE CHOP
                # NUEVO CEO, #656, 13/11/2026): ver `_por_mencion()`. Antes del `_robado()` de abajo, que no les quita
                # nada —ninguno de los dos es un parecido—, y antes de buscar la mención por sus nombres conocidos: el
                # número dice más que cualquier nombre de la cuenta
                ganan += [n for n in b if n in por_id and n not in ganan]
                # 🔑 EL PARECIDO NO LE ROBA EL NOMBRE A OTRO DE LA RONDA (19 CUP, DDF, 10/10/2026). `KEIDER` se
                # parece a `JEIXDER` y `AGUS` a `AGUSTIN`: los dos «pasaban», cuando el que está en la ronda
                # siguiente es, con su nombre exacto, otro de ESTA ronda. Sin esto la batalla quedaba sin ganador
                if len(ganan) > 1:
                    _h = lambda x: norm(HISTORIA.sub('', x))
                    ronda_n = {_h(m) for bb in bats for m in bb}
                    sig_n = {_h(s) for s in sig} | {norm(m) for m in miembros}

                    def _robado(n):
                        if _h(n) in sig_n:
                            return False
                        s = _parecido(HISTORIA.sub('', n), sig_l) or _parecido(n, sig) or \
                            (None if _equipo(n) else _parecido(HISTORIA.sub('', n), miembros))
                        return s is not None and _h(s) != _h(n) and _h(s) in ronda_n
                    _sin = [n for n in ganan if not _robado(n)]
                    if _sin and len(_sin) < len(ganan):
                        ganan = _sin
                # 🔑 EL LADO ESCRITO COMO MENCIÓN, POR SUS NOMBRES CONOCIDOS.
                # MARRUECOS EN VENTA V.1 (FFA, 26/09/2026) escribe los octavos
                # SÓLO con `<@id>` y los cuartos con nombres: `norm()` borra la
                # mención, así que nadie «aparecía después» y las 8 batallas
                # de octavos se iban a ✅ Decidir. Los nombres de cada ID ya
                # estaban —el padrón, sus alias, la inscripción y lo que
                # Discord trae con la mención (`ids`)— y sólo los usaba la
                # línea CAMPEÓN.
                #
                # ⚠️ Y EL QUE PASA SE LLAMA COMO LO ESCRIBIERON DESPUÉS: la
                # mención se reemplaza por el nombre de la ronda siguiente que
                # la encontró. Con el nombre de Discord, la misma persona
                # entraba con dos grafías —«$$hulio↑ ElDojo» en octavos y
                # «SHULIOT» en cuartos— y el motor le pagaba a dos.
                sust = {}
                # los de `_por_mencion()`, con el lado de después; y el nombre que resultó ser una mención lo enseña
                for n in b:
                    if n in por_id and n in ganan:
                        if por_id[n][0] != n:
                            sust[n] = por_id[n][0]
                        if por_id[n][1]:
                            cambios.append(('mencion', str(por_id[n][1]), n))
                if ids:
                    crudo_de = {HISTORIA.sub('', x): x for x in sig}
                    for n in b:
                        if n in ganan or _equipo(n) or not MENCION.search(n):
                            continue
                        for did in MENCION.findall(n):
                            for cand in (ids.get(str(did)) or []):
                                s = _parecido(cand, sig_l)
                                s = crudo_de.get(s, s) if s is not None else \
                                    _parecido(cand, miembros)
                                if s is not None:
                                    sust[n] = s
                                    cambios.append(('mencion', str(did), s))
                                    break
                            if n in sust:
                                break
                    # ⚠️ sin repetir los de `_por_mencion()`, que ya están en `ganan` y también en `sust`
                    ganan += [n for n in b if n in sust and n not in ganan]
                # 🔑 LA MISMA PERSONA CON OTRO NOMBRE (02/10/2026). En la DOS
                # GENERACIONES UN DESTINO VOL 2 (FFA, 01/10) Oasis jugó octavos
                # como «Park-Ji Sung🇰🇷» y cuartos como «Oasis🇨🇱»: no se
                # parecen, así que «no aparecía nadie después», el octavo se iba
                # a ✅ Decidir —DXG y tito calderon sin sus puntos— y Oasis salía
                # «Walk-in 1» en cuartos: el campeón cobraba 5.000 y no 10.000.
                # El dato estaba DOS veces: la hoja AKAs dice que Park Ji-Sung
                # es Oasis, y la inscripción «Park-Ji Sung🇰🇷» la escribió la
                # cuenta de Oasis. Dlx, ese día: *«esto es lo más difícil de
                # este sistema, reconocer a las personas, y más cuando hacen
                # esas cosas troll»*.
                #
                # `quien(nombre)` da las personas de un nombre según lo que el
                # sistema SABE —la Lista, los AKAs, la inscripción de la propia
                # cuenta, la mención— y no según un parecido. Ver
                # `llaves_a_entrada.personas()`.
                #
                # ⚠️ SÓLO PARA EL NOMBRE DE LA RONDA SIGUIENTE QUE NADIE DE ESTA
                # RONDA EXPLICA POR SU PROPIO NOMBRE (`_explicado()`), y uno a
                # uno: si a un lado le tocan dos, o a uno le tocan dos lados, no
                # se elige. Pasa con el nombre de después, como la mención: con
                # los dos, el motor le pagaría a dos personas.
                if quien is not None:
                    libres = {}
                    for x in sig:
                        if _equipo(HISTORIA.sub('', x)) or _explicado(x, bats):
                            continue
                        for q in quien(HISTORIA.sub('', x)):
                            libres.setdefault(q, set()).add(x)
                    tomados = {}
                    for n in b:
                        # 👥 y al que la bandera separa no se le busca otro nombre: ya se sabe que son dos
                        if n in ganan or n in sust or _equipo(n) or norm(HISTORIA.sub('', n)) in separar:
                            continue
                        xs = set().union(*(libres.get(q) or set() for q in quien(HISTORIA.sub('', n))))
                        if len(xs) == 1:
                            x = next(iter(xs))
                            if frozenset((norm(n), norm(x))) not in _distintos():
                                tomados.setdefault(x, []).append(n)
                    for x, ns in tomados.items():
                        if len(ns) == 1:
                            sust[ns[0]] = x
                            ganan.append(ns[0])
                if not ganan:
                    # el mismo equipo escrito al reves. Ver `_equipo()`.
                    # ⚠️ SIN LA HISTORIA `A(B+C)`, igual que `sig_l`: pegada al
                    # último integrante lo cambiaba de nombre
                    eqs = {_equipo(HISTORIA.sub('', s)) for s in sig} - {frozenset()}
                    ganan = [n for n in b if _equipo(HISTORIA.sub('', n)) in eqs]
                    # 🔑 Y EL EQUIPO QUE LLEGA CON UNO MAS. En los formatos
                    # hibridos el perdedor de una semi puede ser ABSORBIDO
                    # por el ganador (guia §3.2, «Klk 4»): `[SNOW] [VELATZ]
                    # 🆚 [PRR] [SIX]` y en la final `[PRR] [SIX] [SNOW]`. Por
                    # igualdad no pasa nadie; PRR + SIX esta ENTERO adentro
                    # del trio, SNOW + VELATZ no. Solo si es uno solo.
                    if not ganan:
                        sub = [n for n in b if _equipo(n)
                               and any(_equipo(n) < e for e in eqs)]
                        if len(sub) == 1:
                            ganan = sub
                    # 🔑 Y LOS QUE PASAN DE DOS EQUIPOS DISTINTOS Y SE JUNTAN.
                    # AGREEMENT: DOOMSDAY V.1 (FFA, 26/09/2026): la semi es
                    # `[**FULLY**&DXG] ⚖️ [**SNOW**&VELATZ]` y la final
                    # `[FULLY&SNOW]`. Pasa uno de cada equipo —el negrito
                    # dice quién— y juntos arman el equipo de la final.
                    # Ningún lado aparecía entero después, así que «no pasaba
                    # nadie»: la llave quedaba sin semi, sin final y sin
                    # campeón. El podio lo confirma: 3er puesto, DXG y VELATZ.
                    #
                    # ⚠️ EXACTO, COMO EL DE ARRIBA: un equipo de la ronda
                    # siguiente hecho SÓLO con integrantes de esta batalla, y
                    # de al menos dos de sus lados. Se escribe como los que
                    # pasan contra los que no — la forma que el podio le da.
                    if not ganan and len(b) >= 2 and all(_equipo(n) for n in b):
                        todos = frozenset().union(*(_equipo(n) for n in b))
                        fus = [s for s in sig if _equipo(s) and _equipo(s) <= todos
                               and sum(1 for n in b if _equipo(n) & _equipo(s)) >= 2]
                        if len(fus) == 1:
                            pasan = _equipo(fus[0])
                            resto = [x for n in b for x in _miembros(n)
                                     if norm(x) not in pasan]
                            if resto:
                                out.append((ronda, [fus[0], ' + '.join(resto)], fus[0],
                                            'ronda siguiente: pasan de dos equipos '
                                            'y se juntan'))
                                continue
                # la mención que pasó, con el nombre de la ronda siguiente
                if sust:
                    b = [sust.get(x, x) for x in b]
                    ganan = [sust.get(x, x) for x in ganan]
                # 🔑 EL REVIVIDO NO PASÓ ESA BATALLA: la perdió y volvió más
                # abajo. En una de dos lados «pasan los dos» sólo si uno de
                # ellos aparece OTRA VEZ más abajo en la MISMA ronda —la guía
                # (§3.7): «el mismo nombre dos veces en la misma ronda, el
                # segundo es el revivido», de arriba hacia abajo—, así que
                # ganó el otro. COMPE DEL VACILE #1 (Urban Freestyle,
                # 28/09/2026): Majiztral contra Motera en octavos y Majiztral
                # contra TG más abajo; la primera quedaba sin ganador.
                # ⚠️ CON OTRA BANDERA ES OTRA PERSONA: FAT BATTLES FECHA 6 (la ACADEMIA, 09/10/2026) tiene «🇨🇴 ZETRYKO» y
                # «ZETRYKO 🇨🇱» en octavos, y el campeón salía revivido —la mitad—.
                # ⚠️ Y NUNCA CON EL NOMBRE VACÍO DE UNA MENCIÓN: `norm()` borra `<@1>` y `<@3>` enteras, y «'' == ''» hacía
                # revivido a la mención que pasó por su número (`_por_mencion()`) si más abajo había OTRA mención: el otro
                # lado ganaba una batalla en la que pasaron los dos. Apareció al llevar esta regla a la página en vivo
                # (auditoría de los lectores, punto 32); medido, no cambia ninguna de las 242 llaves del caché
                if len(b) == 2 and len(ganan) == 2:
                    abajo = [m for bb in bats[_ib + 1:] for m in bb]
                    rev = [n for n in ganan if norm(HISTORIA.sub('', n)) and any(
                        norm(HISTORIA.sub('', m)) == norm(HISTORIA.sub('', n))
                        and not (_banderas(m) and _banderas(n) and _banderas(m) != _banderas(n)) for m in abajo)]
                    if len(rev) == 1:
                        ganan = [n for n in ganan if n != rev[0]]
                # 🔑 EL NOMBRE QUE CRECE DE UNA RONDA A LA OTRA: `MATI🇦🇷` en
                # octavos es `MATICERNA🇦🇷` en cuartos, `[PARIA 🇦🇷 + JAWA 🇺🇾]`
                # es `[PARIA SIN REMEDIO 🇦🇷 + JAWA 🇺🇾]`. Ver `_crecio()`. Pasa
                # con el nombre de después, igual que la mención de arriba.
                crecio = None
                if not ganan:
                    crecio = _crecio(b, sig, bats, rs)
                    if crecio:
                        b = [crecio[1] if x == crecio[0] else x for x in b]
                        ganan = [crecio[1]]
                        cambios.append(('crece',) + crecio[2])
                # 🔑 Y EL QUE PASÓ POR PARECIDO, ANOTADO (la auditoría de los lectores, 19/11/2026). SIX SEVEN STYLE
                # (DDS, 27/10) escribe «BTRX» en semis y «botrax» en la final: el parecido decide que pasó BTRX, pero la
                # final la gana «botrax», que no es nadie, y BTRX queda sin fila —7.500 y la 🥇 para un fantasma—. Lo
                # mismo «bastty» por BastyRetro (#616) y «NOON» por Noone (#400). El lector ya lo sabía para decidir
                # quién pasó y no lo decía: va a `cambios` como el que crece, y ✅ Decidir mira si se pueden unir
                # (`decidir._parecio_de()`).
                # ⚠️ SÓLO LO QUE DE VERDAD ES OTRA GRAFÍA: lados de uno —un equipo no es un nombre—, sin la historia
                # entre paréntesis («SAITO(blody)» es SAITO), y si normalizados no son iguales («Btrx» y «BTRX» no
                # enseñan nada). Y sólo de la batalla que se resolvió: con dos que «pasan» en un uno contra uno, el
                # parecido no eligió a nadie.
                # ⚠️ Y SIN EL RÓTULO NI LA «Y» DE UN EQUIPO (revisión del punto 8, 20/11/2026). Sobre el caché, 5 de los 41
                # que anotaba el ciclo no eran una persona escrita distinto: el rótulo pegado al nombre —«》 A.  nc» → «nc»
                # (no se k poner style, DDS, 28/10), «3\. CHOP 🇭🇳» → «CHOP 🇭🇳» (ELITE FESTIVAL VOL. 1, ACAD, 13/11),
                # «5️⃣ Geoka🇦🇷» → «7️⃣ Geoka🇦🇷 👑» (SUPREMACIA 1, CEU, 16/11)— y el equipo con «Y», que `_equipo()` no
                # parte a propósito: «CRIZJ(REMPLAZO) Y NEXUS» → «CRIZJ Y NEXUS» (#602, DDS, 10/10). No hacían daño —el
                # de antes no es nadie de la Lista— pero ensuciaban `identidad_llaves.json`. Sólo acá: las filas no cambian
                if ganan and (len(ganan) == 1 or len(ganan) < len(b)):
                    for n in ganan:
                        if _equipo(n):
                            continue
                        nl = HISTORIA.sub('', n)
                        s = _parecido(n, sig) or _parecido(nl, sig_l) or _parecido(nl, miembros)
                        sl = HISTORIA.sub('', s or '')
                        if any(_Y_EQUIPO.search(x) for x in (n, s or '')):
                            continue
                        # ⚠️ IGUALES CON O SIN EL RÓTULO, NO ENSEÑAN NADA: «》 A.  nc» y «nc», pero también «B.DEMON» y «B. DEMON»
                        nr, sr = _ROTULO_LADO.sub('', nl), _ROTULO_LADO.sub('', sl)
                        if s and not _equipo(sl) and norm(sr) and norm(nl) != norm(sl) and norm(nr) != norm(sr):
                            cambios.append(('parecido', nr.strip(), sr.strip()))
                if len(ganan) == 1:
                    out.append((ronda, b, ganan[0],
                                'ronda siguiente, con el nombre más largo o más corto'
                                if crecio else 'ronda siguiente'))
                elif not ganan:
                    out.append((ronda, b, None, 'no aparece nadie después'))
                else:
                    # 🔑 SE DICE QUIENES PASARON. En una batalla de 4
                    # donde pasan 2, los otros 2 quedaron eliminados en
                    # esta ronda —y eso es un puesto—, pero hasta el
                    # 24/09/2026 solo se devolvia el conteo: el que
                    # llamaba no podia saber quien habia caido y tiraba la
                    # batalla entera. Ver `Batalla`.
                    out.append(Batalla((ronda, b, None,
                                        'pasan %d, no hay un ganador'
                                        % len(ganan)), pasan=ganan))
            elif camp and _grupo_campeon(camp, b):
                # 🔑 EL CAMPEON ES UN GRUPO DE LOS LADOS: es una final POR
                # EQUIPOS escrita sin `+`. `[PRR] [SIX] [SNOW] 🆚 [COLESITO]
                # [BLOODY] [MAKMA]` con `CAMPEÓN: PRR + SIX + SNOW` son dos
                # equipos de tres, no una batalla de seis —y como batalla de
                # seis «la linea CAMPEÓN no coincide con nadie», porque no
                # coincide con UNO. Se devuelve como dos lados-equipo, que es
                # la forma que `motor.equipo()` ya sabe repartir y que
                # `resultados._filas_uno()` ya deja afuera de los duelos.
                gan = _grupo_campeon(camp, b)
                per = [n for n in b if n not in gan]
                ta, tb = ' + '.join(gan), ' + '.join(per)
                out.append((ronda, [ta, tb], ta,
                            'línea CAMPEÓN: final por equipos'))
            elif camp:
                # 🔴 EL CAMPEON TIENE QUE SER UNO DE LOS QUE PELEARON.
                # Aca decia `_parecido(camp, b) or (camp if len(b) else
                # None)`, o sea que cuando el texto capturado no
                # enganchaba con nadie **se devolvia el texto crudo como
                # ganador**. Medido el 21/09/2026 sobre las 25 llaves
                # vivas: **8 de 202 batallas** salian con un ganador que
                # no es ninguno de los dos lados —
                #
                #     'DEL TORNEO ``🏆``'
                #     '__** <@1345962362615894027> <@147134442806…>'
                #     'GEOKA 🇦🇷 + CYK 🇦🇷 + AGUS 🇦🇷'
                #
                # — y eso no es un hueco, es **peor que un hueco**:
                # entra a `Resultados` como puntos de alguien que no
                # existe, y de ahi al ranking, al rango y a las cuatro
                # cartas. `CLAUDE.md` lo dice con todas las letras:
                # *«puntos equivocados no se ven y se propagan»*.
                #
                # ⚠️ Los dos casos mas comunes no se pueden resolver con
                # el texto solo: el campeon escrito como **mencion**
                # (`<@123>`) cuando los competidores van por nombre, y
                # el campeon que es un **equipo** de tres. Los dos van a
                # `Pendientes` con su motivo, que es la respuesta
                # honesta.
                g, pq = _parecido(camp, b), 'línea CAMPEÓN'
                # 🔴 Y CANONIZADO IGUAL QUE LOS LADOS. Antes se canonizaba
                # la batalla y se comparaba contra la linea CAMPEON cruda:
                # si un lado cambiaba de nombre, el campeon ya no era
                # nadie. Las dos puntas de la comparacion por el mismo
                # camino, o la comparacion mide la diferencia de caminos.
                if g is None and _c is not None:
                    g = _parecido(_c(camp), b)
                # 🔑 LA HISTORIA ENTRE PARÉNTESIS TAMPOCO ES DEL NOMBRE ACÁ (CH, VERSO ELITE VOL.1, 15/11/2026): la
                # final es `MATS (RESPIRACIÓN) VS GEOKA (EZE)` y el podio dice `PRIMER LUGAR : MATS`. La progresión ya
                # la saca (`sig_l`, más arriba); la línea CAMPEÓN comparaba contra el lado entero y no era nadie
                if g is None:
                    _sinh = {HISTORIA.sub('', n).strip(): n for n in b if HISTORIA.search(n)}
                    _s = _parecido(camp, list(_sinh)) if _sinh else None
                    if _s is not None:
                        g = _sinh[_s]
                # el mismo equipo escrito al revés, igual que arriba:
                # `1ER PUESTO: TAM+RIZAS+CUTULÚ` contra el lado
                # `CUTULÚ+RIZAS+TAM` de la final. Ver `_equipo()`.
                if g is None and _equipo(camp):
                    g = next((n for n in b if _equipo(n) == _equipo(camp)),
                             None)
                # 🔑 Y EL EQUIPO ESCRITO CON ESPACIOS: Urban Freestyle pone
                # `CAMPEÓN 🏆 : YINN HASSAN SEBITAS` contra el lado `YINN +
                # SEBITAS + HASSAN`. Se parte con los integrantes de los
                # lados, la misma regla exacta que `_equipos_con_espacios()`.
                if g is None:
                    _ms = {norm(m) for n in b for m in re.split(r'[+&,]', n)
                           if norm(m)}
                    _eq = _partir_equipo(' '.join(w for w in MENCION.sub('', camp).split()
                                                  if norm(w)), _ms)
                    if '+' in _eq:
                        g = next((n for n in b if _equipo(n) == _equipo(_eq)), None)
                # 🔑 EL EQUIPO NOMBRADO POR UNO DE LOS SUYOS (DIMENSIÓN DEL FREESTYLE, CIUDAD GÓTICA, 27/09/2026):
                # `CAMPEÓN : TEAM ANDRES🇨🇱🇨🇱🇲🇽` contra el lado `LEONAR-T + CRONOX + ANDRES`. «TEAM X» es el equipo
                # de X: gana el lado que lo tiene, y sólo si lo tiene uno solo. Sin esto la final quedaba sin campeón y
                # el evento entero en Pendientes (Cronox, 08/10/2026: «yo tengo un 1er lugar en Dimensión»)
                if g is None:
                    g = equipo_de_uno(camp, b)
                    if g is not None:
                        pq = 'línea CAMPEÓN, el equipo de uno de los suyos («TEAM …»)'
                if g is None and camp2:
                    g = _parecido(camp2, b) or next(
                        (n for n in b
                         if _equipo(n) and _equipo(n) == _equipo(camp2)),
                        None)
                    if g is not None:
                        pq = 'línea CAMPEÓN, el nombre en el renglón de abajo'
                # ⚠️ LA MENCION SI SE PUEDE RESOLVER, CON EL PADRON. El
                # `<@123>` no se parece a ningun nombre porque `norm()`
                # lo borra entero — pero el padron tiene 499 Discord ID
                # cargados, asi que el ID **es** un nombre. Medido: los
                # tres casos de hoy son finales, o sea el campeon de
                # tres eventos, que es el resultado que mas puntos vale.
                #
                # ⚠️ SE SIGUE EXIGIENDO QUE SALGA DE LA BATALLA. Un ID
                # puede estar repetido en el padron —hay uno, que figura
                # como Oasis y como Fullylo4ded— y ahi el que decide es
                # cual de los dos peleo. Quedarse con el primero de una
                # lista es adivinar con mas pasos.
                if g is None and ids:
                    for did in MENCION.findall(camp):
                        for cand in (ids.get(str(did)) or []):
                            g = _parecido(cand, b)
                            if g is not None:
                                pq = 'línea CAMPEÓN, por mención'
                                break
                        if g is not None:
                            break
                # 🔑 Y EL EQUIPO CAMPEÓN ESCRITO CON UNA MENCIÓN POR INTEGRANTE.
                # AGREEMENT: DOOMSDAY V.1 dice `CAMPEÓN: <@FULLY>🇨🇱&<@SNOW>🇨🇴`
                # contra el lado `FULLY + SNOW`: cada mención es UNA persona,
                # y contra el lado entero no se parece a nada. Se busca entre
                # los integrantes de cada lado.
                # ⚠️ Y TIENE QUE DAR UN SOLO LADO: si una mención cae en uno y
                # otra en el otro, la línea no se entiende y no se elige.
                if g is None and ids:
                    lados = []
                    for did in MENCION.findall(camp):
                        for cand in (ids.get(str(did)) or []):
                            lados += [n for n in b if n not in lados and _miembros(n)
                                      and _parecido(cand, _miembros(n))]
                    if len(lados) == 1:
                        g, pq = lados[0], 'línea CAMPEÓN, por mención de un integrante'
                # 🔑 LA MISMA MENCIÓN QUE UN LADO, AUNQUE EL PADRÓN NO LA TENGA (CH, COMPE CHOP NUEVO CEO, 13/11/2026):
                # la final es `[<@A>] 🆚 [<@B>]` y abajo `CAMPEÓN👑 🥇🏆 : < <@A> >`. El ID es el mismo número en los dos
                # lugares: no hay que saber de quién es para saber que es ese lado. Sólo si cae en UNO
                if g is None and MENCION.search(camp):
                    _ic = set(MENCION.findall(camp))
                    _ld = [n for n in b if _ic & set(MENCION.findall(n))]
                    if len(_ld) == 1:
                        g, pq = _ld[0], 'línea CAMPEÓN, la misma mención que un lado'
                # 🔑 Y SI EL CAMPEON NO SE RESUELVE, EL SUBCAMPEON PUEDE
                # DECIRLO. En una final de dos, saber quien perdio ES saber
                # quien gano. Medido el 24/09/2026: DESGRACIAS EN TOKYO VOL
                # 11 escribe `CAMPEÓN: JOVEN ALA` con el lado `PRR` —dos
                # alias de Hassan que no se parecen entre si— y `SUB-CAMPEÓN:
                # SEBITA`, que si es un lado. La final se iba a Pendientes.
                #
                # ⚠️ SOLO CON DOS LADOS Y SOLO SI ENGANCHA CON UNO. Con tres
                # saber quien perdio no dice quien gano, y si el
                # subcampeon se parece a los dos no se elige.
                if g is None and len(b) == 2:
                    ms = SUBCAMPEON.search(texto or '')
                    sub = ms.group(1).strip() if ms else None
                    # ⚠️ SI LA LINEA NOMBRA A LOS DOS, O A UN EQUIPO, NO SE
                    # DEDUCE NADA. La primera version de esto hizo campeon
                    # a Nc en CARABOBO: la linea era `SUB-CAMPEÓN: [Nc]
                    # [Mcnadie]` —los dos, como equipo—, `ncmcnadie` se
                    # parecia a `mcnadie` y no a `nc`, y «engancha con uno
                    # solo» daba verdadero. Se pregunta tambien si el nombre
                    # de cada lado ESTA ADENTRO de la linea: si estan los dos,
                    # es ambigua.
                    en_linea = norm(sub) if sub else ''
                    if sub and (_equipo(sub) or sub.count('[') > 1):
                        sub = None
                    if sub:
                        cand = set()
                        for n in b:
                            nn = norm(HISTORIA.sub('', n))
                            if (_parecido(sub, [n]) or (nn and nn in en_linea)
                                    or (_c is not None
                                        and _parecido(_c(sub), [n]))):
                                cand.add(n)
                        if not cand and ids:
                            for did in MENCION.findall(sub):
                                for nom in (ids.get(str(did)) or []):
                                    cand.update(n for n in b if _parecido(nom, [n]))
                        # el subcampeón por equipos, igual que el campeón:
                        # una mención por integrante
                        if not cand and ids:
                            for did in MENCION.findall(sub):
                                for nom in (ids.get(str(did)) or []):
                                    cand.update(n for n in b if _miembros(n)
                                                and _parecido(nom, _miembros(n)))
                        # 🔴 SÓLO EN UNA FINAL DE UNA BATALLA (CH, VERSO ELITE VOL.1, 15/11/2026). Si la última ronda que se
                        # leyó tiene dos —la final no entró y quedaron las semis—, el subcampeón de una semi es el que
                        # LLEGÓ a la final: «el otro lado» le dio la semi a RESPIRACIÓN, que la perdió con GEOKA
                        if len(cand) == 1 and len(bats) == 1:
                            g = next(n for n in b if n not in cand)
                            pq = 'línea SUB-CAMPEÓN: el campeón es el otro lado'
                if g is not None:
                    out.append((ronda, b, g, pq))
                elif solo_sub:
                    out.append((ronda, b, None, 'última ronda y no dice campeón'))
                elif MENCION.search(camp):
                    out.append((ronda, b, None,
                                'el campeón es una mención que no se '
                                'resuelve contra el padrón'))
                else:
                    out.append((ronda, b, None,
                                'la línea CAMPEÓN no coincide con nadie '
                                'de la batalla'))
            else:
                out.append((ronda, b, None, 'última ronda y no dice campeón'))
    out = _gano_la_otra(out, rs)
    # 🥉 la batalla por el 3.º que no es entre los que perdieron las semis, otra semi: ver `_tercero_entre_semis()`
    out = _tercero_entre_semis(out)
    # 🔑 LA NEGRITA, CUANDO NADA MÁS LO DICE. Ver `_por_negrita()`. Va antes del
    # filtro de abajo: un grupo que la negrita resuelve no es «pasan 0».
    if '**' in texto:
        try:
            _texto_negr[0] = texto
            out = _por_negrita(out, rs, _negritas(texto))
        except Exception:                                # noqa: BLE001
            pass
    out = _por_palabras(out)
    # 🔑 EN UN FILTRO PUEDE NO PASAR NADIE DE UN GRUPO, y eso es un
    # resultado. SNAKE INSIGNIA 3/8 (Snake Rap, 26/09/2026) arma ocho grupos
    # de tres o cuatro y pasan los ocho mejores DEL TOTAL: de tres grupos
    # pasaron dos, de dos grupos uno y de tres ninguno. Esos once cayeron
    # en filtros —la guía los paga como R32 (§3.6)— y quedaban sin fila,
    # o sea sin la participación, mandados a `Pendientes` como una duda.
    #
    # ⚠️ SÓLO SI DE OTRO GRUPO DE ESA RONDA SÍ PASÓ ALGUIEN. Si no engancha
    # nadie de ningún grupo, lo que falla son los nombres y no el formato:
    # eso sigue siendo una duda.
    for r in {x[0] for x in out} & {'FILTROS'}:
        de_r = [k for k, x in enumerate(out) if x[0] == r]
        if any(out[k][2] is not None or getattr(out[k], 'pasan', None)
               for k in de_r):
            for k in de_r:
                if out[k][2] is None and out[k][3] == 'no aparece nadie después':
                    out[k] = Batalla((r, out[k][1], None,
                                      'pasan 0: del filtro pasan los mejores '
                                      'de todos los grupos'), pasan=())
    res = Resueltas(_tercero_del_podio(texto, out, ids))
    res.cambios = cambios
    return res


def _gano_la_otra(out, rs):
    """🔂 El que está en dos batallas de la misma ronda pasó por UNA: si en la otra era el único que podía pasar, en ésta ganó
    su rival.

    🔴 BATALLA 1 (WOF, #814, 11/12/2026): Cast está en el triple de efimero y porfirio y también en el de Ruvick y molusco, y
    a semis pasan Cast y Ruvick. En el primero sólo sigue Cast; en el segundo «pasaban 2», y Ruvick quedaba sin su cruce.
    Es la cuenta que hace una persona al mirar la llave (`quien_paso()` del segundo lector, 22/12/2026), y no usa parecidos:
    trabaja con lo que `resolver()` ya decidió.

    ⚠️ SÓLO SI PASA UNO POR BATALLA: la ronda siguiente es de a uno y no tiene más lugares que batallas ésta. En un filtro
    donde pasan dos, o cuando se arman equipos, el que está dos veces no dice nada. Y si después de sacarlo no queda
    exactamente uno, la batalla sigue sin ganador."""
    k = lambda x: norm(HISTORIA.sub('', x))                                          # noqa: E731
    orden = [r for r, _b in rs if r != 'TERCER LUGAR']
    if len(set(orden)) != len(orden):
        return out
    bats = dict(rs)
    for r, sig in zip(orden, orden[1:]):
        lados = [x for b in bats[sig] for x in b]
        if len(lados) > len(bats[r]) or any(_equipo(x) for x in lados) or any(_equipo(x) for b in bats[r] for x in b):
            continue
        idx = [i for i, x in enumerate(out) if x[0] == r]
        for i in idx:
            pasan = getattr(out[i], 'pasan', None) or ()
            if len(pasan) < 2:
                continue
            otra = [out[j][2] for j in idx if j != i and out[j][2]]
            # ⚠️ con otra bandera es otra persona («ZETRYKO 🇨🇴» y «ZETRYKO 🇨🇱», ACAD, 09/10/2026), como en el revivido
            queda = [n for n in pasan if not k(n) or not any(
                k(m) == k(n) and not (_banderas(m) and _banderas(n) and _banderas(m) != _banderas(n)) for m in otra)]
            if len(queda) == 1:
                out[i] = (r, out[i][1], queda[0], 'ronda siguiente: el otro pasó por su otra batalla')
    return out


class Resueltas(list):
    """Lo que devuelve `resolver()`: la lista de batallas de siempre, que
    además dice lo que la llave enseñó de quién es quién (`.cambios`):

        ('mencion', discord_id, nombre)   el `<@id>` que pasó con ese nombre
        ('crece', antes, después)         el mismo, escrito distinto
        ('parecido', antes, después)      pasó de ronda porque se le parece
                                          (BTRX -> botrax, SIX SEVEN STYLE)

    ⚠️ ES UNA LISTA A PROPÓSITO, como `Batalla` es una tupla: todos los que
    llaman la recorren igual, y el que no pregunta por `.cambios` no se
    entera de que existe.
    """
    cambios = ()


def _crece(a, b):
    """¿`a` y `b` (normalizados) son el mismo nombre, uno el principio del
    otro? `mati` y `maticerna`, `paria` y `pariasinremedio`. Desde 4 letras:
    `nc` es el principio de demasiada gente.

    🔑 O EL FINAL: «## 2 ALVA 🇲🇽» en octavos es «EMILIO ALVA 🇲🇽» en cuartos (FAT BATTLES PALOOZA T.3 FECHA 6, la
    ACADEMIA, 09/10/2026): el nombre crece hacia adelante. Con las mismas trabas de `_crecio()` —la misma bandera,
    uno solo de la ronda y lo agregado no es gente de la llave—."""
    if not a or not b or a == b:
        return False
    corto, largo = sorted((a, b), key=len)
    return len(corto) >= 4 and (largo.startswith(corto) or largo.endswith(corto))


def _banderas(s):
    return sorted(re.findall(_BANDERA + _BANDERA, s or ''))


def _sigue_con_su_bandera(n, sig, miembros, separar):
    """¿`n` aparece en la ronda siguiente (`sig`, o adentro de un equipo, `miembros`) con SU bandera? Siempre sí si
    su nombre no está en `separar`.

    👥 Es la progresión de `resolver()` para los nombres que en esa llave son dos personas (ver `separar` ahí): el
    parecido compara sin bandera, así que «Abraham 🇻🇪» de octavos (GG SANGRERAP 1, FDS, 14/10/2026) pasaba a cuartos
    con «Abraham 🇭🇳», que era el otro. Sólo el mismo nombre y la misma bandera: un parecido no alcanza para esos dos.
    """
    k = norm(HISTORIA.sub('', n))
    if k not in separar:
        return True
    bs = _banderas(HISTORIA.sub('', n))
    return any(norm(HISTORIA.sub('', x)) == k and _banderas(HISTORIA.sub('', x)) == bs
               for x in list(sig) + list(miembros))


def _crecio(b, sig, bats, rs=()):
    """`(lado de b, ese lado en la ronda siguiente, (integrante, cómo se llama
    después))` si de esta batalla pasó uno con el nombre cambiado; si no, None.

    🔴 «NO APARECE NADIE DESPUÉS» Y SÍ APARECÍA, CON EL NOMBRE COMPLETO. FFA
    WORLD CUP (27/09/2026) escribe `MATI🇦🇷` en octavos y `MATICERNA🇦🇷` en
    cuartos; la VOL 18 2VS2 (30/09) `[PARIA 🇦🇷 + JAWA 🇺🇾]` en octavos y
    `[PARIA SIN REMEDIO 🇦🇷 + JAWA 🇺🇾]` en cuartos. `mati` contra `maticerna`
    da 0,62 de parecido, abajo del corte, así que esas batallas iban a ✅
    Decidir y **los que perdieron —MTZ, ELPIBEOSIRIS y LOLOELGAUCHO— se
    quedaban sin sus puntos de octavos**.

    ⚠️ ES EXACTO Y NO UN PARECIDO. El nombre de la ronda siguiente tiene que:
      · no estar en esta ronda (es alguien que «aparece»);
      · empezar con el de UNO SOLO de los de esta ronda, o al revés, desde 4
        letras —`_crece()`—, y con la misma bandera;
      · y si es un equipo, el resto del equipo tiene que ser el mismo.
    Si dos de esta ronda podrían ser él, no se elige. Y sólo se pregunta
    cuando nadie de la batalla aparece después: no cambia ninguna batalla
    que ya se resolvía.

    🔴 Y LO QUE SE AGREGA NO PUEDE SER OTRA PERSONA DE LA LLAVE. «DENME
    MODERADOR LPM» (URBF) escribe en semis el equipo `Prosu velatz player
    erian 7`, con espacios: empieza con «Prosu», pero velatz, player y erian
    pelearon cuartos. Es un equipo, no Prosu con el nombre largo.
    """
    def _ms(x):
        return [m.strip() for m in re.split(r'[+&]', HISTORIA.sub('', x or '')) if norm(m)]

    def _con_otros(corto, largo):
        """¿Las palabras que `largo` le agrega a `corto` son gente de la llave?"""
        pal = [norm(w) for w in re.split(r'\s+', largo.strip())]
        return len(pal) > 1 and any(w and w != norm(corto) and w in todos for w in pal)

    aca = {norm(m) for bb in bats for x in bb for m in _ms(x)}
    todos = {norm(m) for _r, bbs in rs for bb in bbs for x in bb for m in _ms(x)} | aca
    distintos = _distintos()
    hallados = []
    for s in sig:
        for m2 in _ms(s):
            k2 = norm(m2)
            if k2 in aca:
                continue
            quienes = [(x, m) for bb in bats for x in bb for m in _ms(x)
                       if _crece(norm(m), k2) and _banderas(m) == _banderas(m2)
                       and frozenset((norm(m), k2)) not in distintos]
            if len(quienes) != 1 or quienes[0][0] not in b:
                continue
            x, m = quienes[0]
            corto, largo = sorted((m, m2), key=lambda y: len(norm(y)))
            if _con_otros(corto, largo):
                continue
            antes = [norm(y) for y in _ms(x)]
            despues = [norm(y) for y in _ms(s)]
            antes.remove(norm(m))
            despues.remove(k2)
            if sorted(antes) == sorted(despues):
                hallados.append((x, s, (m, m2)))
    if len(hallados) != 1:
        return None
    return hallados[0]


#: palabras que no dicen quién es nadie
_PALABRA_SUELTA = {'los', 'las', 'del', 'con', 'que', 'the', 'and', 'team', 'equipo', 'crew', 'otro', 'otra'}


def _palabras_de(lado):
    """Las palabras de un lado, normalizadas, de 3 letras o más y sin las que no dicen nada: «Bloody prosu saz la conciencia» →
    {bloody, prosu, saz, conciencia}."""
    return {w for w in (norm(x) for x in re.split(r'[^\w]+', HISTORIA.sub('', lado or '')))
            if len(w) >= 3 and w not in _PALABRA_SUELTA}


def _por_palabras(out):
    """👥 EL EQUIPO ESCRITO DISTINTO EN CADA RONDA (FVS MATHIAS CUP SOCOPO, #771, 08/12/2026): «Prosu y colesito y bloody» en
    cuartos es «Bloody prosu saz la conciencia» en semis y «bloody prosu y saz» en la final. Las dos batallas quedaban «no
    aparece nadie después» y el bot le preguntaba al organizador lo que la llave ya dice.

    Pasa el lado que comparte DOS integrantes o más —y la mitad de los del más corto— con UN lado de la ronda siguiente, si
    ninguno del otro lado vuelve a aparecer. ⚠️ Sólo en lo que nadie resolvió; nunca si ese lado de la ronda siguiente ya es de
    otro de esta ronda (por su nombre o porque comparte lo mismo); y con dos palabras de cada lado no alcanza: «Juan y Pedro» y
    «Pedro y Juan», en una llave de uno contra uno, siguen siendo dos nombres. El gemelo de `porPalabras()` de `llave_vivo.js`."""
    arbol = [r for r in dict.fromkeys(x[0] for x in out) if r != 'TERCER LUGAR']
    por = {r: [x for x in out if x[0] == r] for r in arbol}
    for k, x in enumerate(out):
        if x[0] not in arbol or x[2] is not None or x[3] != 'no aparece nadie después' or len(x[1]) < 2:
            continue
        i = arbol.index(x[0])
        if i + 1 >= len(arbol):
            continue
        aca = [(n, _palabras_de(n)) for y in por[x[0]] for n in y[1]]
        sigue = [s for y in por[arbol[i + 1]] for s in y[1]]
        despues = set().union(*(_palabras_de(s) for r in arbol[i + 1:] for y in por[r] for s in y[1]))

        def calza(a, b):
            c = len(a & b)
            return c >= 2 and 2 * c >= min(len(a), len(b)) and max(len(a), len(b)) >= 3
        hay = []
        for n in x[1]:
            pn = _palabras_de(n)
            for s in sigue:
                ps = _palabras_de(s)
                if calza(pn, ps) and not any(norm(o) == norm(s) for o, _p in aca) \
                        and sum(1 for _o, p in aca if calza(p, ps)) == 1:
                    hay.append(n)
        if len(hay) == 1 and not any(_palabras_de(o) & despues for o in x[1] if o != hay[0]):
            out[k] = (x[0], x[1], hay[0], 'ronda siguiente, el mismo equipo escrito distinto')
    return out


#: la marca de revivido en el texto de la llave: «(R)», «(r)», «[rebibido]», «1R» (como `llaves_a_entrada.REVIVIDO_MARCA`)
_REVIVIDO_TXT = re.compile(r'([^\s⌞\[\]()]{2,}[^⌞\[\]()]*?)\s*(?:\(\s*R\s*\)|\b[123]\s*R\b|[\[(]\s*re[bv]i[bv]id[oa]\s*[\])])',
                           re.I)
#: el texto de la llave que está resolviendo `resolver()`, para `_por_negrita()`
_texto_negr = ['']


_MARCA_REVIVIDO = re.compile(r'\(\s*R\s*\)|\b[123]\s*R\b|[\[(]\s*re[bv]i[bv]id[oa]\s*[\])]', re.I)


def _por_negrita(out, rs, negr):
    """Las batallas que nadie más resolvió, con el lado que la llave puso en
    negrita —si en ESTA llave la negrita ya dijo la verdad—.

    🔴 HAY LLAVES QUE MARCAN AL GANADOR Y NO LO REPITEN DESPUÉS. MARRUECOS EN
    VENTA V.1 (FFA, 26/09/2026) escribe `[<@…>🇪🇨] 🈯 **[<@…>🇺🇾]**` en octavos
    y el de la negrita no sigue en cuartos: Dlx tuvo que contestar en ✅
    Decidir quién ganó, y contestó el de la negrita. FFA WORLD CUP pone
    `[**MATI🇦🇷**] 🆚 [MTZ🇲🇽]`. Medido el 01/10/2026 sobre las 30 llaves de la
    T1: donde la llave ya decía quién pasó, la negrita de un lado entero
    coincidió **39 de 39 veces**.

    ⚠️ SE GANA LA CONFIANZA EN LA MISMA LLAVE: hacen falta tres batallas donde
    la negrita coincidió con quien pasó, y ninguna donde no. En GENESIS
    BATTLES (Snake Rap) la negrita marca a UN integrante —el que se suma al
    equipo del ganador— y no a un lado entero: `_es_negrita()` no la cuenta.
    """
    plano_ = [(i, k) for i, (_r, bats) in enumerate(rs) for k in range(len(bats))]
    if (len(negr) != len(rs) or len(out) < len(plano_)
            or any(len(negr[i][1]) != len(bats) for i, (_r, bats) in enumerate(rs))):
        return out

    def _cual(idx):
        i, k = plano_[idx]
        fl = negr[i][1][k]
        lados = out[idx][1]
        if not fl or sum(map(bool, fl)) != 1 or len(fl) != len(lados):
            return None
        return lados[next(j for j, x in enumerate(fl) if x)]

    def _dicho(idx):
        i, k = plano_[idx]
        return 2 in (negr[i][1][k] or ())

    # 🔑 LA RONDA SIGUIENTE MANDA, SALVO QUE EL QUE «SIGUE» VUELVA COMO REVIVIDO (Dlx, 14/10/2026, a «si la negrita marca
    # a un ganador y en la ronda siguiente aparece el otro, ¿quién manda?»: *«ambos, depende del contexto, pero más la
    # ronda siguiente»*). El contexto que se lee: ME QUISIERA MORIR (#454) marca **VixoVerso** y en la ronda siguiente
    # está «onzas.s🇻🇪(r)» —perdió y volvió—, así que esa aparición no dice que ganó: dice que lo revivieron. Ahí, y
    # sólo ahí, gana la negrita
    # ⚠️ Sólo si el texto trae una marca de revivido (19/12/2026): `_REVIVIDO_TXT` prueba cada lugar con dos repeticiones que
    # se pisan, y en una llave larga sin ninguna marca tardaba minutos. La página ya lo preguntaba (`MARCA_REVIVIDO`)
    rev = ({norm(HISTORIA.sub('', m.group(1))) for m in _REVIVIDO_TXT.finditer(_texto_negr[0] or '')} - {''}
           if _MARCA_REVIVIDO.search(_texto_negr[0] or '') else set())
    bien = mal = 0
    contra_rev = []
    for idx in range(len(plano_)):
        g, n = out[idx][2], _cual(idx)
        if g is None or n is None:
            continue
        if norm(HISTORIA.sub('', n)) == norm(HISTORIA.sub('', g)):
            bien += 1
        elif norm(HISTORIA.sub('', g)) in rev:
            contra_rev.append((idx, n))
        else:
            mal += 1
    fia = bien >= 3 and not mal
    if not fia and not any(_dicho(idx) for idx in range(len(plano_))):
        return out
    for idx, n in contra_rev if fia else ():
        r, b, _g, _z = out[idx]
        out[idx] = (r, b, n, 'la negrita: el que sigue volvió como revivido')
    for idx in range(len(plano_)):
        r, b, g, z = out[idx]
        # 🏁 y la de dos lados donde «pasan los dos» (19/12/2026): el que perdió volvió —repechaje, revivido— y la batalla
        # desaparecía sin decirlo. `[Masino] 🆚 [Gus] = Masino` y Gus en cuartos (WOF, #712): ganó Masino
        if g is not None or not (z in ('no aparece nadie después', 'última ronda y no dice campeón')
                                 or (len(b) == 2 and z.startswith('pasan 2'))):
            continue
        n = _cual(idx)
        if n is not None and (fia or _dicho(idx)):
            out[idx] = (r, b, n, 'la llave lo dice en el renglón' if _dicho(idx) else 'la negrita: la llave marca quién ganó')
    return out


#: `3ER PUESTO:` / `TERCER LUGAR:` del podio (y el typo `TECER`)
#: ⚠️ con la aclaración entre paréntesis: `3ER LUGAR (3ER PUESTO):` y el nombre abajo (19 CUP, DDF, 10/10/2026);
#: sin esto el «nombre» del tercero era `(3ER PUESTO):`
#: 🔴 y con guion: `🥉 𝄆 TERCER-PUESTO: Ortiz🇪🇸` (FF FREESTYLE CLÁSICO, URBF, 14/10/2026) no se leía, y la batalla por
#: el tercero quedaba sin ganador y afuera
#: 🥉 `(?<![^\W_])` Y NO `\b` ADELANTE DEL 3: LKR escribe `🔱🥉 𝄆 **__3ER PUESTO:__** Soul B 🇨🇱` (ALL VALLEY, #650,
#: 15/11/2026), y entre el subrayado y el 3 no hay borde de palabra —los dos son `\w`—: el podio no se leía y los dos
#: semifinalistas cobraban el promedio. Lo que no puede haber adelante es una letra o un número
TERCERO = re.compile(
    r'(?:(?<![^\W_])3\s*(?:ER|RO)|TERC?ER)[\s\-]*(?:PUESTO|LUGAR)(?:[ \t]*\([^)\n]*\))?\s*:?\s*[*_`~|]*\s*'
    r'([^\n]{1,80})', re.I)
#: 🥉 lo que FDS escribe al lado del título de la ronda: `TERCER LUGAR | 4x4 - 4 entradas` (RAP SIN GROSERIAS #6, #653,
#: 13/11/2026), y el `No hubo` de abajo (Shaoling Battles, #519, 27/09). Es el formato, no el nombre del 3.º: tomado como
#: «el podio ya lo dice», el `🥉 [ mcarepa ]` de abajo no se leía
FORMATO_RONDA = re.compile(r'^\W*(?:\d+\s*[x×]\s*\d+(?![^\W_])|no\s+hubo\b)', re.I)


def _encabezado_tercero(texto, m):
    """¿El `TERCERO` que encontró `m` es el título de la ronda y no el podio? Lo es si abajo viene una batalla.

    🥉 Red Bull Crew VENEC (ACAD, #623, 07/11/2026) escribe `# 🇪🇨 LA CREW ••• 3ERO Y 4RTO ••• LA CREW 🇻🇪`, que
    `traducir()` deja como `… TERCER LUGAR ••• LA CREW 🇻🇪`: «LA CREW» parecía el nombre del 3.º, se tomaba ése y el
    `3ER PUESTO: 19🇻🇪` de abajo no se leía nunca.
    ⚠️ LA BATALLA, AUNQUE NO TENGA «VS»: no se k poner style (DDS, #616, 28/10) escribe `》 [ dante ]    [ criz ]`, con
    el VS en un emoji que no llegó, y sin podio: «dante» salía tercero. Es la misma pregunta que hace `traducir()`.
    ⚠️ CON DOS PUNTOS ES EL PODIO, aunque abajo venga una batalla: la misma regla que `traducir()` (`3ER PUESTO: X`)."""
    if re.search(r'[:：]', texto[m.start():m.start(1)]):
        return False
    fin = texto.find('\n', m.start())
    sig = next((x for x in texto[fin + 1:].split('\n') if x.strip()), '') if fin >= 0 else ''
    return bool(nombres_de_linea(sig))


def _terceros_del_podio(texto):
    """Las líneas `3ER PUESTO: X` de `texto` que nombran a alguien, en orden (lo que es de `TERCERO`).

    ⚠️ LA QUE NOMBRA A ALGUIEN, no cualquiera: un encabezado `TERCER LUGAR` arriba de su batalla también es `TERCERO`.
    Afuera el que no nombra a nadie (`[ •TERCER LUGAR• ]`, #600), el que trae una batalla abajo (`TERCER LUGAR |` y
    `① [ sosa 🇺🇾 ] vs [ okam🇨🇷 ]`, #529), el formato (`| 4x4`, ver `FORMATO_RONDA`) y el título con adorno
    (`_encabezado_tercero()`). Lo usan `_tercero_del_podio()` y `_podio_con_medallas()`: con uno solo de los dos, el
    otro decía «el podio ya nombra al 3.º» por el encabezado, y el `🥉 [ sosa ]` no se traducía."""
    for m in TERCERO.finditer(texto or ''):
        g = m.group(1)
        if not (norm(MENCION.sub('', g)) or MENCION.search(g)) or SEP.search(g) or FORMATO_RONDA.search(g):
            continue
        if _encabezado_tercero(texto, m):
            continue
        yield m


def _continuacion_podio(l):
    """¿El renglón `l` sigue la línea del podio de arriba, con otro nombre?

    Sin etiqueta propia (CAMPEÓN, PUESTO, LUGAR, MVP), sin 🆚, sin ronda, y
    con un nombre o una mención. Un `@everyone` no es nadie.
    """
    if not (l or '').strip() or PODIO.search(l) or CONTRA.search(l):
        return False
    if rondas_de(l) or re.search(r'@(?:everyone|here)\b', l, re.I):
        return False
    return bool(MENCION.search(l) or len(norm(l)) >= 2)


def _solo_menciones(l):
    """¿El renglón no tiene más que menciones (`<@…>`, `@dan666._`)? Son las etiquetas de los del podio, no otro nombre."""
    return bool(MENCION.search(l) or '@' in (l or '')) and not norm(re.sub(r'@[\w.]+', '', MENCION.sub('', l or '')))


def _lados_del_tercero(b, perd):
    """`('si', lados, de)` si la batalla `b` es entre los dos que perdieron las semis (`perd`): `lados` son los de `b`
    con el nombre que tienen en las semis cuando se escribió distinto, y `de[i]` el de `perd` que es `lados[i]`.
    `('no', None, None)` si no lo es; `('?', None, None)` si no se puede decir.

    🥉 EL MISMO CHEQUEO QUE `decidir.tercer_puesto()` (R23, Dlx 12/11/2026): igual, uno empieza con el otro (tres
    letras o más) o 0,8 de parecido. En RAP SIN GROSERIAS #6 (#653) las semis dicen «mcarepa» y «nxux», y la batalla
    por el 3.º «MCAREPA» y «nexux».
    🔴 CON EL NOMBRE DE LAS SEMIS: el motor no paga la semifinal cuando hay batalla por el 3.º (`motor.procesar()`), así
    que si la batalla dice «MARTINES» y la semi «MARTINEZ» (LLAVES PARA LA DISCORD STYLE 17, #580, 23/10) el 4.º lo
    cobraba un MARTINES que no perdió ninguna semi y el que sí la perdió se quedaba en 0.
    ⚠️ CON EQUIPOS, SÓLO IGUALES, Y SI NO «NO SE SABE»: en el híbrido de Snake Rap (#360, 2v2 en las semis) y en el 2v2 2
    de FDS (#527) el 3.º lo juegan DOS de los cuatro que perdieron —`⌞DYNOCO🇦🇷⌝ 🆚 ⌞ERIAN🇵🇦⌝`—, y eso no es «otra
    semi». Además «vilca» empieza como «vilca + danu»."""
    if len(b) != 2 or len(perd) != 2:
        return '?', None, None

    def k(n):
        return norm(HISTORIA.sub('', n or ''))

    if any(_equipo(x) for x in list(b) + list(perd)):
        de = next((p for p in (list(perd), list(perd)[::-1])
                   if all(_equipo(x) == _equipo(y) and (_equipo(x) or k(x) == k(y)) for x, y in zip(b, p))), None)
        return ('si', list(b), de) if de else ('?', None, None)

    def igual(a, c):
        a, c = k(a), k(c)
        return bool(a and c) and (a == c or (min(len(a), len(c)) >= 3 and (a.startswith(c) or c.startswith(a)))
                                  or difflib.SequenceMatcher(None, a, c).ratio() >= 0.8)
    ok = [p for p in (list(perd), list(perd)[::-1]) if igual(b[0], p[0]) and igual(b[1], p[1])]
    if not ok:
        return 'no', None, None
    exactos = [sum(k(x) == k(y) for x, y in zip(b, p)) for p in ok]
    if len(ok) == 2 and exactos[0] == exactos[1]:
        return '?', None, None
    de = ok[exactos.index(max(exactos))]
    # la grafía de la batalla se queda si es el mismo nombre («MCAREPA» y «mcarepa»): el motor los compara normalizados
    return 'si', [x if k(x) == k(y) else y for x, y in zip(b, de)], de


def _tercero_entre_semis(out):
    """La batalla de TERCER LUGAR que NO es entre los dos que perdieron las semis vuelve a ser una semifinal más.

    🔴 EL MOTOR DEJA DE PAGAR LA SEMIFINAL EN CUANTO HAY BATALLA POR EL 3.º (`motor.procesar()`: paga 3.º y 4.º a sus
    dos lados y la rama de las semis es un `elif`). En MASTER STYLE REMAKE (DDS, #581, 27/10/2026) el 3.º lo jugó ramses
    de reemplazo —`[ nxus ] 🆚 [ ramses ]`— y Vilca, que perdió su semi, se quedaba en 0; en no se k poner style (#616,
    28/10) `[ dante ] 🆚 [ criz ]`, sin podio, dejaba en 0 a CrisZJ, Delux, criz y Dantemx; y en el walkover contra
    walkover del #603 (12/10), a Dominick y a Vilca.
    ⚠️ ASÍ QUEDA COMO ANTES de que se leyera `3ERO Y 4RTO`: una semi sin ganador, que contesta R23 o Dlx (#581 y #616
    ya tienen «nadie siguió»). Va antes de la negrita, que a esa semi le podía poner el ganador."""
    semis = [(b, g) for r, b, g, _z in out if r == 'SEMIFINALES']
    perd = [n for b, g in semis if g is not None for n in b if n != g]
    if len(semis) != 2 or len(perd) != 2:
        return out
    for i, (r, b, g, _z) in enumerate(out):
        if r == 'TERCER LUGAR' and g is None and _lados_del_tercero(b, perd)[0] == 'no':
            out[i] = ('SEMIFINALES', b, None, 'no aparece nadie después')
    return out


def _tercero_del_podio(texto, out, ids=None):
    """El tercer puesto que dice el PODIO, si nombra a uno solo.

    \U0001F534 PODIO MANDA. Guia de formatos de Dlx (23/09/2026, §4.6): *«cuando
    la llave dice una cosa y el podio publicado dice otra, gana el
    podio»*. Hasta el 24/09/2026 el `3ER PUESTO:` del podio no se leia:
    sin batalla por el tercero, los dos que perdieron la semi cobraban el
    promedio (§4.5, 5.250 en 16+). Pero TOKYO VOL.10 publica `3ER PUESTO:
    XXXXX` y TOKYO VOL 11 `TERCER LUGAR: COLESITO` \u2014uno solo\u2014: tercero
    (6.000) y el otro semifinalista cuarto (4.500).

    \u26a0\ufe0f SOLO CON UN NOMBRE, Y SOLO SI ES UNO DE LOS QUE PERDIERON LA SEMI.
    Dos nombres en el tercero es exactamente el caso del promedio (§4.5,
    «el podio pone a dos personas juntas en \U0001F949»), y un tercero que no
    perdio ninguna semi es un podio que no se entiende: no se toca.

    \u26a0\ufe0f LA BATALLA QUE SE ARMA NO SE PELEO, O NO SE SABE: va con
    `podio` en el motivo y `llaves_a_entrada` le pone la nota que la deja
    afuera de los duelos. Si la llave SI trae la batalla del tercero, se
    le pone el ganador y ahi si es un duelo.
    """
    # ⚠️ LA PRIMERA QUE NOMBRA A ALGUIEN, no la primera a secas: un
    # encabezado `TERCER LUGAR` arriba de su batalla también matchea, y
    # sin esto tapaba al `3ER PUESTO: X` del podio de abajo.
    # ⚠️ Y SI LO DE ABAJO ES UNA BATALLA (`TERCER LUGAR` / `• CRISZJ vs JEIXDER`), es el encabezado, no el podio
    # 🥉 Y TAMPOCO EL FORMATO NI EL TÍTULO CON ADORNO: ver `_terceros_del_podio()`
    m = next(_terceros_del_podio(texto), None)
    if not m:
        return out
    linea = MENCION.sub('', m.group(1))
    # 🔴 EL SEGUNDO TERCERO PUEDE ESTAR EN EL RENGLÓN DE ABAJO, sin etiqueta.
    # FFA WORLD CUP (27/09/2026) escribe `TERCER LUGAR: EZEE @Ezee` y abajo,
    # sangrado, `MOLUSCO @Molusco`: los dos en 🥉. Leyendo sólo el renglón de
    # la etiqueta había UN nombre, así que EZEE salía tercero y MOLUSCO
    # cuarto — el orden que la guía pide no inventar (§10.7). Un renglón que
    # sigue sin etiqueta propia es otro nombre del mismo puesto: el promedio.
    # 🥉 ⚠️ SALVO QUE SEA SÓLO MENCIONES Y EL 3.º YA TENGA NOMBRE: RAP SIN GROSERIAS #4 (FDS, #591, 08/11/2026) pone
    # `3ER PUESTO: [  MCAREPA]` y abajo `<@…>`, `<@…>`, `@dan666._` —las etiquetas de los tres del podio—, y eso se
    # contaba como un segundo 3.º. Con el 3.º escrito sólo con su mención (Snake Rap), la de abajo sí es otro
    sig = ((texto or '')[m.end():].split('\n') + ['', ''])[1]
    if _continuacion_podio(sig) and not (norm(linea) and _solo_menciones(sig)):
        return out
    semis = [(b, g) for r, b, g, _z in out if r == 'SEMIFINALES']
    perd = [n for b, g in semis if g is not None for n in b if n != g]
    # 👥 UN EQUIPO ES UNO: el 3.º que es, ENTERO, uno de los dos equipos que perdieron las semis. DUO STYLE 2 VS 2
    # EDICION 4 (DDS, #602, 10/10/2026) escribe `3ER PUESTO: VILCA Y DANU` y la batalla `🥉 [VILCA Y DANU] VS [CHASE Y
    # MCO]`. Mientras la « y » no partía, «VILCA Y DANU» era «un nombre» y esto lo leía; leída como la llave de equipos
    # que es (`_con_su_y()`), el `any(_equipo(…))` de abajo la dejaba sin 3.º. ⚠️ Con los MISMOS integrantes y sin
    # parecidos —el criterio de `_lados_del_tercero()` para equipos—: dos personas juntas en 🥉 en una llave de uno
    # contra uno no son el equipo de nadie, y siguen siendo el promedio
    _eq = _equipo(linea) if len(semis) == 2 and len(perd) == 2 else frozenset()
    _te = [n for n in perd if _eq and _equipo(n) == _eq]
    _te = _te if len(_te) == 1 else []
    partes = _te or [x for x in re.split(r'\s[-\u2013\u2014/]\s|,|\s+y\s+|\+|&', linea)
                     if norm(x)]
    # 🔑 LA MENCION TAMBIEN NOMBRA A UNO, con el padrón: es la misma regla
    # que el campeón (ver `resolver()`). Snake Rap publica el podio SOLO
    # con menciones —`<:3erPuesto:…> <@…>`—, así que sin esto su tercero
    # no se leía nunca y los dos semifinalistas cobraban el promedio.
    menciones = MENCION.findall(m.group(1))
    if not partes and len(menciones) == 1:
        partes = [None]
    if len(partes) != 1:
        return out
    if len(semis) != 2 or len(perd) != 2 or (any(_equipo(n) for n in perd) and not _te):
        return out
    if _te:
        t = _te[0]
    elif partes[0] is None:
        # ⚠️ UN ID REPETIDO EN EL PADRON: decide cuál de los dos peleó
        t = next((x for x in (_parecido(c, perd) for c in
                              (ids or {}).get(str(menciones[0])) or [])
                  if x is not None), None)
    else:
        t = _parecido(partes[0], perd)
    if t is None:
        return out
    otro = next(n for n in perd if n != t)
    # si la llave ya trae la batalla del tercero, se le pone el ganador
    # 🥉 SÓLO SI ES ENTRE LOS DOS QUE PERDIERON LAS SEMIS, y con los nombres de las semis (`_lados_del_tercero()`). Era
    # `t in b`, que pedía la misma grafía —«mcarepa» de las semis contra «MCAREPA» de la batalla, #653— y no miraba al
    # otro lado: con un reemplazo en el 3.º (#581, ramses) el 4.º lo cobraba él y Vilca se quedaba sin su semi
    for i, (r, b, g, z) in enumerate(out):
        if r == 'TERCER LUGAR' and g is None:
            est, lados, de = _lados_del_tercero(b, perd)
            if est == 'si':
                out[i] = (r, lados, lados[de.index(t)], 'línea TERCER PUESTO')
                return out
    if any(r == 'TERCER LUGAR' for r, _b, _g, _z in out):
        return out
    out.append(('TERCER LUGAR', [t, otro], t,
                'podio: tercer puesto sin batalla en la llave'))
    return out


# ── mirar Discord ─────────────────────────────────────────────────────
def _env(clave):
    for l in io.open(os.path.join(BASE, '.env'), encoding='utf-8'):
        if l.strip().startswith(clave + '='):
            return l.split('=', 1)[1].strip().strip('"\'')
    sys.exit('falta %s en .env' % clave)


def sesion():
    s = requests.Session()
    s.headers['Authorization'] = 'Bot ' + _env('DISCORD_TOKEN')
    return s


MEMORIA = os.path.join(BASE, 'datos', 'canales_llaves.json')
# cada cuanto se vuelve a mirar TODO. Ver `conocidos()`.
HORAS_BARRIDO = 20


def conocidos():
    """Los canales donde alguna vez hubo una llave, y cuando se barrio todo.

    🔴 SIN ESTO, BAJAR EL CICLO A CADA HORA NO ENTRA. Barrer los 130
    canales cuesta **45,5 s**, o sea ~720 min/mes corriendo cada hora, de
    los 2.000 que da Actions. Revisar los **2** donde aparecen llaves
    cuesta **0,6 s** y devuelve **las mismas 25 llaves**: ~6 min/mes.
    Medido el 21/09/2026, las dos corridas una detras de la otra.

    ⚠️ PERO EL BARRIDO COMPLETO NO SE PUEDE ABANDONAR, y por eso esto
    guarda tambien CUANDO fue el ultimo. Mirando solo los canales
    conocidos, un servidor nuevo —o un canal nuevo en uno viejo— no se
    descubre **nunca**, y eso no falla: el sistema sigue procesando los
    de siempre y nadie nota lo que falta. Es el modo de error que este
    repo documenta una y otra vez.

    El trato: dirigido casi siempre, completo una vez por dia.
    """
    try:
        with io.open(MEMORIA, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {'canales': {}, 'ultimo_completo': ''}


def _guardar_conocidos(d):
    os.makedirs(os.path.dirname(MEMORIA), exist_ok=True)
    with io.open(MEMORIA, 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, indent=1, sort_keys=True)


def toca_completo(mem=None):
    """¿Ya pasaron las horas del barrido completo?"""
    mem = mem if mem is not None else conocidos()
    ult = mem.get('ultimo_completo') or ''
    if not ult:
        return True
    try:
        t = datetime.datetime.fromisoformat(ult)
    except ValueError:
        return True
    ahora = datetime.datetime.now(t.tzinfo) if t.tzinfo else \
        datetime.datetime.now()
    return (ahora - t).total_seconds() >= HORAS_BARRIDO * 3600


def _guilds(s):
    """`[{id, name}]` de los servidores donde está el bot. `None` si Discord
    no contesta: «no sé» no es «ninguno»."""
    gs = s.get('https://discord.com/api/v10/users/@me/guilds', timeout=30)
    if gs.status_code != 200:
        return None
    return [{'id': str(g['id']), 'name': g.get('name') or '?'}
            for g in gs.json()]


#: para el self-check: los guild de la Liga, en vez de `datos/servidores.json`
_LIGA_PRUEBA = None


def _guilds_liga():
    """Los guild ID de los servidores confirmados de la Liga, o `set()`."""
    if _LIGA_PRUEBA is not None:
        return set(_LIGA_PRUEBA)
    try:
        with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
            svs = (json.load(f) or {}).get('servidores') or {}
    except (OSError, ValueError):
        return set()
    # 🤝 TAMBIÉN LOS QUE NO SUMAN (Tier 2 y 3, o `suma` apagado en el Dashboard). Hasta el 20/10/2026 sus llaves no se
    # leían; Dlx: «asegúrate que el bot pueda leer las llaves de ambos servidores TIER 3». Se LEEN —así sus canales de
    # llaves entran a la memoria y el vigía las sigue en vivo en la página— y NO SUMAN: `llaves_a_entrada.py` las saca
    # antes de `Entrada` (`no_suman()`), que es la única puerta al ranking
    return {str(d.get('guild_id')) for d in svs.values()
            if d.get('confirmado') and d.get('guild_id')}


#: 🔑 los canales de llaves que cada servidor eligió en su /setup (`llaves_del_setup()`): `llave_de_imagen()` los trata
#: como canales de llaves aunque su nombre no lo diga
_SETUP_LL = set()


def llaves_del_setup(nombres=None, svs=None):
    """🔑 `{canal_id: {servidor, guild, canal}}`: los canales de llaves que cada servidor confirmado eligió en su /setup
    (`canales_setup.ll` de `datos/servidores.json`, que escribe `tiers.canales_del_setup()`).

    Dlx, 21/11/2026, por Makma: *«cómo agrega el canal de llaves»*. El dirigido mira sólo los canales donde YA hubo una
    llave, así que el de un servidor recién configurado se descubría recién en el barrido completo, una vez por día
    (`HORAS_BARRIDO`). Elegido en el /setup se lee en CADA vuelta desde la primera, y en el barrido completo aunque esté
    en una categoría que el filtro de staff saca: lo eligió su admin. `nombres`: `{guild: nombre}` de la memoria."""
    if svs is None:
        try:
            with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
                svs = (json.load(f) or {}).get('servidores') or {}
        except (OSError, ValueError):
            return {}
    nombres = nombres or {}
    out = {}
    for sv, d in sorted(svs.items()):
        if not isinstance(d, dict) or not d.get('confirmado') or not d.get('guild_id'):
            continue
        g = str(d['guild_id'])
        for cid in ((d.get('canales_setup') or {}).get('ll') or [])[:3]:
            if re.match(r'^\d{15,22}$', str(cid)):
                out[str(cid)] = {'servidor': nombres.get(g) or d.get('nombre') or sv, 'guild': g, 'canal': 'llaves'}
    return out


def validar_llaves_setup(s, extra, antes=None):
    """🔑 De `llaves_del_setup()`, los que de verdad existen y NO están en una categoría que su servidor declara afuera
    (`categorias_fuera()`: sus ligas, las «heats» de FRZ…). Se saltean el filtro de STAFF —los eligió su admin—, nunca el
    de afuera: ésa es una decisión de Dlx, y una liga leída como llave inventa eventos (lo encontró la revisión del
    21/11/2026). Un pedido por servidor CON llaves elegidas; si Discord no contesta, ese servidor queda como estaba en
    `antes` (la memoria: `setup_ll`), así una vuelta fallida no apaga nada ni prende algo sin mirar.
    Devuelve `{canal_id: {servidor, guild, canal}}`, con el nombre de verdad del canal."""
    out = {}
    antes = antes or {}
    for g in sorted({str(d.get('guild')) for d in (extra or {}).values()}):
        cs = None
        try:
            r = s.get('https://discord.com/api/v10/guilds/%s/channels' % g, timeout=30)
            if r.status_code == 200:
                cs = {str(c.get('id')): c for c in r.json()}
        except Exception:                                # noqa: BLE001
            cs = None
        if cs is None:
            out.update({k: v for k, v in antes.items() if str(v.get('guild')) == g and k in extra})
            continue
        fuera = categorias_fuera(g)
        for cid, d in extra.items():
            c = cs.get(cid)
            if str(d.get('guild')) == g and c and c.get('type') in (0, 5) and str(c.get('parent_id') or '') not in fuera:
                out[cid] = dict(d, canal=c.get('name') or d.get('canal') or 'llaves')
    return out


def _canales(s, solo=None, guilds=None, extra=None):
    """(canal_id, canal, servidor, guild) de los canales que hay que mirar.

    ⚠️ CON `solo` NO SE LE PREGUNTA NADA A DISCORD, y ahi esta el ahorro
    de verdad. El barrido completo gasta **1 request de servidores + 4 de
    canales + 129 de mensajes**; el dirigido gasta **3** —la lista de
    servidores, ver `escuchar()`, y los 2 canales—, porque los nombres
    ya estan en la memoria. Filtrar la lista completa despues de pedirla
    no habria ahorrado nada.
    """
    if solo:
        # 🤝 los de un servidor que no suma también se leen (20/10/2026): los saca `llaves_a_entrada.no_suman()`
        for cid in sorted(solo):
            d = solo[cid] or {}
            yield (cid, d.get('canal') or '?', d.get('servidor') or '?',
                   d.get('guild') or '')
        return
    gs = guilds if guilds is not None else _guilds(s)
    if gs is None:
        sys.exit('no pude listar los servidores')
    # 🔴 SÓLO LOS SERVIDORES DE LA LIGA: el bot está en más de los que
    # cuentan, y una llave de un servidor que no es de la Liga no suma
    # (Dlx, 25/09/2026: «Olvida TFC, ya te dije que no está»). La marca es
    # `confirmado` de `datos/servidores.json`; si no se puede leer, se mira
    # todo, como antes.
    liga = _guilds_liga()
    if liga:
        gs = [g for g in gs if str(g.get('id')) in liga]
    for g in gs:
        r = s.get('https://discord.com/api/v10/guilds/%s/channels' % g['id'],
                  timeout=30)
        if r.status_code != 200:
            continue
        cs = r.json()
        # 🔴 NI LOS CANALES DE UNA CATEGORÍA DE STAFF: ver `categorias_staff()`,
        # ni los de las que el servidor declara afuera (`categorias_fuera()`)
        fuera = categorias_staff(cs) | categorias_fuera(g['id'])
        dados = set()
        for c in cs:
            if c['type'] in (0, 5) and str(c.get('parent_id') or '') not in fuera:
                dados.add(str(c['id']))
                yield c['id'], c['name'], g['name'], g['id']
        # 🔑 y los de llaves que eligió en su /setup (ya validados: `validar_llaves_setup()`), aunque el filtro de STAFF
        # los saque. ⚠️ El de afuera (`categorias_fuera()`) no se saltea nunca
        afuera = categorias_fuera(g['id'])
        for cid, d in sorted((extra or {}).items()):
            if str(d.get('guild')) != str(g['id']) or cid in dados:
                continue
            c = next((x for x in cs if str(x.get('id')) == cid and x.get('type') in (0, 5)), None)
            if c and str(c.get('parent_id') or '') not in afuera:
                yield c['id'], c['name'], g['name'], g['id']


#: 📜 cuántos mensajes por canal lee el barrido completo en un servidor recién sumado (`hondos()`): el tope de Discord por
#: pedido, así que cuesta los mismos pedidos que los 25 de siempre
HONDO = 100


def hondos(svs=None, hoy=None):
    """📜 Los guild de los servidores cuyas llaves se leen HONDO (`HONDO` mensajes por canal en el barrido completo)
    mientras no pase su `leer_hondo_hasta` de `datos/servidores.json`.

    🔑 Dlx, 15/11/2026, al sumar FMS Ceuta: *«también los eventos de ceuta cargados para q cuente desde el arranque de la
    temporada 1»*. El barrido lee los últimos 25 mensajes de cada canal, y de las 27 llaves de FMS Ceuta desde el 22/09
    llegaban 18: las 9 de las primeras semanas no se leían nunca. Con 100 entran las 27. Releerlas en cada barrido no
    duplica nada —el ciclo relee las llaves cada hora a propósito— y la fecha corta la lectura honda sola."""
    if svs is None:
        try:
            with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
                svs = (json.load(f) or {}).get('servidores') or {}
        except (OSError, ValueError):
            return set()
    hoy = hoy or datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d')
    return {str(d.get('guild_id')) for d in svs.values() if isinstance(d, dict) and d.get('confirmado')
            and d.get('guild_id') and str(d.get('leer_hondo_hasta') or '') >= hoy}


#: para la prueba de `validar_llaves_setup()`: `{guild: {categorías}}` en vez de `datos/servidores.json`
_categorias_fuera_prueba = [None]


def categorias_fuera(gid):
    """Las categorías que ese servidor declara afuera en `datos/servidores.json`.

    🔑 LAS LIGAS REGIONALES DE FFS (Dlx, 28/09/2026: «más adelante, al ranking
    de ligas»): sus ANUNCIOS y VEREDICTOS son de jornadas de liga, no de
    eventos, y leídos como tales entraban al calendario y como 5 vidas.
    """
    if _categorias_fuera_prueba[0] is not None:
        return set(_categorias_fuera_prueba[0].get(str(gid)) or ())
    try:
        with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
            svs = (json.load(f) or {}).get('servidores') or {}
    except (OSError, ValueError):
        return set()
    return {str(i) for d in svs.values() if str(d.get('guild_id')) == str(gid)
            for i in ((d.get('categorias_fuera') or {}).get('ids') or [])}


def categorias_staff(canales):
    """Los ids de las CATEGORÍAS de staff de un servidor (`STAFF` sobre su nombre, normalizado).

    🔴 EL FILTRO DE STAFF MIRABA SÓLO EL NOMBRE DEL CANAL. FFS LEAGUE (entró el
    28/09/2026) tiene una categoría «🈺𝒜𝒟𝑀𝐼𝒩𝐼𝒮𝒯𝑅𝒜𝒞𝐼𝒪𝒩🫅» con canales que se
    llaman «𝔸ℕ𝕌ℕℂ𝕀𝕆𝕊» y «ℙ𝕃𝔸ℕ𝕋𝕀𝕃𝕃𝔸𝕊»: el bot es administrador y los ve, y
    ninguno dice «staff». Un anuncio interno iba a la página y a la campana, y
    una plantilla de llave, al ranking. Se mira también la categoría, en los
    cuatro lugares que buscan canales por nombre: acá (llaves y veredictos),
    `anuncios.canales()` y el vigía (`avisos.js`, `categoriasStaff()`).
    """
    return {str(c.get('id')) for c in canales or []
            if c.get('type') == 4 and STAFF.search(unicodedata.normalize('NFKD', c.get('name') or ''))}


#: horas entre dos mensajes de la misma llave partida en dos
PARTIDA_H = 3
#: la llave de perdedores que publica OTRO se pega a la de ganadores si sale a menos de esto (ver `unir_partidas()`)
DOBLE_JUNTA_MIN = 30


def _ronda_n(r):
    """La posición de una ronda en `ORDEN`, o -1."""
    r = ALIAS.get(r, r)
    return ORDEN.index(r) if r in ORDEN else -1


def _podio_de(t, rondas):
    """¿`t` es SÓLO el podio de la llave `rondas`? Ver `unir_partidas()`.

    La línea CAMPEÓN y ninguna batalla; la llave, con su FINAL; y el campeón,
    uno de los que la pelearon. ⚠️ ESTO ÚLTIMO es lo que impide pegarle a una
    llave el podio de otra: si la línea sólo trae menciones —el podio de Snake
    Rap—, no hay texto con qué comparar y deciden las otras condiciones.
    """
    mc = CAMPEON.search(t or '')
    if not mc or any(bs for _r, bs in rondas_de(t)):
        return False
    fin = [b for r, bs in rondas if _ronda_n(r) == _ronda_n('FINAL') for b in bs]
    if not fin:
        return False
    nc = norm(mc.group(1))
    if not nc:
        return True
    ms = {norm(x) for b in fin for lado in b for x in re.split(r'[+,&]', lado)}
    return any(len(x) >= 2 and (x in nc or nc in x) for x in ms)


def _ronda_sin_titulo(t, rondas):
    """🔢 LA RONDA QUE VINO EN SU PROPIO MENSAJE Y SIN TÍTULO: el nombre que le toca, o `None`.

    Backtime (FFA, 25/11/2026, organizó Julda): un mensaje por ronda, y el de cuartos sólo traía «⚔️ BATALLA 1 …
    BATALLA 4» y abajo «🏆 8 PARTICIPANTES · 🔥 4 CLASIFICADOS A SEMIFINALES». Sin título no tenía rondas, así que no
    se pegaba a los octavos de arriba y la llave entró desde semis: los de octavos y cuartos, sin sus puntos.

    Es la ronda que SIGUE a la última de la llave (`ESCALERA`) si, leída con ese título, da una sola ronda de dos
    batallas o más, no más batallas que la anterior y con dos personas o más que ya estaban en la anterior (los que
    pasaron). La misma persona y la ventana de `PARTIDA_H` las pide `unir_partidas()`."""
    if not rondas or rondas_de(t):
        return None
    ult = ALIAS.get(rondas[-1][0], rondas[-1][0])
    if ult not in ESCALERA or ult == 'FINAL':
        return None
    sig = ESCALERA[ESCALERA.index(ult) + 1]
    rs = rondas_de(sig + '\n' + t)
    if len(rs) != 1 or rs[0][0] != sig:
        return None
    antes = [bt for r, bs in rondas if ALIAS.get(r, r) == ult for bt in bs]
    if not 2 <= len(rs[0][1]) <= len(antes):
        return None

    def gente(bs):
        return {norm(HISTORIA.sub('', p)) for bt in bs for x in bt for p in re.split(r'[+&,]', x)} - {''}
    return sig if len(gente(rs[0][1]) & gente(antes)) >= 2 else None


def unir_partidas(ms):
    """Los mensajes de un canal, con cada llave partida en dos ya pegada.

    🔴 SNAKE INSIGNIA 3/8 VINO EN DOS MENSAJES: filtros y cuartos en uno,
    semis, tercero y final en el otro, publicados el mismo minuto por la
    misma persona. Un mensaje de Discord tiene un tope de 2.000
    caracteres y la llave entera eran 2.288. Leídos por separado, la
    segunda mitad era **otro evento**: sin título, con cuatro personas y
    un campeón — o sea puntos contados dos veces, sin que nada falle.

    Se pegan si se cumplen las tres cosas, todas exactas:

      · la misma persona, en el mismo canal;
      · menos de `PARTIDA_H` horas entre uno y otro (lo dice el ID);
      · el segundo EMPIEZA en una ronda posterior a la última del primero.

    ⚠️ LA TERCERA ES LA QUE IMPORTA. Una llave repostada entera empieza
    otra vez desde abajo, y una llave terminada acaba en la FINAL, que no
    tiene nada después: ninguna de las dos se puede pegar por error.

    ⚠️ EL ORDEN DE SALIDA ES EL DE DISCORD, del más nuevo al más viejo:
    `llaves_a_entrada.sin_repetir()` se queda con la primera copia y
    cuenta con que sea la corregida.

    🔴 Y EL PODIO EN SU PROPIO MENSAJE TAMBIÉN SE PEGA. FFA WORLD CUP
    (27/09/2026): la llave vino en dos mensajes y terminaba en una final con
    los DOS finalistas en negrita; el campeón estaba en un tercero, sólo el
    podio. Suelto no es una llave y se tiraba, así que el evento quedaba
    «en curso, sin campeón» y a las 12 h iba a `Pendientes` como Bracket
    incompleto — con el campeón publicado a la vista. Se pega con las
    mismas dos primeras condiciones, si la llave ya llegó a la FINAL y si
    el campeón que nombra es uno de los finalistas (`_podio_de()`).
    """
    if not all(str(m.get('id', '')).isdigit() for m in ms):
        return list(ms)
    bloques = []
    for m in sorted(ms, key=lambda m: int(m['id'])):
        t = traducir(plano(m.get('content') or ''))
        rs = rondas_de(t)
        autor = (m.get('author') or {}).get('id')
        b = bloques[-1] if bloques else None
        # 🔑 LA RONDA SE PEGA A LA ÚLTIMA LLAVE QUE TIENE RONDAS, NO AL ÚLTIMO MENSAJE (Backtime, FFA, 25/11/2026):
        # entre los octavos y los cuartos el organizador puso «SUPLENTE: …» y otro del staff un «@everyone», y cada
        # uno cortaba la cadena: la llave entró desde semifinales. Un mensaje sin batallas no es otra llave
        bp = next((x for x in reversed(bloques) if x['_rondas']), None)
        cerca = bool(bp and autor and autor == bp['_autor']
                     and ((int(m['id']) >> 22) - (int(bp['_ult']) >> 22) <= PARTIDA_H * 3600000))
        sig = _ronda_sin_titulo(t, bp['_rondas']) if cerca and not rs else None
        if cerca and (sig or (rs and _ronda_n(rs[0][0]) > _ronda_n(bp['_rondas'][-1][0]))):
            # 🔢 la ronda sin título se pega CON su título (`_ronda_sin_titulo()`): sin él, sus batallas caían en la
            # ronda de arriba
            bp['content'] = ((bp.get('content') or '') + '\n' + (sig + '\n' if sig else '')
                             + (m.get('content') or ''))
            bp['edited_timestamp'] = max(bp.get('edited_timestamp') or '',
                                         m.get('edited_timestamp') or '') or None
            # las menciones de las dos mitades: el podio suele ir en la segunda
            bp['mentions'] = list(bp.get('mentions') or []) + list(m.get('mentions') or [])
            bp['_ult'] = m['id']
            bp['_partes'] += 1
            bp['_ids'].append(m['id'])
            bp['_rondas'] = rondas_de(traducir(plano(bp['content'])))
            continue
        # 🔑 LA LLAVE DE PERDEDORES EN SU PROPIO MENSAJE, AUNQUE LA ESCRIBA OTRO (Doble Eliminación Vol. 2, FFA,
        # 07/10/2026: la de ganadores la publicó uno y la de perdedores otro, dos segundos después). Se pega si EMPIEZA en
        # la llave de perdedores, en el mismo canal, a menos de `DOBLE_JUNTA_MIN` de una llave que todavía no tiene
        # perdedores ni gran final: suelta no es un evento
        if (b and rs and b['_rondas'] and rs[0][0] == DOBLE_P
                and not any(r == DOBLE_P or r == 'FINAL' for r, _bb in b['_rondas'])
                and ((int(m['id']) >> 22) - (int(b['_ult']) >> 22) <= DOBLE_JUNTA_MIN * 60000)):
            b['content'] = (b.get('content') or '') + '\n' + (m.get('content') or '')
            b['edited_timestamp'] = max(b.get('edited_timestamp') or '', m.get('edited_timestamp') or '') or None
            b['mentions'] = list(b.get('mentions') or []) + list(m.get('mentions') or [])
            b['_ult'] = m['id']
            b['_partes'] += 1
            b['_ids'].append(m['id'])
            b['_rondas'] = rondas_de(traducir(plano(b['content'])))
            continue
        if (b and b['_rondas'] and not b.get('_podio') and autor
                and autor == b['_autor']
                and ((int(m['id']) >> 22) - (int(b['_ult']) >> 22)
                     <= PARTIDA_H * 3600000)
                and _podio_de(t, b['_rondas'])):
            b['content'] = (b.get('content') or '') + '\n' + (m.get('content') or '')
            b['edited_timestamp'] = max(b.get('edited_timestamp') or '',
                                        m.get('edited_timestamp') or '') or None
            b['mentions'] = list(b.get('mentions') or []) + list(m.get('mentions') or [])
            b['_ult'] = m['id']
            b['_partes'] += 1
            b['_ids'].append(m['id'])
            b['_podio'] = True
            continue
        b = dict(m)
        b.update(_autor=autor, _ult=m['id'], _partes=1, _rondas=rs, _ids=[m['id']])
        bloques.append(b)
    return sorted(bloques, key=lambda b: int(b['id']), reverse=True)


_IDS_LLAVES = [None]


def ids_de_llaves():
    """Los mensajes que ya SON una llave para el resto del sistema: los links de `datos/llaves_t1.json` y
    `llaves_sin_sumar.json`, y las llaves de `nombres_llaves.json` y `finales.json`. Ver `id_de_llave()`."""
    if _IDS_LLAVES[0] is None:
        ids = set()
        for arch, campo in (('llaves_t1.json', None), ('llaves_sin_sumar.json', None),
                            ('nombres_llaves.json', 'llaves'), ('finales.json', '')):
            try:
                with io.open(os.path.join(BASE, 'datos', arch), encoding='utf-8') as f:
                    d = json.load(f) or {}
            except (OSError, ValueError):
                continue
            if campo is None:
                for e in (d.values() if isinstance(d, dict) else d):
                    for l in (e.get('links') or []) if isinstance(e, dict) else []:
                        g = re.search(r'/(\d+)\s*$', str(l))
                        if g:
                            ids.add(g.group(1))
            else:
                ids.update(str(k) for k in ((d.get(campo) if campo else d) or {}) if str(k).isdigit())
        _IDS_LLAVES[0] = ids
    return _IDS_LLAVES[0]


def id_de_llave(m, conocidos=None):
    """El `msg_id` de una llave que `unir_partidas()` armó con varios mensajes: el primero, salvo que otro de sus
    mensajes ya sea una llave conocida (`ids_de_llaves()`); entonces ése.

    🔑 EL EVENTO NO CAMBIA DE IDENTIDAD PORQUE APARECIERON SUS PRIMERAS RONDAS (Backtime, FFA, 25/11/2026). Se cargó
    desde el mensaje de semis —el #697—, y desde que los octavos y los cuartos se pegan la llave empieza en el de
    octavos. Con ese id nuevo, el nombre que le dio su anuncio (`nombres_llaves.json`, por id) no se encontraba y el
    anuncio figuraba «tomado» por la llave vieja: volvía «(sin título)», otro evento, otro número, y los puntos dos
    veces. Una llave nueva sale con el primero, como siempre."""
    ids = [str(x) for x in (m.get('_ids') or [m.get('id')])]
    if len(ids) > 1:
        conocidos = ids_de_llaves() if conocidos is None else conocidos
        ya = [x for x in ids if x in conocidos]
        if ya:
            return ya[0]
    return m['id']


def menciones_de(m):
    """{discord_id: [nombres]} de la gente mencionada en un mensaje, como la
    muestra Discord: el apodo del servidor, el nombre visible y el usuario.

    🔑 EL MENSAJE TRAE QUIÉN ES CADA `<@123>`. Discord manda, junto al texto,
    la lista de mencionados con sus nombres. El padrón resuelve a quien ya
    tiene su ID cargado; esto resuelve también a quien todavía no —la gente
    nueva, que es justo la que más aparece en los podios de FFA—.

    ⚠️ ES UN CANDIDATO MÁS, NO UNA RESPUESTA: igual que el padrón, tiene que
    coincidir con alguien que peleó esa batalla (ver `resolver()`).
    """
    out = {}
    for u in m.get('mentions') or []:
        did = str(u.get('id') or '')
        if not did.isdigit():
            continue
        ns = [(u.get('member') or {}).get('nick'), u.get('global_name'), u.get('username')]
        vistos = out.setdefault(did, [])
        vistos += [x.strip() for x in ns if x and x.strip() and x.strip() not in vistos]
    return out


# 🏰 LA FASE PREVIA EN OTRO MENSAJE (05/10/2026). VALHALLA VOL1 (la ACADEMIA, domingo 4) publicó sus FILTROS a las
# 5:13 PM —ocho «ENFRENTAMIENTO» con 9 a 12 personas cada uno, sin marcar quién pasó— y la llave a las 7:05 PM, en otro
# mensaje, con otro autor y otro título («COMPE DE 10 DOLARES»). El lector sólo veía la llave: 16 personas de unas 80.
# Dlx, a «¿cómo cuenta?»: *«1. B»* —los de los filtros suman como participación—. Quién pasó lo dice la llave (los que
# aparecen en su primera ronda), igual que en una batalla de N bandas.
#
# ⚠️ SE JUNTAN SÓLO SI ES LA MISMA COMPETENCIA, y no por el título: mismo canal, la fase ANTES de la llave y a menos de
# `FASE_PREVIA_H` horas, y al menos el `FASE_PREVIA_CUBRE` de los de la primera ronda de la llave está en la fase.
FASE_PREVIA_H = 8
FASE_PREVIA_CUBRE = 0.75
FASE_PREVIA = re.compile(r'\b(?:FILTROS?|CLASIFICATORIAS?|PRELIMINARES|ELIMINATORIAS?)\b', re.I)
FASE_GRUPO = re.compile(r'\b(?:ENFRENTAMIENTO|GRUPO|NAVE|TANDA|BLOQUE)\b', re.I)


def fase_previa(texto):
    """`(título, [[nombre, …], …])` si el mensaje es una fase por grupos sin llave, o `None`. Ver arriba."""
    if es_llave(texto) or not FASE_PREVIA.search(texto or ''):
        return None
    titulo, grupos, vista = '', [], False
    for l in str(texto).splitlines():
        s = l.strip()
        if not s:
            continue
        if FASE_PREVIA.search(s) and not FASE_GRUPO.search(s):
            vista = True
            continue
        if not vista and not grupos:
            if not titulo:
                titulo = re.sub(r'[^\w\s.\-#&/]', ' ', _sin_marcas(s), flags=re.UNICODE)
                titulo = ' '.join(titulo.replace('#', ' ').split())
            continue
        if FASE_GRUPO.search(s):
            grupos.append([])
            continue
        if not grupos:
            continue
        u = uno_de_renglon(s)
        if u and norm(u[0]):
            grupos[-1].append(u[0])
    grupos = [g for g in grupos if len(g) >= 3]
    return (titulo, grupos) if len(grupos) >= 2 else None


def con_fase_previa(llave, fases):
    """El texto de `llave` con la fase previa adelante, si una de `fases` es de la misma competencia (ver arriba), y el
    id de ese mensaje: `(texto, id)`; o `(None, None)`. `fases` es `[(cuando, id, (título, grupos))]` del mismo canal."""
    import datetime as _dtm

    def _t(x):
        try:
            return _dtm.datetime.fromisoformat(str(x).replace('Z', '+00:00'))
        except ValueError:
            return None
    t_ll = _t(llave.get('cuando'))
    rs = rondas_de(llave.get('texto') or '')
    if not t_ll or not rs or FASE_PREVIA.search(rs[0][0]):
        return None, None
    primera = {norm(n) for bat in rs[0][1] for n in bat if norm(n)}
    if not primera:
        return None, None
    for cuando, mid, (titulo, grupos) in fases:
        t_f = _t(cuando)
        if not t_f or not (0 <= (t_ll - t_f).total_seconds() <= FASE_PREVIA_H * 3600):
            continue
        en_fase = {norm(n) for g in grupos for n in g}
        if len(primera & en_fase) < FASE_PREVIA_CUBRE * len(primera):
            continue
        t = texto_con_fase(llave, titulo, grupos)
        if t:
            return t, mid
    return None, None


def texto_con_fase(llave, titulo, grupos):
    """El texto de `llave` con la fase `(título, grupos)` adelante, o `None` si la fase no tiene grupos de dos o más."""
    vistos, lineas = set(), []
    for g in grupos:
        # ⚠️ la misma persona anotada en dos grupos (pasa en VALHALLA) va una vez: en el primero
        g2 = []
        for n in g:
            k = re.sub(r'\s+', '', n.lower())
            if k not in vistos:
                vistos.add(k)
                g2.append(n)
        if len(g2) >= 2:
            lineas.append(' VS '.join(g2))
    if not lineas:
        return None
    return '# %s\nFILTROS\n%s\n\n%s' % (titulo or 'FILTROS', '\n'.join(lineas), llave.get('texto') or '')


# 🔴 UNA LLAVE QUE YA TUVO SU FASE LA TIENE SIEMPRE (revisión del 05/10/2026). La fase da el TÍTULO, y el título es un
# tercio de la identidad del evento (`llaves_a_entrada.nombre_de()`): la fase sólo se juntaba mientras su mensaje
# estuviera entre los últimos 25 del canal, así que en un canal movido llegaba la corrida en que la fase —más vieja
# que la llave— ya no se leía y la llave sí: el evento cambiaba de nombre y se cargaba OTRA VEZ, con otro número, y
# los de la llave contaban dos veces. Lo mismo si el organizador editaba la llave y bajaba del 75 % en común.
# Por eso la primera vez que se juntan se guarda acá —la fase entera: título y grupos— y desde ahí se usa lo guardado
# cuando la fase no está, y la de ahora cuando está (por si la corrigieron). Lo commitea el ciclo (`bot/ci/guardar.sh`).
FASES_LLAVES = os.path.join(BASE, 'datos', 'fases_llaves.json')
FASES_DIAS = 30


def fases_guardadas(ruta=None):
    """`{msg_id de la llave: {'canal', 'fase', 'titulo', 'grupos', 't'}}`, o `{}`."""
    try:
        with io.open(ruta or FASES_LLAVES, encoding='utf-8') as f:
            return (json.load(f) or {}).get('llaves') or {}
    except (OSError, ValueError):
        return {}


def guardar_fases(fases, ruta=None):
    """Lo de `fases_guardadas()`, sin lo de más de `FASES_DIAS` días; sólo si cambió."""
    import datetime as _dtm
    corte = (_dtm.datetime.now(_dtm.timezone.utc) - _dtm.timedelta(days=FASES_DIAS)).isoformat()
    fases = {k: v for k, v in fases.items() if str(v.get('t') or '') >= corte}
    if fases == fases_guardadas(ruta):
        return False
    with io.open(ruta or FASES_LLAVES, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'_leeme': 'La fase previa de cada llave que la tuvo (bot/escuchar.py, `fases_guardadas()`): la '
                             'primera vez que se juntan queda acá, para que el evento no cambie de nombre cuando la '
                             'fase ya no se lee. No se edita a mano.',
                   'llaves': dict(sorted(fases.items()))}, f, ensure_ascii=False, indent=1)
        f.write('\n')
    return True


def fase_de_llave(h, fases, guardadas):
    """`(texto, id de la fase)` de la llave `h` con su fase, o `(None, None)`; anota en `guardadas` la que encontró.

    Primero la que ya tuvo (la de esta corrida si está, si no la guardada), y si no tuvo nunca, la búsqueda de siempre
    (`con_fase_previa()`)."""
    import datetime as _dtm
    ya = guardadas.get(str(h.get('msg_id') or ''))
    if ya:
        viva = next((fp for _c, mid, fp in fases if str(mid) == str(ya.get('fase'))), None)
        titulo, grupos = viva if viva else (ya.get('titulo') or '', ya.get('grupos') or [])
        t = texto_con_fase(h, titulo, grupos)
        if t:
            if viva and (viva[0] != ya.get('titulo') or viva[1] != ya.get('grupos')):
                guardadas[str(h['msg_id'])] = dict(ya, titulo=viva[0], grupos=viva[1])
            return t, ya.get('fase')
    texto2, mid = con_fase_previa(h, fases)
    if texto2 and h.get('msg_id'):
        fp = next((fp for _c, m2, fp in fases if m2 == mid), None)
        if fp:
            guardadas[str(h['msg_id'])] = {'canal': str(h.get('canal_id') or ''), 'fase': str(mid), 'titulo': fp[0],
                                           'grupos': fp[1], 't': _dtm.datetime.now(_dtm.timezone.utc).isoformat()}
    return texto2, mid


#: el ID del bot (ULAYA): el mismo que `APP_ID` de `bot/avisos.js`
BOT_ID = '1550026808404217926'


#: 🔁 LAS LLAVES QUE QUEDARON INCOMPLETAS, PARA RELEER (Dlx, 16/10/2026: «vi que algunas llaves no se ve campeón o
#: subcampeón o a veces no se sabe quién ganó… las veces que revisé la llave en Discord, sí lo decía… la solución es
#: que chequee las llaves en las próximas 3 corridas, y si no consigue lo pasa acá o le pregunta al organizador»).
#: El barrido dirigido mira los últimos `por_canal` mensajes de cada canal, y en un canal movido como el de FFA una
#: llave sale de esa ventana en horas: si el organizador la edita después —o pone el campeón en otro mensaje—, el
#: lector no se enteraba. Las anota `llaves_a_entrada` (`{msg_id: {canal, evento, vistas}}`) y acá se vuelven a pedir,
#: con los mensajes que vinieron después, mientras `vistas` < `RELEER_VECES`
RELEER = os.path.join(BASE, 'datos', 'releer_llaves.json')
RELEER_VECES = 3


def en_espera(v, ahora=None):
    """⏳ Una llave de la cola que espera a su organizador hasta `hasta` (31/12/2026). La cola borra sola la que una corrida
    no ve como incompleta; con `hasta` se queda y se relee en cada una hasta ese momento, aunque ya se haya releído
    `RELEER_VECES` veces. Con `sola` se pide ese mensaje y nada más: los que vinieron después son de otros eventos (en WOF,
    una de octubre traía 34 llaves ya cargadas y nueve preguntas repetidas). Pura."""
    try:
        h = datetime.datetime.fromisoformat(str((v or {}).get('hasta')).replace('Z', '+00:00'))
        return (ahora or datetime.datetime.now(datetime.timezone.utc)) < h
    except (TypeError, ValueError):
        return False


def releer_pendientes():
    """`{msg_id: {canal, evento, sv, fecha, vistas, desde}}` de `RELEER`, o `{}`."""
    try:
        with io.open(RELEER, encoding='utf-8') as f:
            return (json.load(f) or {}).get('llaves') or {}
    except (OSError, ValueError):
        return {}


def a_releer(cid, ms, pendientes):
    """Las llaves de `pendientes` de este canal que quedaron FUERA de los mensajes que ya se trajeron (más viejas que
    el más viejo de `ms`) y todavía no se releyeron `RELEER_VECES` veces. Pura."""
    ids = [int(m['id']) for m in ms or () if str(m.get('id', '')).isdigit()]
    viejo = min(ids) if ids else None
    return sorted(k for k, v in (pendientes or {}).items()
                  if str((v or {}).get('canal')) == str(cid) and str(k).isdigit()
                  and (int((v or {}).get('vistas') or 0) < RELEER_VECES or en_espera(v)) and (viejo is None or int(k) < viejo))


def barrer(s, por_canal=25, solo=None, guilds=None, hondo=(), extra=None):
    """Mira los ultimos mensajes de cada canal y devuelve las llaves.

    ⚠️ NO SE FILTRA POR NOMBRE DE CANAL. Ver el encabezado: `eventos-hoy`
    de DRA es ruido de bots y el canal de LIVONIA se llama `𝑳𝑳𝑨𝑽𝑬𝑺` en
    unicode estilizado. Mirar todo y filtrar por contenido encuentra mas
    y configura menos.

    `solo` es {canal_id: {servidor, guild, canal}}: mira **esos** y nada
    mas. Es el modo dirigido —ver `conocidos()`— y cuesta menos de un
    segundo contra los 48 del completo. El que llama decide cual usa;
    este modulo no lo decide solo, porque «dirigido siempre» es dejar de
    descubrir canales nuevos en silencio.

    🔴 Y NO HAY MARCADOR DE «LO NUEVO», A PROPOSITO. Esta funcion llego a
    aceptar un `desde={canal_id: ultimo_visto}` para pedir solo los
    mensajes posteriores, que es la optimizacion obvia y **aca esta
    mal**: una llave se completa **editando el mismo mensaje** —el
    ganador de octavos aparece cuando alguien escribe cuartos encima—, y
    el 96 % se edita despues de publicado, a veces dias. Con `after`, el
    mensaje se lee una sola vez, vacio, y su estado final **no vuelve
    nunca**. Se saca cero por ciento de error y se pierde casi todo,
    sin un solo fallo. El ahorro que si es gratis es mirar menos
    canales, no menos mensajes de cada canal.
    """
    out, n_ch, n_msg = [], 0, 0
    pendientes, releidas = releer_pendientes(), []
    guardadas = fases_guardadas()
    antes = json.dumps(guardadas, sort_keys=True)
    for cid, canal, servidor, guild in _canales(s, solo, guilds, extra):
        n_ch += 1
        # 📜 un servidor recién sumado, hondo (`hondos()`): sus llaves desde el arranque de la temporada
        rr = s.get('https://discord.com/api/v10/channels/%s/messages' % cid,
                   params={'limit': HONDO if str(guild) in hondo else por_canal}, timeout=30)
        if rr.status_code != 200:
            continue              # sin permiso de leer: se salta, no falla
        ms = rr.json()
        # 🔁 Y LAS LLAVES INCOMPLETAS QUE YA SALIERON DE LA VENTANA (`RELEER`): la llave como está hoy y los mensajes
        # que vinieron después —el campeón que se puso aparte—. Un pedido por llave, a lo sumo `RELEER_VECES` corridas
        for k in a_releer(cid, ms, pendientes):
            sola = bool((pendientes.get(k) or {}).get('sola'))          # ⏳ ese mensaje y nada más: ver `en_espera()`
            r2 = s.get('https://discord.com/api/v10/channels/%s/messages%s' % (cid, '/' + k if sola else ''),
                       params=None if sola else {'limit': 100, 'after': str(int(k) - 1)}, timeout=30)
            if r2.status_code == 200:
                ya = {m.get('id') for m in ms}
                ms = ms + [m for m in ([r2.json()] if sola else r2.json()) if m.get('id') not in ya]
                releidas.append(k)
        n_msg += len(ms)
        # 🏰 las fases previas de este canal, para la llave que venga después (ver `con_fase_previa()`)
        fases, desde = [], len(out)
        for m in unir_partidas(ms):
            # 🤖 NI LO QUE PUBLICA EL BOT MISMO (12/10/2026): «COPA SOOLAR 3» (FFA, 09/10) quedó retenida en ✅ Decidir
            # porque «la publicó ULAYA» —su propia copia de una llave—. Es el mismo ID que `APP_ID` de avisos.js
            if str((m.get('author') or {}).get('id') or '') == BOT_ID:
                continue
            # ⚠️ TRADUCIDO ANTES DE PREGUNTAR: ver `traducir()`. Todo lo
            # que viene detrás lee `texto`, así que se traduce una vez acá.
            texto = traducir(plano(m.get('content') or ''))
            # 🖼️ LA LLAVE QUE ES UNA IMAGEN (Dlx, 07/10/2026: «ya deberías poder reconocer las imágenes»): la lee la
            # IA, como los afiches, y se lee como cualquier otra. Ver `llave_de_imagen()`
            imagen = False
            # 🎤 o un cypher con su podio, sin batallas (`es_cypher()`): también es una llave
            llave = es_llave(texto) or es_cypher(texto)
            if not llave:
                t2 = llave_de_imagen(m, canal, cid)
                if t2 and es_llave(t2):
                    texto, imagen, llave = t2, True, True
            fp = None if llave else fase_previa(texto)
            if fp:
                fases.append((m.get('timestamp') or '', m.get('id'), fp))
            if llave:
                out.append({'servidor': servidor, 'guild': guild,
                            'canal': canal, 'canal_id': cid,
                            'msg_id': id_de_llave(m),
                            'autor': (m.get('author') or {}).get('username'),
                            # 🔑 y su cuenta, que no cambia como el usuario:
                            # la regla de las llaves de broma pregunta quién
                            # ya publicó una (ver `llaves_a_entrada`)
                            'autor_id': str((m.get('author') or {}).get('id') or ''),
                            # ⚠️ LA FECHA VA Y NO ES OPCIONAL:
                            # `motor.py` agrupa por (evento, servidor,
                            # fecha), asi que sin ella dos ediciones
                            # del mismo torneo en semanas distintas se
                            # mezclan en un solo evento.
                            #
                            # ⚠️ Y VA LA DE PUBLICACION, no la de la
                            # ultima edicion: el 96 % se edita despues,
                            # a veces dias, y la fecha del evento es
                            # cuando se jugo.
                            'cuando': m.get('timestamp') or '',
                            'editado': m.get('edited_timestamp') or '',
                            # plano: ver `plano()`. Lo que viene detrás
                            # —titulo, plantel, marcas— lee este texto
                            'texto': texto,
                            # 🔬 como vino, para comparar dos versiones de `traducir()` (`herramientas/comparar_lector.py`)
                            'crudo': '' if imagen else (m.get('content') or ''),
                            # 🖼️ leída de una imagen por la IA (`llave_de_imagen()`)
                            'imagen': imagen,
                            'partes': m.get('_partes', 1),
                            'menciones': menciones_de(m)})
        # 🏰 la fase previa que quedó en otro mensaje, adelante de su llave: la que ya tuvo, o la de esta corrida
        # (ver `fase_de_llave()` y `con_fase_previa()`)
        for h in out[desde:]:
            if fases or str(h.get('msg_id') or '') in guardadas:
                texto2, mid = fase_de_llave(h, fases, guardadas)
                if texto2:
                    h['texto'], h['fase_previa'] = texto2, mid
        time.sleep(0.05)
    if json.dumps(guardadas, sort_keys=True) != antes:
        try:
            guardar_fases(guardadas)
        except OSError as e:
            print('   ⚠️ no pude guardar las fases de las llaves: %s' % str(e)[:80])
    _guardar_ocr_llaves()
    # 🗄️ el texto de cada llave y cada edición, en privado (Dlx, 19/12/2026: «sí»): ver `pruebas_privadas.py`, que corre en el 2d
    try:
        import pruebas_privadas as _PP
        _PP.dejar_llaves(out)
    except ImportError:
        pass
    if releidas:
        print('   🔁 releí %d llave(s) incompleta(s) que ya no estaban entre los últimos mensajes de su canal' % len(releidas))
    return out, n_ch, n_msg


# ── la llave que es una imagen ─────────────────────────────────────────
# 🖼️ Dlx, 07/10/2026, con la plantilla de doble eliminación de PLEXKITS: *«ya deberías poder reconocer las imágenes,
# ¿no?»*. La IA que lee los afiches (`/avisos/ocr` del Worker, `anuncios.texto_de_imagen()`) la copia en el formato
# que este lector ya lee —las rondas, o las dos llaves con «MATCH N: A vs B», y el CAMPEÓN si se ve— y de ahí sigue
# como cualquier llave: los nombres se resuelven igual y lo que no se sabe va a ✅ Decidir.
# ⚠️ SÓLO EN UN CANAL DE LLAVES (el nombre dice «llave», «bracket» o «cuadro»), de las últimas 72 horas y unas pocas
# por corrida: el barrido mira todos los canales y no se le manda a la IA cada imagen del chat.
# ⚠️ Una por adjunto (`datos/ocr_llaves.json`): la llave que se edita cambiando la imagen se vuelve a leer.
OCR_LLAVES = os.path.join(BASE, 'datos', 'ocr_llaves.json')
OCR_LLAVES_TOPE = 4
#: 👯 `afiches`: los ya leídos de `datos/ocr_anuncios.json`, para las duplas con «X» (`duplas_de_afiches()`)
_OCR = {'mem': None, 'cuenta': [0], 'afiches': None}


def canal_de_llaves(nombre):
    n = unicodedata.normalize('NFKD', str(nombre or '')).lower()
    return bool(re.search(r'llave|bracket|cuadro', n))


#: 🐉 el adjunto que se llama como una llave: «Llaves_Matanza.jpg» (MATANZA DE DIOSES, Snake Rap)
_ARCHIVO_LLAVE = re.compile(r'llave|bracket|cuadro', re.I)
#: 🔴 el pronóstico que arma la página de Red Bull Batalla: se llama «rb-batalla-llave.png» y NO es una llave de la Liga
#: (13/10/2026). Alguien subió el suyo —«Final Nacional Colombia, 17 de octubre · MI CAMPEÓN: MARITHEA»— al canal de
#: llaves de URBF; por el «llave» del nombre se leyó como COMPE CHILL (#463) y cargó a dieciséis finalistas de Red Bull
#: Colombia —Coloso, Marithea, Fat N…— que no juegan en la Liga. Y como la IA lo leía distinto en cada corrida (ver
#: `anuncios.texto_de_imagen()`), la vitrina de Temporada se encogía y crecía cada media hora
_ARCHIVO_RED_BULL = re.compile(r'^rb[-_ ]?batalla', re.I)


def es_de_red_bull(m):
    """¿Trae `m` una imagen del generador de pronósticos de Red Bull Batalla? Ver `_ARCHIVO_RED_BULL`."""
    return any(_ARCHIVO_RED_BULL.match(a.get('filename') or '') for a in m.get('attachments') or [])


def adjunto_llave(m):
    """El adjunto de imagen que por su NOMBRE es una llave («Llaves_Matanza.jpg»), o `None`."""
    if es_de_red_bull(m):
        return None
    for a in m.get('attachments') or []:
        if (a.get('content_type') or '').startswith('image') and _ARCHIVO_LLAVE.search(a.get('filename') or ''):
            return a
    return None


def juntar_rondas(t):
    """🐉 Una ronda partida en dos mitades vuelve a ser una: «CUARTOS / 2 cruces / CUARTOS / 2 cruces» es la forma en que
    la IA copia una llave dibujada a los dos lados (MATANZA DE DIOSES), y así el lector no sabía quién pasó: el
    segundo «CUARTOS» parecía la ronda siguiente. Sólo el título repetido sin otro título en el medio."""
    out, ultimo = [], None
    for l in str(t or '').splitlines():
        mm = RONDA.search(l) if l.strip() and not nombres_de_linea(l) else None
        r = norm(mm.group(0)) if mm else None
        if r:
            if r == ultimo:
                continue
            ultimo = r
        out.append(l)
    return '\n'.join(out)


def llave_de_imagen(m, canal, cid=''):
    """El texto de la llave que es una imagen, ya traducido, o `''`. Ver arriba.

    🐉 TAMBIÉN POR EL NOMBRE DEL ARCHIVO (12/10/2026, Dlx: MATANZA DE DIOSES *«sí obviamente [cuenta]… tienen llave
    pero la mayoría está en imágenes»*). Snake Rap la publica en #matanza-de-dioses —sin «llave» en el nombre— con un
    anuncio largo y dos imágenes: «Formato_Matanza.jpg» y «Llaves_Matanza.jpg». Un adjunto que se llama como una llave
    se lee aunque el canal no lo diga y aunque el texto sea largo, y se lee ESE, no el primero."""
    try:
        import anuncios as A
    except Exception:                                    # noqa: BLE001
        return ''
    # tampoco por el canal: en un canal de llaves seguiría siendo el pronóstico de Red Bull
    if es_de_red_bull(m):
        return ''
    al = adjunto_llave(m)
    if al:
        m = dict(m, attachments=[al])
        try:
            import datetime as _dt
            t0 = _dt.datetime.fromisoformat(str(m.get('timestamp') or '').replace('Z', '+00:00'))
            if (_dt.datetime.now(_dt.timezone.utc) - t0).total_seconds() > A.OCR_HORAS * 3600:
                return ''
        except ValueError:
            return ''
    # 🔑 el canal de llaves que eligió su admin en el /setup cuenta como uno, aunque no se llame así
    elif not (canal_de_llaves(canal) or str(cid) in _SETUP_LL) or not A.pide_ocr(m):
        return ''
    if _OCR['mem'] is None:
        _OCR['mem'] = A._ocr_memoria(OCR_LLAVES)
    a = A.imagen_de(m) or {}
    t = A.texto_de_imagen(m, _OCR['mem'], _OCR['cuenta'], tipo='llave', tope=OCR_LLAVES_TOPE,
                          clave='%s:%s' % (m.get('id'), a.get('id') or ''))
    if not t:
        return ''
    # 👯 y las duplas que la IA copió como cruces, con las «X» de los afiches de esos días: ver `duplas_de_imagen()`
    return duplas_de_imagen(traducir(plano(juntar_rondas(sin_vacios(t)))), duplas_de_afiches(A, m.get('id')))


def sin_vacios(t):
    """La copia de la IA sin lo que todavía no se jugó ni lo copiado dos veces. Probado con la plantilla de PLEXKITS
    (07/10/2026), vacía y llena:
      · «MATCH 5: ? vs ?», «A vs ?» —el cruce que espera—, «CAMPEÓN: ?» y «MATCH 15:» sin nadie: la IA los escribe
        aunque se le pida que no, y un renglón con un solo nombre se pega con el de abajo (`unir_continuadas()`);
      · el MISMO MATCH DOS VECES: copió el 14 —la gran final, dibujada al lado de la llave de perdedores— adentro de
        perdedores y otra vez en la final. Vale el ÚLTIMO."""
    ls = [l for l in str(t or '').splitlines()
          if not re.search(r'(?:^|:|\bvs\.?)\s*\?+\s*(?:$|\bvs\b)', l, re.I) and not _MATCH_SOLO.match(l)]

    def num(l):
        m = _MATCH_NUM.match(l)
        return m.group(1) if m else None
    ult = {num(l): i for i, l in enumerate(ls) if num(l)}
    return '\n'.join(l for i, l in enumerate(ls) if not num(l) or ult[num(l)] == i)


# ── las duplas que la IA copió como cruces ─────────────────────────────
# 👯 DUO STYLE (DDS, 06/11/2026): 32 personas en 16 duplas, la llave en cinco imágenes, y no entró a ningún lado. El
# afiche escribe cada dupla en su casillero —«MARK X SEÑOR G»—, y como el pedido de la IA dice «copia cada cruce A vs
# B», la IA copió cada DUPLA como un cruce: «MARK vs SEÑOR G». Leída así, en cada «batalla» pasaban los dos, nadie
# ganaba nada y la llave daba cero filas. El pedido ya escribe «A + B vs C + D» (`OCR_PEDIDO_LLAVE` de `avisos.js`);
# esto es para cuando la IA no le hace caso, y para las imágenes ya leídas con el pedido de antes.
#
# ⚠️ CON DOS PRUEBAS, NO CON UNA (como `decidir.dos_nombres()`):
#   1. que pasen las dos en los cruces que tienen ronda siguiente —el mismo «A vs B» otra vez—, en dos o más, y cada una
#      saliendo de un cruce distinto de la ronda de antes: en una llave de 1 contra 1 la ronda siguiente es «el que ganó
#      acá contra el que ganó allá», nunca el mismo cruce;
#   2. y que un afiche de esos días escriba con «X» la mitad o más de las duplas de la primera ronda
#      (`datos/ocr_anuncios.json`: los BOMBOS de DUO STYLE traen las 16).
# Si una sola cosa no calza —un cruce que no estaba en la ronda de antes, dos que salen del mismo, un tercer puesto que
# no son las que perdieron las semis—, la llave queda como vino: la imagen de las 9:18 PM, con las semis copiadas tres
# veces, queda así.
#
# Medido sobre las cinco imágenes guardadas en `datos/ocr_llaves.json`: tres son llaves (la de las 6:58 PM es la
# plantilla con «1 vs 2» y la de las 7:42 PM tiene sólo los octavos). Con el código de antes, dos eventos «DUO STYLE»,
# 0 filas y 32 dudas (16 + 16, con `sin_sorteos_viejos()` aplicado como en `main()`; 51 sin él); ahora la de las 8:44 PM y la de las 10:45 PM se leen como duplas, y queda un evento con la más
# nueva (`llaves_a_entrada.sin_imagenes_viejas()`): 16 duplas, 14 batallas con ganador y la final LSD + JEIXDER 🆚
# CHASE + MCO, que la imagen no dice quién ganó.
#: de cuántos días antes de la llave se miran los afiches (el sorteo de DUO STYLE salió un día antes; las primeras
#: «DUPLA CONFIRMADA», tres)
DUPLAS_DIAS = 10
#: un cruce de la copia de la IA: «A vs B», con el «3:» de adelante si numeró los cruces
_CRUCE_IA = re.compile(r'^\s*(?:\d{1,2}\s*[:.)]\s+)?(.+?)\s*(?:🆚|\bvs\.?)\s*(.+?)\s*$', re.I)


def pares_con_x(textos):
    """Los pares «A X B» de unos afiches: `[(a, b)]`. La «X» sola en su renglón une el de arriba con el de abajo
    («OZu» / «X» / «HAVO», DUO STYLE). «8 X 8 - 3 ENTRADAS» no es una dupla: un lado sin letras no es nadie. ⚠️ Y tampoco
    uno con una cifra suelta pegada a la «X» (20/11/2026): el afiche FORMATO de DUO STYLE (1567992127894593638) escribe
    «SIEMPRE SERÁ 4 X 4 - 5 ENTRADAS», y los dos lados tienen letras —«SIEMPRE SERÁ 4» y «4 - 5 ENTRADAS»—. Hoy no hacía
    daño, porque un par sólo confirma cruces, pero era un formato leído como dupla."""
    out = []
    for t in textos:
        ls = [l.strip() for l in str(t or '').splitlines() if l.strip()]
        juntos, i = [], 0
        while i < len(ls):
            if ls[i].upper() == 'X' and juntos and i + 1 < len(ls):
                juntos[-1] += ' X ' + ls[i + 1]
                i += 2
                continue
            juntos.append(ls[i])
            i += 1
        for l in juntos:
            p = [x.strip() for x in _X_EQUIPO.split(l)]
            if (len(p) == 2 and all(re.search(r'[^\W\d_]', x) and len(x) <= 30 for x in p)
                    and not re.search(r'(?:^|\s)\d+$', p[0]) and not re.match(r'\d+(?:\s|$)', p[1])):
                out.append((p[0], p[1]))
    return out


def duplas_de_afiches(A, mid, dias=DUPLAS_DIAS):
    """Los pares «A X B» de los afiches ya leídos (`datos/ocr_anuncios.json`) publicados entre `dias` antes de la llave
    `mid` y uno después. De cualquier servidor: la memoria no guarda de cuál, y una dupla de otro no puede calzar con
    TODOS los cruces de esta llave."""
    try:
        t = _ms(mid)
    except (TypeError, ValueError):
        return []
    if _OCR.get('afiches') is None:
        try:
            _OCR['afiches'] = A._ocr_memoria(A.OCR)
        except Exception:                                # noqa: BLE001
            _OCR['afiches'] = {'msgs': {}}
    textos = []
    for k, v in (_OCR['afiches'].get('msgs') or {}).items():
        try:
            tk = _ms(str(k).split(':')[0])
        except ValueError:
            continue
        if t - dias * 86400000 <= tk <= t + 86400000:
            textos.append((v or {}).get('texto') or '')
    return pares_con_x(textos)


def _cruce_ia(s):
    """`(a, b)` si el renglón es un cruce de DOS nombres sueltos, o `None`. Un lado con `+`, `&`, `,` o `/` ya es un
    equipo: la IA hizo caso y no hay nada que juntar."""
    m = _CRUCE_IA.match(s)
    if not m or len(SEP.split(s)) != 2:
        return None
    a, b = m.group(1).strip(), m.group(2).strip()
    if not norm(a) or not norm(b) or re.search(r'[+&,/]', a + b):
        return None
    return a, b


def _podio_con_nombre(s):
    """¿Es `s` un renglón del podio con alguien escrito («CAMPEÓN: CHASE X MCO»)? «3ER PUESTO» solo es una ronda."""
    for rx in (CAMPEON, SUBCAMPEON, TERCERO):
        m = rx.search(s)
        if m and re.search(r'[^\W_]', m.group(1)):
            return m
    return None


def _duplas_ia(texto, pares=()):
    """`(texto con las duplas, por qué)` o `(None, por qué no)`. Ver arriba y `duplas_de_imagen()`."""
    antes, resto, rondas, orden, actual = [], [], {}, [], None
    for l in str(texto or '').split('\n'):
        s = l.strip()
        if not s:
            continue
        if _podio_con_nombre(s):
            resto.append(s)
            continue
        c = _cruce_ia(s)
        if c:
            if actual is None:
                return None, 'un cruce antes de la primera ronda'
            rondas[actual].append(c)
            continue
        if nombres_de_linea(s):
            return None, 'un renglón que no es «A vs B»: %s' % s[:40]
        m = RONDA.search(s)
        if m:
            r = re.sub(r'\s+', ' ', m.group(1).upper())
            r = ALIAS.get(r, r)
            if r not in ESCALERA and r != 'TERCER LUGAR':
                return None, 'una ronda que no es de eliminación directa: %s' % r
            actual = r
            if r not in rondas:
                rondas[r] = []
                orden.append(r)
            continue
        (antes if actual is None else resto).append(s)
    escalera = [r for r in ESCALERA if rondas.get(r)]
    if not escalera:
        return None, 'sin cruces'
    i0 = ESCALERA.index(escalera[0])
    if escalera != list(ESCALERA[i0:i0 + len(escalera)]):
        return None, 'falta una ronda en el medio'

    def k(c):
        return frozenset((norm(c[0]), norm(c[1])))
    for cs in rondas.values():
        if any(len(k(c)) < 2 for c in cs) or len({k(c) for c in cs}) < len(cs):
            return None, 'un cruce repetido, o con la misma persona de los dos lados'
    if len(rondas[escalera[0]]) % 2:
        return None, 'en la primera ronda queda una dupla sin rival'
    # el lugar de cada dupla en su ronda: en la primera, el orden en que vienen; después, el del cruce que ganó
    lugar = {escalera[0]: list(range(len(rondas[escalera[0]])))}
    pasan = 0
    for a, b in zip(escalera, escalera[1:]):
        pos = {k(c): i for i, c in enumerate(rondas[a])}
        ls = []
        for c in rondas[b]:
            if k(c) not in pos:
                return None, 'en %s hay un cruce que no estaba en %s' % (b.lower(), a.lower())
            ls.append(lugar[a][pos[k(c)]] // 2)
        if len(set(ls)) < len(ls):
            return None, 'dos de %s salen del mismo cruce de %s' % (b.lower(), a.lower())
        lugar[b] = ls
        pasan += len(ls)
    if len(rondas.get('FINAL') or ()) > 2:
        return None, 'una final de más de dos'
    ter = rondas.get('TERCER LUGAR') or []
    if ter:
        sem = {k(c) for c in rondas.get('SEMIFINALES') or ()}
        fin = {k(c) for c in rondas.get('FINAL') or ()}
        if len(ter) > 2 or any(k(c) not in sem or k(c) in fin for c in ter):
            return None, 'el tercer puesto no son las dos que perdieron las semis'

    def con_x(c):
        return any(_mismos_integrantes('%s + %s' % c, '%s + %s' % p, corte=0.8) for p in pares)
    primera = rondas[escalera[0]]
    n_x = sum(1 for c in primera if con_x(c))
    if pasan < 2 or 2 * n_x < len(primera):
        return None, 'sin las dos pruebas: pasan las dos en %d cruce(s), %d de %d con «X» en un afiche' % (
            pasan, n_x, len(primera))
    por = 'pasan las dos en %d cruce(s), y %d de %d duplas están escritas con «X» en un afiche' % (
        pasan, n_x, len(primera))
    # cada dupla, como la escribió la primera ronda en que aparece: la IA la copia distinto de una ronda a otra
    # («SEÑOR G» y «SEÑORG») y el lector no tiene por qué adivinar que son la misma
    nombre = {}
    for r in orden:
        for c in rondas[r]:
            nombre.setdefault(k(c), '%s + %s' % c)
    out = list(antes)
    for r in orden:
        # ⚠️ la ronda que todavía no se jugó queda con su título, como vino: con la primera ronda sola, son los títulos
        # de las que faltan los que hacen que la imagen siga siendo una llave (`es_llave()`)
        out.append(r)
        cs = rondas[r]
        if not cs:
            continue
        if r == 'TERCER LUGAR':
            bats = [tuple(cs)] if len(cs) == 2 else []
        else:
            en = dict(zip(lugar[r], cs))
            # la que todavía espera rival no es un cruce: es el «A vs ?» que `sin_vacios()` ya saca
            bats = [(en[j], en[j + 1]) for j in range(0, max(en) + 1, 2) if j in en and j + 1 in en]
        out += ['%s 🆚 %s' % (nombre[k(x)], nombre[k(y)]) for x, y in bats]
    for s in resto:
        m = _podio_con_nombre(s)
        if m:
            q = [x for x in re.split(r'\s+(?:[xX]|vs\.?|y|Y)\s+|\s*[+&]\s*', m.group(1).strip()) if norm(x)]
            kk = frozenset(norm(x) for x in q)
            out.append(s[:m.start(1)] + nombre[kk] if len(q) == 2 and kk in nombre else s)
        elif not re.search(r'CAMPE[OÓ]N', s, re.I):
            # «No hay información sobre el ganador, por lo que no se puede escribir el renglón de CAMPEÓN.» (la IA, en
            # la segunda imagen de DUO STYLE) no es un podio: leída como uno, ningún cruce coincidía con su campeón
            out.append(s)
    return '\n'.join(out), por


def duplas_de_imagen(texto, pares=()):
    """La copia de una llave en imagen con las duplas juntas —«LSD + JEIXDER 🆚 REPLISAN + FECHA»—, si las dos pruebas
    de arriba lo dicen; si no, el mismo texto. `pares` son los «A X B» de los afiches (`duplas_de_afiches()`)."""
    nuevo, _por = _duplas_ia(texto, pares)
    return nuevo if nuevo is not None else texto


#: 👯 LO QUE LA IA DEVOLVIÓ DE VERDAD de tres de las cinco imágenes de DUO STYLE (`datos/ocr_llaves.json`, que se borra a
#: los 30 días), por mensaje: la última (10:45 PM ET), la que salió con las semis copiadas tres veces (9:18 PM) y la de
#: los octavos y los cuartos, con los cruces numerados (8:44 PM). Para los `_self_check()` de acá y de
#: `llaves_a_entrada.py`
DUO_STYLE_IA = {
    '1568471424459345951': (
        'DUO STYLE\nOCTAVOS\nLSD vs JEIXDER\nREPLISAN vs FECHA\nMARK vs SEÑOR G\nNXUS vs TAYO\nABRAHAM vs NRE\n'
        'DIOS vs RAIBLES\nSILENCE vs KOCHI\nOZU vs HAVO\nOCTAVOS\nTOBALSILLO vs NUMBER\nBOOTRAX vs ANTORCHA\n'
        'SADIK vs SOL\nBLACK DIWON vs CARLOS\nCRISZJ vs CAQUINA\nDANU vs VILCA\nCHASE vs MCO\nELIOT vs CHOP\nCUARTOS\n'
        'LSD vs JEIXDER\nMARK vs SEÑOR G\nABRAHAM vs NRE\nSILENCE vs KOCHI\nCUARTOS\nBOOTRAX vs ANTORCHA\nSADIK vs SOL\n'
        'CRISZJ vs CAQUINA\nCHASE vs MCO\nSEMIFINAL\nLSD vs JEIXDER\nABRAHAM vs NRE\nSEMIFINAL\nSADIK vs SOL\n'
        'CHASE vs MCO\nFINAL\nLSD vs JEIXDER\nCHASE vs MCO\n3ER PUESTO\nABRAHAM vs NRE\nSADIK vs SOL'),
    '1568449521074311238': (
        'Duo Style\nOCTAVOS\nLSD vs JEIXDER\nREPLUSAN vs FECHA\nMARK vs SEÑOR G\nNXUS vs TAYO\nABRAHAM vs NRE\n'
        'DIOS vs RAUBLES\nSILENCE vs KOCHI\nOZU vs HAVO\nCUARTOS\nLSD vs JEIXDER\nMARK vs SEÑORG\nABRAHAM vs NRE\n'
        'SILENCE vs KOCHI\nSEMIFINAL\nLSD vs JEIXDER \nFINAL \n? vs ?\nSEMIFINAL\nBOOTRAX vs ANTORCHA\nSADIK vs SOL\n'
        'CRISZJ vs CAQUINA\nDANU vs VILCA\nCHASE vs MCO\nTOBALSILLO vs NUMBER\nSADIK vs SOL\nBLACKDMAN vs CARLOS\n'
        'CRISZJ vs CAQUINA\nCHASE vs MCO\nELIOT vs CHOP\nCUARTOS \n? vs ?\n? vs ?\n? vs ?\n? vs ?'),
    '1568440861061287986': (
        'DUO STYLE\nOCTAVOS\n1: LSD vs JEIXDER\n2: REPLISAN vs FECHA\n3: MARK vs SEÑOR G\n4: NXUS vs TAYO\n'
        '5: ABRAHAM vs NRE\n6: DIOS vs RAUBLES\n7: SILENCE vs KOCHI\n8: OZU vs HAVO\nCUARTOS\nLSD vs JEIXDER\n'
        'MARK vs SEÑOR G\nABRAHAM vs NRE\nSILENCE vs KOCHI\nSEMIFINAL\n?\nFINAL\n?\n3ER PUESTO \n?\nOCTAVOS\n'
        '9: TOBALSILLO vs NUMBER\n10: BOOTRAX vs ANTORCHA\n11: SADIK vs SOL\n12: BLACK DMON vs CARLOS\n'
        '13: CRISZJ vs CAQUINA\n14: DANU vs VILCA\n15: CHASE vs MCO\n16: ELIOT vs CHOP\nCUARTOS\nBOOTRAX vs ANTORCHA\n'
        'SADIK vs SOL\nCRISZJ vs CAQUINA\nCHASE vs MCO\nSEMIFINAL \n?'),
}
#: y dos afiches de esos días (`datos/ocr_anuncios.json`): los BOMBOS (1568023754892771419, 05/11) y una «DUPLA
#: CONFIRMADA» con la «X» en su propio renglón (1567298411437494393, 03/11), más el del formato (recortado), que no
#: trae duplas
DUO_STYLE_AFICHES = (
    'DUO STYLE\n2023 FREESTYLE BATTLE\n\nBOMBOS\nLA JAULA\n\nBOMBO 1\nCRISZJ X CAQUIÑA\nMARK X SEÑOR G\nSADIK X SOL\n'
    'ABRAHAM X NXRE\nBLACK DMON X CARLOS\nELIOT X CHOP\nCHASE X MCO\nTOBALSILLO X NUMBER\n\nBOMBO 2\nDIOS X RAIBLES\n'
    'BOOTRAX X ANTORCHA\nDANU X VILCA\nSILENCE X KOCHI\nNXUS X TAYO\nREPLISAN X FECHA\nOZU X HAVO\nLSD X JEIXDER\n\n'
    '¡CONOCE LOS BOMBOS!\nDUO STYLE 5',
    'DUO STYLE\n\nOZu \nX \nHAVO\n\nDUPLA \nCONFIRMADA\n\n6 DE NOVIEMBRE 7 PM \nDISCORD STYLE',
    'DUO\nSTYLE\n1VS1 FREESTYLE BATTLE\n\nFORMATO\n\nOCTAVOS          CUARTOS\n8 X 8 - 3 ENTRADAS          MINUTOS IDA Y '
    'VUELTA\nPOR EQUIPO CON TEMÁTICA\n4 X 4 - 4 ENTRADAS          1 VS 1')


_MATCH_PAL = r'(?:MATCH|PARTIDA|PARTIDO|COMBATE|ENFRENTAMIENTO|CRUCE|GAME)'
_MATCH_NUM = re.compile(r'^[ \t>*_▪️•·-]*' + _MATCH_PAL + r'[ \t]*#?[ \t]*(\d{1,3})\b', re.I)
_MATCH_SOLO = re.compile(r'^[ \t>*_▪️•·-]*' + _MATCH_PAL + r'[ \t]*#?[ \t]*\d{1,3}[ \t]*[:.)\-–—]?[ \t]*$', re.I)


def _guardar_ocr_llaves():
    mem = _OCR['mem']
    if not mem or not mem.get('cambio'):
        return
    try:
        import anuncios as A
        A._ocr_guardar(mem, OCR_LLAVES, 'Las llaves que son una imagen, leídas por la IA de Cloudflare (/avisos/ocr del '
                                       'Worker, tipo llave), por mensaje y adjunto: así cada una se lee una sola vez. '
                                       'Lo escribe bot/escuchar.py. Dlx, 07/10/2026.')
        mem['cambio'] = False
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude guardar las llaves leídas de imágenes: %s' % str(e)[:80])


def escuchar(s, forzar=None, por_canal=25):
    """Un barrido eligiendo la cadencia, con la memoria al dia.

    Devuelve `(llaves, info)`, con `info` = {completo, canales, mensajes}.
    Es **lo que hay que llamar**: `barrer()` no elige cadencia ni recuerda
    nada, y quien la use directo se queda con el barrido completo para
    siempre.

    ⚠️ SIN MEMORIA, COMPLETO. Un clone limpio no tiene a quien dirigirse,
    asi que el dirigido miraria **cero canales** y contestaria «ninguna
    llave» sin haber mirado. Degradar al barrido caro cuesta 48 s; la
    otra rama cuesta no enterarse.
    """
    mem = conocidos()
    # ⚠️ `BARRIDO_COMPLETO`: el ciclo a mano con `completo`, para cuando
    # se suma un servidor (ver `ciclo.yml`). Sin esto sus canales se
    # descubren recién en el barrido completo de las 20 h.
    if forzar is None and os.environ.get('BARRIDO_COMPLETO') == 'true':
        forzar = True
    completo = toca_completo(mem) if forzar is None else bool(forzar)
    if not mem.get('canales'):
        completo = True

    # 🔴 UN SERVIDOR NUEVO NO PUEDE ESPERAR AL BARRIDO DE LAS 20 H. El
    # dirigido mira los canales donde YA hubo llaves, así que los de un
    # servidor que se acaba de sumar no existen para él: Snake Rap agregó
    # el bot el 24/09/2026 y sus llaves habrían entrado recién al día
    # siguiente — o cuando alguien se acordara de correr el ciclo con
    # `completo`. Un sistema que se mantiene solo no puede depender de
    # que alguien avise.
    #
    # ⚠️ CUESTA UN REQUEST POR CORRIDA: la lista de servidores, que el
    # barrido completo ya pedía igual. Se compara contra la de la
    # memoria y, si aparece uno, esta corrida barre todo.
    #
    # ⚠️ SIN LISTA EN LA MEMORIA NO HAY «NUEVO»: la primera corrida la
    # anota y sigue. Si no, el primer arranque barrería todo por
    # servidores que ya se conocían — y un clone limpio ya barre todo
    # por la regla de arriba.
    guilds = _guilds(s)
    nuevos = []
    if guilds is not None and mem.get('guilds') is not None:
        nuevos = [g['name'] for g in guilds if g['id'] not in mem['guilds']]
        if nuevos and forzar is None:
            completo = True
    # 📜 hondo sólo en el barrido completo: es el que descubre los canales de un servidor recién sumado
    hon = hondos() if completo else set()
    if hon:
        print('   📜 leo hondo (%d mensajes por canal) %d servidor(es) recién sumado(s)' % (HONDO, len(hon)))
    # 🔑 los canales de llaves elegidos en el /setup (21/11/2026): en el dirigido se suman a los conocidos (la memoria
    # manda con su nombre), y en el completo entran aunque el filtro de staff los saque. Ver `llaves_del_setup()`
    # ⚠️ validados contra Discord y contra `categorias_fuera()` (`validar_llaves_setup()`), y anotados en la memoria
    # (`setup_ll`): de ahí los lee el bot en vivo (`subir_datos._canales_llaves()`)
    extra = llaves_del_setup(mem.get('guilds') or {})
    extra = validar_llaves_setup(s, extra, mem.get('setup_ll')) if extra else {}
    mem['setup_ll'] = extra
    _SETUP_LL.clear()
    _SETUP_LL.update(extra)
    out, n_ch, n_msg = barrer(s, por_canal=por_canal,
                              solo=None if completo else dict(extra, **mem['canales']),
                              guilds=guilds, hondo=hon, extra=extra)
    # 📋 las que alguien copió de un servidor donde el bot no está (`datos/llaves_copiadas.json`): sin ese archivo, nada
    try:
        import llaves_copiadas
        out += llaves_copiadas.hallazgos({h['msg_id'] for h in out})
    except Exception as e:                               # noqa: BLE001 — una copia mala no frena a las de verdad
        print('   ⚠️ las llaves copiadas: %s' % type(e).__name__)
    # ⚠️ SE ANOTA LA LISTA DE HOY, también si se fue alguno: si el bot
    # sale de un servidor y vuelve, vuelve a ser nuevo.
    if guilds is not None:
        mem['guilds'] = {g['id']: g['name'] for g in guilds}
    for h in out:
        mem.setdefault('canales', {})[h['canal_id']] = {
            'servidor': h['servidor'], 'guild': h['guild'],
            'canal': h['canal']}
    if completo:
        mem['ultimo_completo'] = datetime.datetime.now(
            datetime.timezone.utc).isoformat(timespec='seconds')
    # 🔑 Y LOS 5 VIDAS DE #VEREDICTOS, que no son llaves: ver `vidas()`. Van
    # DESPUÉS de anotar los canales de llaves, para no mezclar las dos
    # memorias. ⚠️ Nunca frenan a las llaves: si Discord no contesta, esta
    # corrida no trae vidas y la que viene sí.
    n_vidas = 0
    try:
        vs = vidas(s, mem, guilds, completo)
        out += vs
        n_vidas = len(vs)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude leer los veredictos (%s)' % str(e)[:80])
    _guardar_conocidos(mem)
    # ⚠️ las batallas de #veredictos viajan también en `info`: quien guarda esta lectura (`comparar_lector.py`) y la
    # repite sin pasar por `vidas()` tiene que tenerlas igual. Ver `ganador_por_veredicto()`
    return out, {'completo': completo, 'canales': n_ch, 'mensajes': n_msg,
                 'nuevos': nuevos, 'vidas': n_vidas, 'ver_batallas': list(_VER_BATALLAS[0]),
                 'ver_llaves': list(_VER_LLAVES[0])}


# ── los 5 vidas de #veredictos ─────────────────────────────────────────
#
# 🔑 Dlx, 28/09/2026: «SNAKE ARENA es formato TIPO 5 VIDAS… en veredictos
# está todo lo que pasó», y a cómo cargarlos, «A y b»: que el ciclo los
# cargue solo (A) y que aparezcan en ✅ Decidir para confirmarlos (B).
#
# Snake Rap no publica una llave: juega en #veredictos, con un título por
# batalla (`# 🇦🇷 DELUXE 🆚 FAZER 🇦🇷`) y un mensaje por juez con el nombre
# que vota. `veredictos()` arma las batallas —gana la mayoría— con LAS
# MISMAS REGLAS que `bot/paginas/llave_vivo.js`, que ya las dibujaba en vivo;
# el contrato está en `bot/llaves_casos.json` (`veredictos`).

#: el canal donde se juegan: el mismo patrón que el vigía (`avisos.js`)
#: 🔴 Y NO SÓLO «VEREDICTOS» (02/10/2026): FFA juega en `✦🗳️︱votaciones` y FFS en `VOTACIONES` y `RESULTADOS`, y el bot no
#: los miraba —la llave verdadera de la DOS GENERACIONES VOL 2 estaba ahí—. Dlx: *«cuando hay eventos en vivo en X
#: servidor, tienes que estar atento a los canales de eventos también, respectivamente»*. ⚠️ Las «postulaciones» no: en
#: Urban y FFS, `Resultados-Postulaciones` es quién entra al staff
VEREDICTOS = re.compile(r'veredict|votaci|resultad', re.I)
NO_VEREDICTOS = re.compile(r'postulaci', re.I)
#: la versión del patrón: si cambia, la memoria de canales se vuelve a buscar sin esperar al barrido completo
#: 3 (12/10/2026): las categorías de LIGA de Urban, DDF y Snake Rap pasaron a `categorias_fuera`
VEREDICTOS_V = 3
STAFF = re.compile(r'staff|moderat|admin|organiz', re.I)  # 🏛️ y «organiz»: el canal «organizar-eventos» de la ACADEMIA (04/10/2026) es del staff y dice «eventos»
#: minutos sin mensajes que parten dos tandas (`TANDA_MS` de la página)
TANDA_MIN = 45
#: las vidas de cada uno: el formato que Dlx describió
N_VIDAS = 5
#: qué parte de las batallas seguidas tiene que compartir a alguien para ser un formato de vidas: ver `_vidas_de_tanda()`
VIDAS_SIGUE = 0.6
#: cuántas horas hacia atrás se leen, y cuántos mensajes como mucho
VER_HORAS = 36
VER_TOPE = 300
#: cuántos días se guardan en `datos/veredictos.json`. ⚠️ Mientras el
#: evento está guardado, su batalla sin ganador sigue en la lista del
#: lector; cuando sale, `pendientes._resuelto_ya()` cierra la pregunta. Tres
#: semanas le dan tiempo a Dlx; una pregunta más vieja ya no se contesta.
#: ⚠️ ESO ES SÓLO PARA EL 5 VIDAS (19/11/2026): una batalla de una llave ya no
#: se cierra por faltar de la lista, sino con una prueba de quién ganó, y la de
#: dieciseisavos, octavos o cuartos la cierra R25 a los 28 días (Dlx).
VER_DIAS = 21
VER_MEMORIA = os.path.join(BASE, 'datos', 'veredictos.json')
_EPOCA_DISCORD = 1420070400000


def _lineas(t):
    return str(t or '').splitlines()


# 🔁 LA RÉPLICA ESCRITA COMO TÍTULO DE BATALLA NO ES OTRA PERSONA (19/11/2026). RANKED 2 (#632, FDS, 13/11) votó en
# #veredictos `## RAIZER VS DIOS VS 4´C` y, ocho segundos después, `# REPLICA : RAIZER VS DIOS`: el lado se leía
# «REPLICA : RAIZER», una persona que no existe. Esa llave abrió una pregunta de identidad que el ciclo contestó solo
# —quedó el alias basura «replicaraizer» en `datos/akas.json`, que NO se toca: un nombre ya guardado no se toca—, se
# cargó con un cuarto de más («Dios vs REPLICA : RAIZER») y contó un participante de más. En `datos/jurados.json`, 5 de
# 590 batallas tienen un lado así —VILCA y Pichu del 26/10, RAIZER del 13/11, MATO y ARTEZZY del 14/11— y esos votos no
# cruzan con la llave. Es el mismo `REPLICA: MATO VS LRS` de FDS y el `Mcnadie vs Pichu (réplica)` de DDF.
# ⚠️ Sólo la palabra sola —«RÉPLICA:» al principio, «(réplica)» en cualquier lado—: «REPLICAS» o «JUANPA SE LA LLEVA
# SIN RÉPLICA» no son la marca. Ver `_sin_replica()`.
REPLICA_ANTES = re.compile(r'^([\s#*_~>|`]*)r[eé]plica(?![^\W_])\s*[:：\-–—]*\s*', re.I)
REPLICA_ENTRE = re.compile(r'\s*\(\s*r[eé]plica\s*\)', re.I)


def _sin_replica(l):
    """`(renglón sin la marca de réplica, si la tenía)`: `# REPLICA : RAIZER VS DIOS` -> `('# RAIZER VS DIOS', True)`.
    Ver `REPLICA_ANTES`. Sirve igual para un lado suelto (`REPLICA : RAIZER` -> `RAIZER`)."""
    s = str(l or '')
    x = REPLICA_ENTRE.sub('', REPLICA_ANTES.sub(r'\1', s, count=1))
    return x, x != s


def _renglon_batalla(l):
    """El renglón de un título de #veredictos listo para `nombres_de_linea()`: sin el `#` y sin la marca de réplica."""
    return _sin_replica(re.sub(r'^\s*#+\s*', '', l))[0]


def _titulo_batalla(t):
    """`[A, B]` si el mensaje es el título de una batalla, o `None`.

    🔁 La réplica (`# REPLICA : RAIZER VS DIOS`, RANKED 2, #632) es la misma pareja, no alguien llamado «REPLICA :
    RAIZER»: ver `REPLICA_ANTES`. ⚠️ Y SIGUE SIENDO SU PROPIA BATALLA: la funde `_vidas_de_tanda()`, que ya pone
    «réplica» a la de antes cuando la de después es la misma pareja, y `subir_web._replicas()` cuenta las réplicas
    justamente así, la misma pareja votada dos veces seguidas. En la llave como se jugó sí se funde: ver
    `llaves_de_veredictos()`."""
    for l in _lineas(t):
        ns = nombres_de_linea(_renglon_batalla(l))
        if len(ns) == 2:
            return [_sin_marcas(x) for x in ns]
    return None


#: 🫲 / 🫱: el voto con la MANO de la ACADEMIA (04/10/2026). La mano señala al que gana: 🫲 al de la
#: izquierda del título, 🫱 al de la derecha —y lo mismo 👈 y 👉—. ❌ es la réplica: no es un voto
MANO_IZQ, MANO_DER = '\U0001FAF2\U0001F448', '\U0001FAF1\U0001F449'
#: el tono de piel y el selector de variante que acompañan a la mano
_TONO = re.compile('[\U0001F3FB-\U0001F3FF\uFE0F]')


def _voto_de(t):
    """El voto de un juez: un renglón con un solo nombre (`**FAZER 🇦🇷**`,
    `# ***DELUXE***`), normalizado. `''` si no es eso. Una mano sola es
    `'<izq>'` o `'<der>'`: ver `MANO_IZQ`."""
    ls = [x.strip() for x in _lineas(t) if x.strip()]
    if len(ls) != 1:
        return ''
    mano = _TONO.sub('', re.sub(r'^#+\s*', '', ls[0])).strip()
    if len(mano) == 1 and mano in MANO_IZQ + MANO_DER:
        return '<izq>' if mano in MANO_IZQ else '<der>'
    # 🏳️ EL VOTO QUE ES SÓLO LA BANDERA DEL GANADOR (URBF, IDS V.3, 09/11/2026: `# NAIN 🇦🇷 🆚 🇻🇪 NUMBER` y abajo
    # `🇦🇷`, la noche entera; LKR igual). `norm()` borra las banderas, así que no votaba nadie: de esa noche entró una
    # batalla. Cuenta en `_tandas()` sólo si la bandera está en UN lado del título
    b = re.fullmatch(r'[\s*_~|>]*([\U0001F1E6-\U0001F1FF]{2})[\s*_~|]*', mano)
    if b:
        return '<bandera>' + b.group(1)
    return norm(MARCAS.sub('', re.sub(r'^#+\s*', '', ls[0])))


#: 🧾 la versión del lector de votos, en cada batalla que se guarda (`lec`): sólo las de ésta sirven para contradecir a una
#: llave (`veredicto_fuerte()`). Las guardadas antes no contaban las tarjetas de puntaje ni las réplicas
VER_LECTOR = 2
_REPLICA_SOLA = re.compile(r'(?:\d+\w{0,2})?replicas?(?:x?\d+)?')
_TARJETA_NO = re.compile(r'ptb\s+oficial|clasificad|tabla\b', re.I)
_TARJETA_DICE = re.compile(r'(?<![^\W_])(?:veredicto|ganadora?|gana|pasa)(?![^\W_])\W*(.*)', re.I)


def _mal_escrito(v, na, nb):
    """✍️ `'a'` o `'b'` si el voto `v` es el nombre de uno de los dos escrito a las apuradas, o `''`.

    La réplica CRISZJ vs ABRAHAM (FDS, 04/10/2026) tuvo «Crizj» y «Cris»: no votaban, y quedó 1–0 para Abraham cuando
    ganó Criszj 2–1. ⚠️ Sólo hay dos respuestas posibles y tiene que parecerse a una y NO a la otra: no sirve para saber
    quién es alguien."""
    if min(len(v), len(na), len(nb)) >= 4:
        pa, pb = (n.startswith(v) or v.startswith(n) for n in (na, nb))
        if pa != pb:
            return 'a' if pa else 'b'
    return _cual_de_dos(v, na, nb) or '' if len(v) >= 4 else ''


def _es_replica_sola(t):
    """¿El mensaje es sólo «RÉPLICA» (`# RÉPLICA X2`, `🇦🇷 REPLICA 🇨🇴`)? Es lo que votó ese juez: todavía no gana nadie."""
    return bool(_REPLICA_SOLA.fullmatch(norm(MARCAS.sub('', re.sub(r'<a?:\w+:\d+>', '', str(t or ''))))))


def _voto_de_tarjeta(t, a, b):
    """🧾 EL VOTO CON PUNTAJE: `'a'`, `'b'`, `'r'` (réplica) o `''`.

    🔴 Medido el 26/12/2026 en los 24 canales de veredictos: 608 votos de la T1 eran un nombre solo y 261 una tarjeta que
    no contaba nadie: `LAST: 57 / ANDY: 42 / # LAST`, `> AGUS - 1.5/2/2/2 🟢 … VEREDICTO - AGUS`, `ZIARKI 2 PTS MATS 4,5
    PTS`. En SNAKE INSIGNIA (#496) FAZER vs AGUS quedó «FAZER 1–0» y habían votado 2–1 por AGUS.

    Manda lo que el juez ESCRIBE (`GANADOR: X`, `VEREDICTO - RÉPLICA`, el nombre solo en un renglón); si no escribe nada,
    el puntaje más alto, y empatados es réplica. ⚠️ Si lo escrito y el puntaje dicen cosas distintas, no vota: no se
    elige. El «PTB OFICIAL» y las tablas suman a todos los jueces: no son el voto de uno."""
    s = re.sub(r'<a?:\w+:\d+>|<[@#][^>]*>', ' ', str(t or ''))
    na, nb = norm(a), norm(b)
    if _TARJETA_NO.search(s) or not na or not nb or na in nb or nb in na:
        return ''

    def quien(x):
        tok, nx = [norm(w) for w in re.split(r'[^\w]+', x) if norm(w)], norm(x)
        return {l for l, n in (('a', na), ('b', nb))
                if n in tok or (len(n) > 2 and n in nx) or any(len(w) > 3 and n.startswith(w) for w in tok)}

    def numero(x):
        """El puntaje de un renglón: el total después del último `=`, la suma de `1.5/2/2`, o el único número."""
        x = re.sub(r'(\d)\s*(?:pts?|ptos?|ptb|puntos?)(?![^\W_])', r'\1 ', x, flags=re.I)
        x = re.sub(r'[^\W\d_]\w*|\w*[^\W\d_]', ' ', x)
        if '=' in x:
            x = x.rsplit('=', 1)[1]
        elif re.search(r'\+\s*\d', x):
            return None
        ns = [float(n.replace(',', '.')) for n in re.findall(r'\d+(?:[.,]\d+)?', x)]
        return sum(ns) if ns and (len(ns) == 1 or '/' in x) else None

    dice, puntos = set(), {'a': set(), 'b': set()}
    ls = [x.strip() for x in s.splitlines() if x.strip()]
    for i, l in enumerate(ls):
        if _es_replica_sola(l):
            dice.add('r')
            continue
        m = _TARJETA_DICE.search(l)
        if m:
            resto = m.group(1) if norm(m.group(1)) else (ls[i + 1] if i + 1 < len(ls) and not re.search(r'\d', ls[i + 1]) else '')
            q = quien(resto)
            if re.search(r'r[eé]plica', resto, re.I):
                dice.add('r')
            elif len(q) == 1:
                dice |= q
            continue
        q = quien(l)
        if len(q) == 2:
            # los dos en un renglón, y cada uno con su número atrás: `# MARCOS 3 PTS✅  MOTERA 2 PTS❌`
            par = re.fullmatch(r'\W*([^\d]*?\w*?)\W+(\d+(?:[.,]\d+)?)(\D+?)(\d+(?:[.,]\d+)?)(\D*)', l)
            q1, q2 = (quien(par.group(1)), quien(par.group(3))) if par else (set(), set())
            if len(q1) == 1 and len(q2) == 1 and q1 != q2:
                puntos[q1.pop()].add(float(par.group(2).replace(',', '.')))
                puntos[q2.pop()].add(float(par.group(4).replace(',', '.')))
        elif len(q) == 1:
            k = next(iter(q))
            n = numero(l)
            if n is not None:
                puntos[k].add(n)
            elif norm(l) == (na if k == 'a' else nb):
                dice.add(k)
    pun = ''
    if len(puntos['a']) == 1 and len(puntos['b']) == 1:
        pa, pb = next(iter(puntos['a'])), next(iter(puntos['b']))
        pun = 'a' if pa > pb else 'b' if pb > pa else 'r'
    if len(dice) > 1:
        # los dos nombres solos en su renglón son los títulos de la tarjeta (`LAST` / `57` / `ANDY` / `42`), no un voto
        return ''
    d = next(iter(dice), '')
    if d in ('a', 'b') and pun in ('a', 'b') and d != pun:
        return ''
    return d or pun


#: 🖼️ los votos que son una imagen se le piden a la IA SÓLO en la corrida de verdad (`llaves_a_entrada --aplicar`
#: lo prende); el simulacro y comparar_lector usan lo que ya se leyó. Y como mucho estos por corrida
OCR_VOTOS = [False]
OCR_VOTOS_TOPE = 6
_OCR_VOTOS_CUENTA = [0]


def _voto_de_imagen(m, a, b):
    """🖼️ EL JUEZ QUE VOTA CON UNA IMAGEN (Dlx, 12/10/2026: «Si estaría perfecto»). Un 5 vidas de Snake Rap quedó
    1–1 porque un voto era una captura, y la batalla se iba a ✅ Decidir. La IA copia el texto de la imagen —la misma
    lectura que los afiches, `anuncios.texto_de_imagen()`— y es un voto si nombra a UNO SOLO de los dos. Una imagen
    sin nombres (un GIF, un sticker) no vota. Devuelve lo mismo que `_voto_de()`: el nombre normalizado, o `''`."""
    im = m.get('img') or {}
    if not im.get('url'):
        return ''
    try:
        import anuncios as A
    except Exception:                                    # noqa: BLE001
        return ''
    if _OCR['mem'] is None:
        _OCR['mem'] = A._ocr_memoria(OCR_LLAVES)
    clave = 'voto:%s:%s' % (m.get('id'), im.get('id'))
    if clave in _OCR['mem']['msgs']:
        texto = _OCR['mem']['msgs'][clave].get('texto') or ''
    elif OCR_VOTOS[0]:
        falso = {'id': m.get('id'), 'content': '', 'attachments': [{
            'id': im.get('id'), 'content_type': 'image/jpeg', 'url': im['url'], 'proxy_url': im['url'],
            'width': im.get('w') or 1, 'height': im.get('h') or 1}]}
        texto = A.texto_de_imagen(falso, _OCR['mem'], _OCR_VOTOS_CUENTA, tope=OCR_VOTOS_TOPE, clave=clave)
    else:
        return ''
    t = norm(texto)
    na, nb = norm(a), norm(b)
    ea, eb = len(na) > 2 and na in t, len(nb) > 2 and nb in t
    return (na if ea else nb) if ea != eb else ''


def _clave_par(a, b):
    return '|'.join(sorted([norm(a), norm(b)]))


def _vidas_de_tanda(T, n_vidas=N_VIDAS):
    """La tanda como un evento de vidas, o `None` si no lo es.

    ⚠️ LA MISMA PAREJA, NO SEGUIDA, ES LO QUE LO DELATA: en una llave una
    pareja no se repite (salvo la réplica, que va seguida); en un formato de
    vidas el que gana se queda y vuelve a cruzarse con todos.

    ⚠️ Lo que el texto no dice no se inventa: un juez que vota con una
    imagen no cuenta, y un empate queda sin ganador. Como el que gana SE
    QUEDA, el empate lo desempata la batalla de después: el que sigue
    peleando es el que ganó (y si la de después es la misma pareja, fue una
    réplica).
    """
    bs = T['bs']
    if len(bs) < 3:
        return None
    gente, pares, es_vidas = set(), {}, False
    for i, x in enumerate(bs):
        gente |= {norm(x['a']), norm(x['b'])}
        k = _clave_par(x['a'], x['b'])
        if k in pares and pares[k] < i - 1:
            es_vidas = True
        pares[k] = i
    n = len(gente)
    if not es_vidas or n > 8:
        return None
    # 🔴 Y EL QUE GANA SE QUEDA (07/10/2026). FFA votó la MAÑANA DE LLUVIA VOL 1 —una llave de 8, ya cargada como
    # #419— en #votaciones, y un título mal escrito («JUPITER vs RAYO» en cuartos, que era contra Majiztral) repitió la
    # pareja de la semi: se leyó como un 5 vidas y se cargó dos veces más (#420 y #421). En un 5 vidas casi todas las
    # batallas seguidas comparten a alguien —el SNAKE ARENA VOL. 2, 23 de 23—; en una llave votada ronda por ronda casi
    # ninguna —ésa, 2 de 7—. Debajo de `VIDAS_SIGUE` no es un 5 vidas: un título equivocado no hace un formato
    seguidas = sum(1 for x, y in zip(bs, bs[1:])
                   if {norm(x['a']), norm(x['b'])} & {norm(y['a']), norm(y['b'])})
    if seguidas < VIDAS_SIGUE * (len(bs) - 1):
        return None
    for i, x in enumerate(bs):
        va = sum(1 for v in x['votos'].values() if v == 'a')
        vb = len(x['votos']) - va
        x['g'] = x['a'] if va > vb else x['b'] if vb > va else ''
        x['nota'] = ('votos %d–%d' % (max(va, vb), min(va, vb))) if va + vb else ''
        sig = bs[i + 1] if i + 1 < len(bs) else None
        if not x['g'] and sig:
            sigue = [s_ for s_ in (x['a'], x['b']) if norm(s_) in (norm(sig['a']), norm(sig['b']))]
            if _clave_par(x['a'], x['b']) == _clave_par(sig['a'], sig['b']):
                x['nota'] = (x['nota'] + ' · ' if x['nota'] else '') + 'réplica'
            elif len(sigue) == 1:
                x['g'] = sigue[0]
                x['nota'] = (x['nota'] + ' · ' if x['nota'] else '') + 'siguió peleando'
    perd, fuera = {}, 0
    for x in bs:
        if not x['g']:
            continue
        p = x['b'] if norm(x['g']) == norm(x['a']) else x['a']
        perd[norm(p)] = perd.get(norm(p), 0) + 1
        if perd[norm(p)] == n_vidas:
            fuera += 1
    return {'id': T['id'], 'canal': T['canal'], 'sv': T['sv'], 'g': T['g'],
            'pub': T['pub'], 'ed': T['ed'], 'n': n, 'vidas': n_vidas,
            'ronda': '%d vidas' % n_vidas,
            'batallas': [[[x['a'], x['b']], x['g'], x['nota'], x['id']] for x in bs],
            'terminada': n > 1 and fuera == n - 1}


def veredictos(rows):
    """Los eventos de VIDAS que hay en los mensajes de #veredictos.

    `rows` son `{id, canal, sv, g, autor, pub, ed, texto}` —`pub` y `ed` en
    milisegundos—, la forma en que el vigía los guarda (`avisos.js`) y la
    que lee la página (`LlaveVivo.veredictos()`). Ver `fila_de_mensaje()`
    para pasar un mensaje de Discord a esa forma.

    🔴 CADA PERSONA CON UN SOLO NOMBRE EN TODA LA TANDA: el título pone la
    bandera a veces antes y a veces después («🇦🇷 DELUXE», «DELUXE 🇦🇷»), y
    eran dos personas con la mitad de las derrotas cada una.
    """
    return [x for x in (_vidas_de_tanda(T) for T in _tandas(rows)) if x]


def _es_replica(t, lados):
    """⚔️ ¿El renglón nombra a DOS O MÁS lados enteros, separados por `X`, `vs` o `🆚`? Es la réplica, no un voto.

    FFA, NEW GENESIS (17/11/2026): `ZA X MELOMANIACO` se contaba como voto a MELOMANIACO, porque un nombre de dos letras
    sólo cuenta si es el renglón entero y el otro estaba adentro. `MATS X LA MÍNIMA` sigue siendo un voto: «LA MÍNIMA»
    no es un lado."""
    ls = [x.strip() for x in _lineas(t) if x.strip()]
    if len(ls) != 1:
        return False
    ns = {norm(x) for x in lados if norm(x)}
    partes = re.split(r'\s+[xX×]\s+|\s+vs\.?\s+|\s*🆚\s*', re.sub(r'^#+\s*', '', ls[0]), flags=re.I)
    return len({norm(MARCAS.sub('', p)) for p in partes} & ns) >= 2


def _tandas(rows):
    """Las tandas de #veredictos: los mensajes de cada canal sin un hueco de
    `TANDA_MIN`, con cada batalla (su título) y los votos que la siguen —uno
    por autor, el renglón con un solo nombre—. La leen `veredictos()` (los 5
    vidas) y `batallas_veredicto()` (el ganador de una batalla de llave)."""
    por_canal = {}
    for m in sorted(rows or [], key=lambda m: (len(str(m['id'])), str(m['id']))):
        por_canal.setdefault(m.get('canal'), []).append(m)
    tandas = []
    for c, ms in por_canal.items():
        tanda = None
        for m in ms:
            pub = int(m.get('pub') or 0)
            if not tanda or pub - tanda['ult'] > TANDA_MIN * 60000:
                tanda = {'canal': c, 'sv': m.get('sv') or '', 'g': m.get('g') or '',
                         'id': str(m['id']), 'pub': pub, 'ult': pub,
                         'ed': int(m.get('ed') or pub), 'bs': [], 'nom': {}}
                tandas.append(tanda)
            tanda['ult'] = pub
            tanda['ed'] = max(tanda['ed'], int(m.get('ed') or pub))
            t = traducir(plano(m.get('texto') or ''))
            filas_b = [ns for ns in (nombres_de_linea(_renglon_batalla(l)) for l in _lineas(t)) if len(ns) >= 2]
            # 📋 UN MENSAJE CON DOS BATALLAS O MÁS ES LA RONDA ENTERA, NO UN TÍTULO (18/11/2026). FFA y URBF ponen la ronda
            # en UN mensaje —una batalla por renglón— y cada jurado vota editando SU mensaje toda la noche. Acá se tomaba
            # el primer renglón como la batalla y la última versión de cada jurado como su voto a ésa: 16 batallas así en
            # `datos/jurados.json`, y en «erian 🆚 Isabella» (31/10) dos de los tres votos salían para Isabella cuando el
            # lector de esas rondas (`votos_en_vivo()`, en el momento) los tiene a los cuatro para erian, que pasó
            if len(filas_b) >= 2:
                tanda['multi'] = True
                tanda.setdefault('ms', []).append(None)
                continue
            tit = _titulo_batalla(t)
            if tit:
                un = lambda x: tanda['nom'].setdefault(norm(x), x)   # noqa: E731
                # 🔁 «# REPLICA : X VS Y»: la batalla sigue siendo suya, y la anterior de esa pareja ya no es la última palabra
                tanda['bs'].append({'a': un(tit[0]), 'b': un(tit[1]), 'votos': {}, 'rep': set(),
                                    'id': str(m['id']), 're': any(_sin_replica(l)[1] for l in _lineas(t))})
                tanda['multi'] = False
                continue
            # 🆚 UNA BATALLA DE 3 A 5 MCs CIERRA LA DE DOS QUE VENÍA (FFA, NEW GENESIS, 17/11/2026). Erian votó «PARK JI
            # SUNG» en `OKAM 🆚 PARK JI SUNG`, y una hora después escribió `ZA 🆚 OKAM 🆚 MELOMANIACO 🆚 JULT`: no es un
            # título de dos, así que se leía como un voto, nombraba a OKAM y le daba vuelta el suyo de las 10 PM. Esas no
            # son de dos (`llaves_de_veredictos()` las lee enteras): lo que la sigue no le vota a la anterior
            if filas_b and len(filas_b[0]) > 2:
                tanda['multi'] = True
                # 🔥 Y SE GUARDA CON SUS VOTOS (Dlx, 18/11/2026: «show the heats in the jury too»): `ms`, aparte de
                # `bs` para que los 5 vidas y el ganador de una batalla (`batallas_veredicto()`) no cambien. Sólo la que
                # no es de una ronda de FFA con marcos (`⌞A⌝ 🆚 ⌞B⌝ 🆚 ⌞C⌝`): ésas las lee `votos_en_vivo()`, y contarlas
                # acá también sería el mismo voto dos veces
                if not _LADO_FFA.search(t):
                    lados = [re.sub(r'\s*\(\s*R\s*\)\s*$', '', _sin_marcas(x), flags=re.I).strip() for x in filas_b[0]]
                    tanda.setdefault('ms', []).append({'lados': lados, 'votos': {}, 'id': str(m['id'])})
                else:
                    tanda.setdefault('ms', []).append(None)
                continue
            if tanda.get('multi'):
                # el voto de una de 3 a 5: el renglón que nombra a UNO SOLO de sus lados (`KIBAK`); la réplica
                # (`KIBAK X POMBERITO X SIX`) nombra a varios y no es de nadie
                hm = (tanda.get('ms') or [None])[-1]
                v = _voto_de(t)
                if hm and v and not v.startswith('<') and m.get('autor') and not _es_replica(t, hm['lados']):
                    hay = [x for x in hm['lados'] if norm(x) and (norm(x) == v or (len(norm(x)) > 2 and norm(x) in v))]
                    if len(hay) == 1:
                        hm['votos'][str(m['autor'])] = hay[0]
                continue
            cur = tanda['bs'][-1] if tanda['bs'] else None
            v = _voto_de(t)
            if cur and m.get('autor') and t.strip():
                # 🧾 la réplica también es lo que votó un juez, y el voto puede venir en una tarjeta con puntaje
                k = 'r' if _es_replica_sola(t) else '' if v and not re.search(r'\d', t) else _voto_de_tarjeta(t, cur['a'], cur['b'])
                if k == 'r':
                    cur['rep'].add(str(m['autor']))
                    continue
                if k:
                    cur['votos'][str(m['autor'])] = k
                    cur['rep'].discard(str(m['autor']))
                    continue
            if cur and not v and m.get('img') and m.get('autor') and not t.strip():
                v = _voto_de_imagen(m, cur['a'], cur['b'])
            if not cur or not v or not m.get('autor'):
                continue
            if v in ('<izq>', '<der>'):
                cur['votos'][str(m['autor'])] = 'a' if v == '<izq>' else 'b'
                continue
            if v.startswith('<bandera>'):
                fa, fb = v[9:] in cur['a'], v[9:] in cur['b']
                if fa != fb:
                    cur['votos'][str(m['autor'])] = 'a' if fa else 'b'
                continue
            if _es_replica(t, (cur['a'], cur['b'])):
                continue
            na, nb = norm(cur['a']), norm(cur['b'])
            ea = v == na or (len(na) > 2 and na in v)
            eb = v == nb or (len(nb) > 2 and nb in v)
            k = ('a' if ea else 'b') if ea != eb else '' if ea else _mal_escrito(v, na, nb)
            if k:
                cur['votos'][str(m['autor'])] = k
                cur['rep'].discard(str(m['autor']))
    return tandas


def batallas_veredicto(rows):
    """`[{id, sv, g, pub, a, b, ganador, votos}]`: cada batalla de #veredictos con un ganador claro.

    🔑 Dlx, 02/10/2026, la tercera de sus vías: *«detectar los veredictos en el
    canal de veredictos»*. POESÍA CRUDA (Urban Freestyle, 01/10) no escribió la
    línea del campeón: su final se iba a ✅ Decidir y, sin campeón, el evento
    entero no sumaba nada. En #veredictos el organizador había escrito
    `⌞PICHULAMC 🇦🇷⌝ vs. ⌞Riferian 🇵🇦⌝` y abajo `PICHULAMC X MÍNIMA 🥂`.

    ⚠️ GANA LA MAYORÍA de los votos que siguen al título (`_tandas()`), y un
    empate —o ningún voto— no es de nadie. La «RÉPLICA» no es un voto: no
    nombra a ninguno de los dos.

    🔁 `sup` ES LA QUE NO FUE LA ÚLTIMA PALABRA (26/12/2026): los jueces pidieron réplica —son más los que la votaron que
    los que nombraron a alguien— o la misma pareja se volvió a votar enseguida como réplica. SOUL B VS LAST quedaba 1–0
    para Soul B y tres minutos después, en la réplica, ganó Last. `ganador_por_veredicto()` no la mira. Se guarda igual,
    para pisar la que se hubiera guardado antes de que hubiera réplica. `lec`: ver `VER_LECTOR`.
    """
    out = []
    for T in _tandas(rows):
        for i, b in enumerate(T['bs']):
            va = sum(1 for v in b['votos'].values() if v == 'a')
            vb = sum(1 for v in b['votos'].values() if v == 'b')
            if va == vb:
                continue
            out.append({'id': b['id'], 'sv': T['sv'], 'g': str(T['g'] or ''), 'canal': str(T.get('canal') or ''),
                        'pub': _ms(b['id']), 'a': b['a'], 'b': b['b'], 'ganador': b['a'] if va > vb else b['b'],
                        'votos': '%d–%d' % (max(va, vb), min(va, vb)), 'lec': VER_LECTOR})
            sig = T['bs'][i + 1] if i + 1 < len(T['bs']) else None
            rep = len(b['rep'] - set(b['votos']))
            otra = bool(sig and _clave_par(sig['a'], sig['b']) == _clave_par(b['a'], b['b']) and (sig['re'] or b['rep']))
            if otra or rep >= va + vb:
                out[-1]['sup'] = True
    return out


def votos_jurados(rows):
    """⚖️ `({id: {sv, canal, pub, a, b, v: {autor: 'a'|'b'}}}, {autor: nombre})`: QUIÉN VOTÓ A QUIÉN en cada batalla de
    #veredictos, para la ficha pública de cada jurado (Dlx, 26/10/2026: «un score de cada jurado, basado en lo que ellos
    votan… la data de los jurados es muy importante, a quién votan más, menos»; y a la pregunta de si era pública, «sí,
    que sea para el público»). Los votos salen de `_tandas()`, los mismos que deciden `batallas_veredicto()`."""
    out, nombres = {}, {}
    for m in rows or ():
        if m.get('autor') and m.get('an'):
            nombres[str(m['autor'])] = m['an']
    for T in _tandas(rows):
        for b in T['bs']:
            if b['votos']:
                out[b['id']] = {'sv': T['sv'], 'canal': str(T.get('canal') or ''), 'pub': _ms(b['id']),
                                'a': b['a'], 'b': b['b'], 'v': dict(b['votos'])}
        # 🔥 las de 3 a 5 MCs, con la forma de `votos_en_vivo()`: `lados` y el voto es el nombre del lado
        for b in T.get('ms') or []:
            if b and b['votos']:
                out[b['id']] = {'sv': T['sv'], 'canal': str(T.get('canal') or ''), 'pub': _ms(b['id']),
                                'lados': list(b['lados']), 'v': dict(b['votos'])}
    return out, nombres


#: 🗳️ un lado de una batalla en el mensaje de ronda de FFA: `⌞**YINN🇲🇦**⌝` (en negrita, el que ganó)
_LADO_FFA = re.compile(r'⌞(.*?)⌝')


def _batallas_de_ronda(texto):
    """`[[lados], ganador]` de cada renglón de un mensaje de ronda con dos o más lados `⌞…⌝`: las batallas de 2 a 5 MCs
    de FFA (`⌞YINN⌝ 🆚 ⌞SOSA⌝ 🆚 ⌞STT⌝`). El ganador es el lado en negrita, o `''` si todavía no se decidió. Un lado
    vacío o sin letras (`⌞:⌝`, un lugar sin nadie) no cuenta."""
    out = []
    for ln in str(texto or '').split('\n'):
        lados, gana = [], ''
        for x in _LADO_FFA.findall(ln):
            nombre = re.sub(r'\*+', '', x).strip()
            if not re.search(r'[^\W_]', nombre):
                continue
            lados.append(nombre)
            if '**' in x:
                gana = nombre
        if len(lados) >= 2:
            out.append([lados, gana])
    return out


def votos_en_vivo(versiones, canales=None):
    """⚖️ QUIÉN VOTÓ A QUIÉN, CON LOS VOTOS QUE SE BORRAN (Dlx, 26/10/2026: *«ahora hay 3 jurados, ¿puedes detectar eso?
    además de lo que votan»*).

    Así vota FFA, medido esa noche con una escucha de 3 s: el organizador pone la ronda entera en UN mensaje —una batalla
    por renglón, de 2 a 5 MCs— y lo va editando con el ganador en negrita; cada jurado tiene SU mensaje, escribe el voto
    («MATS X LA MÍNIMA», «# AGUS 🇦🇷») y a los segundos lo edita a «.», y para la batalla siguiente vuelve a editar el
    mismo. En Discord nunca queda nada; en el vigía queda cada versión (`veredictos_ver`, ver `_con_el_vigia()`).

    Cada versión de un jurado que nombra a un MC es un voto, y va a la batalla que se estaba jugando: con los mensajes de
    ronda como estaban EN ESE MOMENTO, la primera sin ganador que tenga a ese MC; si no hay, la última que lo tenga.
    `{id: {sv, canal, pub, lados, v: {jurado: lado}, g}}`, con `id` = `<mensaje de ronda>:<renglón>`; a igual jurado
    en la misma batalla, vale el último voto."""
    rondas = {}          # id del mensaje de ronda -> su última versión vista
    orden = []           # los ids de ronda, por cuándo se publicaron
    out = {}
    for v in sorted(versiones or [], key=lambda v: (int(v.get('ed') or 0), str(v.get('id')))):
        vid, texto = str(v.get('id') or ''), str(v.get('texto') or '')
        bs = _batallas_de_ronda(texto)
        if bs:
            if vid not in rondas:
                orden.append(vid)
            rondas[vid] = (v, bs)
            for i, (lados, gana) in enumerate(bs):
                b = out.get('%s:%d' % (vid, i))
                if b is not None:
                    b['lados'], b['g'] = lados, gana
            continue
        voto = _voto_de(traducir(plano(texto)))
        if not voto or voto.startswith('<') or not v.get('autor'):
            continue
        # la batalla de ese momento que tiene a ese MC: primero las abiertas, después la última que lo nombre
        cand = []
        for rid in sorted(orden, key=lambda r: int(rondas[r][0].get('pub') or 0)):
            rv, bs = rondas[rid]
            if str(rv.get('canal')) != str(v.get('canal')):
                continue
            for i, (lados, gana) in enumerate(bs):
                hay = [x for x in lados if norm(x) and (norm(x) == voto or (len(norm(x)) > 2 and voto.startswith(norm(x))))]
                if len(hay) == 1:
                    cand.append((bool(gana), rid, i, lados, gana, hay[0], rv))
        if not cand:
            continue
        abiertas = [c for c in cand if not c[0]]
        _x, rid, i, lados, gana, quien, rv = (abiertas[0] if abiertas else cand[-1])
        bid = '%s:%d' % (rid, i)
        d = (canales or {}).get(str(v.get('canal'))) or {}
        b = out.setdefault(bid, {'sv': d.get('servidor') or '', 'canal': str(v.get('canal') or ''),
                                 'pub': int(rv.get('pub') or 0), 'lados': lados, 'v': {}, 'g': gana})
        b['v'][str(v['autor'])] = quien
    return {k: b for k, b in out.items() if b['v']}


def tercero_sin_encabezado(batallas):
    """🥉 Las batallas `[ronda, [lados], ganador, …]` con la del TERCER PUESTO nombrada así, aunque se votó sin encabezado.

    FF FREESTYLE CLÁSICO (URBF, 14/10/2026): el canal votó las dos semis y después «Ortiz vs TROT» debajo del mismo
    `SEMIFINALES`, así que era una tercera semi, y como cada uno aparecía dos veces en la ronda los dos salían «Revivido»
    (Ortiz 1.750 en vez del tercero). Una batalla de las semis entre DOS que ya perdieron una semi de esa misma ronda es
    la del tercero. Sirve también para las llaves ya guardadas (`_memoria_llaves_v()`): FFA vacía #votaciones después de
    cada evento y la copia vieja no se vuelve a leer."""
    for i, b in enumerate(batallas or []):
        if b[0] != 'SEMIFINALES' or len(b[1]) != 2:
            continue
        previas = [bb for bb in batallas[:i] if bb[0] == 'SEMIFINALES' and bb[2] and len(bb[1]) == 2]
        perd = {norm(x) for bb in previas for x in bb[1] if norm(x) != norm(bb[2])}
        if len(previas) >= 2 and all(norm(x) in perd for x in b[1]):
            b[0] = 'TERCER LUGAR'
    return batallas


def _ganador_votos(votos):
    """El lado con más votos, o `None` si no hay votos o hay empate arriba (lo mismo que `cerrar()`)."""
    v = collections.Counter(votos or ()).most_common()
    return v[0][0] if v and (len(v) == 1 or v[0][1] > v[1][1]) else None


def tras_la_final(batallas, lados):
    """🏁 ¿Esta batalla ya es de OTRO evento? Sí, si llega después de una FINAL con ganador y trae a alguien que en
    este evento no había jugado. `batallas` es `[[ronda, [lados], ganador o None], …]`, lo que va del evento.

    🔴 FDS, 13/11/2026: RANKED 2 terminó a las 8:30 PM —«DIOS VS CRAKERO», «Se la lleva»— y a las 8:52 PM, en el
    mismo #veredictos, arrancó RAP SIN GROSERIAS #6 con «MCAREPA VS CHENTE», sin encabezado de ronda y 22 minutos
    después (la pausa que corta es `TANDA_MIN`, 45). Las siete batallas del #6 quedaron colgadas de la FINAL de RANKED
    2: la llave «como se jugó» tenía 17 personas —se pagó en la escala 16+ teniendo 11— y las dos llaves del
    organizador la tomaron como suya, así que el #6 se dio por repetido y nunca entró.

    ⚠️ LA RÉPLICA Y EL TERCER PUESTO SIGUEN SIENDO DEL EVENTO: son de gente que ya jugó (la misma pareja, los dos que
    perdieron su semi). Lo que no puede pasar después de una final con campeón es que entre alguien nuevo."""
    if not any(b[0] == 'FINAL' and b[2] for b in batallas or ()):
        return False
    vistos = {norm(x) for b in batallas for x in b[1] if norm(x)}
    return any(norm(x) and norm(x) not in vistos for x in lados or ())


def hasta_la_final(batallas):
    """Las batallas de una llave de #veredictos ya guardada, sin lo que vino después de su final (`tras_la_final()`).
    Para las que se armaron antes de la regla: se guardan `VER_DIAS` y la noche que las mezcló no se vuelve a leer."""
    for i in range(1, len(batallas or ())):
        if tras_la_final(batallas[:i], batallas[i][1]):
            return batallas[:i]
    return batallas


def replicas_fundidas(batallas):
    """🔁 Las batallas de una llave de #veredictos ya guardada, con la réplica fundida en la batalla anterior, como la
    arma hoy `llaves_de_veredictos()`. Para las que se guardaron antes de la regla: RANKED 2 (#632, FDS, 13/11/2026)
    quedó en `datos/veredictos.json` con `[CUARTOS, [REPLICA : RAIZER, DIOS], DIOS]` debajo de la de tres, y ese canal
    ya no se relee (`VER_HORAS`). Si la réplica tenía ganador, ése es el de la batalla anterior, con su razón; si sus
    lados no están todos en la anterior de la misma ronda, se queda, sólo sin la marca. No toca la lista que recibe."""
    def sin(x):
        s, rep = _sin_replica(x)
        return s.strip() if rep else x
    out = []
    for b in batallas or ():
        lados = [sin(x) for x in b[1]]
        if lados == list(b[1]):
            out.append(b)
            continue
        gan = sin(b[2]) if b[2] else b[2]
        ant, ks = (out[-1] if out else None), {norm(x) for x in lados}
        if ant and ant[0] == b[0] and all(ks) and ks <= {norm(x) for x in ant[1]}:
            ant = list(ant)
            if gan:
                ant[2] = next((x for x in ant[1] if norm(x) == norm(gan)), gan)
                if len(b) > 3 and len(ant) > 3:
                    ant[3] = b[3]
            out[-1] = ant
            continue
        nb = [b[0], lados, gan] + list(b[3:])
        if len(nb) > 4 and nb[4]:
            nb[4] = [sin(x) for x in nb[4]]
        out.append(nb)
    return out


def sin_replicas_guardadas(llave_v):
    """La llave de #veredictos guardada, con `replicas_fundidas()` y su `texto` rehecho; la misma si no tenía réplica."""
    bs = llave_v.get('batallas') or []
    nuevas = replicas_fundidas(bs)
    return dict(llave_v, batallas=nuevas, texto=_texto_llave_v(nuevas)) if nuevas != list(bs) else llave_v


def _texto_llave_v(batallas):
    """El `texto` de una llave de #veredictos, de sus batallas: el mismo formato que arma `llaves_de_veredictos()`."""
    lineas, ult = [], None
    for b in batallas:
        if b[0] != ult:
            lineas.append('`[ %s ]`' % b[0])
            ult = b[0]
        lineas.append(' 🆚 '.join('⌞%s⌝' % x for x in b[1]))
    return '\n'.join(lineas)


def llaves_de_veredictos(rows):
    """`[{id, sv, g, canal, pub, ed, texto, batallas}]`: cada evento jugado en un canal de veredictos, COMO SE JUGÓ.

    🔑 Dlx, 02/10/2026: *«el orden verdadero de las llaves para ese evento estaba en el canal de veredictos»*. La DOS
    GENERACIONES VOL 2 (FFA, 01/10) tenía la llave del organizador mal actualizada —ACH y DXG que no pelearon, un
    «pasan 2» que no fue, un octavo sin nadie—, y en #votaciones estaba la noche real: el encabezado de cada ronda, cada
    batalla con TODOS sus lados (`⌞A⌝ VS ⌞B⌝ VS ⌞C⌝`) y abajo el ganador.

    `batallas` es `[ronda, [lados], ganador o None, razón, [los que pasan]]`, en el orden en que se jugaron:
      · el ganador lo dice el renglón que nombra a UN SOLO lado de esa batalla (`Soneto 🇪🇨 x la mínima`); el que nombra
        a dos (`Geoka X Richard`: la réplica) o a ninguno (`X`) no; si hay varios jueces, la mayoría, y un empate, nadie;
      · sin veredicto, pasa quien aparece en una ronda posterior —y del que vuelve a aparecer en LA MISMA ronda, el otro:
        el revivido perdió—;
      · sin encabezado de ronda no es una llave: un 5 vidas sigue por `veredictos()`.
    ⚠️ Una ronda que vuelve para atrás (una FINAL y después OCTAVOS) es otro evento en el mismo canal.
    🏁 Y también lo es, después de una FINAL con ganador, la batalla de alguien que no había jugado: ver
    `tras_la_final()`.
    """
    por_canal = {}
    for m in sorted(rows or [], key=lambda m: (len(str(m['id'])), str(m['id']))):
        por_canal.setdefault(m.get('canal'), []).append(m)
    out = []

    def cerrar(cur):
        bats = cur['bats'] if cur else []
        # 🔑 el «PLAY-OFF» que abrió la llave es la previa sólo si no llena la ronda siguiente (`PLAY_OFF`; RANKED 2:
        # 1 batalla y 9 lugares en cuartos). Si no, sus batallas se van, como antes de leerlo: sin un título que las
        # abriera no eran de ninguna llave, y la llave empieza —su id y su hora— en el primer título de verdad
        if cur and cur.get('po'):
            sig = next((b['r'] for b in bats if not b.get('po')), None)
            po = [b for b in bats if b.get('po')]
            if po and not (sig and len(po) < sum(len(b['lados']) for b in bats if b['r'] == sig)):
                bats = cur['bats'] = [b for b in bats if not b.get('po')]
                cur['lineas'] = cur['lineas'][cur['po_n']:]
                if cur.get('sin_po'):
                    cur['id'], cur['pub'] = cur['sin_po']
        if not bats:
            return
        for i, b in enumerate(bats):
            votos = collections.Counter(b['votos']).most_common()
            b['gan'] = votos[0][0] if votos and (len(votos) == 1 or votos[0][1] > votos[1][1]) else None
            b['razon'], b['pasan'] = ('veredicto' if b['gan'] else ''), []
        for i, b in enumerate(bats):
            if b['gan']:
                continue
            o = ORDEN.index(b['r'])
            despues = {norm(x) for bb in bats if ORDEN.index(bb['r']) > o for x in bb['lados']}
            pasan = [x for x in b['lados'] if norm(x) in despues]
            if len(pasan) == 2 and len(b['lados']) == 2:
                misma = {norm(x) for bb in bats[i + 1:] if bb['r'] == b['r'] for x in bb['lados']}
                rev = [x for x in pasan if norm(x) in misma]
                if len(rev) == 1:
                    pasan = [x for x in pasan if x != rev[0]]
            if len(pasan) == 1:
                b['gan'], b['razon'] = pasan[0], 'ronda siguiente'
            elif pasan:
                b['pasan'], b['razon'] = pasan, 'pasan %d, no hay un ganador' % len(pasan)
            else:
                b['razon'] = ('última ronda y no dice campeón' if o == max(ORDEN.index(x['r']) for x in bats)
                              else 'no aparece nadie después')
        out.append({'id': cur['id'], 'sv': cur['sv'], 'g': cur['g'], 'canal': cur['canal'], 'pub': cur['pub'],
                    'ed': cur['ed'], 'texto': '\n'.join(cur['lineas']),
                    'batallas': tercero_sin_encabezado(
                        [[b['r'], b['lados'], b['gan'], b['razon'], b['pasan']] for b in bats])})

    for c, ms in por_canal.items():
        cur, ult = None, 0
        for m in ms:
            pub = int(m.get('pub') or 0)
            if cur and pub - ult > TANDA_MIN * 60000:
                cerrar(cur)
                cur = None
            ult = pub
            t = traducir(plano(m.get('texto') or ''))
            for l in unir_continuadas(t).splitlines():
                r = RONDA.search(l)
                # 🔁 la réplica no es otra persona: `# REPLICA : RAIZER VS DIOS` son RAIZER y DIOS (`REPLICA_ANTES`)
                l_sin, rep = _sin_replica(l)
                ns = nombres_de_linea(l_sin)
                # 🔑 «# PLAY - OFF» abriendo la llave es la previa (RANKED 2, FDS, 13/11/2026: abajo «## NXUZ VS DIOS VS
                # SOSATR», que se tiraba por no tener título): ver `PLAY_OFF`. Se confirma en `cerrar()`. Sólo si abre
                # una llave —después de otra que ya se jugó, vuelve para atrás y la corta, como cualquier ronda—
                if not r and not ns and PLAY_OFF.match(l.strip()):
                    if cur and cur['bats'] and cur['r'] and cur['r'] != 'FILTROS':
                        cerrar(cur)
                        cur = None
                    if cur:
                        continue
                    cur = {'canal': c, 'sv': m.get('sv') or '', 'g': str(m.get('g') or ''), 'id': str(m['id']),
                           'pub': pub, 'ed': int(m.get('ed') or pub), 'r': 'FILTROS', 'bats': [],
                           'lineas': ['`[ FILTROS ]`'], 'po': True, 'en_po': True, 'po_n': 1}
                    continue
                if r and not ns:
                    # 🔢 también la ronda que dice el número («8vos de Final»): ver `nombre_de_ronda()`
                    e = nombre_de_ronda(r.group(1))
                    if e not in ORDEN:
                        continue
                    if cur and cur['bats'] and cur['r'] and ORDEN.index(e) < ORDEN.index(cur['r']):
                        cerrar(cur)
                        cur = None
                    if not cur:
                        cur = {'canal': c, 'sv': m.get('sv') or '', 'g': str(m.get('g') or ''), 'id': str(m['id']),
                               'pub': pub, 'ed': int(m.get('ed') or pub), 'r': None, 'bats': [], 'lineas': []}
                    cur['r'] = e
                    if cur.get('en_po'):
                        # dónde habría empezado la llave sin el play-off, por si al cerrar no resulta la previa
                        cur['en_po'], cur['sin_po'] = False, (str(m['id']), pub)
                    cur['lineas'].append('`[ %s ]`' % e)
                    continue
                if not cur or not cur['r']:
                    continue
                if len(ns) >= 2 and SEP.search(l):
                    # 🔁 Y LA RÉPLICA ES LA MISMA BATALLA, NO UNA NUEVA (RANKED 2, #632, FDS, 13/11/2026). Debajo de
                    # `## RAIZER VS DIOS VS 4´C` vino `# REPLICA : RAIZER VS DIOS` y el voto `### DIOS`: era un cuarto
                    # de más, y sólo sacar la marca no alcanzaba —«Dios vs Raizer» quedaba dos veces en cuartos, y
                    # el que aparece dos veces en una ronda es un revivido: `repetidos_en_la_primera()` le suma un
                    # lugar a la escala por cada uno—. Si TODOS sus lados están en la batalla anterior de esta ronda,
                    # se funde con ella: no suma un renglón y los votos que siguen son de esa batalla, sólo entre los
                    # de la réplica. Los de antes se borran: hubo réplica porque no decidieron. Si no están todos,
                    # queda como su propia batalla, ya sin la marca: pegarla a otra sería darle el voto a la batalla
                    # equivocada (DDF, 26/10: «Mcnadie vs Pichu (réplica)» sin una Mcnadie–Pichu antes)
                    ant = cur['bats'][-1] if cur['bats'] else None
                    lados_r = {norm(_sin_marcas(x)) for x in ns}
                    if (rep and ant and ant['r'] == cur['r'] and all(lados_r)
                            and lados_r <= {norm(x) for x in ant['lados']}):
                        ant['votos'], ant['rep'] = [], [x for x in ant['lados'] if norm(x) in lados_r]
                        cur['ed'] = max(cur['ed'], int(m.get('ed') or pub))
                        continue
                    if tras_la_final([[b['r'], b['lados'], _ganador_votos(b['votos'])] for b in cur['bats']],
                                     [_sin_marcas(x) for x in ns]):
                        cerrar(cur)
                        cur = None
                        continue
                    cur['bats'].append({'r': cur['r'], 'lados': [_sin_marcas(x) for x in ns], 'votos': [],
                                        'po': bool(cur.get('en_po'))})
                    cur['lineas'].append(' 🆚 '.join('⌞%s⌝' % _sin_marcas(x) for x in ns))
                    if cur.get('en_po'):
                        cur['po_n'] = len(cur['lineas'])
                    cur['ed'] = max(cur['ed'], int(m.get('ed') or pub))
                    continue
                if cur['bats']:
                    k = norm(MARCAS.sub('', re.sub(r'^\s*#+\s*', '', l)))
                    b = cur['bats'][-1]
                    hits = [x for x in (b.get('rep') or b['lados'])
                            if norm(x) and (norm(x) == k or (len(norm(x)) > 2 and norm(x) in k))]
                    if len(hits) == 1:
                        b['votos'].append(hits[0])
                        cur['ed'] = max(cur['ed'], int(m.get('ed') or pub))
        cerrar(cur)
    return out


def veredicto_de(llave_v, nombres, guild, desde_ms, hasta_ms, quien=None):
    """¿Esta llave de #veredictos (`llaves_de_veredictos()`) es el mismo evento? Mismo servidor, entre esas dos horas y
    con la mayoría de la gente en común: el 60 % de los de la llave del organizador están en la de veredictos, y el
    60 % de los de veredictos en la del organizador (por su nombre o, con `quien`, por ser la misma persona)."""
    if str(llave_v.get('g') or '') != str(guild or ''):
        return False
    if not (desde_ms <= int(llave_v.get('pub') or 0) <= hasta_ms):
        return False
    a = {norm(HISTORIA.sub('', x)) for x in nombres if norm(HISTORIA.sub('', x))}
    b = {norm(HISTORIA.sub('', x)) for bt in llave_v.get('batallas') or () for x in bt[1] if norm(HISTORIA.sub('', x))}
    if not a or not b:
        return False

    def en(x, otros):
        if x in otros:
            return True
        return bool(quien is not None and quien(x) and any(quien(x) & quien(y) for y in otros))
    return (sum(1 for x in a if en(x, b)) >= 0.6 * len(a)) and (sum(1 for x in b if en(x, a)) >= 0.6 * len(b))


def completa(llave_v):
    """¿La llave de #veredictos llega al final con un ganador? Sólo una completa puede reemplazar a la del organizador."""
    return any(bt[0] == 'FINAL' and bt[2] for bt in llave_v.get('batallas') or ())


#: las llaves de #veredictos que vio esta corrida (`vidas()`), para `llaves_a_entrada`
_VER_LLAVES = [[]]
#: las batallas de #veredictos que vio esta corrida (`vidas()`), para `ganador_por_veredicto()`
_VER_BATALLAS = [[]]
#: cuántas horas puede haber entre la llave y su veredicto, para cada lado
VER_VENTANA_H = 12


def _es_fuerte(v):
    """¿El veredicto alcanza para contradecir a la llave? Dos jueces o más de acuerdo, y leído con las tarjetas y las
    réplicas (`VER_LECTOR`): un 1–0 puede ser un voto suelto."""
    return int(v.get('lec') or 0) >= VER_LECTOR and int((re.match(r'\d+', str(v.get('votos') or '')) or [0])[0]) >= 2


def ganador_por_veredicto(lados, guild, cuando, quien=None, batallas=None, fuerte=False):
    """El lado que ganó según #veredictos, o `None`. Ver `batallas_veredicto()`.

    Los DOS lados tienen que ser los dos de la batalla del veredicto —por su
    nombre o, con `quien`, por ser la misma persona— y en el mismo servidor, a
    menos de `VER_VENTANA_H` de la llave. Si dos veredictos de esa pareja dicen
    cosas distintas (una revancha), no se elige. Con `fuerte`, sólo los de `_es_fuerte()`.
    """
    if len(lados) != 2:
        return None
    t = None
    try:
        t = int(datetime.datetime.fromisoformat(str(cuando).replace('Z', '+00:00')).timestamp() * 1000)
    except (TypeError, ValueError):
        t = None

    def mismo(x, y):
        nx, ny = norm(HISTORIA.sub('', x)), norm(HISTORIA.sub('', y))
        if nx and nx == ny:
            return True
        return bool(quien is not None and quien(HISTORIA.sub('', x)) & quien(HISTORIA.sub('', y)))

    gan = set()
    for v in (batallas if batallas is not None else _VER_BATALLAS[0]) or ():
        if str(v.get('g') or '') != str(guild or ''):
            continue
        if t is None or abs(int(v.get('pub') or 0) - t) > VER_VENTANA_H * 3600000:
            continue
        if v.get('sup') or (fuerte and not _es_fuerte(v)):
            continue
        a, b = v.get('a') or '', v.get('b') or ''
        if mismo(lados[0], a) and mismo(lados[1], b):
            gan.add(lados[0] if v.get('ganador') == a else lados[1])
        elif mismo(lados[0], b) and mismo(lados[1], a):
            gan.add(lados[1] if v.get('ganador') == a else lados[0])
    return next(iter(gan)) if len(gan) == 1 else None


def _ms(snowflake):
    """El instante de un ID de Discord, en milisegundos."""
    return (int(snowflake) >> 22) + _EPOCA_DISCORD


def _iso(ms):
    return datetime.datetime.fromtimestamp(int(ms) / 1000.0, datetime.timezone.utc) \
        .isoformat(timespec='seconds')


def con_nombres(m):
    """El texto con cada `<@id>` cambiado por `@nombre`, como `conNombres()`
    de `avisos.js`: el apodo del servidor, el nombre visible o el usuario."""
    n = {}
    for u in m.get('mentions') or []:
        x = (u.get('member') or {}).get('nick') or u.get('global_name') or u.get('username') or ''
        if u.get('id') and x:
            n[str(u['id'])] = x
    return re.sub(r'<@!?(\d+)>', lambda k: '@' + n[k.group(1)] if k.group(1) in n else k.group(0),
                  m.get('content') or '')


def fila_de_mensaje(m, canal, sv='', guild=''):
    """Un mensaje de la API de Discord, en la forma de `veredictos()`."""
    pub = _ms(m['id'])
    ed = m.get('edited_timestamp') or ''
    try:
        ed = int(datetime.datetime.fromisoformat(str(ed).replace('Z', '+00:00'))
                 .timestamp() * 1000) if ed else pub
    except ValueError:
        ed = pub
    fila = {'id': str(m['id']), 'canal': str(canal), 'sv': sv, 'g': str(guild or ''),
            'autor': str((m.get('author') or {}).get('id') or ''),
            'pub': pub, 'ed': max(pub, ed), 'texto': con_nombres(m)[:400]}
    # ⚖️ y cómo se llama, para la ficha de cada jurado (`votos_jurados()`)
    au = m.get('author') or {}
    an = str((m.get('member') or {}).get('nick') or au.get('global_name') or au.get('username') or '').strip()
    if an:
        fila['an'] = an[:60]
    # 🖼️ y su imagen, si trae: un juez que vota con una captura (ver `_voto_de_imagen()`)
    for x in (m.get('attachments') or []):
        if str(x.get('content_type') or '').startswith('image/') and x.get('width'):
            fila['img'] = {'id': str(x.get('id') or ''), 'url': x.get('proxy_url') or x.get('url') or '',
                           'w': x.get('width'), 'h': x.get('height')}
            break
    return fila


def canales_veredictos(s, mem, guilds, completo):
    """`{canal_id: {servidor, guild, canal}}`: los #veredictos de la Liga.

    ⚠️ SE BUSCAN EN EL BARRIDO COMPLETO, y el resto de las corridas se usa lo
    que quedó en la memoria (`datos/canales_llaves.json`, `veredictos`): es
    la misma cadencia que las llaves, y cuesta un pedido por servidor una
    vez por día. Sin memoria —la primera corrida— se buscan igual.
    """
    if not completo and isinstance(mem.get('veredictos'), dict) and mem.get('veredictos_v') == VEREDICTOS_V:
        return mem['veredictos']
    liga = _guilds_liga()
    out = {}
    for g in [g for g in (guilds or []) if not liga or str(g.get('id')) in liga]:
        r = s.get('https://discord.com/api/v10/guilds/%s/channels' % g['id'], timeout=30)
        if r.status_code != 200:
            continue
        cs = r.json()
        fuera = categorias_staff(cs) | categorias_fuera(g['id'])
        for c in cs:
            n = unicodedata.normalize('NFKD', c.get('name') or '')
            if (c.get('type') in (0, 5) and VEREDICTOS.search(n) and str(c.get('parent_id') or '') not in fuera
                    and not re.search('llave', n, re.I) and not STAFF.search(n) and not NO_VEREDICTOS.search(n)):
                out[str(c['id'])] = {'servidor': g.get('name') or '?', 'guild': str(g['id']),
                                     'canal': n}
    # ⚠️ UNA BÚSQUEDA QUE NO ENCONTRÓ NADA NO PISA A UNA QUE SÍ: si Discord
    # contestó mal, quedarse sin canales es dejar de cargar callado
    if out or not mem.get('veredictos'):
        mem['veredictos'] = out
        mem['veredictos_v'] = VEREDICTOS_V
    return mem.get('veredictos') or {}


def _memoria_veredictos():
    """`{id: evento}`: los eventos de vidas ya armados que se guardaron."""
    try:
        with io.open(VER_MEMORIA, encoding='utf-8') as f:
            return (json.load(f) or {}).get('eventos') or {}
    except (OSError, ValueError):
        return {}


#: cuántos días se guardan las batallas de #veredictos (`batallas_veredicto()`), COMO MÍNIMO: 🔴 desde el 21/11/2026 se
#: guardan TODA LA TEMPORADA (`_desde_batallas()`). Con 7 días a secas, una llave que se releía después perdía su
#: ganador: el lector la volvía a leer, el veredicto ya no estaba y la batalla se iba a ✅ Decidir. Pasó con tres —el
#: #517 de FFA y el #528 de LKR en octubre, el #629 de ACAD el 20/11— y nadie lo vio, porque los puntos bajaban sin
#: avisar; el #629 sí, porque era la única batalla de Park ji sunk: salía del Ranking Temporada, la tabla «encogería» y
#: el freno dejó de escribirla. Ese día se devolvieron los 839 veredictos borrados desde el 01/10
VER_BAT_DIAS = 7


def _ms_arranque():
    """La medianoche ET del arranque de la temporada en curso (`comun/temporada.py`), en ms, o `None`."""
    try:
        from comun import temporada as T
        f = T.FECHAS.get(T.ACTUAL)
        return int(T._medianoche_et(f[0]).timestamp() * 1000) if f else None
    except Exception:                                     # noqa: BLE001
        return None


def _desde_batallas(ahora_ms):
    """Desde qué instante (ms) se guardan las batallas de #veredictos: el arranque de la temporada en curso o
    `VER_BAT_DIAS` atrás, lo que sea antes. Mientras dura la temporada sus llaves se pueden releer, y una llave que se
    relee tiene que encontrar su veredicto; la de la temporada anterior ya no se escribe en ningún lado."""
    corte = int(ahora_ms) - VER_BAT_DIAS * 86400000
    ini = _ms_arranque()
    return min(corte, ini) if ini is not None else corte


def _memoria_batallas():
    """Las batallas de #veredictos guardadas (`batallas` de `datos/veredictos.json`)."""
    try:
        with io.open(VER_MEMORIA, encoding='utf-8') as f:
            return list(((json.load(f) or {}).get('batallas') or {}).values())
    except (OSError, ValueError, AttributeError):
        return []


def _memoria_llaves_v():
    """Las llaves de #veredictos guardadas (`llaves` de `datos/veredictos.json`)."""
    try:
        with io.open(VER_MEMORIA, encoding='utf-8') as f:
            return list(((json.load(f) or {}).get('llaves') or {}).values())
    except (OSError, ValueError, AttributeError):
        return []


def _unir_vidas(guardados, frescos):
    """Los guardados con los recién leídos encima.

    ⚠️ EL MISMO EVENTO PUEDE VENIR CON DOS IDS: la ventana de lectura corta
    una tanda por la mitad y el pedazo empieza en otro mensaje. Si dos
    comparten una batalla son el mismo, y se queda el que tiene más
    batallas —a igual cantidad, el recién leído—.
    """
    out = dict(guardados)
    for e in frescos:
        mias = {b[3] for b in e['batallas']}
        pisa = True
        for k in [k for k, x in out.items() if k != e['id'] and mias & {b[3] for b in x['batallas']}]:
            if len(out[k]['batallas']) > len(e['batallas']):
                pisa = False
            else:
                del out[k]
        if pisa:
            out[e['id']] = e
    return out


def leer_veredictos(s, canales, ahora_ms=None):
    """Las filas de los últimos `VER_HORAS` de cada canal, `VER_TOPE` como mucho."""
    ahora_ms = ahora_ms or int(time.time() * 1000)
    corte = ahora_ms - VER_HORAS * 3600000
    filas = []
    for cid, d in sorted((canales or {}).items()):
        antes, leidos = None, 0
        while leidos < VER_TOPE:
            params = {'limit': 100}
            if antes:
                params['before'] = antes
            r = s.get('https://discord.com/api/v10/channels/%s/messages' % cid,
                      params=params, timeout=30)
            if r.status_code != 200:
                break
            ms = r.json() or []
            leidos += len(ms)
            viejo = False
            for m in ms:
                if _ms(m['id']) < corte:
                    viejo = True
                    continue
                filas.append(fila_de_mensaje(m, cid, d.get('servidor') or '', d.get('guild') or ''))
            if viejo or len(ms) < 100:
                break
            antes = ms[-1]['id']
            time.sleep(0.05)
    return _con_el_vigia(filas, canales, corte)


#: 🗳️ cada versión de cada mensaje de #veredictos que guardó el vigía en la última lectura (`_con_el_vigia()`)
_VERSIONES = [[]]


def _con_el_vigia(filas, canales, corte):
    """🗳️ LAS FILAS DE DISCORD CON LO QUE EL VIGÍA GUARDÓ DE CADA MENSAJE (Dlx, 26/10/2026: *«pensé que ya habías añadido
    una función para que el bot detecte esos veredictos sin depender del vigía»*).

    En FFA el jurado escribe su voto y en segundos lo edita a «.» o lo borra. La escucha en vivo (`bot/en_llamada.py
    --seguir`) le manda cada mensaje al vigía en el momento, y el vigía se queda con lo último que DECÍA ALGO
    (`pisaConNada()`); pero el ciclo leía sólo Discord, donde el voto ya era un punto. Medido esa noche: de los tres
    jurados de la fecha, en Discord quedaba UN voto. Acá, si Discord dice nada y el vigía dice algo, manda el vigía; y un
    mensaje borrado vuelve con lo que decía. Sin respuesta del vigía (sin clave, caído) quedan las de Discord, como antes."""
    import en_llamada as EN
    r = EN._ciclo('GET', '/avisos/veredictos-filas')
    if not r or not isinstance(r.get('versiones'), list):
        return filas
    algo = lambda t: bool(re.search(r'[^\W_]', str(t or '')))   # noqa: E731
    vers = {}
    for v in r['versiones']:
        if str(v.get('canal') or '') in (canales or {}):
            vers[(str(v.get('id') or ''), int(v.get('ed') or 0))] = v
    _VERSIONES[0] = sorted(vers.values(), key=lambda v: (int(v.get('ed') or 0), str(v.get('id'))))
    # de cada mensaje, la última versión que decía algo (lo mismo que `pisaConNada()` en el vigía)
    ultima = {}
    for v in _VERSIONES[0]:
        if algo(v.get('texto')):
            ultima[str(v['id'])] = v
    por = {f['id']: f for f in filas}
    rescatados = 0
    for v in ultima.values():
        vid, cid = str(v.get('id') or ''), str(v.get('canal') or '')
        if not vid or cid not in (canales or {}) or int(v.get('pub') or 0) < corte or not algo(v.get('texto')):
            continue
        f = por.get(vid)
        if f is None:
            d = canales[cid]
            f = {'id': vid, 'canal': cid, 'sv': d.get('servidor') or '', 'g': d.get('guild') or '',
                 'autor': str(v.get('autor') or ''), 'pub': int(v.get('pub') or 0), 'ed': int(v.get('ed') or 0),
                 'texto': str(v.get('texto') or '')[:400], 'vigia': 1}
            filas.append(f)
            por[vid] = f
            rescatados += 1
        elif not algo(f.get('texto')):
            f['texto'] = str(v.get('texto') or '')[:400]
            f['vigia'] = 1
            rescatados += 1
    if rescatados:
        print('   🗳️ %d veredicto(s) rescatados del vigía: en Discord ya estaban editados a «.» o borrados' % rescatados)
    return filas


def vidas(s, mem, guilds, completo):
    """Los eventos de vidas de #veredictos, como hallazgos para
    `llaves_a_entrada.py`: `texto` vacío y las batallas en `vidas`.

    🔴 SE GUARDAN EN `datos/veredictos.json`, y no por prolijidad. Una llave
    se puede releer días después —queda en su canal—; un veredicto no:
    atrás vienen cientos de mensajes. Si una batalla quedó empatada en el
    texto, el evento espera a que Dlx diga quién ganó en ✅ Decidir, y eso
    puede tardar más que la ventana de lectura. Sin la copia, el evento se
    perdía justo mientras esperaba la respuesta.

    ⚠️ SE GUARDA EL EVENTO YA ARMADO, NO LOS MENSAJES. El repo es público:
    los mensajes traen la charla de los jueces y quién votó qué, y en git
    quedarían para siempre. Lo que hace falta para cargarlo —quién peleó con
    quién, quién ganó y por cuántos votos— es lo que ya se publica.
    """
    canales = canales_veredictos(s, mem, guilds, completo)
    ahora_ms = int(time.time() * 1000)
    filas = leer_veredictos(s, canales, ahora_ms)
    evs = _unir_vidas(_memoria_veredictos(), veredictos(filas))
    evs = {k: e for k, e in evs.items() if ahora_ms - int(e.get('pub') or 0) <= VER_DIAS * 86400000}
    # 🔑 Y CADA BATALLA CON SU GANADOR, para la llave que no lo dice (02/10/2026): ver `batallas_veredicto()`.
    # Se guardan TODA LA TEMPORADA (`_desde_batallas()`, 21/11/2026): la llave se relee días y semanas después, el
    # veredicto no
    bats = {b['id']: b for b in _memoria_batallas()}
    for b in batallas_veredicto(filas):
        bats[b['id']] = b
    desde = _desde_batallas(ahora_ms)
    bats = {k: b for k, b in bats.items() if int(b.get('pub') or 0) >= desde}
    # 🏟️ LO GUARDADO DE UN CANAL QUE YA NO SE LEE, SE VA (12/10/2026). Los #veredictos de las LIGAS —las seis FMH de
    # Urban, las de DDF y las de Snake Rap— se leían como de eventos: una «RÉPLICA FINAL» de FMH Carimex quedó como la
    # llave «FINAL MCO 🆚 FORCE», y sus batallas servían para decidir el ganador de una llave que no lo dice. Ahora esas
    # categorías están en `categorias_fuera`, y lo que ya se había guardado de ahí sale acá. ⚠️ Sólo si hay canales:
    # sin respuesta de Discord, la lista vacía borraría todo
    vivos = set(canales or {})
    if vivos:
        bats = {k: b for k, b in bats.items() if not b.get('canal') or b['canal'] in vivos}
    _VER_BATALLAS[0] = [bats[k] for k in sorted(bats)]
    # 🔑 Y CADA LLAVE TAL COMO SE JUGÓ (02/10/2026): ver `llaves_de_veredictos()`. Se guardan `VER_DIAS`: FFA vacía
    # #votaciones después de cada evento, y sin la copia la llave verdadera se pierde con el evento siguiente. La que se
    # vuelve a leer reemplaza a la guardada (puede haberse completado)
    lls = {x['id']: dict(x, batallas=tercero_sin_encabezado(x.get('batallas') or [])) for x in _memoria_llaves_v()}
    # 🏁 y sin lo que se le pegó después de su final, si se guardó antes de `tras_la_final()` (FDS, 13/11/2026)
    for k, x in list(lls.items()):
        bs = hasta_la_final(x['batallas'])
        if len(bs) < len(x['batallas']):
            lls[k] = dict(x, batallas=bs, texto=_texto_llave_v(bs))
    # 🔁 y con la réplica fundida en su batalla, si se guardó antes de la regla (RANKED 2, #632): `replicas_fundidas()`
    lls = {k: sin_replicas_guardadas(x) for k, x in lls.items()}
    for x in llaves_de_veredictos(filas):
        lls[x['id']] = x
    lls = {k: x for k, x in lls.items() if ahora_ms - int(x.get('pub') or 0) <= VER_DIAS * 86400000
           and (not vivos or not x.get('canal') or x['canal'] in vivos)}
    _VER_LLAVES[0] = [lls[k] for k in sorted(lls)]
    # ⚖️ Y QUIÉN VOTÓ A QUIÉN, para la ficha de cada jurado: se acumula toda la temporada en `datos/jurados.json` (al
    # lado de `VER_MEMORIA`, así la prueba de abajo escribe en su carpeta de mentira y no en la de verdad)
    try:
        jp = os.path.join(os.path.dirname(VER_MEMORIA), 'jurados.json')
        try:
            with io.open(jp, encoding='utf-8') as f:
                J = json.load(f) or {}
        except (OSError, ValueError):
            J = {}
        vs, ns = votos_jurados(filas)
        # ⚖️ y los que se votan editando un mensaje (FFA): de las versiones que guardó el vigía
        vs.update(votos_en_vivo(_VERSIONES[0], canales))
        if vs or ns:
            J.setdefault('votos', {}).update(vs)
            J.setdefault('nombres', {}).update(ns)
            # 📋 una ronda entera leída como UNA batalla (ver `_tandas()`, 18/11/2026): si el lector de rondas tiene ese
            # mismo mensaje (`<id>:<renglón>`), la de `_tandas()` sobra y está mal. Las viejas se van solas acá
            en_vivo = {k.split(':')[0] for k in J['votos'] if ':' in k}
            for k in [k for k in J['votos'] if ':' not in k and k in en_vivo]:
                del J['votos'][k]
            J['_leeme'] = ('Quién votó a quién en cada batalla de #veredictos (`votos`: {batalla: {a, b, v: {jurado: '
                           "'a'|'b'}}}) y cómo se llama cada jurado. Público por decisión de Dlx (26/10/2026). Lo escribe "
                           'bot/escuchar.py (votos_jurados()); la ficha la arma bot/competencias.py.')
            # 🗑️ de quien pidió salir queda el voto, sin su nombre ni su cuenta (bot/bajas.py)
            import bajas
            bajas.jurados(J, bajas.ids())
            with io.open(jp, 'w', encoding='utf-8', newline='\n') as f:
                json.dump(J, f, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude guardar los votos de los jurados (%s)' % str(e)[:60])
    try:
        os.makedirs(os.path.dirname(VER_MEMORIA), exist_ok=True)
        with io.open(VER_MEMORIA, 'w', encoding='utf-8', newline='\n') as f:
            json.dump({'_leeme': 'Los eventos de vidas de #veredictos ya armados —quién peleó con '
                                 'quién y quién ganó—, para cargarlos aunque ya no estén entre los '
                                 'últimos mensajes del canal; y cada batalla con su ganador '
                                 '(`batallas`), para la llave que no lo dice; y cada llave como se '
                                 'jugó (`llaves`), que manda sobre la del organizador. Sin los '
                                 'mensajes: el repo es público. Lo escribe bot/escuchar.py (vidas()).',
                       'eventos': {k: evs[k] for k in sorted(evs)},
                       'batallas': {k: bats[k] for k in sorted(bats)},
                       'llaves': {k: lls[k] for k in sorted(lls)}},
                      f, ensure_ascii=False, indent=1)
            f.write('\n')
    except OSError as e:
        print('   ⚠️ no pude guardar los veredictos (%s)' % str(e)[:60])
    evs = [evs[k] for k in sorted(evs, key=lambda k: (len(k), k))]
    out = []
    for e in evs:
        d = (canales or {}).get(e['canal']) or {}
        # ⚠️ EL EVENTO EMPIEZA EN LA PRIMERA BATALLA, no en el primer mensaje
        # de la tanda: la SNAKE ARENA arrancó con un mensaje suelto 40 min
        # antes. De acá salen el link, la fecha y la hora del nombre.
        primera = e['batallas'][0][3]
        out.append({'servidor': d.get('servidor') or e['sv'] or '?',
                    'guild': d.get('guild') or e['g'], 'canal': d.get('canal') or '?',
                    'canal_id': e['canal'], 'msg_id': primera, 'autor': '',
                    'cuando': _iso(_ms(primera)), 'editado': _iso(e['ed']),
                    'texto': '', 'partes': 1, 'menciones': {}, 'vidas': e})
    # 🖼️ los votos en imagen que se leyeron acá (`_voto_de_imagen()`), a la misma memoria que las llaves en imagen
    _guardar_ocr_llaves()
    return out


def _prueba_validar_llaves():
    """`validar_llaves_setup()` contra un Discord de mentira (ver la prueba de `_self_check()`)."""
    class R:
        def __init__(self, st, js):
            self.status_code, self._js = st, js

        def json(self):
            return self._js

    class S:
        def get(self, url, timeout=0):
            if '/guilds/9/' in url:
                return R(200, [{'id': '50', 'type': 4, 'name': 'FMS LIGA'}, {'id': '51', 'type': 4, 'name': 'STAFF'},
                               {'id': '101', 'type': 0, 'name': 'llaves', 'parent_id': ''},
                               {'id': '102', 'type': 0, 'name': 'veredictos', 'parent_id': '50'},
                               {'id': '103', 'type': 0, 'name': 'cuadros', 'parent_id': '51'}])
            return R(500, {})
    viejo = _categorias_fuera_prueba[0]
    _categorias_fuera_prueba[0] = {'9': {'50'}}
    try:
        ex = {k: {'servidor': 'Nueve', 'guild': g, 'canal': 'llaves'} for k, g in
              (('101', '9'), ('102', '9'), ('103', '9'), ('104', '9'), ('201', '8'))}
        v = validar_llaves_setup(S(), ex, {'201': {'servidor': 'Ocho', 'guild': '8', 'canal': 'x'}})
        return sorted(v) == ['101', '103', '201'] and v['103']['canal'] == 'cuadros'
    finally:
        _categorias_fuera_prueba[0] = viejo


def _self_check():
    """Que la firma separe una llave de una charla, con casos escritos."""
    llave = ('`[ OCTAVOS ]`\n⌞A⌝ 🆚 ⌞B⌝\n⌞C⌝ 🆚 ⌞D⌝\n'
             '`[ FINAL ]`\n⌞A⌝ 🆚 ⌞C⌝')
    casos = [
        ('una llave de dos rondas', llave, True),
        ('charla que dice OCTAVOS', 'che cuando son los octavos?', False),
        ('charla con un vs', 'yo vs tú cuando quieras', False),
        ('una sola ronda', '`[ FINAL ]`\n⌞A⌝ 🆚 ⌞B⌝', False),
        ('con corchetes', '[OCTAVOS]\n[A] 🆚 [B]\n[C] 🆚 [D]\n'
                          '[FINAL]\n[A] 🆚 [C]', True),
    ]
    mal = 0
    # 🐉 la llave de MATANZA DE DIOSES (12/10/2026): la ronda partida en dos mitades vuelve a ser una, y el adjunto que se
    # llama como una llave es el que se lee, no el flyer que va primero
    _mtz = ('MATANZA DE DIOSES\nCUARTOS\nLuzzano vs MCO\nJuanpa vs Zeta\nCUARTOS\nRoad vs Panchok\nGeas vs Rubik\n'
            'SEMIFINAL\nLuzzano vs Zeta\nSEMIFINAL\nRoad vs Rubik\nFINAL\nRubik vs Zeta')
    _rz = resolver(traducir(plano(juntar_rondas(_mtz))))
    for que, ok in (
            ('una ronda dibujada en dos mitades es UNA: cada cuartos tiene su ganador',
             [x[2] for x in _rz if x[0] == 'CUARTOS'] == ['Luzzano', 'Zeta', 'Road', 'Rubik']),
            ('y la final sin «CAMPEÓN» escrito queda sin ganador (se le pregunta al organizador)',
             [x[2] for x in _rz if x[0] == 'FINAL'] == [None]),
            ('el adjunto que se llama como una llave, aunque venga segundo',
             (adjunto_llave({'attachments': [{'filename': 'Formato_Matanza.jpg', 'content_type': 'image/jpeg'},
                                             {'filename': 'Llaves_Matanza.jpg', 'content_type': 'image/jpeg'}]})
              or {}).get('filename') == 'Llaves_Matanza.jpg'
             and adjunto_llave({'attachments': [{'filename': 'Flyer.jpg', 'content_type': 'image/jpeg'}]}) is None),
            ('el pronóstico de Red Bull Batalla («rb-batalla-llave.png») no es una llave, ni en un canal de llaves',
             adjunto_llave({'attachments': [{'filename': 'rb-batalla-llave.png', 'content_type': 'image/png'}]}) is None
             and llave_de_imagen({'id': '1', 'attachments': [{'filename': 'rb-batalla-llave.png',
                                                             'content_type': 'image/png'}]}, 'llaves') == ''
             and not es_de_red_bull({'attachments': [{'filename': 'Llaves_Matanza.jpg'}]}))):
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    # 👯 DUO STYLE (DDS, 06/11/2026): la IA copió cada dupla como un cruce. Ver `duplas_de_imagen()` y `DUO_STYLE_IA`
    _duo, _mal_leida = DUO_STYLE_IA['1568471424459345951'], DUO_STYLE_IA['1568449521074311238']
    _bombos = pares_con_x(DUO_STYLE_AFICHES)

    def _de_ia(t, pares=_bombos):
        return duplas_de_imagen(traducir(plano(juntar_rondas(sin_vacios(t)))), pares)
    _rd = resolver(_de_ia(_duo))
    _gan = {r: [x[2] for x in _rd if x[0] == r] for r in ('OCTAVOS', 'CUARTOS', 'SEMIFINALES', 'FINAL')}
    _ter = [x[1] for x in _rd if x[0] == 'TERCER LUGAR']
    _ia = traducir(plano(juntar_rondas(sin_vacios(_duo))))
    for que, ok in (
            ('los afiches traen las 16 duplas con «X» (y «OZu / X / HAVO» en tres renglones), pero no «8 X 8»',
             len(_bombos) == 17 and ('OZu', 'HAVO') in _bombos and not any('ENTRADAS' in a + b for a, b in _bombos)),
            # ⚠️ el afiche FORMATO de DUO STYLE (1567992127894593638, 20/11/2026): las cifras pegadas a la «X» son reglas
            ('… ni «SIEMPRE SERÁ 4 X 4 - 5 ENTRADAS» del afiche FORMATO: una cifra suelta pegada a la «X» no es una dupla',
             pares_con_x(['RÉPLICA\nSIEMPRE SERÁ 4 X 4 - 5 ENTRADAS\nY SALDRÁ 1 POR EQUIPO']) == []
             and pares_con_x(['MARK X SEÑOR G']) == [('MARK', 'SEÑOR G')]),
            ('👯 DUO STYLE: las 16 duplas en 8 octavos, con su ganador: «LSD + JEIXDER 🆚 REPLISAN + FECHA»',
             len(_gan['OCTAVOS']) == 8 and _gan['OCTAVOS'][0] == 'LSD + JEIXDER' and all(_gan['OCTAVOS'])
             and [x[1] for x in _rd if x[0] == 'OCTAVOS'][3] == ['SILENCE + KOCHI', 'OZU + HAVO']),
            ('… 4 cuartos y 2 semis con su ganador, cada una en su lugar de la llave',
             _gan['CUARTOS'] == ['LSD + JEIXDER', 'ABRAHAM + NRE', 'SADIK + SOL', 'CHASE + MCO']
             and _gan['SEMIFINALES'] == ['LSD + JEIXDER', 'CHASE + MCO']),
            ('… la final LSD + JEIXDER 🆚 CHASE + MCO, sin campeón escrito: no se inventa',
             [x[1] for x in _rd if x[0] == 'FINAL'] == [['LSD + JEIXDER', 'CHASE + MCO']] and _gan['FINAL'] == [None]),
            ('… y el tercer puesto, las dos que perdieron las semis', _ter == [['ABRAHAM + NRE', 'SADIK + SOL']]),
            ('… con el campeón escrito «CHASE X MCO», gana la dupla',
             [x[2] for x in resolver(_de_ia(_duo + '\nCAMPEÓN: CHASE X MCO')) if x[0] == 'FINAL'] == ['CHASE + MCO']),
            ('la de las 8:44 PM, con los cruces numerados («1: LSD vs JEIXDER»): 8 octavos y 4 cuartos, sin el «1:»',
             [len(b) for _r, b in rondas_de(_de_ia(DUO_STYLE_IA['1568440861061287986']))] == [8, 4]
             and rondas_de(_de_ia(DUO_STYLE_IA['1568440861061287986']))[0][1][0] == ['LSD + JEIXDER', 'REPLISAN + FECHA']),
            ('sin el afiche no alcanza con que pasen las dos: hacen falta las dos pruebas', _de_ia(_duo, ()) == _ia),
            ('la imagen mal leída (las semis repetidas) queda como vino', _de_ia(_mal_leida) == traducir(plano(
                juntar_rondas(sin_vacios(_mal_leida))))),
            # lo que la IA agregó de suyo en la imagen de las 7:42 PM (1568425388466503812): no es el podio
            ('«No hay información sobre el ganador… CAMPEÓN.» no es un campeón: se va, y la final sigue sin ganador',
             [x[2] for x in resolver(_de_ia(_duo + '\nNo hay información sobre el ganador, por lo que no se puede '
                                            'escribir el renglón de CAMPEÓN.')) if x[0] == 'FINAL'] == [None]
             and 'No hay' not in _de_ia(_duo + '\nNo hay información sobre el ganador… CAMPEÓN.')),
            ('una llave de 1 contra 1 no cambia, aunque sus nombres estén en un afiche con «X»',
             _de_ia(_mtz, [('Luzzano', 'MCO'), ('Juanpa', 'Zeta')]) == traducir(plano(juntar_rondas(sin_vacios(_mtz))))),
            # la misma copia, con un cuartos que la IA hubiera leído mal: las dos duplas del primer octavo
            ('dos que pasan del mismo cruce no son duplas: queda como vino',
             _de_ia(_duo.replace('CUARTOS\nLSD vs JEIXDER\nMARK vs SEÑOR G', 'CUARTOS\nLSD vs JEIXDER\nREPLISAN vs FECHA'))
             == traducir(plano(juntar_rondas(sin_vacios(_duo.replace('CUARTOS\nLSD vs JEIXDER\nMARK vs SEÑOR G',
                                                                     'CUARTOS\nLSD vs JEIXDER\nREPLISAN vs FECHA'))))))):
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    # 🖼️ el voto que es una imagen (12/10/2026, `_voto_de_imagen()`): lo ya leído de la memoria, sin red. Una captura
    # que nombra a uno solo de los dos vota; un GIF sin nombres no
    _mem0 = _OCR['mem']
    _OCR['mem'] = {'msgs': {'voto:300:9': {'texto': 'GANA\nDELUXE 🇦🇷'}, 'voto:301:9': {'texto': 'jaja'}}, 'cambio': False}
    _f = [{'id': '100', 'canal': 'c', 'sv': 'SR', 'g': 'g', 'autor': 'o', 'pub': 1, 'ed': 1,
           'texto': '# DELUXE 🇦🇷 VS JIMMY 🇵🇪'},
          {'id': '200', 'canal': 'c', 'sv': 'SR', 'g': 'g', 'autor': 'j1', 'pub': 2, 'ed': 2, 'texto': 'DELUXE'},
          {'id': '250', 'canal': 'c', 'sv': 'SR', 'g': 'g', 'autor': 'j2', 'pub': 3, 'ed': 3, 'texto': 'JIMMY'}] + [
          {'id': i, 'canal': 'c', 'sv': 'SR', 'g': 'g', 'autor': j, 'pub': 4, 'ed': 4, 'texto': '',
           'img': {'id': '9', 'url': 'u', 'w': 1, 'h': 1}} for i, j in (('300', 'j3'), ('301', 'j4'))]
    _v = _tandas(_f)[0]['bs'][0]['votos']
    _OCR['mem'] = _mem0
    if _v != {'j1': 'a', 'j2': 'b', 'j3': 'a'}:
        print('   ❌ el voto en imagen: %s' % _v)
        mal += 1
    # 🆚 una batalla de 3 a 5 MCs cierra la de dos que venía (FFA, NEW GENESIS, 17/11/2026: ver `_tandas()`)
    _f = [{'id': str(i), 'canal': 'c', 'sv': 'FFA', 'g': 'g', 'autor': 'e', 'pub': i, 'ed': i, 'texto': t}
          for i, t in enumerate(['OKAM 🆚 PARK JI SUNG', 'PARK JI SUNG', 'ZA 🆚 OKAM 🆚 MELOMANIACO 🆚 JULT',
                                 'ZA X MELOMANIACO', 'OKAM', 'TAM 🆚 OKAM', 'OKAM',
                                 'SNOW (R) 🆚 MELOMANIACO 🆚 RAIZER', 'SNOW', '⌞A⌝ 🆚 ⌞B⌝ 🆚 ⌞C⌝', 'A'], 1)]
    _T = _tandas(_f)[0]
    _ok = [(b['a'], b['votos']) for b in _T['bs']] == [('OKAM', {'e': 'b'}), ('TAM', {'e': 'b'})]
    print('   %s una de 4 MCs que nombra a OKAM no le da vuelta el voto de OKAM 🆚 PARK JI SUNG%s'
          % ('✅' if _ok else '❌', '' if _ok else ': %s' % [(b['a'], b['b'], b['votos']) for b in _T['bs']]))
    mal += not _ok
    # 🔥 y las de 3 a 5 se guardan con su voto (18/11/2026): la réplica no vota, «(R)» no es del nombre, y una ronda de
    # FFA con `⌞⌝` no se guarda acá (es de `votos_en_vivo()`)
    _hs = [(b['lados'], b['votos']) if b else None for b in _T.get('ms') or []]
    _ok = _hs == [(['ZA', 'OKAM', 'MELOMANIACO', 'JULT'], {'e': 'OKAM'}), (['SNOW', 'MELOMANIACO', 'RAIZER'], {'e': 'SNOW'}), None]
    _vj = votos_jurados(_f)[0]
    _ok = _ok and _vj.get('3', {}).get('lados') == ['ZA', 'OKAM', 'MELOMANIACO', 'JULT'] and _vj['3']['v'] == {'e': 'OKAM'}
    print('   %s las de 3 a 5 MCs se guardan con su voto, sin la réplica ni el «(R)»%s' % ('✅' if _ok else '❌', '' if _ok else ': %s' % _hs))
    mal += not _ok
    # 📋 la ronda entera en un mensaje no es una batalla: los votos que la siguen no son de su primer renglón
    _f = [{'id': str(i), 'canal': 'c', 'sv': 'FFA', 'g': 'g', 'autor': a, 'pub': i, 'ed': i, 'texto': t}
          for i, (a, t) in enumerate([('o', '⌞ERIAN⌝ 🆚 ⌞ISABELLA⌝\n⌞TNOR⌝ 🆚 ⌞YINN⌝'), ('j', 'ISABELLA'), ('o', 'OKAM 🆚 TAM'), ('j', 'TAM')], 1)]
    _T = _tandas(_f)[0]
    _ok = [(b['a'], b['votos']) for b in _T['bs']] == [('OKAM', {'j': 'b'})] and votos_jurados(_f)[0].keys() == {'3'}
    print('   %s la ronda entera en un mensaje (`⌞ERIAN⌝ 🆚 ⌞ISABELLA⌝` y otra abajo) no es una batalla: nadie le vota%s'
          % ('✅' if _ok else '❌', '' if _ok else ': %s' % [(b['a'], b['b'], b['votos']) for b in _T['bs']]))
    mal += not _ok
    # ⚔️ la réplica con un nombre de dos letras no es un voto (`_es_replica()`); «X LA MÍNIMA» sí lo es
    _f = [{'id': str(i), 'canal': 'c', 'sv': 'FFA', 'g': 'g', 'autor': a, 'pub': i, 'ed': i, 'texto': t}
          for i, (a, t) in enumerate([('o', 'NC 🆚 ZA 🆚 MELOMANIACO'), ('e', 'ZA X MELOMANIACO'), ('o', 'ZA 🆚 MELOMANIACO'),
                                      ('e', 'ZA X MELOMANIACO'), ('j', 'MELOMANIACO X LA MÍNIMA')], 1)]
    _T = _tandas(_f)[0]
    _ok = _T['ms'][0]['votos'] == {} and _T['bs'][0]['votos'] == {'j': 'b'}
    print('   %s «ZA X MELOMANIACO» es la réplica, no un voto (en una de tres y en una de dos); «MELOMANIACO X LA MÍNIMA» sí vota%s'
          % ('✅' if _ok else '❌', '' if _ok else ': %s %s' % (_T['ms'][0]['votos'], _T['bs'][0]['votos'])))
    mal += not _ok
    # 🔑 «CAMPEÓN: TEAM ANDRES» (DDF, CIUDAD GÓTICA, 27/09/2026; Cronox, 08/10/2026): ver `equipo_de_uno()`
    print('\n  el equipo campeón nombrado por uno de los suyos')
    gotica = ('# CIUDAD GOTICA\n  SEMIFINAL\n⌞ANDRES🇨🇱⌝+ ⌞NEXUZ🇵🇪⌝ 🆚  ⌞CRONOX🇨🇱⌝+ ⌞LEONAR-T🇲🇽⌝\n'
              '⌞MR.LABURO🇨🇴⌝+ ⌞RICARDFLEX🇪🇨⌝ 🆚 ⌞MCO🇦🇷⌝+ ⌞MINIBOY🇨🇱⌝\n GRAN - FINAL \n'
              '⌞LEONAR-T🇲🇽⌝+ ⌞CRONOX🇨🇱⌝+ ⌞ANDRES🇨🇱⌝ 🆚  ⌞MCO🇦🇷⌝+ ⌞MINIBOY🇨🇱⌝+ ⌞MR.LABURO🇨🇴⌝\n'
              '** `CAMPEÓN`  : TEAM ANDRES🇨🇱🇨🇱🇲🇽**\n**  `SEGUNDO LUGAR`  : TEAM MCO🇦🇷🇨🇱🇨🇴**\n')
    fin_g = [x for x in resolver(gotica) if x[0] == 'FINAL']
    for que, ok in [
        ('«TEAM ANDRES» gana con el lado que tiene a ANDRES',
         len(fin_g) == 1 and norm(fin_g[0][2] or '') == norm('LEONAR-T + CRONOX + ANDRES')),
        ('y no si los dos lados lo tienen, ni si no es un equipo',
         equipo_de_uno('TEAM ZZ', ['ZZ + A', 'ZZ + B']) is None and equipo_de_uno('TEAM ZZ', ['ZZ', 'A + B']) is None),
    ]:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    # 🏰 LA FASE PREVIA EN OTRO MENSAJE (VALHALLA VOL1, 05/10/2026): ver `con_fase_previa()`
    print('\n  la fase previa en otro mensaje')
    fase = ('🏰 COPA X 🏰\n\nFILTROS\n\n### ⚔️ ENFRENTAMIENTO 1\n* ANA 🇦🇷\n* BEA 🇨🇱\n* CAMI 🇻🇪\n* DORA 🇲🇽\n'
            '### ⚔️ ENFRENTAMIENTO 2\n* EVA 🇨🇴\n* FLOR 🇵🇪\n* GABI 🇺🇾\n* ANA 🇦🇷\n')
    lla = {'cuando': '2026-10-04T23:05:00+00:00',
           'texto': '# OTRO NOMBRE\nCUARTOS\n[ANA] VS [EVA]\n[BEA] VS [FLOR]\nFINAL\n[ANA] VS [BEA]\n'}
    fp = fase_previa(fase)
    t2, mid = con_fase_previa(lla, [('2026-10-04T21:13:00+00:00', '9', fp)]) if fp else (None, None)
    lejos, _m = con_fase_previa(lla, [('2026-10-04T10:00:00+00:00', '9', fp)]) if fp else (None, None)
    otra, _m2 = con_fase_previa(dict(lla, texto='# Z\nCUARTOS\n[QUI] VS [RO]\n[SA] VS [TE]\nFINAL\n[QUI] VS [SA]\n'),
                                [('2026-10-04T21:13:00+00:00', '9', fp)]) if fp else (None, None)
    for que, ok in [
        ('una fase por grupos sin llave se reconoce, con su título', bool(fp) and fp[0] == 'COPA X' and len(fp[1]) == 2),
        ('se junta con la llave que viene después: su título manda y cada uno va una vez',
         bool(t2) and mid == '9' and t2.startswith('# COPA X\nFILTROS\n') and t2.count('ANA') == 3),
        ('no si la fase es de más de 8 horas antes', lejos is None),
        ('ni si la llave es de otra gente', otra is None),
        ('una llave nunca es una fase previa', fase_previa(lla['texto']) is None),
    ]:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    # 🔴 y la que ya tuvo su fase la tiene siempre (revisión del 05/10/2026): sin la fase en la ventana, el mismo texto
    g = {}
    lla2 = dict(lla, msg_id='77', canal_id='5')
    p1, m1 = fase_de_llave(lla2, [('2026-10-04T21:13:00+00:00', '9', fp)], g) if fp else (None, None)
    p2, m2 = fase_de_llave(lla2, [], g)
    p3, m3 = fase_de_llave(dict(lla2, texto=lla2['texto'].replace('[BEA] VS [FLOR]', '[BEA] VS [ZOE]')
                                .replace('[ANA] VS [EVA]', '[QUI] VS [RO]')), [], g)
    import tempfile
    tmp = os.path.join(tempfile.mkdtemp(), 'fases.json')
    escrito = guardar_fases(g, tmp)
    for que, ok in [
        ('la primera vez se guarda la fase de la llave', bool(p1) and m1 == '9' and g.get('77', {}).get('titulo') == 'COPA X'),
        ('sin la fase en la ventana, la llave sale igual: el mismo título y los mismos grupos', p2 == p1 and m2 == '9'),
        ('y aunque la llave se edite y baje del 75 % en común, sigue con su fase', bool(p3) and p3.startswith('# COPA X')),
        ('se guarda y se vuelve a leer igual', escrito and fases_guardadas(tmp) == g and not guardar_fases(g, tmp)),
    ]:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    print('\n  la firma')
    for que, txt, esperado in casos:
        ok = es_llave(txt) == esperado
        mal += not ok
        print('   %s %-26s %s' % ('✅' if ok else '🔴', que,
                                  'es llave' if esperado else 'NO es llave'))
    # 🎤 el cypher sin batallas (LA SUPERVIVENCIA, 05/11/2026): con podio entra; la lista sola, no
    sup = ('`[ORDEN DEL CHYPHER]`\n# ANA 💀\n# BETO\n# CIRO 💀\n# DANI 🏅 **4to lugar**\n# EVA\n# FEDE\n# GUS 💀\n\n'
           '🥇 : fede\n🥈 : betto\n🥉 : eva\n🏅 :dani')
    lista = '[ CYPHER ]\n# ANA\n# BETO\n# CIRO\n# DANI\n# EVA\n'
    for que, ok in [
        ('un cypher con podio es una llave aunque no tenga batallas', es_cypher(sup) and not es_llave(sup)),
        ('con el campeón en su renglón, también', es_cypher(lista + '\n🏆 CAMPEÓN: beto')),
        ('la lista sola no (es el orden de antes de jugar), ni «el campeón se lleva…»',
         not es_cypher(lista) and not es_cypher(lista + '\nel campeón se lleva el rol')),
    ]:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🔴 LAS LINEAS PARTIDAS, QUE COSTARON LA MITAD DE LA PRIMERA LLAVE
    # DE LA T1. Medido el 22/09/2026 contra «EL RAP FECHA 5»: el mensaje
    # tenia 7 batallas y entraron 4, sin final y sin campeon. Los tres
    # casos son los tres que tenia ese mensaje.
    print('\n  las líneas partidas')
    partidas = [
        # un equipo cuyo `⌝` esta en la linea siguiente
        ('un equipo cortado en dos líneas',
         '`[ FINAL ]`\n⌞A + B +\nC⌝ 🆚 ⌞D⌝', 1, ['A + B + C', 'D']),
        # delimitadores balanceados y el rival abajo
        ('el rival en la línea de abajo',
         '`[ FINAL ]`\n⌞A⌝ 🆚 \n⌞B⌝', 1, ['A', 'B']),
        # una batalla a tres, repartida en tres lineas
        ('una batalla a tres, en tres líneas',
         '`[ FINAL ]`\n⌞A +\nB⌝ 🆚 ⌞C⌝ 🆚 ⌞D +\nE⌝', 1, None),
    ]
    for que, txt, nbat, esp in partidas:
        rs = rondas_de(txt)
        bats = rs[0][1] if rs else []
        ok = len(bats) == nbat and (esp is None or bats[0] == esp)
        mal += not ok
        print('   %s %-36s %s' % ('✅' if ok else '🔴', que,
                                  ' 🆚 '.join(bats[0]) if bats else 'nada'))
    # ⚠️ Y QUE NO PEGUE DE MAS: una linea sana no arrastra a la de abajo.
    rs = rondas_de(llave)
    ok = sum(len(b) for _, b in rs) == 3
    mal += not ok
    print('   %s %-36s %d batalla(s)'
          % ('✅' if ok else '🔴', 'una llave sana no se pega sola',
             sum(len(b) for _, b in rs)))

    print('\n  el ganador por la ronda siguiente')
    r = resolver(llave)
    esp = [('OCTAVOS', 'A'), ('OCTAVOS', 'C'), ('FINAL', None)]
    for (ronda, b, g, _), (er, eg) in zip(r, esp):
        ok = ronda == er and g == eg
        mal += not ok
        print('   %s %-10s %-14s -> %s' % ('✅' if ok else '🔴', ronda,
                                           ' vs '.join(b), g or '—'))

    # 🔑 LA DOBLE ELIMINACIÓN (Dlx, 07/10/2026): el que pierde también sigue —baja a perdedores—, así que el ganador
    # sale de DÓNDE sigue. Ver `_resolver_doble()`. La de 8 de la plantilla de PLEXKITS, y la revancha de la final
    print('\n  la doble eliminación: el ganador por dónde sigue')
    doble = ('**WINNER BRACKET**\nMATCH 1: Pedro vs Luis\nMATCH 2: Ema vs Xavi\nMATCH 3: Kira vs Ivan\n'
             'MATCH 4: Tomi vs Sole\nMATCH 7: Pedro vs Ema\nMATCH 8: Kira vs Tomi\nMATCH 11: Pedro vs Kira\n'
             '**LOSER BRACKET**\nMATCH 5: Luis vs Xavi\nMATCH 6: Ivan vs Sole\nMATCH 9: Ema vs Xavi\n'
             'MATCH 10: Tomi vs Sole\nMATCH 12: Ema vs Tomi\nMATCH 13: Kira vs Ema\n**GRAN FINAL**\n'
             'MATCH 14: Pedro vs Kira\n%sCAMPEÓN: %s\n')
    for que, txt, esp in [
        ('invicto', doble % ('', 'Pedro'),
         ['Pedro', 'Ema', 'Kira', 'Tomi', 'Pedro', 'Kira', 'Pedro', 'Xavi', 'Sole', 'Ema', 'Tomi', 'Ema', 'Kira',
          'Pedro']),
        ('con revancha', doble % ('MATCH 15: Pedro vs Kira\n', 'Kira'),
         ['Pedro', 'Ema', 'Kira', 'Tomi', 'Pedro', 'Kira', 'Pedro', 'Xavi', 'Sole', 'Ema', 'Tomi', 'Ema', 'Kira',
          'Kira', 'Kira']),
    ]:
        gan = [g for _, _, g, _ in resolver(traducir(txt))]
        ok = gan == esp
        mal += not ok
        print('   %s %-14s %s' % ('✅' if ok else '🔴', que, ' · '.join(x or '—' for x in gan)))
    # 🖼️ y lo que la IA devolvió de verdad de la plantilla llena (07/10/2026): el MATCH 14 dos veces —adentro de
    # perdedores y en la final— y el 15 vacío. Ver `sin_vacios()`
    ia = ('Double Elimination Bracket: 8 Team\nWINNER BRACKET\nMATCH 1: Snow vs Oasis\nMATCH 7: Snow vs Velatz\n'
          'MATCH 11: Snow vs Six\nLOSER BRACKET\nMATCH 5: Oasis vs Neo\nMATCH 13: Six vs Velatz\n'
          'MATCH 14: Snow vs Six\nMATCH 15: \nMATCH 6: ? vs ?\nGRAN FINAL\nMATCH 14: Snow vs Six\nCAMPEÓN: ?\n')
    lim = sin_vacios(ia).splitlines()
    ok = (lim.count('MATCH 14: Snow vs Six') == 1 and lim.index('MATCH 14: Snow vs Six') > lim.index('GRAN FINAL')
          and not any('MATCH 15' in l or '?' in l for l in lim))
    mal += not ok
    print('   %s la copia de la IA: el MATCH repetido vale en la final, y lo vacío se va' % ('✅' if ok else '🔴'))
    # 🔑 la de FFA de verdad (07/10/2026): la de perdedores en OTRO mensaje de OTRA persona se pega; media hora
    # después, no. Ver `unir_partidas()`
    try:
        with io.open(os.path.join(BASE, 'bot', 'llaves_casos.json'), encoding='utf-8') as f:
            dob = next(c for c in json.load(f)['casos'] if 'Doble Eliminación Vol. 2' in c['que'])
        corte = dob['texto'].index('`[ Lost Bracket 1st round ]`')

        def _m(i, autor, txt):
            return {'id': str(i), 'content': txt, 'author': {'id': autor}}
        base = 1557580309124485192
        juntas = unir_partidas([_m(base, 'uno', dob['texto'][:corte]), _m(base + (2000 << 22), 'otro', dob['texto'][corte:])])
        lejos = unir_partidas([_m(base, 'uno', dob['texto'][:corte]), _m(base + ((31 * 60000) << 22), 'otro', dob['texto'][corte:])])
        t2 = traducir(plano(juntas[0]['content'])) if len(juntas) == 1 else ''
        ok = len(juntas) == 1 and es_doble(rondas_de(t2)) and len(lejos) == 2
    except Exception as e:                               # noqa: BLE001
        ok, t2 = False, str(e)
    mal += not ok
    print('   %s la de perdedores de otra persona se pega a la llave (FFA, Doble Eliminación Vol. 2)' % ('✅' if ok else '🔴'))
    # y «los ganadores pasan» de una llave común no la vuelve doble
    ok = not es_doble(rondas_de('`[ SEMIFINALES ]`\nlos ganadores pasan\n⌞A⌝ 🆚 ⌞B⌝\n`[ FINAL ]`\n⌞A⌝ 🆚 ⌞C⌝'))
    mal += not ok
    print('   %s «los ganadores pasan» no es la llave de ganadores' % ('✅' if ok else '🔴'))

    # 🔴 EL BUG QUE YA TUVE: iterar la tupla en vez de las batallas hacia
    # que los nombres matchearan contra las letras de la ronda. Un nombre
    # de una letra lo destapa.
    print('\n  que no matchee contra el nombre de la ronda')
    trampa = ('`[ CLASIFICATORIAS ]`\n⌞C⌝ 🆚 ⌞L⌝\n⌞A⌝ 🆚 ⌞S⌝\n'
              '`[ FINAL ]`\n⌞Z⌝ 🆚 ⌞Y⌝')
    gan = [g for _, _, g, _ in resolver(trampa)[:2]]
    ok = all(x is None for x in gan)
    mal += not ok
    print('   %s ninguno de C/L/A/S gana por decir «CLASIFICATORIAS»: %s'
          % ('✅' if ok else '🔴', gan))

    # 🔴 LOS OCHO GANADORES INVENTADOS. Medido el 21/09/2026 sobre las
    # 25 llaves vivas: 8 de 202 batallas devolvian como ganador un texto
    # que no es ninguno de los dos lados. Eso es peor que un hueco —
    # entra a `Resultados` como puntos de alguien que no existe.
    print('\n  el campeón tiene que ser uno de los que pelearon')
    base = '`[ SEMIFINALES ]`\n⌞A⌝ 🆚 ⌞B⌝\n⌞C⌝ 🆚 ⌞D⌝\n`[ FINAL ]`\n'
    for que, txt, esp in [
        ('dice el nombre', base + '⌞A⌝ 🆚 ⌞C⌝\nCAMPEON: A', 'A'),
        ('con markdown y bandera',
         base + '⌞A⌝ 🆚 ⌞C⌝\n**__CAMPEON:A:flag_ve:__**', 'A'),
        ('`1ER PUESTO` también cuenta',
         base + '⌞A⌝ 🆚 ⌞C⌝\n:1ER PUESTO:┋ C', 'C'),
        # VERSO ELITE MATS (CH, 15/11/2026): «🥇 PRIMER LUGAR: …»
        ('`PRIMER LUGAR` también',
         base + '⌞A⌝ 🆚 ⌞C⌝\nPRIMER LUGAR: C', 'C'),
        # COMPE CHOP NUEVO CEO (CH, 13/11/2026): la final y el campeón, los dos como mención
        ('el campeón con la misma mención que un lado',
         base + '[<@425>] 🆚 [<@897>]\nCAMPEÓN👑 🥇🏆 : < <@425> >', '<@425>'),
        ('una mención no inventa a nadie',
         base + '⌞A⌝ 🆚 ⌞C⌝\nCAMPEON: <@1345962362615894027>', None),
        ('un equipo de tres tampoco',
         base + '⌞A⌝ 🆚 ⌞C⌝\nCAMPEON: X + Y + Z', None),
        ('ni una frase suelta',
         base + '⌞A⌝ 🆚 ⌞C⌝\nCAMPEON DEL TORNEO 🏆', None),
        # 🔴 `SUBCAMPEON` MATCHEA `CAMPEON`. Hoy anda por el orden en que
        # la gente escribe: la linea del campeon va arriba y `search` se
        # queda con la primera. Si una llave anuncia solo al subcampeon,
        # sin esto el ganador sale dado vuelta.
        ('el SUBCAMPEÓN no es el campeón',
         # 19/12/2026: y si es lo único que la llave dice, en una final de dos el campeón es el otro (antes, «sin campeón»)
         base + '⌞A⌝ 🆚 ⌞C⌝\nSUBCAMPEON: C', 'A'),
        ('ni el SUB-CAMPEÓN con guion',
         base + '⌞A⌝ 🆚 ⌞C⌝\nSUB-CAMPEÓN: C', 'A'),
        # el título en una línea y el nombre en la de abajo
        ('el nombre en el renglón siguiente',
         base + '⌞A⌝ 🆚 ⌞C⌝\n`🏆` CAMPEÓN DEL TORNEO `🏆`\n`👑` 『C』',
         'C'),
        ('pero si abajo tampoco hay nadie, no inventa',
         base + '⌞A⌝ 🆚 ⌞C⌝\n`🏆` CAMPEÓN DEL TORNEO `🏆`\nGracias a todos',
         None),
    ]:
        r = resolver(txt)
        fin = [x for x in r if x[0] == 'FINAL']
        g = fin[0][2] if fin else '(sin final)'
        ok = g == esp
        mal += not ok
        print('   %s %-34s -> %s' % ('✅' if ok else '🔴', que, g or '—'))

    print('\n  un equipo es un conjunto, no una cadena')
    for que, txt, esp in [
        ('el mismo dúo al revés',
         '`[ OCTAVOS ]`\n⌞A+B⌝ 🆚 ⌞C+D⌝\n⌞E+F⌝ 🆚 ⌞G+H⌝\n'
         '`[ FINAL ]`\n⌞B+A⌝ 🆚 ⌞E+F⌝', 'A+B'),
        # 🔴 UN INTEGRANTE NO ES EL EQUIPO. Si alcanzara con que uno
        # coincida, `A+B` pasaria porque `A+Z` gano en la otra llave, y
        # eso es un ganador inventado con otra forma.
        ('un integrante suelto NO alcanza',
         '`[ OCTAVOS ]`\n⌞A+B⌝ 🆚 ⌞C+D⌝\n⌞E+F⌝ 🆚 ⌞G+H⌝\n'
         '`[ FINAL ]`\n⌞A+Z⌝ 🆚 ⌞E+F⌝', None),
        ('y una persona sola sigue siendo una persona',
         '`[ OCTAVOS ]`\n⌞A⌝ 🆚 ⌞C⌝\n⌞E⌝ 🆚 ⌞G⌝\n'
         '`[ FINAL ]`\n⌞A⌝ 🆚 ⌞E⌝', 'A'),
    ]:
        r = [x for x in resolver(txt) if x[0] == 'OCTAVOS']
        g = r[0][2] if r else '(sin octavos)'
        ok = g == esp
        mal += not ok
        print('   %s %-34s -> %s' % ('✅' if ok else '🔴', que, g or '—'))

    # la misma regla en la linea del campeon, que es donde aparecio:
    # `1ER PUESTO: TAM+RIZAS+CUTULÚ` contra el lado `CUTULÚ+RIZAS+TAM`
    print('\n  y también cuando el campeón es el equipo')
    for que, txt, esp in [
        ('el campeón, con los nombres en otro orden',
         '`[ SEMIFINALES ]`\n⌞A+B⌝ 🆚 ⌞C+D⌝\n⌞E+F⌝ 🆚 ⌞G+H⌝\n'
         '`[ FINAL ]`\n⌞A+B⌝ 🆚 ⌞E+F⌝\nCAMPEON: B+A', 'A+B'),
        ('pero no si cambia un integrante',
         '`[ SEMIFINALES ]`\n⌞A+B⌝ 🆚 ⌞C+D⌝\n⌞E+F⌝ 🆚 ⌞G+H⌝\n'
         '`[ FINAL ]`\n⌞A+B⌝ 🆚 ⌞E+F⌝\nCAMPEON: A+Z', None),
    ]:
        r = [x for x in resolver(txt) if x[0] == 'FINAL']
        g = r[0][2] if r else '(sin octavos)'
        ok = g == esp
        mal += not ok
        print('   %s %-34s -> %s' % ('✅' if ok else '🔴', que, g or '—'))

    # 🔴 LA MENCION SE RESUELVE CON EL PADRON, Y EL ID REPETIDO ES REAL.
    # `979878316846768139` figura como Oasis y como Fullylo4ded: un
    # dict se queda con uno y descarta al otro sin decirlo. Por eso
    # `ids` es una lista y el que decide es quien peleo.
    print('\n  la mención del campeón, contra el padrón')
    basem = ('`[ SEMIFINALES ]`\n⌞Konan⌝ 🆚 ⌞Bau⌝\n⌞Vize⌝ 🆚 ⌞Val⌝\n'
             '`[ FINAL ]`\n⌞Konan⌝ 🆚 ⌞Vize⌝\n')
    for que, txt, ids, esp in [
        ('el ID es de uno de los dos', basem + 'CAMPEON: <@11>',
         {'11': ['Konan']}, 'Konan'),
        ('el ID repetido: gana el que peleó', basem + 'CAMPEON: <@11>',
         {'11': ['Oasis', 'Vize']}, 'Vize'),
        ('y en el otro orden también', basem + 'CAMPEON: <@11>',
         {'11': ['Vize', 'Oasis']}, 'Vize'),
        ('un ID que no está en el padrón', basem + 'CAMPEON: <@99>',
         {'11': ['Konan']}, None),
        ('un ID de alguien que no peleó', basem + 'CAMPEON: <@11>',
         {'11': ['Bloody']}, None),
        ('sin padrón, no inventa', basem + 'CAMPEON: <@11>', None, None),
    ]:
        r = resolver(txt, ids=ids)
        fin = [x for x in r if x[0] == 'FINAL']
        g = fin[0][2] if fin else '(sin final)'
        ok = g == esp
        mal += not ok
        print('   %s %-34s -> %s' % ('✅' if ok else '🔴', que, g or '—'))

    mal += _check_dialectos()
    mal += _check_duplas_numeradas()
    mal += _check_cadencia()
    mal += _check_veredicto_ganador()
    mal += _check_votos_en_vivo()
    mal += _check_llave_veredictos()
    mal += _check_tercero()
    mal += _check_lado_corto()
    mal += _check_numero_de_cruce()
    mal += _check_mencion_siguiente()
    mal += _check_vivo_igual()
    mal += _check_corona()
    mal += _check_renglon()
    mal += _check_con_y()
    mal += _check_replica()
    mal += _check_ronda_numero()
    print('\n  la Parte 2 de la guía: cupo vacío, letras de fantasía')
    casos = [
        ('`X 🆚 [SUPLENTE]` no es una batalla',
         nombres_de_linea('⌞Ana⌝ 🆚 [SUPLENTE]') == []),
        ('en una de tres, el cupo vacío se cae y quedan dos',
         nombres_de_linea('⌞Ana⌝ 🆚 ⌞Beto⌝ 🆚 [SUPLENTE]') == ['Ana', 'Beto']),
        ('`𝐕𝐒` separa como `vs`',
         nombres_de_linea(plano('Ana 𝐕𝐒 Beto')) == ['Ana', 'Beto']),
        ('`𝐂𝐔𝐀𝐑𝐓𝐎𝐒` es un encabezado',
         [r for r, _b in rondas_de('𝐂𝐔𝐀𝐑𝐓𝐎𝐒\nAna 𝐕𝐒 Beto\n'
                                   '𝐅𝐈𝐍𝐀𝐋\nAna 𝐕𝐒 Caro')]
         == ['CUARTOS', 'FINAL']),
        ('las tildes y las banderas no se tocan',
         plano('Ñandú 🇦🇷 Tökïo') == 'Ñandú 🇦🇷 Tökïo'),
        ('`(P)` y `pokemon` son la marca; `Pepe` no',
         bool(POKEMON.search('Axinu (P)')) and bool(POKEMON.search('Luzzano pokemon'))
         and not POKEMON.search('Pepe (Perú)')),
        # 🔑 la NAVE DE FUNA (Dlx, 29/09/2026): la fase es una lista con ❌
        ('nave de funa: la lista de la fase, con quién cayó, en los tres estilos',
         funa_de('[ NAVE DE FUNA ]\n[ FASE DE ELIMINACIÓN ]\n> ⌞ Dnk🇦🇷 ⌝ ❌\n> ⌞ Heat🇵🇷 ⌝\n'
                 '> ⌞ Sombra🇵🇷 ⌝\n> ⌞ Xubaru🇻🇪 ⌝❌\n[ FINAL ]\n⌞ Heat🇵🇷 ⌝ 🆚 ⌞ Sombra🇵🇷 ⌝')
         == [('Dnk🇦🇷', True), ('Heat🇵🇷', False), ('Sombra🇵🇷', False), ('Xubaru🇻🇪', True)]
         and funa_de('nave de funa:\n\n1 - [Black demon] ❌\n2 - [Darkomc] ❌\n4 - [Tam]\n'
                     '9 - [multi]\n\nFinal\n\n[Guess] 🆚 [tam]')[0] == ('Black demon', True)
         and len(funa_de('[ FASE DE ELIMINACIÓN ]\n『 Xplicit🇨🇱』\n『Rbk 🇻🇪』\n『Mco 🇦🇷』\n'
                         '『NC🇦🇷』\n[ FINAL ]\n⌞ Mco 🇦🇷 ⌝ 🆚 ⌞ NC🇦🇷 ⌝') or []) == 4),
        ('una llave común no es una nave de funa, aunque se llame «Cypher»',
         funa_de('# CYPHER CUP\n# CUARTOS\n[A] 🆚 [B]\n[C] 🆚 [D]\n# FINAL\n[A] 🆚 [C]') is None),
        ('el podio con medallas: 🥇 tam; «🥇 CAMPEÓN: X» lo lee la línea del campeón',
         medallas_de('🥇 tam\n🥈 guess\n🥉 multi') == {1: 'tam', 2: 'guess', 3: 'multi'}
         and medallas_de('🥇 𝄆 CAMPEÓN: 27 🇺🇸 + PIYI 🇲🇽') == {}),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🔑 LAS FORMAS DEL 01/10/2026: medidas sobre las 30 llaves de la T1
    print('\n  el refuerzo, la «R», el nombre que crece y la negrita')
    ref = resolver('# SEMI - FINAL\n[MAKMA 🇻🇪 + SNOW 🇨🇴] 🆚 [NEO 🇦🇷 + ENEK 🇪🇸]\n'
                   '[A 🇦🇷 + B 🇦🇷] 🆚 [C 🇦🇷 + D 🇦🇷]\n'
                   '# FINAL\n[ENEK 🇪🇸 + NEO 🇦🇷  (EZE 🇦🇷)] 🆚 [(EZE 🇦🇷) C 🇦🇷 + D 🇦🇷]')
    crece = resolver('# OCTAVOS\n[MATI🇦🇷] 🆚 [MTZ🇲🇽]\n[SNOW🇨🇴] 🆚 [MAKMA🇻🇪]\n'
                     '# CUARTOS\n[SNOW🇨🇴] 🆚 [MATICERNA🇦🇷]')
    _manija = ('# OCTAVOS\n[Blitz 🇵🇪] 🆚 [Number 🇺🇾]\n[Number 🇻🇪] 🆚 [Xclusivo 🇻🇪]\n'
               '# CUARTOS\n[Number 🇺🇾] 🆚 [Makma 🇻🇪]')
    # 👥 la llave de PANDILLAS DE RAP VOL.1 (#629, ACAD, 13/11/2026), entera, con las inscripciones de su evento
    _pandillas = ('# 💎 | PANDILLAS DE  RAP VOL.1| 💎\n▬▬▬▬▬▬▬▬▬▬\n🪬 [CUARTOS] 🪬 \n'
                  '⌞Damian🇵🇪⌝VS⌞Monet🇨🇳⌝VS ⌞Leyenda X5🇦🇷⌝VS  [Caliz🇲🇽  ]\n'
                  '⌞Chuwin🇪🇸⌝VS⌞Yinn⌝VS ⌞Molusco🇦🇷⌝VS [Park ji sunk🇰🇷 ]\n'
                  '⌞Jupiter🇲🇽⌝VS⌞Zanti🇦🇷⌝VS ⌞Maximiliano calvo🇲🇽⌝VS [Keider🇧🇷 ]\n'
                  '⌞Miniboy🇫🇷⌝VS⌞Marcos🇪🇸⌝VS ⌞MaYeutyK 🇺🇾⌝VS [Trueno🇺🇾 ] vs  molusco vs damian vs yinn\n'
                  '▬▬▬▬▬▬▬▬▬▬\n🌃 [SEMIFINAL] 🌃\n⌞Leyenda + monet⌝VS⌞Park ji sunk🇰🇷  + Chuwin🇪🇸⌝\n'
                  '⌞Zanti🇦🇷 + keider🇧🇷⌝VS ⌞MAYEUTYK + MINIBOY⌝\n▬▬▬▬▬▬▬▬▬▬\n🏯 [ GRAN - FINAL] 🏯\n'
                  '⌞leyenda + Chuwin + park ji sung⌝VS ⌞MAYEUTYK + MINIBOY + ZANTI⌝\n▬▬▬▬▬▬▬▬▬▬\n'
                  '⌞🉐⌝P O D I O⌞🉐⌝\nCAMPEÓN [🥇 MAYEUTYK + MINIBOY + ZANTI  \n'
                  'SEGUNDO LUGAR   leyenda + Chuwin + park ji sung \n')
    _ins629 = ['Park-Ji Sung🇰🇷', 'Park-Ji Sung🇰🇷 + Sebita🇱🇷', 'Chuwin 🇪🇸', 'Monet 🇨🇳', 'Leyenda.X5 🇦🇷']
    # 🪪 sin el AKA del 21/11 («Park ji sunk» -> Oasis, Dlx): con él, el integrante ya es alguien y `integrantes()` lo deja
    # como lo escribió la llave —el motor se lo da a Oasis igual—. La prueba es de la regla, con la Lista del 13/11
    _ep629 = _PERSONAS[0]
    _PERSONAS[0] = set(_personas()) - {'parkjisunk'}
    try:
        _c629 = canonizador(_ins629)
    finally:
        _PERSONAS[0] = _ep629
    equipo = resolver('# OCTAVOS\n[ELPIBE 🇦🇷 + LOLO 🇦🇷] 🆚 [PARIA 🇦🇷 + JAWA 🇺🇾]\n'
                      '[EZE 🇦🇷 + ZIGNOS 🇩🇴] 🆚 [MARTO 🇦🇷 + GUS 🇺🇾]\n'
                      '# CUARTOS\n[EZE 🇦🇷 + ZIGNOS 🇩🇴] 🆚 [PARIA SIN REMEDIO 🇦🇷 + JAWA 🇺🇾]')
    otros = resolver('# OCTAVOS\n[PROSU] 🆚 [ZETA]\n[VELATZ] 🆚 [PLAYER]\n'
                     '# CUARTOS\n[PROSU VELATZ NUEVO] 🆚 [OTRO]')
    # 🔁 SIX SEVEN STYLE (DDS, 27/10/2026, #582), como la escribió el organizador: «Btrx» en semis, «botrax» en la final
    six_t = ('💥 **CUARTOS   D E   FINAL** 💥\n\n》🥊 A. [Sosa ]  🆚  [  btrx]\n\n》🥊 B. [  Sin límites ]  🆚  [nexus  ]\n\n'
             '》🥊 C. [ Richard ]  🆚  [fotosintesis ]\n\n》🥊 D. [Drexc ]  🆚  [ number]\n\n🌪️ **SEMIFINALES** 🌪️\n\n'
             '》🎙️ I. [Btrx  ]  🆚  [ nexus ]\n\n》🎙️ II. [ Foto] 🆚  [Richard]\n\n👑 **GRAN   FINAL** 👑\n\n'
             '》🏆 [botrax  ]  🆚  [richard ]\n\n🥇 **CAMPEÓN:** [botraxx  ]')
    six = resolver(six_t)
    six_igual = resolver(six_t.replace('[botrax  ]', '[BTRX  ]'))
    # 🔁 …y lo que NO es otra grafía (revisión del punto 8, 20/11/2026), con las llaves como las escribieron: el rótulo
    # pegado al nombre en «no se k poner style» (DDS, 28/10, #616) y en SUPREMACIA 1 (CEU, 16/11), y el equipo con «Y» del
    # DUO STYLE 2 VS 2 EDICION 4 (#602, DDS, 10/10). BASTY → bastty, de la misma llave, sigue
    nck = resolver('CUARTOS   D E   FINAL \n\n》 A.  nc vs bootrax humilde vs miniboy\n\n》 B. nxus vs crizj vs lvel\n\n'
                   '》 C. delux vs number elixir vs vilca\n\n》 D. kochi vs  noone vs bastyretro vs artezzy\n\n SEMIFINALES \n\n'
                   '》 I. [ nc ]    [ crizj ]\n\n》 II. [ delux ]   [ BASTY]\n\n GRAN   FINAL \n\n》 [ NC ]    [ bastty]')
    sup = resolver('# SUPREMACIA 1 \n\n1️⃣ Last 🇺🇾 🆚 Geoka 🇦🇷\n2️⃣ Monet 🇨🇳 🆚 K-Oz 🇨🇱\n3️⃣ Liam 🇭🇳 🆚 Fin🏳️‍⚧️ \n'
                   '4️⃣ Dominic 🇲🇽 🆚Sosa\n\n🔥 SEMIFINALES\n\n5️⃣ Geoka🇦🇷  🆚 Monet🇨🇳 \n6️⃣ Fin🏳️‍⚧️  🆚 Sosa\n\n'
                   '👑 GRAN FINAL\n\n7️⃣ Geoka🇦🇷 👑  🆚 Fin🏳️‍⚧️')
    demon = resolver('🪬 ⌞**OCTAVOS DE FINAL**⌝🪬\n🔥 ⌞WALKER🇨🇴⌝  🆚  ⌞MOLUSCO🇦🇷⌝\n🔥 ⌞B.DEMON🇪🇨⌝  🆚  ⌞DREXX🇵🇪⌝\n'
                     '🔥 ⌞MAKMA🇻🇪⌝  🆚  ⌞MAUZZ🇻🇪⌝\n🔥 ⌞KRISH🇪🇸⌝  🆚  ⌞S1LENCE🇵🇪⌝\n\n🌃 ⌞**CUARTOS DE FINAL**⌝🌃\n'
                     '⚡ ⌞WALKER🇨🇴⌝  🆚  ⌞B. DEMON🇪🇨⌝\n⚡ ⌞MAKMA🇻🇪⌝  🆚  ⌞SILENCE🇵🇪⌝')
    duo = resolver('# 🧨 •••OCTAVOS••• 🧨\n\n[ABRAHAM Y CHOP] VS [CRIZJ Y PIPA]\n[RAIBLES Y V1UDON] VS [CRIZJ(REMPLAZO) Y NEXUS]\n\n'
                   '# 🪓 ••• CUARTOS ••• ⛏️\n\n[ABRAHAM Y CHOP] VS [CRIZJ Y NEXUS]')
    fvs = rondas_de(traducir(plano(
        '# FVS UNDER <:VSCUP:1383245195436363816> \n「Rfran」<:vs:1310348233545093140> 「Force」<:vs:1310348233545093140> '
        '「Draax」\n\n「Sosa」<:vs:1310348233545093140> 「Joacoflz」<:vs:1310348233545093140> 「Dxg」\n\n-# CUARTOS\n'
        '[🇪🇸Rfran🇪🇸] <:vs:1310348233545093140> [🇪🇨Ricard🇪🇨]\n[🇨🇱 Joaco 🇨🇱 ] <:vs:1310348233545093140> [Tokio🇦🇷]\n'
        '[Draax] <:vs:1310348233545093140> [Dxg]\n\n-# FINAL\n[Rfran 🇪🇸] <:vs:1310348233545093140> [Joaco 🇨🇱]')))
    # 🔑 el «PLAY-OFF» de FDS es la previa (GG SANGRERAP #6, #529, 26/10/2026; RANKED #2, #632, 13/11/2026): ver `PLAY_OFF`
    _cuartos529 = ('CUARTOS DE FINAL | 8x8 -> tematica \n\n① [ Vilca 🇵🇪 ] vs [ sosa🇺🇾 ] \n② [ Artezzy 🇵🇪 ] vs [ Nxuz 🇵🇪 ] \n'
                   '③ [ okam🇨🇷 ] vs [ Luck 🇵🇾 ]  vs [ Raizer🇵🇪 ]\n'
                   '④ [ CrisZJ 🇵🇪 ] vs [ Leyenda.X5 🇦🇷 ] vs [ giansito🇵🇪 ]\n\n'
                   'SEMIFINALES | MIN IDA Y VUELTA - 4x4 - 3 entradas\n\n① [ sosa 🇺🇾 ] vs [ Nxuz 🇵🇪 ] \n'
                   '② [ okam🇨🇷 ] vs [ giansito🇵🇪 ] \n\nFINAL |\n① [ Nxuz 🇵🇪 ] vs [ giansito🇵🇪 ] \n')
    po529 = rondas_de(traducir(plano(
        'GG SANGRERAP| #6\n\nPLAY - OFF | 4x4 - 4 entradas\n\n① [ Raizer🇵🇪 ] vs [ Teo 🇨🇴 ] \n'
        '② [ Tokio🇬🇩 ] vs [ giansito🇵🇪 ] vs [ Miniboy🇨🇱 ]\n\n' + _cuartos529)))
    po632 = rondas_de(traducir(plano(
        'RANKED | #2\n\nPLAY-OFF - 4x4 - 4 entradas\n\n[~~ SOSATR 🇺🇾~~  ] vs [ ~~Nxuz 🇵🇪~~ ] vs [ Dios 🇲🇽 ]\n\n'
        'CUARTOS DE FINAL  | 4x4 - 5 entradas\n\n① [~~ Izaya 🇨🇱~~ ] vs [ MCAREPA 🇻🇪 ] \n'
        '② [ tomyhilfiger1312🇾🇹 ] vs [ ~~CrisZJ🇵🇪~~ ]\n③ [ Artezzy 🇵🇪 ] vs [ ~~Araya 🇦🇸~~ ] \n'
        '④  [ ~~4\'C 🇲🇽~~ ] vs [~~ Raizer🇵🇪~~ ]  vs [ Dios 🇲🇽 ]\n\nFINAL | 12x12\n① [ tomyhilfiger1312🇾🇹 ] vs [ Dios 🇲🇽 ]')))
    po_liga = rondas_de('# PLAYOFFS\n[ANA] vs [BEA]\n[CAMI] vs [DORA]\n[EVA] vs [FLOR]\n[GIA] vs [HANA]\n'
                        '# SEMIFINALES\n[ANA] vs [CAMI]\n[EVA] vs [GIA]\n# FINAL\n[ANA] vs [EVA]')
    cup19 = resolver(traducir(plano(
        'CUARTOS DE FINAL\n• Cruce 1: PICHULA vs LRS\n• Cruce 2: CRISZJ vs GEROX\n• Cruce 3: JEIXDER vs KEIDER\n'
        '• Cruce 4: NOA vs ERIAN\n\nSEMIFINALES\n• Semifinal 1: PICHULA vs CRISZJ\n• Semifinal 2: JEIXDER vs NOA\n\n'
        '🥉 TERCER PUESTO\n• CRISZJ vs JEIXDER\n🏆 GRAN FINAL\n• PICHULAMC vs NOA\n\n'
        '#🥇  1ER LUGAR (CAMPEÓN):\n# PICHULAMC 🇦🇷 \n\n#🥈  2DO LUGAR (SUBCAMPEÓN):\n# NOA 🇲🇽 \n\n'
        '#🥉  3ER LUGAR (3ER PUESTO):\n# CRISZJ 🇵🇪 \n')))
    negra = ('# OCTAVOS\n[**A1🇦🇷**] 🆚 [B1🇦🇷]\n[**A2🇦🇷**] 🆚 [B2🇦🇷]\n[**A3🇦🇷**] 🆚 [B3🇦🇷]\n'
             '[C4🇦🇷] 🆚 [**D4🇺🇾**]\n# CUARTOS\n[A1🇦🇷] 🆚 [A2🇦🇷]\n[A3🇦🇷] 🆚 [OTRO🇦🇷]')
    casos = [
        ('el refuerzo `(EZE 🇦🇷)` adentro del marco no es del lado, ni al final ni al principio',
         [x[2] for x in ref[:2]] == ['NEO 🇦🇷 + ENEK 🇪🇸', 'C 🇦🇷 + D 🇦🇷']
         and ref[2][1] == ['ENEK 🇪🇸 + NEO 🇦🇷', 'C 🇦🇷 + D 🇦🇷']),
        ('la historia pegada `gekto🇦🇷(chianluka🇦🇷)` se queda como venía',
         sin_refuerzos('gekto🇦🇷(chianluka🇦🇷)') == 'gekto🇦🇷(chianluka🇦🇷)'),
        ('FVS UNDER: los tríos sin título arriba de CUARTOS son la ronda de antes, «🇨🇱 Joaco 🇨🇱» es UNA persona, '
         '«🇪🇸Rfran🇪🇸» lleva una bandera y el título «# FVS UNDER <:VSCUP:…>» no se pega a la primera batalla',
         [r for r, _b in fvs] == ['OCTAVOS', 'CUARTOS', 'FINAL'] and fvs[0][1][0] == ['Rfran', 'Force', 'Draax']
         and fvs[1][1][1] == ['Joaco 🇨🇱', 'Tokio🇦🇷'] and fvs[1][1][0][0] == 'Rfran🇪🇸'),
        ('una línea suelta arriba de la primera ronda no es una ronda',
         [r for r, _b in rondas_de('[A] vs [B]\n# CUARTOS\n[C] vs [D]\n[E] vs [F]')] == ['CUARTOS']),
        ('GG SANGRERAP #6 (FDS, #529): «PLAY - OFF | 4x4» es la previa (FILTROS), no los octavos: 2 batallas por 2 '
         'lugares de 10 (los walk-ins que no existieron: `llaves_a_entrada.py --auto`)',
         [r for r, _b in po529] == ['FILTROS', 'CUARTOS', 'SEMIFINALES', 'FINAL']
         and po529[0][1] == [['Raizer🇵🇪', 'Teo 🇨🇴'], ['Tokio🇬🇩', 'giansito🇵🇪', 'Miniboy🇨🇱']]),
        ('… RANKED #2 (#632): el play-off de UNA batalla también, y ya no se tira',
         [r for r, _b in po632] == ['FILTROS', 'CUARTOS', 'FINAL']
         and po632[0][1] == [['SOSATR 🇺🇾', 'Nxuz 🇵🇪', 'Dios 🇲🇽']]),
        ('… y unos PLAYOFFS que llenan la ronda siguiente (la fase final de una liga) se leen como antes: CUARTOS; '
         'tampoco si no son el primer título, ni con «repechaje»',
         [r for r, _b in po_liga] == ['CUARTOS', 'SEMIFINALES', 'FINAL']
         and [r for r, _b in rondas_de('# CUARTOS\n[A] vs [B]\n[C] vs [D]\nPLAY-OFF\n[E] vs [F]\n# FINAL\n[A] vs [C]')]
         == ['CUARTOS', 'FINAL']
         and [r for r, _b in rondas_de(traducir(plano('REPECHAJE\n① [ Raizer ] vs [ Teo ]\n\n' + _cuartos529)))]
         == ['CUARTOS', 'SEMIFINALES', 'FINAL']),
        ('el guion entre dos nombres con bandera es un equipo; pegado, no: «Eliot🇲🇽 - Respawm🇭🇳»',
         nombres_de_linea(traducir('[Eliot🇲🇽 - Respawm🇭🇳] 🆚 [Krinkross🇪🇸]')) == ['Eliot🇲🇽 + Respawm🇭🇳', 'Krinkross🇪🇸']
         and nombres_de_linea(traducir('[Agus-51🇨🇱] 🆚 [Krinkross🇪🇸]')) == ['Agus-51🇨🇱', 'Krinkross🇪🇸']),
        ('19 CUP (DDF): «• Cruce 1:» y «• Semifinal 1:» no son del nombre, «TERCER PUESTO» es una ronda, '
         'KEIDER no pasa por parecerse a JEIXDER, y el tercero del podio va con el nombre abajo',
         [x[2] for x in cup19] == ['PICHULA', 'CRISZJ', 'JEIXDER', 'NOA', 'PICHULA', 'NOA', 'CRISZJ', 'PICHULAMC']),
        ('19 CUP FUTCARD (DDF): el emoji con su etiqueta o su sigla no son del nombre (`🟢 Batalla 2:`, `🔴 Semi 1:`, `🔹 C3:`, '
         '`💥 SF2:`, `⚔️ Semifinales:`), y «ISAC» pasa de cuartos a semis como una sola persona',
         nombres_de_linea('🟢 Batalla 2: Mco vs Miniboy') == ['Mco', 'Miniboy']
         and nombres_de_linea('🟢 Batalla 4: GHV vs Martinez vs Xclusivo') == ['GHV', 'Martinez', 'Xclusivo']
         and nombres_de_linea('🔴 Semi 1: CARLOS vs MINIBOY (SUPLENTE)')[0] == 'CARLOS'
         and nombres_de_linea('🔹 C1: Pichulamc 🇦🇷  vs  VR') == ['Pichulamc 🇦🇷', 'VR']
         and nombres_de_linea('💥 SF2: ISAC  vs  MAKMA') == ['ISAC', 'MAKMA']
         and nombres_de_linea('⚔️ Semifinales: OASIS, LETRAO vs SNOW') == ['OASIS, LETRAO', 'SNOW']
         and nombres_de_linea('🔹 **C3:** ISAC vs SHADOW') == ['ISAC', 'SHADOW']
         and nombres_de_linea('## 🔹 C3: ISAC vs SHADOW') == ['ISAC', 'SHADOW']
         and nombres_de_linea('-# 🟢 Batalla 1: ANA vs BEA') == ['ANA', 'BEA']
         and nombres_de_linea('> 🔹 C3: ISAC vs SHADOW') == ['ISAC', 'SHADOW']
         and [x[2] for x in resolver('# CUARTOS\n🔹 C3: ISAC vs SHADOW\n# SEMIFINALES\n💥 SF2: ISAC vs MAKMA')][0] == 'ISAC'),
        ('… y lo que NO es una etiqueta se queda: la sigla sin dos puntos, los dos puntos pegados a un nombre, la bandera, '
         'el marco, un emoji solo y un nombre que empieza como una ronda',
         nombres_de_linea('C4 vs D4') == ['C4', 'D4'] and nombres_de_linea('g8 vs Mau Kc') == ['g8', 'Mau Kc']
         and nombres_de_linea('tnr :Espana: vs Six') == ['tnr :Espana:', 'Six']
         and nombres_de_linea('C4:Espana: vs D1') == ['C4:Espana:', 'D1']
         and nombres_de_linea('C4: 🇦🇷 vs D1') == ['C4: 🇦🇷', 'D1']
         and nombres_de_linea('T3 :Espana: vs D1') == ['T3 :Espana:', 'D1']
         and nombres_de_linea('🏴‍☠️ SYEPORUTE vs VALDOZA')[0] == '🏴‍☠️ SYEPORUTE'
         and nombres_de_linea('⌞ANA⌝ 🆚 ⌞BEA⌝') == ['ANA', 'BEA']
         and nombres_de_linea('❰ANA❱ 🆚 ❰BEA❱') == ['❰ANA❱', '❰BEA❱']
         and nombres_de_linea('Final Boss vs Semi') == ['Final Boss', 'Semi']),
        ('el emoji de adorno delante de un lado se va, también sin etiqueta y en los dos lados; la bandera, no',
         nombres_de_linea('💥 CARLOS vs 💀 MARTINEZ') == ['CARLOS', 'MARTINEZ']
         and nombres_de_linea('⚔️ Steve de minecraft 🇳🇮 vs Number') == ['Steve de minecraft 🇳🇮', 'Number']
         and nombres_de_linea('🇨🇱 PANCHOK 🆚 DAMIAN 🇵🇪') == ['PANCHOK 🇨🇱', 'DAMIAN 🇵🇪']),
        ('19 CUP HALLOWEEN (DDF): el «vs» que empieza el renglón es del de arriba, y los octavos no se pierden',
         [b for _r, b in rondas_de('# OCTAVOS\n⚔️ ANA 🇦🇷 (la bruja)\nvs BEA 🇨🇱\n\n\n⚔️ CAMI 🇻🇪\n vs DORA\n⚔️ EVA vs\nFLOR\n'
                                   '# CUARTOS\n💀 ANA vs CAMI\n💀 EVA\n vs GIA\n')]
         == [[['ANA 🇦🇷 (la bruja)', 'BEA 🇨🇱'], ['CAMI 🇻🇪', 'DORA'], ['EVA', 'FLOR']], [['ANA', 'CAMI'], ['EVA', 'GIA']]]),
        ('… pero debajo de un título de ronda o de un renglón sin letras no se pega a nada',
         rondas_de('# CUARTOS\nvs BEA\nANA vs CAMI\nDORA vs EVA') == [('CUARTOS', [['ANA', 'CAMI'], ['DORA', 'EVA']])]),
        ('FAT BATTLES (ACAD): con la ronda numerada, la bandera de adelante va atrás: «7. 🇺🇾 ATR» es «ATR 🇺🇾»',
         [b[0] for b in rondas_de('# OCTAVOS\n## 1. 🇨🇴 VR 🆚 ECLIPSE 🇨🇱\n## 2. 🇺🇾 ATR 🆚 AGUS 🇦🇷\n')[0][1]]
         == ['VR 🇨🇴', 'ATR 🇺🇾']),
        ('«MOMENTO DE LA NOCHE: AM vs Xclusivo» no es una batalla; «Batalla 1: AM vs Xclusivo» y «Final: A vs B», sí',
         [len(b) for _r, b in rondas_de('# FINAL\nANA vs BEA\nCAMPEÓN: ANA\nMOMENTO DE LA NOCHE: AM vs Xclusivo\n'
                                        'Mejor batalla: CAMI vs DORA\n')] == [1]
         and nombres_de_linea('Batalla 1: AM vs Xclusivo') == ['AM', 'Xclusivo']
         and rondas_de('# CUARTOS\nBatalla 1: AM vs ANA\n# FINAL\nFinal: AM vs BEA\n')[1][1] == [['AM', 'BEA']]),
        ('el equipo que toma el nombre de su inscripción «Oasis🇨🇱 & Letrao🇨🇱» se queda con «+» (LA REDENCION, FFA)',
         canonizador(['Oasis🇨🇱 & Letrao🇨🇱'])('OASIS🇨🇱 + LETRAO🇨🇱') == 'Oasis🇨🇱 + Letrao🇨🇱'),
        # 🔴 19/11/2026: las inscripciones van de la más nueva a la más vieja, como en `anuncios.json`, y ganaba la
        # última —la más vieja—. Inscripciones reales de ACAD y de FFA, en su orden
        ('ELITE FESTIVAL VOL. 1 (#630, ACAD, 13/11): «SOSA 🇺🇾» toma la inscripción con su bandera, no el «sosa» más viejo',
         canonizador(['sosa', 'sosa🇺🇾', 'sosa', 'sosa'])('SOSA 🇺🇾') == 'sosa🇺🇾'),
        ('… y si ninguna trae la bandera de la llave, la de siempre, la más vieja: la más nueva cambiaba 587 filas',
         canonizador(['Kravitz 🇨🇷', 'KRAVITZ🇨🇷'])('Kravitz 🇨🇺') == 'KRAVITZ🇨🇷'),
        ('JKWODJAKB V.1 (#595, FFA, 09/11): el Kravitz que jugó solo no es «<@…>🇪🇸+KRAVITZ🇨🇷», la pareja con Zaik',
         canonizador(['<@1555067257376346122>🇪🇸+KRAVITZ🇨🇷'])('Kravitz 🇨🇺') == 'Kravitz 🇨🇺'
         and canonizador(['Kravitz 🇨🇷', '<@1555067257376346122>🇪🇸+KRAVITZ🇨🇷'])('Kravitz 🇨🇺') == 'Kravitz 🇨🇷'),
        ('… y la forma se mira antes de elegir: el lado-equipo toma la inscripción-equipo aunque haya una más vieja suelta',
         canonizador(['27 🇺🇸 + Piyi 🇲🇽', '27 piyi'])('27 🇺🇸 + PIYI 🇲🇽') == '27 🇺🇸 + Piyi 🇲🇽'),
        # 🔴 revisión del 20/11/2026: el de arriba lo salva también la bandera (la suelta no la trae), así que deshaciendo
        # la forma —elegir primero y mirarla después— seguía verde. Sin banderas, sólo la forma elige
        ('VOL 16 2VS2 (FFA, 28/09) sin banderas: «27 + PIYI» toma «27 + Piyi» y no la suelta más vieja «27 piyi» '
         '(eligiendo antes de mirar la forma, quedaba sin canonizar)',
         canonizador(['27 + Piyi', '27 piyi'])('27 + PIYI') == '27 + Piyi'),
        # 👥 19/11/2026 (auditoría, punto 20): el integrante que nadie conoce, contra las inscripciones de SU evento
        ('PANDILLAS DE RAP VOL.1 (#629, ACAD, 13/11): «Park ji sunk🇰🇷 + Chuwin🇪🇸» de la semi pasa a «Park-Ji Sung🇰🇷» '
         'integrante por integrante —la inscripción de una persona, no la pareja con Sebita— y Chuwin queda como está',
         _c629.integrantes('Park ji sunk🇰🇷  + Chuwin🇪🇸', {'parkjisung', 'chuwin'}) == 'Park-Ji Sung🇰🇷  + Chuwin🇪🇸'
         and canonizador(['Park-Ji Sung🇰🇷 + Sebita🇱🇷']).integrantes('Park ji sunk🇰🇷 + Chuwin🇪🇸', {'parkjisungsebita'})
         == 'Park ji sunk🇰🇷 + Chuwin🇪🇸'),
        ('… sólo con una inscripción de ESE evento y con su bandera: «Habraham 🇭🇳» (#621, FDS) no pasa a un «Abraham» '
         'de otro día ni a uno 🇻🇪',
         _c629.integrantes('Park ji sunk🇰🇷  + Chuwin🇪🇸', {'chuwin'}) == 'Park ji sunk🇰🇷  + Chuwin🇪🇸'
         and canonizador(['Abraham']).integrantes('Habraham 🇭🇳 + raizer 🇵🇪', ()) == 'Habraham 🇭🇳 + raizer 🇵🇪'
         and canonizador(['Abraham 🇻🇪']).integrantes('Habraham 🇭🇳 + raizer 🇵🇪', {'abraham'})
         == 'Habraham 🇭🇳 + raizer 🇵🇪'),
        ('… y DESPUÉS de la progresión: canonizado antes, «Park-Ji Sung + Chuwin» quedaba entero en el equipo de la final '
         'y se llevaba la semi que #veredictos le da a Leyenda + monet (1–0); así la semi queda para el veredicto',
         _c629('Park ji sunk🇰🇷  + Chuwin🇪🇸') == 'Park ji sunk🇰🇷  + Chuwin🇪🇸'
         and [b[2] for b in resolver(_pandillas, conocidos=_ins629) if b[0] == 'SEMIFINALES'][:1] == [None]),
        # 👥 19/11/2026 (auditoría, punto 15): la MANIJA recortada, con la única inscripción de CH
        ('MANIJA Y NUEVA ERA VOL.1 (#569, CH, 29/09): con `separar`, «Number 🇺🇾» y «Number 🇻🇪» quedan como los escribió '
         'la llave y pasa sólo el de la bandera de cuartos; sin `separar`, los dos eran «Number 🇻🇪» y pasaba el otro',
         [(b[1], b[2]) for b in resolver(_manija, conocidos=['Number 🇻🇪'], separar={'number'}) if b[0] == 'OCTAVOS']
         == [(['Blitz 🇵🇪', 'Number 🇺🇾'], 'Number 🇺🇾'), (['Number 🇻🇪', 'Xclusivo 🇻🇪'], None)]
         and [b[2] for b in resolver(_manija, conocidos=['Number 🇻🇪']) if b[0] == 'OCTAVOS'] == ['Number 🇻🇪'] * 2),
        ('`[El hijo y el primo del sol (Nemi y Personality)]` es el equipo Nemi + Personality',
         nombres_de_linea('[El hijo y el primo del sol (Nemi y Personality)] 🆚 [kurl+alexiz]')
         == ['Nemi + Personality', 'kurl+alexiz']),
        ('el pokémon pegado al final de un equipo se va; en un uno contra uno y en un nombre de equipo, no',
         sin_refuerzos('fleivaman🇨🇦 + belleza🇮🇨(SNOW)') == 'fleivaman🇨🇦 + belleza🇮🇨'
         and sin_refuerzos('Zignos 🇩🇴 + Presagio 🇦🇷(SIX)') == 'Zignos 🇩🇴 + Presagio 🇦🇷'
         and sin_refuerzos('Ana 🇦🇷 + Beto 🇦🇷 (R)') == 'Ana 🇦🇷 + Beto 🇦🇷 (R)'
         and sin_refuerzos('El hijo y el primo del sol (Nemi y Personality)')
         == 'El hijo y el primo del sol (Nemi y Personality)'),
        ('la «R» suelta después de la bandera se va; sin bandera, no se toca',
         sin_refuerzos('PICHULITA 🇦🇷 + SIX 🇦🇷 R') == 'PICHULITA 🇦🇷 + SIX 🇦🇷'
         and sin_refuerzos('ROMEO R') == 'ROMEO R'),
        ('`MATI🇦🇷` que pasa como `MATICERNA🇦🇷`: ganó MATI, y la llave lo enseña',
         crece[0][2] == 'MATICERNA🇦🇷' and crece[0][1] == ['MATICERNA🇦🇷', 'MTZ🇲🇽']
         and ('crece', 'MATI🇦🇷', 'MATICERNA🇦🇷') in crece.cambios),
        ('el equipo con un integrante que crece: PARIA -> PARIA SIN REMEDIO, con JAWA igual',
         equipo[0][2] == 'PARIA SIN REMEDIO 🇦🇷 + JAWA 🇺🇾'),
        ('«Btrx» pasa la semi porque «botrax» se le parece, y la llave lo enseña (SIX SEVEN STYLE, DDS, 27/10, #582)',
         [x[2] for x in six if x[0] == 'SEMIFINALES'][:1] == ['Btrx']
         and six.cambios == [('parecido', 'Btrx', 'botrax')]),
        ('… y con el mismo nombre en la final no enseña nada: «btrx» y «Btrx» tampoco',
         [x[2] for x in six_igual if x[0] == 'SEMIFINALES'][:1] == ['Btrx'] and not six_igual.cambios),
        ('el rótulo pegado al nombre no es otra grafía: «》 A.  nc» es «nc» (#616) y «5️⃣ Geoka🇦🇷» es «7️⃣ Geoka🇦🇷 👑» '
         '(SUPREMACIA 1); BASTY → bastty sí',
         [c for c in nck.cambios if c[0] == 'parecido'] == [('parecido', 'BASTY', 'bastty')] and not sup.cambios),
        ('y el equipo con «Y» tampoco: «CRIZJ(REMPLAZO) Y NEXUS» → «CRIZJ Y NEXUS» (#602)', not duo.cambios),
        ('… y sin el adorno, «B.» es del nombre: «B.DEMON🇪🇨» y «B. DEMON🇪🇨» son el mismo (CLASIFICATORIA DE RED BULL #2, '
         'DDF, 14/11), y «S1LENCE🇵🇪» → «SILENCE🇵🇪» sí se anota',
         [c for c in demon.cambios if c[0] == 'parecido'] == [('parecido', 'S1LENCE🇵🇪', 'SILENCE🇵🇪')]),
        ('lo que se agrega no puede ser otra persona de la llave (`PROSU VELATZ NUEVO`)',
         otros[0][2] is None),
        ('la negrita de un lado entero decide, si ya acertó tres veces en la llave',
         resolver(negra)[3][2] == 'D4🇺🇾'),
        ('con dos aciertos no alcanza',
         resolver(negra.replace('[**A3🇦🇷**]', '[A3🇦🇷]'))[3][2] is None),
        # 🔑 Dlx, 14/10/2026: «ambos, depende del contexto, pero más la ronda siguiente»
        ('la ronda siguiente manda… salvo que el que sigue vuelva con «(r)»: ahí gana la negrita (ME QUISIERA MORIR)',
         resolver(negra.replace('[C4🇦🇷] 🆚 [**D4🇺🇾**]', '[**C4🇦🇷**] 🆚 [D4🇺🇾]')
                  .replace('[A3🇦🇷] 🆚 [OTRO🇦🇷]', '[A3🇦🇷] 🆚 [D4🇺🇾(r)]'))[3][2] == 'C4🇦🇷'
         and resolver(negra.replace('[C4🇦🇷] 🆚 [**D4🇺🇾**]', '[**C4🇦🇷**] 🆚 [D4🇺🇾]')
                      .replace('[A3🇦🇷] 🆚 [OTRO🇦🇷]', '[A3🇦🇷] 🆚 [D4🇺🇾]'))[3][2] != 'C4🇦🇷'),
        ('medio lado en negrita no es negrita (GENESIS BATTLES)',
         not _es_negrita('⌞DYNOCO🇦🇷 + **GEOKA🇦🇷⌝') and _es_negrita('[**MATI🇦🇷**]')
         and _es_negrita('**[<@458519920330670086>🇺🇾]**')),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    print('\n  el podio con medallas y el rival por llegar')
    medal = traducir('# SEMIFINALES\n•••[Ana 🇦🇷] VS [Bea 🇨🇱]•••\n•••[Cami 🇻🇪] VS [Dora 🇲🇽]•••\n'
                     '# ••• 🥉 •••\n•••[Bea 🇨🇱] VS [Dora 🇲🇽]•••\n# ••• FINAL •••\n•••[Ana 🇦🇷] VS [Cami 🇻🇪]•••\n'
                     '# 🏆  |Cami 🇻🇪\n## 🥈 |Ana 🇦🇷\n### 🥉 |Bea 🇨🇱 + Dora 🇲🇽')
    rm = resolver(medal)
    premio = traducir('# 🏆 PREMIO: 500 de aura\n# FINAL\n[Ana 🇦🇷] 🆚 [Cami 🇻🇪]\nCAMPEÓN: Ana 🇦🇷\n🏆 |Cami 🇻🇪')
    espera = rondas_de(traducir('# CUARTOS\n⌞A 🇦🇷⌝ 🆚 ⌞B 🇨🇱⌝\n⌞Geoka 🇦🇷⌝ 🆚 ⌞⌝\n⌞Cinexfilo 🇻🇪⌝ 🆚 ⌞⌝'))
    casos = [
        ('`🏆 |Cami` al pie es el campeón, y `🥉` solo de encabezado es la batalla por el tercero (ONE PIECE)',
         [(r, g) for r, _b, g, _z in rm][-2:] == [('TERCER LUGAR', None), ('FINAL', 'Cami 🇻🇪')]
         and '3ER PUESTO: Bea 🇨🇱 + Dora 🇲🇽' in medal),
        ('una línea CAMPEÓN de verdad manda sobre la medalla, y un 🏆 de arriba no es el campeón',
         [g for r, _b, g, _z in resolver(premio) if r == 'FINAL'] == ['Ana 🇦🇷'] and '🏆 |Cami 🇻🇪' in premio),
        ('`⌞Geoka⌝ 🆚 ⌞⌝` espera rival: un cruce de un lado, sin pegarse con el de abajo (Dos Generaciones Vol 2)',
         espera == [('CUARTOS', [['A 🇦🇷', 'B 🇨🇱'], ['Geoka 🇦🇷'], ['Cinexfilo 🇻🇪']])]),
        ('y sigue siendo idempotente', traducir(medal) == medal),
        ('una tira de espacios es un renglón, el rol no es del nombre, y el título repetido es la ronda siguiente (#838)',
         [(r, g) for r, _b, g, _z in resolver(traducir(
             '`[ CUARTOS ]`\nAna vs Bea\nCami vs Dora\nEva vs Flor\nGala vs Hada\nIris vs Juno' + ' ' * 60 + '`[ CUARTOS ]`\n'
             'Ana vs Cami\nEva vs Gala\nIris vs Zoe\n`[ SEMIS]`\nAna vs Eva <@&15032>\nIris vs Ana' + ' ' * 60 + '`[ SEMIS]` \n'
             'Iris vs Ana' + ' ' * 60 + '**CAMPEON:** Iris\n**SUBCAMPEON:** Ana'))]
         == [('OCTAVOS', x) for x in ('Ana', 'Cami', 'Eva', 'Gala', 'Iris')] + [('CUARTOS', 'Ana'), ('CUARTOS', 'Eva'), ('CUARTOS', 'Iris')]
         + [('SEMIFINALES', 'Ana'), ('SEMIFINALES', 'Iris'), ('FINAL', 'Iris')]),
        ('dos grupos con el mismo título, o la plantilla sin llenar, quedan como vinieron',
         [r for r, _b in rondas_de('# CUARTOS\nA1 vs B1\nC1 vs D1\n# CUARTOS\nE1 vs F1\nG1 vs H1\n# FINAL\nA1 vs E1')] == ['CUARTOS', 'CUARTOS', 'FINAL']
         and traducir('[' + ' ' * 30 + '] 🆚 [' + ' ' * 30 + ']').count('\n') == 0),
        # PUTA CUP (LKR, 10/11/2026): «🎖️ UNDER 🇨🇴» al pie también es el campeón
        ('`🎖️ Cami` al pie también es el campeón (PUTA CUP)',
         [g for r, _b, g, _z in resolver(traducir('# FINAL\n[Ana 🇦🇷] 🆚 [Cami 🇻🇪]\n🎖️ Cami 🇻🇪\n🥈 Ana 🇦🇷'))
          if r == 'FINAL'] == ['Cami 🇻🇪']),
        # 🔴 WETTSIDDEE #2 (FFA, 07/10/2026): un `⌞` sin cerrar en un cruce ENTERO no se come los de abajo
        ('`⌞tuca  vs.   ⌞malasia⌝` (sin el ⌝ de tuca) es un cruce, y los dos de abajo siguen siendo los suyos',
         rondas_de('`[ Cuartos ]`\n⌞mati cerna⌝   vs.   ⌞vandu ⌝\n⌞tuca  vs.   ⌞malasia⌝\n⌞soneto⌝   vs.   ⌞makma⌝\n'
                   '⌞agus⌝   vs.   ⌞ nc⌝ **X1**')
         == [('CUARTOS', [['mati cerna', 'vandu'], ['tuca', 'malasia'], ['soneto', 'makma'], ['agus', 'nc']])]),
        ('y un equipo partido en dos renglones se sigue juntando (`⌞Hassan +` con los otros abajo)',
         unir_continuadas('⌞Hassan 🇪🇬 +\nAna + Bea⌝ vs ⌞C + D + E⌝') == '⌞Hassan 🇪🇬 + Ana + Bea⌝ vs ⌞C + D + E⌝'),
        # 🥊 22/12/2026: lo que las reglas nuevas NO tocan (lo que sí, en `llaves_casos.json`: #821, #818, #814, #806, #831…)
        ('el «vs» pegado sólo donde cambia la caja: «vsauce», «EVSON», «1VS1» y un link quedan como están',
         all(_vs_pegado(x) == x for x in ('vsauce', 'la EVSON cup', 'torneo 1VS1', 'https://x.com/aVSb', 'Ana vs EVSON'))
         and [' '.join(_vs_pegado(x).split()) for x in ('Crisz vsMi lidel', 'onzasVS 1200', 'Fin \U0001F3F3\ufe0f\u200d\U0001F308vsAssuan', '\U0001F525vsauce', 'NC \U0001F451 vs Dios')]
         == ['Crisz 🆚 Mi lidel', 'onzas 🆚 1200', 'Fin \U0001F3F3\ufe0f\u200d\U0001F308 🆚 Assuan', '\U0001F525vsauce', 'NC \U0001F451 vs Dios']),
        ('dos emojis distintos entre los nombres son adornos, no un triple',
         _vs_repetido('<:a:1> Ana <:b:2> Beto <:c:3> Luz') == '<:a:1> Ana <:b:2> Beto <:c:3> Luz'
         and _vs_repetido('<:a:1> Ana <:b:2> Beto <:b:2> Luz').count('🆚') == 2),
        ('una dupla de verdad en una llave de a uno sigue siendo una dupla: sin que siga uno solo de los dos, no falta ningún «vs»',
         _vs_que_falta(['# CUARTOS', '[Scot] 🆚 [Mathias][Luz]', '[Ana] 🆚 [Beto]', '# SEMIFINALES', '[Scot] 🆚 [Ana]'])[1]
         == '[Scot] 🆚 [Mathias][Luz]'
         and _vs_que_falta(['# CUARTOS', '[Makmah] 🆚 [Cinex][Last]', '[Ana] 🆚 [Beto]', '# SEMIFINALES', '[Last] 🆚 [Ana]'])[1]
         == '[Makmah] 🆚 [Cinex] 🆚 [Last]'),
        ('la plantilla sin editar no es una llave; con los nombres puestos sí',
         not es_llave(traducir('# OCTAVOS\n[SINEDITAR] 🆚 [SINEDITAR]\n[SINEDITAR] 🆚 [SINEDITSR]\n# FINAL\n[SINEDITAR] 🆚 [SINEDITAR]'))
         and not es_llave(traducir('# CUARTOS\n[NOMBRE] 🆚 [NOMBRE]\n[NOMBRE] 🆚 [NOMBRE]\n# FINAL\n[NOMBRE] 🆚 [NOMBRE]'))
         and es_llave(traducir('# CUARTOS\n[Ana] 🆚 [Beto]\n[Luz] 🆚 [Teo]\n# FINAL\n[Ana] 🆚 [SINEDITAR]'))),
        ('el mismo nombre con otra bandera es otra persona: no pasó por su otra batalla (ZETRYKO, ACAD, 09/10/2026)',
         [g for r, _b, g, _z in resolver(traducir('# CUARTOS\n[Zet 🇨🇴] vs [Ana]\n[Zet 🇨🇱] vs [Luz]\n[Teo] vs [Kai]\n[Mia] vs [Leo]\n'
                                                  '# SEMIFINALES\n[Zet 🇨🇴] vs [Teo]\n[Zet 🇨🇱] vs [Mia]')) if r == 'CUARTOS'][:2]
         == ['Zet 🇨🇴', 'Zet 🇨🇱']),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    return mal


#: 🔢 FMS DAY, Clasificatorio God Level (FDS, 26/04/2026), entera y como la escribió el organizador: «8vos de Final» y
#: «4tos de Final» se leían FINAL ×8 y FINAL ×2. Es la forma de la que salió el #562 (ver `RONDA_NUMERO`)
LLAVE_FMS_DAY = (
    '```fix\n-   〢FMS DAY --> Clasificatorio God Level:  Domingo 26/04/2026〡16:40 \n```\n-# || @everyone ||\n'
    '## __**<:GodLevelBlack:1497645327300431992> 8vos de Final : **__\n'
    '-#  >  〢Manolo <:vs:1490425762552221766>  ŤøƘĪØ 〡 __** <t:1777153200:t>     **__ \n'
    '-#  >  〢Tuvieja <:vs:1490425762552221766>  gluee〡 __**  <t:1777154400:t>  **__\n'
    '-#  >  〢Tamalezzy <:vs:1490425762552221766>  Oshoee〡 __**  <t:1777155600:t>   **__ \n'
    '-#  >  〢Sol <:vs:1490425762552221766>  Zack_159654〡 __** <t:1777156800:t>   **__\n'
    '-#  >  〢eseeka <:vs:1490425762552221766> Juancito〡 __** <t:1777158000:t>   **__\n'
    '-#  >  〢Oh <:vs:1490425762552221766> céim〡 __** <t:1777159200:t>   **__\n'
    '-#  >  〢Cholito <:vs:1490425762552221766> Mijail〡 __** <t:1777160400:t>   **__\n'
    '-#  >  〢Alejo Goat <:vs:1490425762552221766> Mato〡 __** <t:1777161600:t>   **__\n\n'
    '## __**<:GodLevelBlack:1497645327300431992> 4tos de Final : **__\n'
    '-#  >  〢¿¿ <:vs:1490425762552221766>  ??〡 __** <t:1777162800:t>    **__ \n'
    '-#  >  〢¿¿ <:vs:1490425762552221766>  ??〡 __** <t:1777164000:t>    **__ \n'
    '-#  >  〢¿¿ <:vs:1490425762552221766>  ??〡 __** <t:1777165200:t>    **__ \n'
    '-#  >  〢¿¿ <:vs:1490425762552221766>  ??〡 __** <t:1777166400:t>    **__ \n\n'
    '## __**<:GodLevelBlack:1497645327300431992> Semifinales : **__\n'
    '-#  >  〢¿¿ <:vs:1490425762552221766>  ??〡 __** <t:1777168800:t>     **__ \n'
    '-#  >  〢¿¿ <:vs:1490425762552221766>  ??〡 __** <t:1777170000:t>     **__ \n\n'
    '## __**<:GodLevelBlack:1497645327300431992> La Gran Final : **__\n'
    '-#  >  〢¿¿ <:vs:1490425762552221766>  ??〡 __** <t:1777171200:t>      **__')
#: 🔢 las 8 batallas del #562 (FMS ZZZ, LKR, 02/11/2026), como quedaron en `datos/llaves_t1.json`, con su primera ronda
#: titulada con el número. El texto de verdad se borró de Discord: es la causa probable, no la comprobada
LLAVE_562 = ('# Freestyle Master Series ZZZ\n## 8VOS DE FINAL\nCalíz 🆚 Leonar-T 🇲🇽\n'
             'Bootrax humilde🇵🇪 🆚 Hotaru Adeyemi 🇮🇹\nHirex🇨🇴 🆚 teito 🇨🇴\nKeish🇪🇸 🆚 Chop 🇭🇳\nLiam 🇭🇳 🆚 Ricard 🇪🇨\n'
             'Mc dl 🇲🇽 🆚 revivimos\nMrkude 🇦🇷 🆚 King Chile🇨🇱\nTerry 🇦🇷 🆚 Dios 🇲🇽\n## 4TOS DE FINAL\nCalíz 🆚 ⌞⌝\n')


def _check_ronda_numero():
    """🔢 Las rondas escritas con número no son la final (auditoría de los lectores del 19/11/2026, punto 7): el FMS DAY
    de FDS (26/04/2026) entero, la forma del #562 (FMS ZZZ, LKR, 02/11/2026) y lo que NO es una ronda aunque traiga el
    número. Ver `RONDA_NUMERO` y `nombre_de_ronda()`."""
    mal = 0
    print('\n  las rondas con número: «8vos de Final» no es la final')

    def forma(t):
        return [(r, len(b)) for r, b in rondas_de(traducir(plano(t)))]

    def ronda(l):
        m = RONDA.search(l)
        return nombre_de_ronda(m.group(1)) if m else None
    t0 = 1793656800000                     # 02/11/2026 22:00 UTC, la hora del #562

    def fila(seg, texto):
        ms = t0 + seg * 1000
        return {'id': str((ms - _EPOCA_DISCORD) << 22), 'canal': 'v', 'sv': 'LKR', 'g': '77', 'autor': 'org',
                'pub': ms, 'ed': ms, 'texto': texto}
    ver = llaves_de_veredictos([fila(0, '# 8VOS DE FINAL'), fila(10, 'Calíz 🆚 Leonar-T 🇲🇽'), fila(20, 'Calíz'),
                                fila(30, 'Hirex🇨🇴 🆚 teito 🇨🇴'), fila(40, 'teito'),
                                fila(50, '# 4TOS DE FINAL'), fila(60, 'Calíz 🆚 teito 🇨🇴'), fila(70, 'Calíz')])
    casos = [
        ('FMS DAY (FDS, 26/04/2026): «8vos de Final» son los octavos y «4tos de Final» los cuartos, no dos finales',
         forma(LLAVE_FMS_DAY) == [('OCTAVOS', 8), ('CUARTOS', 2), ('SEMIFINALES', 1)]),
        ('#562 (LKR, 02/11/2026): «8VOS DE FINAL» son 8 octavos y Calíz pasa a cuartos; no hay final ni campeón',
         forma(LLAVE_562) == [('OCTAVOS', 8), ('CUARTOS', 1)]
         and [g for r, _l, g, _z in resolver(traducir(plano(LLAVE_562))) if g] == ['Calíz']
         and not any(r == 'FINAL' for r, _l, _g, _z in resolver(traducir(plano(LLAVE_562))))),
        ('… y el freno de antes no cambia: «FINAL» sola sigue siendo la final (así se leyó el #562)',
         forma(LLAVE_562.replace('8VOS DE FINAL', 'FINAL').replace('## 4TOS DE FINAL\nCalíz 🆚 ⌞⌝\n', ''))
         == [('FINAL', 8)]),
        ('las otras formas: «16avos», «16vos», «1/8 de final», «1 / 4 de final», «1/2 final» y «CUARTO DE FINAL»',
         [ronda(x) for x in ('# 16AVOS DE FINAL', '16vos', '**1/8 de final**', '1 / 4 de final', '1/2 final',
                             '[ CUARTO DE FINAL ]', 'OCTAVO DE FINAL', '1/16 de finales')]
         == ['DIECISEISAVOS', 'DIECISEISAVOS', 'OCTAVOS', 'CUARTOS', 'SEMIFINALES', 'CUARTOS', 'OCTAVOS',
             'DIECISEISAVOS']),
        ('lo de antes, igual: «OCTAVOS DE FINAL», «CUARTOS DE FINAL», «GRAN FINAL», «FINAL»',
         [ronda(x) for x in ('OCTAVOS DE FINAL', 'CUARTOS DE FINAL', 'GRAN FINAL', '# FINAL')]
         == ['OCTAVOS', 'CUARTOS', 'FINAL', 'FINAL']),
        ('#veredictos también: «# 8VOS DE FINAL» y «# 4TOS DE FINAL» son octavos y cuartos',
         bool(ver) and [b[0] for b in ver[0]['batallas']] == ['OCTAVOS', 'OCTAVOS', 'CUARTOS']),
        ('NO la fracción sin «final»: «RAP EXHIBITION 1/8» (Snake Rap, 22/09/2026) es la edición 1 de 8',
         ronda('🎙️🥷🏼 __**RAP EXHIBITION 1/8**__ 🥷🏼🎙️') is None and ronda('Sábado 1/8') is None),
        ('NO el ordinal en singular: «4to lugar» es el podio y «3ERO Y 4TO» el tercer puesto',
         ronda('# VANDU 🏅 **4to lugar**') is None and ronda('••• 3ERO Y 4TO •••') is None
         and bool(TERCER_ENC.search('••• 3ERO Y 4TO •••'))),
        ('NO un número pegado a un nombre: «J8vos» ni «34tos»', ronda('J8vos') is None and ronda('34tos') is None),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    return mal


def _check_lado_corto():
    """🔑 El lado de un carácter (auditoría de los lectores del 19/11/2026, punto 4): RED BULL COLOMBIA (LKR, #597,
    09/11/2026) entera, como la escribió el organizador, y lo que NO es una persona aunque tenga un carácter."""
    mal = 0
    print('\n  el lado de un carácter: «- L VS LIZENINN»')
    t597 = ('# RED BULL COLOMBIA 🇨🇴 \n# OCTAVOS\n- NEXOR VS CINEXFILO\n- MAKMA VS CARLOS\n- LVEL VS SHADOW\n'
            '- VANDU VS UNDER\n- MATTHIAS VS RICARD\n- MAJIZTRAL VS KOJIRO\n- L VS LIZENINN\n- MINIBOY VS NUMBER\n'
            '# CUARTOS\n- NEXOR VS MAKMA\n- LVEL VS VANDU\n- MAJIZTRAL VS RICARD\n- L VS MINIBOY\n# SEMIFINAL\n'
            '- MAKMA VS VANDU\n- RICARD VS L\n# FINAL\n- RICARD VS VANDU\n@everyone')
    rs = rondas_de(traducir(plano(t597)))
    res = {(r, tuple(b)): g for r, b, g, _z in resolver(traducir(plano(t597)))}
    casos = [
        ('#597: 8 octavos, 4 cuartos, 2 semis y la final, con las tres batallas de L',
         [len(b) for _r, b in rs] == [8, 4, 2, 1]
         and ['L', 'LIZENINN'] in rs[0][1] and ['L', 'MINIBOY'] in rs[1][1] and ['RICARD', 'L'] in rs[2][1]),
        ('#597: 16 personas y no 14 (la escala 16+, no la 8-15)',
         len(_gente_de([(b, '') for _r, bs in _rondas_crudas(traducir(plano(t597))) for b, _l in bs])) == 16),
        ('#597: L pasa octavos y cuartos, Miniboy cae en cuartos y RICARD gana la semi: Majiztral y Number VE tienen fila',
         res.get(('OCTAVOS', ('L', 'LIZENINN'))) == 'L' and res.get(('OCTAVOS', ('MINIBOY', 'NUMBER'))) == 'MINIBOY'
         and res.get(('CUARTOS', ('MAJIZTRAL', 'RICARD'))) == 'RICARD'
         and res.get(('CUARTOS', ('L', 'MINIBOY'))) == 'L' and res.get(('SEMIFINALES', ('RICARD', 'L'))) == 'RICARD'),
        ('la bandera pegada también: «- 🇨🇴L VS MOSQUI🇦🇷» (LKR, 16/11/2026)',
         nombres_de_linea('- 🇨🇴L VS MOSQUI🇦🇷') == ['L 🇨🇴', 'MOSQUI🇦🇷']),
        ('no sólo letras: «7» es una persona (FFA, #355 y #462)',
         nombres_de_linea('- 7 VS MAKMA') == ['7', 'MAKMA'] and nombres_de_linea('• L 🆚 Ana') == ['L', 'Ana']),
        ('… y en una de tres, con los otros dos nombres', nombres_de_linea('- L VS ANA VS BEA') == ['L', 'ANA', 'BEA']),
        ('NO sin viñeta: «L VS LIZENINN» suelto sigue sin ser una batalla', nombres_de_linea('L VS LIZENINN') == []),
        # (el «①» es un «1» para `norm()`: con viñeta y sin pedir el otro lado, salía una persona «①» esperando rival)
        ('NO la plantilla de FDS: «① [  ] vs [  ]» no tiene a nadie del otro lado, tampoco con viñeta',
         nombres_de_linea('① [  ] vs [  ]') == [] and nombres_de_linea('- ① [  ] vs [  ]') == []
         and nombres_de_linea('- L VS') == []),
        ('NO una modalidad: «- 1 VS 1», «- 2 VS 2 | 4 minutos»',
         nombres_de_linea('- 1 VS 1') == [] and nombres_de_linea('- 2 VS 2 | 4 minutos') == []),
        ('NO dos cortos, ni la negrita, ni la cita: «- L VS 7», «**L** vs Ana», «> - L vs Ana»',
         nombres_de_linea('- L VS 7') == [] and nombres_de_linea('**L** vs Ana') == []
         and nombres_de_linea('> - L vs Ana') == []),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    return mal


def _check_numero_de_cruce():
    """🔢 El número de cada cruce fuera del nombre, antes de armar las rondas (auditoría de los lectores del 19/11/2026,
    punto 33): ELITE FESTIVAL VOL. 1 (ACAD, #630, 13/11/2026), no se k poner style (DDS, #616, 28/10/2026) y SUPREMACIA 1
    (Fms ceuta, 16/11/2026) enteras, como las escribió el organizador, y lo que NO es el número de un cruce. Ver
    `_sin_numero_de_cruce()`."""
    mal = 0
    print('\n  el número del cruce: «3\\. CHOP», «》 A.  nc», «5️⃣ Geoka»')
    t630 = ('# ELITE FESTIVAL VOL. 1 🏛️\n\n1\\.  MINIBOY 🇨🇱 vs MAYEUTYK 🇺🇾\n\n2\\. BOOTRAX 🇵🇪 🆚 HOTARU 🇦🇷 🆚 RUVICK 🇨🇴\n\n'
            '3\\. CHOP 🇭🇳 🆚 NUMBER 🇻🇪 🆚 KARDIOLOGO 🇬🇹\n\n4\\. RYUK 🇦🇷 🆚 MAKMAH 🇻🇪🆚 LORD 🇨🇴\n\n'
            '5\\. CARLOS 🇪🇨 🆚 SNX 🇻🇪 🆚 SOSA 🇺🇾\n\n6\\. DREXX 🇵🇪 🆚️ KRISH 🇪🇸 🆚 FISICS 🇵🇪\n\n'
            '7\\. MOLUSCO 🇦🇷 🆚 NEXUZ 🇵🇪 🆚 VANDU 🇨🇴 vs IZAYA 🇨🇱\n\n8\\. CALIZ 🇲🇽 🆚 ERIAN 🇵🇦 🆚 KRAVITZ 🇦🇷\n\n\n'
            '# CUARTOS 🎤\n\nMAYEUTYK 🇺🇾 vs HOTARU 🇦🇷\n\nCHOP 🇭🇳 vs MAKMAH 🇻🇪\n\nCARLOS 🇪🇨 vs DREXX 🇵🇪\n\n'
            'IZAYA 🇨🇱 vs MOLUSCO 🇦🇷\n\n\n# SEMIS  ⚔️\n\nHOTARU 🇦🇷 vs CHOP 🇭🇳\n\nCARLOS 🇪🇨 vs IZAYA 🇨🇱\n\n\n# FINAL\n\n'
            'CARLOS 🇪🇨 vs CHOP 🇭🇳\n\n# 👑CARLOS👑')
    t616 = ('CUARTOS   D E   FINAL \n\n》 A.  nc vs bootrax humilde vs miniboy\n\n》 B. nxus vs crizj vs lvel\n\n'
            '》 C. delux vs number elixir vs vilca\n\n》 D. kochi vs  noone vs bastyretro vs artezzy\n\n'
            '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n SEMIFINALES \n\n》 I. [ nc ]    [ crizj ]\n\n》 II. [ delux ]   [ BASTY]\n\n'
            '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n T E R C E R   P U E S T O \n\n》 [ dante ]    [ criz ]\n\n'
            '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n GRAN   FINAL \n\n》 [ NC ]    [ bastty]')
    tceu = ('# SUPREMACIA 1 \n\n1️⃣ Last 🇺🇾 🆚 Geoka 🇦🇷\n2️⃣ Monet 🇨🇳 🆚 K-Oz 🇨🇱\n3️⃣ Liam 🇭🇳 🆚 Fin🏳️‍⚧️ \n'
            '4️⃣ Dominic 🇲🇽 🆚Sosa\n\n🔥 SEMIFINALES\n\n5️⃣ Geoka🇦🇷  🆚 Monet🇨🇳 \n6️⃣ Fin🏳️‍⚧️  🆚 Sosa\n\n'
            '👑 GRAN FINAL\n\n7️⃣ Geoka🇦🇷 👑  🆚 Fin🏳️‍⚧️')

    def leer(t):
        t = traducir(plano(t))
        return (rondas_de(t), {(r, b[0]): (g, z) for r, b, g, z in resolver(t)},
                len(_gente_de([(b, '') for _r, bs in _rondas_crudas(t) for b, _l in bs])))

    def primeros(t):
        return [b[0] for _r, bs in rondas_de(traducir(plano(t))) for b in bs]
    r630, g630, n630 = leer(t630)
    r616, g616, n616 = leer(t616)
    rceu, gceu, nceu = leer(tceu)
    sig = 'ronda siguiente'
    casos = [
        ('#630: «1\\.» … «8\\.» con el punto escapado salen del nombre: CHOP, CARLOS y DREXX pasan por la ronda siguiente, '
         'sin parecidos, y son 24 personas y no 28',
         [b[0] for b in r630[0][1]] == ['MINIBOY 🇨🇱', 'BOOTRAX 🇵🇪', 'CHOP 🇭🇳', 'RYUK 🇦🇷', 'CARLOS 🇪🇨', 'DREXX 🇵🇪',
                                        'MOLUSCO 🇦🇷', 'CALIZ 🇲🇽']
         and all(g630.get(('OCTAVOS', n)) == (n, sig) for n in ('CHOP 🇭🇳', 'CARLOS 🇪🇨', 'DREXX 🇵🇪')) and n630 == 24),
        ('#616: «》 A.  nc» es «nc» —sin la flecha ni la letra— y gana su cuarto, como «》 C. delux»; 17 y no 19',
         [b[0] for b in r616[0][1]] == ['nc', 'nxus', 'delux', 'kochi']
         and g616.get(('CUARTOS', 'nc')) == ('nc', sig) and g616.get(('CUARTOS', 'delux')) == ('delux', sig) and n616 == 17),
        ('SUPREMACIA 1: con los keycaps «1️⃣ … 4️⃣» afuera, los cuartos sin título no se pierden, aunque las semis sigan '
         'contando (5 y 6) y la final sea la 7',
         [(r, len(b)) for r, b in rceu] == [('CUARTOS', 4), ('SEMIFINALES', 2), ('FINAL', 1)]
         and [gceu.get(('CUARTOS', n), (None,))[0] for n in ('Last 🇺🇾', 'Monet 🇨🇳', 'Liam 🇭🇳', 'Dominic 🇲🇽')]
         == ['Geoka 🇦🇷', 'Monet 🇨🇳', 'Fin🏳️‍⚧', 'Sosa'] and nceu == 8),
        ('la ACADEMIA vuelve a 1 en cada ronda, y el número sin punto sale si sigue el orden («## 2 ALVA», FAT BATTLES)',
         primeros('# OCTAVOS\n## 1. 🇨🇱 PANCHOK 🆚 DAMIAN 🇵🇪\n## 2 ALVA 🇲🇽 🆚 SHADOW 🇨🇴\n# CUARTOS\n1. PANCHOK vs ALVA\n'
                  '2. LORD vs MCO\n') == ['PANCHOK 🇨🇱', 'ALVA 🇲🇽', 'PANCHOK', 'LORD']),
        ('«A.» a «D.» y después «I.», «II.» (otra serie, que vuelve a empezar), y «1\\.» en la final',
         primeros('# CUARTOS\n》 A.  ana vs bea\n》 B. cami vs dora\n》 C. eva vs flor\n》 D. gia vs hana\n'
                  '# SEMIFINALES\n》 I. ana vs cami\n》 II. eva vs gia\n# FINAL\n1\\. ana vs eva\n')
         == ['ana', 'cami', 'eva', 'gia', 'ana', 'eva', 'ana']),
        ('NO las personas que se llaman con un número: «- 7 VS ATR», «- 3 VS ATR» (el 3 seguiría el orden, pero sin él '
         'el renglón pierde un lado) y «- 🇨🇱99 VS LARRIX» (LKR, 12/11/2026: con la bandera adelante)',
         rondas_de('# CUARTOS\n1. ana vs bea\n2. cami vs dora\n- 3 VS ATR\n- 7 VS MAKMA\n- 🇨🇱99 VS LARRIX🇦🇷\n')
         == [('CUARTOS', [['ana', 'bea'], ['cami', 'dora'], ['3', 'ATR'], ['7', 'MAKMA'], ['99 🇨🇱', 'LARRIX🇦🇷']])]),
        ('NO una llave con un número marcado fuera de orden («II.» después de «D.»; un «04.» suelto, FFA 02/11/2026): '
         'queda como está',
         primeros('# CUARTOS\nA. ana vs bea\nB. cami vs dora\nC. eva vs flor\nD. gia vs hana\n# SEMIFINALES\n'
                  'II. ana vs cami\n') == ['A. ana', 'B. cami', 'C. eva', 'D. gia', 'II. ana']
         and primeros('# CUARTOS\n04. ana vs bea\n05. cami vs dora\n') == ['04. ana', '05. cami']),
        ('NO un solo número marcado, ni una letra con punto que es parte del nombre: «B. DEMON🇪🇨» adentro del marco (DDF)',
         primeros('# CUARTOS\n1. ana vs bea\ncami vs dora\n') == ['1. ana', 'cami']
         and primeros('# CUARTOS\n⚡ ⌞WALKER🇨🇴⌝  🆚  ⌞B. DEMON🇪🇨⌝\n⚡ ⌞ECLIPSE🇨🇱⌝  🆚  ⌞NEXUS🇵🇪⌝\n') == ['WALKER🇨🇴', 'ECLIPSE🇨🇱']),
        ('🏷️ «Llave 1 k-oz», sin los dos puntos que sí tienen las otras tres, es K-Oz (WOF, #853, 29/12/2026)',
         primeros('⚔️ CUARTOS DE FINAL\nLlave 1 k-oz 🇨🇱🆚 Ztiven 🇵🇷\n\nLlave 2:marcocks🇪🇸  🆚 Adriagner 🇳🇮\n\nLlave 3: Jaber🇪🇸  🆚 '
                  'Hvnzo 🇨🇱\n\nLlave 4: Guanche 🇮🇨 🆚 Julda z🇨🇴\n') == ['k-oz 🇨🇱', 'marcocks🇪🇸', 'Jaber🇪🇸', 'Guanche 🇮🇨']
         and primeros('# SEMIFINALES\nBatalla 1 ana 🆚 bea\nBatalla 2 cami 🆚 dora\n') == ['ana', 'cami']),
        ('NO si es la única numerada, ni si sin ella no queda nadie de ese lado',
         primeros('# SEMIFINALES\nLlave 1 ana 🆚 bea\ncami 🆚 dora\n') == ['Llave 1 ana', 'cami']
         and primeros('# SEMIFINALES\nMatch 7 🆚 bea\nMatch 2: cami 🆚 dora\n') == ['Match 7', 'cami']),
        ('y es idempotente: leer la llave ya sin números la deja igual',
         _sin_numero_de_cruce(_sin_numero_de_cruce(traducir(plano(t630)).splitlines()))
         == _sin_numero_de_cruce(traducir(plano(t630)).splitlines())),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    return mal


def _check_vivo_igual():
    """🔍 Lo que la página en vivo trajo de acá (auditoría de los lectores del 19/11/2026, punto 32): `bot/paginas/llave_vivo.js`
    decide quién pasó con estas mismas reglas de texto, y `llaves_casos.json` («ganadores») ata los dos lectores. Acá, las
    dos cosas que ese traslado tocó del lado de Python:
      · el emoji `<:CAMPEON1:…>` NO se saca antes de buscar la línea del campeón: en GODZ (SR, #460, 12/10/2026) es lo
        único que la marca. La auditoría proponía sacarlo en los dos lectores; sin él la final queda «sin campeón»;
      · el revivido no toma el nombre vacío de una mención cruda por el mismo nombre (la forma de COMPE CHOP NUEVO CEO,
        CH, #656, 13/11/2026: los lados como `<@id>`)."""
    mal = 0
    print('\n  lo que la página en vivo trajo del ciclo (punto 32)')
    t460 = ('🌧️ ─ **SEMIFINAL** ─ 🌧️\n\n⌞ZIGNOS 🇩🇴⌝  🆚  ⌞**PROSU 🇨🇴**⌝\n⌞VELATZ 🇨🇱⌝  🆚  ⌞**ABYSSUS 🇵🇦**⌝\n\n'
            '🌤️  ─  **FINAL**  ─  🌤️\n\n⌞PROSU 🇨🇴⌝  🆚  ⌞ABYSSUS 🇵🇦⌝\n\n'
            '══════════ ✦ <:mercante:1446236833347403836>✦ ════════════\n\n'
            '<:CAMPEON1:1446236128779698288> ⋯ ⌞🇨🇴 <@1> 🇨🇴⌝ ⋯ <:CAMPEON1:1446236128779698288>\n'
            ' 2DO PUESTO:  ⋯ ⌞🇵🇦 <@2> 🇵🇦⌝ ⋯  2DO PUESTO: \n')
    ids = {'1': ['Prosu'], '2': ['Viper tapestry']}

    def final(t, ids_=None):
        return [(x[2], x[3]) for x in resolver(t, ids=ids_) if x[0] == 'FINAL']
    sin_emoji = re.sub(r'<a?:\w+:\d+>', '', t460)
    # un 1 contra 1 donde la mención pasó por su número y el otro por su nombre: «pasan 2», no un ganador
    t_rev = '# OCTAVOS\n[<@1>] vs [ANA]\n[<@3>] vs [BEA]\n# CUARTOS\n[<@1>] vs [BEA]\n[ANA] vs [CAMI]\n'
    oct_ = [x for x in resolver(t_rev) if x[0] == 'OCTAVOS']
    casos = [
        ('GODZ (#460): la línea del campeón es el emoji <:CAMPEON1:…>, y con el padrón es PROSU',
         final(t460, ids) == [('PROSU 🇨🇴', 'línea CAMPEÓN, por mención')]),
        ('… y sin el emoji la línea no existe: por eso no se saca, ni acá ni en la página',
         [g for g, _z in final(sin_emoji, ids)] == [None]),
        ('el revivido no es la mención cruda: <@1> y ANA siguen los dos, así que «pasan 2»',
         oct_[0][2] is None and sorted(getattr(oct_[0], 'pasan', [])) == ['<@1>', 'ANA']),
        ('… y con nombres sí: el que vuelve más abajo es el revivido (COMPE DEL VACILE #1, URBF, 28/09/2026)',
         [x[2] for x in resolver('# OCTAVOS\n[Majiztral] vs [Motera]\n[Majiztral] vs [TG]\n'
                                 '# CUARTOS\n[Motera] vs [Majiztral]\n') if x[0] == 'OCTAVOS'][0] == 'Motera'),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    return mal


def _check_mencion_siguiente():
    """🔑 La misma mención en la ronda siguiente (auditoría de los lectores del 19/11/2026, punto 25): COMPE CHOP NUEVO
    CEO (CH, #656, 13/11/2026) entera, con las menciones tapadas como en `bot/llaves_casos.json`, y lo que NO alcanza
    para decir que alguien pasó. Ver `_por_mencion()`."""
    mal = 0
    print('\n  la misma mención en la ronda siguiente: COMPE CHOP NUEVO CEO (#656)')
    t656 = ('✅ 💀💎¡COMPE CHOP NUEVO CEO! 🇭🇳😘\n \n[OCTAVOS DE FINAL]\n \n'
            '[ <@1>  ]💎🆚  [ <@2> ]\n[ MC NADIE ] 🆚  [ Rizaz]\n[ <@3>  ] 🆚  [ <@4> ]\n[ <@5> ] 🆚  [ <@6>  ]\n'
            '[ Oasis] 🆚  [ <@7> ]\n[ <@8> ] 🆚  [ <@9> ]\n[ <@10>  ] 🆚  [ <@11> ]\n[ <@12> ] 🆚  [ <@13> ] \n \n'
            '[CUARTOS DE FINAL]\n \n➡️  [  <@1> ] 🆚  [ <@7> ]\n➡️  [ Lover]🆚 [  Rizas]\n➡️  [ <@4>  ] 🆚  [ <@8> ]\n'
            '➡️  [ The Og] 🆚  [ <@14>  ]\n \n[SEMIFINAL]\n \n➡️  [ Rizas] 🆚  [ <@5> ]\n➡️  [ makma ] 🆚  [nc  ]\n \n'
            '** [LA FINAL] **\n \n[ <@5>  ] 🆚  [  <@7> ]\n \n'
            ':1erLugar: CAMPEÓN👑 🥇🏆   : < <@5> > \n:2dolugar:second_place: : SUBCAMPEÓN : < <@7> >\n'
            '3er puesto<:LogoCH:1226696424960426055> : <@15>')
    # lo que el padrón y Discord dicen de cada mención (`llaves_a_entrada.ids_de()`): el nombre de la Lista y, en <@5>,
    # también su usuario de Discord, que es el que se parece a «The Og»
    ids = {'1': ['Gocho'], '2': ['Eze'], '3': ['K1NGT0'], '4': ['NC'], '5': ['OG', 'the0g.'], '6': ['crakero'],
           '7': ['Makmah', 'makma'], '8': ['astrid'], '9': ['Masino'], '10': ['Mark'], '11': ['Mito'],
           '12': ['compare'], '13': ['Lover'], '14': ['Thebradty'], '15': ['PRAISERIZA', 'rizas']}
    r = resolver(t656, ids=ids)
    g = {(x[0], tuple(x[1])): x[2] for x in r}
    s = {(x[0], tuple(x[1])): x[2] for x in resolver(t656)}

    def gan(txt, ids_=None, ronda='CUARTOS'):
        return [x[2] for x in resolver(txt, ids=ids_) if x[0] == ronda]
    casos = [
        ('#656: la misma mención en cuartos pasa octavos: Gocho, NC, Makmah y astrid',
         g.get(('OCTAVOS', ('<@1>', '<@2>'))) == '<@1>' and g.get(('OCTAVOS', ('<@3>', '<@4>'))) == '<@4>'
         and g.get(('OCTAVOS', ('Oasis', '<@7>'))) == '<@7>' and g.get(('OCTAVOS', ('<@8>', '<@9>'))) == '<@8>'),
        ('#656: … y OG pasa la semi: la misma mención en la final', g.get(('SEMIFINALES', ('Rizas', '<@5>'))) == '<@5>'),
        ('#656: «makma» es un nombre de <@Makmah>, que está en la final: pasa la semi, con la mención',
         g.get(('SEMIFINALES', ('<@7>', 'nc'))) == '<@7>'),
        ('#656: «The Og» se parece a «the0g.», el de <@OG> en la semi: pasa cuartos (el único por parecido)',
         g.get(('CUARTOS', ('<@5>', '<@14>'))) == '<@5>'),
        ('#656: Mark contra Mito sigue para Dlx: ninguno de los dos está en cuartos',
         ('OCTAVOS', ('<@10>', '<@11>')) in g and g[('OCTAVOS', ('<@10>', '<@11>'))] is None),
        # (en #656 eso ya lo enseñaban octavos y cuartos, la mención hacia el nombre; acá sólo lo puede decir esta regla)
        ('y la llave enseña quién es quién: el nombre que pasó como la mención de después es esa cuenta',
         ('mencion', '5', 'The Og') in r.cambios and ('mencion', '7', 'makma') in r.cambios
         and ('mencion', '1', 'Ana') in resolver('# SEMIFINAL\n[Ana] vs [Bea]\n[Cami] vs [Dora]\n# FINAL\n'
                                                 '[<@1>] vs [Cami]\n', ids={'1': ['Ana']}).cambios),
        ('#656 sin padrón: la misma mención alcanza (5 de las 7) y el nombre no',
         s.get(('OCTAVOS', ('<@1>', '<@2>'))) == '<@1>' and s.get(('SEMIFINALES', ('Rizas', '<@5>'))) == '<@5>'
         and s.get(('CUARTOS', ('The Og', '<@14>'))) is None and s.get(('SEMIFINALES', ('makma', 'nc'))) is None),
        ('NO la mención que está dos veces en la ronda (el revivido): gana el otro, y la del revivido queda sin decir',
         gan('# OCTAVOS\n[<@1>] vs [<@2>]\n[<@3>] vs [<@1>]\n# CUARTOS\n[<@1>] vs [<@2>]\n', ronda='OCTAVOS')
         == ['<@2>', None]),
        ('NO la mención que está en dos lados de la ronda siguiente, ni para la misma mención ni para un nombre',
         gan('# CUARTOS\n[<@1>] vs [<@2>]\n[<@3>] vs [<@4>]\n# SEMIFINAL\n[<@1>] vs [<@3>]\n[<@1>] vs [<@4>]\n')[0]
         is None
         and gan('# CUARTOS\n[Ana] vs [Bea]\n[<@3>] vs [<@4>]\n# SEMIFINAL\n[<@1>] vs [<@3>]\n[<@1>] vs [<@4>]\n',
                 {'1': ['Ana']})[0] is None),
        ('NO un nombre que es de dos menciones, ni una mención de dos nombres',
         gan('# SEMIFINAL\n[Ana] vs [Bea]\n[Cami] vs [Dora]\n# FINAL\n[<@1>] vs [<@2>]\n',
             {'1': ['Ana'], '2': ['Ana']}, 'SEMIFINALES')[0] is None
         and gan('# SEMIFINAL\n[Ana] vs [Bea]\n[Cami] vs [Dora]\n# FINAL\n[<@1>] vs [<@2>]\n',
                 {'1': ['Ana', 'Bea'], '2': ['Dora']}, 'SEMIFINALES') == [None, '<@2>']),
        ('NO la mención que ya está en esta ronda: tiene dueño por su número, aunque sea un nombre de otro',
         gan('# SEMIFINAL\n[Ana] vs [<@1>]\n[Cami] vs [Dora]\n# FINAL\n[<@1>] vs [Cami]\n',
             {'1': ['Ana']}, 'SEMIFINALES')[0] == '<@1>'),
        ('NO el que pasa por su propio nombre: la mención es del otro que se llama así',
         gan('# SEMIFINAL\n[Ana] vs [Bea]\n[Cami] vs [Dora]\n# FINAL\n[Ana] vs [<@1>]\n',
             {'1': ['Ana', 'Cami']}, 'SEMIFINALES') == ['Ana', '<@1>']),
        ('NO el nombre corto por parecido («nc» no es «ncx»), y sí igual',
         gan('# SEMIFINAL\n[nc] vs [Bea]\n[Cami] vs [Dora]\n# FINAL\n[<@1>] vs [Cami]\n',
             {'1': ['ncx']}, 'SEMIFINALES')[0] is None
         and gan('# SEMIFINAL\n[nc] vs [Bea]\n[Cami] vs [Dora]\n# FINAL\n[<@1>] vs [Cami]\n',
                 {'1': ['NC']}, 'SEMIFINALES')[0] == '<@1>'),
        ('NO la inscripción de una pareja: «Ana + Zoe» no es «Ana Zoe»',
         gan('# SEMIFINAL\n[Ana Zoe] vs [Bea]\n[Cami] vs [Dora]\n# FINAL\n[<@1>] vs [Cami]\n',
             {'1': ['Ana + Zoe']}, 'SEMIFINALES')[0] is None),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    return mal


def _check_corona():
    """👑 La corona al pie es el campeón (auditoría de los lectores del 19/11/2026, punto 24): FAT BATTLES PALOOZA EDICIÓN
    HALOWEEN (ACAD, #617, 31/10/2026) entera, como la escribió el organizador; el cierre de ELITE FESTIVAL VOL. 1 (#630);
    GG SANGRERAP 4 (FDS, #525), donde la corona pegada es del que PERDIÓ; y la corona de adorno. Ver `CORONA`."""
    mal = 0
    print('\n  la corona al pie: «# 👑 MILO 🇲🇽»')
    t617 = ('***FAT BATTLES PALOOZA EDICIÓN HALOWEEN 🎃***\n\n***OCTAVOS ⚔️ ***\n\n1. PANCHOK 🇨🇱 vs VELATZ 🇨🇱\n\n'
            '2. LORD 🇨🇴 vs ARIAXER 🇦🇷 vs BAUT N 🇻🇪\n\n3. LVEL 🇻🇪 vs ERIAN 🇵🇦 vs CALIZ 🇲🇽\n\n4. MCO 🇦🇷 vs TURBO 🇪🇸\n\n'
            '5. LIZENINN 🇦🇷 vs KASTIGOZ 🇨🇴\n\n6. MAKMAH 🇻🇪 vs MILO MALAVIBRA 🇲🇽 vs UDDIZIM 🇧🇷\n\n'
            '7. GONORREA 🇨🇴 vs TOKIO 🇦🇷\n\n8. DREXX 🇵🇪 vs DANTE 🇦🇷\n\n\n***CUARTOS***\n\n1. LORD 🇨🇴 vs PANCHOK 🇨🇱\n\n'
            '2. ERIAN 🇵🇦 vs MCO 🇦🇷\n\n3. LIZENINN 🇦🇷 vs MILO 🇲🇽\n\n4. TOKIO 🇦🇷 vs DREXX 🇵🇪\n\n\n***SEMIS***\n\n'
            '1. PANCHOK 🇨🇱 vs MCO 🇦🇷\n\n2. MILO 🇲🇽 vs TOKIO 🇦🇷\n\n\n***FINAL***\n\n\nPANCHOK 🇨🇱 vs MILO 🇲🇽\n\n'
            '# 👑 MILO 🇲🇽')
    t525 = ('╔══════════════════════╗\n                 GG SANGRERAP| #4\n╚══════════════════════╝\n\n'
            'CUARTOS DE FINAL | 4x4 | 5 entradas\n\n① [ SHADOW 🇨🇴 ] vs [ Vilca🇵🇪👑 ] \n'
            '② [ Sin límites 🇵🇪 ] vs [ Artezzy 🇵🇪 ] \n③ [ Tokio🇬🇩 ] vs [ Last 🇺🇾 ] \n④ [ Lrs 🇦🇷 ] vs [ Soul B 🇨🇱 ] \n\n'
            'SEMIFINALES | 8x8 -> tematica \n\n① [ Vilca🇵🇪👑  ] vs [ Artezzy 🇵🇪 ] \n② [ Last 🇺🇾 ] vs [ Soul B 🇨🇱 ] \n\n'
            'FINAL | 12x12 | 2 entradas - 4x4 | 4 entradas\n① [ Vilca🇵🇪👑 ] vs [ Last 🇺🇾 ] \n\n'
            'TERCER LUGAR | 4x4\n① [ Artezzy 🇵🇪 ] vs [ Soul B 🇨🇱 ]\n\n────────── RESULTADOS ──────────\n\n'
            'CAMPEÓN: [ Last 🇺🇾 ]\nSUBCAMPEÓN: [ Vilca🇵🇪👑 ]\n🥉 [ Soul B 🇨🇱 ]\n\n|| @everyone  ||')

    def fin(t, ids=None):
        return [(g, z) for r, _b, g, z in resolver(traducir(plano(t)), ids=ids) if r == 'FINAL']
    final = '# SEMIS\n[Ana 🇦🇷] vs [Bea]\n[Cami 🇻🇪] vs [Dora]\n# FINAL\n[Ana 🇦🇷] vs [Cami 🇻🇪]\n'
    sin = [(None, 'última ronda y no dice campeón')]
    casos = [
        ('#617: «# 👑 MILO 🇲🇽» al pie es el campeón: Milo 10.000 y Panchok 7.500, y no el promedio',
         fin(t617) == [('MILO 🇲🇽', 'línea CAMPEÓN')] and 'CAMPEÓN: MILO 🇲🇽' in traducir(plano(t617))),
        ('#630: «# 👑CARLOS👑», con la corona a los dos lados: CARLOS, sin la corona de atrás',
         fin('# SEMIS\nHOTARU 🇦🇷 vs CHOP 🇭🇳\nCARLOS 🇪🇨 vs IZAYA 🇨🇱\n# FINAL\nCARLOS 🇪🇨 vs CHOP 🇭🇳\n\n# 👑CARLOS👑')
         == [('CARLOS 🇪🇨', 'línea CAMPEÓN')]
         and traducir('# FINAL\nCARLOS 🇪🇨 vs CHOP 🇭🇳\n\n# 👑CARLOS👑').endswith('CAMPEÓN: CARLOS')),
        ('#525: «Vilca🇵🇪👑» lleva la corona en todas las rondas y perdió la final: el campeón es Last',
         fin(t525) == [('Last 🇺🇾', 'línea CAMPEÓN')]),
        ('la misma mención también: «👑 <@2>» con la final escrita en menciones',
         [g for g, _z in fin('# FINAL\n[<@1>] 🆚 [<@2>]\n👑 <@2>')] == ['<@2>']),
        ('una línea CAMPEÓN de verdad manda sobre la corona',
         fin(final + 'CAMPEÓN: Ana 🇦🇷\n👑 Cami 🇻🇪') == [('Ana 🇦🇷', 'línea CAMPEÓN')]),
        # (con el `_corona_de_finalista()` apagado esto era «la línea CAMPEÓN no coincide con nadie», que le cierra el
        # paso a la negrita y a R24)
        ('NO una frase: «👑 ¡QUE COMIENCE LA BATALLA! 👑» abajo de la final (DDF, sin su podio) sigue «sin campeón»',
         fin(final + '\n👑 **¡QUE COMIENCE LA BATALLA!** 👑\n\n@everyone') == sin),
        ('NO un alias: «👑 MILO MALAVIBRA» contra «MILO» queda como hoy, para R24 o Dlx',
         fin('# FINAL\nPANCHOK 🇨🇱 vs MILO 🇲🇽\n\n# 👑 MILO MALAVIBRA') == sin),
        ('NO el adorno: «👑 ••• FINAL ••• 👑», «👑 MVP | Ana» y una corona arriba de la final',
         fin(final.replace('# FINAL', '👑 ••• FINAL ••• 👑') + '👑 MVP | **Ana 🇦🇷**') == sin
         and fin('👑 Ana 🇦🇷\n' + final) == sin),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    return mal


#: 👥 DUO STYLE 2 VS 2 EDICION 4 (DDS, #602, 10/10/2026), entera, como la escribió el organizador: el 2 contra 2 con
#: « y », «[TOBALSILLO Y MARK]» en octavos y «[MARK Y TOBALSILLO]» en cuartos. Lo usa también `llaves_a_entrada.py`
LLAVE_602 = (
    '# ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬\n\n# ‼️ DUO STYLE 2 VS 2 EDICION 4 🔥🎶\n\n# ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬\n\n'
    '# 🧨 •••OCTAVOS••• 🧨\n\n[ABRAHAM Y CHOP] VS [CRIZJ Y PIPA]\n[TOBALSILLO Y MARK] VS [DOMINICK Y SAMGAMING]\n'
    '[VILCA Y DANU] VS [NOBU Y NIT NATION]\n[RAIBLES Y V1UDON] VS [CRIZJ(REMPLAZO) Y NEXUS]\n'
    '[CHASE Y MCO] VS [MANU Y ALEJOZZ]\n[DIOS Y ICON] VS [WALKOVER]\n[SOL Y SADIK] VS [WALKOVER]\n'
    '[KUN Y CARLOS] VS [WALKOVER]\n\n─────────────────────────────\n\n# 🪓 ••• CUARTOS ••• ⛏️\n\n'
    '[ABRAHAM Y CHOP] VS [MARK Y TOBALSILLO]\n[VILCA Y DANU] VS [CRIZJ Y NEXUS]\n[CHASE Y MCO ] VS [DIOS Y ICON]\n'
    '[SOL Y SADIK] VS [KUN Y CARLOS]\n\n─────────────────────────────\n\n# 🔱 ••• SEMIFINALES ••• 🔱\n\n'
    '[ABRAHAM Y CHOP] VS [VILCA Y DANU]\n[CHASE Y MCO] VS [SOL Y SADIK]\n\n─────────────────────────────\n\n'
    '# ••• 3ERO Y 4RTO •••\n\n🥉 [VILCA Y DANU] VS [CHASE Y MCO]\n\n─────────────────────────────\n\n'
    '# 👑 ••• FINAL ••• 👑\n\n[ABRAHAM Y CHOP] VS [SOL Y SADIK]\n\n─────────────────────────────\n\n'
    'CAMPEÓN: ••• PODIO ••• 🏆\n\n🥇 | SOL Y SADIK\nSUBCAMPEÓN: ABRAHAM Y CHOP\n3ER PUESTO: VILCA Y DANU\n'
    '👑 MVP | CHASE Y MCO')


def _check_renglon():
    """🏁 Lo que la llave dice en el mismo renglón (19/12/2026), en chico. Las llaves enteras de donde salió cada caso están
    en `bot/llaves_casos.json` (las 🏁), que además atan a la página. Acá, sobre todo, lo que NO tiene que cambiar."""
    mal = 0
    print('\n  lo que la llave dice en el mismo renglón (#684, #789, #712, #758…)')

    def lee(t):
        return [(r, list(b), g) for r, b, g, _z in resolver(traducir(plano(t)))]

    def fin(t):
        return [g for r, _b, g in lee(t) if r == 'FINAL']
    semis = '# SEMIS\n[Ana 🇦🇷] vs [Bea 🇨🇱]\n[Cami 🇻🇪] vs [Dora 🇵🇪]\n# FINAL\n'
    casos = [
        ('el campeón sin la palabra: «Ganador», «GANADOR» y abajo, «Primero:», «1:», el emoji con el puesto en letras',
         [fin(semis + '[Ana 🇦🇷] vs [Cami 🇻🇪]\n' + x) for x in ('Ganador CAMI 🏆', 'GANADOR\nCAMIII', 'Primero: Cami 🏆\nSegundo: Ana',
                                                               '1: CAMI 🇻🇪\n2: ANA 🇦🇷', '# <:PrimerPuesto:123> Cami')] == [['Cami 🇻🇪']] * 5),
        ('… pero «GANADOR DEL ROL: X» no es nadie de la final, y la línea CAMPEÓN manda',
         fin(semis + '[Ana 🇦🇷] vs [Cami 🇻🇪]\nGANADOR DEL ROL: Bea') == [None]
         and fin(semis + '[Ana 🇦🇷] vs [Cami 🇻🇪]\nCAMPEÓN: Ana\nGanador Cami') == ['Ana 🇦🇷']),
        ('la flecha del final del renglón da el campeón y el ganador de cada cruce; el código `[SF1]` no es nadie',
         lee('SEMIFINALES\n[SF1] ANA [1] 🆚 BEA [2] ➔ Ganador: BEA\n[SF2] CAMI [3] 🆚 DORA [4] ➔ Ganador: CAMI\nGRAN FINAL\n'
             'BEA [SF1] 🆚 CAMI [SF2] ➔ 🏆 CAMPEÓN: BEA')
         == [('SEMIFINALES', ['ANA', 'BEA'], 'BEA'), ('SEMIFINALES', ['CAMI', 'DORA'], 'CAMI'), ('FINAL', ['BEA', 'CAMI'], 'BEA')]),
        ('… y `[7] 🆚 [L]` siguen siendo dos personas, y una flecha antes del «vs» no es una anotación',
         nombres_de_linea(traducir('# FINAL\n[7] 🆚 [L]').split('\n')[1]) == ['7', 'L']
         and len(nombres_de_linea(traducir('# FINAL\nFin ➡️ 🆚 dark').split('\n')[1])) == 2),
        ('dos batallas en un renglón se separan; dos duplas, un triple y una dupla contra uno quedan igual',
         [b for _r, bs in rondas_de(traducir('CUARTOS\n[A1] 🆚 [B1] [C1] 🆚 [D1]')) for b in bs] == [['A1', 'B1'], ['C1', 'D1']]
         and nombres_de_linea(traducir('CUARTOS\n[nc] [g8] 🆚 [Mau Kc] [Denik]').split('\n')[1]) == ['nc + g8', 'Mau Kc + Denik']
         and [b for _r, bs in rondas_de(traducir('CUARTOS\n[A1] [B1] 🆚 [C1] [D1]\n[A1] 🆚 [B1] 🆚 [C1]\n[A1] [B1] 🆚 [C1]')) for b in bs]
         == [['A1 + B1', 'C1 + D1'], ['A1', 'B1', 'C1'], ['A1 + B1', 'C1']]),
        ('«•••CUARTOS•••» con un VS de adorno es el título, y «FINAL DE BRONCE», el tercer puesto',
         [(r, len(b)) for r, b in rondas_de(traducir('# ••• CUARTOS •••<:VS:1>\n**\n[A1] vs [B1]\n[C1] vs [D1]\n\n# FINAL DE BRONCE\n'
                                                     '[A1] vs [C1]\n# FINAL\n[B1] vs [D1]'))] == [('CUARTOS', 2), ('TERCER LUGAR', 1), ('FINAL', 1)]),
        ('el que perdió y volvió: lo dice el renglón (`= Ana`) y la batalla no se pierde',
         lee('OCTAVOS\n[Ana] 🆚 [Bea] = Ana\nCUARTOS\n[Ana] 🆚 [Cami]\n[Bea] 🆚 [Dora]')[0] == ('OCTAVOS', ['Ana', 'Bea'], 'Ana')),
        ('la corona vale si está nada más que en la final; si ya la traía de antes, no dice nada (GG SANGRERAP 4)',
         fin(semis + '[Ana 🇦🇷 👑] vs [Cami 🇻🇪]') == ['Ana 🇦🇷 👑']
         and fin(semis.replace('[Ana 🇦🇷]', '[Ana 🇦🇷👑]') + '[Ana 🇦🇷👑] vs [Cami 🇻🇪]') == [None]),
        ('la tilde en un carácter aparte («Campeo\u0301n : Cami») es la palabra CAMPEÓN, y quien lo dice manda',
         fin(semis + '[Ana 🇦🇷] vs [Cami 🇻🇪]\n🪙 𝓒𝓪𝓶𝓹𝓮𝓸\u0301𝓷 : CAMI 🇻🇪\nSUBCAMPEÓN: Subcampeón : ANA') == ['Cami 🇻🇪']),
        ('traducir dos veces no cambia nada', all(traducir(traducir(x)) == traducir(x) for x in (
            semis + '[Ana 🇦🇷 👑] vs [Cami 🇻🇪]', 'OCTAVOS\n[Ana🏆] 🆚 [Bea]\n[A1] 🆚 [B1] [C1] 🆚 [D1] = D1', 'FINAL\nAna 🆚 Bea ➔ Ana'))),
    ]
    for que, bien in casos:
        mal += not bien
        print('   %s %s' % ('✅' if bien else '🔴', que))
    return mal


def _check_con_y():
    """👥 La « y » de una llave que escribe así sus equipos (auditoría de los lectores del 19/11/2026, punto 24): la #602
    entera (`LLAVE_602`), la misma con « + », y lo que NO se parte. El walk-in que esto le sacaba a Mark98 y a
    TOBALSILLO se prueba en `llaves_a_entrada.py --auto`. Ver `_con_su_y()`."""
    mal = 0
    print('\n  la « y » de una llave de equipos: «[TOBALSILLO Y MARK]» y «[MARK Y TOBALSILLO]»')

    def gan(t, ronda, lado):
        return next((g for r, b, g, _z in resolver(traducir(plano(t))) if r == ronda and lado in b), '(no está)')
    # la misma llave escrita con « + » («3ERO Y 4RTO» es el encabezado, no un equipo)
    mas = re.sub(r' Y (?!4RTO)', ' + ', LLAVE_602)
    casos = [
        ('#602: el octavo de «TOBALSILLO Y MARK» lo ganó el equipo, que en cuartos es «MARK Y TOBALSILLO»',
         gan(LLAVE_602, 'OCTAVOS', 'TOBALSILLO Y MARK') == 'TOBALSILLO Y MARK'),
        ('… igual que escrita con « + »: «TOBALSILLO + MARK» pasa a cuartos como «MARK + TOBALSILLO»',
         gan(mas, 'OCTAVOS', 'TOBALSILLO + MARK') == 'TOBALSILLO + MARK'),
        ('… y el 3.º sigue siendo el del podio, «3ER PUESTO: VILCA Y DANU», ahora que es un equipo (Vilca y Danu 3.º, '
         'Chase y MCO 4.º)', gan(LLAVE_602, 'TERCER LUGAR', 'VILCA Y DANU') == 'VILCA Y DANU'),
        ('… también con « + »: un equipo del podio es uno, si es ENTERO uno de los que perdieron las semis',
         gan(mas, 'TERCER LUGAR', 'VILCA + DANU') == 'VILCA + DANU'),
        ('… y sus integrantes también: «CAMPEÓN: TEAM SADIK» es el equipo «SOL Y SADIK» (`equipo_de_uno()`)',
         gan(LLAVE_602.replace('CAMPEÓN: ••• PODIO ••• 🏆\n\n🥇 | SOL Y SADIK', 'CAMPEÓN: TEAM SADIK'), 'FINAL',
             'SOL Y SADIK') == 'SOL Y SADIK'),
        ('… y la « y » no se queda puesta: afuera de `resolver()`, «MARK Y TOBALSILLO» vuelve a ser un nombre',
         _equipo('MARK Y TOBALSILLO') == frozenset() and not _CON_Y[0]),
        ('NO el nombre suelto con « y » de una llave de uno contra uno: «Juan y Pedro» no es «Pedro y Juan»',
         gan('# CUARTOS\n[Ana] vs [Bea]\n[Cami] vs [Juan y Pedro]\n# FINAL\n[Ana] vs [Pedro y Juan]\n',
             'CUARTOS', 'Cami') is None),
        ('NO un equipo del podio que no es ninguno de los que perdieron las semis, ni uno a medias: no hay 3.º',
         gan(LLAVE_602.replace('3ER PUESTO: VILCA Y DANU', '3ER PUESTO: VILCA Y NOBU'), 'TERCER LUGAR', 'VILCA Y DANU')
         is None
         and gan(LLAVE_602.replace('3ER PUESTO: VILCA Y DANU', '3ER PUESTO: VILCA'), 'TERCER LUGAR', 'VILCA Y DANU')
         is None
         and gan(mas.replace('3ER PUESTO: VILCA + DANU', '3ER PUESTO: VILCA + NOBU'), 'TERCER LUGAR', 'VILCA + DANU')
         is None),
        ('NO dos personas juntas en 🥉 en una llave de uno contra uno: «3ER PUESTO: Bea + Dora» sigue siendo el promedio',
         gan('# SEMIS\n[Ana] vs [Bea]\n[Cami] vs [Dora]\n# FINAL\n[Ana] vs [Cami]\nCAMPEÓN: Ana\n3ER PUESTO: Bea + Dora',
             'TERCER LUGAR', 'Bea') == '(no está)'),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    return mal


def _check_tercero():
    """🥉 El 3.º que la llave escribe y no se pagaba (auditoría de los lectores del 19/11/2026, punto 6), con las llaves
    de verdad recortadas: el encabezado de DDS, el podio de FDS, y la batalla que NO es del 3.º."""
    mal = 0
    print('\n  el 3.º que la llave escribe')
    linea = '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'

    def res(t):
        return [(r, g) for r, _b, g, _z in resolver(traducir(plano(t)))
                if r in ('SEMIFINALES', 'TERCER LUGAR', 'FINAL')]

    def ter(t):
        return [(b, g, z) for r, b, g, z in resolver(traducir(plano(t))) if r == 'TERCER LUGAR']
    # MF DOOM Y MADLIB EDICION 1 (DDS, #604, 10/11/2026): CrisZJ cobraba dos semis
    t604 = ('🌪️ SEMIFINALES 🌪️\n\n》🎙️ A. [ DIOS ]  🆚  [ CRISZJ ]\n\n》🎙️ B. [ MONET ]  🆚  [ VILCA ]\n\n' + linea
            + '\n\n🥉 T E R C E R   P U E S T O 🥉\n\n》⚖️ [ CRISZJ ]  🆚  [ MONET ]\n\n' + linea
            + '\n\n👑 GRAN   FINAL 👑\n\n》🏆 [ DIOS ]  🆚  [ VILCA ]\n\n' + linea
            + '\n\n🌟 P O D I O   Y   P R E M I A C I O N E S 🌟\n\n🥇 CAMPEÓN: [ DIOS ]\n\n🥈 2DO PUESTO: [ VILCA ]\n\n'
            '🥉 3ER PUESTO: [ MONET ]\n\n💎 MVP DEL TORNEO: [ MONET ]')
    # DISCORD STYLE ED. 15 (DDS, #578, 07/10/2026): «3ERO Y 4RTO» y el 3.º en el renglón del 2.º
    sep = '─────────────────────────────'
    t578 = ('🔱 ••• SEMIFINALES ••• 🔱\n\n[ CRIZJ] VS [CHASE ]\n[ ABRAHAM] VS [ VILKA]\n\n' + sep
            + '\n\n••• 3ERO Y 4RTO •••\n\n[VILKA ] VS [CRIZJ ]\n\n' + sep + '\n\n👑 ••• FINAL ••• 👑\n\n'
            '[ CHASE] VS [ ABRAHAM]\n\n' + sep + '\n\nCAMPEÓN: CHASE\n\nSUBCAMPEÓN: ABRAHAM 🥉 | VILCA')
    # Red Bull Crew VENEC (ACAD, #623, 07/11/2026): el encabezado con adorno a los dos lados
    t623 = ('# 🇪🇨 LA CREW ••• SEMIFINALES ••• LA CREW 🇻🇪\n\n[🇪🇨Carlos🇪🇨] VS [🇻🇪Makmah🇻🇪]\n[🇻🇪19🇻🇪] VS [🇻🇪OG🇻🇪]\n\n'
            + sep + '\n\n# 🇪🇨 LA CREW ••• 3ERO Y 4RTO ••• LA CREW 🇻🇪\n\n [🇻🇪Makmah🇻🇪] VS [🇻🇪19🇻🇪]\n\n' + sep
            + '\n\n# 🇪🇨 LA CREW ••• FINAL ••• LA CREW 🇻🇪\n\n [🇪🇨Carlos🇪🇨] VS [🇻🇪Og🇻🇪]\n\n' + sep
            + '\n\nCAMPEÓN: Carlos🇪🇨\nSUBCAMPEÓN: Og🇻🇪\n3ER PUESTO: 19🇻🇪')
    # SIX SEVEN STYLE 3 (DDS, #652, 16/11/2026): el encabezado en negrita y el «3ER» partido en dos renglones
    t652 = ('🌪️ **SEMIFINALES** 🌪️\n\n》🎙️ I. [Bootraxx  ]  🆚  [crizj]\n\n》🎙️ II. [ Mito] 🆚  [ dominic]\n\n' + linea
            + '\n\n🥉 **T E R C E R   P U E S T O** 🥉\n\n》⚖️ [  dominic]  🆚  [crizj ]\n\n' + linea
            + '\n\n👑 **GRAN   FINAL** 👑\n\n》🏆 [ bootraxx]  🆚  [  mito]\n\n' + linea
            + '\n\n🥇 **CAMPEÓN:** [bootraxx ]\n\n🥈 **2DO PUESTO:** [  mito]\n🥉 **3ER\n\n PUESTO:**[ dominic]')
    # MASTER STYLE REMAKE (DDS, #581, 27/10/2026): el 3.º lo jugó ramses de reemplazo, y Vilca perdió su semi
    t581 = ('🌪️ SEMIFINALES 🌪️\n\n》🎙️ I. [sosa ]  🆚  [ vilca ]\n\n》🎙️ II. [ nxus ] 🆚  [ crizj ]\n\n' + linea
            + '\n\n🥉 T E R C E R   P U E S T O 🥉\n\n》⚖️ [ nxus ]  🆚  [ ramses ]\n\n' + linea
            + '\n\n👑 GRAN   FINAL 👑\n\n》🏆 [ sosa ]  🆚  [ crizj ]\n\n' + linea
            + '\n\n🥇 CAMPEÓN: [ crizj ]\n\n🥈 2DO PUESTO: [ sosa ]\n\n🥉 3ER PUESTO: [ nxus ]')
    # (sin titulo) (DDS, #603, 12/10/2026): walkover contra walkover, y el podio nombra a dos
    t603 = ('🔱 ••• SEMIFINALES •••  🔱\n [DOMINICK] VS [NXUS]\n [VILCA] VS [CRIZJ]\n\n' + sep
            + '\n\n••• 3ERO Y 4RTO •••\n [walkover] VS [walkover]\n\n' + sep + '\n\n👑  ••• FINAL •••  👑\n'
            ' [NXUS] VS [CRIZJ]\n\n' + sep + '\n\nCAMPEÓN: CRIZJ\nSUBCAMPEÓN: NEXUS\n3ER PUESTO: VILCA Y DOMINICK')
    # no se k poner style (DDS, #616, 28/10/2026): sin podio, y la batalla sin «vs» (el VS era un emoji)
    t616 = (' SEMIFINALES \n\n》 I. [ nc ]    [ crizj ]\n\n》 II. [ delux ]   [ BASTY]\n\n' + linea
            + '\n\n T E R C E R   P U E S T O \n\n》 [ dante ]    [ criz ]\n\n' + linea + '\n\n GRAN   FINAL \n\n'
            '》 [ NC ]    [ bastty]')
    # GG SANGRERAP #6 (FDS, #529, 26/10/2026) y RAP SIN GROSERIAS #6 (FDS, #653, 13/11/2026): `TERCER LUGAR |` arriba
    fds = ('SEMIFINALES | MIN IDA Y VUELTA - 4x4 - 3 entradas\n\n① [ sosa 🇺🇾 ] vs [ Nxuz 🇵🇪 ] \n'
           '② [ okam🇨🇷 ] vs [ giansito🇵🇪 ] \n\nFINAL |\n① [ Nxuz 🇵🇪 ] vs [ giansito🇵🇪 ] \n\nTERCER LUGAR | \n'
           '① [ sosa 🇺🇾 ] vs [ okam🇨🇷 ]\n\n────────── RESULTADOS ──────────\n\nCAMPEÓN: [ giansito🇵🇪 ]\n'
           'SUBCAMPEÓN: [ Nxuz🇵🇪 ]\n🥉 [ sosa 🇺🇾 ]\n\n|| @everyone  ||')
    t653 = ('SEMIFINALES | round mode | kickback 3 preguntas 4x4 4 entradas \n\n① [mcarepa  ] vs [  sentidice] \n'
            '② [  nxux] vs [dios  ] \n\nFINAL | 8x8- 4x4| 4 entradas\n① [ dios] vs [  SENTIDICE] \n\n'
            'TERCER LUGAR | 4x4\n① [ MCAREPA ] vs [nexux  ]\n\n────────── RESULTADOS ──────────\n\nCAMPEÓN: [ dios ]\n'
            'SUBCAMPEÓN: [senticide  ]\n🥉 [mcarepa  ]\n\n|| @everyone  ||')
    # Shaoling Battles 1v1 #2 (FDS, #519, 27/09/2026): «3ER PUESTO | 4x4» y «No hubo»
    t519 = ('SEMIFINALES | MIN IDA Y VUELTA\n\n① [ nzux 🇵🇪 ] vs [ leyenda.x5 🇦🇷 ] \n② [ vilca 🇵🇪 ] vs [ Habraham 🇭🇳 ] \n\n'
            'FINAL | 8x8\n① [ nzux 🇵🇪 ] vs [ vilca 🇵🇪 ] \n\n3ER PUESTO | 4x4\nNo hubo\n\n'
            '────────── RESULTADOS ──────────\n\nCAMPEÓN: [ nzux 🇵🇪 ]\nSUBCAMPEÓN: [ vilca 🇵🇪 ]\n🥉 [ Habraham 🇭🇳 ]')
    # RAP SIN GROSERIAS #4 (FDS, #591, 08/11/2026): las etiquetas de los del podio abajo del 3.º
    t591 = ('Semis | 8x8 4x4 2x2 \n \n[Scot] vs [dios]\n[Mcarepa] Vs [sin limites]\n\n\nFINAL | 8x8- 4x4 2x2\n'
            '① [sin límites  ] vs [ dios] \n\n────────── RESULTADOS ──────────\n\nCAMPEÓN: [ DIOS ]\n'
            'SUBCAMPEÓN: [SIN LIMITES]\n3ER PUESTO: [  MCAREPA]\n<@1> \n<@2>\n@dan666._ \n')
    # ALL VALLEY (LKR, #650, 15/11/2026): `**__3ER PUESTO:__**`
    t650 = ('♦️ **🛡️`[•SEMIFINALES•]`🛡️**\n\n♦️   [**erian 🇩🇴**] 🛡️ [Soul B 🇨🇱] (×1)\n'
            '♦️   [Sin Limites🇵🇪] 🛡️ [**Simon Henriksson 🇺🇸**]\n\n🔹 **🥋`[•TERCER LUGAR•]`🥋**\n\n'
            '🔹   [**Soul B 🇨🇱**] 🆚 [Sin Limites🇵🇪]\n\n💠 **☯️`[•GRAN FINAL•]`☯️**\n\n'
            '💠   [erian 🇩🇴] ☯️ [Simon Henriksson 🇺🇸]\n\n☯️👑 𝄆 **__CAMPEON:__** ⌞erian 🇩🇴⌝\n'
            '🛡️🥈 𝄆 **__SUBCAMPEON: __** Simon Henriksson 🇺🇸\n🔱🥉 𝄆 **__3ER PUESTO:__** Soul B 🇨🇱')
    # LLAVES PARA LA DISCORD STYLE 17 (DDS, #580, 23/10/2026): la batalla dice MARTINES y la semi MARTINEZ
    t580 = ('🔱 ••• SEMIFINALES ••• 🔱\n\n[**MARTINEZ**] VS [**NXUS**]\n[**VILCA**] VS [**CARLOS**]\n\n' + sep
            + '\n\n••• 3ERO Y 4RTO •••\n\n[**CARLOS**] VS [**MARTINES**]\n\n' + sep + '\n\n👑 ••• FINAL ••• 👑\n\n'
            '[**NEXUS** ] VS [**VILCA**]\n\n' + sep + '\n\nCAMPEÓN: NEXUS\n\nSUBCAMPEÓN: VILCA 🥉 | CARLOS')
    casos = [
        ('MF DOOM (#604): «T E R C E R   P U E S T O» es el encabezado, y el podio dice el 3.º (no una tercera semi)',
         res(t604) == [('SEMIFINALES', 'DIOS'), ('SEMIFINALES', 'VILCA'), ('TERCER LUGAR', 'MONET'), ('FINAL', 'DIOS')]),
        ('DISCORD STYLE ED. 15 (#578): «••• 3ERO Y 4RTO •••» y «SUBCAMPEÓN: ABRAHAM 🥉 | VILCA» (el podio manda)',
         res(t578)[2:] == [('TERCER LUGAR', 'VILKA'), ('FINAL', 'CHASE')]
         and 'SUBCAMPEÓN: ABRAHAM\n3ER PUESTO: VILCA' in traducir(plano(t578))),
        ('Red Bull Crew VENEC (#623): «LA CREW ••• 3ERO Y 4RTO ••• LA CREW» no es el podio; el 3.º es 19',
         [(r, g) for r, g in res(t623) if r == 'TERCER LUGAR'] == [('TERCER LUGAR', '19🇻🇪')]),
        ('SIX SEVEN STYLE 3 (#652): «T E R C E R   P U E S T O» en negrita, y el «3ER» del podio partido en dos renglones',
         [(r, g) for r, g in res(t652) if r == 'TERCER LUGAR'] == [('TERCER LUGAR', 'dominic')]),
        ('MASTER STYLE REMAKE (#581): el 3.º con un reemplazo (ramses) sigue siendo una semi más, como antes: si no, '
         'Vilca se quedaba sin su semifinal',
         [r for r, _b in rondas_de(traducir(plano(t581)))] == ['SEMIFINALES', 'TERCER LUGAR', 'FINAL']
         and res(t581) == [('SEMIFINALES', 'sosa'), ('SEMIFINALES', 'crizj'), ('SEMIFINALES', None), ('FINAL', 'crizj')]),
        ('… y el walkover contra walkover (#603) y la batalla sin podio con un reemplazo (#616), también',
         [r for r, _g in res(t603)].count('SEMIFINALES') == 3 and [r for r, _g in res(t616)].count('SEMIFINALES') == 3
         and not ter(t603) and not ter(t616)),
        ('GG SANGRERAP #6 (#529): con `TERCER LUGAR |` arriba de su batalla, el `🥉 [ sosa ]` del pie es el 3.º',
         [(b, g) for b, g, _z in ter(fds)] == [(['sosa 🇺🇾', 'okam🇨🇷'], 'sosa 🇺🇾')]),
        ('RAP SIN GROSERIAS #6 (#653): «4x4» no es un nombre, «MCAREPA» es el «mcarepa» de la semi y «nexux» el '
         '«nxux»: la batalla va con el nombre de las semis',
         [(b, g) for b, g, _z in ter(t653)] == [(['MCAREPA', 'nxux'], 'MCAREPA')]),
        ('Shaoling Battles #2 (#519): «3ER PUESTO | 4x4» y «No hubo»: el 3.º sale del podio, sin batalla',
         [(g, z) for _b, g, z in ter(t519)] == [('Habraham 🇭🇳', 'podio: tercer puesto sin batalla en la llave')]),
        ('RAP SIN GROSERIAS #4 (#591): las menciones de abajo de «3ER PUESTO: [ MCAREPA]» son etiquetas, no otro 3.º',
         [g for _b, g, _z in ter(t591)] == ['Mcarepa']),
        ('… pero con el 3.º escrito sólo con su mención, la de abajo sí es otro: el promedio (FFA WORLD CUP)',
         not [x for x in _tercero_del_podio('3ER PUESTO: <@1>\n<@2>', [('SEMIFINALES', ['A', 'B'], 'A', ''),
                                                                       ('SEMIFINALES', ['C', 'D'], 'C', '')],
                                             {'1': ['B'], '2': ['D']}) if x[0] == 'TERCER LUGAR']),
        ('ALL VALLEY (#650): `**__3ER PUESTO:__** Soul B` (sin borde de palabra entre el subrayado y el 3)',
         [g for _b, g, _z in ter(t650)] == ['Soul B 🇨🇱']),
        ('LLAVES PARA LA DISCORD STYLE 17 (#580): «MARTINES» en el 3.º es el «MARTINEZ» de la semi, con su nombre: si no, '
         'el 4.º lo cobraba alguien que no perdió ninguna semi',
         [(b, g) for b, g, _z in ter(t580)] == [(['CARLOS', 'MARTINEZ'], 'CARLOS')]),
        ('«3 Y 4» suelto arriba de una batalla no es el tercer puesto; «3ERO Y 4RTO: A / B» es el podio',
         not TERCER_ENC.search('GRUPO 3 Y 4') and bool(TERCER_ENC.search('••• 3ERO Y 4RTO •••'))
         and traducir('3ERO Y 4RTO: Ana / Bea\n[A] vs [B]') == '3ERO Y 4RTO: Ana / Bea\n[A] vs [B]'),
        ('«SUBCAMPEÓN 🥈: X» es una etiqueta con su medalla: no se parte',
         _podio_partido('SUBCAMPEÓN 🥈: ANA') == 'SUBCAMPEÓN 🥈: ANA'),
        ('y traducir sigue siendo idempotente', all(traducir(traducir(plano(t))) == traducir(plano(t))
                                                  for t in (t578, t604, t652, fds, t653, t591))),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    return mal


def _check_duplas_numeradas():
    """👯 «Dupla 4 (A & B)», «(A & B)» y «Dupla 4» solo: PUERTAS TORCIDAS (WOF, #841, 25/12/2026), recortada."""
    mal = 0
    print('\n  las duplas por su número y la pareja entre paréntesis (#841)')
    t = traducir(plano(
        'Dupla 1: Juancito//MCO 🇦🇷 + Drakm 🇦🇷\nDupla 2: Guanche 🇮🇨 + Sin límites 🇵🇪\n\nSemifinal 1\n'
        '(Julda 🇨🇴 & Soul B 🇮🇶)   VS Dupla 4 (marcos 🇪🇸 & hanzo 🇨🇱)\nSemifinal 2\nDupla 2 VS Dupla 3 Dupla 1 '
        '(Juancito//MCO 🇦🇷 & Drakm 🇦🇷)\nGran Final\n (Juancito//MCO 🇦🇷 & hanzo (suplente) 🇨🇱) vs (Julda 🇨🇴 & Soul B 🇮🇶)\n'
        '🏆 CAMPEONES: Dupla 1 (Juancito//MCO 🇦🇷 & hanzo (suplente) 🇨🇱)  —\n'))
    bs = [(x[0], x[1], x[2]) for x in resolver(t)]
    otra = 'SEMIFINALES\n[gekto🇦🇷(chianluka+makma)] vs [Hassan🇮🇶(tam)]\nnhp(a+b) vs Dupla 7\n'
    casos = [
        ('las tres batallas con sus parejas, y gana la del suplente', bs == [
            ('SEMIFINALES', ['Julda 🇨🇴 + Soul B 🇮🇶', 'marcos 🇪🇸 + hanzo 🇨🇱'], 'Julda 🇨🇴 + Soul B 🇮🇶'),
            ('SEMIFINALES', ['Guanche 🇮🇨 + Sin límites 🇵🇪', 'Juancito//MCO 🇦🇷 + Drakm 🇦🇷'], 'Juancito//MCO 🇦🇷 + Drakm 🇦🇷'),
            ('FINAL', ['Juancito//MCO 🇦🇷 + hanzo 🇨🇱', 'Julda 🇨🇴 + Soul B 🇮🇶'], 'Juancito//MCO 🇦🇷 + hanzo 🇨🇱')]),
        ('traducir dos veces da lo mismo', traducir(t) == t),
        ('a quién le ganó («gekto(chianluka+makma)») y el marcador que nadie explica quedan como vinieron',
         _duplas_numeradas(otra) == otra),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    return mal


def _check_dialectos():
    """Las llaves de Snake Rap y SEVEN STREET, recortadas de las de verdad.

    🔴 SON LOS TEXTOS DEL 27/09/2026, no formas inventadas: las tres de
    Snake Rap no entraban y SEVEN STREET tampoco. Los IDs de emojis y
    de menciones van cambiados; la forma no.
    """
    mal = 0
    print('\n  los dialectos de otros servidores')
    genesis = ('🗽 __**GENESIS BATTLES**__ 🗽\n'
               '╭──╯  <:EYE:1> 𝙲𝚄𝙰𝚁𝚃𝙾𝚂 <:EYE:1> ╰──╮\n'
               '**「HASSAN🇦🇷」**<:VS6:2>「RAYITO🇲🇽」<:VS6:2>**「ABYSSUS🇵🇦」**\n'
               '「BNA🇦🇷」<:VS6:2>**「DYNOCO🇦🇷」<:VS6:2>「GEOKA🇦🇷」**\n'
               '╭──╯ <:coronavacia:3> 𝙵𝙸𝙽𝙰𝙻 <:coronavacia:3> ╰──╮\n'
               '**「HASSAN🇦🇷 ABYSSUS🇵🇦」**<:VS6:2>「DYNOCO🇦🇷 **GEOKA🇦🇷」**\n'
               '◆ <:1erPuesto:4> HASSAN🇦🇷 ABYSSUS🇵🇦\n')
    g = traducir(plano(genesis))
    rs = rondas_de(g)
    fin = [x for x in resolver(g) if x[0] == 'FINAL']
    insignia = ('# <:SNKyllw:5> **SNAKE INSIGNIA** <:SNKyllw:5> 3/8\n'
                '───● **FILTROS** ●───\n'
                '●[ tkl ]<:ins:6>[ cardozo ]<:ins:6>[ deluxe ] <:ins:6> ( MCO ) \n'
                '●[ prosu ]<:ins:6>[ roda ]<:ins:6>[ dynoco ]\n'
                '───● **CUARTOS** ●───\n'
                '●[ MCO 🇦🇷 ] <:ins:6> [ PROSU 🇨🇴 ]\n')
    insignia2 = ('ㅤ\n───● **SEMIFINAL** ●───\n'
                 '●[ MCO 🇦🇷 ] <:ins:6> [ ZIGNOS 🇩🇴 ]\n'
                 '●[ JUANPA 🇨🇴 ] <:ins:6> [ JUASMIO 🇨🇴 ]\n'
                 '───● <:mp_iskull:7>🔺**3er Y 4º PUESTO**🔻<:mp_iskull:7> ●──\n\n'
                 '●[ JUASMIO 🇨🇴 ] <:ins:6> [ MCO 🇦🇷 ]\n\n'
                 '─────● **FINAL** ●────\n'
                 '●[ ZIGNOS 🇩🇴 ] <:ins:6> [ JUANPA 🇨🇴 ]\n\n'
                 '<:1erPuesto:4> ┋ <@11>\n<:3erPuesto:8> ┋ <@33>')
    msgs = [{'id': '1553600767699583098', 'author': {'id': '9'}, 'content': insignia2,
             'edited_timestamp': '2026-09-27T04:58:00+00:00'},
            {'id': '1553600655443107882', 'author': {'id': '9'}, 'content': insignia,
             'edited_timestamp': '2026-09-27T04:11:00+00:00'}]
    bl = unir_partidas(msgs)
    ins = traducir(plano(bl[0]['content'])) if len(bl) == 1 else ''
    ids = {'11': ['Zignos'], '33': ['Juasmio']}
    r_ins = resolver(ins, ids=ids)
    # 🔴 FFA WORLD CUP (27/09/2026), recortada: dos mensajes de llave con la
    # final en negrita para los dos, y el podio en un tercero
    wc_msgs = [
        {'id': '1553929267509727264', 'author': {'id': '7'},
         'content': '# FFA WORLD CUP\n# FILTROS\n[VELATZ🇨🇱] 🆚 [DREXX🇵🇪] 🆚 [EZEE🇦🇷]\n'
                    '# OCTAVOS\n[NC🇦🇫] 🆚 [**FULLY🇨🇱**]\n[**SNOW🇨🇴**] 🆚 [MAKMA🇻🇪]\n'
                    '[ABYSSUS🇵🇦] 🆚 [**MOLUSCO🇦🇷**]\n[PICHULITA🇦🇷] 🆚 [**EZEE🇦🇷**]'},
        {'id': '1553937058337398886', 'author': {'id': '7'},
         'content': '# CUARTOS\n[**FULLY🇨🇱**] 🆚 [SOL🇵🇪]\n[**SNOW🇨🇴**] 🆚 [DXG🇲🇽]\n'
                    '[YINN🇲🇦] 🆚 [**MOLUSCO🇦🇷**]\n[**EZEE🇦🇷**] 🆚 [MATI🇦🇷]\n'
                    '# SEMI FINAL\n[**FULLY🇨🇱**] 🆚 [MOLUSCO🇦🇷]\n[**SNOW🇨🇴**] 🆚 [EZEE🇦🇷]\n'
                    '# FINAL\n[**FULLY🇨🇱**] 🆚 [**SNOW🇨🇴**]'},
        {'id': '1553966185043853344', 'author': {'id': '7'},
         'content': '╭──────╮\n│ CAMPEÓN: **FULLY🇨🇱** <@1>\n│ SUBCAMPEÓN: SNOW🇨🇴 <@2>\n'
                    '│ TERCER LUGAR: 🇦🇷EZEE <@3>🇦🇷\n    🇦🇷MOLUSCO <@4> 🇦🇷\n'
                    '│ MVP: MATI CERNA🇦🇷 <@5>\n╰──────╯'}]
    wc = unir_partidas(wc_msgs)
    r_wc = resolver(traducir(plano(wc[0]['content']))) if len(wc) == 1 else []
    exhib = ('🎙️ __**RAP EXHIBITION 1/8**__ 🎙️\n'
             '➠ 『SEMIFINAL』\n'
             '➢ 〈ANTORCHA OLÍMPICA〉<:VS1:12>〈POLLO SPORT〉\n'
             '➢ 〈LZZ〉<:VS1:12>〈ZETA〉\n'
             '➠ 『3er Y 4º PUESTO』\n\n'
             '➢ 〈POLLO SPORT〉<:VS1:12>〈LZZ〉\n'
             '➠ 『FINAL』\n'
             '➢ 〈ANTORCHA OLÍMPICA〉<:VS1:12>〈ZETA〉\n'
             '• 『 <:1erPuesto:4> 』 <@11>\n')
    x = traducir(plano(exhib))
    seven = ('<:flechaROJA:13> 「Number <a:Uruguay:14>」<:1E_Bandido_UL:15>'
             '「Guess <a:ARG:16>」')
    ffa = ('# DESGRACIAS EN TOKYO VOL.13\n`[ SEMIFINALES ]`\n'
           '⌞MAKMA 🇻🇪 + SNOW 🇨🇴⌝ 🆚 ⌞NEO 🇦🇷 + ENEK 🇪🇸⌝\n'
           '[PRR 🇦🇴] [SIX 🇦🇷] 🆚 [SNOW 🇨🇴] [VELATZ 🇨🇱]\n'
           '⌞fokox⌝ <:VSF:17> ⌞Sin limites⌝ <:VSF:17> nhp\n'
           '`[ FINAL ]`\n⌞Garxziiscity 🇦🇿🇲🇽 🇻🇪🇦🇷⌝ 🆚 ⌞dxg🇲🇽🇨🇴⌝\n'
           '**CAMPEON:**Hassan🇪🇬 +\n(BLOODY) [Cj] [Zignos]')
    # 🔢 BACKTIME (FFA, 25/11/2026), recortada: un mensaje por ronda, los cuartos SIN título y con «🏆 8 PARTICIPANTES»
    # al pie, y entre octavos y cuartos un «SUPLENTE» del organizador y un «@everyone» de otro del staff
    bt_msgs = [
        {'id': '1575333861020405784', 'author': {'id': '5'},
         'content': '🏆 OCTAVOS DE FINAL\n\n⚔️ BATALLA 1\n🇨🇳 Monet 🆚 🇵🇪 geremy\n\n⚔️ BATALLA 2\n🇹🇭 LALOX 🆚 🇺🇾 gus\n\n'
                    '⚔️ BATALLA 3\n🇱🇷 Sebita 🆚 🇺🇾 HJT\n\n⚔️ BATALLA 4\n🇲🇦 Drexx 🆚 🇨🇱 kochi\n\n'
                    '⚔️ BATALLA 5\n🇵🇪 AbrahamSRRL 🆚 🇪🇨 Black D-mon\n\n⚔️ BATALLA 6\n🇲🇽 Dios 🆚 🇲🇽 Leonar-T'},
        {'id': '1575334031594225827', 'author': {'id': '5'}, 'content': 'SUPLENTE: 🇻🇪 onzas.s\nAriaxer 🇦🇷'},
        {'id': '1575334477369049281', 'author': {'id': '6'}, 'content': '@everyone'},
        {'id': '1575349813971517681', 'author': {'id': '5'},
         'content': '⚔️ BATALLA 1\n🇨🇳 Monet 🆚 🇪🇨 Black D-mon\n\n⚔️ BATALLA 2\n🇺🇾 Gus 🆚 🇲🇽 Dios\n\n'
                    '⚔️ BATALLA 3\n🇱🇷 Sebita 🆚 Drex\n\n🏆 8 PARTICIPANTES\n🔥 4 CLASIFICADOS A SEMIFINALES'},
        {'id': '1575355385399873650', 'author': {'id': '5'},
         'content': '⚔️ SEMIFINAL 1\n🔥 Raxo 🆚 Dios\n\n⚔️ SEMIFINAL 2\n🔥 Drex 🆚 Monet'},
        {'id': '1575358392514642024', 'author': {'id': '5'},
         'content': '👑 GRAN FINAL\n\n🔥 🇲🇽 DIOS\n        🆚\n🔥 🇨🇳 MONET'}]
    bt = [b for b in unir_partidas(bt_msgs) if b.get('_partes', 1) > 1]
    bt_rs = [r for r, _b in bt[0]['_rondas']] if len(bt) == 1 else []
    casos = [
        ('Snake Rap: 「」, `<:VS6:…>` y el equipo sin `+`',
         [r for r, _b in rs] == ['CUARTOS', 'FINAL']
         and rs[0][1][0] == ['HASSAN🇦🇷', 'RAYITO🇲🇽', 'ABYSSUS🇵🇦']
         and rs[1][1] == [['HASSAN🇦🇷 + ABYSSUS🇵🇦', 'DYNOCO🇦🇷 + GEOKA🇦🇷']]),
        ('el podio con emoji dice el campeón',
         bool(fin) and fin[0][2] == 'HASSAN🇦🇷 + ABYSSUS🇵🇦'),
        ('`( MCO )` después de un separador es el cuarto',
         nombres_de_linea(traducir(
             '●[ tkl ]<:ins:6>[ cardozo ]<:ins:6>[ deluxe ] <:ins:6> ( MCO ) '))
         == ['tkl', 'cardozo', 'deluxe', 'MCO']),
        ('pero `(BLOODY) [Cj] [Zignos]` sigue siendo el refuerzo',
         traducir('(BLOODY) [Cj] [Zignos]') == '(BLOODY) [Cj] [Zignos]'),
        ('la llave partida en dos mensajes es UNA',
         len(bl) == 1 and bl[0]['id'] == '1553600655443107882'
         and bl[0].get('_partes') == 2
         and [r for r, _b in rondas_de(ins)] == ['FILTROS', 'CUARTOS', 'SEMIFINALES',
                                                'TERCER LUGAR', 'FINAL']),
        ('… y la edición que vale es la más nueva',
         len(bl) == 1 and bl[0]['edited_timestamp'] == '2026-09-27T04:58:00+00:00'),
        ('el campeón y el tercero, por mención',
         [(r, g) for r, _b, g, _z in r_ins if r in ('TERCER LUGAR', 'FINAL')]
         == [('TERCER LUGAR', 'JUASMIO 🇨🇴'), ('FINAL', 'ZIGNOS 🇩🇴')]),
        ('otro autor no se pega',
         len(unir_partidas([dict(msgs[0], author={'id': '8'}), msgs[1]])) == 2),
        ('el podio en su propio mensaje se pega a su llave (FFA WORLD CUP)',
         len(wc) == 1 and wc[0].get('_partes') == 3
         and [g for r, _b, g, _z in r_wc if r == 'FINAL'] == ['FULLY🇨🇱']),
        ('… y el tercero compartido va al promedio: sin batalla por el 3.º (§10.7)',
         not [r for r, _b, _g, _z in r_wc if r == 'TERCER LUGAR']),
        ('un podio que no nombra a un finalista no se pega',
         len(unir_partidas(wc_msgs[:2] + [dict(wc_msgs[2], content=wc_msgs[2]['content']
                                                  .replace('FULLY', 'OTRO'))])) == 2),
        ('ni a una llave que no llegó a la final',
         len(unir_partidas([wc_msgs[0], wc_msgs[2]])) == 2),
        ('la ronda en su propio mensaje y SIN título se pega con el suyo, salteando lo que no es llave, y «SEMIFINAL 1» y «2» son una ronda (Backtime)',
         len(bt) == 1 and bt[0]['_partes'] == 4
         and bt_rs == ['OCTAVOS', 'CUARTOS', 'SEMIFINALES', 'FINAL']
         and len(bt[0]['_rondas'][1][1]) == 3),
        ('… «🏆 8 PARTICIPANTES» no es el campeón',
         len(bt) == 1 and not CAMPEON.search(traducir(plano(bt[0]['content'])))),
        ('… y el evento ya cargado desde semis sigue con el id de semis; uno nuevo, con el de octavos',
         len(bt) == 1 and id_de_llave(bt[0], {'1575355385399873650'}) == '1575355385399873650'
         and id_de_llave(bt[0], set()) == '1575333861020405784'),
        ('la ronda sin título de OTRO autor no se pega',
         len([b for b in unir_partidas(bt_msgs[:3] + [dict(bt_msgs[3], author={'id': '7'})])
              if b.get('_partes', 1) > 1]) == 0),
        ('ni la que no comparte gente con la ronda de arriba',
         len([b for b in unir_partidas(bt_msgs[:1] + [dict(bt_msgs[3], content='⚔️ BATALLA 1\nANA 🆚 BEA\n\n'
                                                                             '⚔️ BATALLA 2\nCAMI 🆚 DORA')])
              if b.get('_partes', 1) > 1]) == 0),
        ('un solo nombre en el 3.º sigue siendo tercero y cuarto',
         [(r, g) for r, _b, g, _z in _tercero_del_podio(
             'TERCER LUGAR: EZEE\nMVP: SOL', [('SEMIFINALES', ['FULLY', 'MOLUSCO'], 'FULLY', ''),
                                              ('SEMIFINALES', ['SNOW', 'EZEE'], 'SNOW', '')])
          if r == 'TERCER LUGAR'] == [('TERCER LUGAR', 'EZEE')]),
        ('una llave repostada entera tampoco',
         len(unir_partidas([dict(msgs[1], id='1553600767699583098'),
                            msgs[1]])) == 2),
        ('`『3er Y 4º PUESTO』` es el encabezado del tercero',
         [r for r, _b in rondas_de(x)] == ['SEMIFINALES', 'TERCER LUGAR', 'FINAL']),
        ('`『 <:1erPuesto:…> 』 <@…>` es la línea del campeón',
         '1ER PUESTO: <@11>' in x),
        ('`<a:Uruguay:…>` es una bandera',
         nombres_de_linea(traducir(seven)) == ['Number 🇺🇾', 'Guess 🇦🇷']),
        ('`<a:PAN:…>` es Panamá, pero `<:pan:…>` es pan',
         traducir('<a:PAN:1>') == '🇵🇦' and traducir('<:pan:2>') == '<:pan:2>'),
        ('`3ER PUESTO: X` sigue siendo el podio',
         traducir('3ER PUESTO: Ana\n⌞A⌝ 🆚 ⌞B⌝') == '3ER PUESTO: Ana\n⌞A⌝ 🆚 ⌞B⌝'),
        ('`&` entre banderas es un equipo; «Snow & Velatz» no se toca',
         nombres_de_linea(traducir('[**MAKMA🇻🇪&PRRR🇦🇴**] 🆚 [LIZENINN🇦🇷&CARLOS🇪🇨]'))
         == ['MAKMA🇻🇪 + PRRR🇦🇴', 'LIZENINN🇦🇷 + CARLOS🇪🇨']
         and traducir('[Snow & Velatz] 🆚 [A]') == '[Snow & Velatz] 🆚 [A]'),
        ('`**PARK JI-SUNG🇯🇵**` sale sin el negrito',
         nombres_de_linea('[**PARK JI-SUNG🇯🇵**] 🆚 [OKAM🇨🇷]')
         == ['PARK JI-SUNG🇯🇵', 'OKAM🇨🇷']),
        ('una llave de FFA no cambia ni un carácter', traducir(ffa) == ffa),
        ('traducir dos veces es traducir una',
         all(traducir(traducir(plano(t))) == traducir(plano(t))
             for t in (genesis, insignia + insignia2, exhib, seven))),
    ]
    urbf = ('# CUARTOS\nHASSAN 🆚 GUTY\nSEBITAS 🆚 AGUSTIN\nPOLLO SPORT 🆚 NC\nPOLLO 🆚 MIA\n'
            '# FINAL\nHASSAN SEBITAS 🆚 POLLO SPORT\n')
    ru = rondas_de(urbf)
    casos += [
        ('Urban Freestyle: «HASSAN SEBITAS» es un equipo si pelearon solos',
         ru[-1] == ('FINAL', [['HASSAN + SEBITAS', 'POLLO SPORT']])),
        ('… y la primera ronda no se parte',
         ru[0][1][2] == ['POLLO SPORT', 'NC']),
        # 🐍 SNAKE NAVIRAP (SR, 25/12/2026, #842): la pareja de la semi no es alguien nuevo para la final
        ('… y la pareja de la semi se parte también en la final, con el refuerzo',
         rondas_de('# CUARTOS\nTAMIN 🆚 JUANPA 🆚 MCO\nMASINO 🆚 PROSU 🆚 TUNTUN\n# SEMIFINALES\nJUANPA MCO 🆚 MASINO PROSU\n'
                   '# FINAL\nTAMIN 🆚 MASINO PROSU JUANPA\n')[-1] == ('FINAL', [['TAMIN', 'MASINO + PROSU + JUANPA']])),
        # 👥 el guion de las pandillas (#724 WOF, #731 CH; Trelok: «PANCHOK-DLX-MAURO significa que es un team»)
        ('👥 `[Panchok-bloody-Lisenin]` y `[TONY - DARNBLESS - THO]`: la ronda es de equipos, se parten por el guion',
         rondas_de('# CUARTOS\n[A] vs [B] vs [C]\n# SEMIFINALES\n[last-lizenin] vs [Panchok-Bloddy]\n'
                   '[fabris-Rflow] vs [Vice - Marcos]\n# FINAL\n[Panchok-bloody-Lisenin] vs [Colesito-Fabris-marcos]\n'
                   'CAMPEÓN: Panchok-bloody-lisenin')[-1]
         == ('FINAL', [['Panchok + bloody + Lisenin', 'Colesito + Fabris + marcos']])),
        ('👥 … `PANCHOK-DLX-MAURO` también suelto, si los tres pelearon solos antes; `YIN-SON`, `Park-Ji Sung`, '
         '`R-Flow`, `Agustín-51` y la viñeta no',
         rondas_de('# CUARTOS\n[YIN-SON] vs [Park-Ji Sung]\n[PANCHOK] vs [DLX]\n[MAURO] vs [R-Flow]\n'
                   '[Agustín-51] vs [1 - ANA]\n# FINAL\n[YIN-SON] vs [PANCHOK-DLX-MAURO]\n')
         == [('CUARTOS', [['YIN-SON', 'Park-Ji Sung'], ['PANCHOK', 'DLX'], ['MAURO', 'R-Flow'], ['Agustín-51', '1 - ANA']]),
             ('FINAL', [['YIN-SON', 'PANCHOK + DLX + MAURO']])]
         and _piezas_guion('- L') == [] and _piezas_guion('Millonari-O') == []
         and _piezas_guion('A-B + C') == [] and _piezas_guion('Park-Ji Sung🇰🇷(Fokox🇲🇽)') == []),
        # 👥 la « x » sin banderas (#468, DEM UZBEKISTAN FECHA 2) y el número con su bandera (#492, OKINAWA V.2)
        ('👥 `ERIK X NEMI X DELUX` es el equipo de cuartos (#468); `ED X EDD`, que nadie vio antes, sigue siendo uno',
         rondas_de('# CUARTOS\n⌞SEBITA⌝ vs ⌞NEMI + DELUX + ERIK⌝\n⌞NEMI⌝ vs ⌞ED X EDD⌝\n# SEMIFINALES\n'
                   '⌞SEBITA⌝ vs ⌞ERIK X NEMI X DELUX⌝\n# FINAL\n⌞PARK⌝ vs ⌞NEMI X DELUX⌝\n')
         == [('CUARTOS', [['SEBITA', 'NEMI + DELUX + ERIK'], ['NEMI', 'ED X EDD']]),
             ('SEMIFINALES', [['SEBITA', 'ERIK + NEMI + DELUX']]), ('FINAL', [['PARK', 'NEMI + DELUX']])]),
        ('👥 `223🇦🇹-LIBERIA🇦🇪` en una ronda de equipos son dos (#492): el número con su bandera es alguien, sin ella no',
         rondas_de('# CUARTOS\n⌞NC🇮🇶+SNAKE🇦🇷⌝ 🆚 ⌞TEO🇨🇴+DO-C🇵🇾⌝\n⌞223🇦🇹-LIBERIA🇦🇪⌝ 🆚 ⌞DREXX🇵🇪+ADRIAGNER🇳🇮⌝\n'
                   '# FINAL\n⌞NC🇮🇶+SNAKE🇦🇷⌝ 🆚 ⌞223🇦🇹-LIBERIA🇦🇪⌝\n')[-1]
         == ('FINAL', [['NC🇮🇶+SNAKE🇦🇷', '223🇦🇹 + LIBERIA🇦🇪']]) and _piezas_guion('1 - Panchok') == []),
        ('el campeón escrito con espacios engancha con su equipo',
         [x[2] for x in resolver(urbf.replace('POLLO SPORT 🆚 NC\nPOLLO 🆚 MIA\n', 'POLLO 🆚 MIA\n')
                                 + 'CAMPEÓN 🏆 : SEBITAS HASSAN\n') if x[0] == 'FINAL']
         == ['HASSAN + SEBITAS']),
        ('y el renglón del SEGUNDO nunca es el campeón',
         [x[2] for x in resolver('# SEMIFINALES\nHassan + Sebitas 🆚 Yinn + Franky\n'
                                 'Pollo + Martynez 🆚 Makma + Nc\n# FINAL\n'
                                 'Hassan + Sebitas 🆚 Pollo + Martynez\n'
                                 'CAMPEÓN 🏆 : Nadie\nSEGUNDO 🥈 : Pollo Martynez\n')
          if x[0] == 'FINAL'] == [None]),
    ]
    filtro = ('`[ FILTROS ]`\n⌞A⌝ 🆚 ⌞B⌝ 🆚 ⌞C⌝\n⌞D⌝ 🆚 ⌞E⌝ 🆚 ⌞F⌝\n'
              '`[ FINAL ]`\n⌞A⌝ 🆚 ⌞B⌝\nCAMPEON: A')
    rf = [x for x in resolver(filtro) if x[0] == 'FILTROS']
    nadie = '`[ FILTROS ]`\n⌞A⌝ 🆚 ⌞B⌝\n⌞C⌝ 🆚 ⌞D⌝\n`[ FINAL ]`\n⌞X⌝ 🆚 ⌞Y⌝'
    rn = [x for x in resolver(nadie) if x[0] == 'FILTROS']
    casos += [
        ('un grupo del filtro del que no pasa nadie cae entero',
         len(rf) == 2 and rf[0][3].startswith('pasan 2')
         and rf[1][3].startswith('pasan 0') and rf[1][1] == ['D', 'E', 'F']),
        ('pero si no engancha nadie de ningún grupo sigue siendo duda',
         len(rn) == 2 and all(x[3] == 'no aparece nadie después' for x in rn)),
    ]
    # AGREEMENT: DOOMSDAY V.1 (FFA, 26/09/2026), recortada: pasa uno de cada
    # equipo y juntos arman el de la final; el campeón, una mención por cabeza
    doom = ('▪️ **⚖️[•CUARTOS DE FINAL•]📰**\n'
            '▪️   [**FULLY🇨🇱&DXG🇲🇽**] 📰 [SCOT🇦🇷&TRRRR🇯🇲]\n'
            '▪️   [**SNOW🇨🇴&VELATZ🇨🇱**] ⚖️ [CRONOX🇨🇱&KUNI🇦🇷]\n'
            '▪️**📰[•SEMI - FINAL•]⚖️**\n'
            '▪️   [**FULLY🇨🇱**&DXG🇲🇽] ⚖️ [**SNOW🇨🇴**&VELATZ🇨🇱]\n'
            '▪️**👨🏻‍⚖️[•GRAN - FINAL•]🔚**\n'
            '▪️   [FULLY🇨🇱&SNOW🇨🇴] 📰 [MAKMA🇻🇪&PRRR🇦🇴]\n'
            '👨🏻‍⚖️ 𝄆 **__CAMPEÓN:__** <@21>🇨🇱&<@22>🇨🇴\n')
    rd = resolver(traducir(plano(doom)), ids={'21': ['Oasis', 'fullylo4ded'], '22': ['Snow']})
    rd = {r: (b, g) for r, b, g, _z in rd}
    casos += [
        ('`**FULLY🇨🇱**&DXG🇲🇽`, con el negrito en el medio, es un equipo',
         nombres_de_linea(traducir('[**FULLY🇨🇱**&DXG🇲🇽] ⚖️ [**SNOW🇨🇴**&VELATZ🇨🇱]'))
         == ['FULLY🇨🇱 + DXG🇲🇽', 'SNOW🇨🇴 + VELATZ🇨🇱']),
        ('pasan uno de cada equipo y se juntan: los que pasan contra los que no',
         rd.get('SEMIFINALES') == (['FULLY🇨🇱 + SNOW🇨🇴', 'DXG🇲🇽 + VELATZ🇨🇱'],
                                   'FULLY🇨🇱 + SNOW🇨🇴')),
        ('el equipo campeón escrito con una mención por integrante',
         (rd.get('FINAL') or (0, 0))[1] == 'FULLY🇨🇱 + SNOW🇨🇴'),
        ('… pero si cada mención cae en un lado distinto, no se elige',
         [g for r, _b, g, _z in resolver(traducir(plano(doom.replace('<@22>🇨🇴', '<@23>🇻🇪'))),
                                         ids={'21': ['Fully'], '23': ['Makma']})
          if r == 'FINAL'] == [None]),
        ('las menciones del mensaje traen los nombres de Discord',
         menciones_de({'mentions': [{'id': '22', 'username': 'snowzzz', 'global_name': 'Snow',
                                     'member': {'nick': None}}]}) == {'22': ['Snow', 'snowzzz']}),
    ]
    # DESGRACIAS EN TOKYO VOL 15 MULTIVERSE (FFA, 28/09/2026): el trío
    # inscripto no puede comerse al cuarto que peleó con ellos
    multi = ('# ▪️ [•OCTAVOS DE FINAL•]\n'
             '▪️   [PRAISERIZA 🇻🇪] 🆚 [BOOTRAX HUMILDE 🇵🇪 + TROT 🇪🇸 + TOKIO 🇺🇸 + TUCA 🇦🇷]\n'
             '▪️   [SNOW 🇨🇴] 🆚 [ABYSSUS 🇨🇦]\n'
             '# ▪️ [•CUARTOS DE FINAL•]\n'
             '▪️   [SNOW 🇨🇴] 🆚 [BOOTRAX HUMILDE 🇵🇪 + TROT 🇪🇸 + TOKIO 🇺🇸 + TUCA 🇦🇷]\n')
    trio = ['Bootrax Humilde🇵🇪 + Trot🇪🇸 +  Tokio🇺🇸', 'PRAISERIZA 🇻🇪', 'snow']
    rm = resolver(multi, conocidos=trio)
    casos2 = [
        ('un equipo de 4 no se «corrige» al trío inscripto: Tuca cobra',
         any('TUCA' in l for _r, b, _g, _z in rm[:1] for l in b)),
        ('pero un typo dentro del mismo equipo sí se corrige',
         _mismos_integrantes('Botrax Humilde + Trot + Tokio', trio[0])),
        ('y uno que cambia de integrante, no',
         not _mismos_integrantes('Bootrax Humilde + Trot + Tuca', trio[0])),
    ]
    # MARRUECOS EN VENTA V.1 (FFA, 26/09/2026), recortada: octavos SÓLO con
    # menciones, cuartos con nombres. IDs cambiados; la forma no.
    marr = ('▪️ **🈯[•OCTAVOS DE FINAL•]🈯**\n'
            '▪️   [<@31>🇳🇮] 🈯 [<@32>🇦🇷]\n'
            '▪️   [<@33>🇦🇷] 🈯 [<@34>🇧🇷] (×2)\n'
            '▪️   [<@35>🇪🇨] 🈯 **[<@36>🇺🇾]**\n'
            '▪️ **🈚[•CUARTOS DE FINAL•]🈚**\n'
            '▪️   [**OKAM🇨🇷**] 🈚 [MCO 🇦🇷] (df)\n'
            '▪️   [SHULIOT🇦🇷] 🈚 [**PARK JI-SUNG🇯🇵**]\n')
    ids_m = {'31': ['tormen 🇳🇮'], '32': ['MCO', 'Juancito//MCO'],
             '33': ['$$hulio↑ ElDojo', 'shuliott'], '34': ['Partim'],
             '35': ['Richard'], '36': ['Number']}
    oct_ = [x for x in resolver(traducir(plano(marr)), ids=ids_m) if x[0] == 'OCTAVOS']
    casos2 += [
        ('octavos con menciones y cuartos con nombres: la mención pasa por sus nombres',
         [x[2] for x in oct_] == ['MCO 🇦🇷', 'SHULIOT🇦🇷', None]),
        ('y el que pasó se llama como en cuartos; el que cayó sigue siendo mención',
         oct_[1][1] == ['SHULIOT🇦🇷', '<@34>🇧🇷']),
        ('si ninguno de los dos aparece después, sigue siendo duda',
         oct_[2][3] == 'no aparece nadie después'),
    ]
    # COMPE DEL VACILE #1 (URBF, 28/09/2026), recortada: MAJI pierde con MOTE,
    # revive más abajo en los mismos octavos y gana; los dos llegan a cuartos
    rev = [x for x in resolver('# OCTAVOS\n⌞MAJI⌝ 🆚 ⌞MOTE⌝\n⌞TG⌝ 🆚 ⌞MAJI⌝\n'
                               '# CUARTOS\n⌞MOTE⌝ 🆚 ⌞MAJI⌝\n') if x[0] == 'OCTAVOS']
    casos2 += [
        ('el que revive más abajo en la misma ronda perdió la de arriba',
         [x[2] for x in rev] == ['MOTE', 'MAJI']),
    ]
    casos += casos2
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    return mal


class _Resp(object):
    def __init__(self, d):
        self.status_code, self._d, self.text = 200, d, ''

    def json(self):
        return self._d


class _Discord(object):
    """Un Discord de mentira, para contar A QUIEN se le pregunta.

    🔴 LA CADENCIA NO SE PUEDE PROBAR CONTRA DISCORD DE VERDAD. La
    diferencia entre dirigido y completo es **cuantos requests salen**, y
    medirlo contra la red da segundos que dependen del dia y de la cuota.
    Aca se cuentan las URLs, que es el numero que de verdad decide si el
    ciclo por hora entra en los 2.000 minutos de Actions.
    """
    LLAVE = ('`[ OCTAVOS ]`\n⌞A⌝ 🆚 ⌞B⌝\n⌞C⌝ 🆚 ⌞D⌝\n'
             '`[ FINAL ]`\n⌞A⌝ 🆚 ⌞C⌝')

    def __init__(self, guilds=None, ver=None):
        self.urls = []
        self.guilds = guilds or [{'id': 'g1', 'name': 'FFA'}]
        # los mensajes de un #veredictos, si la prueba los necesita
        self.ver = ver

    def get(self, url, params=None, timeout=None):
        self.urls.append(url)
        if url.endswith('/users/@me/guilds'):
            return _Resp(self.guilds)
        if url.endswith('/channels'):
            # el de voz (type 2) esta a proposito: tiene que quedar fuera
            return _Resp([{'id': 'c1', 'name': 'llaves', 'type': 0},
                          {'id': 'c2', 'name': 'charla', 'type': 0},
                          {'id': 'c3', 'name': 'voz', 'type': 2}]
                         + ([{'id': 'v1', 'name': '⚖️veredictos', 'type': 0}]
                            if self.ver is not None else []))
        if '/channels/v1/' in url:
            return _Resp(self.ver or [])
        txt = self.LLAVE if '/channels/c1/' in url else 'hola que tal'
        return _Resp([{'id': 'm1', 'content': txt,
                       'timestamp': '2026-09-21T10:00:00+00:00',
                       'author': {'username': 'org'}}])


def _check_llave_veredictos():
    """Que #votaciones dé la llave como se jugó (DOS GENERACIONES VOL 2, FFA, 01/10/2026), recortada."""
    print('\n  la llave como se jugó, de #veredictos / #votaciones')
    t0 = 1790902998000                     # 02/10/2026 01:03 UTC

    def fila(seg, texto, g='77'):
        ms = t0 + seg * 1000
        return {'id': str((ms - _EPOCA_DISCORD) << 22), 'canal': 'v', 'sv': 'FFA', 'g': g, 'autor': 'org',
                'pub': ms, 'ed': ms, 'texto': texto}
    vs = ' <:VSF:1514914403101708288> '
    rows = [fila(0, '# [ OCTAVOS ]'),
            fila(30, '⌞Yor 🇪🇸⌝' + vs + '⌞Soneto 🇪🇨⌝'), fila(40, 'X'), fila(50, 'Soneto 🇪🇨 x la minima'),
            fila(60, '⌞Kurlw🇦🇷⌝' + vs + '⌞Abyssus 🇨🇦⌝' + vs + '⌞Six🇦🇷⌝'), fila(70, 'Six 🇦🇷'),
            fila(80, '⌞Arez 🇪🇨⌝' + vs + '⌞Geoka 🇦🇷⌝' + vs + '⌞Richard🇪🇨⌝'), fila(90, 'Geoka 🇦🇷 X Richard 🇪🇨'),
            fila(100, 'Geoka 🇦🇷 x la minima'),
            fila(110, '⌞Bsk 🇦🇷⌝ ⌞Cinexfilo 🇻🇪⌝ POR DF'),
            fila(120, '⌞Zignos⌝' + vs + '⌞Abyssus ⌝' + vs + '⌞Korey🇨🇱⌝' + vs + '⌞Eyou🇲🇽⌝'), fila(130, 'Abyssus 🇨🇦'),
            fila(140, '# [ CUARTOS ]'), fila(150, '⌞Soneto 🇪🇨⌝' + vs + '⌞Six🇦🇷⌝'), fila(160, 'Six 🇦🇷'),
            fila(170, '⌞Geoka 🇦🇷⌝' + vs + '⌞Abyssus 🇨🇦⌝'),
            fila(200, '# [ FINAL ]'), fila(210, '⌞Six🇦🇷⌝' + vs + '⌞Abyssus 🇨🇦⌝'),
            fila(220, 'Abyssus 🇨🇦 dejen de repetir rimas'),
            # otro evento, en el mismo canal y sin pausa: vuelve a OCTAVOS
            fila(300, '# [ OCTAVOS ]'), fila(310, '⌞Ana⌝' + vs + '⌞Beto⌝'), fila(320, 'Ana')]
    ls = llaves_de_veredictos(rows)
    L = ls[0] if ls else {'batallas': []}
    B = {' · '.join(b[1]): b for b in L['batallas']}

    def gana(lado):
        b = next((v for k, v in B.items() if k.startswith(lado)), None)
        return b[2] if b else '—'
    mal = 0
    for que, ok in [
        ('dos eventos: el segundo vuelve a OCTAVOS', len(ls) == 2),
        ('el ganador es el renglón que nombra a UNO: «Soneto x la mínima»; el «X» solo no vota',
         gana('Yor') == 'Soneto 🇪🇨'),
        ('en una de tres manda el veredicto: pasa Six, no «pasan 2»', gana('Kurlw') == 'Six🇦🇷'),
        ('«Geoka X Richard» es la réplica, no un voto: gana el renglón de después', gana('Arez') == 'Geoka 🇦🇷'),
        ('dos nombres sin «vs» («… POR DF») no son una batalla', not any('Bsk' in k for k in B)),
        ('una de cuatro, con el que vuelve: gana Abyssus', gana('Zignos') == 'Abyssus'),
        ('sin veredicto, pasa el que aparece después', gana('Geoka 🇦🇷 · Abyssus') == 'Abyssus 🇨🇦'),
        ('la final con un comentario pegado', gana('Six🇦🇷 · Abyssus') == 'Abyssus 🇨🇦'),
        ('completa: la final tiene ganador', completa(L) and not completa({'batallas': [b for b in L['batallas']
                                                                                         if b[0] != 'FINAL']})),
        ('es el mismo evento que la llave del organizador: mismo servidor, a horario, la gente en común',
         veredicto_de(L, ['Yor', 'Soneto', 'Kurlw', 'Abyssus', 'Six', 'Arez', 'Geoka', 'Richard', 'Zignos', 'Korey',
                          'Eyou', 'ACH'], '77', t0 - 3600000, t0 + 3600000)),
        ('… pero no de otro servidor, ni a otra hora, ni con otra gente',
         not veredicto_de(L, ['Yor', 'Soneto', 'Six'], '78', t0 - 3600000, t0 + 3600000)
         and not veredicto_de(L, ['Yor', 'Soneto', 'Six'], '77', t0 + 7200000, t0 + 9000000)
         and not veredicto_de(L, ['Ana', 'Beto', 'Caro', 'Dani'], '77', t0 - 3600000, t0 + 3600000)),
        ('sin encabezado de ronda no es una llave: un 5 vidas sigue por `veredictos()`',
         not llaves_de_veredictos([fila(0, '# 🇦🇷 DELUXE 🆚 FAZER 🇦🇷'), fila(10, 'FAZER')])),
        # 🥉 el tercer puesto votado debajo de SEMIFINALES (FF FREESTYLE CLÁSICO, URBF, 14/10/2026)
        ('la batalla de las semis entre los dos que perdieron su semi es la del TERCERO, no una tercera semi',
         [(b[0], b[2]) for b in (llaves_de_veredictos([
             fila(0, '# [ SEMIFINAL ]'), fila(10, '⌞Vacile🇪🇸⌝' + vs + '⌞Ortiz🇪🇸⌝'), fila(20, 'Vacile🇪🇸'),
             fila(30, '⌞TROT🇪🇸⌝' + vs + '⌞Motera🇪🇸⌝'), fila(40, 'Motera🇪🇸'),
             fila(50, '⌞Ortiz🇪🇸⌝' + vs + '⌞TROT🇪🇸⌝'), fila(60, 'Ortiz🇪🇸'),
             fila(70, '# [ FINAL ]'), fila(80, '⌞Vacile🇪🇸⌝' + vs + '⌞Motera🇪🇸⌝'), fila(90, 'Motera🇪🇸')]) or [{}])[0]
          .get('batallas') or []] == [('SEMIFINALES', 'Vacile🇪🇸'), ('SEMIFINALES', 'Motera🇪🇸'),
                                       ('TERCER LUGAR', 'Ortiz🇪🇸'), ('FINAL', 'Motera🇪🇸')]),
        # 🏁 RANKED 2 y RAP SIN GROSERIAS #6 (FDS, 13/11/2026): el que arranca sin encabezado después de la final
        ('después de una FINAL con campeón, alguien nuevo es otro evento; la réplica y el tercero sin encabezado no',
         [[' vs '.join(b[1]) for b in L['batallas']] for L in llaves_de_veredictos([
             fila(0, '# [ SEMIFINAL ]'), fila(10, '⌞Ana⌝' + vs + '⌞Beto⌝'), fila(20, 'Ana'),
             fila(30, '⌞Caro⌝' + vs + '⌞Dani⌝'), fila(40, 'Caro'),
             fila(50, '# [ FINAL ]'), fila(60, '⌞Ana⌝' + vs + '⌞Caro⌝'), fila(70, 'Ana'),
             fila(80, '⌞Caro⌝' + vs + '⌞Ana⌝'), fila(90, 'Ana'), fila(100, '⌞Beto⌝' + vs + '⌞Dani⌝'), fila(110, 'Dani'),
             fila(400, '⌞Dani⌝' + vs + '⌞Eze⌝'), fila(410, 'Eze'), fila(500, '# [ FINAL ]'),
             fila(510, '⌞Eze⌝' + vs + '⌞Fer⌝'), fila(520, 'Fer')])]
         == [['Ana vs Beto', 'Caro vs Dani', 'Ana vs Caro', 'Caro vs Ana', 'Beto vs Dani'], ['Eze vs Fer']]),
        ('… y a la guardada antes de la regla se le saca lo de después (`hasta_la_final()`)',
         [b[1][1] for b in hasta_la_final([['SEMIFINALES', ['A', 'B'], 'A'], ['FINAL', ['A', 'C'], 'A'],
                                            ['FINAL', ['C', 'A'], 'A'], ['FINAL', ['B', 'D'], None],
                                            ['FINAL', ['A', 'E'], 'A']])] == ['B', 'C', 'A']
         and len(hasta_la_final([['FINAL', ['A', 'B'], None], ['FINAL', ['C', 'D'], 'C']])) == 2),
        # 🔑 RANKED 2 (FDS, 13/11/2026): «# PLAY - OFF» y abajo la batalla de tres, que se tiraba por no tener título
        ('«# PLAY - OFF» abriendo la llave es la previa: «NXUZ VS DIOS VS SOSATR» entra como FILTROS (RANKED 2, #632)',
         [(b[0], b[1], b[2]) for b in (llaves_de_veredictos([
             fila(0, '# <:FDSARGENTINA:1543046627089059900> RANKED #2'), fila(6, '# PLAY - OFF'),
             fila(26, '## NXUZ VS DIOS VS SOSATR'), fila(29, '### DIOS'), fila(395, '#  CUARTOS'),
             fila(427, '## RAIZER VS DIOS VS 4´C'), fila(610, '### DIOS'), fila(938, '## CRAKERO VS CRISZJ'),
             fila(1033, '### crakero'), fila(1397, '## SORAYA VS ARTEZZY'), fila(1409, 'Ganador:  ARTEZZY'),
             fila(1453, '# SEMIFINALES'), fila(1459, '## MC AREPA VS CRAKERO'), fila(1971, '### CRAKERO'),
             fila(2062, '## ARTEZZY VS DIOS'), fila(2558, 'Dios'), fila(3290, '# FINAL'),
             fila(3297, '## DIOS VS CRAKERO'), fila(3319, 'Se la lleva')]) or [{}])[0].get('batallas') or []][:2]
         == [('FILTROS', ['NXUZ', 'DIOS', 'SOSATR'], 'DIOS'), ('CUARTOS', ['RAIZER', 'DIOS', '4´C'], 'DIOS')]),
        ('… pero unos PLAYOFFS que llenan la ronda siguiente (la fase final de una liga) se leen como antes: se van, y '
         'la llave empieza en su primer título de verdad',
         [([b[0] for b in x['batallas']], x['id'], x['texto']) for x in llaves_de_veredictos([
             fila(0, '# PLAYOFFS'), fila(10, '## ANA VS BEA'), fila(20, 'ANA'), fila(30, '## CAMI VS DORA'),
             fila(40, 'CAMI'), fila(50, '# FINAL'), fila(60, '## ANA VS CAMI'), fila(70, 'ANA')])]
         == [(['FINAL'], fila(50, '')['id'], '`[ FINAL ]`\n⌞ANA⌝ 🆚 ⌞CAMI⌝')]),
    ]:
        print('   %s %s' % ('✅' if ok else '❌', que))
        mal += 0 if ok else 1
    return mal


def _check_replica():
    """🔁 «REPLICA : X» no es una persona (RANKED 2, #632, FDS, 13/11/2026): ni en el título ni en la llave como se jugó.

    Las filas de RANKED 2 son las de verdad —el texto y los segundos, como en `bot/llaves_casos.json`— hasta su final;
    lo de después es RAP SIN GROSERIAS #6, que ya mira `_check_llave_veredictos()`."""
    print('\n  la réplica no es una persona: «REPLICA : RAIZER VS DIOS» (RANKED 2, #632)')
    t0 = 1794616086002                     # 14/11/2026 00:28 UTC: «# RANKED #2» en el #veredictos de FDS

    def fila(seg, texto, autor='j8'):
        ms = t0 + seg * 1000
        return {'id': str((ms - _EPOCA_DISCORD) << 22), 'canal': 'v', 'sv': 'FDS', 'g': '77', 'autor': autor,
                'pub': ms, 'ed': ms, 'texto': texto}
    r632 = [fila(0, '# <:FDSARGENTINA:1543046627089059900> RANKED #2'), fila(6, '# PLAY - OFF'),
            fila(26, '## NXUZ VS DIOS VS SOSATR'), fila(29, '### DIOS'), fila(395, '#  CUARTOS'),
            fila(427, '## RAIZER VS DIOS VS 4´C'), fila(435, '# REPLICA : RAIZER VS DIOS'), fila(610, '### DIOS'),
            fila(1329, '## MC AREPA PASA DEFRENTE'), fila(1339, '## CRAKERO VS CRISZJ'), fila(1433, '### crakero'),
            fila(1797, '## SORAYA VS ARTEZZY'), fila(1810, 'Ganador:  ARTEZZY', 'j3'), fila(1848, '# SEMIFINALES'),
            fila(1855, '## MC AREPA VS CRAKERO'), fila(2368, '### CRAKERO'), fila(2461, '## ARTEZZY VS DIOS'),
            fila(2958, 'Dios', 'j4'), fila(3012, '# 3ER PUESTO'), fila(3017, '## MCAREPA VS ARTEZZY'),
            fila(3265, 'Ganador: MC Arepa', 'j3'), fila(3685, '# FINAL'), fila(3692, '## DIOS VS CRAKERO'),
            fila(3714, 'https://klipy.com/gifs/martesdehuevos-juevesdecocido-juanjo-dios'),
            fila(3716, 'Se la lleva', 'j4')]
    L = (llaves_de_veredictos(r632) or [{}])[0]
    bs = L.get('batallas') or []
    cuartos = [b for b in bs if b[0] == 'CUARTOS']
    en_cuartos = [norm(x) for b in cuartos for x in b[1]]
    # cómo quedó guardada en `datos/veredictos.json` (sin el play-off, que se leyó después), y la de DDF del 07/11
    g632 = [['CUARTOS', ['RAIZER', 'DIOS', '4´C'], 'DIOS', 'ronda siguiente', []],
            ['CUARTOS', ['REPLICA : RAIZER', 'DIOS'], 'DIOS', 'veredicto', []],
            ['CUARTOS', ['CRAKERO', 'CRISZJ'], 'CRAKERO', 'veredicto', []],
            ['CUARTOS', ['SORAYA', 'ARTEZZY'], 'ARTEZZY', 'veredicto', []],
            ['SEMIFINALES', ['MC AREPA', 'CRAKERO'], 'CRAKERO', 'veredicto', []],
            ['SEMIFINALES', ['ARTEZZY', 'DIOS'], 'DIOS', 'veredicto', []],
            ['TERCER LUGAR', ['MCAREPA', 'ARTEZZY'], 'MCAREPA', 'veredicto', []],
            ['FINAL', ['DIOS', 'CRAKERO'], 'DIOS', 'veredicto', []]]
    gddf = [['SEMIFINALES', ['CARLOS', '19'], '19', 'ronda siguiente', []],
            ['SEMIFINALES', ['REPLICA: CARLOS', '19'], '19', 'ronda siguiente', []],
            ['SEMIFINALES', ['NEXUS', 'DREXX'], 'DREXX', 'ronda siguiente', []]]
    x632 = sin_replicas_guardadas({'id': '1', 'batallas': g632, 'texto': _texto_llave_v(g632)})
    sin_rep = {'id': '2', 'batallas': [list(b) for b in bs], 'texto': 'x'}

    def gana(rows, lado):
        b = next((b for L_ in llaves_de_veredictos(rows) for b in L_['batallas'] if b[1][0] == lado), None)
        return (b[2], b[3]) if b else None
    # un 5 vidas con la réplica marcada: la de antes queda sin ganador y con «réplica», como la que no se marca
    v5 = veredictos([fila(0, '# ANA 🆚 BEA'), fila(10, 'ANA', 'a'), fila(11, 'BEA', 'b'),
                     fila(20, '# REPLICA: ANA 🆚 BEA'), fila(30, 'ANA', 'a'), fila(31, 'ANA', 'b'),
                     fila(40, '# ANA 🆚 CAMI'), fila(50, 'ANA', 'a'), fila(60, '# CAMI 🆚 BEA'), fila(70, 'CAMI', 'a'),
                     fila(80, '# BEA 🆚 ANA'), fila(90, 'BEA', 'a')])
    mal = 0
    for que, ok in [
        ('el título de la réplica es la pareja: «# REPLICA : RAIZER VS DIOS» (FDS, 13/11), «REPLICA: MATO VS LRS» y '
         '«REPLICA: ARTEZZY VS TELMEX» (FDS, 14/11), «Mcnadie vs Pichu (réplica)» (DDF, 26/10)',
         [_titulo_batalla(t) for t in ('# REPLICA : RAIZER VS DIOS', 'REPLICA: MATO VS LRS',
                                       'REPLICA: ARTEZZY VS TELMEX', 'Mcnadie vs Pichu (réplica)')]
         == [['RAIZER', 'DIOS'], ['MATO', 'LRS'], ['ARTEZZY', 'TELMEX'], ['Mcnadie', 'Pichu']]),
        ('… y así cruza con la llave: el voto de la réplica es de MATO contra LRS, no de «REPLICA: MATO»',
         [(b['a'], b['b'], b['ganador']) for b in batallas_veredicto([fila(0, 'REPLICA: MATO VS LRS'),
                                                                      fila(10, '### LRS', 'j1')])]
         == [('MATO', 'LRS', 'LRS')]),
        ('NO es la marca: «REPLICAS» es un nombre, y «SIN RÉPLICA» al final del renglón no es un título',
         _titulo_batalla('REPLICAS vs BEA') == ['REPLICAS', 'BEA']
         and _titulo_batalla('# 🇨🇴 JUANPA SE LA LLEVA SIN RÉPLICA') is None),
        ('en un 5 vidas la réplica sigue siendo su propia batalla: la de antes, sin ganador y con «réplica»',
         bool(v5) and [b[:3] for b in v5[0]['batallas'][:2]]
         == [[['ANA', 'BEA'], '', 'votos 1–1 · réplica'], [['ANA', 'BEA'], 'ANA', 'votos 2–0']]),
        ('#632 en la llave como se jugó: la réplica se funde con «RAIZER VS DIOS VS 4´C» y su voto la decide',
         [(b[1], b[2], b[3]) for b in cuartos] == [(['RAIZER', 'DIOS', '4´C'], 'DIOS', 'veredicto'),
                                                  (['CRAKERO', 'CRISZJ'], 'CRAKERO', 'veredicto'),
                                                  (['SORAYA', 'ARTEZZY'], 'ARTEZZY', 'veredicto')]),
        ('… sin «REPLICA» en ningún lado, nadie dos veces en cuartos y 10 personas (8 + SOSATR y NXUZ del play-off)',
         'REPLICA' not in (L.get('texto') or '').upper() and not any('REPLICA' in x.upper() for b in bs for x in b[1])
         and len(en_cuartos) == len(set(en_cuartos)) == 7
         and len({norm(x) for b in bs for x in b[1]}) == 10),
        ('… y los votos que siguen son sólo entre los de la réplica: «### 4´C» después no cuenta',
         gana([fila(395, '#  CUARTOS'), fila(427, '## RAIZER VS DIOS VS 4´C'), fila(435, '# REPLICA : RAIZER VS DIOS'),
               fila(500, '### 4´C'), fila(610, '### DIOS')], 'RAIZER') == ('DIOS', 'veredicto')),
        ('… y los de antes se borran: hubo réplica porque no decidieron',
         gana([fila(0, '# CUARTOS'), fila(10, '## ANA VS BEA'), fila(20, 'ANA'), fila(21, 'ANA'), fila(22, 'BEA'),
               fila(30, '# REPLICA: ANA VS BEA'), fila(40, 'BEA')], 'ANA') == ('BEA', 'veredicto')),
        ('NO se funde si sus lados no están en la batalla anterior de ESA ronda: queda suya, sin la marca',
         [[b[0], b[1]] for L_ in llaves_de_veredictos([
             fila(0, '# CUARTOS'), fila(10, '## ANA VS BEA VS CAMI'), fila(20, 'ANA'),
             fila(30, '# SEMIFINALES'), fila(40, 'REPLICA: ANA VS BEA'), fila(50, 'ANA'),
             fila(60, '## Mcnadie vs Pichu (réplica)'), fila(70, 'Pichu')]) for b in L_['batallas']]
         == [['CUARTOS', ['ANA', 'BEA', 'CAMI']], ['SEMIFINALES', ['ANA', 'BEA']],
             ['SEMIFINALES', ['Mcnadie', 'Pichu']]]),
        ('la guardada antes de la regla (`datos/veredictos.json`) queda como la que se lee hoy, sin la previa',
         x632['batallas'] == [b for b in bs if b[0] != 'FILTROS'] and 'REPLICA' not in x632['texto']),
        ('… también la de DDF del 07/11 («REPLICA: CARLOS 🆚 19» debajo de «CARLOS 🆚 19»), y dos veces da lo mismo',
         replicas_fundidas(gddf) == [gddf[0], gddf[2]]
         and replicas_fundidas(replicas_fundidas(g632)) == replicas_fundidas(g632)
         and gddf[1][1] == ['REPLICA: CARLOS', '19']),
        ('… y si la réplica dio otro ganador, manda la réplica',
         replicas_fundidas([['FINAL', ['ANA', 'BEA'], 'ANA', 'veredicto', []],
                            ['FINAL', ['REPLICA: ANA', 'BEA'], 'BEA', 'veredicto', []]])
         == [['FINAL', ['ANA', 'BEA'], 'BEA', 'veredicto', []]]),
        ('… y la que no tiene réplica no se toca', sin_replicas_guardadas(sin_rep) is sin_rep),
    ]:
        print('   %s %s' % ('✅' if ok else '❌', que))
        mal += 0 if ok else 1
    return mal


def _check_votos_en_vivo():
    """⚖️ Los votos que se editan a «.» (FFA, 26/10/2026): cada versión de un jurado es un voto, a la batalla de ese
    momento, y en las de 3 a 5 MCs."""
    print('\n  los votos de FFA que se editan a «.», de las versiones del vigía')
    ronda = '⌞MATS🇺🇾⌝ <:VSF:1>  ⌞ARIAXER🇦🇷⌝ <:VSF:1> ⌞AGUS🇦🇷⌝\n⌞SIX⌝ <:VSF:1> ⌞JOBA⌝'

    def ver(i, ed, texto, autor):
        return {'id': i, 'canal': 'c', 'autor': autor, 'pub': 1000, 'ed': ed, 'texto': texto}
    vs = [ver('R', 1000, ronda, 'org'),
          ver('L', 2000, 'MATS <a:URUGUAY:1> X LA MINIMA', 'lew'), ver('X', 2001, 'MATS🇺🇾', 'xub'),
          ver('K', 2002, '# AGUS 🇦🇷', 'kra'), ver('L', 2100, '.', 'lew'), ver('X', 2101, '.', 'xub'),
          ver('R', 2200, ronda.replace('⌞MATS', '⌞**MATS').replace('🇺🇾⌝', '🇺🇾**⌝', 1), 'org'),
          ver('L', 3000, 'SIX', 'lew'), ver('X', 3001, 'SIX', 'xub'), ver('L', 3100, '.', 'lew')]
    r = votos_en_vivo(vs, {'c': {'servidor': 'FFA'}})
    b0, b1 = r.get('R:0') or {}, r.get('R:1') or {}
    mal = 0
    for que, ok in [
        ('una batalla de tres: un voto por jurado, aunque después lo editó a «.»',
         b0.get('v') == {'lew': 'MATS🇺🇾', 'xub': 'MATS🇺🇾', 'kra': 'AGUS🇦🇷'} and len(b0.get('lados') or []) == 3),
        ('el ganador es el que el organizador puso en negrita', b0.get('g') == 'MATS🇺🇾'),
        ('el mismo mensaje del jurado vota la batalla siguiente', b1.get('v') == {'lew': 'SIX', 'xub': 'SIX'}),
        ('un «.» no es un voto', all('.' not in x for b in r.values() for x in b['v'].values())),
    ]:
        print('   %s %s' % ('✅' if ok else '🔴', que))
        mal += not ok
    return mal


def _check_veredicto_ganador():
    """Que #veredictos diga el ganador que la llave no dice (POESÍA CRUDA, URBF, 01/10/2026)."""
    print('\n  el ganador que la llave no dice, de #veredictos')
    t0 = 1790900887000                     # 02/10/2026 00:28 UTC, la final

    def fila(seg, texto, autor='mtz', g='77'):
        ms = t0 + seg * 1000
        return {'id': str((ms - _EPOCA_DISCORD) << 22), 'canal': 'c', 'sv': 'URBF', 'g': g, 'autor': autor,
                'pub': ms, 'ed': ms, 'texto': texto}
    rows = [fila(-400, '# ⌞PICHULAMC 🇦🇷⌝ vs. ⌞Júpiter 🇲🇽 ⌝'), fila(-375, '# RÉPLICA'),
            fila(-140, '# PICHULAMC X MÍNIMA 🇦🇷'),
            fila(0, '# ⌞PICHULAMC 🇦🇷⌝ vs. ⌞Riferian 🇵🇦 ⌝'), fila(24, '# PICHULAMC X MÍNIMA 🥂'),
            fila(60, '# ⌞Ana⌝ vs. ⌞Beto⌝'), fila(70, '# ANA', 'j1'), fila(80, '# BETO', 'j2')]
    bs = batallas_veredicto(rows)
    fin = [b for b in bs if 'Riferian' in b['b']]
    cuando = _iso(t0 + 3600 * 1000)
    mal = 0
    for que, ok in [
        ('la final: el título y el renglón del ganador, aunque diga «X MÍNIMA»',
         len(fin) == 1 and fin[0]['ganador'].startswith('PICHULAMC') and fin[0]['votos'] == '1–0'),
        ('la RÉPLICA no es un voto: la semi la gana el renglón de después',
         any('Júpiter' in b['b'] and b['ganador'].startswith('PICHULAMC') for b in bs)),
        ('un empate no es de nadie', not any(b['a'] == 'Ana' for b in bs)),
        ('la llave sin campeón toma el ganador del veredicto, escrito como lo escribe la llave',
         ganador_por_veredicto(['Pichulamc 🇦🇷', 'Riferian 🇵🇦'], '77', cuando, batallas=bs) == 'Pichulamc 🇦🇷'),
        ('… y al revés también', ganador_por_veredicto(['Riferian', 'PICHULAMC'], '77', cuando, batallas=bs)
         == 'PICHULAMC'),
        ('… pero no de otro servidor', ganador_por_veredicto(['Pichulamc', 'Riferian'], '78', cuando,
                                                             batallas=bs) is None),
        ('… ni de dos días después', ganador_por_veredicto(['Pichulamc', 'Riferian'], '77',
                                                           _iso(t0 + 48 * 3600000), batallas=bs) is None),
        ('… ni con un solo lado en común', ganador_por_veredicto(['Pichulamc', 'Kochi'], '77', cuando,
                                                                 batallas=bs) is None),
        ('… y si dos veredictos de la pareja dicen otra cosa, no se elige',
         ganador_por_veredicto(['Pichulamc', 'Riferian'], '77', cuando,
                               batallas=bs + [dict(fin[0], id='x', ganador=fin[0]['b'])]) is None),
        # 🔴 21/11/2026: los veredictos se guardan toda la temporada, no 7 días (el #629 de ACAD perdió su semifinal)
        ('los veredictos se guardan toda la temporada: a los 60 días del arranque, desde el arranque',
         _desde_batallas(_ms_arranque() + 60 * 86400000) == _ms_arranque()),
        ('… y al arrancar una, por lo menos los últimos VER_BAT_DIAS',
         _desde_batallas(_ms_arranque() + 2 * 86400000) == _ms_arranque() - (VER_BAT_DIAS - 2) * 86400000),
        # 🏛️ la ACADEMIA (04/10/2026) vota con la mano: 🫲 el de la izquierda, 🫱 el de la derecha, ❌ réplica
        ('🫲 es el de la izquierda del título, con tono de piel o sin',
         [b['ganador'] for b in batallas_veredicto([fila(200, '# KOCHI 🇨🇱 🆚 SEKKA 🇦🇷'),
                                                    fila(210, '🫲🏻', '3d')])] == ['KOCHI 🇨🇱']),
        ('🫱 es el de la derecha, y la ❌ de antes (la réplica) no cuenta',
         [b['ganador'] for b in batallas_veredicto([fila(300, '# YOR 🇪🇦 🆚 KOCHI 🇨🇱'), fila(305, '❌', '3d'),
                                                    fila(310, '🫱', '3d')])] == ['KOCHI 🇨🇱']),
        ('una mano con un nombre al lado no es un voto con la mano', _voto_de('🫱 SEKKA') == 'sekka'),
        # 🧾 las tarjetas con puntaje, la réplica como voto y el nombre mal escrito (26/12/2026)
        ('SNAKE INSIGNIA (#496): «VEREDICTO - AGUS» con sus puntajes es un voto, y son 2–1 para AGUS',
         [(b['ganador'], b['votos'], b.get('sup')) for b in batallas_veredicto([
             fila(700, '# [FAZER] VS [AGUS] - 4TOS DE FINAL'), fila(701, '# SNAKE INSIGNIA `FECHA 6` 🏆\n> AGUS - 5.5 `🟢`\n'
                  '> FAZER - 4.5 `🔴`\n## VEREDICTO - AGUS 🐍', 'j1'),
             fila(702, '> AGUS - 1.5/2/2/2 🟢\n> FAZER - 1.5/1.5/2.5/1.5 🔴\n# **VEREDICTO - AGUS**', 'j2'),
             fila(703, 'FAZER', 'j3')])] == [('AGUS', '2–1', None)]),
        ('la tarjeta: sólo puntajes, «GANADOR: X», los dos en un renglón, y empatada o «REPLICA» es réplica',
         [_voto_de_tarjeta(*x) for x in (
             ('LAST:57\nANDY:42', 'LAST', 'ANDY'), ('TROT: 54\n\nKAOTIKO: 48\n# GANADOR: TROT\n+3 PTOS TROT', 'TROT', 'KAOTIKO'),
             ('# ZIARKI 2 PTS ❌   MATS 4,5 PTS ✅', 'ZIARKI', 'MATS'), ('A1MC 20\nBETO 20', 'A1MC', 'BETO'),
             ('> MASINO - 1.5/1/1/1.5/ 🔵\n> NUEVE - 1.5/1/1.5/1/ 🔵\n# **VEREDICTO - REPLICA**', 'MASINO', 'NUEVE7'))]
         == ['a', 'a', 'b', 'r', 'r']),
        ('… y no vota si el puntaje dice uno y el nombre otro, ni con el total de todos los jueces',
         [_voto_de_tarjeta(*x) for x in (('LAST: 50\nANDY: 42\n# ANDY', 'LAST', 'ANDY'),
                                         ('PTB OFICIAL\nLAST: 150\nANDY: 142', 'LAST', 'ANDY'))] == ['', '']),
        ('dos jueces piden réplica y uno nombra a alguien: todavía no ganó nadie (FDS, 21/10)',
         [b.get('sup') for b in batallas_veredicto([fila(710, '# ARTEZZY VS RAIZER'), fila(711, 'Replica', 'j1'),
                                                    fila(712, 'Raizer', 'j2'), fila(713, '# RÉPLICA X2', 'j3')])] == [True]),
        ('la réplica es la última palabra: 1–0 para Soul B, y en la réplica gana Last',
         ganador_por_veredicto(['SOUL B', 'LAST'], '77', _iso(_ms(fila(720, '')['id'])), batallas=[
             dict(b, g='77') for b in batallas_veredicto([
                 fila(720, '# SOUL B VS LAST'), fila(721, 'SOUL B', 'j1'), fila(722, '# replica : soul b vs last'),
                 fila(723, 'soul b', 'j2'), fila(724, 'last', 'j1'), fila(725, 'last', 'j3')])]) == 'LAST'),
        ('el nombre mal escrito vota si se parece a uno y no al otro: «Crizj» y «Cris» por CRISZJ',
         [_mal_escrito(*x) for x in (('crizj', 'abraham', 'criszj'), ('cris', 'abraham', 'criszj'),
                                     ('marie', 'maria', 'mario'), ('buena', 'abraham', 'criszj'))] == ['b', 'b', '', '']),
        # 🏳️ URBF, IDS V.3 (09/11/2026): el voto es la bandera del ganador; la que está en los dos lados no vota
        ('`🇦🇷` debajo de `# NAIN 🇦🇷 🆚 🇻🇪 NUMBER` es un voto por NAIN (2–1)',
         [(b['ganador'], b['votos']) for b in batallas_veredicto([
             fila(400, '# NAIN 🇦🇷 🆚 🇻🇪 NUMBER'), fila(405, '🇦🇷', '1a'), fila(406, '# 🇦🇷', '1b'),
             fila(407, '**🇻🇪**', '1c')])] == [('NAIN 🇦🇷', '2–1')]),
        ('…y la bandera de los dos lados no vota por nadie',
         not batallas_veredicto([fila(500, '# ANA 🇦🇷 🆚 🇦🇷 BEA'), fila(505, '🇦🇷', '2a'), fila(506, '🇦🇷', '2b')])),
    ]:
        print('   %s %s' % ('✅' if ok else '❌', que))
        mal += 0 if ok else 1
    return mal


def _check_cadencia():
    """Que el dirigido encuentre lo mismo que el completo, y mas barato.

    🔴 LO QUE ESTO CUIDA ES UN MODO DE FALLA MUDO. Si el dirigido mira
    cero canales —memoria vacia, memoria con ids viejos, un `solo` que
    se pasa mal— la respuesta es «ninguna llave», que es **exactamente
    lo que contesta un dia tranquilo**. No hay error, no hay excepcion, y
    los eventos dejan de entrar al Sheet sin que nadie se entere.
    """
    global MEMORIA
    import shutil
    import tempfile
    mal = 0

    print('\n  cuando toca volver a mirar todo')
    ahora = datetime.datetime.now(datetime.timezone.utc)

    def _hace(h):
        return {'canales': {'c1': {}},
                'ultimo_completo':
                    (ahora - datetime.timedelta(hours=h)).isoformat()}

    for que, ok in [
        ('recién barrido -> dirigido', toca_completo(_hace(0)) is False),
        ('un minuto antes del plazo -> dirigido',
         toca_completo(_hace(HORAS_BARRIDO - 1 / 60.0)) is False),
        ('un minuto después -> completo',
         toca_completo(_hace(HORAS_BARRIDO + 1 / 60.0)) is True),
        ('sin fecha -> completo',
         toca_completo({'canales': {'c1': {}}}) is True),
        ('fecha ilegible -> completo',
         toca_completo({'ultimo_completo': 'ayer'}) is True),
        # ⚠️ EL PLAZO ES UNA PERILLA, NO UNA VERDAD, asi que no se
        # compara contra un numero: se comprueba que este en una banda
        # donde las dos cosas que tiene que lograr siguen valiendo. Mas
        # corto que una hora no ahorra nada; mas largo que un dia deja a
        # un servidor nuevo sin descubrir mas de 24 h.
        ('el plazo está en una banda razonable (%s h)' % HORAS_BARRIDO,
         1 <= HORAS_BARRIDO <= 24),
        # 📜 hondo mientras no pase la fecha, y sólo un socio confirmado (15/11/2026, FMS Ceuta)
        ('un servidor recién sumado se lee hondo hasta su fecha, y después no',
         hondos({'X': {'confirmado': True, 'guild_id': '9', 'leer_hondo_hasta': '2026-11-18'},
                 'Y': {'confirmado': False, 'guild_id': '8', 'leer_hondo_hasta': '2026-11-18'},
                 'Z': {'confirmado': True, 'guild_id': '7'}}, hoy='2026-11-15') == {'9'}
         and hondos({'X': {'confirmado': True, 'guild_id': '9', 'leer_hondo_hasta': '2026-11-18'}}, hoy='2026-11-19') == set()
         and HONDO == 100),
        # 🔑 los canales de llaves del /setup (21/11/2026): de los confirmados, con el nombre del servidor de la memoria
        ('el canal de llaves elegido en el /setup se lee siempre, y de un servidor que no es de la Liga, no',
         llaves_del_setup({'9': 'Nuevo Club'}, {
             'X': {'confirmado': True, 'guild_id': '9', 'canales_setup': {'ll': ['1700000000000000101', 'x']}},
             'Y': {'confirmado': False, 'guild_id': '8', 'canales_setup': {'ll': ['1700000000000000102']}},
             'Z': {'confirmado': True, 'guild_id': '7', 'nombre': 'Zeta', 'canales_setup': {'ll': ['1700000000000000103']}}})
         == {'1700000000000000101': {'servidor': 'Nuevo Club', 'guild': '9', 'canal': 'llaves'},
             '1700000000000000103': {'servidor': 'Zeta', 'guild': '7', 'canal': 'llaves'}}
         and canal_de_llaves(llaves_del_setup({}, {'X': {'confirmado': True, 'guild_id': '9',
                                                          'canales_setup': {'ll': ['1700000000000000101']}}})['1700000000000000101']['canal'])),
        ('y se valida: uno de una categoría afuera (una liga) no entra, uno de staff sí, uno borrado no, y si Discord no '
         'contesta queda lo de antes',
         _prueba_validar_llaves()),
    ]:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    print('\n  las dos cadencias, contra un Discord de mentira')
    global VER_MEMORIA
    guardo, guardo_ver = MEMORIA, VER_MEMORIA
    tmp = tempfile.mkdtemp()
    MEMORIA = os.path.join(tmp, 'canales_llaves.json')
    # ⚠️ Y LOS VEREDICTOS TAMBIÉN: sin esto la prueba pisaba la copia de verdad
    VER_MEMORIA = os.path.join(tmp, 'veredictos.json')
    # ⚠️ los servidores de mentira no están en `datos/servidores.json`: sin
    # esto el filtro de la Liga los descartaría y ninguna prueba vería nada
    global _LIGA_PRUEBA
    _LIGA_PRUEBA = {'g1', 'g2', 'g3'}
    try:
        d1 = _Discord()
        h1, i1 = escuchar(d1, forzar=True, por_canal=5)
        casos = [
            ('el completo encuentra la llave', len(h1) == 1),
            ('mira los 2 canales de texto y no el de voz',
             i1['canales'] == 2),
            ('y deja anotado dónde estaba',
             sorted(conocidos().get('canales') or {}) == ['c1']),
        ]
        d2 = _Discord()
        h2, i2 = escuchar(d2, forzar=False, por_canal=5)
        casos += [
            ('el dirigido encuentra la MISMA llave', len(h2) == 1),
            ('preguntando por 1 canal y no por 2', i2['canales'] == 1),
            ('con %d request(s) en vez de %d'
             % (len(d2.urls), len(d1.urls)), len(d2.urls) < len(d1.urls)),
        ]
        # 🔴 SIN MEMORIA, COMPLETO — aunque se pida dirigido. Es la rama
        # que salva a un clone limpio de contestar «ninguna llave» sin
        # haber mirado un solo canal.
        _guardar_conocidos({'canales': {}, 'ultimo_completo': ''})
        d3 = _Discord()
        h3, i3 = escuchar(d3, forzar=False, por_canal=5)
        casos.append(('sin memoria cae al completo aunque se pida dirigido',
                      i3['completo'] and len(h3) == 1))

        # 🔴 EL SERVIDOR NUEVO: con el barrido de recién, la cadencia dice
        # dirigido — y aparece un servidor que la memoria no tiene.
        d4 = _Discord(guilds=[{'id': 'g1', 'name': 'FFA'},
                              {'id': 'g2', 'name': 'SNAKE RAP'}])
        h4, i4 = escuchar(d4, por_canal=5)
        d5 = _Discord(guilds=[{'id': 'g1', 'name': 'FFA'},
                              {'id': 'g2', 'name': 'SNAKE RAP'}])
        h5, i5 = escuchar(d5, por_canal=5)
        casos += [
            ('un servidor nuevo manda barrer todo, sin esperar las %d h'
             % HORAS_BARRIDO, i4['completo'] and i4['nuevos'] == ['SNAKE RAP']),
            ('y encuentra sus llaves', len(h4) == 2),
            ('en la corrida siguiente ya no es nuevo: vuelve el dirigido',
             not i5['completo'] and i5['nuevos'] == []),
        ]
        # ⚠️ Y SIN LISTA EN LA MEMORIA, NO HAY NUEVOS: se anota y sigue
        m = conocidos()
        m.pop('guilds', None)
        _guardar_conocidos(m)
        d6 = _Discord(guilds=[{'id': 'g1', 'name': 'FFA'},
                              {'id': 'g3', 'name': 'TWR'}])
        _h6, i6 = escuchar(d6, por_canal=5)
        casos.append(('sin lista anterior la anota y no inventa nuevos',
                      not i6['completo'] and i6['nuevos'] == []
                      and sorted(conocidos().get('guilds') or {})
                      == ['g1', 'g3']))
        # 🔑 UN SERVIDOR QUE NO ES DE LA LIGA NO SE BARRE (Dlx, 25/09/2026:
        # «Olvida TFC, ya te dije que no está»)
        _LIGA_PRUEBA = {'g1'}
        d7 = _Discord(guilds=[{'id': 'g1', 'name': 'FFA'}, {'id': 'g9', 'name': 'TFC'}])
        list(_canales(d7))
        casos.append(('un servidor que no es de la Liga no se barre',
                      any('/guilds/g1/' in u for u in d7.urls)
                      and not any('/guilds/g9/' in u for u in d7.urls)))

        # 🔑 LOS 5 VIDAS DE #VEREDICTOS: un evento chiquito, con IDs de verdad
        ahora_ms = int(time.time() * 1000)
        ver, k = [], [0]

        def _m(autor, texto):
            k[0] += 1
            t = ahora_ms - 3600000 + k[0] * 60000
            ver.append({'id': str((t - _EPOCA_DISCORD) << 22), 'content': texto,
                        'author': {'id': autor}, 'timestamp': _iso(t)})
        for a, b, g in (('ANA', 'BETO', 'ANA'), ('ANA', 'CARO', 'CARO'), ('CARO', 'BETO', 'BETO'),
                        ('BETO', 'ANA', 'ANA'), ('ANA', 'CARO', 'ANA')):
            _m('org', '# %s 🆚 %s' % (a, b))
            for j in ('j1', 'j2', 'j3'):
                _m(j, '**%s**' % g)
        ver.reverse()                     # Discord devuelve del más nuevo al más viejo
        _guardar_conocidos({'canales': {}, 'ultimo_completo': ''})
        h8, i8 = escuchar(_Discord(ver=ver), forzar=True, por_canal=5)
        v8 = [h for h in h8 if h.get('vidas')]
        casos += [
            ('#veredictos: el 5 vidas sale como un hallazgo aparte, sin texto',
             len(v8) == 1 and i8['vidas'] == 1 and v8[0]['texto'] == ''
             and len(v8[0]['vidas']['batallas']) == 5),
            ('con sus ganadores, en el orden en que se pelearon',
             [b[1] for b in v8[0]['vidas']['batallas']] == ['ANA', 'CARO', 'BETO', 'ANA', 'ANA']
             if v8 else False),
            ('y el canal queda anotado aparte de los de llaves',
             sorted(conocidos().get('veredictos') or {}) == ['v1']
             and 'v1' not in (conocidos().get('canales') or {})),
        ]
        # 🔴 Y SI DISCORD YA NO LO DEVUELVE, SIGUE: la copia de `VER_MEMORIA`
        h9, _i9 = escuchar(_Discord(ver=[]), forzar=False, por_canal=5)
        with io.open(VER_MEMORIA, encoding='utf-8') as f:
            _copia = f.read()
        casos += [
            ('cuando Discord ya no lo trae, sale de la copia guardada',
             len([h for h in h9 if h.get('vidas')]) == 1),
            ('y la copia es el evento armado, sin los mensajes ni los jueces',
             '"j1"' not in _copia and '**ANA**' not in _copia and '"ANA"' in _copia),
        ]
        # 🔴 una llave votada ronda por ronda, con un título mal escrito que repite una pareja, NO es un 5 vidas: la
        # MAÑANA DE LLUVIA VOL 1 de FFA (07/10/2026), tal cual quedó en #votaciones
        _ll = [('JUPITER', 'RAYO', 'a'), ('SCOT', 'ZA', 'b'), ('TROT', 'ALDRE', 'b'), ('PROMETHEUS BIB', 'RAYO', 'b'),
               ('JUPITER', 'RAYO', 'a'), ('ZA', 'ALDRE', 'a'), ('RAYO', 'ALDRE', 'a'), ('ZA', 'JUPITER', 'a')]
        _T = {'id': 't', 'canal': 'c', 'sv': 'FFA', 'g': 'g', 'pub': 0, 'ed': 0,
              'bs': [{'a': a, 'b': b, 'votos': {'j1': v}, 'id': str(i)} for i, (a, b, v) in enumerate(_ll)]}
        casos.append(('una llave votada con un título mal escrito no es un 5 vidas: el que gana no se queda',
                      _vidas_de_tanda(_T) is None))
        _a = {'id': '1', 'pub': 0, 'batallas': [[['A', 'B'], 'A', '', '10'], [['A', 'C'], 'A', '', '11']]}
        _b = {'id': '2', 'pub': 0, 'batallas': [[['A', 'C'], 'A', '', '11']]}
        _c = {'id': '3', 'pub': 0, 'batallas': [[['X', 'Y'], 'X', '', '20']]}
        casos += [
            ('el mismo evento cortado por la ventana no se duplica: queda el entero',
             sorted(_unir_vidas({'1': _a}, [_b, _c])) == ['1', '3']),
            ('y si lo guardado era el pedazo, lo pisa el entero',
             sorted(_unir_vidas({'2': _b}, [_a])) == ['1']),
        ]
        for que, ok in casos:
            mal += not ok
            print('   %s %s' % ('✅' if ok else '🔴', que))
    finally:
        MEMORIA, VER_MEMORIA = guardo, guardo_ver
        _LIGA_PRUEBA = None
        shutil.rmtree(tmp, ignore_errors=True)
    return mal


def main():
    if '--auto' in sys.argv:
        print('\n══ EL DETECTOR DE LLAVES ══')
        return 1 if _self_check() else 0

    print('\n══ LLAVES ENCONTRADAS, SIN CONFIGURAR NINGUN CANAL ══\n')
    s = sesion()
    # a mano gana mirar todo, salvo que se pida lo contrario: el que
    # corre esto quiere ver que encuentra, no ahorrar 47 segundos.
    forzar = False if '--dirigido' in sys.argv else True
    hallazgos, info = escuchar(s, forzar=forzar)
    n_ch, n_msg = info['canales'], info['mensajes']
    print('   barrido %s · %d canal(es) · %d mensaje(s) mirados'
          % ('completo' if info['completo'] else 'DIRIGIDO', n_ch, n_msg))
    print('   %d llave(s) detectada(s)  (%.1f %%)\n'
          % (len(hallazgos), 100.0 * len(hallazgos) / max(n_msg, 1)))
    donde = collections.Counter(
        '%s · %s' % (h['servidor'][:16], h['canal']) for h in hallazgos)
    for k, v in donde.most_common():
        print('     %-46s %d' % (k[:46], v))

    if '--detalle' not in sys.argv:
        print('\n   (--detalle para ver cada llave resuelta)\n')
        return 0

    tot = res = 0
    porque = collections.Counter()
    for h in hallazgos:
        filas = resolver(h['texto'])
        for ronda, b, g, pq in filas:
            tot += 1
            res += g is not None
            if g is None:
                porque[pq] += 1
    print('\n   batallas %d · con ganador %d (%.0f %%)'
          % (tot, res, 100.0 * res / max(tot, 1)))
    print('   lo que no cierra va a `Pendientes`:')
    for k, v in porque.most_common():
        print('     %-34s %d' % (k, v))
    print('')
    return 0


if __name__ == '__main__':
    sys.exit(main())
