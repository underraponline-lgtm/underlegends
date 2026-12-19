# -*- coding: utf-8 -*-
"""LO QUE ATA AL LECTOR DE LLAVES DE PYTHON CON EL DE LA PÁGINA (EN VIVO).

    python bot/llaves_casos.py --auto              Python sigue dando lo anotado (CI)
    python bot/llaves_casos.py --armar <scan>      rehace los casos desde un barrido guardado
    python bot/llaves_casos.py --sumar <json>      🏁 agrega llaves de verdad que se leyeron mal: [{que, texto}]

🔑 LAS LLAVES EN VIVO SE LEEN EN EL NAVEGADOR. Dlx, 27/09/2026: *«llaves en
vivo… como las notificaciones, que se chequean cada 1 minuto»*. El vigía del
Worker guarda cada minuto el texto de las llaves que se están jugando —sin
leerlas: el Worker tiene 10 ms— y la página las lee con
`bot/paginas/llave_vivo.js`, una copia en JS de las reglas de
`escuchar.traducir()` y `escuchar.rondas_de()`.

⚠️ ESTE ARCHIVO ES EL CONTRATO, igual que `bot/avisos_casos.py` para los
anuncios. `bot/llaves_casos.json` guarda llaves reales —de FFA, Snake Rap y
Urban Freestyle— y las rondas que Python saca de cada una:

    python bot/llaves_casos.py --auto   ->  Python todavía da eso
    node bot/llave_vivo_prueba.mjs      ->  la página da lo mismo

Si alguien toca el lector de un lado solo, CI se pone rojo en el otro.

⚠️ LAS RONDAS, Y NO LOS PUNTOS. La llave en vivo no suma nada —los puntos
siguen saliendo del ciclo—. Lo que la página tiene que leer igual es la
forma: qué rondas hay y quiénes pelean en cada batalla.

🔍 Y DESDE EL 20/11/2026 TAMBIÉN QUIÉN PASÓ, en la lista `ganadores`
(auditoría de los lectores, punto 32). Esto decía «ni los ganadores
dudosos: el que decide con parecidos es Python», y en vivo 90 batallas de
las 242 llaves del caché quedaban sin ganador mientras el ciclo las daba.
La página trajo las reglas de TEXTO de `escuchar.resolver()` —el parecido,
el robado, el nombre que crece, el revivido y la negrita—, y estos casos
dicen que las dos dan lo mismo sobre el mismo texto, sin el tercer puesto
(que el podio de Python arma aparte). Lo que necesita el padrón, las
inscripciones o los nombres de cada mención sigue siendo del ciclo:

    python bot/llaves_casos.py --ganadores <casos.json>   [{que, texto}] -> rehace `ganadores`

⚠️ LAS MENCIONES VAN TAPADAS (`<@1>`): el repo es público.
"""
import io
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass
CASOS = os.path.join(SCR, 'llaves_casos.json')

import escuchar as E  # noqa: E402

#: 🔑 FORMAS QUE LAS LLAVES REALES TODAVÍA NO TRAEN, recortadas del
#: self-check de `escuchar.py`: cada una es algo que el lector ya sabe leer.
INVENTADOS = [
    # 🌲 las letras parecidas de otros alfabetos y la forma (EL BOSQUE DE ARTEMISA, Snake Rap, 12/10/2026)
    ("SNAKE RAP: las rondas en letras CHEROQUI (`ᎾᏟᎢᎪᏙᎾᏚ`) y los marcos ❰ ❱ (EL BOSQUE DE ARTEMISA, 12/10/2026)",
     "══════════════════════\n                    <:GODZ:1548017814177194065> **ᏵᏫᎠᏃ** <:GODZ:1548017814177194065>\n   🌲 **\"El bosque de Artemisa\"** ⛰️\n                     RANGO <:3snake:1266108850793222244>\n╚═══════ ✦ <:mercante:1446236833347403836>✦ ════════╝\n\n☁️ ─ **ᎾᏟᎢᎪᏙᎾᏚ** ─ ☁️\n\n❰ VERC 🇨🇱 ❱ <:VS8:1396617723064094730> ❰ **ZIGNOS 🇩🇴** ❱\n❰ GUESS 🇦🇷 ❱ <:VS8:1396617723064094730> ❰ **SCRITURA 🇻🇪** ❱\n❰ DYNOCO 🇦🇷 ❱ <:VS8:1396617723064094730> ❰ **BNA 🇦🇷** ❱\n❰ **PROSU 🇨🇴** ❱ <:VS8:1396617723064094730> ❰ ZETA 🇨🇴 ❱\n❰ MAKMAH 🇻🇪 ❱ <:VS8:1396617723064094730> ❰ **NC 🇦🇷** ❱ <:VS8:1396617723064094730> ❰ CRONOX 🇨🇱 ❱\n❰ **VELATZ 🇨🇱** ❱ <:VS8:1396617723064094730> ❰ COLESITO 🇨🇴 ❱ <:VS8:1396617723064094730> ❰ MAGIC 🇲🇽 ❱\n❰ JÚPITER 🇲🇽 ❱ <:VS8:1396617723064094730> ❰ ERIAN 🇵🇦 ❱ <:VS8:1396617723064094730> ❰ **ABYSSUS 🇵🇦** ❱\n❰ **JOAQUÍN LA PROFECÍA 🇦🇷** ❱ <:VS8:1396617723064094730> ❰ SYEPORUTE 🏴‍☠️ ❱ <:VS8:1396617723064094730> ❰ VALDOZA 🇨🇱 ❱ <:VS8:1396617723064094730> ❰ VARGAS 🇨🇴 ❱\n\n🌩️ ─ **ᏟᏌᎪᎡᎢᎾᏚ** ─ 🌩️\n\n❰ **ZIGNOS 🇩🇴** ❱ <:VS8:1396617723064094730> ❰ SCRITURA 🇻🇪 ❱\n❰ BNA 🇦🇷 ❱ <:VS8:1396617723064094730> ❰ **PROSU 🇨🇴** ❱\n❰ NC 🇦🇷 ❱ <:VS8:1396617723064094730> ❰ **VELATZ 🇨🇱** ❱\n❰ ABYSSUS 🇵🇦 ❱ <:VS8:1396617723064094730> ❰ JOAQUÍN LA PROFECÍA 🇦🇷 ❱\n\n🌧️ ─ **ᏚᎬᎷᏆᎸᏆᏁᎪᏞ** ─ 🌧️\n\n❰ ZIGNOS 🇩🇴 ❱ <:VS8:1396617723064094730> ❰ PROSU 🇨🇴 ❱\n❰ VELATZ 🇨🇱 ❱ <:VS8:1396617723064094730> ❰ 🏳️ ? 🏳️ ❱\n\n🌤️  ─  **ᎸᏆᏁᎪᏞ**  ─  🌤️\n\n❰ 🏳️ ? 🏳️ ❱ <:VS8:1396617723064094730> ❰ 🏳️ ? 🏳️ ❱\n\n══════════ ✦ <:mercante:1446236833347403836>✦ ════════════\n\n<:CAMPEON1:1446236128779698288> ⋯ ❰ 🏳️ ? 🏳️ ❱ ⋯ <:CAMPEON1:1446236128779698288>\n<:2oPuesto:1131417087450042429> ⋯ ❰ 🏳️ ? 🏳️ ❱ ⋯ <:2oPuesto:1131417087450042429>\n<:mvp:1134949465921441943> ⋯ ❰ 🏳️ ? 🏳️ ❱ ⋯ <:mvp:1134949465921441943>"),
    ("las letras de fantasía que todavía no se vieron: versalitas, sílabas canadienses, cirílico y griego, negativas",
     "☆ ᴏᴄᴛᴀᴠᴏs ☆\n❮ ANA 🇦🇷 ❯ 🆚 ❮ BEA 🇨🇱 ❯\n❮ CAMI 🇻🇪 ❯ 🆚 ❮ DORA 🇲🇽 ❯\n❮ EVA 🇵🇪 ❯ 🆚 ❮ FLOR 🇨🇴 ❯\n❮ GIA 🇺🇾 ❯ 🆚 ❮ HANA 🇪🇸 ❯\nᑕᑌᗩᖇTOᔕ\n⟪ ANA 🇦🇷 ⟫ 🆚 ⟪ DORA 🇲🇽 ⟫\n⟪ EVA 🇵🇪 ⟫ 🆚 ⟪ GIA 🇺🇾 ⟫\nЅЕМІFІИΑL\n⦅ ANA 🇦🇷 ⦆ 🆚 ⦅ GIA 🇺🇾 ⦆\n🅵🅸🅽🅰🅻\n"),
    ("el tachado pegado a cada letra (`C̶U̶A̶R̶T̶O̶S̶`)",
     "C̶U̶A̶R̶T̶O̶S̶\n[ANA] vs [BEA]\n[CAMI] vs [DORA]\nF̶I̶N̶A̶L̶\n[ANA] vs [CAMI]\n"),
    ("🌲 la FORMA, sin ningún título legible: bloques que se achican, con gente del anterior adentro",
     "☁️ ─ ✦✦✦ ─ ☁️\nANA vs BEA\nCAMI vs DORA\nEVA vs FLOR\nGIA vs HANA\n🌩️ ─ ✦✦ ─ 🌩️\nANA vs CAMI\nEVA vs GIA\n🌤️ ─ ✦ ─ 🌤️\nANA vs EVA\n"),
    ("… y lo que NO es una llave aunque tenga bloques: un fixture (jornadas del mismo tamaño) y una cartelera",
     "—— J1 ——\nANA vs BEA\nCAMI vs DORA\n—— J2 ——\nANA vs CAMI\nBEA vs DORA\n\n— Sábado —\nEVA vs FLOR\nGIA vs HANA\n— Domingo —\nIRIS vs JUANA\n"),
    # 🏛️ LA ACADEMIA (04/10/2026): dos de sus llaves reales, con las menciones tapadas
    ("LA ACADEMIA: cada batalla es un encabezado `##` con la bandera adelante (FAT BATTLES PALOOZA T.3, 01/10/2026)",
     "# 🏆 SORTEO DE OCTAVOS 🏆\n\n## 🇵🇪 SOSA 🆚 YOR 🇪🇸\n\n## 🇨🇱 KOCHI 🆚 GOSU 🇨🇺\n## 🇨🇴 MTZ 🆚 NEXUZ 🇵🇪\n\n## 🇲🇽 LEONAR-T 🆚 LIL ÑAÑO 🇻🇪\n\n## 🇨🇴 SEKKA 🆚 JAYDEN 🇵🇪\n\n## 🇪🇨 CARLOS 🆚 MASINO 🇨🇱\n\n## 🇻🇪 NUMBER 🆚 DYZZ 🇨🇱\n\n## 🇺🇾 DREXX  🆚 MAIL O 🇵🇪\n\n# 🏆 CUARTOS DE FINAL 🏆 \n\n## YOR 🇪🇦 🆚 KOCHI 🇨🇱 \n\n## MTZ 🇲🇽 🆚 LEONAR-T 🇲🇽 \n\n## SEKKA 🇦🇷 🆚 CARLOS 🇪🇨 \n\n## NUMBER 🇻🇪 🆚 DREXX 🇵🇪\n\n# 🏆 SEMIFINAL 🏆 \n\n## KOCHI 🇨🇱 🆚 MTZ 🇲🇽 \n\n## SEKKA 🇦🇷 🆚 NUMBER 🇻🇪\n\n# 🏆 FINAL 🏆 \n\n## KOCHI 🇨🇱 🆚 SEKKA 🇦🇷\n\n## CAMPEÓN 🥇: KOCHI 🇨🇱 ( <@1> )\n\n## SUBCAMPEÓN 🥈: SEKKA 🇦🇷 ( <@2> )\n\n## MVP 🎖️: NUMBER 🇻🇪 ( <@3> )"),
    ("LA ACADEMIA: las rondas en letras de cuadradito y el VS propio entre 〘〙 (RED BULL CREW CHILE, 26/09/2026)",
     "🇨🇱👑**RED BULL CREW CHILE 2026** 👑🇨🇱\n┗━━━━━━━━━┓:SNKwht:┏━━━━━━━━━┛ \n\n🄾🄲🅃🄰🅅🄾🅂\n➢〘 PANCHOK 🇨🇱〘:VSr:] KOCHI 🇨🇱〙\n➢〘VELATZ 🇨🇱〘:VSr:〙AGUSTÍN51K 🇨🇱〙\n➢〘DIDYER 🇨🇱〘:VSr:〙XERVOE 🇨🇱〙\n➢〘TYPHLOSION 🇨🇱〘:VSr:〙XZ 🇨🇱〙\n➢〘 MINIBOY 🇨🇱〘:VSr:] BASTYRETRO🇨🇱 〙\n➢〘JOACO 🇨🇱〘:VSr:〙SAIKO 🇨🇱〙\n➢〘DYZZ 🇨🇱〘:VSr:〙NAIRDA 🇨🇱〙\n➢〘CRONOX 🇨🇱〘:VSr:〙ECLIPSE 🇨🇱〙\n◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈\n\n🄲🅄🄰🅁🅃🄾🅂\n➢〘PANCHOK 🇨🇱〘:VSr:〙AGUSTÍN51K 🇨🇱〙\n➢〘XERVOE 🇨🇱〘:VSr:〙TYPHLOSION 🇨🇱〙\n➢〘BASTYRETRO 🇨🇱〘:VSr:〙SAIKO 🇨🇱〙\n➢〘DYZZ 🇨🇱〘:VSr:〙CRONOX 🇨🇱〙\n◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈ \n\n🅂🄴🄼🄸🄵🄸🄽🄰🄻\n➢〘PANCHOK 🇨🇱〘:VSr:]XERVOE 🇨🇱〙\n➢〘SAIKO 🇨🇱〘:VSr:〙CRONOX 🇨🇱〙\n\n◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈◈ \n\n🄵🄸🄽🄰🄻\n➢〘PANCHOK 🇨🇱〘:VSr:〙SAIKO 🇨🇱〙  \n\n┋ :1erPuesto: <@1> \n┋ :2oPuesto: <@2>"),
    ('MULTIVERSE: solo o en equipo de cualquier tamaño, 8v1, 2v2 y 1v3 (Dlx, 28/09/2026)',
     '# ▪️ [•CUARTOS DE FINAL•]\n'
     '▪️   [ALFA 🇦🇷 + BRAVO 🇨🇱 + CHARLIE 🇨🇴 + DELTA 🇻🇪 + ECO 🇵🇪 + FOX 🇲🇽 + GOLF 🇪🇸'
     ' + HOTEL 🇺🇾] 🆚 [SOLO 🇦🇷]\n'
     '▪️   [UNO 🇨🇴 + DOS 🇨🇱] 🆚 [TRES 🇻🇪 + CUATRO 🇵🇪]\n'
     '▪️   [CINCO 🇦🇷] 🆚 [SEIS 🇲🇽 + SIETE 🇪🇸 + OCHO 🇺🇾]\n'
     'SIN MARCO + CON UNO + Y OTRO + Y OTRO MAS 🆚 SUELTO\n'
     '# ▪️ [• FINAL•]\n'
     '# ▪️ [ALFA 🇦🇷 + BRAVO 🇨🇱 + CHARLIE 🇨🇴 + DELTA 🇻🇪 + ECO 🇵🇪 + FOX 🇲🇽 + GOLF 🇪🇸'
     ' + HOTEL 🇺🇾]  🆚 [TRES 🇻🇪 + CUATRO 🇵🇪]\n'),
    ('Urban Freestyle: `[ CYPHER ]` con grupos de tres antes de los cuartos (POESÍA CRUDA, 01/10/2026)',
     '# [ 𝓟𝓞𝓔𝓢Í𝓐 𝓒𝓡𝓤𝓓𝓐 🖊️ ]\n\n`[ CYPHER ]`\n'
     '⌞PICHULAMC 🇦🇷⌝   vs.   ⌞Júpiter 🇲🇽⌝  vs.   ⌞Riferian 🇵🇦⌝\n'
     '⌞⌝   vs.   ⌞  ⌝  vs.   ⌞  ⌝\n'
     '⌞Bsk 🇦🇷⌝   vs.   ⌞Cinexfilo 🇻🇪⌝  vs.   ⌞El Hombre Eyau 🇦🇷⌝\n\n'
     '`[ CUARTOS ]`\n⌞PICHULAMC 🇦🇷⌝   vs.   ⌞Júpiter 🇲🇽⌝\n⌞⌝   vs.   ⌞  ⌝\n\n'
     '`[ FINAL ]`\n ⌞⌝   vs.   ⌞  ⌝\n\n@everyone\n'),
    ('FFA: el refuerzo adentro del marco y la «R» suelta (VOL 18 2VS2, 30/09/2026)',
     '# ▪️ [•OCTAVOS DE FINAL•]\n'
     '▪️   [PICHULITA 🇦🇷 + SIX 🇦🇷 R] 🆚 [CRONOX 🇨🇱 + RICKYFORT 🇦🇷 R]\n'
     '▪️   [ABYSSUS 🇨🇦 + OASIS 🇨🇦] 🆚 [NC 🇦🇷 + GOCHO 🇨🇴 R]\n'
     '# ▪️ [• FINAL•]\n'
     '# ▪️ [(EZE 🇦🇷) PICHULITA 🇦🇷 + SIX 🇦🇷]  🆚 [OASIS 🇨🇦 + ABYSSUS 🇨🇦 (ZIGNOS 🇩🇴)]\n'),
    ('Urban Freestyle: -SEMI FINALES-, en plural y con espacio (28/09/2026)',
     '## COMPE DEL VACILE #1🤙\n## -CUARTOS-\n'
     '**{Cinexfilo🇻🇪} VS {Steven🇨🇴}**\n**{Yeyox🇲🇽} VS {Panchok 🇨🇱}**\n'
     '## -SEMI FINALES-\n**{Cinexfilo🇻🇪} VS {Panchok🇨🇱}**\n'
     '## -FINAL-\n**{Juasmio🇨🇴} VS {Panchok🇨🇱}**\n'),
    ('Urban Freestyle: marcos con llaves {x}, COMPE DEL VACILE #1 (28/09/2026)',
     '## COMPE DEL VACILE #1🤙\n# -----------------------------\n## -OCTAVOS-\n'
     '**{MHS🇦🇷} VS {Cinexfilo🇻🇪}**\n**{Adachi 🇻🇪} VS {Steven🇨🇴}**\n'
     '# -----------------------------\n## -CUARTOS-\n'
     '**{Cinexfilo🇻🇪} VS {Steven🇨🇴}**\n**{Juasmio🇨🇴} VS {}**\n'
     '## -FINAL-\n**{} VS {}**\n**CAMPEÓN 🏆:**\n'),
    ('Snake Rap: marcos 「」 y el equipo sin +',
     '🗽 __**GENESIS BATTLES**__ 🗽\n╭──╯  <:EYE:1> 𝙲𝚄𝙰𝚁𝚃𝙾𝚂 <:EYE:1> ╰──╮\n'
     '**「HASSAN🇦🇷」**<:VS6:2>「RAYITO🇲🇽」<:VS6:2>**「ABYSSUS🇵🇦」**\n'
     '╭──╯ <:coronavacia:3> 𝙵𝙸𝙽𝙰𝙻 <:coronavacia:3> ╰──╮\n'
     '**「HASSAN🇦🇷 ABYSSUS🇵🇦」**<:VS6:2>「DYNOCO🇦🇷 **GEOKA🇦🇷」**\n'
     '◆ <:1erPuesto:4> HASSAN🇦🇷 ABYSSUS🇵🇦\n'),
    ('Snake Rap: el cuarto entre paréntesis y el tercer puesto de encabezado',
     '🎙️ __**RAP EXHIBITION 1/8**__ 🎙️\n➠ 『CUARTOS』\n'
     '●[ tkl ]<:ins:6>[ cardozo ]<:ins:6>[ deluxe ] <:ins:6> ( MCO ) \n'
     '➠ 『SEMIFINAL』\n➢ 〈ANTORCHA OLÍMPICA〉<:VS1:12>〈POLLO SPORT〉\n'
     '➢ 〈LZZ〉<:VS1:12>〈ZETA〉\n➠ 『3er Y 4º PUESTO』\n\n➢ 〈POLLO SPORT〉<:VS1:12>〈LZZ〉\n'
     '➠ 『FINAL』\n➢ 〈ANTORCHA OLÍMPICA〉<:VS1:12>〈ZETA〉\n'),
    ('FFA: la bandera en emoji propio y el refuerzo entre paréntesis',
     '# DESGRACIAS EN TOKYO VOL.13\n`[ SEMIFINALES ]`\n'
     '⌞MAKMA 🇻🇪 + SNOW 🇨🇴⌝ 🆚 ⌞NEO 🇦🇷 + ENEK 🇪🇸⌝\n'
     '[PRR 🇦🇴] [SIX 🇦🇷] 🆚 [SNOW 🇨🇴] [VELATZ 🇨🇱]\n'
     '⌞fokox⌝ <:VSF:17> ⌞Sin limites⌝ <:VSF:17> nhp\n'
     '`[ FINAL ]`\n「Number <a:Uruguay:14>」<:1E_Bandido_UL:15>「Guess <a:ARG:16>」\n'
     '**CAMPEON:**Hassan🇪🇬 +\n(BLOODY) [Cj] [Zignos]'),
    ('Urban Freestyle: equipos con espacios',
     '# CUARTOS\nHASSAN 🆚 GUTY\nSEBITAS 🆚 AGUSTIN\nPOLLO SPORT 🆚 NC\nPOLLO 🆚 MIA\n'
     '# FINAL\nHASSAN SEBITAS 🆚 POLLO SPORT\n'),
    # 🔴 los huecos de la plantilla no son nombres (SEVEN STREET DUPLAS, 27/09)
    ('FFA: la plantilla a medio llenar, con los huecos vacíos',
     '`[ CUARTOS ]`\n\n**⌞Abyssus🇵🇦  + Erian🇵🇦⌝**  <:VSF:17>  ⌞Geekto🇦🇷 + **Lewito🇦🇷⌝ **\n⌞EIDP🇺🇾 + **Bloddy🇨🇴⌝**  <:VSF:17>  **⌞Hassan🇦🇷 + Molusco🇦🇷⌝ **\n\n`[ SEMIFINALES ]`\n\n**⌞Abyssus🇵🇦 + Erian🇵🇦 + Lewito🇦🇷⌝** <:VSF:17> ⌞  ⌝\n⌞⌝  <:VSF:17>  ⌞⌝\n\n`[ 3ER PUESTO ]`\n\n⌞ + ⌝  <:VSF:17>  ⌞ + ⌝\n\n`[ FINAL ]`\n\n［ ］ 𝙑𝙎 ［ ］\n'),
    ('FFA: el negrito entre la bandera y el &',
     '▪️ **⚖️[•CUARTOS DE FINAL•]📰**\n'
     '▪️   [**FULLY🇨🇱&DXG🇲🇽**] 📰 [SCOT🇦🇷&TRRRR🇯🇲]\n'
     '▪️**📰[•SEMI - FINAL•]⚖️**\n'
     '▪️   [**FULLY🇨🇱**&DXG🇲🇽] ⚖️ [**SNOW🇨🇴**&VELATZ🇨🇱]\n'
     '▪️**👨🏻‍⚖️[•GRAN - FINAL•]🔚**\n'
     '▪️   [FULLY🇨🇱&SNOW🇨🇴] 📰 [MAKMA🇻🇪&PRRR🇦🇴]\n'),
    ('FFA: el podio con medallas al pie (`🏆 |X`) y la 🥉 sola de encabezado (ONE PIECE, 30/09)',
     '# ••• SEMIFINALES •••\n•••[Ana 🇦🇷] VS [Bea 🇨🇱]•••\n\n•••[Cami 🇻🇪] VS [Dora 🇲🇽]•••\n▬▬▬▬▬▬\n# ••• 🥉  •••\n•••[Bea 🇨🇱] VS [Dora 🇲🇽]•••\n▬▬▬▬▬▬\n# 🔱☄️   ••• FINAL ••• ☄️ 🔱\n•••[Ana 🇦🇷] VS [Cami 🇻🇪]•••\n▬▬▬▬▬▬\n\n# 🏆  |Cami 🇻🇪\n## 🥈 |Ana 🇦🇷 \n### 🥉 |Bea 🇨🇱 + Dora 🇲🇽'),
    ('DIMENSIÓN DEL FREESTYLE: `<<:versus_:…>>`, el 『 suelto, `<a:Per:…>` y el podio con su medalla (03/10/2026)',
     '╭━━━〔COPA DE PRUEBA〕━━━╮\n🪬 [CUARTOS] 🪬 \n『Ana 🇦🇷』<<:versus_:1>> 『 Bea 🇨🇱 』\n'
     '『Cami 🇻🇪』 『<:versus_:1> 『Dora<a:Per:2>』\n🌃 [S E M I F I N A L] 🌃\n'
     '**『 Ana 🇦🇷』<:versus_:1> 『Dora🇵🇪 』**\n🏯 [ G R A N - F I N A L] 🏯\n'
     '『Ana🇦🇷』<:versus_:1> 『』\n『 🉐』P O D I O『 🉐』\nCAMPEÓN [<:MEDALLAPRIMERLUGAR:3>] : Ana 🇦🇷\n'),
    ('FFA: la final «con comodín», el comodín entre paréntesis no es del lado (DESGRACIAS EN TOKYO VOL 21, 03/10)',
     '**[•SEMI - FINAL•]**\n▪️   [YINN 🇲🇦] 🆚 [PICHULAMC 🇦🇷]\n▪️   [TROT 🇪🇦] 🆚 [MARCOS 🇪🇦]\n'
     '▪️**[• FINAL•]**\n▪️ [(PICHULITA 🇦🇷) YINN 🇲🇦] 🆚 [TROT 🇪🇦 (ABYSSUS 🇨🇦)]\n'
     'YINN 🇲🇦 + (PICHULITAMC 🇦🇷) 🆚 TROT 🇪🇦 (ABYSSUS 🇨🇦)\n'),
    ('FFA: el cruce que espera rival, `⌞Geoka⌝ VS ⌞⌝`, no se pega con el de abajo (Dos Generaciones Vol 2, 01/10)',
     '`[ CUARTOS ]`\n\n⌞Soneto 🇪🇨⌝  <:VSF:17>  ⌞Oasis🇨🇱⌝ \n⌞Six🇦🇷⌝  <:VSF:17>  ⌞Sosa🇨🇱⌝ \n⌞Geoka 🇦🇷⌝  <:VSF:17>  ⌞⌝\n⌞Cinexfilo 🇻🇪⌝  <:VSF:17>  ⌞⌝  \n\n`[ SEMIFINALES ]`\n\n⌞⌝ <:VSF:17> ⌞⌝\n⌞⌝ <:VSF:17> ⌞⌝\n'),
    ("SNAKE RAP: `(< A >) ⚔️ (< B >)` y el cupo vacío `(< >)` (GALLOS DEL UNDER AMATEUR I, 07/10/2026)",
     "# ▌│█║▌║▌║ 🔑  LLAVES 🔑  ║▌║▌║█│▌\n\n> ]|I{•------» (Gallos del Under Amateur I «------•}I|[ \n\n\n## 4️⃣ Cuartos 4️⃣ \n\n--------------------- \n** (< Alexiz 🇦🇷 >) ⚔️ (< Cronox 🇨🇱 >)**    \n** (< Rayo 🇸 >) ⚔️ (< Majiztral >)**\n--------------------- \n** (< Geronimo🇻🇪 🇸 >) ⚔️ (< erian 🇧🇱 >)**    \n** (< Chop🇭🇳 >) ⚔️ (< Molt 🇨🇼 >)**\n--------------------- \n\n## 🧨 Semifinal 🧨 \n\n---------------------\n** (<  Cronox 🇨🇱 >) ⚔️ (< >)**    \n** (< >) ⚔️ (< >)**\n--------------------- \n\n## 🥉 Tercer y Cuarto Puesto 🥉 \n\n---------------------\n** (< >) ⚔️ (< >)**\n--------------------- \n\n## 🏆 GRAN FINAL 🏆 \n\n🔥-------------🔥 \n** (< >) ⚔️ (< >)**\n🔥-------------🔥"),
    ("los parecidos que todavía no se vieron: 【】 con 🗡️, «x» y «versus» (Dlx, 07/10/2026)",
     "【 CUARTOS 】\n【A 🇦🇷】 🗡️ 【B 🇨🇱】\n【C】 x 【D】\n【 FINAL 】\n【A 🇦🇷】 versus 【C】"),
    ("… 〔〕 con ✖️ y ⚡, con negrito",
     "**〔OCTAVOS〕**\n**〔Ana〕** ✖️ **〔Beto〕**\n〔Caro〕 ⚡ 〔Dani〕\nSEMIFINAL\n〔Ana〕 ✖ 〔Caro〕"),
    ("… ［］ 🥊, 《》 v/s, ⟨⟩ contra, ⟦⟧ 🤜🤛 y 〖〗 💥",
     "# CUARTOS\n［Ana］ 🥊 ［Beto］\n《Caro》 v/s 《Dani》\n⟨Eva⟩ contra ⟨Fer⟩\n⟦Gus⟧ 🤜🤛 ⟦Hugo⟧\n# FINAL\n〖Ana〗 💥 〖Caro〗"),
    ("… los corchetes de siempre con ⚔️ y ×",
     "[OCTAVOS]\n[A] ⚔️ [B]\n[C] × [D]\n[FINAL]\n[A] vs [C]"),
    ("… y lo que NO es un vs: el `X1` de FFA después del último lado",
     "**[•OCTAVOS DE FINAL•]**\n▪️   [SEBITA] 🆚 [MALVA] 🆚 [CRONOX] X1\n▪️   [VANDU] 🆚 [RUVIK]"),
    # 🔑 la etiqueta de la ronda con un emoji delante, o en sigla: dos llaves de verdad (ver `escuchar.ETIQUETA_CRUCE`)
    ("19 CUP FUTCARD VOL.3 (DDF, 21/10/2026): el emoji y «Batalla N:» / «Semi N:» no son del nombre",
     "🎤 19 CUP - FUTCARD EDITION VOL.3\n⚔️ CUARTOS DE FINAL\n🟢 Batalla 1: Carlos vs Drexx\n🟢 Batalla 2: Mco vs Miniboy\n"
     "🟢 Batalla 3: Desio vs Dominick\n🟢 Batalla 4: GHV vs Martinez vs Xclusivo\n🔥 SEMIFINALES\n"
     "🔴 Semi 1: CARLOS vs MINIBOY (SUPLENTE)\n🔴 Semi 2: DESIO vs MARTINEZ\n👑 GRAN FINAL\n💥 CARLOS  vs MARTINEZ (DEFAULT)\n"
     "🏅 PODIO\n🥇 Campeón: CARLOS\n🥈 Subcampeón: MARTINEZ\n🥉 Tercer Lugar: K DESIO\n"),
    ("19 CUP FUTCARD EDICIÓN 5 (DDF, 23/10/2026): el emoji y las siglas «C3:» y «SF2:» no son del nombre",
     "🏆 19 CUP FUTCARD EDICIÓN 5 🎃\n⚔️ CUARTOS DE FINAL\n\n🔹 C1: Pichulamc 🇦🇷  vs  VR\n🔹 C2: UZI  vs  BOTRAX\n"
     "🔹 C3: ISAC  vs  SHADOW\n🔹 C4: MAKMA vs  MARTINEZ\n\n🔥 SEMIFINALES\n\n💥 SF1: PICHULA vs  MINIBOY\n"
     "💥 SF2: ISAC  vs  MAKMA\n\n💀 GRAN FINAL\n\n👑 PICHULA  vs  MAKMAH\n\n🥇 CAMPEÓN: PICHULA\n🥈 SUBCAMPEÓN: MAKMAH \n"),
    ("… más etiquetas parecidas: en palabras, en negrita, con el número pegado y sin número",
     "# CUARTOS\n⚔️ Cuartos de final 1: ANA vs BEA\n🏆 Cruce 2: CAMI vs DORA\n**🔹 C3: EVA** vs FLOR\n🔹 **C4:** GIA vs HANA\n"
     "# SEMIFINALES\n🔥 Semifinales: ANA vs CAMI\n## 🔹 QF2: EVA vs GIA\n# FINAL\n> Gran Final: ANA vs EVA\n"),
    ("19 CUP HALLOWEEN (DDF, 31/10/2026): el «vs» que empieza el renglón es del de arriba, y el emoji de adorno se va",
     "📜 OCTAVOS DE FINAL\n\n⚔️ ANA 🇦🇷 (la bruja)\nvs BEA 🇨🇱\n\n\n⚔️ CAMI 🇻🇪 \n vs DORA (el payaso) 🇧🇷 \n\n⚔️ EVA (piñata) vs\nFLOR\n\n"
     "⚔️GIA 🇸🇦\n vs HANA 🇨🇴\n\n🩸 CUARTOS DE FINAL\n\n💀 ANA 🇦🇷 (la bruja) vs  DORA (el payaso) 🇧🇷 \n\n"
     "💀 FLOR\n vs HANA 🇨🇴\n\n🔥 SEMIFINALES\n\n⚡ ANA (la bruja) vs FLOR\n"),
    ("… y un «vs B» debajo de un título de ronda no se pega ni arriba ni abajo",
     "# CUARTOS\nvs BEA\nANA vs CAMI\nDORA vs EVA\n"),
    ("GALACTICOS VOL.15 (DDF, 02/11/2026): «MOMENTO DE LA NOCHE: AM vs Xclusivo» cuenta algo y no es una batalla",
     "🏯 [ G R A N - F I N A L] 🏯\n『makmah 🇻🇪 』<:versus_:1> 『 Xclusivo🇻🇪』\nCAMPEÓN [<:MEDALLAPRIMERLUGAR:1>] :Xclusivo🇻🇪\n"
     "MVP:evangelinne\nMOMENTO DE LA NOCHE: AM vs Xclusivo\nMejor batalla: ANA vs BEA\n"),
    ("FAT BATTLES (ACAD, 09/10/2026): con la ronda numerada, la bandera de adelante va atrás: «7. 🇺🇾 ATR» es «ATR 🇺🇾»",
     "## SORTEO DE OCTAVOS\n## 1. 🇨🇱 PANCHOK 🆚 DAMIAN 🇵🇪\n## 2 ALVA 🇲🇽 🆚 SHADOW 🇨🇴\n## 3. 🇺🇾 ATR 🆚 AGUS 🇦🇷\n# 🏆 CUARTOS 🏆\n"
     "## PANCHOK 🇨🇱 🆚 ATR 🇺🇾\n"),
    ("… y lo que NO es una etiqueta: la sigla sin dos puntos, la bandera en shortcode, la bandera, 🆚 y un emoji solo",
     "# CUARTOS\nC4 vs D4\ntnr :Espana: vs Six\nC4:Espana: vs D1\nT3 :Espana: vs G8\n🇨🇱 PANCHOK 🆚 DAMIAN 🇵🇪\n"
     "🏴‍☠️ SYEPORUTE vs VALDOZA\n💥 CARLOS vs NOA\nFinal Boss vs Semi\n"),
    # 🔢 EL DIALECTO DE LKR (22/11/2026): las dos llaves que avisaron «🧩 No pude leer una llave de LKR» (ver `escuchar._numeradas()`)
    ("LKR (22/11/2026): el número suelto de cada batalla, «# Enfrentamiento» de primera ronda y la final pegada a su título",
     "# Enfrentamiento\n1    🇲🇽 MC GLOCK 🆚 MOLUSCO🇦🇷 \n2   🇵🇪 DOMINICK 🆚  MINIBOY🇨🇱 \n3    🇻🇪 KEIDER 🆚 LIZE🇦🇷 \n"
     "4    🇨🇱 XERVO 🆚 ONZAS🇻🇪 \n5    🇨🇱 HEDORAH 🆚 LIAM🇭🇳 \n6    🇺🇾 LAST 🆚 MATTHIAS🇻🇪 \n7    🇻🇪 ISMEL 🆚 CÁLIZ🇲🇽 \n"
     "8    🇨🇴 SHADOW 🆚 SOUL B🇨🇱 \nCUARTOS\n1  🇦🇷 MOLUSCO VS MCO🇦🇷 \n2 🇦🇷 : LIZE VS HEDORAH🇨🇱 \n"
     "3 🇻🇪 MATTHIAS VS KING🇨🇴 \n4 🇨🇱 SOUL B VS LAST🇺🇾 \n\nSEMIS\n1 🇦🇷  MOLUSCO VS LIZE🇦🇷 \n2 MATTHIAS🇻🇪 VS SOUL B🇨🇱 \n"
     "FINAL MOLUSCO🇦🇷 VS SOUL B🇨🇱\nCAMPEÓN:MOLUSCO🇦🇷 \n@everyone"),
    ("… y la misma recién sorteada: sólo «# Enfrentamiento» y sus ocho batallas, sin ninguna otra ronda (son los octavos)",
     "# Enfrentamiento\n1    MC GLOCK 🆚 MOLUSCO\n2    DOMINICK 🆚  MINIBOY\n3    KEIDER 🆚 LIZE\n4    XERVO 🆚 ONZAS\n"
     "5    HEDORAH 🆚 LIAM\n6    LAST 🆚 MATTHIAS\n7    ISMEL 🆚 CÁLIZ\n8    SHADOW 🆚 SOUL B\n\n@everyone"),
    ("… y lo que NO es eso: números fuera de secuencia, tres batallas bajo «Enfrentamiento», la fase de grupos con número, "
     "y la final con dos que no pelearon arriba",
     "# Enfrentamiento\n3 ANA vs BEA\n19 vs CAMI\n7 DORA vs EVA\n\n### ENFRENTAMIENTO 1\nFLOR vs GIA\n"
     "# CUARTOS\n1 HANA vs IRIS\nJUANA vs KARLA\n# SEMIS\nHANA vs JUANA\nFINAL BOSS vs SEMI\n"),
    ("FFA: NEW GENESIS II (22/11/2026), triples de uno en cuartos y equipos de tres después",
     "**__ ↱  |🔌 NEW GENESIS II 🔌|  ↲__**\n\n●❯────────｢🉐 ｣────────❮●\n\n▪️ **[•CUARTOS DE FINAL•]**\n\n"
     "▪️   [CRONOX] 🆚 [LRS + TOKYO + MITO] 🆚 [MITYAR] \n▪️   [PICHULA] 🆚 [VANDU] 🆚 [LITKUNAI]\n"
     "▪️   [SIN LIMITES] 🆚 [ROMEO] 🆚 [OKAM]\n▪️   [OASIS] 🆚 [GARZXI] 🆚 [NC TAM]\n\n●❯────────｢💥 ｣────────❮●\n\n"
     "▪️**[•SEMI - FINAL•]**\n\n▪️   [LRS + TOKYO + MITO] 🆚 [OKAM + MOLUSCO + JULDA] \n"
     "▪️   [PICHULA + OASIS + RIZAS] 🆚 [NC + TAM + ZA]\n\n\n●❯────────｢ 🉐  ｣────────❮●\n\n\n▪️**[• FINAL•]**\n\n"
     "▪️ [ OKAM + MOLUSCO + JULDA ] 🆚 [ PICHULA + OASIS + RIZAS ]\n\n●❯────────｢🏆 ｣────────❮●\n\n\n"
     "🥇 **𝄆 CAMPEÓN: OASIS + PICHULA + RIZAS\n\n🥈 𝄆 SUB-CAMPEÓN: OKAM + MOLUSCO + JULDA**\n\n\n@everyone"),
    # 🏛️ el emoji del servidor de «vs» detrás de una viñeta (ACAD, 26/11/2026): ver `escuchar.VINETA_VS`
    ("ACAD: OPENING ESPECIAL PASHION #1 (26/11/2026), `<:emoji_7:…> A <:emoji_4:…> B`: el «vs» es un emoji cualquiera",
     "<:OEP_CUP:1573366620888367225> 𝙊𝙥𝙚𝙣𝙞𝙣𝙜 𝙀𝙨𝙥𝙚𝙘𝙞𝙖𝙡 𝙋𝙖𝙨𝙝𝙞𝙤𝙣 #𝟭 <:OEP_CUP:1573366620888367225> \n\n"
     "<:OEP_CUP:1573366620888367225>  --------------------------------- <:OEP_CUP:1573366620888367225> \n\n𝑪𝒖𝒂𝒓𝒕𝒐𝒔 \n\n"
     "<:emoji_7:1462319957340848169> Eclipse🇨🇱 <:emoji_4:1462318296324899020> alter🇵🇸\n"
     "<:emoji_7:1462319957340848169> Tuto palestina  <:emoji_4:1462318296324899020> Chuwin 🏴‍☠️ \n"
     "<:emoji_7:1462319957340848169> Pacheco <:emoji_4:1462318296324899020> epil 🇮🇱\n"
     "<:emoji_7:1462319957340848169> Chuwin 🏴‍☠️<:emoji_4:1462318296324899020> player🇻🇪\n\n"
     "<:OEP_CUP:1573366620888367225>  --------------------------------- <:OEP_CUP:1573366620888367225> \n\n𝑺𝒆𝒎𝒊𝒇𝒊𝒏𝒂𝒍𝒆𝒔 \n\n"
     "<:emoji_7:1462319957340848169> Eclipse🇨🇱 <:emoji_4:1462318296324899020> 1200\n"
     "<:emoji_7:1462319957340848169> Chuwin 🏴‍☠️  <:emoji_4:1462318296324899020>  Pacheco\n\n"
     "<:OEP_CUP:1573366620888367225>  --------------------------------- <:OEP_CUP:1573366620888367225> \n\n"
     "<:OEP_CUP:1573366620888367225> 𝑮𝑹𝑨𝑵 𝑭𝑰𝑵𝑨𝑳 <:OEP_CUP:1573366620888367225>\n\n"
     "<:LA_CREW:1573397461160956105> Eclipse🇨🇱  <:emoji_3:1462318255828893758> Chuwin 🏴‍☠️ \n\n"
     "<:OEP_CUP:1573366620888367225>  --------------------------------- <:OEP_CUP:1573366620888367225> \n\n"
     "🪙 𝓒𝓪𝓶𝓹𝓮𝓸́𝓷 : Eclipse🇨🇱\n🥈 𝓢𝓾𝓫𝓬𝓪𝓶𝓹𝓮𝓸́𝓷 : Chuwin 🏴‍☠️\n🏆 𝓜𝓥𝓟 𝓓𝓔 𝓛𝓐 𝓒𝓞𝓜𝓟𝓔: 1200 🇨🇷 \n@everyone \n"
     "# LOS VEO A LAS 15:45 🇨🇴"),
    ("… y lo que NO es eso: el mismo emoji en las dos puntas (un marco), una bandera o un podio en el medio, "
     "un lado vacío y la línea sin viñeta",
     "<:copa:1> CUARTOS <:copa:1>\n<:b:2> ANA <:ARG:3> BEA\n<:b:2> CAMI <:1erPuesto:4> DORA\n<:b:2> EVA <:c:5>\n"
     "FLOR <:c:5> GIA\n<:b:2> HANA <:c:5> IRIS\n<:b:2> JUANA <:c:5> KARLA\n"),
    # 👥 el guion que une a los de una pandilla (30/11/2026): ver `escuchar._equipos_con_guiones()`
    ('👥 WOF: WORLD OF FREE TOURNAMENT (#724, 28/11/2026), pandillas con guion pegado: `[Panchok-bloody-Lisenin]` son tres (Trelok: «PANCHOK-DLX-MAURO significa que es un team»)',
     '𓆩⚡𓆪 WORLD OF FREE — TOURNAMENT 𓆩⚡𓆪\n\n━━━━━━━━━━━━━━━━━━\n\n[CUARTOS DE FINAL]\n\n➡️ Krish 🆚 Last 🆚 DarkoMC\n\n➡️ Panchock 🆚 Bloody 🆚 Chop\n\n➡️ Dominick 🆚 Zaphyro 🆚 R-Flow\n\n➡️ Vice 🆚 Marcosq14 🆚 Monet\n\n[SEMIFINALES]\n\n➡️ [last-lizenin] 🆚 [Panchok-Bloddy]\n\n➡️ [fabris-Rflow] 🆚 [Vice-Marcos]\n\n[LA FINAL]\n\n➡️ [Panchok-bloody-Lisenin] 🆚 [Colesito-Fabris-marcos]\n\n🥇 CAMPEÓN:Panchok-bloody-lisenin\n\n🥈 SUBCAMPEÓN:\n\n𓆩⚡𓆪 WORLD OF FREE 𓆩⚡𓆪\n\n@everyone'),
    ('👥 CH: CELEBRITY DEATH MATCH Vol. V (#731, 29/11/2026), pandillas con guion y espacios: `[TONY - DARNBLESS - THO - COLESITO]` son cuatro',
     '# <:LogoCH:1226696424960426055><a:fuegopa:1226697211715256320> CELEBRITY DEATH MATCH (Vol. V) <a:fuegopa:1226697211715256320><:LogoCH:1226696424960426055>\n*(RANKED)*<:logocypherhood:1258928534743683176> \n\n **__[<a:PartyKirby:819352721085431859> OCTAVOS DE FINAL<a:PartyKirby:819352721085431859> ]__**\n\n<a:flecha44:1236785689098588201> [THO<a:bn_ARG:1220992543777489016>  ] <a:vsgif:1229698411272343582> [ SIN LIMITES <a:Peru:1163705579248820285> ]  <a:vsgif:1229698411272343582> [LZZ<a:bn_ARG:1220992543777489016>  ]  \n<a:flecha44:1236785689098588201> [NC <a:bn_ARG:1220992543777489016>   ] <a:vsgif:1229698411272343582> [OJITOS <a:CHILE:1340257073086205992>  ]  <a:vsgif:1229698411272343582> [ASSUAN <a:CHILE:1340257073086205992>  ]  \n<a:flecha44:1236785689098588201> [GEOKA <a:bn_ARG:1220992543777489016> ] <a:vsgif:1229698411272343582> [ZAFEYN <a:CHILE:1340257073086205992>]  <a:vsgif:1229698411272343582> [JAKIRUM <a:URU:1525029534972248085>  ]  \n<a:flecha44:1236785689098588201> [ COLESITO <a:COLOMBIA:1340257284617535562>  ] <a:vsgif:1229698411272343582> [KRONOS <a:MEX:1525028830241099899>  ]  <a:vsgif:1229698411272343582> [THE OG <a:VENEZUELA:1340259082711339039>  ]    \n<a:flecha44:1236785689098588201> [HAT <a:bn_ARG:1220992543777489016>   ] <a:vsgif:1229698411272343582> [TONY <a:bn_ARG:1220992543777489016>  ]  <a:vsgif:1229698411272343582> [DARNBLES <a:COLOMBIA:1340257284617535562>   ]   \n<a:flecha44:1236785689098588201> [XPLICIT <a:CHILE:1340257073086205992> ] <a:vsgif:1229698411272343582> [EBER <a:MEX:1525028830241099899>  ]  <a:vsgif:1229698411272343582> [ HAT <a:bn_ARG:1220992543777489016> ]  \n<a:flecha44:1236785689098588201> [FLOW REAL <a:bn_ARG:1220992543777489016>] <a:vsgif:1229698411272343582> [MAKMAH <a:VENEZUELA:1340259082711339039>  ]  <a:vsgif:1229698411272343582> [LEITER <a:BOLIVIA:1340256894341877821>  ]   <a:vsgif:1229698411272343582> [DIANA <a:bn_ARG:1220992543777489016>   ]\n<a:flecha44:1236785689098588201> [PARIA <a:bn_ARG:1220992543777489016> ] <a:vsgif:1229698411272343582> [FLA SH <a:MEX:1525028830241099899>   ]  <a:vsgif:1229698411272343582> [ CHAVETO <a:DOM:1525029476889530480>  ]    <a:vsgif:1229698411272343582> [DIANA <a:bn_ARG:1220992543777489016>   ] <a:vsgif:1229698411272343582> [WAYO <a:PARAGUAY:1340259055507083325>   ]\n\n### **__[<a:aliensote:1306633609033285762> CUARTOS DE FINAL<a:aliensote:1306633609033285762> ]__**\n\n<a:flecha44:1236785689098588201> [THO - LZZ  ] <a:vsgif:1229698411272343582> [TONY - DARNBLESS ] \n<a:flecha44:1236785689098588201> [NC - ASUAN ] <a:vsgif:1229698411272343582> [HAT - XPLICIT ] \n<a:flecha44:1236785689098588201> [ZAFE - GEOKA ] <a:vsgif:1229698411272343582> [MAKMAH - LEITER ] \n<a:flecha44:1236785689098588201> [COLESITO -  OG ] <a:vsgif:1229698411272343582> [PARIA - FLASH ] \n\n### **__[<a:dancing:1215579783253991445> SEMIFINAL<a:dancing:1215579783253991445> ]__**\n\n<a:flecha44:1236785689098588201>[COLESITO -  OG - FLASH ] <a:vsgif:1229698411272343582> [TONY - DARNBLESS - THO ] \n<a:flecha44:1236785689098588201>[ MAKMAH - LEITER - ZAFE] <a:vsgif:1229698411272343582> [HAT - XPIICIT - ASSUAN ] \n\n### ** [<a:Mundoamrillo:1230771261202763807> LA FINAL<a:Mundoamrillo:1230771261202763807> ] **\n\n<a:flecha44:1236785689098588201> [TONY - DARNBLESS - THO - COLESITO ] <a:vsgif:1229698411272343582> [MAKMAH - LEITER - ZAFE - HAT ] \n\n\n<a:1erLugar:1230786304044699759>`CAMPEÓN`: TONY - DARNBLESS - THO - COLESITO \n<a:2dolugar:1230786360202362902>`SUBCAMPEÓN`: MAKMAH - LEITER - ZAFE - HAT'),
    ('👥 … y el guion que es parte del nombre: `YIN-SON` y `Park-Ji Sung` ya pelearon solos, `R-Flow`, `Millonari-O` y `Agustín-51` no son dos nombres; `PANCHOK-DLX-MAURO`, que ya pelearon solos, sí es un equipo',
     'CUARTOS\n[YIN-SON 🇺🇸] vs [Park-Ji Sung 🇰🇷]\n[R-Flow] vs [Millonari-O]\n[PANCHOK] vs [DLX]\n[MAURO] vs [Agustín-51]\nSEMIFINALES\n[YIN-SON 🇺🇸] vs [R-Flow]\n[PANCHOK-DLX-MAURO] vs [Park-Ji Sung 🇰🇷]\nFINAL\n[YIN-SON 🇺🇸] vs [PANCHOK-DLX-MAURO]\n'),
    ('👥 … y en un uno contra uno, dos nombres con guion que nadie vio antes quedan como vinieron (la llave no es de equipos)',
     'SEMIFINALES\n[ANA] vs [BEA]\n[CAMI] vs [DORA]\nFINAL\n[JEAN-PAUL 🇫🇷] vs [MARIE-CLAIRE 🇫🇷]\n'),
    # 👥 la « x » y el número con bandera de las pandillas (01/12/2026): ver `escuchar._equipos_con_guiones()`
    ('👥 FFA: DEM UZBEKISTAN FECHA 2 (#468, 13/10/2026): `ERIK X NEMI X DELUX` y `NEMI X DELUX` son el equipo de cuartos escrito con « x », sin banderas',
     '# DEM UZBEKISTAN FECHA 2\n\n<@&1503288623544401930> \n\n`[ OCTAVOS ]`\n\n⌞AGUS⌝  <:VSF:1514914403101708288>  ⌞SNAKE⌝ <:VSF:1514914403101708288>  ⌞KONAN⌝ \n⌞COLESITO⌝  <:VSF:1514914403101708288>  ⌞sintext⌝ <:VSF:1514914403101708288>  ⌞SIX⌝ \n⌞MARTO⌝  <:VSF:1514914403101708288>  ⌞CHOP⌝ <:VSF:1514914403101708288>  ⌞SIN LIMITES⌝ \n⌞VANDU⌝  <:VSF:1514914403101708288>  ⌞YOR⌝ <:VSF:1514914403101708288>  ⌞BNA⌝  \n⌞CINEXFILO⌝  <:VSF:1514914403101708288>  ⌞LORD⌝ <:VSF:1514914403101708288>  ⌞NEMI⌝ \n⌞NC⌝  <:VSF:1514914403101708288>  ⌞ARIAXER⌝ <:VSF:1514914403101708288>  ⌞ICONOX⌝  \n⌞PICHULA⌝  <:VSF:1514914403101708288>  ⌞TAM⌝ <:VSF:1514914403101708288>  ⌞VELATZ⌝ \n⌞SAIK⌝  <:VSF:1514914403101708288>  ⌞XUBARU PRIME⌝ <:VSF:1514914403101708288>  ⌞WARAP⌝ \n\n\n`[ CUARTOS ]`\n\n⌞SEBITA⌝  <:VSF:1514914403101708288>  ⌞COLESITO + ZIGNOS⌝ \n⌞GEOKA⌝  <:VSF:1514914403101708288>  ⌞NEMI + DELUX + ERIK⌝ \n⌞PARK JING SUN⌝  <:VSF:1514914403101708288>  ⌞NC + ZA + GOCHO⌝\n⌞VELATZ⌝  <:VSF:1514914403101708288>  ⌞TAM + AGUS + VERC⌝  \n\n`[ SEMIFINALES ]`\n\n⌞SEBITA⌝ <:VSF:1514914403101708288> ⌞ERIK X NEMI X DELUX⌝\n⌞PARK JIN SUNG⌝ <:VSF:1514914403101708288> ⌞VERC + AGUS⌝\n\n`[ FINAL ]`\n\n**⌞PARK JING SUN⌝ <:VSF:1514914403101708288>  ⌞NEMI X DELUX\n\n<@&1503288623544401930> \n\n**__CAMPEON:__** PARK JING SUN\n**__SUBCAMPEON: __** DELUX X NEMI\n**__TERCER LUGAR: __** N/A\n**__M.V.P: __** DELUX X NEMI'),
    ('👥 FFA: LA ISLA DE OKINAWA V.2 (#492, 19/10/2026): `223🇦🇹-LIBERIA🇦🇪` es una pareja; el número con su bandera es alguien',
     '# <:FireP:1514522635009261648>☯️🗾 LA ISLA DE OKINAWA V.2 🗾☯️<:FireP:1514522635009261648>\n\n`[ CUARTOS ]`\n\n⌞**NC🇮🇶+SNAKE🇦🇷**⌝  🆚  ⌞TEO🇨🇴+DO-C🇵🇾⌝\n⌞LUZ🇨🇱+DYZZ🇨🇱⌝  🆚  ⌞**SNOW🇨🇴+VELATZ 🇨🇱**⌝  🆚  ⌞MAKMA🇻🇪+MOLUSCO🇦🇷⌝\n⌞MILLONARI-O(MC MILLO)🇵🇾+ZAIK🇪🇸⌝  🆚  ⌞DARNBLESS🇨🇴+UNDER🇨🇴⌝  🆚  ⌞TENOR🇻🇪+ZA🇦🇷⌝  🆚  ⌞**ANDRES🇨🇱+TAM🇻🇪**⌝\n⌞DREXX🇵🇪+ADRIAGNER🇳🇮⌝  🆚  ⌞**223🇦🇹-LIBERIA🇦🇪**⌝  🆚  ⌞PICHULITAMC🇦🇷+DELUX🇦🇷⌝  🆚  ⌞CALÍZ🇲🇽+SHADOW🇨🇴⌝ (×1)\n\n`[ SEMIFINALES ]`\n\n⌞NC🇮🇶+SNAKE🇦🇷⌝  🆚  ⌞**SNOW🇨🇴+PICHULA🇦🇷**⌝\n⌞**ANDRES🇨🇱+TAM🇻🇪**⌝  🆚  ⌞223🇦🇹-LIBERIA🇦🇪⌝\n\n`[ 3er y 4to Puesto ]`\n\n⌞NC🇮🇶+SNAKE🇦🇷⌝  🆚  ⌞**223🇦🇹-LIBERIA🇦🇪**⌝\n\n\n`[ FINAL ]`\n\n⌞**SNOW🇨🇴+PICHULA🇦🇷**⌝  🆚  ⌞ANDRES🇨🇱+TAM🇻🇪⌝\n\n🥇 **__CAMPEON:__** SNOW🇨🇴+PICHULA🇦🇷\n🥈 **__SUBCAMPEON: __** ANDRES🇨🇱+TAM🇻🇪\n🥉 **__TERCER LUGAR: __** 223🇦🇹-LIBERIA🇦🇪\n<:emoji_107:1514918706751471669> **__M.V.P: __** NC🇮🇶'),
    ('👥 … y la « x » que nadie vio antes en la llave sigue siendo un nombre (`ED X EDD`), y el número sin bandera también (`1 - ANA`)',
     'CUARTOS\n[NEMI + DELUX + ERIK] vs [GEOKA]\n[ED X EDD] vs [1 - ANA]\nSEMIFINALES\n[ERIK X NEMI X DELUX] vs [ED X EDD]\nFINAL\n[NEMI X DELUX] vs [ED X EDD]\n'),
]
# 📋 LA PLANTILLA DE LLAVE QUE SE RECOMIENDA (Dlx, 01/12/2026, «haz todos»): el ejemplo tiene que leerse igual en Python y
# en la página, que es lo que pedía el punto 5 del informe de las llaves. Vive en `bot/plantilla_llave.py`: si cambia, se
# rehace este caso (y `plantilla_llave.py --auto` mira además los ganadores, que este contrato no compara)
import plantilla_llave as _PL  # noqa: E402
INVENTADOS.append(('📋 LA PLANTILLA DE LLAVE recomendada (bot/plantilla_llave.py, 01/12/2026): una ronda por título, '
                   'una batalla por renglón con su bandera y el podio con el puesto escrito', _PL.EJEMPLO))


def rondas(texto):
    """Lo que la página tiene que leer igual: `[[ronda, [[lados…]…]]…]`."""
    return [[r, [list(b) for b in bs]] for r, bs in E.rondas_de(E.traducir(E.plano(texto)))]


def ganadores(texto):
    """Quién pasó, como la página lo tiene que decir igual (punto 32): `[[ronda, [lados], ganador, pasan]]` de
    `escuchar.resolver()` sin contexto —sin inscriptos, padrón ni menciones—, que es lo que la página sabe. `pasan` es
    cuántos pasan cuando no hay un ganador (0 si hay uno, o si no pasó nadie). Sin el TERCER LUGAR: el podio de Python
    arma esa batalla aunque la llave no la tenga, y la página no la dibuja."""
    out = []
    for r, lados, g, z in E.resolver(E.traducir(E.plano(texto))):
        if r == 'TERCER LUGAR':
            continue
        m = re.match(r'pasan (\d+)', z or '')
        out.append([r, list(lados), g or '', int(m.group(1)) if m else 0])
    return out


def armar_ganadores(archivo):
    """Rehace la lista `ganadores` del contrato desde un json `[{que, texto}]`, con las menciones tapadas."""
    with io.open(archivo, encoding='utf-8') as f:
        nuevos = json.load(f)
    with io.open(CASOS, encoding='utf-8') as f:
        d = json.load(f)
    d['ganadores'] = [{'que': c['que'], 'texto': tapar(c['texto']), 'batallas': ganadores(tapar(c['texto']))}
                      for c in nuevos]
    with io.open(CASOS, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    print('%d caso(s) de ganadores en %s' % (len(d['ganadores']), os.path.relpath(CASOS, BASE)))


def sumar(archivo):
    """🏁 Agrega (o rehace) llaves de verdad al contrato, en `casos` y en `ganadores`, desde un json `[{que, texto}]`: un caso
    por cada cosa que el lector leyó mal. `que` empieza con 🏁 y su número (19/12/2026)."""
    with io.open(archivo, encoding='utf-8') as f:
        nuevos = [{'que': '🏁 ' + c['que'].replace('🏁 ', ''), 'texto': tapar(c['texto'])} for c in json.load(f)]
    with io.open(CASOS, encoding='utf-8') as f:
        d = json.load(f)
    ya = {c['que'] for c in nuevos}
    d['casos'] = [c for c in d['casos'] if c['que'] not in ya] + [dict(c, rondas=rondas(c['texto'])) for c in nuevos]
    d['ganadores'] = [c for c in d.get('ganadores') or [] if c['que'] not in ya] + [
        dict(c, batallas=ganadores(c['texto'])) for c in nuevos]
    with io.open(CASOS, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    print('%d caso(s) sumados a %s' % (len(nuevos), os.path.relpath(CASOS, BASE)))


def tapar(texto):
    """Las menciones tapadas, numeradas en el orden en que aparecen."""
    ids = {}
    return re.sub(r'<@!?(\d+)>', lambda m: '<@%d>' % ids.setdefault(m.group(1), len(ids) + 1),
                  texto or '')


def armar(scan):
    """Los casos, desde un barrido guardado (`{servidores: {sv: {canales, hilos}}}`)."""
    with io.open(scan, encoding='utf-8') as f:
        d = json.load(f)
    casos = []
    for sv in ('FFA', 'SR', 'URBF'):
        info = (d.get('servidores') or {}).get(sv) or {}
        vistos = 0
        for c in (info.get('canales') or []) + (info.get('hilos') or []):
            if 'llave' not in (c.get('name') or '').lower() and 'llave' not in \
                    __import__('unicodedata').normalize('NFKD', c.get('name') or '').lower():
                continue
            for m in c.get('mensajes') or []:
                t = tapar(m.get('content') or '')
                if not E.es_llave(E.traducir(E.plano(t))) or vistos >= 5:
                    continue
                casos.append({'que': '%s · %s' % (sv, m.get('id')), 'texto': t, 'rondas': rondas(t)})
                vistos += 1
    for que, t in INVENTADOS:
        casos.append({'que': que, 'texto': t, 'rondas': rondas(t)})
    # ⚠️ LOS DE #VEREDICTOS SE QUEDAN: no salen de un barrido de llaves
    # 🔍 y tampoco las otras listas —`funa`, `llaves_v`, `ganadores` (punto 32)—, que tampoco salen de él y se perdían
    try:
        with io.open(CASOS, encoding='utf-8') as f:
            antes = json.load(f)
    except (OSError, ValueError):
        antes = {}
    otras = {k: v for k, v in antes.items() if k not in ('_leeme', 'casos', 'veredictos')}
    # 🏁 ni las llaves de verdad que se agregaron a mano con su número (`--sumar`)
    casos += [c for c in antes.get('casos') or [] if c['que'].startswith('🏁')]
    with io.open(CASOS, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(dict({'_leeme': 'El contrato entre escuchar.py y bot/paginas/llave_vivo.js. '
                                  'Se rehace con `python bot/llaves_casos.py --armar <scan>`; '
                                  'los de #veredictos, con `--veredictos <que> <filas.json>`.',
                        'casos': casos, 'veredictos': antes.get('veredictos') or []}, **otras),
                  f, ensure_ascii=False, indent=1)
    print('%d casos en %s' % (len(casos), os.path.relpath(CASOS, BASE)))


def vidas(filas):
    """Lo que la página tiene que leer igual de #veredictos: cada evento de
    vidas con sus batallas `[[A, B], ganador, nota]`, en orden."""
    return [{'n': e['n'], 'ronda': e['ronda'], 'terminada': e['terminada'],
             'batallas': [[list(b[0]), b[1], b[2]] for b in e['batallas']]}
            for e in E.veredictos(filas)]


def armar_veredictos(que, archivo):
    """Agrega (o rehace) un caso de #veredictos desde un json de filas
    `{id, canal, sv, g, autor, pub, ed, texto}`.

    ⚠️ LOS AUTORES VAN TAPADOS (`j1`, `j2`…), como las menciones: el repo es
    público, y para el lector sólo importa que sean distintos.
    """
    with io.open(archivo, encoding='utf-8') as f:
        filas = json.load(f)
    alias = {}
    for x in filas:
        x['autor'] = 'j%d' % alias.setdefault(x.get('autor') or '', len(alias) + 1) \
            if x.get('autor') else ''
        x['texto'] = tapar(x.get('texto') or '')
    with io.open(CASOS, encoding='utf-8') as f:
        d = json.load(f)
    ver = [c for c in d.get('veredictos') or [] if c['que'] != que]
    ver.append({'que': que, 'filas': filas, 'eventos': vidas(filas)})
    d['veredictos'] = ver
    with io.open(CASOS, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    print('%d caso(s) de veredictos en %s' % (len(ver), os.path.relpath(CASOS, BASE)))


def llaves_v(filas):
    """Lo que la página tiene que leer igual de una llave de #veredictos / #votaciones: sus batallas
    `[ronda, [lados], ganador, razón, [pasan]]`, en el orden en que se jugaron (`escuchar.llaves_de_veredictos()`)."""
    return [[[b[0], list(b[1]), b[2], b[3], list(b[4])] for b in L['batallas']]
            for L in E.llaves_de_veredictos(filas)]


def armar_llaves_v(que, archivo):
    """Agrega (o rehace) un caso de llave de #veredictos desde un json de filas, con los autores y las menciones
    tapados, como `armar_veredictos()`."""
    with io.open(archivo, encoding='utf-8') as f:
        filas = json.load(f)
    alias = {}
    for x in filas:
        x['autor'] = 'j%d' % alias.setdefault(x.get('autor') or '', len(alias) + 1) \
            if x.get('autor') else ''
        x['texto'] = tapar(x.get('texto') or '')
    with io.open(CASOS, encoding='utf-8') as f:
        d = json.load(f)
    lv = [c for c in d.get('llaves_v') or [] if c['que'] != que]
    lv.append({'que': que, 'filas': filas, 'llaves': llaves_v(filas)})
    d['llaves_v'] = lv
    with io.open(CASOS, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    print('%d caso(s) de llaves de veredictos en %s' % (len(lv), os.path.relpath(CASOS, BASE)))


#: 🔑 LAS NAVES DE FUNA QUE PASÓ DLX (29/09/2026): la fase de eliminación y el
#: podio con medallas, que la página tiene que leer igual que el ciclo. Son de
#: la pre-temporada y los nombres son los de las capturas; el rol del aviso
#: va con un id inventado.
FUNA = [
    ('Anything Goes Vol.15: 『』, sin ❌, final de tres y CAMPEON/SUBCAMPEON/TERCER LUGAR',
     '⚕️Anything Goes. Vol.15 Nave de Funa⚕️\n\n<@&1> ▋\n\n[ FASE DE ELIMINACIÓN ]\n\n'
     '『 Xplicit🇨🇱』\n『Rbk 🇻🇪』\n『Mco 🇦🇷』\n『Corrta🇯🇵』\n『Argenfifa🇦🇷』\n'
     '『sin limites🇵🇪』\n『Roda🇦🇹』\n『Khalil 🇨🇱』\n『 Matioo 🇪🇨 』\n『Laura 🇦🇷 』\n'
     '『Trot🇪🇸』\n『Kyle🇵🇪』\n『Kinkross🇪🇸』\n『NC🇦🇷』\n\n[ FINAL ]\n\n'
     '⌞ Argenfifa 🇦🇷 ⌝ 🆚 ⌞ NC🇦🇷 ⌝ 🆚 ⌞ sin limites🇵🇪 ⌝\n\n<@&1> ▋\n\n'
     'CAMPEON: NC🇦🇷\nSUBCAMPEON: sin limites🇵🇪\nTERCER LUGAR: Argenfifa 🇦🇷'),
    ('LA SUPERVIVENCIA (FFA, 05/11/2026): «CHYPHER», 💀 en los que cayeron, 🏅 pegado al cuarto y el podio sin batallas',
     '`[ORDEN DEL CHYPHER]`\n# ADRIANEX 💀  <a:8878spainflag:1> \n# PARK JI SUNG   <a:1048chileflag:2> \n'
     '# LRS <a:ARGENTINA:3> 💀 \n# LORDVIRUZZ<a:2786colombiaflag:4> 💀 \n# VANDU<a:2786colombiaflag:4> 🏅 **4to lugar**\n'
     '# DARNBLESS 💀  <a:2786colombiaflag:4> \n# trelok <a:2786colombiaflag:4> \n# VERC 🇨🇱  \n'
     '# lvel 💀  <a:9916venezuelaflag:5>\n\n🥇 : verc\n🥈 : park jing sun\n🥉 : trelok \n🏅 :vandu\n🥋 : verc, vandu '),
    ('Revo 2/5: «1 - [x] ❌», final de dos y el podio con medallas',
     'nave de funa:\n\n1 - [Black demon] ❌\n2 - [Darkomc] ❌\n3 - [Saiko] ❌\n4 - [Tam]\n'
     '5 - [Corazón de fleiva] ❌\n6 - [Diego] ❌\n7 - [Joba] ❌\n8 - [silence] ❌\n9 - [multi]\n'
     '10 - [Chekerau] ❌\n11 - [Guess]\n12 - [xubaru] ❌\n13 - [kyron] ❌\n14 - [dnk] ❌\n'
     '15 - [mussito] ❌\n16 - [rodopro] ❌\n\nFinal\n\n[Guess] 🆚 [tam]\n\n🥇 tam\n🥈 guess\n🥉 multi'),
    ('Revo 15/5: la cita de Discord, «⌞ x ⌝❌» y sin podio todavía',
     '[ NAVE DE FUNA ]\n\n<@&1> ▋\n\n[ FASE DE ELIMINACIÓN ]\n\n> ⌞ Dnk🇦🇷 ⌝ ❌\n'
     '> ⌞ Pwopwo🇦🇷 ⌝❌\n> ⌞ Heat🇵🇷 ⌝\n> ⌞ Sombra🇵🇷 ⌝\n> ⌞ Xubaru🇻🇪 ⌝ ❌\n> ⌞ Dryk🇵🇪 ⌝❌\n'
     '> ⌞ Blue🇵🇦 ⌝ ❌\n> ⌞ Bonais🇻🇪 ⌝ ❌\n> ⌞ Arkane🇵🇷 ⌝\n> ⌞ Valentin🇦🇷 ⌝ ❌\n'
     '> ⌞ Rodas🇵🇷 ⌝ ❌\n> ⌞ Nz🇲🇽 ⌝ ❌\n\n[ FINAL ]\n\n⌞ Heat🇵🇷 ⌝ 🆚 ⌞ Arkane🇵🇷 ⌝\n\n<@&1> ▋'),
    # 🔑 la de verdad (FFA, 03/10/2026): Dlx, «no detectó las llaves de nave de exterminación»
    ('NAVE DE EXTERMINACIÓN #1: «ELIMINADO #N», el adorno pegado al último y «Shisui (VELATZ)»',
     '↱🚀  | NAVE DE EXTERMINACION #1|   🚀  ↲\n\n●❯────────｢🉐 ｣────────❮●\n\n[•NAVE DE EXTERMINACION•]\n\n'
     '▪️MetriOdin🇪🇦 eliminado #1\n▪️Trot 🇪🇸 😂  ELIMINADO #2\n▪️Crk🇲🇽 🇨  ELIMINADO #2 \n▪️yinn🇲🇽 ♿ \n'
     '▪️luisito 🇦🇷 🏆  ELIMINADO #3\n▪️ Pichulamc🇦🇷 ✌️ ELIMINADO #2\n▪️Lrs🇦🇷 🙊 ELIMINADO #4\n'
     '▪️Six <:JUEZ:1514522595972878467>  ELIMNINADO #6\n▪️ Monet 🇲🇽 🉐  ELIMINADO #3\n▪️ snow🇨🇴 🎤\n'
     '▪️ Abyssus🇨🇦 ❤️ \n▪️ SOULSi 🇯🇵 🥵 ELIMINADO #4\n▪️CFM🇦🇷  ❌ ELIMINADO #3\n▪️Deuxs 🇨🇱 🥹 ELIMINADO #4\n'
     '▪️ Shisui (VELATZ) 🐏 \n▪️ MaYeuTyK 🇺🇾 <:734162traditionalartist:1514522640247689318> ELIMINADO #4\n'
     '▪️Molusco 🚱 ELIMINADO #5                                        ●❯────────｢💥 ｣────────❮●\n\n'
     '▪️[•SEMI - FINAL•]\n\n▪️VELATZ 🇨🇱 🆚 SNOW 🇨🇴\n▪️YINN 🇲🇦 🆚  ABYSSUS🇨🇦\n\n\n●❯────────｢ 🉐  ｣────────❮●\n\n\n'
     '▪️[• FINAL•]\n\n▪️ VELATZ 🇨🇱 🆚 YINN 🇲🇦\n●❯────────｢🏆 ｣────────❮●\n\n\n🥇 **𝄆 CAMPEÓN: \n\n🥈 𝄆 SUB-CAMPEÓN: \n\n'
     '🥉  𝄆 TERCER LUGAR: SNOW 🇨🇴'),
]


def funa(texto):
    """Lo que la página tiene que leer igual de una nave de funa."""
    fu = E.funa_de(texto)
    return {'fase': [[n, c] for n, c in fu] if fu else None,
            'medallas': {str(k): v for k, v in sorted(E.medallas_de(texto).items())},
            # en qué ronda cayó cada uno, si la llave lo dice («ELIMINADO #3»)
            'rondas': E.funa_rondas(texto)}


def armar_funa():
    """Rehace la lista `funa` del contrato, sin tocar las demás."""
    with io.open(CASOS, encoding='utf-8') as f:
        d = json.load(f)
    d['funa'] = [dict({'que': q, 'texto': t}, **funa(t)) for q, t in FUNA]
    with io.open(CASOS, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    print('%d caso(s) de nave de funa en %s' % (len(d['funa']), os.path.relpath(CASOS, BASE)))


def _self_check():
    with io.open(CASOS, encoding='utf-8') as f:
        d = json.load(f)
    casos = d['casos']
    mal = 0
    print('\n══ el lector de llaves: Python contra lo anotado ══\n')
    for c in casos:
        ok = rondas(c['texto']) == c['rondas']
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', c['que']))
    for c in d.get('veredictos') or []:
        ok = vidas(c['filas']) == c['eventos']
        mal += not ok
        print('   %s veredictos: %s' % ('✅' if ok else '🔴', c['que']))
    for c in d.get('funa') or []:
        ok = funa(c['texto']) == {'fase': c['fase'], 'medallas': c['medallas'], 'rondas': c.get('rondas')}
        mal += not ok
        print('   %s nave de funa: %s' % ('✅' if ok else '🔴', c['que']))
    for c in d.get('llaves_v') or []:
        ok = llaves_v(c['filas']) == c['llaves']
        mal += not ok
        print('   %s llave de veredictos: %s' % ('✅' if ok else '🔴', c['que']))
    # 🔍 quién pasó (punto 32): Python sigue dando lo anotado, y `node bot/llave_vivo_prueba.mjs` dice que la página también
    for c in d.get('ganadores') or []:
        ok = ganadores(c['texto']) == c['batallas']
        mal += not ok
        print('   %s quién pasó: %s' % ('✅' if ok else '🔴', c['que']))
    # 🌲 la tabla de letras parecidas es UNA, escrita tres veces: Python, la página y el vigía (12/10/2026)
    for js in ('paginas/llave_vivo.js', 'avisos.js'):
        with io.open(os.path.join(SCR, js), encoding='utf-8') as f:
            m = re.search(r"PARECIDAS = '([^'\n]*)'", f.read())
        ok = bool(m) and m.group(1) == E.PARECIDAS
        mal += not ok
        print('   %s la tabla de letras parecidas de %s es la de escuchar.py' % ('✅' if ok else '🔴', js))
    # 📋 la plantilla de llave (01/12/2026): que el ejemplo esté entre los casos, que el lector saque sus ocho batallas
    # con su ganador y que las copias del Worker y de la página no se separen (`bot/plantilla_llave.py`)
    pl = _PL.self_check()
    if not any(c['texto'] == _PL.EJEMPLO for c in casos):
        pl.append('el ejemplo no está entre los casos (rehacerlo con el de INVENTADOS)')
    for x in pl:
        print('   🔴 la plantilla de llave: %s' % x)
    if not pl:
        print('   ✅ la plantilla de llave: el lector la lee entera y sus copias coinciden')
    mal += len(pl)
    print('')
    return mal


if __name__ == '__main__':
    if '--auto' in sys.argv:
        sys.exit(1 if _self_check() else 0)
    if '--armar' in sys.argv:
        armar(sys.argv[sys.argv.index('--armar') + 1])
        sys.exit(0)
    if '--sumar' in sys.argv:
        sumar(sys.argv[sys.argv.index('--sumar') + 1])
        sys.exit(0)
    if '--llaves-v' in sys.argv:
        i = sys.argv.index('--llaves-v')
        armar_llaves_v(sys.argv[i + 1], sys.argv[i + 2])
        sys.exit(0)
    if '--veredictos' in sys.argv:
        i = sys.argv.index('--veredictos')
        armar_veredictos(sys.argv[i + 1], sys.argv[i + 2])
        sys.exit(0)
    if '--funa' in sys.argv:
        armar_funa()
        sys.exit(0)
    if '--ganadores' in sys.argv:
        armar_ganadores(sys.argv[sys.argv.index('--ganadores') + 1])
        sys.exit(0)
    print(__doc__)
