# -*- coding: utf-8 -*-
"""LAS LIGAS DE LOS SERVIDORES: cada batalla, como duelo, y la tabla de cada liga.

    python bot/ligas.py            qué leyó de Discord, sin escribir nada
    python bot/ligas.py --aplicar  y lo deja en datos/ligas.json (lo corre el ciclo)
    python bot/ligas.py --auto     el self-check, sin red ni archivos
    python bot/ligas.py --tablas   la tabla que publica cada liga (en texto) contra la leída: sólo comprueba

Dlx, 12/10/2026, a «¿qué hacemos con tantas ligas?»: *«1. A»* —las batallas de liga cuentan como DUELOS: el Ranking
Duelos y el Win%, y el Score no— y *«2. Me gusta»* —la pestaña «Ligas» del Ranking, con la tabla de cada una—. Y a la
Copa de Campeones, que no: *«cada liga tiene su inicio y su fin aleatoriamente… no podemos controlar eso»*. Por eso
acá no hay calendario de ligas: se lee lo que cada una publica, cuando lo publica.

DIEZ LIGAS EN TRES SERVIDORES, Y CADA SERVIDOR ESCRIBE A SU MANERA (relevado el 12/10/2026 leyendo sus canales):

    U   Urban Freestyle, las seis FMH   un título `# A VS B`, los votos de cada jurado y un cierre del host
    D1  DDF, FMS TITANS                 título, `# 👈 a - b` y `# GANADOR [REPLICA] X`
    D2  DDF, FMS PERU (y las dos nuevas) título, `**a PTB - b PTB**` y una mano: 🫲/👈 la izquierda, 🫱/👉 la derecha
    S   Snake Rap, Generations y New Chapter, en el mismo canal: el `PTB OFICIAL` es la batalla entera
    F   FRZ, la FZ LEAGUE                cada jornada cerrada en un mensaje: «X VENCE DE MANERA DIRECTA A Y»
    FD  FDS, Perú y México (20/10/2026)  un mensaje por batalla: el título, los puntos de cada patrón, el `Total:` y el
                                        PTB del cierre (+500 directo, +300 y +100 con réplica); o «## Gana X» a secas.
                                        «por df» (no se presentó) no es una batalla. Tier 3: no cuentan como duelos
    K   LKR, Champions League y FMS     el título `# A vs B`, los puntos en otro mensaje y «GANADOR X» en otro más;
        Plaza Underground (21/10/2026)  «GANADOR Replica» o «Replica» abre la réplica. Tier 3: no cuentan como duelos

🔴 SÓLO CUENTA UNA BATALLA CON UN CIERRE QUE NO DEJA DUDAS. Los jurados deforman los nombres, votan con «# X» en la
misma conversación en que se discute, hay réplicas de réplicas y un cierre puede llegar horas después como respuesta a
un voto viejo (Carimex, 04/10). Lo que se puede leer sin adivinar es el CIERRE: el «X GANA DIRECTO / EN REPLICA» del
host, el `+3` / `+2` del PTB TOTAL, «X Por N Puntos» con N ≥ 2 sin réplica, el `GANADOR` de DDF, la mano de FMS PERU y
el `PTB OFICIAL` de Snake. Una batalla sin eso queda PENDIENTE: no suma ni resta. Un duelo inventado ensucia el Win%
de dos personas y no falla en ningún lado.

⚠️ EL REPO ES PÚBLICO: no se guardan los mensajes —traen la charla de los jurados—, sólo cada batalla: quiénes, quién
ganó, cómo, en qué jornada y de qué mensaje sale. Como `datos/veredictos.json`.

⚠️ Y ESTOS CANALES NO SON DE EVENTOS: sus categorías están en `categorias_fuera` (`datos/servidores.json`), así el
lector de llaves no arma eventos con ellos. Se lo comía: una «RÉPLICA FINAL» de Carimex quedó como la llave «FINAL MCO
🆚 FORCE». Si se suma una liga acá, su categoría va allá.

🏟️ CADA LIGA COMO UN TORNEO (Dlx, 14/10/2026: «Rework de la página de Ligas», «Flyers en Publicaciones e Historias»,
«Encuesta ¿quién gana la liga?» y «Ligas en el Inicio»). Además de los veredictos se lee el canal de ANUNCIOS de cada
liga (`an`), y de ahí salen dos cosas:

    el FLYER         la última imagen que publicó (el afiche de su batalla o de su jornada), re-alojada en R2
                     (`subir_flyer()`): el link de Discord vence a las horas, así que una página que lo usara mostraría
                     una imagen rota al día siguiente. Sin la copia en R2 no hay flyer —«sin dato no hay pieza»—
    la PRÓXIMA FECHA lo que el anuncio DICE: «nos vemos este Domingo 18 de Octubre» (FMH España), «HOY la sede…»
                     (FMH Andes) o la marca de Discord `<t:…>`. Con hora SÓLO si es la marca o una hora con bandera,
                     como en `cuando.py`; si no, el día solo. «Tienen plazo HASTA el 24» no es una fecha: es un límite

Y la ENCUESTA «¿quién gana la liga?»: las opciones son la tabla y cierra cuando la liga termina (`vota()`). Cuándo
termina una liga no lo dice nadie —cada servidor la arranca y la cierra cuando quiere—, así que se toma como terminada
a las `CIERRA_DIAS` sin batallas, salvo que haya una próxima fecha anunciada.

🏆 DESDE EL 11/11/2026 HAY TEMPORADAS, Y LAS LIGAS NUEVAS ENTRAN SOLAS (Dlx: «Sí, del 1 al 3», y «asegúrate de que el bot
detecte una nueva liga… y cuando una liga acabe que siga en un álbum especial como LIGAS COMPLETADAS»):

    el campeón     lo que su servidor ANUNCIA cierra la temporada (`campeon_en()`); lo que no anuncia nadie se le
                   pregunta a Dlx en ✅ Decidir, como antes, y la liga que se queda sin canales se pregunta ya
    la temporada   `temporadas()` parte las batallas en cada cierre: la siguiente arranca de cero, y la que terminó va
                   entera a «Ligas completadas» (`para_web()`, `completadas`) con sus cartas, que ya no cambian
    las nuevas     `descubrir()` mira las categorías de los servidores: la que tiene forma de liga, un lector que la
                   entiende y se está jugando entra a `LIGAS` sola (`datos/ligas.json`, `nuevas`), y su categoría sale
                   de los eventos (`marcar_fuera()`)
"""
import datetime as dt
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
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
import nombres as _NB  # noqa: E402  cuál de los dos y la misma grafía: las reglas del lector de llaves

SALIDA = os.path.join(BASE, 'datos', 'ligas.json')

#: cada liga: nombre, servidor, familia de formato y sus canales. `emoji`: en Snake Rap las dos ligas comparten canal y
#: las separa el emoji del título del PTB OFICIAL (y del afiche).
#: 📢 `an`: el canal donde anuncia (de ahí, el flyer y la próxima fecha) y `cc`: el país cuya hora vale para «hoy» o «el
#: domingo». Relevado el 14/10/2026: las FMH publican un afiche por batalla en «Anuncios-<liga>» (1080×1350); DDF anuncia
#: en «Noticias» (World Series con afiche; Titans y Perú, sólo texto: sin flyer); Snake Rap, en «enfrentamientos»
LIGAS = {
    # 🏳️ `df_cuenta` en FMH y FDS (25/12/2026): lo dicen SUS tablas. Con los 3 puntos del DF, Natsuki 10, Instinto 3 (FMH
    # Tricolor), Sol 17, Artezzy 14 y MC Arepa 13 (FDS Perú) dan justo; sin ellos a cada uno le faltaban 3 por DF
    'fmh-albiceleste': {'n': 'FMH Albiceleste', 'sv': 'URBF', 'fam': 'U', 'vre': r'(?:FMH|MASTER\s+HONGO).*ALBICELESTE|ALBICELESTE.*(?:FMH|MASTER\s+HONGO)', 'ver': '1511968616025952347',
                        'tabla': '1511968417412939897', 'an': '1511968150218866728', 'cc': 'AR', 'df_cuenta': True},
    'fmh-andes': {'n': 'FMH Andes', 'sv': 'URBF', 'fam': 'U', 'vre': r'(?:FMH|MASTER\s+HONGO).*ANDES|ANDES.*(?:FMH|MASTER\s+HONGO)', 'ver': '1511969253325017178',
                  'tabla': '1511969122961850448', 'an': '1511969014782365846', 'cc': 'CL', 'df_cuenta': True},
    'fmh-carimex': {'n': 'FMH Carimex', 'sv': 'URBF', 'fam': 'U', 'vre': r'(?:FMH|MASTER\s+HONGO).*CARIMEX|CARIMEX.*(?:FMH|MASTER\s+HONGO)', 'ver': '1511969585770004532',
                    'tabla': '1511969454794477598', 'an': '1511969434531528814', 'cc': 'MX',
                    # 🃏 «# Mierdatax vs Mierplink» (26/09/2026) es una broma escrita como título —se leen Kasaatx y Plink
                    # deformados—, no una batalla: nadie se llama así, nunca cerró y quedaba «Sin veredicto todavía» en la
                    # página (auditoría del 19/11, punto 42). No hay regla que la separe de un nombre raro de verdad: va
                    # por su mensaje
                    'anular': {'1553440578547748988': 'no es una batalla: «Mierdatax vs Mierplink», una broma, 26/09/2026'}, 'df_cuenta': True},
    'fmh-tricolor': {'n': 'FMH Tricolor', 'sv': 'URBF', 'fam': 'U', 'vre': r'(?:FMH|MASTER\s+HONGO).*TRICOLOR|TRICOLOR.*(?:FMH|MASTER\s+HONGO)', 'ver': '1511973074973626428',
                     'tabla': '1511972739215261917', 'an': '1511972607338221680', 'cc': 'CO', 'df_cuenta': True},
    'fmh-under': {'n': 'FMH Under', 'sv': 'URBF', 'fam': 'U', 'vre': r'(?:FMH|MASTER\s+HONGO).*UNDER|UNDER.*(?:FMH|MASTER\s+HONGO)', 'ver': '1527565480003637268',
                  'tabla': '1527565426622726236', 'an': '1527564677641404487', 'cc': 'VE', 'alias': {'GUTI': 'GUTY'}, 'df_cuenta': True},
    'fmh-espana': {'n': 'FMH España', 'sv': 'URBF', 'fam': 'U', 'vre': r'(?:FMH|MASTER\s+HONGO).*ESPA[NÑ]A|ESPA[NÑ]A.*(?:FMH|MASTER\s+HONGO)', 'ver': '1511973539438399590',
                   'tabla': '1511973442033946644', 'an': '1512167830919839844', 'cc': 'ES',
                   # 🎤 las dos EXHIBICIONES del 10/11/2026 contra FMH Under: el renglón «# EXHIBICIÓN» va arriba del
                   # título y el lector no lo leía (`_u()` ya sí). Guardadas antes del arreglo, la relectura no las saca
                   'anular': {'1569825320960528424': 'exhibición: ORTIZ VS ERIAN (FMH Under), 10/11/2026',
                              '1569835629045485740': 'exhibición: MOTERA VS TOKIO (FMH Under), 10/11/2026'}, 'df_cuenta': True},
    'fms-titans': {'n': 'FMS Titans', 'sv': 'DDF', 'fam': 'D1', 'vre': r'TITANS', 'ver': '1551345471086272542',
                   'tabla': '1550947722385694871', 'an': '1566583195304992808', 'cc': 'PE'},
    'fms-peru': {'n': 'FMS Perú', 'sv': 'DDF', 'fam': 'D2', 'vre': r'FMS\s+PER[UÚ]', 'ver': '1556501721004376105',
                 'tabla': '1556501553609834557', 'an': '1556501776272724078', 'cc': 'PE'},
    'fms-tricolor': {'n': 'FMS Tricolor', 'sv': 'DDF', 'fam': 'D2', 'vre': r'FMS\s+TRICOLOR', 'ver': '1557529352529387600',
                     'tabla': '1557528234885779587', 'an': '1557529416605761557', 'cc': 'CO'},
    # 🔴 DDF rehízo sus canales el 01/11/2026: los de antes dan 404 y `_mensajes()` se callaba. Ver `ubicar()`
    'fms-world-series': {'n': 'FMS World Series', 'sv': 'DDF', 'fam': 'D2', 'vre': r'FMS\s+WORLD\s+SERIES', 'ver': '1566514198584889344',
                         'tabla': '1566513665081868450', 'an': '1566583919388795021', 'cc': 'CO'},
    'snake-generations': {'n': 'Snake League Generations', 'sv': 'SR', 'fam': 'S', 'vre': r'SNAKE\s+LEAGUE', 'ver': '1167906700452446218',
                          'tabla': '1117080676416638977', 'emoji': 'snkliga', 'an': '1117081139702665236', 'cc': 'AR'},
    'snake-new-chapter': {'n': 'Snake New Chapter', 'sv': 'SR', 'fam': 'S', 'vre': r'NEW\s+CHAPTER', 'ver': '1167906700452446218',
                          'tabla': '1544074821506437140', 'emoji': 'newchapter', 'an': '1117081139702665236',
                          'cc': 'AR'},
    # 🔱 FRZ entró a la Liga el 14/10/2026 y Dlx decidió que su FZ LEAGUE va a Ligas, como las FMH. No tiene veredicto
    # por batalla: su canal «resultados» publica cada jornada entera ya cerrada («X VENCE DE MANERA DIRECTA A Y»), así
    # que `ver` es ese canal. `tit`: el encabezado de lo suyo (el mismo canal trae la FMS World Series de FRZ), y
    # `reemplaza`: se lee la temporada más nueva entera; la de antes queda guardada, separada (`_temporada_nueva()`)
    'fzl': {'n': 'FZ League', 'sv': 'FRZ', 'fam': 'F', 'vre': r'FZ\s*LEAGUE|\bFZL\b', 'ver': '961680549712396408', 'tabla': '845072946829721701',
            'an': '838599987280609300', 'cc': 'PE', 'tit': r'\bFZ\s+LEAGUE\b|\bFREESTYLE\s+ZONE\s+LEAGUE\b',
            'reemplaza': True, 'dia': '1051594155152920716'},
    # 🎙️ FDS entró el 20/10/2026 como Tier 3 (Dlx: «crea su página del servidor y añade sus ligas, pero no cuentes para la
    # Liga Global nada aún»): sus dos ligas van acá y NO cuentan como duelos (`duelos()` salta a los bajados). Cada una
    # tiene su categoría —anuncios, fechas, resultados y tabla—: `ver` es «resultados» (un mensaje por batalla, cerrado
    # con el PTB), `an` es «fechas» (la jornada con sede, la marca de Discord y el afiche) y `tabla` es una imagen
    'fds-peru': {'n': 'FDS Perú', 'sv': 'FDS', 'fam': 'FD', 'vre': r'FDS\s*PER[UÚ]', 'ver': '1540179968879890452',
                 'tabla': '1540180092058210414', 'an': '1540179843017080845', 'cc': 'PE', 'df_cuenta': True},
    'fds-mexico': {'n': 'FDS México', 'sv': 'FDS', 'fam': 'FD', 'vre': r'FDS\s*M[EÉ]XICO', 'ver': '1558967211820065239',
                   'tabla': '1558967354946363513', 'an': '1558967030777126922', 'cc': 'MX', 'df_cuenta': True},
    # 👑 LKR, dado de alta desde el Dashboard el 21/10/2026 (Tier 3): sus dos ligas, con la familia K. `ver` es su canal de
    # veredictos; `an`, el de anuncios (la Champions) o el de batallas confirmadas (la FMS, que publica ahí)
    'lkr-champions': {'n': 'Champions League LKR', 'sv': 'LKR', 'fam': 'K', 'vre': r'CHAMPI?ONS?\s*LE(A)?GUE',
                      'ver': '1560753316768653343', 'tabla': '1559772874183540786', 'an': '1559772764704084128', 'cc': 'MX'},
    'lkr-fms-plaza': {'n': 'FMS Plaza Underground', 'sv': 'LKR', 'fam': 'K', 'vre': r'PLAZA\s*U[BN]DERGROUND',
                      'ver': '1561974380341497867', 'tabla': '', 'an': '1561974281041092638', 'cc': 'MX'},
    # 🏟️ las tres que LKR abrió a fines de octubre (encontradas el 04/11/2026 mirando sus llamadas). Las escribe a su
    # manera: «# MAKMA +3PTO», «# TOKIO+3», «# TEITO X LA MINIMA». FMS Tricolor publica en «Resultados», no en «Veredicto»
    'lkr-fms-tricolor': {'n': 'FMS Tricolor LKR', 'sv': 'LKR', 'fam': 'K', 'vre': r'FMS\s+TRICOLOR',
                         'ver': '1565416431745634374', 'tabla': '1565416907409064057', 'an': '1565416157463191634', 'cc': 'CO'},
    'lkr-fms-latam': {'n': 'FMS LATAM', 'sv': 'LKR', 'fam': 'K', 'vre': r'FMS\s+LATAM',
                      'ver': '1566520848591093781', 'tabla': '1566520642529001683', 'an': '1566520559087521832', 'cc': 'MX'},
    'lkr-fms-espana': {'n': 'FMS España', 'sv': 'LKR', 'fam': 'K', 'vre': r'FMS\s+ESPANA',
                       'ver': '1566535333254795466', 'tabla': '1566535121224343632', 'an': '1566534624165892157', 'cc': 'ES'},
    # 🇪🇸 FMS Ceuta (CEU, Tier 3), 16/11/2026: escribe como LKR —el host es el mismo Krish— más «# +3 PUNTOS TROT», los DF
    # en un renglón y la réplica con su propio título (ver `PUNTOS_ANTES`). Esperó en `ligas_esperan` hasta tener esto
    'ceu-fms-ceuta': {'n': 'FMS Ceuta', 'sv': 'CEU', 'fam': 'K', 'vre': r'FMS\s*CEUTA', 'cat': '1554209799221157888',
                      'ver': '1554210754150932520', 'tabla': '1554210034697769021', 'an': '1552349616861618287', 'cc': 'ES',
                      'df_cuenta': True, 'alias': {'ZIARKI': 'IVAN', 'ANDY': 'ANDY MC'},
                      # «# REPETIMIENTO DE JORNADA 2 LAST VS SANTZ» (16/10) reemplazó la de Last en la jornada 2, «#
                      # LAST VS MCGLOCK» (03/10): su tabla del 20/10 le da 13 a Last, y con esa batalla serían 15
                      'anular': {'1556037547639967785': 'repetida: LAST VS SANTZ, «REPETIMIENTO DE JORNADA 2»'},
                      # 🆕 la T2 publica sus resultados en «resultados-1️⃣» —«# MAIN EVENT / Marcos 🇪🇸 +3 pt», con la imagen
                      # y sin el rival— y la cartelera en «enfrentamientos» (`resultados_sueltos()`)
                      'res': '1571584513597898924', 'enf': '1554210560067764224'},
}
# 👥 UFL Premier son CUATRO ligas en los mismos canales (leído el 25/12/2026; hasta ese día eran una sola tabla mezclada, con
# los de Andes debajo de los de Carimex). `gente`: que se separan por su plantel (`planteles()`), con los que su servidor nunca
# listó. `inicio`: el intento de agosto se suspendió y no cuenta. `corto`: su line-up dice sólo «CARIMEX»
for _lid, _n, _v, _corto, _cc, _gente in (
        ('ufl-andes', 'UFL Andes', r'UFL\s+ANDES', '', 'CL', []),
        ('ufl-tricolor', 'UFL Tricolor', r'UFL\s+TRICOLOR', '', 'CO', []),
        ('ufl-carimex', 'UFL Carimex', r'UFL\s+CARIMEX', r'LINE\s*UP.*CARIMEX', 'MX', []),
        ('ufl-argenspana', 'UFL Argenspaña', r'UFL\s+ARGENSPANA', '', 'AR',
         ['Mayeutyk', 'Ritmo', 'Micronico', 'Leyenda', 'Toxico', 'LVS', 'Shadow', 'Mosquitrap'])):
    LIGAS[_lid] = {'n': _n, 'sv': 'UFLUC', 'fam': 'K', 'vre': _v, 'corto': _corto, 'cc': _cc, 'gente': _gente, 'inicio': '2026-10-03',
                   'cat': '1540443060591403069', 'ver': '1540456567155982336', 'an': '1540456184828399626',
                   'tabla': '1540456888309784787', 'df_cuenta': True}
#: 🏟️ la clave de KV con los canales de cada liga, para el vigía de las batallas (`ligasRonda()` en bot/avisos.js)
CLAVE_VIGIA = 'ligas:vigia'
#: las familias que el vigía sabe leer mientras pasan (`bot/ligas_vivo.js`). Las FMH publican el título al arrancar; LKR,
#: casi con el cierre: ahí sólo sale el resultado rápido. Snake, DDF, FRZ y FDS publican al final: el ciclo les alcanza
FAM_VIGIA = ('U', 'K')
#: 🗳️ la encuesta «¿quién gana la liga?» cierra a los tantos días sin batallas (y sin una fecha anunciada por delante):
#: es lo único que dice que una liga terminó. Ver `vota()`
CIERRA_DIAS = 21
#: la clave de KV que lee el Worker para validar cada voto (`validarVotoLiga()` en bot/avisos.js). Ver `para_kv()`
CLAVE_KV = 'ligas:votar'
#: 🖼️ el flyer re-alojado: a qué ancho se achica y con qué calidad (lo más grande que lo dibuja la página son ~520 px)
# 🔎 1200 y 88 (antes 720 y 82; Dlx, 12/11/2026: «que todo esté siempre en HD»): el afiche se ve a pantalla completa en
# las historias y grande en la página de cada liga. Los ya subidos quedan como están; los nuevos salen así
ANCHO_FLYER, CALIDAD_FLYER = 1200, 88
#: cuántos mensajes del canal de anuncios se leen por corrida (un solo pedido: los flyers, la fecha y quién organiza)
ANUNCIOS_LEER = 100
#: cuántas fechas (jornadas) de cada liga viajan a la página, las más nuevas (van en el detalle, no en el lobby)
FECHAS_WEB = 40
#: 🖼️ cuántos afiches de cada liga viajan a la galería, y cuántos nuevos se suben a R2 por corrida (la primera vez son
#: muchos: así entran de a poco y la corrida no se alarga)
FLYERS_WEB, FLYERS_SUBIR = 12, 4
# 🟩 UNA IMAGEN DE UN SOLO COLOR NO ES UN AFICHE (21/11/2026, Dlx: «arréglalo tú»). FMS Ceuta anunció «ALFINLPAPA» con un
# cuadrado verde liso de 1284×1277 —así está en Discord, no es nuestra conversión— y la página lo mostraba como su
# flyer en Ligas y en Publicaciones. `subir_flyer()` mide el desvío del gris y, si es casi cero, no lo sube y lo anota
# en `lisos` de la liga, así no se vuelve a bajar en cada corrida. `LISOS_CONOCIDOS`: los que ya estaban guardados
# antes de esta regla (el ciclo los saca de `flyer` y `flyers` en la próxima vuelta)
LISO_DESVIO = 4.0
LISOS_CONOCIDOS = {'ceu-fms-ceuta': {'1570079229809270914'}}
LISOS = {}                      # los que encontró esta corrida: {liga: {id}}
#: 🧑‍⚖️ cuántos del staff de cada liga, y cuántos días sigue alguien en la lista sin publicar en sus canales
STAFF_WEB, STAFF_DIAS = 12, 60
#: 🔔 cuánto dura una novedad para «Seguir la liga» (lo que lee el vigía de `bot/avisos.js`)
NOV_HORAS = 48
#: los puntos de la tabla: directa 3 y 0; réplica 2 y 1 (así puntúan las FMH y Snake: «+3 directo; en réplica +2 el
#: ganador y +1 el perdedor»)
PUNTOS = {'directa': (3, 0), 'replica': (2, 1)}
#: cuántos mensajes se leen de cada canal por corrida, y cuántos la primera vez (la temporada entera)
PAGINAS, PAGINAS_PRIMERA = 2, 8

EMOJI = re.compile(r'<a?:(\w+):\d+>')
BANDERA = re.compile('[\U0001F1E6-\U0001F1FF]')
#: el separador de los dos lados: ` VS `, 🆚, `<:VSAzul:…>`, `<:vs:…>`, `<:versus_:…>`, `<:VS8:…>`
#: 🏳️ y pegado a una bandera: «# MARTÍNEZ🇺🇾VS DEUX🇨🇱» (FMH Andes, J1) no se leía y la batalla no existía (29/10/2026)
SEP = re.compile(r'(?:\s|(?<=[\U0001F1E6-\U0001F1FF]))(?:vs\.?|v/s|versus)(?:\s|(?=[\U0001F1E6-\U0001F1FF]))|🆚|'
                 r'<a?:\w*(?:vs|versus)\w*:\d+>', re.I)
JORNADA = re.compile(r'\bJORNADA\s*-?\s*(\d{1,2})\b|\bBATALLA\s+J\s*(\d{1,2})\b', re.I)
#: 🎤 un renglón que dice EXHIBICIÓN (sobre `_plano()`, sin tildes): la batalla que viene abajo no es de la liga (`_u()`)
EXHIBICION = re.compile(r'\bEXHIBICION\b', re.I)
REPLICA = re.compile(r'\bR[EÉ]PLICA\b', re.I)
#: 🗓️ la jornada al final del título no es del nombre: «… - JORNADA 4» (FMH Under), «…| Jornada 2» (FDS) y, SIN
#: separador, «MOCHI vs PROSU jornada 1» (FMH Tricolor, 06/09/2026, msg 1546261125560270858). Se pedía la raya o la
#: barra, y quedó una persona «PROSU jornada 1» que no existe: `_quien()` buscaba «prosujornada1», ningún veredicto se le
#: pudo pegar y la batalla sigue «Sin veredicto todavía» en la página. Punto 42 de la auditoría del 19/11/2026. ⚠️ El
#: mismo en `lados()` de bot/ligas_vivo.js
COLA_JORNADA = re.compile(r'(?:\s*[-|]\s*|\s+)JORNADA\s*\d+.*$', re.I)
#: 🏷️ y la jornada ADELANTE, con sus dos puntos: «# JORNADA 1: marcos🇪🇸 vs Krish 🇪🇸» (FMS Arena, sus tres ligas, desde el
#: 01/12/2026). Se leía «JORNADA 1 marcos» como el nombre: cada persona salía en la tabla una vez por jornada y el
#: «Ganador: marcos» de abajo no se le podía pegar a nadie (de 39 batallas cerraban 15). Sólo con el separador después
#: del número: «REPETIMIENTO DE JORNADA 2 LAST» (FMS Ceuta) no empieza así y lo sigue leyendo `TIT_REP`. ⚠️ El mismo en
#: `lados()` de bot/ligas_vivo.js
ETIQUETA_RONDA = re.compile(r'^\s*(?:JORNADA|FECHA)\s*-?\s*\d{1,2}\s*[:.|-]\s*', re.I)
#: 🧾 «SUMATORIA TOTAL DEL BNA vs EIDP» (FMH Albiceleste, 29/08/2026, msg 1543067862237974548): el rótulo de una suma de
#: puntos, no una batalla, como el `PTB TOTAL` que `lados()` ya descarta. ⚠️ No se lee como el cierre de EIDP vs BNA:
#: el texto ya no está para ver qué decía (auditoría del 19/11, punto 42)
SUMATORIA = re.compile(r'\bSUMATORIA\b', re.I)
#: 🪧 «MC 1 vs MC 2» (FDS Perú, jornada 5, 10/11/2026, msg 1569678234612801619): la plantilla sin llenar, el mismo nombre
#: con otro número a cada lado. Es el «PARTICIPANTE 1» de las llaves (`escuchar.CAJA_CUPO`) escrito como título. Sobre
#: `clave()`: «mc1» y «mc2»
CUPO = re.compile(r'(.*?[a-z])(\d{1,2})')


def _letras(t):
    """El texto con las letras de fantasía en latinas (`escuchar.plano()`: `𝙺𝚁𝚃 𝚅𝚂` es `KRT VS`), con sus tildes."""
    import escuchar as E
    return unicodedata.normalize('NFC', E.plano(str(t or '')))


def _plano(t):
    """`_letras()` y además en NFKD sin tildes: para buscar y comparar, no para mostrar."""
    t = unicodedata.normalize('NFKD', _letras(t))
    return ''.join(c for c in t if not unicodedata.combining(c))


def clave(nombre):
    """Para comparar dos nombres: sin emojis, banderas ni nada que no sea letra o número."""
    t = EMOJI.sub(' ', _plano(nombre))
    return re.sub(r'[^a-z0-9]', '', t.lower())


def limpio(nombre):
    """El nombre como se muestra: sin emojis propios, banderas, 🎮, negritas ni lo que va entre paréntesis."""
    t = EMOJI.sub(' ', _letras(nombre))
    t = BANDERA.sub(' ', t)
    t = re.sub(r'\([^)]*\)', ' ', t)
    t = ''.join(c for c in t if unicodedata.category(c)[0] in 'LNZ' or c in ".'-_")
    return re.sub(r'\s+', ' ', t).strip(' .-_')


def lados(linea, primera=False):
    """`(a, b, extra_a, extra_b)` de un título `# A VS B`, o `None`. `extra`: el 🎮 del ExtraPlayer (un invitado).
    `primera`: es el primer renglón del mensaje; ahí vale también un título SIN `#` que lleve 🆚 (FMS Coliseo, LKR,
    17/11/2026: «𝐕. 🇺🇾𝐋𝐀𝐒𝐓🇺🇾 🆚 🇦🇷𝐒𝐈𝐌𝐎𝐍…»)."""
    l = _letras(linea).strip()
    if not l.startswith('#') and not (primera and '🆚' in l):
        return None
    l = l.lstrip('#').strip()
    # 🆔 las menciones no son parte del nombre (21/11/2026, FMS Ceuta: «# MARCOS VS MOTE RA <@1320135304916762695>»
    # guardó «MOTE RA 1320135304916762695» como rapero, en la tabla y en la cinta de Ligas)
    l = re.sub(r'<(?:@[!&]?|#)\d+>|@everyone|@here', ' ', l).strip()
    if re.search(r'EXHIBICI[OÓ]N', _plano(l), re.I) or re.search(r'PTB|TABLA', _plano(l), re.I):
        return None
    # el logo de la liga y los fuegos que envuelven el título no son de nadie: se va todo emoji propio que no sea el VS
    partes = SEP.split(l)
    if len(partes) != 2:
        return None
    a, b = partes
    # 🏛️ el número romano de la batalla adelante («V. LAST», «IV. TOKIO»: FMS Coliseo), con su punto y un espacio
    a = re.sub(r'^\s*[IVXLC]{1,6}\.\s+', '', a)
    # 🏷️ «JORNADA 1: marcos» (FMS Arena): la jornada adelante tampoco es del nombre (`ETIQUETA_RONDA`)
    a = ETIQUETA_RONDA.sub('', a)
    # «… - JORNADA 4» al final del título de FMH Under, «…| Jornada 2» en el de FDS y «… jornada 1» sin nada (`COLA_JORNADA`)
    # 🔁 y «- RECUPERATIVA» (FMH España, 05/11/2026): «EFE - RECUPERATIVA» salía como si fuera su nombre, también en el chat
    b = COLA_JORNADA.sub('', b)
    b = re.sub(r'\s*[-|]\s*RECUPERATIVA\b.*$', '', b, flags=re.I)
    # 💥 «KUSOH VS RICARDFLEX 💥 MAIN EVENT» (FMS LATAM, 12/11/2026): «MAIN EVENT» no es parte del nombre
    b = re.sub(r'\s*[-|]?\s*\b(?:CO-?)?MAIN\s+EVENT\b.*$', '', b, flags=re.I)
    a = re.sub(r'^.*?\b(?:CO-?)?MAIN\s+EVENT\b\s*[:|-]?\s*', '', a, flags=re.I)
    ea, eb = '🎮' in a, '🎮' in b
    a, b = limpio(a), limpio(b)
    # en DDF Titans el título lleva «(REMPLAZO)»: `limpio()` ya lo saca
    if not (re.search(r'[A-Za-z]', a) and re.search(r'[A-Za-z]', b)) or len(a) > 40 or len(b) > 40:
        return None
    return a, b, ea, eb


def no_es_batalla(a, b):
    """¿Los dos lados de un título son de un rótulo (`SUMATORIA`) o de una plantilla sin llenar (`CUPO`), y no de dos
    personas? Punto 42 de la auditoría de los lectores (19/11/2026): leídas como batallas quedaban pendientes para
    siempre —nadie se llama «MC 1»— y salían en la página entre las «Sin veredicto todavía».

    ⚠️ EL TÍTULO SE LEE IGUAL y se deja afuera al final (`leer_liga()`, como una exhibición): lo que viene abajo en ese
    mensaje es de esa «batalla» y no se le pega a la de arriba. Si `lados()` lo descartara, un «# RÉPLICA» o un «DF» de
    ese mensaje marcaría a la anterior (`_u_cierre()` y `_fd()` miran `bats[-1]`). Y lo guardado pasa por acá también
    (`repasar()`)."""
    if SUMATORIA.search(_plano(a)) or SUMATORIA.search(_plano(b)):
        return True
    ca, cb = CUPO.fullmatch(clave(a)), CUPO.fullmatch(clave(b))
    return bool(ca and cb and ca.group(1) == cb.group(1) and ca.group(2) != cb.group(2))


def _quien(texto, a, b):
    """¿El texto nombra a `a` o a `b`? `'a'`, `'b'` o `None` (los dos o ninguno)."""
    t = clave(texto)
    ka, kb = clave(a), clave(b)
    ha = bool(ka) and ka in t
    hb = bool(kb) and kb in t
    if ha and hb:
        # el más largo gana si uno contiene al otro («SOL» y «SOLITARIO»)
        if ka in kb:
            return 'b'
        if kb in ka:
            return 'a'
        return None
    return 'a' if ha else 'b' if hb else None


def marca_replica(linea):
    """¿El renglón ES la marca de réplica (`# ⚔️ RÉPLICA ⚔️`, `**REPLICA DIRECTA**`, `# RÉPLICA FINAL`)? Que un jurado
    escriba «casi remonta para la réplica» no lo es: Force vs Campoy (Carimex, 05/10) fue directa y quedaba pendiente."""
    t = re.sub(r'[^a-z0-9]', '', EMOJI.sub(' ', _plano(linea)).lower())
    return bool(re.fullmatch(r'replica(\d|final|directa)?', t))


# ── familia U: Urban Freestyle ────────────────────────────────────────────
#: «DEUXS GANA DESPUÉS DE DOS RÉPLICA» (FMH Andes, 23/10/2026) también es en réplica
GANA = re.compile(r'^\W*(.+?)\s+GANA\s+(DIRECTO|DIRECTA|EN\s+(?:LA\s+)?R[EÉ]PLICA|DESPU[EÉ]S\s+DE\s+\w+\s+R[EÉ]PLICAS?)', re.I)
#: «# X POR 5 PUNTOS» y, en las primeras jornadas de FMH Andes, «# 🎖️ GANADOR 🎖️ · ** ZETRYKO 🇨🇱 X 9 pts **»: el que
#: gana y por cuánto (la victoria contra OEP de Zetryko quedaba pendiente, 29/10/2026)
POR_PUNTOS = re.compile(r'^[#*\s]*(.+?)\s+(?:POR|X)\s+([\d]+(?:[.,]\d+)?)\s*(?:PUNTOS?|PTS?|PTOS?)\b', re.I)
PTB_LINEA = re.compile(r'^\W*(.+?)\s*:\s*(\d+(?:[.,]\d+)?)\s*(?:\(\s*[\d.,]+\s*\))?\s*\**\s*(\+\s*[0-3])?', re.I)
#: 📊 el PTB de un lado: «ZIGNOS 🇩🇴 : 36.5 (109.5)» (el total entre paréntesis, si está) o «CINEXFILO 🇻🇪: 117 +2»
PTB_PAR = re.compile(r'^\W*(.+?)\s*:\s*(\d+(?:[.,]\d+)?)\s*(?:\(\s*(\d+(?:[.,]\d+)?)\s*\))?', re.I)


def _num(x):
    return float(str(x).replace(',', '.'))


def _u(msgs):
    """Las batallas de un canal de FMH: `[{id, t, a, b, ea, eb, j, gana, como}]` (`gana` vacío: pendiente)."""
    bats, j = [], None
    for m in msgs:
        texto = m.get('content') or ''
        # 🎤 «# EXHIBICIÓN» EN SU PROPIO RENGLÓN, ARRIBA DEL TÍTULO (FMH España, 10/11/2026: «# EXHIBICIÓN 🎤 FMH UNDER» y
        # abajo «# ORTIZ vs ERIAN»). `lados()` ya descarta la que lo dice en el título, pero ésta entraba como batalla de
        # la liga: Ortiz y Motera sumaron 3 cada uno y Erian y Tokio, que no son de la liga, salieron en la tabla. La
        # batalla se lee igual —sus veredictos tienen a quién pegarse y no cierran la de otro— y `leer_liga()` la deja
        # afuera, como un DF
        exh = False
        for l in texto.splitlines():
            p = _plano(l)
            lj = JORNADA.search(p)
            ls = lados(l)
            if lj and not ls:
                j = int(lj.group(1) or lj.group(2))
                continue
            if not ls and EXHIBICION.search(p):
                exh = True
                continue
            if ls:
                bats.append({'id': m['id'], 't': m['t'], 'a': ls[0], 'b': ls[1], 'ea': ls[2], 'eb': ls[3], 'j': j,
                             'gana': '', 'como': '', 'rep': False, 'df': False, 'por': None, 'ptb': None, 'exh': exh})
                exh = False
        if not bats:
            continue
        _u_cierre(texto, bats, m['id'], m['t'])
    for b in bats:
        if not b['gana'] and b['ptb'] and not b['rep']:
            # el PTB TOTAL sin marcas y sin réplica: gana el de más PTB si la diferencia es de victoria directa
            (pa, pb, x3) = b['ptb']
            dif = abs(pa - pb)
            if dif >= (6 if x3 else 2):
                b['gana'], b['como'], b['via'] = (b['a'] if pa > pb else b['b']), 'directa', 'total'
        if not b['gana'] and b['por'] and not b['rep'] and b['por'][1] >= 2:
            b['gana'], b['como'], b['via'] = b['por'][0], 'directa', 'corto'
    return bats


def _u_cierre(texto, bats, mid='', t=''):
    """Lo que dice un mensaje de FMH sobre la batalla que nombra (la última que tenga a esos dos)."""
    p = _plano(texto)
    lineas = [l for l in texto.splitlines() if l.strip()]

    # 🔴 LA QUE NOMBRA A LOS DOS, NO LA ÚLTIMA QUE TENGA A UNO (25/12/2026). «VELATZ : 32.5 / XCLUSIVO : 30.5 / VELATZ GANA
    # DIRECTO» (FMH Albiceleste, 23/09) no tenía título y dio vuelta Velatz vs Zignos, de 24 días antes: la ganó Zignos (los
    # tres jurados, el PTB y su propio resumen). Si el mensaje trae los puntajes de dos, tienen que ser esos dos
    puntuados = [mm.group(1) for l in lineas for mm in [PTB_PAR.match(EMOJI.sub(' ', _plano(l)).replace('**', ''))]
                 if mm and not re.search(r'PTB|GANA|TOTAL|JORNADA', mm.group(1), re.I) and len(clave(mm.group(1))) >= 2]
    puntuados = puntuados if len(puntuados) == 2 else []

    def batalla(*nombres):
        for b in reversed(bats[-8:]):
            if all(_quien(n, b['a'], b['b']) for n in nombres if n):
                if puntuados and not all(_lado_k(n, b['a'], b['b']) for n in puntuados):
                    continue
                return b
        return None
    # 📊 el PTB de cada lado, si el mensaje lo dice (para los números de la liga: el MVP de cada jornada, la mejor
    # batalla). No decide nada: quién ganó sale de los cierres de abajo.
    # ⚠️ EN LA ESCALA DEL PROMEDIO DE LOS JURADOS: «ZIGNOS: 36.5 (109.5)» es 36.5 —el promedio; entre paréntesis, la
    # suma de los tres—, y el «PTB TOTAL» es la suma, así que va dividido 3. Mezclar las dos escalas ponía a una batalla
    # de 183 «PTB» arriba de todas en Números (FMH España, 17/10/2026)
    pares = []
    total = bool(re.search(r'PTB\s+TOTAL', p, re.I))
    for l in lineas:
        mm = PTB_PAR.match(EMOJI.sub(' ', _plano(l)).replace('**', ''))
        if mm and not re.search(r'PTB|GANA|TOTAL|JORNADA', mm.group(1), re.I) and len(clave(mm.group(1))) >= 2:
            v = _num(mm.group(2))
            pares.append((mm.group(1), round(v / 3, 1) if total and not mm.group(3) else v))
    if len(pares) >= 2:
        b0 = batalla(pares[0][0], pares[1][0])
        if b0 and not b0.get('ptbv'):
            l0, l1 = _quien(pares[0][0], b0['a'], b0['b']), _quien(pares[1][0], b0['a'], b0['b'])
            if l0 and l1 and l0 != l1:
                b0['ptbv'] = (pares[0][1], pares[1][1]) if l0 == 'a' else (pares[1][1], pares[0][1])
    if re.search(r'\bDF\b', p) and len(lineas) <= 6:
        b = bats[-1]
        if _quien(texto, b['a'], b['b']) or re.search(r'\bDF\b', p):
            b['df'] = True
        return
    if any(marca_replica(l) for l in lineas):
        bats[-1]['rep'] = True
    for l in lineas:
        # «# GANA ALUVIÓN 🇨🇱» (Carimex, 04/10): el verbo adelante, y sólo vale después de la marca de réplica —antes es
        # el voto de un jurado—
        g2 = re.match(r'^\W*GANA\s+(.+)$', _plano(l), re.I)
        if g2 and not GANA.match(_plano(l)):
            b = batalla(g2.group(1))
            if b and b['rep'] and not b['gana']:
                lado = _quien(g2.group(1), b['a'], b['b'])
                if lado:
                    b['gana'], b['como'] = b[lado], 'replica'
            continue
        g = GANA.match(_plano(l))
        if g:
            b = batalla(g.group(1))
            # 🆕 y si esos dos no tienen título en el canal, es una batalla que se publicó sin él
            if not b and puntuados and t and _quien(g.group(1), *puntuados):
                b = {'id': mid, 't': t, 'a': limpio(puntuados[0]), 'b': limpio(puntuados[1]), 'ea': '🎮' in texto and
                     any('🎮' in l and clave(puntuados[0]) in clave(l) for l in lineas),
                     'eb': any('🎮' in l and clave(puntuados[1]) in clave(l) for l in lineas), 'j': bats[-1]['j'], 'gana': '',
                     'como': '', 'rep': False, 'df': False, 'por': None, 'ptb': None, 'exh': False}
                bats.append(b)
            if b:
                lado = _quien(g.group(1), b['a'], b['b'])
                if lado:
                    b['gana'] = b[lado]
                    b['como'] = 'directa' if g.group(2).upper().startswith('DIRECT') else 'replica'
            return
    # el PTB TOTAL (o un cierre de la forma «NOMBRE: 36.5 (109.5)»): dos renglones «NOMBRE: número [+N]»
    if re.search(r'PTB\s+TOTAL', p, re.I):
        pares = []
        for l in lineas:
            mm = PTB_LINEA.match(EMOJI.sub(' ', _plano(l)).replace('**', ''))
            if mm and not re.search(r'PTB\s+TOTAL', mm.group(1), re.I):
                pares.append((mm.group(1), float(mm.group(2).replace(',', '.')),
                              int(re.sub(r'\D', '', mm.group(3))) if mm.group(3) else None))
        if len(pares) >= 2:
            b = batalla(pares[0][0], pares[1][0])
            if b:
                x3 = bool(re.search(r'X\s*3', p, re.I))
                (na, pa, ma), (nb, pb, mb) = pares[:2]
                if _quien(na, b['a'], b['b']) == 'b':
                    (na, pa, ma), (nb, pb, mb) = (nb, pb, mb), (na, pa, ma)
                if ma in (2, 3) and mb not in (2, 3):
                    b['gana'], b['como'] = b['a'], 'directa' if ma == 3 else 'replica'
                elif mb in (2, 3) and ma not in (2, 3):
                    b['gana'], b['como'] = b['b'], 'directa' if mb == 3 else 'replica'
                else:
                    b['ptb'] = (pa, pb, x3)
        return
    for l in lineas:
        mm = POR_PUNTOS.match(_plano(l))
        if mm:
            b = batalla(mm.group(1))
            if b:
                lado = _quien(mm.group(1), b['a'], b['b'])
                if lado:
                    b['por'] = (b[lado], float(mm.group(2).replace(',', '.')))


#: 📋 el «RESUMEN DE RESULTADOS» que el host de FMH publica con la tabla: «- ZETRYCO 🇨🇱🌟 LE GANA A PANCHOK 🇨🇱 EN REPLICA.»
LE_GANA = re.compile(r'^\W*(.+?)\s+LE\s+GANA\s+A\s+(.+?)\s+(DIRECT[OA]|EN\s+(?:LA\s+)?R[EÉ]PLICA)\b', re.I)


def _lado_parecido(n, a, b):
    """`_quien()` y, si no alcanza, la grafía parecida: el resumen escribe «MARTINEZ» y el título «MARTYNEZ». Sólo
    entre los DOS de una batalla, así que no confunde a nadie más: el umbral es el de una letra cambiada."""
    q = _quien(n, a, b)
    if q:
        return q
    k = clave(n)
    ra, rb = (difflib.SequenceMatcher(None, k, clave(x)).ratio() for x in (a, b))
    if max(ra, rb) >= 0.8 and abs(ra - rb) >= 0.15:
        return 'a' if ra > rb else 'b'
    return None


def u_resumen(msgs, bats):
    """Completa con el RESUMEN del canal de la tabla las batallas que quedaron PENDIENTES. Es el cierre oficial del host
    y no deja dudas: «MARTINEZ 🇺🇾 LE GANA A FORZA 🇻🇪🎮 DIRECTO» cerró Martynez vs Forza, cuyo veredicto era un
    «# MARTYNEZ 🇺🇾» suelto (FMH Andes, 29/10/2026). Nunca pisa un resultado ya leído. Devuelve cuántas completó.
    `bats`: las listas de `leer_liga()`; se tocan en su lugar. Gana la batalla MÁS NUEVA con esos dos nombres."""
    n = 0
    for m in msgs:
        for l in (m.get('content') or '').splitlines():
            g = LE_GANA.match(EMOJI.sub(' ', _plano(l)))
            if not g:
                continue
            ga, pe, como = g.group(1), g.group(2), g.group(3)
            for b in sorted(bats, key=lambda x: x[1], reverse=True):
                la, lb = _lado_parecido(ga, b[3], b[4]), _lado_parecido(pe, b[3], b[4])
                if la and lb and la != lb:
                    if not b[5]:
                        b[5] = b[3] if la == 'a' else b[4]
                        b[6] = 'directa' if como.upper().startswith('DIRECT') else 'replica'
                        n += 1
                    break
    return n


# ── familia D1: FMS TITANS ────────────────────────────────────────────────
GANADOR = re.compile(r'^#*\s*GANADOR\s*(REPLICA\s*)?:?\s*(.*)$', re.I)
FLECHA_IZQ, FLECHA_DER = re.compile('👈|🫲'), re.compile('👉|🫱')


def _d1(msgs):
    bats, j = [], None
    for m in msgs:
        for l in (m.get('content') or '').splitlines():
            p = _plano(l)
            lj = JORNADA.search(p)
            ls = lados(l)
            if lj and not ls:
                j = int(lj.group(1) or lj.group(2))
                continue
            if ls:
                bats.append({'id': m['id'], 't': m['t'], 'a': ls[0], 'b': ls[1], 'ea': ls[2], 'eb': ls[3], 'j': j,
                             'gana': '', 'como': '', 'flecha': None, 'rep': False})
                continue
            if not bats:
                continue
            b = bats[-1]
            sin = EMOJI.sub(' ', p).strip()
            g = GANADOR.match(sin.lstrip('# '))
            if g:
                if re.match(r'\s*(DEFAULT|NADIE)', g.group(2) or '', re.I):
                    b['gana'] = ''
                    b['nulo'] = True
                    continue
                lado = _quien(g.group(2) or '', b['a'], b['b'])
                if not lado and b['flecha']:
                    lado = b['flecha']
                if lado:
                    b['gana'], b['como'], b['via'] = b[lado], 'replica' if (g.group(1) or b['rep']) else 'directa', 'corto'
                continue
            if re.match(r'^#?\s*X\b', sin) or REPLICA.search(sin):
                b['rep'] = True
            mp = PUNTAJE.search(sin)
            if mp and not b.get('ptbv'):
                b['ptbv'] = (_num(mp.group(1)), _num(mp.group(2)))
            iz, de = bool(FLECHA_IZQ.search(l)), bool(FLECHA_DER.search(l))
            if iz != de:
                # la flecha de la réplica nombra a alguien («# 👈 CRONOX»): manda el nombre
                b['flecha'] = _quien(sin, b['a'], b['b']) or ('a' if iz else 'b')
    return bats


# ── familia D2: FMS PERU ──────────────────────────────────────────────────
PUNTAJE = re.compile(r'(\d+(?:[.,]\d+)?)\s*(?:PTB)?\s*-\s*(\d+(?:[.,]\d+)?)', re.I)


def _d2(msgs):
    bats, j = [], None
    for m in msgs:
        for l in (m.get('content') or '').splitlines():
            p = _plano(l)
            lj = JORNADA.search(p)
            ls = lados(l)
            if lj and not ls:
                j = int(lj.group(1) or lj.group(2))
                continue
            if ls:
                bats.append({'id': m['id'], 't': m['t'], 'a': ls[0], 'b': ls[1], 'ea': ls[2], 'eb': ls[3], 'j': j,
                             'gana': '', 'como': '', 'rep': False, 'pts': False})
                continue
            if not bats or bats[-1]['gana']:
                continue
            b = bats[-1]
            sin = EMOJI.sub(' ', p).replace('*', '').strip()
            if re.match(r'^#\s*-{3,}', l.strip()):
                continue
            iz, de = bool(FLECHA_IZQ.search(l)), bool(FLECHA_DER.search(l))
            replica = (iz and de) or bool(re.search('❌|❎|⚔', l)) or bool(REPLICA.search(sin) and not (iz or de))
            mp = PUNTAJE.search(sin)
            if mp:
                b['pts'] = True
                if not b.get('ptbv'):
                    b['ptbv'] = (_num(mp.group(1)), _num(mp.group(2)))
            if replica:
                b['rep'] = True
                continue
            if iz != de and (b['pts'] or b['rep']):
                b['gana'], b['como'], b['via'] = b['a' if iz else 'b'], 'replica' if b['rep'] else 'directa', 'corto'
                continue
            # la réplica resuelta con el nombre solo: `# 🇵🇪SOL🇵🇪`
            if b['rep'] and l.strip().startswith('#'):
                lado = _quien(sin, b['a'], b['b'])
                if lado and len(clave(sin)) <= len(clave(b[lado])) + 2:
                    b['gana'], b['como'], b['via'] = b[lado], 'replica', 'corto'
    return bats


# ── familia S: Snake Rap ──────────────────────────────────────────────────
#: ⚠️ y con dos puntos: «PARTIM: 147 :3pts: / ZETA: 141 :0pts:» (24/09/2026) no se leía y a Partim le faltaban esos 3
PTB_SNAKE = re.compile(r'^\W*(.+?)\s*[-:=]\s*(\d+(?:[.,]\d+)?)\s*<a?:(\d)pts?:\d+>', re.I)


def _s(msgs, emoji):
    """Los `PTB OFICIAL` de la liga cuyo título lleva `emoji` (en minúsculas, sin `<:` ni el id)."""
    bats = []
    for m in msgs:
        texto = m.get('content') or ''
        if not re.search(r'PTB\s+OFICIAL', _plano(texto), re.I):
            continue
        prim = texto.strip().splitlines()[0] if texto.strip() else ''
        if emoji and not any(x.lower() == emoji for x in EMOJI.findall(prim)):
            continue
        filas = []
        for l in texto.splitlines()[1:]:
            mm = PTB_SNAKE.match(_plano(l).replace('*', ''))
            if mm:
                filas.append((limpio(mm.group(1)), int(mm.group(3)), '🎮' in l, _num(mm.group(2))))
        if len(filas) != 2:
            continue
        (a, pa, ea, ta), (b, pb, eb, tb) = filas
        if not a or not b or {pa, pb} not in ({3, 0}, {2, 1}):
            continue
        gana = a if pa > pb else b
        bats.append({'id': m['id'], 't': m['t'], 'a': a, 'b': b, 'ea': ea, 'eb': eb, 'j': None,
                     'gana': gana, 'como': 'directa' if max(pa, pb) == 3 else 'replica', 'ptbv': (ta, tb)})
    return bats


# ── familia F: FRZ, la FZ LEAGUE ──────────────────────────────────────────
#: «CEKO 🇦🇷 VENCE DE MANERA DIRECTA A BM 🇦🇷» y «CEIM 🇨🇱 VENCE TRAS RÉPLICA A BM 🇦🇷» (su canal «resultados»), y el
#: orden de su canal «tabla»: «CEKO 🇦🇷 VENCE A BM 🇦🇷 DE MANERA DIRECTA». Sobre el texto sin tildes (`_plano()`)
VENCE = re.compile(r'^[\W_]*(.+?)\s+VENCE\s+(?:(?:DE\s+MANERA\s+)?(DIRECTA|TRAS\s+REPLICA|EN\s+REPLICA)\s+A\s+(.+?)'
                   r'|A\s+(.+?)\s+(?:DE\s+MANERA\s+)?(DIRECTA|TRAS\s+REPLICA|EN\s+REPLICA))[\W_]*$', re.I)
TEMPORADA = re.compile(r'\bTEMPORADA\s+(\d{1,3})\b', re.I)


def _f(msgs, titulo):
    """Las batallas de la temporada MÁS NUEVA de una liga que publica cada jornada cerrada en un mensaje: el encabezado
    («FZ LEAGUE - TEMPORADA 16 JORNADA 9», que tiene que cumplir `titulo`) y un renglón por batalla.

    ⚠️ «SOL & VENUS DIVIDEN PUNTOS» no es un duelo con ganador: no entra (ni a la tabla ni a los duelos). La tabla
    oficial le da puntos a los dos; la de acá no los inventa —el link a la suya lo aclara—."""
    filas, suyos = [], set()
    for m in msgs:
        texto = m.get('content') or ''
        p = _plano(texto)
        t, j = TEMPORADA.search(p), JORNADA.search(p)
        if not (t and j):
            continue
        # el encabezado cambia de un año a otro: «FZ LEAGUE - TEMPORADA 16», «FREESTYLE ZONE LEAGUE - TEMPORADA 17» (22/11/2026,
        # seis batallas que no se leían). Con el emoji de las suyas, es la misma liga
        emo = set(re.findall(r'<a?:\w+:(\d+)>', next((x for x in texto.splitlines() if x.strip()), '')))
        if re.search(titulo, p, re.I):
            suyos |= emo
        elif not emo & suyos:
            continue
        bats = []
        for l in texto.splitlines():
            mm = VENCE.match(re.sub(r'\s+', ' ', EMOJI.sub(' ', _plano(l)).replace('*', '').replace('__', '')))
            if not mm:
                continue
            a, b = limpio(mm.group(1)), limpio(mm.group(3) or mm.group(4))
            # la temporada vieja traía menciones (`<@123>`) en vez de nombres: sin letras no es un nombre
            if not (re.search(r'[A-Za-z]', a) and re.search(r'[A-Za-z]', b)) or len(a) > 40 or len(b) > 40:
                continue
            como = 'directa' if (mm.group(2) or mm.group(5) or '').upper().startswith('DIRECT') else 'replica'
            bats.append((a, b, como))
        if bats:
            filas.append((int(t.group(1)), m, int(j.group(1) or j.group(2)), bats))
    if not filas:
        return []
    ult = max(f[0] for f in filas)
    out = []
    for temp, m, jor, bats in filas:
        if temp != ult:
            continue
        for i, (a, b, como) in enumerate(bats):
            # varias batallas por mensaje: cada una con su id (`<mensaje>-<orden>`), si no se pisarían al guardarlas
            out.append({'id': '%s-%d' % (m['id'], i), 't': m['t'], 'a': a, 'b': b, 'ea': False, 'eb': False, 'j': jor,
                        'gana': a, 'como': como})
    return out


def _orden(k):
    """Para ordenar las batallas por su id: el del mensaje y, si el mensaje trae varias (`<mensaje>-<orden>`), el orden."""
    p = str(k).split('-')
    return int(p[0]), int(p[1]) if len(p) > 1 and p[1].isdigit() else 0


# ── familia FD: Freestyle Discord Series (FDS Perú y FDS México, 20/10/2026) ──────────────────────────────────────
# Un mensaje por batalla en «resultados»: el título `# 🏅 A <:vs:> B | Jornada N 🏅`, los puntos de cada patrón (Easy,
# Hard, Temática, Rand, Minuto ida y vuelta, Deluxe), el `Total:` de cada lado y el PTB del cierre: `+500` al que gana
# directo (`-250` al otro), `+300` y `+100` cuando hubo réplica. Y los cierres cortos: `## Gana X`, `## Gana X por df`
# (el rival no se presentó: NO es una batalla, como el «dividen puntos» de FZL), `# GANADOR POR LA MINIMA Cine` en el
# mensaje de la réplica, y `# Gana : A 66 - B 60` sin título.
# ⚠️ AL CERRAR APODAN («Cine» y «Cinefilox» por CINEXFILO, «MC arepa» por MC AREPA): `_cual()` acepta el principio del
# nombre o un parecido claro de una palabra, siempre que el otro lado no se parezca. Y un «RESULTADOS 92 CINE - 87
# MCarepa» seguido de «REPLICA» no cierra nada: la réplica viene en el mensaje siguiente, con el mismo título.
GANA_FD = re.compile(r'^\W*GANA\s*:?\s*(.+?)\s*$', re.I)
MARCADOR_FD = re.compile(r'^\W*GANA\s*:?\s*(.+?)\s+(\d+(?:[.,]\d+)?)\s*-\s*(.+?)\s+(\d+(?:[.,]\d+)?)\s*$', re.I)
#: el PTB del cierre, un lado por renglón: «SOL: (+100)», «Cinexfilo: (-250)», «MC arepa +100»
PTB_FD = re.compile(r'^\W*(.+?)\s*:?\s*\(?\s*([+-])\s*(\d+)\s*\)?\s*$')
#: el total de un lado, sólo debajo de «Total:»: «SOL: (44.5)», «SOUL B : (36.5) -> +3 PTS»
TOTAL_FD = re.compile(r'^\W*(.+?)\s*:\s*\(\s*(\d+(?:[.,]\d+)?)\s*\)')
# 🏟️ FMS ARENA (Tier 3, 12/12/2026) escribe como FDS, un mensaje por batalla, con tres cosas más:
#:     «**Ganador: marcos🇪🇸 **» o «Ganador: **SNX🇻🇪 **»    el cierre (`GANADOR`, ya estaba), con «**Replica**» arriba si la hubo
#:     «Richard🇪🇨 : 122,5 PTB» / «MC Dl🇲🇽 ; 132,5 PTB»    el PTB de cada lado, sin el «Total:» de FDS
#:     «**No se disputo, perdieron los dos**»            nadie se presentó: no es una batalla (como el DF), y no queda
#:                                                       «Sin veredicto todavía» para siempre
#: «**Aun no se disputa**» es la batalla anunciada: sigue pendiente, y cuando la juegan editan ese mismo mensaje.
#: ⚠️ El PTB solo NO cierra: «Leonar-T 132,5 / Itohimo 132,5» y «Shadow 109,5 / Xplicittt 110» se decidieron en la
#: réplica, y en Medster vs Adriagner (FMS Chile, J1) no hay «Ganador» y los 247,5 son el doble de lo de siempre: puede
#: ser la suma con la réplica, y entonces serían 2 puntos y no 3. Queda pendiente
NO_JUGADA_FD = re.compile(r'\bNO\s+SE\s+(?:DISPUT[OÓ]|JUG[OÓ]|PRESENTARON)\b|\bPERDIERON\s+(?:LOS\s+)?(?:DOS|AMBOS)\b', re.I)
#: «## SE LA LLEVA MATO» (FDS Perú, J7): el mismo cierre que «## GANA MATO»
LLEVA_FD = re.compile(r'^\W*SE\s+LA\s+LLEVA\s*:?\s*(.+?)\s*$', re.I)
PTB_LADO_FD = re.compile(r'^\W*(.+?)\s*[:;]\s*(\d+(?:[.,]\d+)?)\s*(?:PTB|PBT)\b', re.I)


def _cual(texto, a, b):
    """Como `_quien()`, y si el texto no trae el nombre entero, por el principio o un parecido claro de alguna palabra
    (o de dos seguidas): «Cine» → Cinexfilo, «Cinefilox» → Cinexfilo, «MC arepa» → MC AREPA. `None` si no está claro."""
    r = _quien(texto, a, b)
    if r:
        return r
    ws = re.findall(r'[a-z0-9]+', EMOJI.sub(' ', _plano(texto)).lower())
    cands = [w for w in ws if len(w) >= 3] + [ws[i] + ws[i + 1] for i in range(len(ws) - 1)]

    def punt(k):
        best = 0.0
        for c in cands:
            if len(k) < 3:
                continue
            if c == k:
                v = 1.0
            elif len(c) >= 4 and k.startswith(c):
                v = 0.9
            else:
                v = difflib.SequenceMatcher(None, c, k).ratio()
            best = max(best, v)
        return best
    pa, pb = punt(clave(a)), punt(clave(b))
    if max(pa, pb) < 0.75 or abs(pa - pb) < 0.2:
        return None
    return 'a' if pa > pb else 'b'


def _fd(msgs):
    """Las batallas de una liga de FDS: `[{id, t, a, b, ea, eb, j, gana, como, df, ptbv}]`."""
    bats, j = [], None
    for m in msgs:
        texto = m.get('content') or ''
        lineas = [l for l in texto.splitlines() if l.strip()]
        for l in lineas:
            pl = _plano(l)
            ls = lados(l)
            lj = JORNADA.search(pl)
            if lj and not ls and l.lstrip().startswith('#'):
                j = int(lj.group(1) or lj.group(2))
                continue
            if ls:
                bats.append({'id': m['id'], 't': m['t'], 'a': ls[0], 'b': ls[1], 'ea': ls[2], 'eb': ls[3],
                             'j': int(lj.group(1) or lj.group(2)) if lj else j, 'gana': '', 'como': '', 'rep': False,
                             'df': False})
                continue
            mm = MARCADOR_FD.match(EMOJI.sub(' ', pl).replace('*', '').strip())
            if mm:
                a, b = limpio(mm.group(1)), limpio(mm.group(3))
                if re.search(r'[A-Za-z]', a) and re.search(r'[A-Za-z]', b) and len(a) <= 40 and len(b) <= 40:
                    bats.append({'id': m['id'], 't': m['t'], 'a': a, 'b': b, 'ea': False, 'eb': False, 'j': j,
                                 'gana': a, 'como': 'directa', 'rep': False, 'df': False})
        if not bats:
            continue
        # el cierre habla de la última batalla: FDS cierra cada una en su mensaje o en el siguiente (la réplica)
        b = bats[-1]
        if b['gana'] or b['df'] or b.get('nulo'):
            continue
        if any(marca_replica(l) for l in lineas):
            b['rep'] = True
        pares, totales, en_total, ptb_lado = [], [], False, []
        for l in lineas:
            pl = EMOJI.sub(' ', _plano(l)).replace('*', '').strip()
            # «No se disputo, perdieron los dos» (FMS Arena): no se jugó. «Aun no se disputa» no: es presente
            if NO_JUGADA_FD.search(pl) and not lados(l) and not b['gana']:
                b['nulo'] = True
                break
            ml = PTB_LADO_FD.match(pl)
            if ml and not lados(l):
                ptb_lado.append((ml.group(1), _num(ml.group(2))))
            if re.match(r'^\W*TOTAL\b', pl, re.I):
                en_total = True
                continue
            if en_total:
                mt = TOTAL_FD.match(pl)
                if mt and len(totales) < 2:
                    totales.append((mt.group(1), _num(mt.group(2))))
                if len(totales) >= 2 or re.match(r'^\W*(PTB|PBT|R[EÉ]PLICA)\b', pl, re.I):
                    en_total = False
            mp = PTB_FD.match(pl)
            if mp and not lados(l):
                pares.append((mp.group(1), int(mp.group(3)) * (-1 if mp.group(2) == '-' else 1)))
                continue
            g = GANA_FD.match(pl)
            if g and re.search(r'\bDF\b', pl, re.I):
                b['df'] = True
                break
            gd = GANADOR.match(pl)
            ll = LLEVA_FD.match(pl)
            quien = gd.group(2) if gd else (g.group(1) if g and not MARCADOR_FD.match(pl) else
                                            ll.group(1) if ll else '')
            if quien and not b['gana']:
                lado = _cual(quien, b['a'], b['b'])
                if lado:
                    b['gana'], b['como'], b['via'] = b[lado], 'replica' if b['rep'] else 'directa', 'corto'
        if b['df'] or b.get('nulo'):
            continue
        # el PTB de cada lado sin «Total:» (FMS Arena): sólo para mostrarlo, nunca decide quién ganó
        if not totales and len(ptb_lado) == 2:
            totales = ptb_lado
        if len(totales) == 2 and not b.get('ptbv'):
            la, lb = _cual(totales[0][0], b['a'], b['b']), _cual(totales[1][0], b['a'], b['b'])
            if la and lb and la != lb:
                b['ptbv'] = (totales[0][1], totales[1][1]) if la == 'a' else (totales[1][1], totales[0][1])
        if not b['gana'] and len(pares) >= 2 and pares[0][1] != pares[1][1]:
            la, lb = _cual(pares[0][0], b['a'], b['b']), _cual(pares[1][0], b['a'], b['b'])
            if la and lb and la != lb:
                b['gana'] = b[la if pares[0][1] > pares[1][1] else lb]
                b['como'] = 'replica' if (b['rep'] or max(pares[0][1], pares[1][1]) == 300) else 'directa'
    return bats


# ── familia K: LKR, la Champions League y la FMS Plaza Underground (21/10/2026) ───────────────────────────────────
# Cada batalla en varios mensajes de su canal de veredictos: el título `# Shadow 🇨🇴 vs Mc_Glock 🇲🇽`, los puntos de cada
# jurado («Shadow - X - I - X: 3.5», «Matthias🇻🇪 : 4») y el cierre, «GANADOR GLOCK» o «Ganador Matthias 🇻🇪». «Replica»
# solo, o «GANADOR Replica», abre la réplica, que se cierra con otro «GANADOR». Y al cierre también le dicen por el apodo
# («GLOCK» por Mc_Glock, «SOUL» por Soul B): lo resuelve `_cual()`, como en FDS. Sin cierre, la batalla queda pendiente.
#: «# MAKMA +3PTO», «# TOKIO+3»: quien suma 3 ganó directo; quien suma 2, en réplica (el +1 es del que perdió)
#: 🏁 y con la «W» de la victoria atrás: «# LEONAR T +3🇲🇽W» (LKR Champions League, 14/12/2026) no cerraba ninguna batalla
MAS_PUNTOS = re.compile(r'^#*\s*(.+?)\s*\+\s*([23])\s*(?:PTOS?|PTS?|PUNTOS?)?\s*(?:W(?:IN)?)?\s*$', re.I)
#: «# TEITO X LA MINIMA»
X_MINIMA = re.compile(r'^#*\s*(.+?)\s+X\s+LA\s+MINIMA\b', re.I)
#: 🧮 EL PUNTAJE DE CADA UNO, AUNQUE NO HAYA CIERRE (FMS LATAM, 15/11/2026; Krish, que la organiza: «la liga de LKR que
#: yo organizo está mal»). De ocho batallas de su jornada 1, seis se cerraban sólo con los números:
#:     KUSOH 14 VS LVEL 8 · Afinpapa 11 - 8,5 ismel · 15 = LAST  10= SHADOW · LAST 10 X 5 = 50  TMAX 6 X 5 = 30
#: y uno por renglón: «Ricardflex 13,5» / «Teito 13». El «X 5 = 50» es lo que vale en SU tabla: cuenta el de antes; la suma
#: «Hirex 1 + 1,5 + 0,5 = 3» cuenta por su total. Gana el de más puntos —directa, o en réplica si los números vinieron
#: después de la marca—, salvo que un cierre diga otra cosa. Números antes de una réplica sin resolver: pendiente.
NUM_K = r'\d+(?:[.,]\d+)?'
POR_K = re.compile(r'(%s)\s*[X×]\s*\d+\s*=\s*%s' % (NUM_K, NUM_K), re.I)
SUMA_K = re.compile(r'(?:%s\s*\+\s*)+%s\s*=\s*(%s)' % (NUM_K, NUM_K, NUM_K))
MENCION = re.compile(r'<[@#][!&]?\d+>')
#: «15 = LAST 10= SHADOW … # LAST»: el cierre en el mismo renglón que los puntajes
CORTE_K = re.compile(r'\s+(?=#)')
#: «me equivoqué es Kusoh 11 Ismel 9» bajo «# Kusoh vs snx»: el rival era otro
CORRIGE = re.compile(r'EQUIVOC|EQUIVOQU', re.I)
#: «# MASINO +2 LAST +1», «# SOUL B +2🇨🇱 SIN L. +1🇵🇪» (FMS Plaza y FMS España): los puntos de la tabla de los dos; gana el
#: único que suma 2 o 3
MAS_PAR = re.compile(r'([^+]*?[A-Za-z][^+]*?)\s*\+\s*([0-3])(?![\d.,])')
#: 🚫 «(BATALLA POR DEFAULT)» y «(PUNTOS CEDIDOS)» en el título (FMS Plaza: nueve así): como el DF de las otras ligas, no
#: es una batalla que cuente, aunque traiga números
DF_K = re.compile(r'\bDEFAULT\b|PUNTOS\s+CEDIDOS|\(\s*DF\s*\)|NINGUNO\s+VINO', re.I)
# 🇪🇸 FMS CEUTA (CEU, 16/11/2026; Dlx: «Yes, here», a escribirle su lector). Escribe con el mismo lector que LKR, más esto:
#: «# +3 PUNTOS TROT», «+2 PTS LAST», «+3 pto 30 ptb IVAN», «+1 PUNTO A EMI»: el número ANTES del nombre. 🔴 Leído como
#: puntaje, «TROT: 62 / KRISH: 56.4 / # +3 PUNTOS TROT» le daba la batalla a Krish (TROT 3), y Trot fue campeón invicto.
#: El +1 es del que perdió o del empate: no cierra nada
PUNTOS_ANTES = re.compile(r'^#*\s*\+?\s*([0-3])\s*(?:PUNTOS?|PTOS?|PTS?|PT)\b\.?\s*(?:A\s+)?(?:\d+(?:[.,]\d+)?\s*PTB\s+)?'
                          r'(.*?)\s*(?:\+\s*\d.*)?$', re.I)
#: «MARCOS DF», «TEITO 2 DF´S», «NINGUNO VINO»: esa batalla no se jugó (con el nombre de uno de los dos, o «ninguno»)
DF_LINEA = re.compile(r'\bDF(?:\W?S)?\b|NINGUNO\s+VINO', re.I)
#: «# REPLICA LAST VS SANTZ», «# LAST VS MARCOS REPLICA 1»: la réplica de la batalla de arriba, no otra. «REPETIMIENTO DE
#: JORNADA 2» es una revancha: la batalla es la misma gente
TIT_REP = re.compile(r'^(?:R[EÉ]PLICA|REPETIMIENTO\s+DE\s+JORNADA\s*\d*)\s+|\s+R[EÉ]PLICA(?:\s*\d+)?$', re.I)
#: 🤝 UN PUNTO PARA CADA UNO NO ES UN GANADOR (12/12/2026). «# MATTHIAS +1 / # SOUL B + 1» (FMS Argentina de LKR, J1, tres
#: así) y «# +2 AMBOS (FALTA DE JURADOS)» (UFL Premier, 28/10): la liga repartió puntos sin batalla. Quedaban «Sin
#: veredicto todavía» para siempre; ahora son `nulo`, como «perdieron los dos»: ni batalla ni pendiente. Un +1 solo es
#: el del que perdió y no cierra nada (sigue esperando el +2 o el +3 del otro). ⚠️ El mismo en `lineaK()` de ligas_vivo.js
UNO_K = re.compile(r'^#*\s*(.+?)\s*\+\s*1\s*(?:PTOS?|PTS?|PUNTOS?)?\s*$', re.I)
AMBOS_K = re.compile(r'^#*\s*\+\s*[0-3]\s*(?:PTOS?|PTS?|PUNTOS?)?\s*(?:A\s+)?AMBOS\b|^#*\s*AMBOS\s*\+\s*[0-3]\b', re.I)


def _horas(t1, t2):
    """Horas entre dos instantes ISO; sin fecha que se entienda, infinitas."""
    a, b = _instante(t1), _instante(t2)
    return abs((b - a).total_seconds()) / 3600 if a and b else float('inf')


def _lado_k(texto, a, b):
    """`_quien()` y, si no alcanza, por el principio de una palabra o dos: «RICARD» es RICARD FLEX y «RICARDFLEX» es
    RICARD. Con 4 letras o más y uno solo de los dos. El mismo que `ladoK()` de bot/ligas_vivo.js."""
    q = _quien(texto, a, b)
    if q:
        return q
    ws = [w for w in re.findall(r'[a-z0-9]+', EMOJI.sub(' ', _plano(texto)).lower())]
    cands = {c for c in ws + [ws[i] + ws[i + 1] for i in range(len(ws) - 1)] if len(c) >= 4}
    ok = [x for x, n in (('a', a), ('b', b)) if len(clave(n)) >= 4 and any(clave(n).startswith(c) or c.startswith(clave(n))
                                                                         for c in cands)]
    if len(ok) == 1:
        return ok[0]
    # 🤝 y con una letra cambiada, la misma regla del lector de llaves (`nombres.cual_de_dos()`, 19/12/2026): «# LIZENNIN
    # +3PTO» cierra la de «LAST 🆚 LIZZENIN» (FMS Argentina, LKR, 13/12), y «AL FIN PAPA 41» es AFIN PAPA (FMS Ceuta)
    return _NB.cual_de_dos(clave(re.sub(r'[\d.,+\-=:]+', ' ', _plano(texto))), clave(a), clave(b)) if not ok else None


def puntajes_k(linea):
    """`[(nombre, puntaje)]` de un renglón: cada nombre con el número de después, o el de antes si va «15 = LAST»."""
    t = MENCION.sub(' ', linea)
    t = BANDERA.sub(' ', EMOJI.sub(' ', _plano(t))).replace('*', ' ')
    t = SUMA_K.sub(r' \1 ', POR_K.sub(r' \1 ', t))
    el = []
    for x in re.findall(r'\d+(?:[.,]\d+)?|=|[A-Za-z][A-Za-z0-9_.]*', t):
        if x == '=':
            if el and el[-1][0] == 'n':
                el[-1][2] = True
        elif x[0].isdigit():
            el.append(['n', _num(x), False])
        elif el and el[-1][0] == 'w':
            el[-1][1] += ' ' + x
        else:
            el.append(['w', x])
    usado, out = set(), []
    for i, e in enumerate(el):
        if e[0] != 'w':
            continue
        ant = el[i - 1] if i > 0 and el[i - 1][0] == 'n' and i - 1 not in usado else None
        sig = el[i + 1] if i + 1 < len(el) and el[i + 1][0] == 'n' and not el[i + 1][2] else None
        j = i - 1 if ant and ant[2] else i + 1 if sig else i - 1 if ant else None
        if j is not None:
            usado.add(j)
            out.append((e[1], el[j][1]))
    return out


def _anota_k(b, pares, corrige, vistos):
    """Los puntajes de un renglón sobre la batalla. `vistos`: los lados que ya puntuó este mensaje."""
    for nom, n in pares:
        lado = _lado_k(nom, b['a'], b['b'])
        falta = [x for x in 'ab' if x not in vistos]
        if not lado and corrige and len(falta) == 1 and len(nom.split()) <= 3:
            lado = falta[0]
            b[lado] = limpio(nom)
            b['corregido'] = True
        if lado:
            vistos.add(lado)
            b['pt'][0 if lado == 'a' else 1] = n
            b['pt_rep'] = b['rep']


def _unificar_k(bats, quien=None):
    """Una persona, un nombre en toda la liga: «RICARD», «RICARD FLEX» y «RICARDFLEX», o «AFINPAPA» y «AFINLPAPA» (FMS
    LATAM) eran filas distintas en la tabla. Se juntan si una clave empieza con la otra (5 letras o más) o si se parecen
    y empiezan igual; manda la que más aparece y, si empatan, la primera.
    `quien`: nombre → la persona de la Lista, o `''` (`persona_de()`). ⚠️ Manda la grafía que la Lista conoce, y dos personas
    distintas de la Lista nunca se juntan: «JAHNO» es un AKA de Melomaníaco y «JAHNOH» no, y con la más usada sus batallas
    de FMH Albiceleste se iban a nombre de nadie (25/12/2026)."""
    quien = quien or (lambda n: '')
    cuenta, grafia, orden = {}, {}, []
    for b in bats:
        for x in (b['a'], b['b']):
            k = clave(x)
            if k not in cuenta:
                orden.append(k)
                grafia[k] = x
            cuenta[k] = cuenta.get(k, 0) + 1
    sabe = {k: quien(grafia[k]) or '' for k in orden}

    def junta(k1, k2):
        if sabe[k1] and sabe[k2] and sabe[k1] != sabe[k2]:
            return False
        c, l = sorted((k1, k2), key=len)
        return len(c) >= 5 and (l.startswith(c) or (c[:3] == l[:3] and difflib.SequenceMatcher(None, c, l).ratio() >= .85))
    va = {}
    for k in sorted(orden, key=lambda k: (not sabe[k], -cuenta[k], orden.index(k))):
        if k not in va:
            va[k] = k
            for k2 in orden:
                if k2 not in va and junta(k, k2):
                    va[k2] = k
    for b in bats:
        for c in ('a', 'b', 'gana'):
            # sólo si es otra clave: «Shadow» y «SHADOW» ya son la misma fila, y así se quedan como los escribieron
            if b.get(c) and va.get(clave(b[c]), clave(b[c])) != clave(b[c]):
                b[c] = grafia[va[clave(b[c])]]


PUNTOS_LINEA_K = re.compile(r'^\W*\+|\bP(?:TS?|TOS?|UNTOS?)\b', re.I)


def sin_titulo_k(texto, u):
    """🆕 Una batalla SIN título: `(a, b)` o None. FMS Ceuta, 03/10/2026: «TROT: 52.5 / LAST: 40.5 / # GANADOR: TROT»
    justo después de cerrar Trot vs Kaotiko, y su tabla le cuenta esos 3 a Trot. Con la de arriba (`u`) cerrada, un
    mensaje sin título con los puntajes de DOS nombres —que no son los de arriba— y un «GANADOR» de uno de los dos es
    otra batalla. Nunca una corrección («me equivoqué»), y los renglones de puntos («+3 PTS TROT») no son nombres.
    El mismo que `sinTituloK()` de bot/ligas_vivo.js."""
    if not u or not u.get('gana') or CORRIGE.search(_plano(texto or '')):
        return None
    rs = (texto or '').splitlines()
    if any(lados(l) for l in rs):
        return None
    nombres = []
    for l in rs:
        if PUNTOS_LINEA_K.search(_plano(l)):
            continue
        for n, _p in puntajes_k(l):
            if clave(n) and all(clave(n) != clave(x) for x in nombres):
                nombres.append(n)
    if len(nombres) != 2 or {clave(x) for x in nombres} == {clave(u['a']), clave(u['b'])}:
        return None
    for l in rs:
        g = GANADOR.match(EMOJI.sub(' ', _plano(l)).replace('*', '').strip())
        if g and not g.group(1) and g.group(2) and _lado_k(g.group(2), nombres[0], nombres[1]):
            return nombres[0], nombres[1]
    return None


def _lk(msgs):
    """Las batallas de una liga de LKR: `[{id, t, a, b, ea, eb, j, gana, como}]`."""
    bats = []
    for m in msgs:
        corrige = bool(CORRIGE.search(_plano(m.get('content') or '')))
        vistos = set()
        st = sin_titulo_k(m.get('content') or '', bats[-1] if bats else None)
        if st:
            bats.append({'id': m['id'], 't': m['t'], 'a': st[0], 'b': st[1], 'ea': False, 'eb': False, 'j': None,
                         'gana': '', 'como': '', 'rep': False, 'pt': [None, None], 'pt_rep': False, 'df': False})
        _ren = (m.get('content') or '').splitlines()
        _prim = next((i for i, x in enumerate(_ren) if x.strip()), -1)
        for _i, l0 in enumerate(_ren):
            for l in CORTE_K.split(l0):
                if not l.strip():
                    continue
                ls = lados(l, primera=_i == _prim)
                if ls:
                    ls = (TIT_REP.sub('', ls[0]).strip() or ls[0], TIT_REP.sub('', ls[1]).strip() or ls[1]) + tuple(ls[2:])
                    u = bats[-1] if bats else None
                    if u and {clave(u['a']), clave(u['b'])} == {clave(ls[0]), clave(ls[1])} and \
                            REPLICA.search(_plano(l)) and _horas(u['t'], m['t']) <= 12:
                        u['rep'] = True
                        continue
                    # 🔁 EL MISMO TÍTULO OTRA VEZ, SIN CERRAR LA DE ARRIBA Y EN MENOS DE DOS HORAS, ES SU RÉPLICA (UFL
                    # Premier, 12/12/2026): «# EMI VS MC GLOCK», «Emi 10.5 / MC Glock 11», y el mismo título 13 minutos
                    # después con «GLOCK 5 / Emi 4.5». Se leían DOS batallas —una directa por los números y la réplica—
                    # y Glock sumaba 3 + 2 de una sola. El vigía ya lo tomaba como la misma (`dosHoras` de ligas_vivo.js).
                    # ⚠️ Sólo si la de arriba YA TIENE PUNTAJES: «# MARCOS VS TEITO» dos veces en 3 minutos (FMS Ceuta,
                    # 08/10), la segunda con la planilla del jurado, es el mismo título otra vez y fue directa
                    if u and not u['gana'] and not u.get('nulo') and any(x is not None for x in u['pt']) and \
                            {clave(u['a']), clave(u['b'])} == {clave(ls[0]), clave(ls[1])} and _horas(u['t'], m['t']) <= 2:
                        u['rep'] = True
                        # lo guardado de antes la tiene como otra batalla, con este mensaje: `correr()` la saca
                        u.setdefault('absorbe', []).append(m['id'])
                        vistos = set()
                        continue
                    bats.append({'id': m['id'], 't': m['t'], 'a': ls[0], 'b': ls[1], 'ea': ls[2], 'eb': ls[3], 'j': None,
                                 'gana': '', 'como': '', 'rep': False, 'pt': [None, None], 'pt_rep': False,
                                 'df': bool(DF_K.search(_plano(l)))})
                    vistos = set()
                    continue
                if not bats or bats[-1]['gana'] or bats[-1].get('nulo'):
                    continue
                b = bats[-1]
                pl = EMOJI.sub(' ', _plano(l)).replace('*', '').strip()
                # «# REPLICA X2», «# REPLICA 2» (FMS Ceuta): otra vuelta de réplica
                if marca_replica(l) or re.fullmatch(r'replicax?\d+', clave(pl)):
                    b['rep'] = True
                    continue
                # «MARCOS DF», «NINGUNO VINO»: no se jugó. Con el nombre de uno de los dos: un «# DFS :» de título no es
                # ✋ la mano sola después de la réplica, como en FMS Perú (`_d2()`): «# REPLICA» y abajo «👉» es el de la derecha
                # (Adrianex vs Krish, FMS Ceuta, 29/11/2026). Sólo con la réplica marcada: antes es el voto de un jurado
                if b['rep'] and not re.search(r'[^\W_]', pl):
                    iz, de = bool(FLECHA_IZQ.search(pl)), bool(FLECHA_DER.search(pl))
                    if iz != de:
                        b['gana'], b['como'], b['via'] = b['a' if iz else 'b'], 'replica', 'corto'
                        continue
                df = DF_LINEA.search(pl)
                lado_df = _lado_k(DF_LINEA.sub(' ', pl), b['a'], b['b']) if df else None
                if df and len(pl.split()) <= 5 and (re.search(r'NINGUNO', pl, re.I) or lado_df):
                    b['df'] = True
                    # 🏳️ quién se lo llevó: «MARCOS DF» es que Marcos ganó por DF (FMS Ceuta, 16/11/2026). Sólo para la
                    # tabla de una liga que suma los DF (`df_cuenta`); nunca es una batalla. «TEITO 2 DF´S» bajo
                    # «# TEITO VS UNDER Y EMI» son dos
                    if lado_df and not re.search(r'NINGUNO', pl, re.I):
                        b['dfg'] = lado_df
                        nd = re.search(r'\b([2-9])\s*DF', pl, re.I)
                        if nd:
                            b['dfn'] = int(nd.group(1))
                    continue
                if AMBOS_K.match(pl):
                    b['nulo'] = True
                    continue
                pa_ = PUNTOS_ANTES.match(pl)
                if pa_:
                    lado = _lado_k(pa_.group(2), b['a'], b['b']) if pa_.group(1) in '23' and pa_.group(2) else None
                    # sin ningún puntaje antes, «3 pt ANDY» es lo que cobró por un DF: no es una batalla que se jugó
                    if lado and (b['rep'] or any(x is not None for x in b['pt'])):
                        b['gana'], b['como'], b['via'] = b[lado], 'directa' if pa_.group(1) == '3' else 'replica', 'corto'
                    elif lado and pa_.group(1) == '3':
                        # sigue PENDIENTE para todas (como en ligas_vivo.js); una liga con `df_cuenta` lo suma como DF
                        b['dfg'] = lado
                    elif b['df'] and pa_.group(1) == '1':
                        # «NINGUNO VINO» y después «+ 1PTO CADA UNO» o «+1 PUNTO A EMI»: el punto de cada uno
                        quien = 'ab' if re.search(r'CADA\s+UNO', pa_.group(2) or '', re.I) else \
                            (_lado_k(pa_.group(2), b['a'], b['b']) or '') if pa_.group(2) else ''
                        b['dfpt'] = quien
                    continue
                g = GANADOR.match(pl)
                if g:
                    quien = (g.group(2) or '').strip()
                    if g.group(1) or re.fullmatch(r'r[eé]plica', quien, re.I):
                        b['rep'] = True
                        if not quien or re.fullmatch(r'r[eé]plica', quien, re.I):
                            continue
                    lado = _cual(quien, b['a'], b['b'])
                    if lado:
                        b['gana'], b['como'], b['via'] = b[lado], 'replica' if b['rep'] else 'directa', 'corto'
                    continue
                # el cierre con el nombre solo, como en su canal de eventos: `# SOUL B 🇨🇱`
                if l.strip().startswith('#'):
                    # ⚠️ el mismo orden en `lineaK()` de bot/ligas_vivo.js: los casos de bot/ligas_vivo_casos.json los atan
                    pt = re.sub(r'\s+', ' ', BANDERA.sub(' ', re.sub(r'^#+\s*', '', pl))).strip()
                    pares = MAS_PAR.findall(pt)
                    if len(pares) >= 2:
                        gan = [(n, int(x)) for n, x in pares if x in '23']
                        lado = _lado_k(gan[0][0], b['a'], b['b']) if len(gan) == 1 else None
                        if lado:
                            b['gana'], b['como'] = b[lado], 'directa' if gan[0][1] == 3 else 'replica'
                            continue
                        # «# A +1 B +1» en un renglón: un punto para cada uno (`UNO_K`)
                        if len(pares) == 2 and all(x == '1' for _n, x in pares) and \
                                {_lado_k(n, b['a'], b['b']) for n, _x in pares} == {'a', 'b'}:
                            b['nulo'] = True
                            continue
                    uno = UNO_K.match(pt)
                    if uno:
                        lado = _lado_k(uno.group(1), b['a'], b['b'])
                        if lado:
                            b.setdefault('uno', set()).add(lado)
                            if len(b['uno']) == 2:
                                b['nulo'] = True
                        continue
                    mas = MAS_PUNTOS.match(pt)
                    if mas:
                        lado = _lado_k(mas.group(1), b['a'], b['b'])
                        if lado:
                            b['gana'], b['como'], b['via'] = b[lado], 'directa' if mas.group(2) == '3' else 'replica', 'corto'
                        continue
                    xm = X_MINIMA.match(pt)
                    if xm:
                        lado = _lado_k(xm.group(1), b['a'], b['b'])
                        if lado:
                            b['gana'], b['como'], b['via'] = b[lado], 'replica' if b['rep'] else 'directa', 'corto'
                        continue
                    # 🔴 «# MAKMA :28» es su puntaje, no que ganó: «# A :25 / # B :28» le daba la batalla al de arriba.
                    # Y «# KUSOH 13 RICARD 12,5», tampoco: con un número adentro, el renglón son puntajes
                    if not re.search(r'\d', pt):
                        # «# TEITO ( el rey del morbo)🐐»: lo de entre paréntesis es un comentario
                        pt = re.sub(r'\s+', ' ', re.sub(r'\([^)]*\)?', ' ', pt)).strip()
                        lado = _lado_k(pt, b['a'], b['b'])
                        k, kl = clave(pt), clave(b[lado]) if lado else ''
                        # «# RICARDFLEX» bajo «RICARD vs HIREX», y «# RICARD» bajo «RICARD FLEX vs TEITO»: su nombre
                        # largo o el corto. Un «# GRANDE KUSOH» no: no empieza con el nombre
                        if lado and (len(k) <= len(kl) + 2 and kl in k or kl.startswith(k) or k.startswith(kl)):
                            b['gana'], b['como'], b['via'] = b[lado], 'replica' if b['rep'] else 'directa', 'corto'
                            continue
                _anota_k(b, puntajes_k(l), corrige, vistos)
    for b in bats:
        pa, pb = b['pt']
        if not b['gana'] and not b.get('nulo') and pa is not None and pb is not None and pa != pb and \
                (b['pt_rep'] or not b['rep']):
            b['gana'], b['como'] = (b['a'] if pa > pb else b['b']), 'replica' if b['pt_rep'] else 'directa'
            b['via'] = 'numeros'
    _unificar_k(bats)
    return bats


# ── familia FF: las ligas regionales de FFS (Dlx, 11/11/2026: «Sí, escríbelo») ──────────────────────────────────────
# Un mensaje por batalla en «veredictos», todas sus ligas igual (Argentina, Chile, Caribe, Tricolor y Sudamérica):
#   # PCYKA 🇦🇷 VS VIZE 🇦🇷
#   **PCYKA VENCE A VIZE DIRECTO**          · «EN REPLICA», «CON REPLICA», «DESPUES DE DOS REPLICAS»; «LE GANA A», «DERROTA A»
#   **JURADOS**
#   **34.5 PTB - BOCAMIO - 32.5 PTB**       · el PTB que dio cada jurado, en el orden del título
#   **PTB TOTAL PCYKA : 172.5** / PTB TOTAL VIZE : 162.5
# 🔴 «X DEFAULT», «DIRECTO X DEFAULT» y «(POR DEFAULT)»: el otro no se presentó. No es una batalla —como el «por df» de
# FDS—, y un mensaje «# DEFAULTS» con varios juntos tampoco: no tiene título. ⚠️ El cierre a veces nombra mal al que
# perdió («GP VENCE A LUZ» en un GP VS SALMON): manda el ganador, que tiene que ser uno de los dos del título. Y un cierre
# sin «directo» ni «réplica» queda pendiente: sin eso no se sabe cuántos puntos da
#: el ganador va antes del verbo; lo de después sólo dice cómo («… LE GANÓ DIRECTA A SNE», «… VENCE A X EN RÉPLICA»)
CIERRE_FF = re.compile(r'^\W*(.+?)\s+(?:VENCE|LE\s+GAN[AO]|DERROTA)\b\s*(.*?)\s*$', re.I)
DEFAULT_FF = re.compile(r'\bDEFAULT\b', re.I)
REPLICA_FF = re.compile(r'\bR[EÉ]PL?ICAS?\b', re.I)
DIRECTA_FF = re.compile(r'\bDIRECT[AO]\b', re.I)
TOTAL_FF = re.compile(r'PTB\s+TOTAL\s+(?:DE\s+)?(.+?)\s*:\s*(\d+(?:[.,]\d+)?)', re.I)
NUMS_FF = re.compile(r'(?<![\w.,])(\d{1,3}(?:[.,]\d+)?)(?![\w.,])')
EX_FF = re.compile(r'\s+EX$', re.I)


def _ff(msgs):
    bats = []
    for m in msgs:
        b, n = None, 0
        for l in (m.get('content') or '').splitlines():
            ls = lados(l)
            if ls:
                n += 1
                # 🎮 en 2025 el invitado se marcaba con «EX» al final («SKILER VS PROSU EX»): es el mismo PROSU, invitado
                a, bb, ea, eb = ls
                if EX_FF.search(a):
                    a, ea = EX_FF.sub('', a), True
                if EX_FF.search(bb):
                    bb, eb = EX_FF.sub('', bb), True
                b = {'id': m['id'] if n == 1 else '%s-%d' % (m['id'], n), 't': m['t'], 'a': a, 'b': bb,
                     'ea': ea, 'eb': eb, 'j': None, 'gana': '', 'como': '', '_jur': [], '_tot': {}}
                bats.append(b)
                continue
            if not b:
                continue
            sin = re.sub(r'[*_~`|]+', ' ', EMOJI.sub(' ', _plano(l))).strip()
            mt = TOTAL_FF.search(sin)
            if mt:
                lado = _quien(mt.group(1), b['a'], b['b'])
                if lado:
                    b['_tot'][lado] = _num(mt.group(2))
                continue
            if b['gana'] or b.get('df'):
                # el PTB de cada jurado: un renglón con PTB y dos números
                ns = NUMS_FF.findall(sin) if re.search(r'\bPTB\b', sin, re.I) else []
                if len(ns) == 2:
                    b['_jur'].append((_num(ns[0]), _num(ns[1])))
                continue
            mc = CIERRE_FF.match(sin)
            if not mc:
                continue
            if DEFAULT_FF.search(sin):
                b['df'] = True
                continue
            # «RICARD VENCE A XHAY»: el apodo corto del ganador también vale (`_cual()`, el mismo de FDS)
            lado = _cual(mc.group(1), b['a'], b['b'])
            como = 'replica' if REPLICA_FF.search(mc.group(2)) else 'directa' if DIRECTA_FF.search(mc.group(2)) else ''
            if lado and como:
                b['gana'], b['como'] = b[lado], como
    for b in bats:
        jur, tot = b.pop('_jur'), b.pop('_tot')
        if jur:
            pa, pb = sum(x[0] for x in jur) / len(jur), sum(x[1] for x in jur) / len(jur)
            # el orden del renglón del jurado es el del título; si el PTB TOTAL de cada uno (por su nombre) dice lo
            # contrario, se da vuelta: «ALVIN VS JUNIOR» con «33.5 - 31» y el TOTAL de JUNIOR más alto
            if len(tot) == 2 and tot['a'] != tot['b'] and pa != pb and (tot['a'] > tot['b']) != (pa > pb):
                pa, pb = pb, pa
            b['ptbv'] = (pa, pb)
    return bats


VS_CARTEL = re.compile(r'\s+vs\.?\s+', re.I)


def _cartelera(texto):
    """Los cruces de un mensaje de cartelera, `[(a, b, destacado)]`: un renglón «A 🇪🇸 vs B 🇦🇷» cada uno, sin banderas
    ni emojis. `destacado`: con 🔥, el MAIN EVENT de esa fecha (FMS Ceuta, 14/11/2026: «🔥 Marcos 🇪🇸 vs 1200 🇰🇷 🔥»)."""
    out = []
    for l in (texto or '').splitlines():
        partes = VS_CARTEL.split(l)
        if len(partes) != 2:
            continue
        a, b = (re.sub(r'^[^0-9A-Za-zÁÉÍÓÚÑáéíóúñ]+|[^0-9A-Za-zÁÉÍÓÚÑáéíóúñ)]+$', '',
                       BANDERA.sub(' ', EMOJI.sub(' ', _plano(x))).replace('*', '')).strip() for x in partes)
        if a and b and len(a) <= 30 and len(b) <= 30:
            out.append((a, b, '🔥' in l))
    return out


def resultados_sueltos(lid, ms_res, ms_enf, bats):
    """🆕 Las batallas de un canal de RESULTADOS que no nombra al rival (`res` en `LIGAS`): `[[id, iso, None, a, b, gana,
    como, '']]`, las que todavía no están en `bats`.

    FMS Ceuta, temporada 2 (16/11/2026): un mensaje por batalla con la imagen y «# MAIN EVENT / Marcos 🇪🇸 +3 pt». El
    rival sale de la CARTELERA de esa fecha (`enf`, el último mensaje con cruces antes del resultado): el único cruce
    donde está el que ganó; si son varios, el 🔥 cuando el resultado dice MAIN EVENT. «+3» es directa y «+2», réplica.
    Si el cruce no aparece o hay dudas, no se inventa: queda afuera. Y la que ya leyó el canal de veredictos (el mismo
    cruce en 7 días) no se cuenta dos veces."""
    L = LIGAS[lid]
    carteles = sorted(((m['t'], _cartelera(m.get('content'))) for m in ms_enf or []), key=lambda x: x[0])
    out = []
    for m in sorted(ms_res or [], key=lambda m: m['t']):
        texto = (con_alias([m], L.get('alias'))[0]).get('content') or ''
        gana = como = None
        for l in texto.splitlines():
            mp = MAS_PUNTOS.match(BANDERA.sub(' ', EMOJI.sub(' ', _plano(l))).replace('*', '').strip())
            if mp and not MENCION.search(l):
                gana, como = mp.group(1).strip(), ('directa' if mp.group(2) == '3' else 'replica')
                break
        if not gana:
            continue
        cruces = next((c for t, c in reversed(carteles) if t <= m['t'] and c), [])
        con = [(a, b, d) for a, b, d in cruces if _lado_k(gana, a, b)]
        if len(con) > 1 and re.search(r'MAIN\s+EVENT', texto, re.I):
            con = [x for x in con if x[2]]
        if len(con) != 1:
            continue
        a, b, _d = con[0]
        g = a if _lado_k(gana, a, b) == 'a' else b
        ya = any({clave(x[3]), clave(x[4])} == {clave(a), clave(b)} and abs(_horas(x[1], m['t'])) <= 7 * 24
                 for x in list(bats or []) + out)
        if not ya:
            out.append([m['id'], m['t'], None, a, b, g, como, ''])
    return out


RESULTADO_DE = re.compile(r'^\W*RESULTADO\b[^:]*:\s*(.+?)(?:\s+[xX]\s*(\d)\s*(?:PUNTOS?|PTS?)?)?\s*$', re.I)
JORNADA_N = re.compile(r'\bJORNADA\s*(\d{1,2})\b', re.I)


def resultados_del_dia(L, msgs, bats):
    """📅 Lo que una liga dice EL MISMO DÍA en su canal de veredictos (`dia` en `LIGAS`) y todavía no está en el resumen de
    su jornada: `[[id, iso, j, a, b, gana, como, '']]`.

    FZ League, 25/12/2026: su resumen trae la jornada entera ya cerrada, y la 2 y la 3 seguían abiertas: nueve batallas
    que su canal ya había dicho no se veían, y la liga parecía parada desde el 22/11. Cada una son dos renglones: «JORNADA 2
    | ITOHIMO 🆚 CEKO» y «RESULTADO JORNADA 2: CEKO», a veces «x 2 PUNTOS». Sin los puntos no se sabe si fue directa o réplica:
    `como` queda vacío, se muestra quién ganó y a la tabla no le suma nada hasta que salga el resumen. `bats`: las que ya se
    leyeron; la que ya está (la misma pareja en la misma jornada) no se repite, y sólo cuenta la temporada que se compite."""
    ts = sorted(str(b[1]) for b in bats if b[5] and b[6] in PUNTOS)
    if not ts:
        return []
    ini = ts[-1]
    for t in reversed(ts):                               # hasta el hueco que separa dos temporadas
        if _horas(ini, t) > CIERRA_DIAS * 24:
            break
        ini = t
    # ⚠️ el corte con la temporada pasada está justo antes del primer resumen (`_temporada_nueva()`): una de la jornada 2 que
    # salió dos días antes de ese resumen quedaba del otro lado, sola. Va con la fecha del resumen, como las demás
    arranque = ini
    ini = (_instante(ini) - dt.timedelta(days=CIERRA_DIAS)).strftime('%Y-%m-%dT%H:%M:%SZ')
    ya = {(frozenset((clave(b[3]), clave(b[4]))), b[2]) for b in bats if b[5] and b[6] in PUNTOS and str(b[1]) >= ini}
    out, cruce = [], None
    for m in sorted(msgs or [], key=lambda m: m['t']):
        texto = m.get('content') or ''
        if m['t'] < ini or not re.search(L['vre'], texto, re.I):
            continue
        for l in texto.splitlines():
            j = JORNADA_N.search(_plano(l))
            q = RESULTADO_DE.match(BANDERA.sub(' ', EMOJI.sub(' ', _plano(l))).replace('*', '').strip())
            if q and cruce:
                a, b, n = cruce
                lado = _lado_k(q.group(1), a, b)
                n = int(j.group(1)) if j else n
                if lado and (frozenset((clave(a), clave(b))), n) not in ya:
                    out.append([m['id'], max(m['t'], arranque), n, a, b, a if lado == 'a' else b,
                                {'3': 'directa', '2': 'replica'}.get(q.group(2) or '', ''), ''])
                cruce = None
                continue
            trozo = next((x for x in l.split('|') if SEP.search(x)), '')
            ab = [' '.join(BANDERA.sub(' ', EMOJI.sub(' ', _plano(x))).replace('*', '').replace('#', '').split()) for x in SEP.split(trozo)]
            if len(ab) == 2 and all(ab):
                cruce = (ab[0], ab[1], int(j.group(1)) if j else None)
    return out


def con_alias(msgs, alias):
    """🪪 Los apodos que usa UNA liga, cambiados por el nombre con que la juega, antes de leerla (`alias` en `LIGAS`).
    FMS Ceuta, 16/11/2026: «ZIARKI» es IVAN —«# ZIARKI VS MCGLOCK» cierra con «+3 pto 30 ptb IVAN», y su tabla tiene
    a Ivan y no a Ziarki— y «ANDY» es ANDY MC («SWEETPAIN (andy mc)», en sus anuncios; su tabla tiene un solo Andy MC).
    Palabra entera y sin importar mayúsculas; «ANDY MC» no se vuelve «ANDY MC MC». Es de esa liga y nada más: la Lista
    no se toca."""
    if not alias:
        return msgs
    reglas = []
    for k, v in alias.items():
        resto = v[len(k):].strip() if v.upper().startswith(k.upper()) else ''
        reglas.append((re.compile(r'(?<![0-9A-Za-zÁÉÍÓÚÑáéíóúñ])' + re.escape(k) + r'(?![0-9A-Za-zÁÉÍÓÚÑáéíóúñ])', re.I),
                       v, resto))

    def cambia(t):
        for rx, v, resto in reglas:
            t = rx.sub(lambda m_, v=v, resto=resto: m_.group(0) if resto and
                       re.match(r'\s*' + re.escape(resto) + r'\b', m_.string[m_.end():], re.I) else v, t)
        return t
    return [dict(m, content=cambia(m.get('content') or '')) for m in msgs]


#: lo que se leyó de cada liga en esta corrida, entero: con las pendientes y su `motivo` (`--lector`, `correr()`)
LEIDAS = {}


def leer_liga(lid, msgs, ptb=None, dfs=None, nulas=None):
    """Las batallas de una liga, de sus mensajes en orden: `[[id, iso, jornada, a, b, gana, como, extras]]`.

    `msgs`: `[{id, t (iso), content}]`, del más viejo al más nuevo. `extras`: `''`, `'a'`, `'b'` o `'ab'`.
    `ptb`: un dict donde dejar el PTB de cada batalla que lo dijo, `{id: [a, b]}` (17/10/2026). Va aparte y no en la
    batalla: varias partes la desarman por posición (`tabla()`, `duelos()`), y un campo más las rompía.
    `dfs`: una lista donde dejar los puntos por DF de una liga que los suma (`df_cuenta`), `[[id, iso, jornada, nombre,
    puntos]]` (`puntos_df()`). Un DF nunca es una batalla: suma en la tabla y en nada más.
    `nulas`: un set donde dejar el mensaje de cada batalla que el canal dice que NO SE JUGÓ (`nulo`: «perdieron los dos»,
    «+1» a cada uno) y el de cada título que resultó ser la réplica de la de arriba (`absorbe`, K): `correr()` los saca
    de lo guardado, que los tenía como batallas."""
    L = LIGAS[lid]
    msgs = con_alias(msgs, L.get('alias'))
    # 🧠 un solo lector para todas (25/12/2026): prueba todos los formatos, batalla por batalla. `fam` ya no decide cómo se
    # lee una liga; queda para el vigía en vivo (`FAM_VIGIA`, `ligas_vivo.js`)
    import ligas_lector
    bats = ligas_lector.leer(msgs, L, dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), persona_de(L.get('sv')))
    LEIDAS[lid] = bats
    out = []
    for i, b in enumerate(bats):
        # 🚫 la que su liga ANULÓ y el canal no lo dice en la batalla (`anular` en `LIGAS`): nunca cuenta
        if str(b.get('id')) in (L.get('anular') or {}):
            continue
        # y los puntos por DF que el host repartió por escrito («Df Campoy +2 / Plink +1») cuentan en cualquier liga
        df_suma = not b.get('nulo') and (bool(b.get('dfv')) or L.get('df_cuenta') and
                                         (b.get('df') or (b.get('dfg') and not b.get('gana'))))
        if df_suma and dfs is not None:
            dfs.extend(puntos_df(b))
        if nulas is not None:
            if b.get('nulo'):
                nulas.add(str(b.get('id')))
            nulas.update(str(x) for x in b.get('absorbe') or ())
        if b.get('df') or b.get('nulo') or df_suma or b.get('exh'):
            # lo guardado de antes como batalla que hoy se lee como DF deja de serlo (8 de FMS Plaza, 25/12/2026)
            if nulas is not None and b.get('df'):
                nulas.add(str(b.get('id')))
            continue
        # 🪧 un rótulo o una plantilla sin llenar («SUMATORIA TOTAL DEL BNA vs EIDP», «MC 1 vs MC 2»): se leyó para que lo
        # de abajo no se le pegue a otra, y no es una batalla (`no_es_batalla()`, punto 42 de la auditoría del 19/11)
        if no_es_batalla(b['a'], b['b']):
            continue
        # el mismo título publicado dos veces (Faso vs MTZ, Albiceleste): cuenta el de después, que es el que se cerró
        # (entre las tres que siguen; lo guardado de antes, con más tiempo de por medio, lo mira `repasar()`)
        par = {clave(b['a']), clave(b['b'])}
        if not b.get('gana') and any({clave(x['a']), clave(x['b'])} == par for x in bats[i + 1:i + 4]):
            continue
        out.append([b['id'], b['t'], b.get('j'), b['a'], b['b'], b.get('gana') or '', b.get('como') or '',
                    ('a' if b.get('ea') else '') + ('b' if b.get('eb') else '')])
        if ptb is not None and b.get('ptbv'):
            ptb[b['id']] = [round(b['ptbv'][0], 1), round(b['ptbv'][1], 1)]
    return out


#: 🔁 hasta cuántos días después el mismo par CERRADO deja sin efecto la pendiente de antes (`repasar()`): los
#: `CIERRA_DIAS` de silencio con que una liga se toma por terminada. Más allá puede ser otra temporada, y otra batalla
REPETIDA_DIAS = CIERRA_DIAS


def repasar(bats, cs=None, conoce=None):
    """🧹 Lo GUARDADO, con las reglas de hoy (`correr()`, antes de seguir con lo leído). Punto 42 de la auditoría de los
    lectores (19/11/2026): `correr()` une lo leído con lo que ya tenía y nunca saca una pendiente, y un arreglo al lector
    no llegaba a lo que el canal ya no vuelve a mostrar (se leen 200 mensajes por corrida). Tres cosas:

        · la que no es una batalla (`no_es_batalla()`) se va, como si se leyera hoy
        · «PROSU jornada 1» pasa a «PROSU» (`COLA_JORNADA`, lo que `lados()` saca al leer). Sigue pendiente: el veredicto
          de esa batalla ya no se vuelve a leer
        · la PENDIENTE del mismo par que después CERRÓ, en la misma liga y en `REPETIDA_DIAS`, se va: el título se
          publicó dos veces y vale el de después, lo que ya hace `leer_liga()` entre las tres siguientes. Jupiter vs MTZ
          (FMH Tricolor, jornada 4): quedó pendiente el del 13/10 (msg 1559364406263939113) y cerró el del 18/10
          (1561187791872721068), cinco días después; Masino vs Lvel (FMS Plaza Underground, LKR): el del 23/10
          (1563275766467141643) y el del 25/10 (1563989380857598105). Los dos se guardaron antes de que existiera el cierre

    ⚠️ El par es el mismo NOMBRE (`clave()`), no uno parecido: GUTI y GUTY son dos cuentas (🇨🇱 y 🇨🇴, NOVEDADES 4.37), y
    para juntar dos grafías está «el mismo que otro de esta liga», que lo decide el staff (6.85). Y no se toca:
        · la de OTRA jornada: es una revancha (Keider vs Nexus en FMS Titans, jornadas 2 y 4). ⚠️ Sólo si LAS DOS dicen
          su jornada y no es la misma (revisión del 20/11/2026): una fila sin jornada no frena, y en FMH `None` no quiere
          decir que no la tenga —`_u()` la toma de un renglón aparte, así que «MOCHI vs PROSU jornada 1» quedó con
          `None`—. Una pendiente sin jornada con el mismo par cerrado en otra jornada, dentro de los 21 días, se sacaría;
          hoy no hay ninguna, y una pendiente no suma
        · la que el staff de la liga nombró en un cambio (`cs`, `aplicar_cambios()`): ésa la miró una persona
        · la pendiente que va DESPUÉS de una cerrada (Last vs Marcos, FMS Ceuta): todavía puede cerrar
    No mueve puntos: una pendiente no suma ni resta. `bats`: las listas de `leer_liga()`, de la más vieja a la más nueva
    (`_orden()`); devuelve otras, sin tocar las de entrada."""
    nombradas = {str((c.get('dato') or {}).get('bat') or '').split('-')[0] for c in cs or [] if isinstance(c, dict)}
    out = []
    for b in bats or []:
        if no_es_batalla(b[3], b[4]):
            continue
        nb = COLA_JORNADA.sub('', str(b[4] or '')).strip()
        if nb != b[4] and re.search(r'[A-Za-z]', nb):
            b = [b[0], b[1], b[2], b[3], nb, nb if b[5] and clave(b[5]) == clave(b[4]) else b[5]] + list(b[6:])
        # 🏷️ y «JORNADA 1 marcos» pasa a «marcos» (`ETIQUETA_RONDA`, FMS Arena): lo guardado antes del arreglo
        na = ETIQUETA_RONDA.sub('', re.sub(r'^\s*(JORNADA|FECHA)\s*(\d{1,2})\s+', r'\1 \2: ', str(b[3] or ''), flags=re.I)).strip()
        if na != b[3] and re.search(r'[A-Za-z]', na):
            b = [b[0], b[1], b[2], na, b[4], na if b[5] and clave(b[5]) == clave(b[3]) else b[5]] + list(b[6:])
        out.append(b)
    # 🔤 LA MISMA PERSONA CON DOS GRAFÍAS EN LA MISMA LIGA, COMO EN UNA LLAVE (19/12/2026; `nombres.misma_grafia()`): «TOKYO»
    # en la liga de TOKIO, «LIZZENIN» en la de LIZENNIN, «JAHNOH», «KASAAXT», «Herorah». Eran otra fila de la tabla y otro
    # que nadie conoce en los duelos. ⚠️ Sólo el nombre que NO es de nadie de la Lista hacia UNO que sí (`conoce`), así que
    # GUTI y GUTY (dos cuentas) siguen siendo dos; y nunca los dos de una misma batalla
    if conoce:
        ns = [n for b in out for n in (b[3], b[4])]
        pares = {frozenset((clave(b[3]), clave(b[4]))) for b in out}
        va = {n: t for n, t in _NB.misma_grafia(list(dict.fromkeys(ns)), conoce, clave).items()
              if frozenset((clave(n), clave(t))) not in pares}
        out = [[b[0], b[1], b[2], va.get(b[3], b[3]), va.get(b[4], b[4]), va.get(b[5], b[5])] + list(b[6:])
               if b[3] in va or b[4] in va else b for b in out]
    fuera = set()
    for i, b in enumerate(out):
        if b[5] or str(b[0]).split('-')[0] in nombradas:
            continue
        par, t0 = {clave(b[3]), clave(b[4])}, _instante(b[1])
        for x in out[i + 1:]:
            if not x[5] or {clave(x[3]), clave(x[4])} != par or (b[2] and x[2] and b[2] != x[2]):
                continue
            t1 = _instante(x[1])
            if t0 and t1 and t1 - t0 <= dt.timedelta(days=REPETIDA_DIAS):
                fuera.add(i)
                break
    return [b for i, b in enumerate(out) if i not in fuera]


_LISTA = [None]


def persona_de(sv):
    """`nombre -> la persona de la Lista`, o `''` si ese nombre no es de nadie (`conocidos()`)."""
    es = conocidos(sv)
    _raws, r, ps = _LISTA[0]
    sv_m = ps.get(sv) or {}
    return lambda n: r(sv_m.get(clave(n)) or n) if es(n) else ''


def conocidos(sv):
    """`nombre -> bool`: ¿es alguien de la Lista, por su nombre, un AKA o el nombre que usa en ESE servidor (`por_servidor()`,
    «FORCE» en Urban es ForceGP)? Para `repasar()`. Si la Lista no se puede leer, nadie se conoce y no se junta nada."""
    if _LISTA[0] is None:
        try:
            with io.open(os.path.join(BASE, 'datos', 'padron.json'), encoding='utf-8') as f:
                raws = {p.get('raw') for p in json.load(f) or [] if p.get('raw')}
            _LISTA[0] = (raws, _resolvedor_de(), por_servidor())
        except (OSError, ValueError):
            _LISTA[0] = (set(), lambda x: x, {})
    raws, r, ps = _LISTA[0]
    sv_m = ps.get(sv) or {}
    return lambda n: r(sv_m.get(clave(n)) or n) in raws


def cambios_staff():
    """🏟️ Lo que cambió el staff de cada servidor en su liga (Dlx, 16/11/2026: «todo»; `socioLiga()` en bot/avisos.js):
    `{liga: [{id, tipo, dato, t}]}`, o `None` si el Worker no contestó (entonces vale lo guardado en `datos/ligas.json`)."""
    try:
        import requests
        import avisar
        import clave_ciclo as CC
        t = avisar._token()
        if not t:
            return None
        r = requests.get(avisar.WORKER + '/avisos/liga-cambios', headers={'x-lg-ciclo': CC.clave(t)}, timeout=20)
        j = r.json() if r.ok else None
    except Exception:                                    # noqa: BLE001
        return None
    if not isinstance(j, dict) or not isinstance(j.get('cambios'), list):
        return None
    out = {}
    for c in j['cambios']:
        if isinstance(c, dict) and c.get('liga') in LIGAS and isinstance(c.get('dato'), dict) and isinstance(c.get('id'), int):
            out.setdefault(c['liga'], []).append({k: c.get(k) for k in ('id', 'tipo', 'dato', 't')})
    return out


#: el prefijo de lo que agregó el staff (una batalla cargada, un DF): nunca choca con un id de mensaje de Discord
STAFF = 's'
#: 🆔 un ID de Discord suelto o pegado como mención (<@123…> / <@!123…>), y los campos de un cambio que nombran a alguien
RE_ID = re.compile(r'\s*(?:<@!?(\d{15,22})>|(\d{15,22}))\s*')
CAMPOS_PERSONA = ('nombre', 'es', 'de', 'quien', 'a', 'b', 'gana')


def _con_ids(lid, cs, padron=None):
    """🆔 Los cambios con cada ID de Discord vuelto el nombre de la Lista de quien lo tiene (la misma búsqueda que
    `reportes.destino()`). Un ID que no es de nadie no crea a nadie: ese cambio no se aplica, y se dice."""
    raw_de_id, out = None, []
    for c in cs:
        dt_ = c.get('dato') or {}
        ids = {k: RE_ID.fullmatch(str(dt_.get(k) or '')) for k in CAMPOS_PERSONA}
        ids = {k: m.group(1) or m.group(2) for k, m in ids.items() if m}
        if ids:
            if raw_de_id is None:
                if padron is None:
                    try:
                        with io.open(os.path.join(BASE, 'datos', 'padron.json'), encoding='utf-8') as f:
                            padron = json.load(f) or []
                    except (OSError, ValueError):
                        padron = []
                raw_de_id = {str(p.get('discord_id')): (p.get('raw') or p.get('full')) for p in padron
                             if p.get('discord_id') and (p.get('raw') or p.get('full'))}
            falta = [i for i in ids.values() if i not in raw_de_id]
            if falta:
                print('   ⚠️ %s, cambio #%s: el ID %s no es de nadie de la Lista de Raperos: no se aplica'
                      % (lid, c.get('id'), falta[0]))
                continue
            c = dict(c, dato=dict(dt_, **{k: raw_de_id[i] for k, i in ids.items()}))
        out.append(c)
    return out


def aplicar_cambios(lid, bats, dfs, cs, padron=None):
    """🏟️ Los cambios del staff de la liga sobre lo que se leyó de sus canales: `(batallas, dfs)` nuevas, sin tocar las de
    entrada. En el orden en que se hicieron; uno que ya no tiene sobre qué (la batalla no está, el ganador no es de esa
    batalla) no hace nada.
    · `nombre`: en esta liga «nombre» es «es», como `alias` en `LIGAS`. · `ganador`: quién ganó esa batalla y cómo.
    · `no_cuenta`: esa batalla no va (`por` dice por qué: exhibición, repetida, anulada, de otra liga, no se jugó; no cambia
    lo que hace). · `cargar`: una batalla que el bot no leyó. · `df`: puntos de un DF, sólo si la liga los cuenta
    (`df_cuenta`). · `campeon` se aplica aparte, como un anuncio (`correr()`).
    · `invitado`: `quien` jugó como invitado —el 🎮 del ExtraPlayer que el host no puso—: la batalla sigue valiendo para su
    rival y él no entra a la tabla. Con `bat`, en esa batalla; sin `bat`, en todas las suyas de esta liga (FMH España,
    18/11/2026: OG jugó una el 12/09 y salía en la tabla de una liga de nueve).
    · `lado`: en la batalla `bat`, `de` era en realidad `es` (sólo ahí, también si ganó): el «me equivoqué, es Kusoh» de LKR.
    · `puntos`: `pts` (de −9 a 9) para `nombre` en la tabla, sin batalla —un bono, una penalización, el punto de Under en
    Ceuta que no sale de ninguna batalla, un DF en una liga que no los suma solos—, en cualquier liga."""
    L = LIGAS.get(lid) or {}
    cs = _con_ids(lid, sorted([c for c in cs or [] if isinstance(c, dict)], key=lambda c: c.get('id') or 0), padron)
    ren ={clave(c['dato'].get('nombre')): c['dato'].get('es') for c in cs if c.get('tipo') == 'nombre' and c['dato'].get('es')}
    r = lambda n: ren.get(clave(n), n) if n else n        # noqa: E731
    out = [[b[0], b[1], b[2], r(b[3]), r(b[4]), r(b[5])] + list(b[6:]) for b in bats or []]
    dout = [[e[0], e[1], e[2], r(e[3]), e[4]] for e in dfs or [] if not str(e[0]).startswith(STAFF)]
    def cual(dt_):
        # la batalla de ese id —la página manda el id sin su «-N»— y, si vinieron, con esos dos lados
        bat = str(dt_.get('bat') or '')
        par = {clave(r(dt_.get('a'))), clave(r(dt_.get('b')))} if dt_.get('a') and dt_.get('b') else None
        return [x for x in out if (str(x[0]) == bat or str(x[0]).split('-')[0] == bat)
                and (par is None or {clave(x[3]), clave(x[4])} == par)]
    for c in cs:
        t, dt_ = c.get('tipo'), c.get('dato') or {}
        if t == 'ganador':
            g = clave(r(dt_.get('gana')))
            b = next((x for x in cual(dt_) if g in (clave(x[3]), clave(x[4]))), None)
            if b and dt_.get('como') in PUNTOS:
                b[5], b[6] = (b[3] if g == clave(b[3]) else b[4]), dt_['como']
        elif t == 'no_cuenta':
            fuera = cual(dt_)
            if len(fuera) == 1:
                out = [x for x in out if x is not fuera[0]]
        elif t == 'lado' and dt_.get('de') and dt_.get('es'):
            de, es = clave(r(dt_['de'])), r(dt_['es'])
            for x in cual(dt_)[:1]:
                for i in (3, 4, 5):
                    if x[i] and clave(x[i]) == de:
                        x[i] = es
        elif t == 'puntos' and dt_.get('nombre') and isinstance(dt_.get('pts'), int) and dt_['pts'] and dt_.get('dia'):
            dout.append(['%s%d' % (STAFF, c['id']), dt_['dia'] + 'T20:00:00Z', None, r(dt_['nombre']), dt_['pts']])
        elif t == 'invitado' and dt_.get('quien'):
            q = clave(r(dt_['quien']))
            for x in (cual(dt_) if dt_.get('bat') else out):
                lado = 'a' if clave(x[3]) == q else 'b' if clave(x[4]) == q else ''
                if lado:
                    while len(x) < 8:
                        x.append('')
                    x[7] = ''.join(s for s in 'ab' if s in (str(x[7] or '') + lado))
        elif t == 'cargar' and dt_.get('a') and dt_.get('b') and dt_.get('dia') and dt_.get('como') in PUNTOS:
            out.append(['%s%d' % (STAFF, c['id']), dt_['dia'] + 'T20:00:00Z', None, r(dt_['a']), r(dt_['b']), r(dt_.get('gana')),
                        dt_['como'], ''])
        elif t == 'df' and L.get('df_cuenta') and dt_.get('nombre') and dt_.get('pts') in (1, 3) and dt_.get('dia'):
            dout.append(['%s%d' % (STAFF, c['id']), dt_['dia'] + 'T20:00:00Z', None, r(dt_['nombre']), dt_['pts']])
    out.sort(key=lambda b: (str(b[1] or ''), str(b[0])))
    dout.sort(key=lambda e: (str(e[1] or ''), str(e[0])))
    return out, dout


def puntos_df(b):
    """🏳️ Los puntos que deja un DF, para la tabla de una liga que los suma (`df_cuenta`): `[[id, iso, jornada, nombre,
    puntos]]`. Dlx, 16/11/2026: «que los DF cuenten en la tabla de Ceuta, así funciona esa liga».

    Quien ganó por DF se lleva lo de una directa (3), una vez por rival: «TEITO 2 DF´S» bajo «# TEITO VS UNDER Y EMI»
    son 6 (su tabla: «TEITO SUMANDO +9 PT POR DF'S»). «NINGUNO VINO» con «+1 PTO CADA UNO» o «+1 PUNTO A EMI» deja ese
    punto. No suma jugadas ni ganadas: no se jugó, y la tabla dice «X de Y ganadas». Los invitados no suman, como en
    `tabla()`."""
    out = []
    ex = ('a' if b.get('ea') else '') + ('b' if b.get('eb') else '')
    if b.get('dfv'):
        return [[b['id'], b['t'], b.get('j'), b[x], n] for x, n in zip('ab', b['dfv']) if n and x not in ex]
    lado = b.get('dfg') or ('a' if b.get('gana') and b['gana'] == b['a'] else 'b' if b.get('gana') and b['gana'] == b['b']
                            else '')
    if lado and lado not in ex:
        otro = b['b' if lado == 'a' else 'a']
        n = b.get('dfn') or len([x for x in re.split(r'\s+Y\s+|\s*,\s*|\s*&\s*', otro or '', flags=re.I) if x.strip()]) or 1
        out.append([b['id'], b['t'], b.get('j'), b[lado], PUNTOS['directa'][0] * n])
    for x in b.get('dfpt') or '':
        if x not in ex:
            out.append([b['id'], b['t'], b.get('j'), b[x], 1])
    return out


#: 🪞 las batallas de alguien CONTRA SÍ MISMO que se dejaron afuera en esta corrida: `{id de la batalla: (persona, a, b,
#: instante)}`. Para avisar una sola vez: `tabla()` se llama decenas de veces por corrida con las mismas batallas
CONTRA_SI = {}


def contra_si(_id, t, a, b, ra, rb):
    """🪞 ¿Las dos puntas de una batalla son LA MISMA PERSONA? `a`, `b`: como las escribió la liga; `ra`, `rb`: ya
    pasadas por el padrón. Si lo son, lo avisa (una vez por batalla) y devuelve `True`: esa batalla no suma en ningún
    lado, ni en la tabla (`tabla()`, `_hitos_de()`) ni en los duelos (`duelos()`).

    🔴 FMS PERÚ J3 (13/10/2026, msg 1559695385902059541): «CRIZJ vs PIPAS», y ganó CRIZJ. El 15/10 Dlx unió Pipas →
    CrisZJ por el #408 (DDF, 05/10: la cuenta de CrisZJ anotó «criszj» y, 32 s después, «pipas», y en esa llave sólo
    jugó Pipas), y desde entonces esa batalla es CrisZJ contra CrisZJ. `tabla()` le sumaba LAS DOS PUNTAS —dos jugadas,
    dos ganadas y dos veces los 3 de la directa— y con eso CrisZJ quedó 3.º del podio guardado (14/6/18, contra los 14
    de SOL) y se llevó la insignia de podio el 12/11. En los duelos eran dos jugados y uno ganado. Es la auditoría de
    los lectores, punto 19 (19/11/2026).

    ⚠️ NO SE ADIVINA CUÁL DE LOS DOS ES OTRA PERSONA. La batalla se jugó, pero si dos nombres dan la misma persona hay
    un AKA de más (o un nombre que usan dos), y no hay a quién darle el resultado: eso lo contesta Dlx. Hasta entonces
    no suma, y se dice en la corrida."""
    if not clave(ra) or clave(ra) != clave(rb):
        return False
    # ⚠️ y no queda sólo en el log: `decidir.ligas_contra_si()` lo lleva a ✅ Decidir, una vez por batalla (revisión
    # del punto 19, 20/11/2026: si un alias equivocado arma otra, el ganador pierde sus 3 puntos sin que nadie pregunte)
    if _id not in CONTRA_SI:
        CONTRA_SI[_id] = (ra, a, b, t)
        print('   🪞 una batalla de liga de %s contra sí mismo (%s, msg %s): «%s» contra «%s» dan la misma persona. No '
              'suma en la tabla ni en los duelos: hay un AKA de más, o ese nombre es de dos personas'
              % (ra, '%s/%s' % (str(t)[8:10], str(t)[5:7]) if t else 'sin fecha', _id, limpio(a) or a, limpio(b) or b))
    return True


def tabla(bats, r=None, dfs=None):
    """`[[nombre, jugadas, ganadas, puntos]]` de las batallas con resultado, sin los ExtraPlayers (son invitados).
    `r`: nombre → el de la Lista, para que «CRIZJ» y «CRISZJ» sean la misma fila (FMS PERU, 12/10/2026).
    `dfs`: los puntos por DF de una liga que los suma (`puntos_df()`): sólo puntos, ni jugadas ni ganadas.
    🪞 Una batalla cuyas dos puntas dan la misma persona no suma, y se avisa (`contra_si()`: «CRIZJ vs PIPAS», FMS Perú)."""
    r = r or (lambda x: x)
    t = {}
    for _id, _t, _j, nom, pts in dfs or []:
        nom = r(nom)
        t.setdefault(clave(nom), [nom, 0, 0, 0])[3] += pts
    for _id, _t, _j, a, b, gana, como, ex in bats:
        if not gana or como not in PUNTOS:
            continue
        a0, b0 = a, b
        a, b, gana = r(a), r(b), r(gana)
        if contra_si(_id, _t, a0, b0, a, b):
            continue
        pg, pp = PUNTOS[como]
        for lado, nom in (('a', a), ('b', b)):
            if lado in ex:
                continue
            x = t.setdefault(clave(nom), [nom, 0, 0, 0])
            x[1] += 1
            x[2] += 1 if nom == gana else 0
            x[3] += pg if nom == gana else pp
    return sorted(t.values(), key=lambda x: (-x[3], -x[2], x[1], x[0].lower()))


# ── el canal de anuncios: el flyer y la próxima fecha ─────────────────────
def es_flyer(a):
    """¿Ese adjunto es un afiche? Una imagen de verdad: ni la línea que separa los mensajes (1400×200), ni un banner
    (2172×238), ni un gif animado. Relevado el 14/10/2026: los afiches son 1080×1350, 1173×1341, 1179×1474…"""
    tipo = str(a.get('ct') or '').lower()
    w, h = int(a.get('w') or 0), int(a.get('h') or 0)
    return tipo.startswith('image/') and 'gif' not in tipo and w >= 400 and h >= 0.6 * w


def _de_la_liga(L, texto):
    """En un canal compartido (Snake Rap: las dos ligas en «enfrentamientos») el mensaje es de la liga si su primer
    renglón lleva su emoji. Las demás tienen el canal para ellas solas."""
    if not L.get('emoji'):
        return True
    prim = texto.strip().splitlines()[0] if texto.strip() else ''
    return any(x.lower() == L['emoji'] for x in EMOJI.findall(prim))


def titulo_flyer(texto):
    """De qué es el afiche, del primer renglón de su mensaje: «STORMED vs JOSELIYO» si es una batalla; si no, el renglón
    sin emojis propios, menciones ni marcas («ONCEAVA BATALLA CONFIRMADA 🇻🇪 VS 🇦🇷»). `''` si no dice nada."""
    prim = next((l for l in str(texto or '').splitlines() if l.strip()), '')
    # las menciones y el @everyone no son de nadie: sin esto, «… 🇻🇪 VS 🇦🇷 <@12> @everyone» era la batalla de «12 everyone»
    prim = re.sub(r'<[@#][!&]?\d+>|@everyone|@here|https?://\S+', ' ', prim)
    ls = lados(prim if prim.lstrip().startswith('#') else '# ' + prim)
    if ls:
        return '%s vs %s' % (ls[0], ls[1])
    t = EMOJI.sub(' ', _letras(prim))
    t = re.sub(r'[#*_|`>~=]+', ' ', t)
    return re.sub(r'\s+', ' ', t).strip(' .-:')[:90]


def flyer_de(L, msgs, saltar=()):
    """El último afiche de la liga en su canal de anuncios: `{id, t, w, h, tit, src}` o `None`. `src` es el link de
    Discord, que VENCE: sirve para bajarlo ahora (`subir_flyer()`), nunca se guarda ni se muestra. `saltar`: los
    mensajes cuya imagen era de un solo color (`lisos`)"""
    for m in reversed(msgs):
        if not _de_la_liga(L, m.get('content') or '') or m['id'] in saltar:
            continue
        for a in m.get('adj') or []:
            if es_flyer(a) and a.get('u'):
                return {'id': m['id'], 't': m['t'], 'w': int(a['w']), 'h': int(a['h']),
                        'tit': titulo_flyer(m.get('content')), 'src': a['u']}
    return None


def flyers_de(L, msgs, desde='', tope=FLYERS_WEB, saltar=()):
    """🖼️ Los afiches de la liga en su canal de anuncios, el más nuevo primero: `[{id, msg, t, w, h, tit, src}]`. Un
    mensaje con dos afiches da dos (`<mensaje>-1`). `desde`: los de la temporada (lo de antes es otra)."""
    out = []
    for m in reversed(msgs or []):
        if not _de_la_liga(L, m.get('content') or '') or (desde and str(m.get('t') or '') < desde):
            continue
        for i, a in enumerate([a for a in m.get('adj') or [] if es_flyer(a) and a.get('u')]):
            if (m['id'] + ('-%d' % i if i else '')) in saltar:
                continue
            out.append({'id': m['id'] + ('-%d' % i if i else ''), 'msg': m['id'], 't': m['t'], 'w': int(a['w']),
                        'h': int(a['h']), 'tit': titulo_flyer(m.get('content')), 'src': a['u']})
            if len(out) >= tope:
                return out
    return out


def _flyers_nuevos(lid, lista, viejos, aplicar):
    """La galería que queda guardada: lo que ya está en R2 se reusa, y de lo nuevo se suben hasta `FLYERS_SUBIR` por
    corrida. Lo de R2 que ya salió de la ventana de lectura se queda hasta el tope: no se pierde un afiche por viejo."""
    vie = {f['id']: f for f in viejos or [] if f and f.get('url')}
    out, subidos = [], 0
    for fl in lista:
        if fl['id'] in vie:
            out.append(vie[fl['id']])
            continue
        if not aplicar or subidos >= FLYERS_SUBIR:
            continue
        subidos += 1
        r = subir_flyer(lid, fl)
        if r:
            out.append({'id': fl['id'], 'msg': fl['msg'], 't': fl['t'], 'tit': fl.get('tit') or '', 'url': r[0],
                        'w': r[1], 'h': r[2]})
    ya = {f['id'] for f in out}
    for f in sorted(vie.values(), key=lambda f: f.get('t') or '', reverse=True):
        if f['id'] not in ya:
            out.append(f)
    out.sort(key=lambda f: f.get('t') or '', reverse=True)
    return out[:FLYERS_WEB]


def staff_de(L, ms_ver, ms_an, viejo=None, ahora=None):
    """🧑‍⚖️ Quiénes llevan la liga: los que publican en su canal de anuncios (organizan) y en el de veredictos (jurados y
    hosts), sin bots. `[[discord_id, nombre, anuncios, veredictos, último iso]]`, los que más publican primero.

    De la ventana que se lee en cada corrida; quien no aparece en ella se queda `STAFF_DIAS` desde su último mensaje.
    En un canal compartido (Snake Rap) cuenta sólo lo que es de esta liga (`_de_la_liga()`)."""
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    st = {}
    for i, ms in ((2, ms_an), (3, ms_ver)):
        for m in ms or []:
            if m.get('bot') or not m.get('au') or not _de_la_liga(L, m.get('content') or ''):
                continue
            x = st.setdefault(m['au'], [m['au'], m.get('aun') or '', 0, 0, ''])
            x[i] += 1
            x[4] = max(x[4], str(m.get('t') or ''))
            if m.get('aun'):
                x[1] = m['aun']
    corte = (ahora - dt.timedelta(days=STAFF_DIAS)).strftime('%Y-%m-%dT%H:%M:%SZ')
    for x in viejo or []:
        if len(x) == 5 and x[0] not in st and str(x[4]) >= corte:
            st[x[0]] = list(x)
    return sorted(st.values(), key=lambda x: (-(x[2] + x[3]), x[1].lower()))[:STAFF_WEB]


def novedades(lid, antes, bats, prox_antes, prox, viejas, ahora=None):
    """🔔 Lo nuevo de una liga en esta corrida, para «Seguir la liga»: `[{id, t, que, ids | d, j}]`, más las de antes que
    todavía no vencieron (`NOV_HORAS`). Uno por corrida y por liga con todos los resultados nuevos juntos —una jornada
    de cinco batallas es UN aviso, no cinco— y uno por cada fecha anunciada.

    ⚠️ Sólo si ya se conocía la liga (`antes`): la primera lectura trae la temporada entera, y no es una novedad."""
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    t = ahora.strftime('%Y-%m-%dT%H:%M:%SZ')
    corte = (ahora - dt.timedelta(hours=NOV_HORAS)).strftime('%Y-%m-%dT%H:%M:%SZ')
    out = [n for n in viejas or [] if str(n.get('t') or '') >= corte]
    if antes is None:
        return out
    ya = {n['id'] for n in out}
    # (la que ya se avisó el día en que salió no se avisa otra vez cuando entra al resumen de su jornada, con otro mensaje)
    par = lambda b: (frozenset((clave(b[3]), clave(b[4]))), b[2])  # noqa: E731
    dichas_ya = {par(b) for b in antes.values() if len(b) > 6 and b[5] and b[6] not in PUNTOS}
    nuevas = [b[0] for b in bats if b[5] and not (antes.get(b[0]) or [''] * 6)[5] and par(b) not in dichas_ya]
    if nuevas:
        nid = 'r:%s:%s' % (lid, nuevas[-1])
        if nid not in ya:
            out.append({'id': nid, 't': t, 'que': 'res', 'ids': nuevas[-6:]})
    if prox and prox.get('d') and (not prox_antes or prox_antes.get('d') != prox['d']):
        nid = 'f:%s:%s' % (lid, prox['d'])
        if nid not in ya:
            out.append({'id': nid, 't': t, 'que': 'fecha', 'd': prox['d'], 'j': prox.get('j')})
    return out


def es_liso(im):
    """¿La imagen es de un solo color? El desvío del gris, sobre una copia chica: un afiche con fondo liso igual tiene
    letras, y eso ya pasa de 20; el cuadrado verde de FMS Ceuta da 0."""
    from PIL import ImageStat
    return ImageStat.Stat(im.convert('L').resize((64, 64))).stddev[0] < LISO_DESVIO


def subir_flyer(lid, fl):
    """🖼️ El afiche, re-alojado en R2 como `ligas/<liga>/<mensaje>.webp` y achicado a `ANCHO_FLYER`: `(url, w, h)` o
    `None`. Igual que las imágenes del kit (`kit.subir()`): el link de Discord trae `?ex=` y vence a las horas.

    ⚠️ Uno por afiche nuevo, nunca se pisa (el nombre es el del mensaje): una página vieja en caché sigue mostrando el
    suyo. Los viejos quedan en R2 —unos 60 KB cada uno, un par por semana—."""
    import requests
    from PIL import Image
    try:
        r = requests.get(fl['src'], timeout=30)
        if r.status_code != 200 or len(r.content) > 15 * 1024 * 1024:
            print('      ⚠️ el flyer de %s no se pudo bajar (%s)' % (lid, r.status_code))
            return None
        im = Image.open(io.BytesIO(r.content))
        im.load()
        if im.mode in ('RGBA', 'LA', 'P'):
            im = im.convert('RGBA')
            fondo = Image.new('RGB', im.size, (3, 3, 4))
            fondo.paste(im, mask=im.split()[-1])
            im = fondo
        else:
            im = im.convert('RGB')
        if es_liso(im):
            print('      🟩 el flyer de %s (%s) es de un solo color: no es un afiche' % (lid, fl['id']))
            LISOS.setdefault(lid, set()).add(fl['id'])
            return None
        if im.width > ANCHO_FLYER:
            im = im.resize((ANCHO_FLYER, round(im.height * ANCHO_FLYER / im.width)), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, 'WEBP', quality=CALIDAD_FLYER, method=4)
        import subir_cartas as SC
        clave_r2 = 'ligas/%s/%s.webp' % (lid, fl['id'])
        rr = SC.sesion().put('%s/objects/%s' % (SC.API, clave_r2), data=buf.getvalue(),
                             headers={'Content-Type': 'image/webp'}, timeout=60)
        if SC._ok(rr, clave_r2) is None:
            return None
        return '%s/%s' % (SC.PUBLICA, clave_r2), im.width, im.height
    except Exception as e:                               # noqa: BLE001
        print('      ⚠️ el flyer de %s: %s' % (lid, str(e)[:120]))
        return None


MESES = ('enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre',
         'noviembre', 'diciembre')
DIAS_SEM = ('lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo')
#: sobre el texto en minúsculas y sin tildes (`_bajo()`): «18 de octubre», «este domingo», «hoy»
_FECHA = re.compile(r'\b(\d{1,2})\s+de\s+(%s)\b' % '|'.join(MESES))
_DIA_SEM = re.compile(r'\b(?:este|el|proximo|nos vemos el|los esperamos el)\s+(%s)\b(?!\s+pasado)' % '|'.join(DIAS_SEM))
_HOY = re.compile(r'\bhoy\b')
#: «hoy» sólo cuenta si el anuncio habla de la fecha («HOY la sede de la jornada…»): «hoy puedo después de las 6» es
#: alguien diciendo cuándo puede
_DE_FECHA = re.compile(r'\b(jornada|fecha|batallas?|sede|cede)\b')
#: lo que viene antes de una fecha que NO es la fecha: «tienen plazo HASTA el 24», «la jornada TERMINA el jueves»
_NO_ES = re.compile(r'(plazo|hasta|termina|terminan|cierra|cierran|vence|vencen|limite)\W+(?:\S+\W+){0,3}$')
_MARCA = re.compile(r'<t:(\d{9,11})(?::[a-zA-Z])?>')


def _bajo(t):
    """Para buscar fechas: sin emojis propios, sin tildes y en minúsculas."""
    return _plano(EMOJI.sub(' ', str(t or ''))).lower()


def _zona(cc):
    from zoneinfo import ZoneInfo
    import cuando as C
    try:
        return ZoneInfo(C.ZONA_BANDERA.get(str(cc or '').upper()) or 'America/New_York')
    except Exception:                                    # noqa: BLE001
        return dt.timezone(dt.timedelta(hours=-4))


def _instante(s):
    try:
        t = dt.datetime.fromisoformat(str(s).replace('Z', '+00:00'))
    except ValueError:
        return None
    return t if t.tzinfo else t.replace(tzinfo=dt.timezone.utc)


def _hora_bandera(texto, d):
    """«22:00 🇨🇱» (o «22 HS CHILE») en el mismo anuncio que la fecha `d`: el instante en ISO UTC, o `''`. Sin bandera
    ni país escrito no hay hora: «a las 21» no dice de dónde (la regla de `cuando.py`)."""
    import cuando as C
    from zoneinfo import ZoneInfo
    t = EMOJI.sub(' ', str(texto or ''))
    hm = C._hora_de(t)
    b = C._BANDERA.search(t)
    cc = (chr(ord(b.group(1)) - 0x1F1E6 + 65) + chr(ord(b.group(2)) - 0x1F1E6 + 65)) if b else C._pais_escrito(t)
    zona = C.ZONA_BANDERA.get(cc or '')
    if not hm or not zona:
        return ''
    loc = dt.datetime(d.year, d.month, d.day, hm[0], hm[1], tzinfo=ZoneInfo(zona))
    return loc.astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def proxima_de(L, msgs, ahora=None):
    """🗓️ La próxima fecha que ANUNCIÓ la liga, o `None`: `{d: 'AAAA-MM-DD', t: ISO UTC o '', j, id}`.

    Del anuncio más nuevo que dice una fecha: la marca de Discord `<t:…>` (el instante exacto), «18 de octubre», «este
    domingo» o «HOY» con la jornada. `d` es el día en el país de la liga (`cc`); `t`, el instante, SÓLO con la marca o
    con una hora con bandera (`_hora_bandera()`): el día solo no alcanza para una cuenta atrás al segundo.

    ⚠️ Si la más nueva que dice una fecha ya pasó, no hay próxima: una más vieja que todavía no llegó sería una fecha
    que se movió. Y «plazo hasta el 24» no es una fecha (`_NO_ES`)."""
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    z = _zona(L.get('cc'))
    hoy = ahora.astimezone(z).date()
    for m in reversed(msgs):
        texto = m.get('content') or ''
        pub = _instante(m.get('t'))
        if not texto.strip() or pub is None or not _de_la_liga(L, texto) or ahora - pub > dt.timedelta(days=45):
            continue
        loc = pub.astimezone(z)
        b = _bajo(texto)
        d, t_iso = None, ''
        mm = _MARCA.search(texto)
        if mm:
            ins = dt.datetime.fromtimestamp(int(mm.group(1)), dt.timezone.utc)
            d, t_iso = ins.astimezone(z).date(), ins.strftime('%Y-%m-%dT%H:%M:%SZ')
        if d is None:
            for f in _FECHA.finditer(b):
                if _NO_ES.search(b[max(0, f.start() - 40):f.start()]):
                    continue
                mes, dia = MESES.index(f.group(2)) + 1, int(f.group(1))
                try:
                    c = dt.date(loc.year, mes, dia)
                    # «3 de enero» escrito en diciembre es del año que viene
                    if c < loc.date() - dt.timedelta(days=60):
                        c = dt.date(loc.year + 1, mes, dia)
                except ValueError:
                    continue
                d = c
                break
        if d is None:
            s = _DIA_SEM.search(b)
            if s and not _NO_ES.search(b[max(0, s.start() - 40):s.start()]):
                d = loc.date() + dt.timedelta(days=(DIAS_SEM.index(s.group(1)) - loc.weekday()) % 7)
        if d is None:
            h = _HOY.search(b)
            if h and _DE_FECHA.search(b) and not _NO_ES.search(b[max(0, h.start() - 40):h.start()]):
                d = loc.date()
        if d is None:
            continue
        if d < hoy:
            return None
        js = JORNADA.search(_plano(texto))
        return {'d': d.isoformat(), 't': t_iso or _hora_bandera(texto, d), 'j': int(js.group(1) or js.group(2)) if js else None,
                'id': m['id']}
    return None


# ── Discord ───────────────────────────────────────────────────────────────
#: 🔎 cómo se llama cada canal de una liga, para encontrarlo si se movió (y para sus vecinos)
NOMBRE_CANAL = {'ver': r'VEREDICT|RESULTADO', 'an': r'ANUNCIO|AVISOS|NOTICIA', 'tabla': r'TABLA'}


def ubicar(L, lst):
    """🔴 DÓNDE ESTÁ CADA CANAL DE UNA LIGA, de la lista de canales de su servidor (`GET /guilds/{g}/channels`).
    `{ver, an, tabla, vis, beat, voz, faltan, movidos}`.

    DDF rehízo sus canales el 01/11/2026 y sus 4 ligas se quedaron con ids muertos. `_mensajes()` contesta `[]` a un 404,
    lo guardado sigue ahí y la página se ve bien: **nada avisa**. Lo encontré cuatro días después, y por casualidad. Ahora:
    si un canal ya no está, se busca en la categoría de esa liga (`vre`) uno que se llame igual —lo resoluble se resuelve
    solo—, y si no aparece queda en `faltan`, que va al canal de Logs (`_avisar_canales()`).

    `vis`, `beat` y `voz` son sus vecinos, los de la misma categoría: no se escriben a mano, así no vuelven a quedar
    viejos. Son las señales del vigía (`bot/ligas_vivo.js`)."""
    por = {str(c.get('id')): c for c in lst}
    out = {'ver': L.get('ver') or '', 'an': L.get('an') or '', 'tabla': L.get('tabla') or ''}
    faltan = [q for q in ('ver', 'an', 'tabla') if out[q] and out[q] not in por]
    movidos = {}
    if faltan and L.get('vre'):
        cat = next((str(c['id']) for c in lst if c.get('type') == 4 and re.search(L['vre'], _plano(c.get('name')), re.I)), '')
        hijos = [c for c in lst if cat and str(c.get('parent_id') or '') == cat and c.get('type') in (0, 5)]
        for q in list(faltan):
            c = next((x for x in hijos if re.search(NOMBRE_CANAL[q], _plano(x.get('name')), re.I)), None)
            if c:
                out[q] = movidos[q] = str(c['id'])
                faltan.remove(q)
    ver = por.get(out['ver'])
    cat = str((ver or {}).get('parent_id') or '')
    herm = [c for c in lst if cat and str(c.get('parent_id') or '') == cat]

    def vecino(rx):
        return next((str(c['id']) for c in herm if c.get('type') in (0, 5) and re.search(rx, _plano(c.get('name')), re.I)), '')
    out['vis'], out['beat'] = vecino(r'VISUAL'), vecino(r'BEAT')
    out['voz'] = next((str(c['id']) for c in herm if c.get('type') in (2, 13)), '')
    # 📋 su tabla, si nadie la escribió en `LIGAS`: FMS Plaza publicó cinco y no se leía ninguna. Y los otros canales de la
    # misma categoría donde anuncia: el campeón de FDS Perú salió en «anuncios-liga» y leíamos «fechas»; el de Plaza, en
    # «campeones». Sólo si la categoría es de ESA liga, no la de todo el servidor
    solo = not any(re.search(r'LLAVE|INSCRIPCI', _plano(c.get('name')), re.I) for c in herm)
    if not out['tabla'] and solo:
        out['tabla'] = vecino(r'TABLA')
    out['mas'] = [str(c['id']) for c in herm if c.get('type') in (0, 5) and re.search(r'ANUNCIO|CAMPEON|AVISO', _plano(c.get('name')), re.I)
                  and str(c['id']) not in (out['ver'], out['an'], out['tabla'])][:3] if solo else []
    out['faltan'], out['movidos'] = faltan, movidos
    return out


def mapa_canales(s, sin=()):
    """`{sv: {g, lst}}`, una lista de canales por servidor. Sin respuesta, ese servidor no está: no se avisa de nada.

    🆕 Los de las ligas y además los confirmados de la Liga: una liga nueva puede aparecer en un servidor que todavía no
    tiene ninguna (`descubrir()`). `sin`: los que tienen el beneficio de ligas apagado en el Dashboard."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
            svs = json.load(f).get('servidores') or {}
    except (OSError, ValueError):
        return {}
    out = {}
    todos = {L['sv'] for L in LIGAS.values()} | {k for k, v in svs.items() if v.get('confirmado') and v.get('guild_id')}
    for sv in sorted(todos - set(sin or ())):
        g = str((svs.get(sv) or {}).get('guild_id') or '')
        if not g:
            continue
        try:
            r = s.get('https://discord.com/api/v10/guilds/%s/channels' % g, timeout=30)
            if r.status_code == 200:
                out[sv] = {'g': g, 'lst': r.json()}
        except Exception:                                # noqa: BLE001
            pass
        time.sleep(0.3)
    return out


def _avisar_canales(viejos, ubicados):
    """🔔 Al canal de Logs, una vez: los canales que se fueron y los que se encontraron solos. `viejos`: lo ya avisado."""
    lineas = []
    for lid, u in ubicados.items():
        n = LIGAS[lid]['n']
        nuevos = [q for q in u['faltan'] if q not in (viejos.get(lid) or [])]
        que = {'ver': 'los veredictos', 'an': 'los anuncios', 'tabla': 'la tabla'}
        if nuevos:
            lineas.append('🔴 **%s** · ya no existe el canal de %s' % (n, ' ni '.join(que[q] for q in nuevos)))
        if u.get('movidos'):
            lineas.append('✅ **%s** · se movió %s y lo encontré solo: `%s`' % (
                n, ' y '.join(que[q] for q in u['movidos']), ' '.join(u['movidos'].values())))
    if not lineas:
        return False
    try:
        import avisar
        return avisar.mandar('🏟️ Las ligas: cambiaron sus canales', lineas[:12])
    except Exception:                                    # noqa: BLE001
        return False


# ── 🆕 LAS LIGAS NUEVAS, SOLAS ──────────────────────────────────────────────────────────────────────────────────────
# Dlx, 11/11/2026: «asegúrate de que el bot detecte una nueva liga y la agregue automáticamente a la colección de ligas».
# Hasta ese día cada liga se escribía a mano en `LIGAS`, y la «𝑫𝑰𝑴𝑬𝑵𝑺𝑰𝑶𝑵 𝑾𝑶𝑹𝑫 𝑺𝑬𝑹𝑰𝑬𝑺 𝟐𝟔» de DDF arrancó sin que
# nadie la viera. Ahora `descubrir()` mira las categorías de cada servidor y la que tiene forma de liga entra sola.

#: 🔴 UNA CATEGORÍA ES UNA LIGA si tiene veredictos (o resultados), algo de liga (tabla, jornadas, line-up) y nada de
#: torneo con llave, y además su nombre dice liga —o tiene tabla Y jornadas—. Medido el 11/11/2026 sobre los seis
#: servidores con ligas: pasa sólo la de DDF; «FMS INTERNACIONAL» de FRZ es un torneo con llaves y «Torneos y Eventos» de
#: Urban, eventos
NUEVA_NOMBRE = re.compile(r'\b(?:LIGA|LEAGUE|FMS|FMH|SERIES|CHAMPIONS|DIVISION|CONFERENCE)\b', re.I)
NUEVA_VER = re.compile(r'VEREDICT|RESULTADO', re.I)
NUEVA_LIGA = re.compile(r'TABLA|JORNADA|LINE.?UP|ROSTER|FECHAS', re.I)
NUEVA_NO = re.compile(r'LLAVE|INSCRIPCI', re.I)
#: 🏟️ y, para una liga elegida en el /setup, tampoco una categoría con un canal de EVENTOS: sería la de sus torneos
ELEGIDA_NO = re.compile(r'EVENTO', re.I)
#: el canal de anuncios, en este orden: de ahí salen el flyer, la próxima fecha y el campeón
NUEVA_AN = ('ANUNCIO', 'NOTICIA', 'AVISO', 'INFO', 'FECHA')
#: cuántas batallas cerradas tiene que entender un lector para que la liga entre: con una sola puede ser casualidad
NUEVA_MIN = 2
#: 🌎 el país de una liga por su nombre, cuando no trae bandera: la hora de «hoy» y «el domingo» de sus anuncios
PAIS_DE = {'ESPANA': 'ES', 'PERU': 'PE', 'MEXICO': 'MX', 'TRICOLOR': 'CO', 'COLOMBIA': 'CO', 'ANDES': 'CL', 'CHILE': 'CL',
           'ALBICELESTE': 'AR', 'ARGENTINA': 'AR', 'VENEZUELA': 'VE', 'ECUADOR': 'EC', 'BOLIVIA': 'BO', 'URUGUAY': 'UY'}
_CONECTORES = {'de', 'del', 'la', 'las', 'los', 'el', 'y', 'en'}


def _lectores():
    """🧪 Los lectores que se prueban con una liga nueva: los que no piden más que los mensajes. Snake y FRZ comparten
    canal entre ligas y piden su emoji o su título, así que una de ésas se suma a mano."""
    return {'U': _u, 'D1': _d1, 'D2': _d2, 'FD': _fd, 'K': _lk, 'FF': _ff}


def nombre_liga(cat):
    """El nombre de una categoría para mostrar: sin emojis ni adornos, con las letras de fantasía pasadas a normales y
    las siglas en mayúscula. «𝑫𝑰𝑴𝑬𝑵𝑺𝑰𝑶𝑵 𝑾𝑶𝑹𝑫 𝑺𝑬𝑹𝑰𝑬𝑺 𝟐𝟔 🌌» → «Dimension Word Series 26», como lo escribe DDF."""
    t = EMOJI.sub(' ', _letras(cat or ''))
    pal = [p for p in re.split(r'[^0-9A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+', t) if p]
    out = []
    for i, p in enumerate(pal):
        if i and p.lower() in _CONECTORES:
            out.append(p.lower())
        elif p.lower() in ('la', 'el', 'los', 'las'):
            out.append(p.capitalize())
        elif len(p) <= 3 and p.isalpha():
            out.append(p.upper())
        else:
            out.append(p[:1].upper() + p[1:].lower())
    return ' '.join(out)[:40]


def _vre_de(n):
    """Un patrón para reconocer la liga por su nombre: su categoría si se mueve y el título de sus videos."""
    pal = [re.escape(p) for p in _plano(n).upper().split() if len(p) >= 3 and not p.isdigit()][:3]
    return r'\s+'.join(pal) or re.escape(_plano(n).upper())


def cc_de(nombre, sv, conocidas=None):
    """El país de una liga: la primera bandera de su categoría, si no su nombre (`PAIS_DE`), y si no el de la última liga
    de su servidor. `''` si no hay nada."""
    m = re.search('[\U0001F1E6-\U0001F1FF]{2}', nombre or '')
    if m:
        return ''.join(chr(ord(c) - 0x1F1E6 + 65) for c in m.group(0))
    p = _plano(nombre).upper()
    for k, v in PAIS_DE.items():
        if re.search(r'\b%s\b' % k, p):
            return v
    return next((L.get('cc') or '' for L in reversed(list((conocidas or LIGAS).values())) if L.get('sv') == sv), '')


def ligas_del_setup(svs=None):
    """🏟️ `{sv: {lg, ev}}`: el canal de RESULTADOS de cada liga que cada servidor confirmado eligió en su /setup
    (`canales_setup.lg` de `datos/servidores.json`, que escribe `tiers.canales_del_setup()`), y los de sus EVENTOS que
    eligió ahí mismo (`ev`: anuncios, inscripciones, veredictos y llaves), que no pueden compartir categoría con una liga.
    Ver `candidatas()`."""
    if svs is None:
        try:
            with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
                svs = (json.load(f) or {}).get('servidores') or {}
        except (OSError, ValueError):
            return {}
    out = {}
    for sv, d in (svs or {}).items():
        if isinstance(d, dict) and d.get('confirmado'):
            cs = d.get('canales_setup') or {}
            ids = [str(i) for i in (cs.get('lg') or []) if re.match(r'^\d{15,22}$', str(i))][:5]
            if ids:
                ev = ([str(cs.get(k)) for k in ('an', 'in', 've') if cs.get(k)] + [str(i) for i in (cs.get('ll') or [])]
                      + [str(i) for i in (cs.get('ev') or [])])
                out[sv] = {'lg': ids, 'ev': [i for i in ev if re.match(r'^\d{15,22}$', i)]}
    return out


def candidatas(sv, lst, conocidas=None, elegidos=(), eventos=()):
    """🔎 Las categorías de un servidor con forma de liga que ninguna liga conocida usa: `[{cat, n, ver, an, tabla, cc}]`.
    `lst`: `GET /guilds/{g}/channels`. Ver `NUEVA_NOMBRE` para la regla.

    🏟️ `elegidos`: los canales de resultados que el servidor eligió en su /setup (21/11/2026, Dlx por Makma: *«cómo puede
    agregar sus ligas»*). Ésos no pasan por los nombres —su admin ya dijo que es una liga—: su categoría es la liga, y de
    ella salen la tabla y los anuncios, como en las demás. ⚠️ Pero tiene que tener categoría: `marcar_fuera()` la saca de
    los eventos, y sin eso sus resultados se leerían también como llaves (ya le pasó a Carimex con una «RÉPLICA FINAL»).
    Llevan `setup: True`. Lo demás sigue igual: entra cuando un lector la entiende y se está jugando (`descubrir()`).
    `eventos`: los canales de sus eventos elegidos en el /setup, que no pueden estar en la categoría de una liga."""
    conocidas = LIGAS if conocidas is None else conocidas
    # ♻️ LKR le cambia el nombre a la categoría de una liga que terminó y arranca otra ahí (25/12/2026: Kronos usa los
    # anuncios y la tabla que fueron de FMS España, así que nunca se encontró). La que ya no tiene su canal de veredictos no
    # ocupa ninguno, y la que se cerró porque vaciaron sus canales (`reciclada`), tampoco
    hay = {str(c.get('id')) for c in lst or []}
    vivas = [L for L in conocidas.values() if L.get('sv') == sv and not L.get('reciclada') and str(L.get('ver')) in hay]
    usados = {str(L.get(q)) for L in vivas for q in ('ver', 'an', 'tabla') if L.get(q)}
    cats = {str(L.get('cat')) for L in conocidas.values() if L.get('cat') and not L.get('reciclada')}
    hijos = {}
    for c in lst or []:
        if c.get('type') in (0, 5) and c.get('parent_id'):
            hijos.setdefault(str(c['parent_id']), []).append(c)
    out = []
    for c in lst or []:
        cid = str(c.get('id'))
        if c.get('type') != 4 or cid in cats:
            continue
        hs = sorted(hijos.get(cid) or [], key=lambda x: x.get('position') or 0)
        if not hs or any(str(h['id']) in usados for h in hs):
            continue
        nom = [(h, _plano(h.get('name'))) for h in hs]
        ver = next((h for h, n in nom if NUEVA_VER.search(n)), None)
        if not ver or not any(NUEVA_LIGA.search(n) for _h, n in nom) or any(NUEVA_NO.search(n) for _h, n in nom):
            continue
        tb = next((h for h, n in nom if re.search('TABLA', n, re.I)), None)
        # 📋 o tiene su plantel: «MULTIVERS», con line-up, veredictos y sin llaves ni inscripciones, es una liga y no lo dice
        if not NUEVA_NOMBRE.search(_plano(c.get('name'))) and not (tb and any(re.search('JORNADA', n, re.I) for _h, n in nom)) \
                and not any(re.search(r'LINE.?UP|ROSTER', n, re.I) for _h, n in nom):
            continue
        an = next((h for rx in NUEVA_AN for h, n in nom if re.search(rx, n, re.I)), None)
        out.append({'cat': cid, 'n': nombre_liga(c.get('name')), 'ver': str(ver['id']), 'an': str(an['id']) if an else '',
                    'tabla': str(tb['id']) if tb else '', 'cc': cc_de(c.get('name'), sv, conocidas)})
    # 🏟️ las elegidas en el /setup (ver arriba): sin mirar los nombres, y el canal de resultados es el que eligieron
    por_id = {str(c.get('id')): c for c in lst or []}
    for vid in elegidos or ():
        v = por_id.get(str(vid))
        if not v or v.get('type') not in (0, 5) or str(vid) in usados:
            continue
        cid = str(v.get('parent_id') or '')
        cat = por_id.get(cid)
        if not cat or cat.get('type') != 4 or cid in cats:
            continue
        hs = hijos.get(cid) or []
        # ⚠️ ni la categoría de otra liga conocida, ni la de los EVENTOS (con llaves o inscripciones, `NUEVA_NO`): pasaría
        # entera a `categorias_fuera` y sus llaves de eventos dejarían de leerse. El /setup avisa lo mismo (`estadoCanalLiga()`)
        ev = {str(i) for i in eventos or ()}
        if any(str(h['id']) in usados or str(h['id']) in ev for h in hs) or                 any(NUEVA_NO.search(_plano(h.get('name'))) or ELEGIDA_NO.search(_plano(h.get('name'))) for h in hs):
            print('   ⚠️ /setup de %s: el canal %s no está en una categoría propia de liga' % (sv, vid))
            continue
        ya = next((o for o in out if o['cat'] == cid), None)
        if ya:
            ya.update(ver=str(vid), setup=True)
            continue
        nom = [(h, _plano(h.get('name'))) for h in sorted(hijos.get(cid) or [], key=lambda x: x.get('position') or 0)]
        tb = next((h for h, n in nom if re.search('TABLA', n, re.I)), None)
        an = next((h for rx in NUEVA_AN for h, n in nom if re.search(rx, n, re.I) and str(h['id']) != str(vid)), None)
        out.append({'cat': cid, 'n': nombre_liga(cat.get('name')), 'ver': str(vid), 'an': str(an['id']) if an else '',
                    'tabla': str(tb['id']) if tb else '', 'cc': cc_de(cat.get('name'), sv, conocidas), 'setup': True})
    return out


def _general(msgs):
    """🧠 Lo que lee el lector general, sin saber de qué liga es."""
    import ligas_lector
    try:
        return [b for b in ligas_lector.leer(msgs or []) if not b.get('df') and not b.get('nulo')]
    except Exception:                                    # noqa: BLE001
        return []


def elegir_lector(msgs, preferida=''):
    """🧪 Qué lector entiende los veredictos de una liga nueva: `({familia: batallas cerradas}, la elegida o '')`. Gana el
    que cierra más, y con menos de `NUEVA_MIN` no gana ninguno: se vuelve a probar en la corrida siguiente.

    ⚠️ NO SE ADIVINA POR EL SERVIDOR. Medido el 11/11/2026 con la de DDF: el lector de LKR cerró 2 de 2 batallas, el de
    las otras ligas de DDF 1 y el de Titans 0. Cada liga escribe como quiere su host, no como su servidor."""
    n = {}
    for fam, f in _lectores().items():
        try:
            n[fam] = sum(1 for b in f(msgs or []) if b.get('gana') and not b.get('df') and not b.get('nulo'))
        except Exception:                                # noqa: BLE001
            n[fam] = 0
    mejor = max(n.values()) if n else 0
    if mejor < NUEVA_MIN:
        # 🧠 ningún formato solo, pero entre todos sí: el lector general (`ligas_lector.py`), que los prueba batalla por batalla
        n['G'] = sum(1 for b in _general(msgs) if b.get('gana'))
        return n, 'G' if n['G'] >= NUEVA_MIN else ''
    cand = [f for f in n if n[f] == mejor]
    return n, (preferida if preferida in cand else cand[0])


def _id_nueva(sv, n, usados):
    base = '%s-%s' % (sv.lower(), re.sub(r'[^a-z0-9]+', '-', _plano(n).lower()).strip('-')[:32])
    lid, i = base, 2
    while lid in usados:
        lid, i = '%s-%d' % (base, i), i + 1
    return lid


#: 🆕 cada cuántas horas se vuelve a probar una liga encontrada que todavía no se lee: sus veredictos no cambian de
#: formato de una vuelta a la otra, y son pedidos a Discord
NUEVA_PROBAR_H = 6


def _desde_el_hueco(bats, dias=CIERRA_DIAS):
    """Las batallas desde el último parón de más de `dias` sin ninguna: la temporada que se está jugando. Para la primera
    lectura de una liga nueva —DDS canceló su temporada el 12/10 y anunció la vuelta: lo de antes no es de la que arranca—."""
    bs = sorted((b for b in bats or [] if b[1]), key=lambda b: b[1])
    corte = 0
    for i in range(1, len(bs)):
        a, b = _instante(bs[i - 1][1]), _instante(bs[i][1])
        if a and b and (b - a).days > dias:
            corte = i
    return bs[corte:]


def lector_del_servidor(sv):
    """📌 El lector que usan las ligas de ese servidor (`ligas_lector` en `datos/servidores.json`), o `''`."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
            x = (json.load(f).get('servidores') or {}).get(sv) or {}
    except (OSError, ValueError):
        return ''
    return str(x.get('ligas_lector') or '') if isinstance(x, dict) else ''


def esperan():
    """⏸️ `{sv: {categoría}}` de las ligas que NO entran solas aunque un lector las lea (`ligas_esperan` de cada servidor
    en `datos/servidores.json`). 15/11/2026, FMS Ceuta: el lector de LKR leía 16 de sus 53 batallas, se salteaba su
    cierre de siempre («# LAST🇺🇾 🐐») y tomaba «REPETIMIENTO DE JORNADA 2 LAST» por un nombre; su tabla habría puesto
    a LAST arriba con Trot campeón invicto. Esperan su lector propio, o que Dlx las saque de acá.

    ✅ FMS Ceuta salió el 16/11/2026: el lector K aprendió su forma (`PUNTOS_ANTES`, `DF_LINEA`, `TIT_REP`) y está en
    `LIGAS` como `ceu-fms-ceuta`. Medido: Trot 6 de 6, invicto, como lo anunció su servidor."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
            svs = json.load(f).get('servidores') or {}
    except (OSError, ValueError):
        return {}
    return {sv: {str(i) for i in ((x.get('ligas_esperan') or {}).get('ids') or [])}
            for sv, x in svs.items() if isinstance(x, dict) and x.get('ligas_esperan')}


def _renombradas(s, mapa, ligas, primeras, ahora_s):
    """♻️ A la categoría de una liga encontrada sola le cambiaron el nombre. Son dos casos, y el nombre no los separa:
        la misma liga   «Champions League» pasó a llamarse «Fms Caribe» con sus batallas ahí: se le cambia el nombre
        otra liga       vaciaron los canales de «FMS Argentina» y ahora se compite «La Liga (LFV)»: la de antes terminó
                        (`reciclada`) y la nueva la encuentra `candidatas()`, con su propio id
    Los separa si el mensaje de la PRIMERA batalla que se leyó sigue en el canal (`primeras`: {liga: id del mensaje}); la
    última no sirve: cuando se mira, ya se leyeron con el nombre viejo las primeras de la nueva. Ésas se le sacan a la que
    terminó (`desde_nueva`, el mensaje más viejo que hay hoy). Si Discord no contesta, no se toca nada. Cambia `ligas` en el lugar."""
    for lid, L in ligas.items():
        c = next((x for x in ((mapa or {}).get(L.get('sv')) or {}).get('lst') or [] if str(x.get('id')) == str(L.get('cat'))), None)
        if not c or L.get('reciclada'):
            continue
        n = nombre_liga(c.get('name'))
        if not n or clave(n) == clave(L.get('n')):
            continue
        m = str(primeras.get(lid) or '')
        esta = True
        if m and s is not None:
            try:
                r = s.get('https://discord.com/api/v10/channels/%s/messages/%s' % (L['ver'], m), timeout=30)
                if r.status_code not in (200, 404):
                    continue
                esta = r.status_code == 200
            except Exception:                            # noqa: BLE001
                continue
        if esta:
            print('   ✏️ %s ahora se llama %s' % (L['n'], n))
            L.update(n=n, vre=_vre_de(n), cc=cc_de(c.get('name'), L['sv']) or L.get('cc') or '')
        else:
            print('   ♻️ vaciaron los canales de %s y ahora es %s: es otra liga' % (L['n'], n))
            L['reciclada'] = ahora_s
            # lo más viejo que hay hoy en sus veredictos y en su tabla, si también la vaciaron (su primer mensaje es
            # posterior a la primera batalla): la tabla nueva sale antes que la primera batalla
            ts = []
            for ch in (L['ver'], L.get('tabla')):
                try:
                    x = (s.get('https://discord.com/api/v10/channels/%s/messages?after=0&limit=1' % ch, timeout=30).json() or [{}])[0] if ch else {}
                    if x.get('id') and m.isdigit() and int(x['id']) > int(m):
                        ts.append(str(x.get('timestamp') or '')[:19] + 'Z')
                except Exception:                        # noqa: BLE001
                    pass
            L['desde_nueva'] = min(ts + [ahora_s])


def descubrir(s, mapa, viejas, ahora=None, quietas=None, elegidas=None, primeras=None):
    """🆕 Las ligas nuevas: `{id: liga}` con las de antes. Una recién vista se guarda con `fam: ''` hasta que un lector la
    entienda (`elegir_lector()`) Y se esté jugando —algún resultado en las últimas `CIERRA_DIAS`—; ahí entra a `LIGAS` y
    se lee como las demás. La que no, se vuelve a probar cada `NUEVA_PROBAR_H`. `s`: la sesión de Discord (para leer sus
    veredictos), o `None` para no leer nada.

    ⚠️ Medido el 11/11/2026 en los 13 servidores: diez categorías con forma de liga que no estaban. Dos se leen —la de
    DDF, que arrancó esa semana, y la de DDS, cancelada el 12/10— y las ocho de FFS y FVS no las entiende ningún lector.
    Sin la regla de «se está jugando», la de DDS entraba con la temporada cancelada."""
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    ahora_s = ahora.strftime('%Y-%m-%dT%H:%M:%SZ')
    # ⏸️ las que esperan su lector (`esperan()`): ni se guardan ni se prueban
    quietas = esperan() if quietas is None else quietas
    out = {k: dict(v) for k, v in (viejas or {}).items() if str(v.get('cat')) not in quietas.get(v.get('sv'), ())}
    # 🧹 la que nunca se pudo leer y cuya categoría ya no está, se va: no era una liga, o se borró antes de jugarse
    for lid in list(out):
        m = (mapa or {}).get(out[lid].get('sv'))
        if m and not out[lid].get('fam') and str(out[lid].get('ver')) not in {str(c.get('id')) for c in m.get('lst') or []}:
            del out[lid]
    # 📌 y la que ya está escrita a mano en `LIGAS` con su mismo canal, también: se lee una sola vez
    fijas = {str(L.get('ver')) for lid, L in LIGAS.items() if not L.get('auto')}
    for lid in [k for k, v in out.items() if str(v.get('ver')) in fijas]:
        del out[lid]
    _renombradas(s, mapa, out, primeras or {}, ahora_s)
    # 🏟️ los canales de resultados elegidos en el /setup (`ligas_del_setup()`)
    elegidas = ligas_del_setup() if elegidas is None else elegidas
    for sv, m in sorted((mapa or {}).items()):
        el = elegidas.get(sv) or {}
        for c in candidatas(sv, m.get('lst'), dict(LIGAS, **out), elegidos=el.get('lg') or (), eventos=el.get('ev') or ()):
            if c['cat'] in quietas.get(sv, ()):
                continue
            lid = _id_nueva(sv, c['n'], set(LIGAS) | set(out))
            out[lid] = dict(c, sv=sv, fam='', vre=_vre_de(c['n']), auto=True, visto=ahora.strftime('%Y-%m-%dT%H:%M:%SZ'))
            print('   🆕 liga nueva en %s: %s (categoría %s)' % (sv, c['n'], c['cat']))
    corte = (ahora - dt.timedelta(days=CIERRA_DIAS)).strftime('%Y-%m-%dT%H:%M:%SZ')
    otra_vez = (ahora - dt.timedelta(hours=NUEVA_PROBAR_H)).strftime('%Y-%m-%dT%H:%M:%SZ')
    for lid, L in out.items():
        if L.get('fam') or L.get('reciclada') or s is None or str(L.get('probado') or '') > otra_vez:
            continue
        pref = next((x.get('fam') for x in reversed(list(LIGAS.values())) if x.get('sv') == L['sv']), '')
        try:
            ms = _mensajes(s, L['ver'], 1)
            prueba, fam = elegir_lector(ms, pref)
            # 📌 EL LECTOR QUE EL SERVIDOR USA SIEMPRE (`ligas_lector` en datos/servidores.json, 17/11/2026): en las ligas
            # de FFS el lector K cerraba algunas batallas MÁS que el FF (81 contra 78 en Argentina) adivinando por los
            # números —el «PTB TOTAL» del que perdió la réplica, un «X DEFAULT» contado como victoria— y entraba con
            # 5 a 7 ganadores equivocados por liga. Si el lector del servidor llega al mínimo, es ése
            forzado = lector_del_servidor(L['sv'])
            if forzado and prueba.get(forzado, 0) >= NUEVA_MIN:
                fam = forzado
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ no pude leer los veredictos de %s (%s)' % (L['n'], str(e)[:60]))
            continue
        L['prueba'], L['probado'] = prueba, ahora_s
        # 🎤 y que se esté jugando: lo último que cerró, de las últimas tres semanas
        ult = max((b['t'] for b in _general(ms) if b.get('gana') and b.get('t')), default='') if fam else ''
        L['quieta'] = bool(fam) and ult < corte
        if fam and ult >= corte:
            L['fam'], L['desde'] = fam, ahora_s
            L.pop('quieta', None)
            print('   🆕 %s se lee con el lector %s (%s)' % (L['n'], fam, prueba))
        elif fam:
            print('   💤 %s se lee con el lector %s, pero no se juega desde el %s: entra cuando vuelva' % (L['n'], fam, ult[:10]))
    return out


def marcar_fuera(nuevas, ruta=None):
    """🔴 La categoría de cada liga nueva, a `categorias_fuera` de su servidor (`datos/servidores.json`): de ahí leen el
    lector de eventos, el de anuncios y el vigía. Sin esto, sus veredictos se leerían como llaves de eventos —ya le pasó a
    Carimex con una «RÉPLICA FINAL»—. Sólo las que ya tienen lector: una que no es liga no le saca nada a los eventos.
    Devuelve las que agregó."""
    ruta = ruta or os.path.join(BASE, 'datos', 'servidores.json')
    try:
        with io.open(ruta, encoding='utf-8') as f:
            todo = json.load(f)
    except (OSError, ValueError):
        return []
    svs = todo.get('servidores') or {}
    puestas = []
    for lid, L in (nuevas or {}).items():
        x = svs.get(L.get('sv'))
        if not L.get('fam') or not L.get('cat') or x is None:
            continue
        cf = x.setdefault('categorias_fuera', {})
        ids = cf.setdefault('ids', [])
        if str(L['cat']) not in [str(i) for i in ids]:
            ids.append(str(L['cat']))
            puestas.append(lid)
    if puestas:
        with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(todo, f, ensure_ascii=False, indent=1)
            f.write('\n')
    return puestas


def _sumar_nuevas(ligas=None, d=None):
    """Las ligas nuevas que ya tienen lector, a `LIGAS`: las de arriba mandan si el id choca."""
    ligas = LIGAS if ligas is None else ligas
    nuevas = (d if d is not None else leer()).get('nuevas') or {}
    for lid, L in nuevas.items():
        # la encontrada sola se pisa: cambió de nombre o terminó (`_renombradas()`) después de que este módulo la cargó
        if (lid not in ligas or ligas[lid].get('auto')) and (L.get('fam') == 'G' or L.get('fam') in _lectores()) and L.get('ver'):
            ligas[lid] = dict(L)
    return ligas


# ── 🏆 LAS TEMPORADAS DE CADA LIGA ──────────────────────────────────────────────────────────────────────────────────
# Dlx, 11/11/2026, a «temporadas de verdad» y «campeón sin preguntarte cuando el servidor lo anuncia»: «Sí, del 1 al 3».
# Hasta ese día cada liga era una sola lista de batallas: la T6 de FMH España se habría sumado a la tabla de la T5, y el
# «💍 ORTIZ CAMPEÓN DE FMH ESPAÑA T.5» de su servidor no lo leía nadie. Ahora una temporada se cierra cuando:
#   · su servidor anuncia el campeón (`campeon_en()`), en los veredictos o en los anuncios
#   · Dlx contesta quién ganó en ✅ Decidir, para el parón sin anuncio (`ligas_fin` de `datos/decisiones.json`)
#   · su servidor borra los canales de la liga (`ubicar()`): ahí también se pregunta quién ganó
# y la siguiente arranca con la primera batalla después del cierre.

CAMPEON = re.compile(r'\bCAMPEONA?\b', re.I)
#: 🔴 «CAMPEÓN» no alcanza. El día antes del de Ortiz, FMH España publicó «¿QUÉ NECESITA ORTIZ PARA SER CAMPEÓN…?», y al
#: arrancar la temporada «el actual campeón nacional viene a defender su título» y «CAMPEÓN ARGENTINO Y CAMPEÓN MUNDIAL».
#: Lo de FZ League es «EL HEPTACAMPEÓN DE LA FZ LEAGUE… ESTARÁ EN LA WORLD SERIES»: `\b` ya lo deja afuera
NO_CAMPEON = re.compile(r'[?¿]|\bPARA\s+SER\b|\bSER\b|\bSERA\b|\bSERIA\b|\bQUIEN\b|\bQUIER|\bNECESITA|\bBUSCA|\bDEFEND|'
                        r'\bACTUAL\b|\bVIGENTE\b|\bREINANTE\b|\bANTERIOR\b|\bPASAD[AO]\b|\bDEBUT|\bCANDIDAT|\bFAVORIT|'
                        r'\bEX\b|\bCONFIRMAD|\bPODRIA|\bPUEDE\b|\bSI\s+GANA|\bJORNADA\b|\bFECHA\b|\bDEL\s+DIA\b|'
                        r'\bNACIONAL\b|\bMUNDIAL\b|\bDEL\s+MUNDO\b|\bINTERNACIONAL\b', re.I)
TEMP_NUM = re.compile(r'\bT\s*\.?\s*(\d{1,2})\b|\bTEMP(?:ORADA|\.)?\s*#?\s*(\d{1,2})\b|\bSEASON\s*(\d{1,2})\b', re.I)
#: 🔁 «CICLO 2», «UFL CARIMEX C1» (Dlx, 25/12/2026: «los ciclos es otra manera para decir que es una temporada nueva»). Va
#: después: en FRZ y Snake Rap el ciclo junta la liga con sus copas y lleva OTRO número («CICLO 17», y la liga va por la 9),
#: así que si el renglón dice su temporada, manda la temporada
CICLO_NUM = re.compile(r'\bCICLO\s*#?\s*(\d{1,2})\b|\bC(\d{1,2})\b', re.I)
#: ⏳ una batalla que se cierra después del anuncio del campeón —el veredicto que llega tarde, la fecha que faltaba— sigue
#: siendo de esa temporada si es de los días siguientes y entre dos de su tabla
GRACIA_DIAS = 7
#: 🏆 cuántas batallas con resultado tiene que llevar una temporada para que un «CAMPEÓN» la cierre: una que recién
#: arranca no tiene campeón, y quien ganó la anterior suele estar arriba de la nueva
CAMPEON_MIN = 6
#: cuántos caracteres puede haber entre «CAMPEÓN» y el nombre de la liga: «ORTIZ CAMPEÓN DE FMH ESPAÑA T.5» sí;
#: «ORTIZ, CAMPEÓN DE LA RED BULL, JUEGA HOY EN FMH ESPAÑA» no
CAMPEON_CERCA = 28


def _sin_marcas(t):
    """Un renglón para buscar: sin emojis propios, menciones ni markdown, en `_plano()` y en mayúsculas."""
    t = re.sub(r'<[@#][!&]?\d+>|https?://\S+', ' ', EMOJI.sub(' ', str(t or '')))
    return re.sub(r'[#*_~|`>]+', ' ', _plano(t)).upper()


def num_temporada(texto):
    """El número de temporada que dice un renglón («T.5», «TEMPORADA # 5», «SEASON 2»), o `None`."""
    t = _sin_marcas(texto)
    m = TEMP_NUM.search(t) or CICLO_NUM.search(t)
    return int(next(g for g in m.groups() if g)) if m else None


def _nombra(texto, nombre):
    """¿El texto nombra a esa persona? Por palabras enteras —«AL» no está en «FINAL»—, y juntando hasta cuatro seguidas:
    «MC KAN» es «MCKAN»."""
    k = clave(nombre)
    if not k:
        return False
    toks = [x for x in (clave(p) for p in EMOJI.sub(' ', _plano(texto)).split()) if x]
    for i in range(len(toks)):
        acc = ''
        for j in range(i, min(len(toks), i + 4)):
            acc += toks[j]
            if acc == k:
                return True
            if len(acc) >= len(k):
                break
    return False


def _en_el_mensaje(texto, nombres, quien=None, r=None):
    """El único de `nombres` que nombra un anuncio de varios renglones, primero por mención. FDS Perú: «TENEMOS CAMPEÓN DE LA
    FDS PERÚ» y, abajo, «<@…> se consagró»; FMS Plaza: «CAMPEÓN DE LA LIGA» y la mención. Con dos de ellos, `None`: no se elige."""
    r = r or (lambda n: n)
    ids = [quien(i) for i in re.findall(r'<@!?(\d{15,22})>', str(texto or ''))] if quien else []
    ks = {clave(r(x)) for x in ids if x}
    por_id = [n for n in nombres if clave(r(n)) in ks]
    if ks:
        return por_id[0] if len(por_id) == 1 else None
    t = _sin_marcas(texto)
    cs = [n for n in nombres if _nombra(t, n)]
    return cs[0] if len(cs) == 1 else None


def campeon_en(L, msgs, nombres, desde='', tn=None, quien=None, r=None):
    """🏆 El campeón que anunció su servidor: `{t, msg, c, n, fuente}` o `None`. `msgs`: los mensajes de la liga
    (veredictos y anuncios, cada uno con su `canal`); `nombres`: los tres primeros de su tabla, que es entre quienes puede
    estar; `desde`: el arranque de la temporada (un anuncio de antes es de otra); `tn`: su número, si se sabe.

    Un renglón cuenta si dice CAMPEÓN sin ser pregunta ni otro título (`NO_CAMPEON`), si nombra a la liga pegado a esa
    palabra (`CAMPEON_CERCA`) —o es un renglón corto en su propio canal de anuncios—, si no es de otra temporada (el
    número) y si el nombre que trae es uno de esos tres. Gana el más nuevo.

    ⚠️ En el canal de veredictos sólo vale con el nombre de la liga: ahí escriben los jurados, y un «ORTIZ CAMPEÓN» de
    aliento a mitad de temporada la cerraría."""
    nombres = [n for n in nombres or [] if clave(n)]
    if not nombres:
        return None
    vre = L.get('vre') or ''
    for m in sorted(msgs or [], key=lambda m: int(m.get('id') or 0), reverse=True):
        if desde and str(m.get('t') or '') < desde:
            break
        if not _de_la_liga(L, m.get('content') or ''):
            continue
        for linea in str(m.get('content') or '').splitlines():
            t = _sin_marcas(linea)
            mc = CAMPEON.search(t)
            if not mc or NO_CAMPEON.search(t):
                continue
            cerca = any(0 <= mv.start() - mc.end() <= CAMPEON_CERCA or 0 <= mc.start() - mv.end() <= CAMPEON_CERCA
                        for mv in re.finditer(vre, t, re.I)) if vre else False
            propio = bool(L.get('an')) and m.get('canal') in [L['an']] + list(L.get('mas') or []) and not L.get('tit') \
                and L.get('gente') is None and len(t.strip()) <= 90
            if not cerca and not propio:
                continue
            n = num_temporada(linea)
            if n and tn and n != tn:
                continue
            # el nombre va antes de «CAMPEÓN» («ORTIZ CAMPEÓN DE…») o después («CAMPEÓN: ORTIZ», «… ES EL CAMPEÓN»)
            antes, despues = t[:mc.start()], t[mc.end():]
            for trozo in (antes, despues):
                # el más largo primero: si están «SOL» y «SOL MC», gana «SOL MC»
                c = next((x for x in sorted(nombres, key=lambda x: -len(clave(x))) if _nombra(trozo, x)), None)
                if c:
                    return {'t': str(m.get('t') or ''), 'msg': str(m.get('id') or ''), 'canal': str(m.get('canal') or ''),
                            'c': c, 'n': n, 'fuente': 'anuncio'}
            # 📢 el título sin nombre: está en el resto del anuncio. Sólo en sus anuncios, no en el canal de los jurados
            if m.get('canal') != L.get('ver'):
                c = _en_el_mensaje(m.get('content'), nombres, quien, r)
                if c:
                    return {'t': str(m.get('t') or ''), 'msg': str(m.get('id') or ''), 'canal': str(m.get('canal') or ''),
                            'c': c, 'n': n, 'fuente': 'anuncio'}
    return None


def campeon_de_tabla(of, lid, desde='', ahora=None):
    """🏁 El campeón de una liga de todos contra todos cuando la última jornada ya se publicó: con 10 en la tabla son 9
    jornadas, y Snake League Generations cerró la suya con «JORNADA 9» y ningún «CAMPEÓN» escrito en sus anuncios. `{t, msg,
    canal, c, n, fuente}` o `None`.

    ⚠️ Sólo una tabla única, con la jornada igual a los que compiten menos uno, el primero solo arriba, y publicada hace
    más de `TABLA_FINAL_H`: a mitad de la última fecha también dice «JORNADA 9»."""
    import ligas_oficial as LO
    ts = LO.elegir(of, lid, desde)
    if len(ts) != 1:
        return None
    t = ts[0]
    fs = t.get('filas') or []
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    q = _instante(t.get('t'))
    if len(fs) < 6 or t.get('j') != len(fs) - 1 or fs[0][1] <= fs[1][1] or not q or ahora - q < dt.timedelta(hours=TABLA_FINAL_H):
        return None
    return {'t': t['t'], 'msg': str(t.get('msg') or ''), 'canal': str(t.get('canal') or ''), 'c': fs[0][0], 'n': None,
            'fuente': 'anuncio'}


#: ver `campeon_de_tabla()`
TABLA_FINAL_H = 72
#: 📖 LO QUE UNA LIGA DIJO CONVERSANDO, y ningún lector puede sacar de un formato (Dlx, 25/12/2026: «te tienes que fijar en
#: los canales tú también, y en lo que dicen los chats»). Leído a mano, canal por canal, con el mensaje que lo prueba:
#: `campeones` (el que salió de una definición), `sin_campeon` (la que quedó a medias) y `puntos` (una batalla cedida)
DICHAS = os.path.join(BASE, 'datos', 'ligas_dichas.json')
_DICHAS = {}


def dichas(que):
    if 'd' not in _DICHAS:
        try:
            with io.open(DICHAS, encoding='utf-8') as f:
                _DICHAS['d'] = json.load(f) or {}
        except (OSError, ValueError):
            _DICHAS['d'] = {}
    return _DICHAS['d'].get(que) or []


def temps_de(lid, x):
    """Los campeones anunciados de una liga: los que leyó `correr()` y los de `DICHAS`, sin repetir una temporada."""
    out = [dict(c) for c in (x or {}).get('temps') or []]
    for c in dichas('campeones'):
        q = _instante(c.get('t'))
        if c.get('liga') == lid and q and not any(abs((q - (_instante(y.get('t')) or q)).days) <= CIERRA_DIAS for y in out):
            out.append({k: v for k, v in dict(c, fuente='anuncio').items() if k not in ('liga', 'por')})
    return out


def num_actual(L, msgs, desde=''):
    """El número de la temporada que juega, el más alto que nombran sus mensajes desde `desde` («FMH ESPAÑA T.5 - TOLEDO
    J2»), o `None`. Sólo renglones que nombran a la liga: el canal de anuncios de FZ League habla de las 14 anteriores."""
    vre = L.get('vre') or ''
    ns, cs = [], []
    for m in msgs or []:
        if desde and str(m.get('t') or '') < desde:
            continue
        for linea in str(m.get('content') or '').splitlines()[:3]:
            t = _sin_marcas(linea)
            if vre and re.search(vre, t, re.I):
                n = num_temporada(linea)
                if n and n < 60:
                    (ns if TEMP_NUM.search(t) else cs).append(n)
    return max(ns or cs) if ns or cs else None


#: 🚫 los anuncios de campeón que NO cierran nada (`datos/decisiones.json`, una lista de ids de mensaje): si el bot leyó
#: mal uno, se anota acá su id —el link del aviso en Logs lo trae— y deja de contar, aunque se vuelva a leer
NO_ANUNCIO = 'ligas_anuncio_no'


def cierres_de(lid, x, decis=None):
    """Los cierres de temporada de una liga, del más viejo al más nuevo: `[{t, c, fuente, n, msg, p}]`. Los anunciados
    (`temps` de `datos/ligas.json`, menos los de `NO_ANUNCIO`), los que Dlx contestó (`ligas_fin`, al final del día de
    su última batalla) y el de los canales borrados (`cerrada`)."""
    decis = _decis(decis)
    no = {str(i) for i in decis.get(NO_ANUNCIO) or []}
    out = [c for c in temps_de(lid, x) if c.get('t') and str(c.get('msg') or '') not in no]
    for f in (decis.get(FIN) or []):
        if f.get('liga') == lid and f.get('ult'):
            out.append({'t': f['ult'] + 'T23:59:59Z', 'c': f.get('campeon') or '', 'p': f.get('podio') or [],
                        'fuente': 'dlx' if f.get('campeon') else 'medias', 'n': None, 'msg': ''})
    cer = (x or {}).get('cerrada')
    if cer and cer.get('t'):
        out.append({'t': cer['t'], 'c': '', 'fuente': 'canales', 'n': None, 'msg': ''})
    # ✂️ la temporada que cambió sin anunciar campeón: el separador, el reseteo, la tabla en cero o la cancelada (`cortes`)
    # ⚠️ Con un campeón en la semana siguiente, cierra el campeón: Ceuta puso «2DA TEMPORADA» en los anuncios dos días antes
    con_c = [_instante(c['t']) for c in out if c.get('c')]
    for c in (x or {}).get('cortes') or []:
        t = _instante(c.get('t'))
        if t and str(c.get('msg') or '') not in no and not any(
                q and dt.timedelta(0) <= q - t <= dt.timedelta(days=GRACIA_DIAS) for q in con_c):
            out.append({'t': c['t'], 'c': '', 'fuente': 'cancelada' if c.get('que') == 'cancelada' else 'corte', 'n': None,
                        'msg': str(c.get('msg') or '')})
    # 🕳️ la que quedó a medias: su organizador se fue, o nadie la siguió. No tiene campeón, aunque alguien vaya primero. Si Dlx
    # contestó quién la ganó, vale lo de Dlx
    for c in dichas('sin_campeon'):
        if c.get('liga') == lid and c.get('t') and not any(
                y.get('fuente') in ('dlx', 'anuncio') and y.get('c') and abs((_instante(y['t']) - _instante(c['t'])).days) <= 2 * CIERRA_DIAS for y in out):
            out.append({'t': c['t'], 'c': '', 'fuente': 'medias', 'n': c.get('n'), 'msg': str(c.get('msg') or '')})
    return sorted(out, key=lambda c: c['t'])


def _temp(bats, c):
    c = c or {}
    return {'bats': bats, 'desde': bats[0][1] if bats else '', 'hasta': c.get('t') or '', 'c': c.get('c') or '',
            'p': c.get('p') or [], 'fuente': c.get('fuente') or '', 'n': c.get('n'), 'msg': c.get('msg') or ''}


def temporadas(bats, cierres, dfs=None):
    """Las batallas partidas por temporada, de la más vieja a la más nueva: `[{bats, desde, hasta, c, p, fuente, n}]`. La
    última no tiene `hasta` si sigue abierta. Un cierre sin batallas después (dos cierres seguidos: el de los canales y
    el que contestó Dlx) no arma una temporada vacía: la que cerró se queda con el que trae campeón, y si los dos lo
    traen, con el de Dlx —lo que contestó él manda sobre lo que se leyó—."""
    bs = sorted((b for b in bats or [] if b[1]), key=lambda b: b[1])
    cs = sorted((c for c in cierres or [] if c.get('t')), key=lambda c: c['t'])
    out, cur, i = [], [], 0

    def otro_cierre(c):
        if out and c.get('c') and (not out[-1]['c'] or (c.get('fuente') == 'dlx' and out[-1]['fuente'] != 'dlx')):
            out[-1].update({k: v for k, v in _temp(out[-1]['bats'], c).items() if k != 'bats'})
    for b in bs:
        while i < len(cs) and b[1] > cs[i]['t']:
            gr = _instante(cs[i]['t'])
            nombres = {clave(x) for y in cur for x in (y[3], y[4])}
            if cur and gr and cs[i].get('fuente') not in ('corte', 'cancelada', 'medias') and _instante(b[1]) <= gr + dt.timedelta(days=GRACIA_DIAS) and \
                    clave(b[3]) in nombres and clave(b[4]) in nombres:
                break
            if cur:
                out.append(_temp(cur, cs[i]))
            else:
                otro_cierre(cs[i])
            cur, i = [], i + 1
        cur.append(b)
    while i < len(cs):
        if cur:
            out.append(_temp(cur, cs[i]))
            cur = []
        else:
            otro_cierre(cs[i])
        i += 1
    if cur:
        out.append(_temp(cur, None))
    # 🏳️ los puntos por DF de una liga que los suma (`puntos_df()`), a la temporada en la que cayeron: después del cierre
    # de la anterior y hasta el suyo. Uno de antes de la primera batalla va a la primera
    for k, t in enumerate(out):
        lo = out[k - 1]['hasta'] if k else ''
        hi = t['hasta']
        t['df'] = [e for e in dfs or [] if e[1] and (not lo or e[1] > lo) and (not hi or e[1] <= hi)]
    return out


def actual_de(temps):
    """La temporada que se muestra: la última con algún resultado. Una que arrancó y todavía no tiene ninguno deja ver la
    que terminó, con su campeón, hasta su primer veredicto."""
    con = [t for t in temps or [] if any(b[5] for b in t['bats'])]
    return con[-1] if con else None


def _temporada_liga_global():
    try:
        import multiplicadores as MU
        return MU.temporada_actual()
    except Exception:                                    # noqa: BLE001
        return ''


def campeones(decis=None, d=None, resolver=None, ps=None, desde=None):
    """🏆 Las temporadas terminadas con campeón, para el Salón, las insignias y la publicación del campeón: las que Dlx
    contestó (`ligas_fin`) y las que anunció su servidor. `[{liga, n, sv, ult, temporada, lt, campeon, podio, t, fuente}]`.

    Si Dlx contestó la misma parada que después anunció el servidor, vale lo de Dlx: una sola fila por temporada. Y una
    temporada anunciada cuyas batallas ya no están (FZ League se queda sólo con la más nueva: `reemplaza`) sale con el
    podio que se guardó al anunciarse. ⚠️ La que terminó antes del arranque de la temporada de la Liga Global (`_desde()`)
    no entra: se ve en su liga, pero no da insignias ni va al Salón —lo mismo que ya no se le pregunta a Dlx—."""
    decis = _decis(decis)
    desde = (_desde() if desde is None else desde)[:10]
    out = [dict(x, fuente='dlx') for x in (decis.get(FIN) or []) if x.get('campeon')]
    ya = {(x.get('liga'), x.get('ult')) for x in out}
    d = d if d is not None else leer()
    r0 = None
    no = {str(i) for i in decis.get(NO_ANUNCIO) or []}
    for lid, x in (d.get('ligas') or {}).items():
        anunc = [c for c in temps_de(lid, x) if c.get('c') and c.get('t') and str(c.get('msg') or '') not in no]
        if not anunc:
            continue
        if r0 is None:
            r0 = _resolvedor_de(resolver)
            ps = por_servidor() if ps is None else ps
        r = _de_servidor(x.get('sv'), r0, ps)
        L = LIGAS.get(lid) or {}
        vistos = set()
        base = {'liga': lid, 'n': x.get('n') or L.get('n') or lid, 'sv': x.get('sv') or L.get('sv') or '',
                'temporada': _temporada_liga_global(), 'fuente': 'anuncio'}
        ts = temporadas(x.get('batallas') or [], cierres_de(lid, x, decis), x.get('df'))
        for t in ts:
            if t['fuente'] != 'anuncio' or not t['c']:
                continue
            vistos.add(t['msg'])
            ult = ultima(t['bats'])
            if (lid, ult) in ya or (desde and ult < desde):
                continue
            tb = de_temporada(lid, x, ts, t, r)
            c = next((f[0] for f in tb if clave(f[0]) == clave(r(t['c']))), r(t['c']))
            out.append(dict(base, ult=ult, lt=t['n'], campeon=c, podio=podio([f[0] for f in tb], c), t=t['hasta']))
        for c in anunc:
            # sólo la que se quedó sin batallas: si las tiene, ya la armó `temporadas()` (con el de Dlx, si contestó)
            if c.get('msg') in vistos or (lid, c.get('ult')) in ya or (desde and (c.get('ult') or c['t'][:10]) < desde) or \
                    any(str(c.get('desde') or '') <= str(b[1] or '') <= c['t'] for b in x.get('batallas') or [] if b[1]):
                continue
            p = [r(n) for n in c.get('p') or [c['c']]]
            out.append(dict(base, ult=c.get('ult') or c['t'][:10], lt=c.get('n'), campeon=r(c['c']), podio=p, t=c['t']))
    return out


def para_vigia(d=None):
    """🏟️ Lo que lee el vigía para ver qué se mueve en cada liga: `{lista: [{id, n, sv, g, fam, ver, vis, beat, voz}]}`.
    Cambia sólo si una liga cambia de canales: una escritura de KV por cambio, no una por corrida.
    🏟️ Y `todas` (21/11/2026): TODAS las que se leen, `{n, sv, g, ver, an, tabla}`, para el «ya la leo» del /setup
    (`cx.ligas()` en bot/setup.js). El vigía lee sólo `lista`, que es de las familias que sabe seguir en vivo."""
    d = leer() if d is None else d
    return {'lista': (d.get('vigia') or []), 'todas': (d.get('todas') or [])}


#: ⚡ lo que `adelantar()` ya bajó: `{(canal, páginas, límite): mensajes}`. Cada uno se usa una vez
_PREVIO = {}


def adelantar(s, pedidos, a_la_vez=6):
    """⚡ Los canales de las ligas, de a varios a la vez, antes de leerlas de a una (31/12/2026): el paso tardaba 69 segundos
    y casi todo era esperar a Discord. `pedidos`: `[(canal, páginas, límite)]`. Lo que falle acá no se guarda: `_mensajes()`
    lo pide como siempre."""
    from concurrent.futures import ThreadPoolExecutor

    def uno(x):
        try:
            return x, _mensajes(s, *x)
        except Exception:                                # noqa: BLE001  (sin red: lo pide el que lo lee, y ahí se ve)
            return x, None
    xs = list(dict.fromkeys(x for x in pedidos if str(x[0] or '').isdigit()))
    if xs:
        with ThreadPoolExecutor(min(a_la_vez, len(xs))) as ex:
            listos = list(ex.map(uno, xs))
        _PREVIO.update({x: ms for x, ms in listos if ms})
    return len(xs)


def _mensajes(s, canal, paginas, limite=100):
    """Los mensajes de un canal, del más viejo al más nuevo: `[{id, t, content, adj}]`. Sólo lo que hace falta: de los
    adjuntos, las imágenes (`adj`: `[{u, w, h, ct}]`, el link de Discord vence y no se guarda)."""
    ya = _PREVIO.pop((canal, paginas, limite), None)
    if ya is not None:
        return ya
    out, antes = [], None
    for _ in range(paginas):
        url = 'https://discord.com/api/v10/channels/%s/messages?limit=%d%s' % (canal, limite, '&before=' + antes if antes else '')
        r = s.get(url, timeout=30)
        if r.status_code == 429:
            time.sleep(float((r.json() or {}).get('retry_after') or 2) + 0.5)
            r = s.get(url, timeout=30)
        if r.status_code != 200:
            break
        ms = r.json()
        if not ms:
            break
        for m in ms:
            adj = [{'u': a.get('url') or '', 'w': a.get('width') or 0, 'h': a.get('height') or 0,
                    'ct': a.get('content_type') or ''}
                   for a in m.get('attachments') or [] if str(a.get('content_type') or '').startswith('image/')]
            au = m.get('author') or {}
            # 🧑‍⚖️ quién lo escribió: para el staff de la liga (`staff_de()`). El mensaje no se guarda
            out.append({'id': str(m['id']), 't': str(m.get('timestamp') or '')[:19] + 'Z', 'content': m.get('content') or '',
                        'adj': adj, 'au': str(au.get('id') or ''), 'aun': au.get('global_name') or au.get('username') or '',
                        'bot': bool(au.get('bot'))})
        antes = str(ms[-1]['id'])
        if len(ms) < limite:
            break
        time.sleep(0.3)
    return sorted(out, key=lambda m: int(m['id']))


# ── 📊 LA TABLA QUE PUBLICA LA LIGA, PARA COMPROBAR (12/12/2026) ────────────────────────────────────────────────────
# Dlx, a «¿por qué la tabla está mal?» de FMS Arena: «hay que mejorar bastante el sistema de reconocimiento de ligas».
# Varias ligas publican su propia tabla en texto («**Mathias** 🇻🇪 | 7 PTS • 155 PTB», UFL): sirve para COMPROBAR lo
# leído, nunca para reemplazarlo —una tabla publicada trae puntos por DF, por falta de jurado o a mano, que no son
# batallas—. `python bot/ligas.py --tablas` las lee y dice dónde no coincide. ⚠️ No corre en el ciclo: son pedidos a
# Discord por liga, y lo que dice es para una persona. Las que publican su tabla como IMAGEN (FMS Arena, FMH, FDS) no
# se pueden leer así
TABLA_PTS = re.compile(r'^\W*(?:\d{1,2}\s*[.)º°-]\s*)?(.*?[A-Za-z].*?)[\s|•:=\-–]*(\d{1,3})\s*(?:PTS?|PTOS?|PUNTOS?)\b', re.I)


def tabla_publicada(msgs):
    """📊 La última tabla en texto de un canal: `{'id', 't', 'filas': [(nombre, puntos)]}` o `None`. Una tabla es un
    mensaje con 3 renglones o más de «nombre … N PTS»."""
    for m in reversed(msgs or []):
        filas = []
        for l in (m.get('content') or '').splitlines():
            t = BANDERA.sub(' ', EMOJI.sub(' ', MENCION.sub(' ', _letras(l)))).replace('*', ' ').replace('_', ' ')
            x = TABLA_PTS.match(t)
            if x and limpio(x.group(1)) and len(limpio(x.group(1))) <= 30:
                filas.append((limpio(x.group(1)), int(x.group(2))))
        if len(filas) >= 3:
            return {'id': str(m.get('id')), 't': m.get('t') or '', 'filas': filas}
    return None


def contrastar(nuestra, publicada):
    """📊 Dónde no coincide la tabla leída con la que publicó la liga: `[(nombre, sus puntos, los nuestros o None)]`.
    El nombre se busca por `clave()` y, si no está, por el principio (4 letras o más) de uno de los dos."""
    nos = {clave(f[0]): f for f in nuestra or []}
    out = []
    for nom, pts in (publicada or {}).get('filas') or []:
        k = clave(nom)
        f = nos.get(k) or next((v for kk, v in nos.items() if len(k) >= 4 and len(kk) >= 4 and
                                (kk.startswith(k) or k.startswith(kk))), None)
        if not f or f[3] != pts:
            out.append((nom, pts, f[3] if f else None))
    return out


def comprobar_tablas():
    """`python bot/ligas.py --tablas`: cada liga con tabla en texto contra lo guardado en `datos/ligas.json`, con las
    batallas hasta el día en que la publicó."""
    import escuchar as E
    s = E.sesion()
    d = leer()
    for lid, L in LIGAS.items():
        if not L.get('tabla'):
            continue
        pub = tabla_publicada(_mensajes(s, L['tabla'], 1, limite=30))
        time.sleep(0.3)
        if not pub:
            print('   · %s: sin tabla en texto (imagen o nada)' % L['n'])
            continue
        # la nuestra HASTA el día de la suya: lo que se compitió después no está en su tabla
        v = (d.get('ligas') or {}).get(lid) or {}
        nuestra = tabla([b for b in v.get('batallas') or [] if str(b[1]) <= pub['t']], None,
                        [e for e in v.get('df') or [] if str(e[1]) <= pub['t']])
        dif = contrastar(nuestra, pub)
        print('   %s %s: su tabla del %s, %d filas, %d distintas' % ('✅' if not dif else '⚠️', L['n'], pub['t'][:10],
                                                                 len(pub['filas']), len(dif)))
        for nom, suyo, nos in dif:
            print('        %-20s suya %3d · la nuestra %s' % (nom, suyo, '—' if nos is None else nos))


def _raw_de_id():
    """Discord ID → su nombre en la Lista, para un anuncio que sólo menciona."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'padron.json'), encoding='utf-8') as f:
            d = {str(p['discord_id']): p['raw'] for p in json.load(f) or [] if p.get('discord_id') and p.get('raw')}
    except (OSError, ValueError):
        d = {}
    return lambda i: d.get(str(i)) or ''


def leer(ruta=None):
    try:
        with io.open(ruta or SALIDA, encoding='utf-8') as f:
            return json.load(f) or {}
    except (OSError, ValueError):
        return {}


def _nombres_de(texto):
    """Los nombres de un «LINE UP COMPLETO»: uno por renglón, sin banderas ni viñetas."""
    out = []
    for l in str(texto or '').splitlines()[1:]:
        n = limpio(BANDERA.sub(' ', EMOJI.sub(' ', MENCION.sub(' ', _letras(l)))).replace('*', ' ').strip(' •·-|'))
        if n and len(n.split()) <= 3 and len(n) <= 24:
            out.append(n)
    return out


def planteles(ligas, ms_tabla, ms_an, r=None):
    """👥 `{lid: [(t, {clave})]}`: quiénes compiten en cada liga de un mismo canal, de lo que publica su servidor. UFL tiene
    Andes, Tricolor, Carimex y Argenspaña con UN canal de veredictos, uno de tablas y uno de anuncios, y ninguna batalla dice de cuál
    es. Lo dicen la tabla de cada una («# UFL ANDES J3») y su «LINE UP COMPLETO DE CARIMEX»; `gente`, en `LIGAS`, la que nunca
    publicó ninguno de los dos."""
    import ligas_oficial as LO
    r = r or (lambda n: n)
    out = {}
    for lid, L in ligas.items():
        fs = [('', {clave(r(n)) for n in L.get('gente') or []})] if L.get('gente') else []
        for m in list(ms_tabla or []) + list(ms_an or []):
            txt = m.get('content') or ''
            prim = _sin_marcas(next((l for l in txt.splitlines() if l.strip()), ''))
            if not re.search(L['vre'], prim, re.I) and not (L.get('corto') and re.search(L['corto'], prim, re.I)):
                continue
            tb = LO.leer_texto(txt)
            ns = [f[0] for f in tb['filas']] if tb else _nombres_de(txt) if re.search(r'LINE\W?UP', prim, re.I) else []
            if len(ns) >= 4:
                fs.append((str(m.get('t') or ''), {clave(r(n)) for n in ns}))
        out[lid] = sorted(fs, key=lambda x: x[0])
    return out


def de_cual(pl, t, quienes_):
    """De qué liga de `planteles()` es una batalla del instante `t` entre `quienes_` (sin los ExtraPlayers), o `None`. Vale el
    plantel vigente ese día —en el ciclo 2 Xervoe pasó de Andes a Carimex—; gana la que tiene a más de los dos, y si
    empatan, la del plantel más nuevo."""
    mejor = None
    for lid, fs in pl.items():
        antes = [f for f in fs if f[0] and f[0] <= t]
        if antes:
            corte = (_instante(antes[-1][0]) - dt.timedelta(days=30)).strftime('%Y-%m-%dT%H:%M:%SZ')
            vig, cuando = [f for f in antes if f[0] >= corte], antes[-1][0]
        else:
            vig, cuando = [f for f in fs if f[0]][:1], ''
        vig = vig + [f for f in fs if not f[0]]
        n = len({clave(q) for q in quienes_} & set().union(*[f[1] for f in vig])) if vig else 0
        if n and (mejor is None or (n, cuando) > mejor[:2]):
            mejor = (n, cuando, lid)
    return mejor[2] if mejor else None


def _flyer_nuevo(lid, fl, viejo_fl, aplicar):
    """El flyer que queda guardado: el de antes si es el mismo afiche (ya está en R2), el nuevo re-alojado (con
    `--aplicar`), o el de antes si el nuevo no se pudo subir. Sin copia en R2 no se guarda: el link de Discord vence."""
    viejo_fl = viejo_fl or {}
    if not fl:
        return viejo_fl or None
    if fl['id'] == viejo_fl.get('id') and viejo_fl.get('url'):
        return viejo_fl
    if not aplicar:
        print('      🖼️ flyer nuevo de %s (%s): se sube con --aplicar' % (lid, fl.get('tit') or fl['id']))
        return viejo_fl or None
    r = subir_flyer(lid, fl)
    if not r:
        return viejo_fl or None
    print('      🖼️ flyer nuevo de %s, en R2: %s' % (lid, r[0]))
    return {'id': fl['id'], 't': fl['t'], 'tit': fl.get('tit') or '', 'url': r[0], 'w': r[1], 'h': r[2]}


#: la versión del lector general (`bot/ligas_lector.py`). Al subirla, la corrida siguiente vuelve a leer cada temporada entera
LECTOR_V = 1


def _temporada_nueva(guardadas, nuevas):
    """🔱 `(lo que se queda de lo guardado, el corte o None)` en la liga que se lee temporada por temporada (`reemplaza`).
    La FZ League arrancó la 17 el 22/11/2026: borrar lo guardado se llevaba las 43 batallas de la 16, con su tabla. Lo de
    más de `CIERRA_DIAS` antes de la primera nueva es la temporada pasada; lo otro es esta misma, releída."""
    t0 = min(b[1] for b in nuevas)
    ini = _instante(t0)
    previas = [t for t in (_instante(b[1]) for b in guardadas.values()) if t and ini and t < ini]
    if not previas or (ini - max(previas)).days <= CIERRA_DIAS:
        # ⚠️ lo que ya está del otro lado de un corte de antes no se toca
        corte = max((t for t, u in zip(sorted(previas), sorted(previas)[1:] + [ini]) if (u - t).days > CIERRA_DIAS), default=None)
        return {k: b for k, b in guardadas.items() if corte and _instante(b[1]) and _instante(b[1]) <= corte}, None
    primera = min(nuevas, key=lambda b: b[1])
    return ({k: b for k, b in guardadas.items() if _instante(b[1]) and _instante(b[1]) < ini},
            {'t': (ini - dt.timedelta(minutes=1)).strftime('%Y-%m-%dT%H:%M:%SZ'), 'que': 'temporada', 'msg': str(primera[0]).split('-')[0]})


def _unir_cortes(a, b):
    """Los cortes guardados y los de ahora, uno por fecha (con dos días de margen: el mismo separador va a cada canal)."""
    out = []
    for c in sorted(list(a or []) + list(b or []), key=lambda c: c['t']):
        x, y = _instante(c['t']), _instante(out[-1]['t']) if out else None
        if y and x and (x - y).days < 2 and (c['que'] == 'cancelada') == (out[-1]['que'] == 'cancelada'):
            continue
        out.append(c)
    return out


def _leer_tabla(m, i):
    """El texto de la imagen `i` de un mensaje, con la IA del bot (`anuncios.texto_de_imagen()`): `''` si no tiene texto,
    `None` si no contestó (se vuelve a pedir en la próxima corrida)."""
    import anuncios as _AN
    a = (m.get('adj') or [])[i]
    mem = {'msgs': {}}
    k = '%s_%d' % (m['id'], i)
    _AN.texto_de_imagen({'id': m['id'], 'attachments': [{'url': a['u'], 'width': a['w'], 'height': a['h'],
                                                         'content_type': a['ct']}]}, mem, [0], clave=k,
                        ancho=max(640, min(1600, int(a['w'] or 1280))))
    return mem['msgs'][k]['texto'] if k in mem['msgs'] else None


def correr(aplicar=False):
    import escuchar as E
    s = E.sesion()
    viejo0 = leer()
    viejo = viejo0.get('ligas') or {}
    por_canal, por_an, por_tabla = {}, {}, {}
    # 🏟️ lo que cambió el staff de cada servidor en su liga (16/11/2026): `None` si el Worker no contestó (vale lo guardado)
    staff = cambios_staff()
    ahora = dt.datetime.now(dt.timezone.utc)
    ahora_s = ahora.strftime('%Y-%m-%dT%H:%M:%SZ')
    # 🎛️ las de un servidor con el beneficio `ligas` apagado en el Dashboard no se leen ni se muestran (`bot/tiers.py`)
    # 🚪 las de uno en Tier 4 se leen y se guardan igual; lo que no se hace es mostrarlas (`hacia_afuera()`)
    try:
        import tiers as _TI
        sin_ligas, rec4 = _TI.sin_leer('ligas'), _TI.reconocidos()
    except Exception:                                    # noqa: BLE001
        sin_ligas, rec4 = set(), set()
    # 🔴 dónde está cada canal hoy (`ubicar()`). Sin la lista, como están escritos, y sin avisar de nada
    mapa = mapa_canales(s, sin=sin_ligas)
    # 🆕 las ligas nuevas: las categorías con forma de liga (`descubrir()`), y la que ya tiene lector entra a `LIGAS` y se
    # lee abajo como las demás. Sin la lista de canales, las de antes
    primeras = {lid: str(min(bs, key=lambda b: str(b[1]))[0]).split('-')[0] for lid, x in viejo.items() for bs in
               [[b for b in x.get('batallas') or [] if not str(b[0]).startswith(STAFF)]] if bs}
    ligas_nuevas = descubrir(s, mapa, viejo0.get('nuevas'), ahora, primeras=primeras) if mapa else \
        {k: dict(v) for k, v in (viejo0.get('nuevas') or {}).items()}
    _sumar_nuevas(LIGAS, {'nuevas': ligas_nuevas})
    for lid in [k for k, y in LIGAS.items() if y.get('auto') and k not in ligas_nuevas]:
        del LIGAS[lid]
    decis = _decis()
    ubicados, vigia, anuncios_campeon = {}, [], []
    # 🏟️ todas las ligas que se leen, con sus canales: para el «ya la leo» del /setup (el vigía sigue sólo `FAM_VIGIA`)
    todas = []
    out = {}
    # 📋 las tablas que publican (`bot/ligas_oficial.py`): las guardadas, y cuántas imágenes se le pidieron a la IA hoy
    import ligas_oficial as LO
    of_mem, of_n = LO.leer(), [0]
    r_of, ps_of = _resolvedor_de(), por_servidor()
    # 🔕 de qué canal se leyeron los veredictos de cada liga: con esos mensajes se prueban los otros lectores
    # (`linea_alarma()`)
    ver_de = {}
    # ♻️ los canales que hoy usa una liga viva: los que fueron de otra, que ya no está, no se le leen a la vieja
    hoy = {}
    for lid, L in LIGAS.items():
        lst = (mapa.get(L['sv']) or {}).get('lst') or []
        if not L.get('reciclada') and str(L.get('ver')) in {str(c.get('id')) for c in lst}:
            for q in ('ver', 'an', 'tabla'):
                if L.get(q):
                    hoy.setdefault(str(L[q]), set()).add(lid)
    reparto = {}
    por_mas = {}
    quien_id = _raw_de_id()
    antes_de = []
    for L in LIGAS.values():
        if L['sv'] in sin_ligas:
            continue
        x = ubicar(L, mapa[L['sv']]['lst']) if mapa.get(L['sv']) else dict(L, faltan=[])
        antes_de += [(x.get(q), n, lim) for q, n, lim in (('ver', PAGINAS, 100), ('tabla', 1, 30), ('an', 1, ANUNCIOS_LEER))
                     if x.get(q) and q not in x['faltan']]
    adelantar(s, antes_de)
    for lid, L in LIGAS.items():
        if L['sv'] in sin_ligas:
            continue
        m_sv = mapa.get(L['sv'])
        muerto = set()
        v = viejo.get(lid) or {}
        u = None
        if m_sv:
            u = ubicados[lid] = ubicar(L, m_sv['lst'])
            if L.get('reciclada'):
                u['faltan'] = ['ver', 'an', 'tabla']
            if 'ver' in u['faltan']:
                u['mas'] = []
                # su canal hoy es de otra liga (LKR: «FMS España» y «FMS Kronos»): lo que se publica ahí no es de ésta
                u.update({q: '' for q in ('an', 'tabla') if L.get('reciclada') or hoy.get(str(u[q]), set()) - {lid}})
                u['ver'] = '~' + lid
            L = dict(L, ver=u['ver'], an=u['an'], tabla=u['tabla'], mas=u.get('mas') or [])
            muerto = {L.get(q) for q in u['faltan'] if L.get(q)}
            if L['fam'] in FAM_VIGIA and 'ver' not in u['faltan'] and L['sv'] not in rec4:
                vigia.append({'id': lid, 'n': L['n'], 'sv': L['sv'], 'g': m_sv['g'], 'fam': L['fam'], 'ver': u['ver'], 'vis': u['vis'],
                              'beat': u['beat'], 'voz': u['voz']})
            if 'ver' not in u['faltan']:
                todas.append({'n': L['n'], 'sv': L['sv'], 'g': m_sv['g'], 'ver': u['ver'], 'an': u['an'] or '', 'tabla': u['tabla'] or ''})
        ver_de[lid] = L['ver']
        # 🔚 SUS CANALES YA NO ESTÁN: la temporada terminó (`cierres_de()`). Se anota la primera vez que se ve y se va si
        # vuelven. Sin la lista de canales, lo de antes
        if u is None:
            cer = v.get('cerrada')
        elif 'ver' in u['faltan']:
            cer = v.get('cerrada') or {'t': ahora_s, 'fuente': 'canales'}
        else:
            cer = None
        # 🏟️ lo LEÍDO (`leidas`, si el staff cambió algo) y no lo corregido: las correcciones se aplican de nuevo en cada
        # corrida (`aplicar_cambios()`), así deshacer una devuelve lo que decía el canal
        guardadas = {b[0]: b for b in v.get('leidas') or v.get('batallas') or [] if not str(b[0]).startswith(STAFF)}
        if L.get('dia'):
            guardadas = {k: b for k, b in guardadas.items() if not b[5] or b[6] in PUNTOS or L['dia'] in muerto}
        if L.get('desde_nueva'):
            guardadas = {k: b for k, b in guardadas.items() if str(b[1]) < L['desde_nueva']}
        if L['ver'] in muerto:
            por_canal.setdefault(L['ver'], [])
        if L['ver'] not in por_canal:
            # la primera vez con el PTB (17/10/2026) se lee la temporada entera, como la primera vez de todas: sin eso
            # las jornadas viejas no tendrían MVP
            # las jornadas viejas no tendrían MVP. Lo mismo la primera vez que una liga suma los DF: los de antes
            # Y la primera vez con el lector general (25/12/2026): lo que el viejo dejó pendiente está más atrás
            primera = not guardadas or 'ptb' not in v or (L.get('df_cuenta') and 'df' not in v) or v.get('lv') != LECTOR_V
            por_canal[L['ver']] = _mensajes(s, L['ver'], PAGINAS_PRIMERA if primera else PAGINAS)
            time.sleep(0.3)
        antes = dict(guardadas) if lid in viejo else None
        ptb = dict(v.get('ptb') or {})
        dfn = []
        nulas = set()
        nuevas = leer_liga(lid, por_canal[L['ver']], ptb, dfn, nulas)
        if L.get('inicio'):
            nuevas = [b for b in nuevas if str(b[1]) >= L['inicio']]
            dfn = [e for e in dfn if str(e[1]) >= L['inicio']]
        # 👥 varias ligas en los mismos canales: cada batalla, a la de su gente (`planteles()`)
        if L.get('gente') is not None:
            for q, donde, lim in (('tabla', por_tabla, 30), ('an', por_an, ANUNCIOS_LEER)):
                if L.get(q) and L[q] not in donde and L[q] not in muerto:
                    donde[L[q]] = _mensajes(s, L[q], 1, limite=lim)
                    time.sleep(0.3)
            r_g = _de_servidor(L['sv'], r_of, ps_of)
            if L['ver'] not in reparto:
                reparto[L['ver']] = planteles({k: y for k, y in LIGAS.items() if y.get('gente') is not None and y['ver'] == L['ver']},
                                              por_tabla.get(L.get('tabla')), por_an.get(L.get('an')), r_g)
            pl = reparto[L['ver']]
            suya = lambda b: de_cual(pl, str(b[1]), [r_g(b[i]) for i, l in ((3, 'a'), (4, 'b')) if l not in (b[7] or '')]  # noqa: E731
                                     or [r_g(b[3]), r_g(b[4])]) == lid
            nuevas = [b for b in nuevas if suya(b)]
            por_df = {}
            for e in dfn:
                por_df.setdefault(str(e[0]), []).append(r_g(e[3]))
            dfn = [e for e in dfn if de_cual(pl, str(e[1]), por_df[str(e[0])]) == lid]
        # 🏳️ los puntos por DF (`df_cuenta`): lo releído reemplaza a lo guardado de esos mensajes, como las batallas
        leidos = {str(m.get('id')) for m in por_canal[L['ver']]}
        dfs = sorted([e for e in v.get('df_leidos') or v.get('df') or [] if str(e[0]) not in leidos
                      and not str(e[0]).startswith(STAFF)] + dfn,
                     key=lambda e: (e[1], str(e[0])))
        # 📖 los puntos que la liga dio conversando (`DICHAS`): Kochi le cedió su batalla a Maxirap en FMH Andes
        dfs = [e for e in dfs if not str(e[0]).startswith('dicho')] + \
            [['dicho%s' % c['msg'], c['t'], c.get('j'), c['c'], c['pts']] for c in dichas('puntos') if c.get('liga') == lid]
        dfs.sort(key=lambda e: (e[1], str(e[0])))
        # 🆕 el canal de resultados que no nombra al rival, con la cartelera (`resultados_sueltos()`)
        if L.get('res'):
            for ch in (L['res'], L.get('enf')):
                if ch and ch not in por_canal and ch not in muerto:
                    por_canal[ch] = _mensajes(s, ch, PAGINAS)
                    time.sleep(0.3)
            nuevas = nuevas + resultados_sueltos(lid, por_canal.get(L['res']), por_canal.get(L.get('enf')),
                                                 nuevas + list(guardadas.values()))
        # y la que se guardó PENDIENTE y ahora se lee como DF («3 pt ANDY» sin puntajes) deja de ser una batalla
        # 🚫 y la que el canal dice que no se jugó («No se disputo, perdieron los dos»; `nulo`, 12/12/2026), o que era la
        # réplica de la de arriba con el título repetido (`absorbe`)
        for k in {str(e[0]) for e in dfn} | set(L.get('anular') or {}) | nulas:
            guardadas.pop(k, None)
        # 🆕 la primera lectura de una liga que se encontró sola: sólo la temporada que se juega (`_desde_el_hueco()`)
        if L.get('auto') and not guardadas:
            nuevas = _desde_el_hueco(nuevas)
        if L.get('reemplaza') and nuevas:
            # 🔱 la temporada más nueva se lee entera (ver `_f()`); la anterior se queda, del otro lado de un corte
            guardadas, c_n = _temporada_nueva(guardadas, nuevas)
            if c_n:
                v = dict(v, cortes=_unir_cortes(v.get('cortes'), [c_n]))
        for b in nuevas:
            # la que se vuelve a leer reemplaza a la guardada: pudo cerrarse después
            guardadas[b[0]] = b
        # 📅 las que ya dijo su canal de cada día y el resumen de la jornada todavía no (`resultados_del_dia()`). Se leen de
        # nuevo en cada corrida: la que ya entró al resumen se va sola
        if L.get('dia') and L['dia'] not in muerto:
            if L['dia'] not in por_canal:
                por_canal[L['dia']] = _mensajes(s, L['dia'], PAGINAS)
                time.sleep(0.3)
            for b in resultados_del_dia(L, por_canal[L['dia']], list(guardadas.values())):
                guardadas[b[0]] = b
        # 🏟️ lo que cambió el staff (más abajo, `aplicar_cambios()`): `repasar()` no saca una batalla que el staff nombró
        cs = (staff.get(lid) or []) if staff is not None else list(v.get('cambios') or [])
        # 🧹 y lo guardado con las reglas de hoy: lo que no es una batalla, la jornada pegada al nombre y la pendiente cuyo
        # par cerró después (`repasar()`, punto 42 de la auditoría del 19/11/2026). Lo nuevo ya viene así
        bats = repasar([guardadas[k] for k in sorted(guardadas, key=_orden)], cs, conocidos(L.get('sv')))
        # 📋 el canal de la tabla: el RESUMEN que publican algunas cierra lo que quedó pendiente (`u_resumen()`), y su tabla es
        # la que se muestra (más abajo, `ligas_oficial.buscar()`)
        if L.get('tabla') and L['tabla'] not in muerto:
            if L['tabla'] not in por_tabla:
                por_tabla[L['tabla']] = por_canal.get(L['tabla']) or _mensajes(s, L['tabla'], 1, limite=30)
                time.sleep(0.3)
            u_resumen(por_tabla[L['tabla']], bats)
        # 🏟️ LO QUE CAMBIÓ EL STAFF DE SU SERVIDOR (Dlx, 16/11/2026: «todo»; `aplicar_cambios()`): sobre lo leído, que queda
        # aparte en `leidas` (y `df_leidos`), así deshacer un cambio devuelve lo que dice el canal (`cs`, de más arriba)
        leidas, df_leidos = bats, dfs
        if cs:
            bats, dfs = aplicar_cambios(lid, leidas, dfs, cs)
        js = [b[2] for b in bats if b[2]]
        # 📢 el canal de anuncios: el flyer y la próxima fecha (un pedido por canal; Snake Rap comparte el suyo)
        an = L.get('an')
        if an and an not in por_an and an not in muerto:
            por_an[an] = _mensajes(s, an, 1, limite=ANUNCIOS_LEER)
            time.sleep(0.3)
        ms_an = por_an.get(an) or []
        if L.get('gente') is not None:
            ms_an = [m for m in ms_an if any(re.search(rx, _sin_marcas(m.get('content')), re.I) for rx in (L['vre'], L.get('corto')) if rx)]
        # 🟩 los de un solo color, fuera: los anotados y los que ya estaban guardados de antes de la regla
        lisos = set(v.get('lisos') or []) | LISOS_CONOCIDOS.get(lid, set())
        if (v.get('flyer') or {}).get('id') in lisos:
            v = dict(v, flyer=None)
        if any(f.get('id') in lisos for f in v.get('flyers') or []):
            v = dict(v, flyers=[f for f in v.get('flyers') or [] if f.get('id') not in lisos])
        flyer = _flyer_nuevo(lid, flyer_de(L, ms_an, lisos), v.get('flyer'), aplicar)
        # sin el canal (Discord no contestó) queda la de antes; `para_web()` no muestra una que ya pasó
        prox = proxima_de(L, ms_an) if ms_an else v.get('prox')
        out[lid] = {'n': L['n'], 'sv': L['sv'], 'jornada': max(js) if js else None,
                    'batallas': bats, 'tabla': tabla(bats, None, dfs)}
        # 🧮 y los puntos sueltos que puso el staff (`puntos`, 18/11/2026) en una liga que no suma DF: van al mismo lugar,
        # o la tabla de la temporada y la página no los verían (`temporadas()` y `para_web()` leen `df`)
        out[lid]['lv'] = LECTOR_V
        # 🔎 por qué quedó pendiente cada una que el lector no pudo cerrar (`ligas_lector`), para saber qué formato falta
        abiertas = {str(b[0]) for b in bats if not b[5]}
        dud = {str(b['id']): b.get('motivo') for b in LEIDAS.get(lid) or [] if b.get('motivo') and str(b['id']) in abiertas}
        dud = dict({k: m for k, m in (v.get('dudas') or {}).items() if k in abiertas}, **dud)
        if dud:
            out[lid]['dudas'] = dud
        if L.get('df_cuenta') or dfs:
            out[lid]['df'] = dfs                    # vacía también: sin la clave se vuelve a leer la temporada entera
        if cs:
            out[lid]['cambios'] = cs
            out[lid]['leidas'] = leidas
            if L.get('df_cuenta') or df_leidos:
                out[lid]['df_leidos'] = df_leidos
        if flyer:
            out[lid]['flyer'] = flyer
        if prox:
            out[lid]['prox'] = prox
        # 📣 su último anuncio: la que sigue publicando no paró, aunque tarde en competir (FMH Tricolor, 25/12/2026: siete
        # semanas sin batallas y la jornada 6 anunciada esa semana). Lo mira `terminadas()`
        anu = max([str(m.get('t') or '') for m in ms_an if _de_la_liga(L, m.get('content') or '')] + [str(v.get('anu') or '')])
        if anu:
            out[lid]['anu'] = anu
        # 📊 el PTB de las batallas que lo dijeron, sólo de las que siguen guardadas
        ids = {b[0] for b in bats}
        out[lid]['ptb'] = {k: x for k, x in ptb.items() if k in ids}
        # 🖼️ la galería: los afiches de la temporada (desde 30 días antes de su primera batalla), el último incluido
        desde = ''
        if bats:
            t0 = _instante(bats[0][1])
            desde = (t0 - dt.timedelta(days=30)).strftime('%Y-%m-%dT%H:%M:%SZ') if t0 else ''
        viejos = list(v.get('flyers') or []) + ([flyer] if flyer and flyer.get('url') else [])
        fls = _flyers_nuevos(lid, flyers_de(L, ms_an, desde, saltar=lisos) if ms_an else [], viejos, aplicar)
        if fls:
            out[lid]['flyers'] = fls
        lisos |= LISOS.get(lid, set())
        if lisos:
            out[lid]['lisos'] = sorted(lisos)[-30:]
        # 🧑‍⚖️ quién la lleva: lo que se leyó ahora, y si Discord no contestó, lo de antes
        stf = staff_de(L, por_canal.get(L['ver']) or [], ms_an, v.get('staff')) \
            if (por_canal.get(L['ver']) or ms_an) else (v.get('staff') or [])
        if stf:
            out[lid]['staff'] = stf
        # 🔔 lo nuevo, para quien la sigue (`novedades()`)
        nov = novedades(lid, antes, bats, v.get('prox'), prox, v.get('nov'))
        if nov:
            out[lid]['nov'] = nov
        # 🏆 LAS TEMPORADAS (`temporadas()`): la abierta se cierra sola cuando su servidor anuncia el campeón
        # (`campeon_en()`), en los veredictos o en los anuncios. Lo anunciado se guarda: el mensaje sale de la ventana
        # que se lee, y la temporada tiene que seguir cerrada
        temps = [dict(c) for c in v.get('temps') or []]
        # 🏆 EL CAMPEÓN QUE PUSO EL STAFF (`campeon`, 16/11/2026): como si lo anunciara su servidor —cierra la temporada que se
        # juega, sale en el Salón y en Logs—, con `msg` «staff:<id>»; si lo deshacen, se va
        vivos = {'staff:%d' % c['id'] for c in cs if c.get('tipo') == 'campeon'}
        temps = [c for c in temps if not str(c.get('msg') or '').startswith('staff:') or c['msg'] in vivos]
        for c in sorted((c for c in cs if c.get('tipo') == 'campeon'), key=lambda c: c['id']):
            if 'staff:%d' % c['id'] in {str(x.get('msg') or '') for x in temps}:
                continue
            ts0 = temporadas(bats, cierres_de(lid, {'temps': temps, 'cerrada': cer, 'cortes': v.get('cortes')}, decis), dfs)
            ab = ts0[-1] if ts0 and not ts0[-1]['hasta'] else None
            if not ab or not any(b[5] for b in ab['bats']):
                continue
            tb0 = de_temporada(lid, {'of': [t for t in of_mem['tablas'] if t['liga'] == lid]}, ts0, ab)
            cc = {'t': dt.datetime.fromtimestamp(int(c.get('t') or 0) / 1000, dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
                  'c': c['dato'].get('c'), 'n': None, 'msg': 'staff:%d' % c['id'], 'fuente': 'anuncio',
                  'p': podio([f[0] for f in tb0], c['dato'].get('c')), 'ult': ultima(ab['bats']), 'desde': ab['desde']}
            temps.append(cc)
            anuncios_campeon.append((lid, L, cc))
            print('   🏆 %s: %s campeón, lo puso el staff de su servidor' % (L['n'], cc['c']))
        msgs = [dict(m, canal=L['ver']) for m in por_canal.get(L['ver']) or []] + [dict(m, canal=an) for m in ms_an]
        # 📢 y los otros canales de su categoría donde anuncia (`ubicar()`, `mas`)
        for ch in L.get('mas') or []:
            if ch not in por_mas:
                por_mas[ch] = _mensajes(s, ch, 1, limite=30)
                time.sleep(0.3)
            msgs += [dict(m, canal=ch) for m in por_mas[ch] or []]
        # ✂️ dónde cambió la temporada sin campeón, y los mensajes de un reemplazo o una baja: de sus tres canales, y lo guardado
        ms_tb = [dict(m, canal=L.get('tabla')) for m in por_tabla.get(L.get('tabla')) or []]
        todos_ms = sorted({m['id']: m for m in msgs + ms_tb}.values(), key=lambda m: int(m['id']))
        # la tabla nueva se busca con los nombres de la temporada que se juega, y la que está en cero corta la anterior
        de_x = lambda: {'temps': temps, 'cerrada': cer, 'cortes': cortes}  # noqa: E731
        cortes = _unir_cortes(v.get('cortes'), LO.cortes_de(todos_ms, [t for t in of_mem['tablas'] if t['liga'] == lid], bats))
        ts = temporadas(bats, cierres_de(lid, de_x(), decis), dfs)
        if L.get('gente') is not None:
            ms_tb = [m for m in ms_tb if re.search(L['vre'], _sin_marcas((m.get('content') or '').strip().split('\n')[0]), re.I)]
        if ms_tb and ts:
            r_l = _de_servidor(L['sv'], r_of, ps_of)
            halladas = LO.buscar(lid, ms_tb, ts[-1]['bats'], of_mem, of_n, ahora, _leer_tabla if aplicar else None, LO.r_conocido(r_l),
                                 puntos={clave(f[0]): f[3] for f in tabla(ts[-1]['bats'], None, ts[-1]['df'])})
            for t in halladas:
                t['canal'] = L['tabla']
                print('      📋 %s: tabla del %s%s, %d filas%s' % (
                    L['n'], t['t'][:10], ' (jornada %s)' % t['j'] if t.get('j') else '', len(t['filas']),
                    ' · es de otra liga' if t.get('otra') else ' · en cero' if t.get('cero') else
                    ' · sin publicar: ' + '; '.join(t['dudosa']) if t.get('dudosa') else ''))
            if halladas:
                cortes = _unir_cortes(cortes, LO.cortes_de([], [t for t in halladas if not t.get('dudosa')], bats))
                ts = temporadas(bats, cierres_de(lid, de_x(), decis), dfs)
        of_l = [{k: q for k, q in t.items() if k != 'quien'} for t in of_mem['tablas'] if t['liga'] == lid and not t.get('dudosa')
                and not (L.get('desde_nueva') and str(t['t']) >= L['desde_nueva'])]
        if of_l:
            out[lid]['of'] = of_l
        if cortes:
            out[lid]['cortes'] = cortes
        av = {a['msg']: a for a in list(v.get('avisos') or []) + LO.avisos_de(todos_ms, bats[0][1] if bats else '')}
        if av:
            out[lid]['avisos'] = sorted(av.values(), key=lambda a: a['t'])[-12:]
        abierta = ts[-1] if ts and not ts[-1]['hasta'] else None
        tn = v.get('tn')
        if abierta:
            tn = num_actual(L, msgs, abierta['desde']) or (tn if str(v.get('tn_desde') or '') == abierta['desde'] else None)
        # 🏆 la abierta, y también la que se cortó sin que se le conociera campeón: UFL Carimex anunció al suyo el 28/10 y se
        # empezó a leer cuando ya iba por el ciclo 2
        no = {str(i) for i in decis.get(NO_ANUNCIO) or []}
        for t_c in ts:
            if cer or t_c['c'] or t_c['fuente'] not in ('', 'corte') or sum(1 for b in t_c['bats'] if b[5]) < CAMPEON_MIN:
                continue
            tb_a = de_temporada(lid, out[lid], ts, t_c)
            n_t = tn if t_c is abierta else None
            ms_c = [m for m in msgs if str(m.get('id')) not in no and (not t_c['hasta'] or str(m.get('t') or '') <= t_c['hasta'])]
            camp = campeon_en(L, ms_c, [f[0] for f in tb_a[:3]], t_c['desde'], n_t, quien_id, _de_servidor(L['sv'], r_of, ps_of))
            if not camp and t_c is abierta:
                camp = campeon_de_tabla(of_l, lid, abierta['desde'], ahora)
                camp = None if camp and camp['msg'] in no else camp
            if camp:
                c = dict(camp, n=camp.get('n') or n_t, p=podio([f[0] for f in tb_a], camp['c']),
                         ult=ultima(t_c['bats']), desde=t_c['desde'])
                temps.append(c)
                anuncios_campeon.append((lid, L, c))
                print('   🏆 %s: %s campeón%s, lo anunció su servidor (%s)' % (
                    L['n'], c['c'], (' de la T%s' % c['n']) if c.get('n') else '', c['t'][:16]))
        if temps:
            out[lid]['temps'] = temps
        if tn:
            out[lid]['tn'], out[lid]['tn_desde'] = tn, abierta['desde'] if abierta else v.get('tn_desde') or ''
        if cer:
            out[lid]['cerrada'] = cer
        con = sum(1 for b in bats if b[5])
        print('   %-26s %3d batalla(s), %3d con resultado%s%s%s' % (
            L['n'], len(bats), con, (' · jornada %d' % max(js)) if js else '',
            (' · próxima: %s%s' % (prox['d'], ' ' + prox['t'][11:16] + ' UTC' if prox.get('t') else '')) if prox else '',
            ' · 🔚 sin canales' if cer else ''))
    d = {'_leeme': 'Las ligas de los servidores: cada batalla y su resultado, y la tabla que sale de eso. Lo arma '
                   'bot/ligas.py en cada corrida; las reglas viven ahí. Sin los mensajes: el repo es público. '
                   '`batallas`: [id del mensaje, instante, jornada, a, b, ganador (vacío: pendiente), directa|replica, '
                   'extras]. Las batallas con resultado cuentan como duelos (Ranking Duelos y Win%; el Score no). '
                   '`flyer`: el último afiche de su canal de anuncios, re-alojado en R2 (`url`); `prox`: la próxima '
                   'fecha que anunció (`d` el día, `t` el instante si lo dijo). Desde el 17/10/2026: `ptb` {id de la '
                   'batalla: [PTB de a, de b]}, `flyers` (la galería, en R2), `staff` [[discord_id, nombre, mensajes en '
                   'anuncios, en veredictos, último]] y `nov` (lo nuevo de las últimas horas, para «Seguir la liga»). '
                   'Desde el 11/11/2026: `temps` [{t, c, n, msg, p, ult, desde}] (cada campeón que anunció su servidor: '
                   'cierra esa temporada), `tn` (el número de la temporada que juega, si lo dice), `cerrada` {t} (sus '
                   'canales ya no están) y, arriba, `nuevas` (las ligas que el bot encontró solo: `fam` vacío hasta que '
                   'un lector entienda sus veredictos). Desde el 20/11/2026, `alarmas` {liga: {que, desde, n, c}}: la '
                   'liga que no cierra sus batallas (`cero`) o cierra mucho menos que las de su lector (`bajo`), ya '
                   'avisada a Logs.',
         't': ahora_s, 'ligas': out}
    # 🔕 LA LIGA QUE NO CIERRA (punto 43 de la auditoría del 19/11/2026): a Logs una vez, con lo que cerraría otro lector
    # sobre lo que se leyó hoy de sus veredictos (`avisar_alarmas()`)
    d['alarmas'] = avisar_alarmas(d, viejo0.get('alarmas'), ahora, decis,
                                  {lid: por_canal.get(c) or [] for lid, c in ver_de.items()}, aplicar)
    # 🆕 las ligas que se encontraron solas: las que todavía no se leen también, así no se vuelven a anunciar
    if ligas_nuevas:
        d['nuevas'] = ligas_nuevas
    # 🏟️ y lo del vigía de las batallas. Sin la lista de canales queda lo de antes: una lectura que falló no lo apaga
    d['vigia'] = vigia if mapa else (viejo0.get('vigia') or [])
    d['todas'] = todas if mapa else (viejo0.get('todas') or [])
    # 🔴 los canales que ya no están: en el archivo —es la memoria de lo avisado, sobrevive al runner—, y a Logs una vez
    viejos_f = viejo0.get('faltan') or {}
    d['faltan'] = {lid: u['faltan'] for lid, u in ubicados.items() if u['faltan']} if mapa else viejos_f
    for lid, u in ubicados.items():
        if u['faltan'] or u['movidos']:
            # 🔴 sólo la primera vez; después, gris: FMS Titans, Perú y Tricolor perdieron sus canales el 12/11 y el 🔴 se
            # repetía en cada corrida, tapando a los rojos nuevos (revisión del 17/11/2026). Logs ya se avisa una vez
            ya = sorted(viejos_f.get(lid) or []) == sorted(u['faltan']) and not u['movidos']
            print('   %s %-24s sin %s%s%s' % ('·' if ya else '🔴', LIGAS[lid]['n'], ', '.join(u['faltan']) or '—',
                                            ' · movidos: %s' % u['movidos'] if u['movidos'] else '', ' (ya avisado)' if ya else ''))
    if aplicar and ubicados:
        _avisar_canales(viejos_f, ubicados)
    # 🔔 cada liga contra su tabla, en cada corrida: lo que no cuadra, las que no se pueden comprobar y los reclamos viejos
    try:
        import reportes as _RP
        abiertos = _RP.abiertos_liga() if aplicar else None
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ los reportes no se leyeron (%s)' % str(e)[:60])
        abiertos = None
    ctl = LO.control(d, of_mem, decis, abiertos, ahora)
    LO._imprime(ctl)
    if aplicar:
        if abiertos is None:
            ctl['reclamos'] = LO.leer_control().get('reclamos') or []
        LO.guardar(of_mem)
        LO.guardar_control(ctl)
    if aplicar:
        # 🔴 la categoría de cada liga nueva, afuera de los eventos (`marcar_fuera()`), y lo nuevo a Logs, una vez
        puestas = marcar_fuera(ligas_nuevas)
        if puestas:
            print('   🆕 afuera de los eventos: %s' % ', '.join(puestas))
        _avisar_novedades(ligas_nuevas, viejo0.get('nuevas') or {}, anuncios_campeon, mapa)
        with io.open(SALIDA, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(d, f, ensure_ascii=False, indent=1)
            f.write('\n')
    return d


def _avisar_novedades(nuevas, viejas, campeones_, mapa=None):
    """🔔 Al canal de Logs, una vez: las ligas que se encontraron solas (al verlas y cuando empiezan a leerse) y los
    campeones que anunció cada servidor, con el link al mensaje. Lo de antes está en `datos/ligas.json`, así que una
    corrida nueva no lo repite: una liga se avisa cuando cambia su `fam`, y un campeón, la corrida en que se lee."""
    lineas, no_entran = [], []
    for lid, L in sorted((nuevas or {}).items()):
        antes = viejas.get(lid)
        if L.get('fam') and not (antes or {}).get('fam'):
            lineas.append('🆕 **%s** (%s) · %sya se lee: sale en Ligas, con su tabla y sus cartas' % (
                L['n'], L['sv'], 'la encontré sola y ' if antes is None else ''))
        elif antes is None:
            no_entran.append('%s (%s%s)' % (L['n'], L['sv'], ', parada' if L.get('quieta') else ''))
    if no_entran:
        lineas.append('🔎 Vi %d más con forma de liga que todavía no entran: %s. Las paradas entran solas cuando vuelvan a '
                      'jugar; las otras, cuando sepa leer sus veredictos' % (len(no_entran), ', '.join(no_entran)))
    for lid, L, c in campeones_ or []:
        g = ((mapa or {}).get(L['sv']) or {}).get('g') or ''
        staff_ = str(c.get('msg') or '').startswith('staff:')
        link = (' · https://discord.com/channels/%s/%s/%s' % (g, c.get('canal') or L.get('ver'), c['msg'])
                if g and c.get('msg') and not staff_ else '')
        lineas.append('🏆 **%s** · %s campeón%s, %s: cierra la temporada%s' % (
            L['n'], c['c'], (' de la T%s' % c['n']) if c.get('n') else '',
            'lo puso el staff de su servidor en su panel' if staff_ else 'lo anunció su servidor', link))
    if not lineas:
        return False
    try:
        import avisar
        return avisar.mandar('🏟️ Las ligas: lo nuevo', lineas[:12])
    except Exception:                                    # noqa: BLE001
        return False


# ── 🔕 LA LIGA QUE NO CIERRA NADA ───────────────────────────────────────────────────────────────────────────────────
# Auditoría de los lectores del 19/11/2026, punto 43. FMS World Series (DDF) leyó 26 batallas del 13/10 al 26/10 y no
# cerró NINGUNA —con el mismo lector y el mismo host que FMS Perú, que cerró 35 de 40—, y nada avisó: una liga sin
# resultados no sale en la página (`para_web()` la salta) ni llega a ✅ Decidir (`terminadas()` pide su última batalla
# con resultado). Cuando se vio, DDF ya había borrado el canal (01/11): esas 26 batallas, los duelos de unas 17
# personas, no se recuperan. El aviso sirve para lo que venga, y por eso tiene que llegar a los días, no al mes.

#: cuánto se le da a una batalla para cerrar antes de contarla: el veredicto llega a las horas, y lo que se cierra tarde
#: no se cerró solo (medido en la auditoría: de 35 cierres de más de 3 días, ninguno sin un cambio de código)
ALARMA_DIAS = 3
#: 🔕 cuántas batallas de más de `ALARMA_DIAS` sin NINGÚN cierre en la temporada que se juega hacen sonar el aviso. Con
#: 1 o 2 puede ser la primera fecha que todavía no se votó
ALARMA_MIN = 3
#: 📉 y la que cierra poco: con al menos tantas batallas de un lado y del otro, cerrar menos del `ALARMA_BAJO` de lo que
#: cierran las demás de su familia (el mismo lector). Medido el 20/11/2026 con lo que va a ver el ciclo (ya con
#: `repasar()`): FMH Carimex 21 de 36 (58 %) y FMH Tricolor 13 de 22 (59 %) contra el 79 y el 77 % de las otras FMH —el
#: 73 y el 76 % de lo suyo— suenan; FMS Plaza (43 de 54, el 80 %, contra el 96 % de las otras del lector K —LKR, CEU y
#: DDF—: el 83 %), no. FMH Under hoy ni se evalúa: Dlx cerró su temporada en ✅ Decidir el 19/10 (con sus números
#: cerraría el 96 % de su familia). Con 0,75 Tricolor quedaba afuera, y es uno de los dos casos de la auditoría.
#: (Revisión del 20/11/2026: decía «FMS Plaza 78 %», «las otras de LKR» y «FMH Under, el 92 %».) ⚠️ El mínimo de 10 de
#: cada lado importa: Dimension Word Series 26 (DDF, lector K) cierra 2 de 3, y con un mínimo de 3 sonaría
ALARMA_BAJO_MIN, ALARMA_BAJO = 10, 0.8
#: y deja de estar avisada —puede volver a sonar— cuando vuelve a cerrar como su familia, o cuando arranca otra
#: temporada. Más arriba que `ALARMA_BAJO` a propósito: una liga en el borde sonaría cada vez que lo cruza. FMH
#: Carimex pasó del 80,2 al 79,8 % de su familia en 16 horas (21/10), y FMH Tricolor cruzó el 80 % cuatro veces del
#: 29/10 al 11/11
ALARMA_VUELVE = 0.9


def cierres_por_liga(d, fams, ahora=None, decis=None):
    """📊 Cuánto cierra cada liga: `{lid: {fam, desde, tras, n, c, cerradas, rn, rc}}`. `n` y `c`: las batallas de más de
    `ALARMA_DIAS` de la temporada que se juega y cuántas de ésas cerraron; `cerradas`, las de toda esa temporada (una
    de ayer que ya cerró dice que el lector la entiende). `rn` y `rc`: lo mismo con TODAS las batallas de las demás ligas
    de su familia —también las de temporadas terminadas y canales borrados: FMS Perú cerró 35 de 40 y es la vara de
    World Series—. Una liga sin temporada abierta (cerró, o se le borraron los canales) no está: no hay qué avisar.
    `d`: `datos/ligas.json`; `fams`: `{lid: familia}`."""
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    corte = (ahora - dt.timedelta(days=ALARMA_DIAS)).strftime('%Y-%m-%dT%H:%M:%SZ')
    ligas = (d or {}).get('ligas') or {}
    ref, out = {}, {}
    for lid, x in ligas.items():
        fam = (fams or {}).get(lid)
        if not fam:
            continue
        bs = [b for b in x.get('batallas') or [] if b[1] and b[1] <= corte]
        ref[lid] = (fam, len(bs), sum(1 for b in bs if b[5]))
        ts = temporadas(x.get('batallas') or [], cierres_de(lid, x, decis), x.get('df'))
        ab = ts[-1] if ts and not ts[-1]['hasta'] else None
        if not ab:
            continue
        vs = [b for b in ab['bats'] if b[1] <= corte]
        # `tras`: cuándo cerró la temporada anterior. Lo avisado es de ésta si arrancó después, aunque su primera
        # batalla ya no sea la misma (un título que `repasar()` saca, una que borra el staff)
        out[lid] = {'fam': fam, 'desde': ab['desde'], 'tras': ts[-2]['hasta'] if len(ts) > 1 else '', 'n': len(vs),
                    'c': sum(1 for b in vs if b[5]), 'cerradas': sum(1 for b in ab['bats'] if b[5])}
    for lid, e in out.items():
        e['rn'] = sum(n for k, (f, n, _c) in ref.items() if f == e['fam'] and k != lid)
        e['rc'] = sum(c for k, (f, _n, c) in ref.items() if f == e['fam'] and k != lid)
    return out


def que_falla(e):
    """`'cero'` (`ALARMA_MIN` batallas viejas y ningún cierre), `'bajo'` (cierra menos de `ALARMA_BAJO` que su familia)
    o `''`. Ver `cierres_por_liga()`."""
    if e['n'] >= ALARMA_MIN and not e['cerradas']:
        return 'cero'
    if e['n'] >= ALARMA_BAJO_MIN and e['rn'] >= ALARMA_BAJO_MIN and e['rc'] and \
            e['c'] / e['n'] < ALARMA_BAJO * e['rc'] / e['rn']:
        return 'bajo'
    return ''


def _sana(e):
    """Cierra como su familia otra vez (`ALARMA_VUELVE`), o —si no hay con quién compararla— cierra algo."""
    if not e['n'] or not e['cerradas']:
        return False
    if e['rn'] < ALARMA_BAJO_MIN or not e['rc']:
        return True
    return e['c'] / e['n'] >= ALARMA_VUELVE * e['rc'] / e['rn']


def alarmas(estado, viejas):
    """🔕 Qué avisar y qué queda avisado: `([lid nuevos], {lid: memoria})`. `estado`: `cierres_por_liga()`; `viejas`:
    lo ya avisado (`alarmas` de `datos/ligas.json`, que sobrevive al runner como `faltan`).

    ⚠️ UNA VEZ POR LIGA Y POR TEMPORADA. Una liga avisada no vuelve a sonar aunque siga sin cerrar —World Series sonaría
    cada hora hasta que DDF borrara la liga— ni cuando pasa de no cerrar nada a cerrar poco: es el mismo problema. Se
    olvida cuando vuelve a cerrar como su familia (`_sana()`), cuando arranca otra temporada o cuando ya no tiene una
    abierta; ahí, si vuelve a fallar, vuelve a sonar."""
    nuevos, mem = [], {}
    for lid, e in sorted(estado.items()):
        v = (viejas or {}).get(lid)
        if v and str(v.get('desde') or '') > e.get('tras', '') and not _sana(e):
            mem[lid] = v
            continue
        q = que_falla(e)
        if q:
            nuevos.append(lid)
            mem[lid] = {'que': q, 'desde': e['desde'], 'n': e['n'], 'c': e['c']}
    return nuevos, mem


def _pct(c, n):
    return '%d %%' % round(100.0 * c / n) if n else '—'


def linea_alarma(lid, L, e, msgs=None):
    """🔕 El renglón de Logs de una liga que no cierra, con lo que el lector general no entendió de los mensajes que se
    leyeron hoy de sus veredictos: de ahí sale qué formato falta enseñarle (`ligas_lector.py`)."""
    fam = L.get('fam') or e['fam']
    if que_falla(e) == 'cero':
        ln = ['🔕 **%s** (%s) · %d batallas desde el %s y ninguna cerrada: el lector no entiende su cierre, o la liga no '
              'publica sus resultados' % (L.get('n') or lid, L.get('sv') or '', e['n'], _corto(e['desde']))]
    else:
        ln = ['📉 **%s** (%s) · cierra %d de %d (%s); las demás del lector %s, %d de %d (%s)' % (
            L.get('n') or lid, L.get('sv') or '', e['c'], e['n'], _pct(e['c'], e['n']), fam, e['rc'], e['rn'],
            _pct(e['rc'], e['rn']))]
    ms = msgs or []
    if not ms:
        ln.append('   🧪 hoy no leí ningún mensaje de sus veredictos: no hay con qué ver qué no entiende')
        return ln
    # 🧠 desde el 25/12/2026 todas se leen con el mismo lector: no hay a cuál pasarla. Lo que sirve es saber QUÉ no entendió
    import collections
    bs = _general(ms)
    por = collections.Counter(b.get('motivo') or 'sin motivo' for b in bs if not b.get('gana'))
    ln.append('   🧠 en los %d mensajes que leí hoy cerró %d de %d%s' % (
        len(ms), len(bs) - sum(por.values()), len(bs),
        ('. Lo que no entendió: ' + ' · '.join('%s (%d)' % x for x in por.most_common(3))) if por else ''))
    return ln


def _corto(t):
    """«2026-10-13T23:43:06Z» → «13/10»."""
    return '%s/%s' % (t[8:10], t[5:7]) if len(t or '') >= 10 else '—'


#: 📮 lo que entra en un aviso de Logs: los renglones que se cortaban antes (24) y menos que lo que `avisar.mandar()`
#: deja sin recortar (4000 caracteres)
ALARMA_RENGLONES, ALARMA_CARACTERES = 24, 3800


def _avisar_alarmas(bloques, mandar=None):
    """📮 `bloques`: `[(lid, renglones)]`. En tandas que entran enteras en un aviso, con el título según cuántas son;
    devuelve las ligas cuyo aviso salió.

    🔴 SE ANOTABAN TODAS AUNQUE SE CORTARAN (revisión del 20/11/2026): se mandaba `lineas[:24]` —12 ligas— y
    `avisar.mandar()` recorta a los 4000 caracteres, pero todas las nuevas quedaban avisadas: una liga cortada no se
    avisaba nunca, contra «se anota sólo si salió». Y el título decía «una no cierra» con tres (la primera corrida lista
    World Series, Carimex y Tricolor). `mandar(titulo, renglones)`: el self-check; si no, `avisar.mandar()`."""
    if mandar is None:
        try:
            import avisar
            mandar = avisar.mandar
        except Exception:                                # noqa: BLE001
            return set()
    salieron, tanda = set(), []

    def _enviar(t):
        if not t:
            return
        titulo = ('🏟️ Las ligas: una no cierra sus batallas' if len(t) == 1
                  else '🏟️ Las ligas: %d no cierran sus batallas' % len(t))
        try:
            ok_ = mandar(titulo, [x for _lid, ls in t for x in ls])
        except Exception:                                # noqa: BLE001
            ok_ = False
        if ok_:
            salieron.update(lid for lid, _ls in t)
    for lid, ls in bloques or []:
        nueva = tanda + [(lid, ls)]
        if tanda and (sum(len(x) for _l, x in nueva) > ALARMA_RENGLONES
                      or sum(len(r) + 1 for _l, x in nueva for r in x) > ALARMA_CARACTERES):
            _enviar(tanda)
            nueva = [(lid, ls)]
        tanda = nueva
    _enviar(tanda)
    return salieron


def avisar_alarmas(d, viejas, ahora=None, decis=None, msgs_de=None, aplicar=False, ligas=None, mandar=None):
    """🔕 La liga que no cierra, a Logs (con `aplicar`), y lo que queda avisado: `alarmas` de `datos/ligas.json`. `d`: lo
    que se va a guardar; `msgs_de`: `{lid: los mensajes que se leyeron hoy de sus veredictos}`, para `linea_alarma()`.

    ⚠️ SE ANOTA COMO AVISADA SÓLO SI SALIÓ. Si Discord no tomó el mensaje se vuelve a probar en la corrida siguiente:
    anotarla igual sería callarla para siempre, que es lo que este aviso viene a arreglar."""
    ligas = LIGAS if ligas is None else ligas
    estado = cierres_por_liga(d, {k: x.get('fam') for k, x in ligas.items()}, ahora, decis)
    nuevos, mem = alarmas(estado, viejas)
    for lid in sorted(mem):
        e = estado[lid]
        print('   %s %-24s %d de %d cerradas (%s)%s' % ('🔕' if lid in nuevos else '·', ligas[lid]['n'], e['c'], e['n'],
                                                     mem[lid]['que'], '' if lid in nuevos else ' · ya avisado'))
    bloques = [(lid, linea_alarma(lid, ligas[lid], estado[lid], (msgs_de or {}).get(lid))) for lid in nuevos]
    if aplicar and nuevos:
        # ⚠️ sólo las que salieron (`_avisar_alarmas()` manda en tandas); las demás se prueban en la corrida siguiente
        salio = _avisar_alarmas(bloques, mandar)
        mem = {k: x for k, x in mem.items() if k not in nuevos or k in salio}
    return mem


def por_servidor(ruta=None):
    """`{sv: {clave del nombre: persona}}`: el nombre que EN ESE SERVIDOR es otra persona que la de la Lista
    (`datos/akas_a_mano.json`, `por_servidor`), igual que `llaves_a_entrada.otro_en_servidor()` en las llaves.

    🔑 ForceGP, 14/10/2026, mirando FMH Carimex: *«le pico donde dice FORCE y no me lleva a nada»* y *«es un Agustín
    chileno, no el arg»*. Las ligas resolvían cada nombre con el AKA de TODA la Liga, así que en Urban «Agustín» caía en
    Agus 🇦🇷 —el AKA global— y no en AGUSTÍN51K 🇨🇱, que es el de ese servidor. `{}` si no hay archivo."""
    try:
        with io.open(ruta or os.path.join(BASE, 'datos', 'akas_a_mano.json'), encoding='utf-8') as f:
            ps = (json.load(f) or {}).get('por_servidor') or {}
    except (OSError, ValueError):
        return {}
    return {sv: {clave(a): p for a, p in (m or {}).items() if clave(a)} for sv, m in ps.items()}


def _de_servidor(sv, r, ps):
    """nombre -> la persona: primero la de ESE servidor (`por_servidor()`), después la de toda la Liga (`r`)."""
    m = ps.get(sv) or {}
    return lambda x: m.get(clave(x)) or r(x)


def vota(bats, prox=None):
    """🗳️ Hasta cuándo se vota «¿quién gana la liga?»: `CIERRA_DIAS` después de su última batalla —o de su próxima fecha
    anunciada, si es más tarde—, en ISO UTC. Una liga que lleva tres semanas sin batallas y sin fecha terminó (o se
    paró: para la encuesta es lo mismo). `''` sin batallas."""
    ts = [b[1] for b in bats or [] if b[1]]
    if prox and prox.get('d'):
        ts.append(prox['d'] + 'T23:59:59Z')
    if not ts:
        return ''
    t = _instante(max(ts))
    return (t + dt.timedelta(days=CIERRA_DIAS)).strftime('%Y-%m-%dT%H:%M:%SZ') if t else ''


def _fechas(bats, rc, z, tope=FECHAS_WEB, ptb=None, vids=None):
    """Las batallas por FECHA, la más nueva primero: `[{j, d, s, t, b: [[a, b, ganador o '', directa|replica|'', PTB a,
    PTB b, mensaje, video, invitados]]}]` (`invitados`: `'a'`, `'b'` o `'ab'`, los 🎮 ExtraPlayers).

    La fecha es la jornada si el veredicto la dice; si no (Albiceleste, Carimex, Snake Rap no la escriben), la SEMANA en
    que se cerró (`s`, su lunes), en la hora de la liga: Dlx, 17/10/2026, «las fechas, mejor… sin días sueltos». No se
    inventa una jornada que nadie escribió. Las que no tienen cierre van con el ganador vacío: «sin cierre todavía».
    `ptb`: `{id: [a, b]}`; `vids`: `{par de claves: video}` (el video de esa batalla, si un canal de los socios la subió)."""
    grupos, por = [], {}
    ptb, vids = ptb or {}, vids or {}
    for b in bats:
        ins = _instante(b[1])
        loc = ins.astimezone(z).date() if ins else None
        dia = loc.isoformat() if loc else ''
        lunes = (loc - dt.timedelta(days=loc.weekday())).isoformat() if loc else ''
        k = ('j', b[2]) if b[2] else ('s', lunes)
        g = por.get(k)
        if g is None:
            g = por[k] = {'j': b[2], 'd': dia, 's': '' if b[2] else lunes, 'd0': dia, 't': b[1], 'b': []}
            grupos.append(g)
        g['d'], g['t'] = max(g['d'], dia), max(g['t'], b[1])
        g['d0'] = min(g['d0'], dia) if g['d0'] and dia else (g['d0'] or dia)
        pa, pb = (ptb.get(b[0]) or ['', ''])[:2]
        par = frozenset((clave(b[3]), clave(b[4])))
        g['b'].append([rc(b[3]), rc(b[4]), rc(b[5]) if b[5] else '', b[6] if b[5] else '', pa, pb,
                       str(b[0]).split('-')[0], vids.get(par, ''), b[7] if len(b) > 7 else ''])
    for g in grupos:
        # una semana con un solo día de batallas es ese día (y entonces no hace falta decir «la semana»)
        if g['s'] and g['d0'] == g['d']:
            g['s'] = ''
        g.pop('d0', None)
    grupos.sort(key=lambda g: g['t'], reverse=True)
    return grupos[:tope]


def _videos(L, bats, vj):
    """🎬 Los videos de una liga, de los canales de los socios (`datos/videos.json`, `bot/videos.py`): los del servidor
    de la liga cuyo título la nombra (`vre`) o nombra a los dos de una de sus batallas. `([[video, título]], {par de
    claves: video})`."""
    vs = (vj or {}).get('videos') or {}
    pares = {frozenset((clave(b[3]), clave(b[4]))) for b in bats}
    lista, por_par = [], {}
    for vid, x in vs.items():
        if not isinstance(x, list) or len(x) < 2 or x[1] != L.get('sv'):
            continue
        tit = str(x[0] or '')
        lados_ = [clave(p) for p in re.split(r'\s*(?:🆚|\bvs\.?\b|\bv\.s\.?)\s*', re.sub(r'[|│].*$', '', tit), flags=re.I)[:2]]
        par = frozenset(lados_) if len(lados_) == 2 and all(lados_) else None
        es_batalla = par in pares if par else False
        if es_batalla or (L.get('vre') and re.search(L['vre'], _plano(tit), re.I)):
            lista.append([vid, tit])
            if es_batalla:
                por_par.setdefault(par, vid)
    return lista[:30], por_par


_INFO = {}


def info_de(lid):
    """📖 «Cómo funciona» y el historial de una liga (`datos/ligas_info.json`, lo que publicó cada servidor), o `None`."""
    if 'd' not in _INFO:
        try:
            with io.open(os.path.join(BASE, 'datos', 'ligas_info.json'), encoding='utf-8') as f:
                _INFO['d'] = json.load(f) or {}
        except (OSError, ValueError):
            _INFO['d'] = {}
    return _INFO['d'].get(lid)


# ── 🏅 EL RECONOCIMIENTO DE LAS LIGAS (Dlx, 16/10/2026) ───────────────────────────────────────────────────────────────
# *«asegúrate de incluir todo lo que podamos exprimir de ligas… reconocimiento a estos participantes»*, y de las cuatro
# formas, las cuatro: las insignias (`bot/insignias.py`), las publicaciones solas (`bot/muro.py`), lo mejor de las ligas
# (la página) y el SALÓN DE CAMPEONES. Lo que sale de las batallas se recalcula en cada corrida —no hay estado que se
# pierda—; lo único que no se puede calcular es quién GANÓ una liga, y eso lo dice Dlx en ✅ Decidir.
#: 5 ganadas sin perder ninguna: la insignia «Invicto» y su publicación
INVICTO = 5
#: «tomó la punta» recién cuando el primero ya jugó tantas: en la primera fecha la punta cambia en cada batalla
PUNTA_DESDE = 3
#: la sección de `datos/decisiones.json` con cada liga terminada, y la de las que Dlx dijo que siguen
FIN, SIGUE = 'ligas_fin', 'ligas_sigue'


def _desde():
    """⚠️ LO DE ANTES DE LA TEMPORADA NO SE RECONOCE: el arranque de la T1 (`comun/temporada.py`, el 22/09), en ISO
    para comparar. FZ League jugó su temporada 16 del 1 al 10 de septiembre, antes de la T1 y antes de que FRZ entrara a
    la Liga: su tabla se ve en Ligas, pero no da insignias, ni publicaciones, ni entra al Salón. `''` si no se sabe."""
    try:
        from comun.temporada import INICIO
        return str(INICIO or '')[:19]
    except Exception:                                    # noqa: BLE001
        return ''


def ultima(bats):
    """El día (AAAA-MM-DD, UTC) de la última batalla con resultado: identifica CADA VEZ que una liga para. Si después
    juega otra temporada y vuelve a parar, es otro día y se vuelve a preguntar."""
    con = [b[1] for b in bats or () if len(b) > 5 and b[5] and b[1]]
    return max(con)[:10] if con else ''


def _decis(decis=None):
    if decis is not None:
        return decis
    try:
        with io.open(os.path.join(BASE, 'datos', 'decisiones.json'), encoding='utf-8') as f:
            return _sin_retirados(json.load(f) or {})
    except (OSError, ValueError):
        return {}


def _sin_retirados(decis):
    """🧾 Los campeones que Dlx confirmó en ✅ Decidir y después retiró por no tener prueba (`retirados` de `DICHAS`, 25/12/2026:
    «yo confirmé algunas cosas para cerrar algunas cosas sin darme cuenta»): la temporada sigue terminada y contestada —no se
    pregunta otra vez—, pero sin campeón. Lo que contestó queda intacto en `datos/decisiones.json`."""
    sin = {(x.get('liga'), x.get('ult')) for x in dichas('retirados')}
    if not sin or not decis.get(FIN):
        return decis
    return dict(decis, **{FIN: [dict(x, campeon='', podio=[]) if (x.get('liga'), x.get('ult')) in sin else x for x in decis[FIN]]})


def fin_de(decis, lid, ult):
    """Lo que Dlx decidió de esa liga cuando paró ese día (`{campeon, podio, …}`), o `None`."""
    for x in (decis or {}).get(FIN) or []:
        if x.get('liga') == lid and x.get('ult') == ult:
            return x
    return None


def sigue_de(decis, lid, ult):
    """¿Dlx dijo que esa liga, parada desde ese día, todavía no terminó?"""
    return ((decis or {}).get(SIGUE) or {}).get(lid, {}).get('ult') == ult


def podio(nombres, campeon):
    """El podio de una liga terminada: el campeón y los dos primeros de la tabla que no son él. Si el campeón salió de
    una final (una liga con playoffs), el 2º y el 3º son los que siguen en la tabla."""
    return [campeon] + [n for n in nombres if clave(n) != clave(campeon)][:2]


def terminadas(web, decis=None, ahora=None, desde=None):
    """Las ligas que PARARON y de las que nadie dijo todavía si terminaron: `[(liga de para_web(), día)]`.

    «Paró» es lo mismo que cierra la encuesta (`vota()`: `CIERRA_DIAS` sin batallas ni una fecha anunciada). No se da
    por terminada sola: una liga puede volver después de un parón, y el campeón puede salir de una final que no es la
    tabla. Por eso es una pregunta (`decidir.ligas_terminadas()`).

    🏆 Desde el 11/11/2026, dos excepciones: la que tiene campeón porque lo anunció su servidor (`fin`) no se pregunta, y
    la que se quedó sin canales (`cerrada`) se pregunta ya, sin esperar las tres semanas: no va a volver por ahí."""
    decis = _decis(decis)
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    desde = _desde() if desde is None else desde
    out = []
    for L in (web or {}).get('ligas') or []:
        if L.get('fin') or L.get('cancelada'):
            continue
        v = _instante(L.get('vota')) if L.get('vota') else None
        if not L.get('cerrada') and (not v or v > ahora or L.get('prox')):
            continue
        anu = _instante(L.get('anu')) if L.get('anu') and not L.get('cerrada') else None
        if anu and (ahora - anu).days < CIERRA_DIAS:
            continue
        ult = str(L.get('ult_t') or '')[:10]
        # una liga que paró antes de que arrancara la temporada no es de esta temporada (`_desde()`)
        if desde and str(L.get('ult_t') or '')[:19] < desde:
            continue
        if ult and not fin_de(decis, L['id'], ult) and not sigue_de(decis, L['id'], ult):
            out.append((L, ult))
    return out


def salon(decis=None, claves=None, d=None, resolver=None, ps=None, cps=None):
    """🏆 EL SALÓN DE CAMPEONES, para la página: `[{id, n, sv, temp, ult, c, p, ks, lt}]`, el más nuevo primero. `p`: el
    podio entero (el campeón primero); `ks`: el perfil de cada nombre que lo tiene; `lt`: el número de esa temporada de
    la liga, si se sabe. Los que contestó Dlx y, desde el 11/11/2026, los que anunció su servidor (`campeones()`)."""
    claves = {clave(k): v for k, v in (claves or {}).items() if clave(k)}
    out = []
    for x in (cps if cps is not None else campeones(decis, d, resolver, ps)):
        if not x.get('campeon'):
            continue
        p = x.get('podio') or [x['campeon']]
        y = {'id': x.get('liga'), 'n': x.get('n') or x.get('liga'), 'sv': x.get('sv') or '',
             'temp': x.get('temporada') or '', 'ult': x.get('ult') or '', 'c': x['campeon'], 'p': p,
             'ks': {n: claves[clave(n)] for n in p if claves.get(clave(n))}}
        if x.get('lt'):
            y['lt'] = x['lt']
        out.append(y)
    out.sort(key=lambda x: x['ult'], reverse=True)
    return out


def _resolvedor_de(resolver=None):
    if resolver is not None:
        return resolver
    try:
        import motor as _MO
        return _MO._resolvedor()[0]
    except Exception:                                    # noqa: BLE001
        return lambda x: x


def hitos(d=None, resolver=None, ps=None, desde=None, decis=None):
    """📣 Lo que el muro publica solo de cada liga, rehaciendo sus batallas EN ORDEN: `[{tipo, que, t, quien, liga, ln,
    sv, …}]`.

    · `invicto`: la batalla en que alguien llega a `INVICTO` ganadas sin perder ninguna (una vez por temporada).
    · `punta`: quién queda primero al cerrar cada día de batallas, solo —sin empate en puntos— y con `PUNTA_DESDE`
      jugadas; se publica cuando cambia. En la primera fecha la punta cambia en cada batalla: por eso las dos reglas.
    Los nombres, los de la tabla (`para_web()`): el del padrón, y el de ESE servidor si ahí es otra persona.
    ⚠️ La tabla se rehace con TODAS las batallas de esa temporada de la liga (`temporadas()`: la que arranca después de
    un campeón empieza de cero) —la punta tiene que ser la de la tabla que se ve—, pero sólo sale lo que pasó desde el
    arranque de la temporada de la Liga Global (`_desde()`)."""
    d = d if d is not None else leer()
    desde = _desde() if desde is None else desde
    r0 = _resolvedor_de(resolver)
    ps = por_servidor() if ps is None else ps
    decis = _decis(decis)
    out = []
    for lid, x in (d.get('ligas') or {}).items():
        todas = sorted((b for b in x.get('batallas') or [] if len(b) > 6 and b[5] and b[6] in PUNTOS and b[1]),
                       key=lambda b: b[1])
        if not todas:
            continue
        r = _de_servidor(x.get('sv'), r0, ps)
        base = {'tipo': 'ligahito', 'liga': lid, 'ln': x.get('n') or (LIGAS.get(lid) or {}).get('n') or lid,
                'sv': x.get('sv') or (LIGAS.get(lid) or {}).get('sv') or ''}
        ts = temporadas(todas, cierres_de(lid, x, decis))
        for temp in ts:
            hs = _hitos_de(temp['bats'], r, base)
            # 📋 la punta que la tabla de la liga desmiente no se publica: la última de antes de esa tabla tiene que ser la suya
            import ligas_oficial as LO
            for o in LO.elegir(x.get('of'), lid, *LO._ventana(ts, temp)) if x.get('of') else []:
                ps_ = [h for h in hs if h['que'] == 'punta' and h['t'] <= o['t']]
                if ps_ and not o.get('grupo'):
                    f = LO.quienes(o['filas'], [z[0] for z in tabla(temp['bats'], r)], LO.r_conocido(r))
                    prim = {clave(n or z[0]) for n, z in zip(f, o['filas']) if z[1] == o['filas'][0][1]}
                    if clave(ps_[-1]['quien'][0]) not in prim:
                        hs = [h for h in hs if h is not ps_[-1]]
            out += hs
    return [h for h in out if not desde or str(h.get('t') or '')[:19] >= desde]


def _hitos_de(bats, r, base):
    """Los hitos de UNA temporada de una liga (`hitos()`), con sus batallas en orden."""
    out = []
    canon = {}
    for f in tabla(bats, r):
        canon.setdefault(clave(f[0]), f[0])
    rc = lambda n: canon.get(clave(r(n)), r(n))  # noqa: E731
    st, invictos, dias = {}, set(), []
    for b in bats:
        a, bb, g = rc(b[3]), rc(b[4]), rc(b[5])
        # 🪞 la de alguien contra sí mismo no suma, como en `tabla()`: la punta tiene que ser la de la tabla que se ve
        if contra_si(b[0], b[1], b[3], b[4], a, bb):
            continue
        pg, pp = PUNTOS[b[6]]
        for lado, nom in (('a', a), ('b', bb)):
            if lado in (b[7] if len(b) > 7 else ''):
                continue
            s = st.setdefault(clave(nom), [nom, 0, 0, 0, 0])
            s[1] += 1
            if clave(nom) == clave(g):
                s[2] += 1
                s[3] += pg
            else:
                s[3] += pp
                s[4] += 1
            if clave(nom) == clave(g) and s[2] == INVICTO and not s[4] and clave(nom) not in invictos:
                invictos.add(clave(nom))
                out.append(dict(base, que='invicto', t=b[1], quien=[nom], pg=INVICTO))
        orden = sorted(st.values(), key=lambda s: (-s[3], -s[2], s[1]))
        solo = orden[0] if orden and (len(orden) == 1 or orden[0][3] > orden[1][3]) and orden[0][1] >= PUNTA_DESDE else None
        dia = b[1][:10]
        if dias and dias[-1][0] == dia:
            dias[-1] = (dia, solo and (clave(solo[0]), solo[0], solo[3]), b[1])
        else:
            dias.append((dia, solo and (clave(solo[0]), solo[0], solo[3]), b[1]))
    antes = None
    for _dia, lider, t in dias:
        if lider and lider[0] != antes:
            out.append(dict(base, que='punta', t=t, quien=[lider[1]], pts=lider[2]))
        if lider:
            antes = lider[0]
    return out


def tablas(d=None, resolver=None, ps=None, desde=''):
    """`{liga: [nombre, …]}`: la tabla ENTERA de cada liga (`para_web()` la corta en 30), con los nombres como ahí.
    Para el podio de la que terminó (`decidir.aplicar()`) y para la insignia «De liga» (`bot/insignias.py`).
    `desde`: sólo las batallas desde ese instante (ISO): la insignia es de lo jugado en la temporada."""
    d = d if d is not None else leer()
    r0 = _resolvedor_de(resolver)
    ps = por_servidor() if ps is None else ps
    return {lid: [f[0] for f in tabla([b for b in x.get('batallas') or [] if not desde or str(b[1] or '')[:19] >= desde],
                                     _de_servidor(x.get('sv'), r0, ps),
                                     [e for e in x.get('df') or [] if not desde or str(e[1] or '')[:19] >= desde])]
            for lid, x in (d.get('ligas') or {}).items()}


def jugadas(desde='', d=None, resolver=None, ps=None):
    """`{clave(nombre de la Lista): batallas de liga jugadas}`, sumando todas las ligas, desde ese instante (ISO). Para
    el ranking de Actividad («En general», Dlx 13/11/2026: «se calcula los más activos en general en la liga global»).
    Cuenta como `tabla()`: las que tienen resultado y sin los invitados (ExtraPlayers)."""
    d = d if d is not None else leer()
    r0 = _resolvedor_de(resolver)
    ps = por_servidor() if ps is None else ps
    out = {}
    for x in (d.get('ligas') or {}).values():
        bats = [b for b in x.get('batallas') or [] if not desde or str(b[1] or '')[:19] >= desde[:19]]
        for f in tabla(bats, _de_servidor(x.get('sv'), r0, ps)):
            out[clave(f[0])] = out.get(clave(f[0]), 0) + f[1]
    return out


def de_temporada(lid, x, ts, t, r=None):
    """📋 La tabla de una temporada: la que publicó la liga si publicó una (`ligas_oficial.de_temporada()`), o la leída."""
    import ligas_oficial
    return ligas_oficial.de_temporada(lid, x, ts, t, tabla, r)[0]


def tabla_temporada(lid, ult, d=None, resolver=None, ps=None, decis=None):
    """`[nombre, …]`: la tabla de la temporada de esa liga cuya última batalla fue el día `ult` (AAAA-MM-DD), con los
    nombres como en la página. Para el podio de la que Dlx da por terminada (`decidir._guardar_ligas()`): sin esto, la
    T6 de una liga que se volvió a parar se llevaría también los puntos de la T5. `[]` si no hay ninguna así; la tabla
    de la última temporada con resultados si no se dice `ult`."""
    d = d if d is not None else leer()
    x = (d.get('ligas') or {}).get(lid)
    if not x:
        return []
    r = _de_servidor(x.get('sv'), _resolvedor_de(resolver), por_servidor() if ps is None else ps)
    ts = [t for t in temporadas(x.get('batallas') or [], cierres_de(lid, x, decis), x.get('df')) if any(b[5] for b in t['bats'])]
    t = next((t for t in reversed(ts) if ultima(t['bats']) == ult), None) if ult else (ts[-1] if ts else None)
    return [f[0] for f in de_temporada(lid, x, ts, t, r)] if t else []


def campeones_hitos(decis=None, d=None, resolver=None, ps=None):
    """📣 Y el campeón de cada liga terminada, cuando Dlx lo confirmó o lo anunció su servidor: la publicación del Salón."""
    out = []
    for x in campeones(decis, d, resolver, ps):
        if x.get('campeon') and x.get('t'):
            out.append({'tipo': 'ligahito', 'que': 'campeon', 't': x['t'], 'quien': [x['campeon']],
                        'liga': x.get('liga'), 'ln': x.get('n') or x.get('liga'), 'sv': x.get('sv') or '',
                        'podio': x.get('podio') or [x['campeon']]})
    return out


def hacia_afuera(d, niveles=None):
    """🚪 Las ligas como se ven DESDE AFUERA (`d`: `datos/ligas.json`). Las de un servidor en Tier 4 (26/12/2026) quedan con
    lo que se jugó antes de bajar —eso es historial—, sin afiche nuevo, sin próxima fecha y sin novedades, y con `_rec`:
    `para_web()` no las pone entre las que se juegan. Sin ninguno en Tier 4, `d` tal cual."""
    try:
        import tiers as TI
        niveles = niveles if niveles is not None else (TI._j('datos', 'niveles.json') or {})
        rec = TI.reconocidos(niveles)
    except Exception:                                    # noqa: BLE001
        return d
    ls = (d or {}).get('ligas') or {}
    if not rec or not any(x.get('sv') in rec for x in ls.values()):
        return d
    out = {}
    for lid, x in ls.items():
        sv = x.get('sv')
        if sv in rec:
            antes = lambda t: not TI.en_pausa(sv, t, niveles)  # noqa: E731,B023
            y = {k: v for k, v in x.items() if k not in ('flyer', 'prox', 'nov', 'anu')}
            y['batallas'] = [b for b in x.get('batallas') or [] if antes(b[1])]
            for k in ('temps', 'of', 'cortes', 'avisos', 'flyers'):
                if x.get(k):
                    y[k] = [z for z in x[k] if antes(z.get('t'))]
            if x.get('cerrada') and not antes(x['cerrada'].get('t')):
                y.pop('cerrada')
            y['_rec'] = 1
            x = y
        out[lid] = x
    return dict(d, ligas=out)


def para_web(d=None, claves=None, ps=None, ahora=None, resolver=None, decis=None):
    """Lo de la sección Ligas de la web (`#/ligas` y el perfil de cada una, `#/ligas/<id>`; hasta el 16/10/2026 una
    pestaña del Ranking): `{t, ligas: [{id, n, sv, j, bat, pend, tabla, ult, fechas, ks, link, flyer, prox,
    vota}]}`, o `None` sin nada.

    `tabla`: `[[nombre, jugadas, ganadas, puntos]]` (hasta 30); `ult`: las seis últimas con resultado,
    `[a, b, ganador, directa|replica, jornada]`; `fechas`: todas las batallas por jornada (`_fechas()`). Los nombres van
    por el padrón —y por el AKA de ESE servidor—, así la página los lleva al perfil. `ks`: `{nombre: clave del perfil}`
    de los que tienen perfil (`claves`: nombre de la Lista → clave), también del staff que no está en la tabla del
    lobby: sin eso la página no los encontraba (ForceGP).
    🏟️ Y desde el 14/10/2026: `flyer` `{u, w, h, t, tit, link}` (sólo el que está en R2), `prox` `{d, t, j, link}` (sólo
    si no pasó) y `vota` (hasta cuándo se vota quién gana; `''` si no hay tabla para votar).
    🏆 Y desde el 16/10/2026: `fin` `{c, p}` si Dlx dijo quién la ganó cuando paró (el campeón y el podio), y arriba de
    todo `salon`, el Salón de campeones (`salon()`). `decis`: `datos/decisiones.json`, para el self-check.
    🏆 Y desde el 11/11/2026, POR TEMPORADA (`temporadas()`): cada liga muestra la última con resultados —con `lt`, su
    número si lo dijo; `fin` `{c, p, f}` también si el campeón lo anunció su servidor (`f`: anuncio | dlx), y `cerrada`
    si sus canales ya no están— y `temps` [{id, lt, c, d, h}], las de antes. Esas van enteras, como una liga más, en
    `completadas` (id `<liga>~<día de su primera batalla>`, con `liga`, `desde`, `hasta` y `fl`): el álbum «Ligas
    completadas» de la página y sus cartas, que ya no cambian.
    ⚠️ Una liga sin batallas no va: ninguna sección se dibuja vacía."""
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    d = d if d is not None else hacia_afuera(leer())
    ls = d.get('ligas') or {}
    if not ls:
        return None
    r0 = resolver
    if r0 is None:
        try:
            import motor as _MO
            r0, _n = _MO._resolvedor()
        except Exception:                                # noqa: BLE001
            r0 = lambda x: x                             # noqa: E731
    ps = por_servidor() if ps is None else ps
    claves = {clave(k): v for k, v in (claves or {}).items() if clave(k)}
    try:
        with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
            svs = json.load(f).get('servidores') or {}
    except (OSError, ValueError):
        svs = {}
    out = []
    decis = _decis(decis)
    try:
        with io.open(os.path.join(BASE, 'datos', 'videos.json'), encoding='utf-8') as f:
            vj = json.load(f) or {}
    except (OSError, ValueError):
        vj = {}
    try:
        with io.open(os.path.join(BASE, 'datos', 'padron.json'), encoding='utf-8') as f:
            raw_de_id = {str(p['discord_id']): p['raw'] for p in json.load(f) or [] if p.get('discord_id') and p.get('raw')}
    except (OSError, ValueError):
        raw_de_id = {}
    nov_web, comp = [], []
    import ligas_oficial as LO

    def _una(lid, x, L, r, g, bats, temp, cid='', ts=()):
        """Una temporada de una liga, como la ve la página. `temp`: la de `temporadas()`; `cid`: el id de una temporada
        TERMINADA que no es la que se muestra (`<liga>~<día de su primera batalla>`), para «Ligas completadas»."""
        con = [b for b in bats if b[5]]
        # 📋 la que publicó la liga manda (`bot/ligas_oficial.py`); sin una, la de los veredictos
        tb, of = LO.de_temporada(lid, x, list(ts), temp, tabla, r) if temp else (tabla(bats, r, x.get('df')), None)
        tb = tb[:30]
        # 🔤 y en los últimos resultados, el mismo nombre que la tabla (ForceGP, 14/10/2026: «está repetido»): quien no
        # está en la Lista se escribe «Aluvion», «Aluvión» y «ALUVIÓN» según el jurado; la tabla ya era una fila
        canon = {}
        for f in tb:
            canon.setdefault(clave(f[0]), f[0])
        rc = lambda x: canon.get(clave(r(x)), r(x)) if x else x  # noqa: E731
        ult = [[rc(b[3]), rc(b[4]), rc(b[5]), b[6], b[2]] for b in con[-6:][::-1]]
        z = _zona(L.get('cc'))
        vids, por_par = _videos(L, bats, vj)
        fechas = _fechas(bats, rc, z, ptb=x.get('ptb'), vids=por_par)
        nombres = {f[0] for f in tb} | {n for u in ult for n in u[:3] if n} | \
            {n for fe in fechas for y in fe['b'] for n in y[:3] if n}
        ks = {n: claves[clave(n)] for n in sorted(nombres) if claves.get(clave(n))}
        js = [b[2] for b in bats if b[2]]
        y = {'id': cid or lid, 'n': x.get('n'), 'sv': x.get('sv'), 'j': max(js) if js else None, 'bat': len(con),
             'pend': len(bats) - len(con), 'ult_t': con[-1][1],
             'tabla': tb, 'ult': ult, 'fechas': fechas, 'ks': ks,
             'link': 'https://discord.com/channels/%s/%s' % (g, L.get('tabla')) if g and L.get('tabla') else ''}
        if of:
            u = max(LO.elegir(x['of'], lid, *LO._ventana(list(ts), temp)), key=lambda t: t['t'])
            y['of'] = {k: v for k, v in (('t', of['t']), ('j', of.get('j')), ('fin', of.get('final')), ('mas', of['mas']),
                                         ('gr', of.get('gr')), ('link', 'https://discord.com/channels/%s/%s/%s' % (
                                             g, u['canal'], u['msg']) if g and u.get('canal') and not x.get('cerrada') else '')) if v}
        nom = LO.nombre_de(lid, x, list(ts), temp) if temp and x.get('of') else ''
        if nom:
            y['n'] = nom
        if L.get('df_cuenta'):
            y['dfc'] = 1                            # 🏳️ los DF suman en su tabla: la página lo dice (`puntos_df()`)
        # 🔢 el número de esa temporada de la liga, si lo dijo: el del cierre, o el que se leyó mientras se jugaba
        lt = (temp or {}).get('n') or (x.get('tn') if temp and str(x.get('tn_desde') or '') == temp['desde'] else None)
        if lt:
            y['lt'] = lt
        # 🏆 terminada: el campeón y el podio —lo anunció su servidor o lo contestó Dlx—, o sólo que terminó (sus canales ya
        # no están: el campeón se le pregunta a Dlx)
        if temp and temp['hasta']:
            if temp['c']:
                c = rc(temp['c'])
                p = [rc(n) for n in temp['p']] if temp['p'] else podio([f[0] for f in tb], c)
                y['fin'] = {'c': c, 'p': p[:3], 'f': temp['fuente']}
            elif temp['fuente'] in ('cancelada', 'medias'):
                y['cancelada'] = temp['hasta']      # 🚫 se canceló: no tiene campeón y nadie pregunta quién la ganó
                if temp['fuente'] == 'medias':
                    y['medias'] = 1                 # 🕳️ nadie la canceló: quedó a medias
            else:
                y['cerrada'] = temp['hasta']
        # 🔚 y si sus canales ya no están, sus links a Discord tampoco: un link que da «canal desconocido» no se muestra
        if x.get('cerrada'):
            y['link'] = ''
        if cid:
            y.update({'liga': lid, 'desde': temp['desde'], 'hasta': temp['hasta']})
            # 🖼️ su flyer: el último de la galería que es de esa temporada
            t0 = _instante(temp['desde'])
            d0 = (t0 - dt.timedelta(days=30)).strftime('%Y-%m-%dT%H:%M:%SZ') if t0 else ''
            fl = next((f for f in sorted(x.get('flyers') or [], key=lambda f: f.get('t') or '', reverse=True)
                       if f.get('url') and d0 <= str(f.get('t') or '') <= temp['hasta']), None)
            if fl:
                y['fl'] = fl['url']
            return y
        # 🖼️ el flyer, sólo si está en R2 (el de Discord vence) y con el link a su mensaje
        fl = x.get('flyer') or {}
        if fl.get('url'):
            y['flyer'] = {'u': fl['url'], 'w': fl.get('w') or 0, 'h': fl.get('h') or 0, 't': fl.get('t') or '',
                          'tit': fl.get('tit') or '',
                          'link': 'https://discord.com/channels/%s/%s/%s' % (g, L['an'], fl['id']) if g and L.get('an') and not x.get('cerrada') else ''}
        # 🗓️ la próxima fecha, si todavía no pasó (en el día de la liga)
        if x.get('anu'):
            y['anu'] = x['anu']
        pr = x.get('prox') or {}
        if pr.get('d') and pr['d'] >= ahora.astimezone(z).date().isoformat():
            y['prox'] = {'d': pr['d'], 't': pr.get('t') or '', 'j': pr.get('j'),
                         'link': 'https://discord.com/channels/%s/%s/%s' % (g, L['an'], pr['id'])
                         if g and L.get('an') and not x.get('cerrada') and pr.get('id') else ''}
        # 🗳️ hasta cuándo se vota quién gana: hace falta una tabla de dos o más para elegir. La que terminó cierra al
        # terminar, y no se borra: la página sigue mostrando cómo votó la gente, y el Worker contesta «cerrada»
        y['vota'] = vota(bats, pr if pr.get('d') else None) if len(tb) >= 2 else ''
        if y['vota'] and temp and temp['hasta']:
            y['vota'] = min(y['vota'], temp['hasta'])
        # 📜 el link al veredicto de cada batalla: el canal, y la página le suma el mensaje
        if g and L.get('ver') and not x.get('cerrada'):
            y['vlink'] = 'https://discord.com/channels/%s/%s/' % (g, L['ver'])
        # 🖼️ la galería, sólo lo que está en R2
        fls = [{'u': f['url'], 'w': f.get('w') or 0, 'h': f.get('h') or 0, 't': f.get('t') or '', 'tit': f.get('tit') or '',
                'link': 'https://discord.com/channels/%s/%s/%s' % (g, L['an'], f.get('msg') or f['id'].split('-')[0])
                if g and L.get('an') and not x.get('cerrada') else ''} for f in x.get('flyers') or [] if f.get('url')]
        if fls:
            y['flyers'] = fls
        # 🧑‍⚖️ el staff: el nombre de la Lista y su perfil si está; si no, el de Discord
        # ⚠️ quien JUEGA esta liga y no publica anuncios no es staff: comenta sus batallas en el canal de veredictos
        # (Guty en FMH Under, Forza en Carimex). Y con pocos mensajes, tampoco: hace falta haber organizado (2 anuncios)
        # o juzgado (3 veredictos)
        juegan = {clave(f[0]) for f in tabla(x.get('batallas') or [], r)}
        stf = []
        for did, nom, n_an, n_ver, _u in x.get('staff') or []:
            raw = raw_de_id.get(str(did)) or ''
            if n_an < 2 and n_ver < 3:
                continue
            if not n_an and (clave(r(raw)) in juegan if raw else clave(nom) in juegan):
                continue
            k = claves.get(clave(raw)) if raw else ''
            stf.append([limpio(raw) if raw else (limpio(nom) or nom), k or '', n_an, n_ver])
        if stf:
            y['staff'] = stf
        if vids:
            y['vids'] = vids
        inf = info_de(lid)
        if inf:
            y['info'] = inf
        # 🔔 lo nuevo, con su texto, para el vigía (`ligasSeguidas()` en bot/avisos.js)
        por_id = {b[0]: b for b in x.get('batallas') or []}
        for n in x.get('nov') or []:
            if n.get('que') == 'res':
                bs = [por_id[i] for i in n.get('ids') or [] if i in por_id and por_id[i][5]]
                if not bs:
                    continue
                frases = ['%s le ganó a %s' % (rc(b[5]), rc(b[4] if clave(b[5]) == clave(b[3]) else b[3])) for b in bs]
                tit = '⚔️ %s: %s' % (x.get('n'), frases[-1] if len(frases) == 1 else '%d resultados nuevos' % len(frases))
                cuerpo = (' · '.join(frases) if len(frases) > 1 else 'Mira cómo quedó la tabla.')[:180]
            else:
                tit = '📅 %s: %s, el %s' % (x.get('n'), ('jornada %s' % n['j']) if n.get('j') else 'nueva fecha',
                                           '%s/%s' % (n['d'][8:10], n['d'][5:7]))
                cuerpo = 'Ya está anunciada: mira los cruces y la tabla.'
            nov_web.append({'id': n['id'], 'liga': lid, 't': n['t'], 'titulo': tit, 'cuerpo': cuerpo,
                            'url': 'https://underlegends.pages.dev/freestyle-rap/ligas/' + lid})
        return y

    for lid, x in ls.items():
        todas = x.get('batallas') or []
        if not any(b[5] for b in todas):
            continue
        L = LIGAS.get(lid) or {}
        r = _de_servidor(x.get('sv'), r0, ps)
        g = (svs.get(x.get('sv')) or {}).get('guild_id')
        # 🏆 LAS TEMPORADAS (11/11/2026): se muestra la última con resultados —la que terminó se sigue viendo, con su
        # campeón, hasta el primer veredicto de la siguiente— y las de antes van a «Ligas completadas»
        ts = [t for t in temporadas(todas, cierres_de(lid, x, decis), x.get('df')) if any(b[5] for b in t['bats'])]
        act = ts[-1] if ts else None
        # 🚪 la de un Tier 4 (`hacia_afuera()`): sus temporadas terminadas siguen en «Ligas completadas»; no sale como liga
        fuera = bool(x.get('_rec'))
        y = None if fuera else _una(lid, x, L, r, g, act['bats'] if act else todas, act, ts=ts)
        viejas = []
        for t in ts if fuera else ts[:-1]:
            if not t['hasta']:
                continue
            c = _una(lid, x, L, r, g, t['bats'], t, cid='%s~%s' % (lid, t['desde'][:10]), ts=ts)
            comp.append(c)
            viejas.append({k: v for k, v in (('id', c['id']), ('lt', c.get('lt')), ('c', (c.get('fin') or {}).get('c')),
                                             ('d', t['desde'][:10]), ('h', t['hasta'][:10])) if v})
        if fuera:
            continue
        if viejas:
            y['temps'] = viejas
        out.append(y)
    out.sort(key=lambda x: x['ult_t'], reverse=True)
    if not out:
        return None
    res = {'t': d.get('t'), 'ligas': out, 'nov': sorted(nov_web, key=lambda n: n['t'])}
    if comp:
        res['completadas'] = sorted(comp, key=lambda c: c['hasta'], reverse=True)
    sl = salon(decis, claves, d, r0, ps)
    if sl:
        res['salon'] = sl
    return res


#: la clave de KV del detalle de cada liga (las fechas y el flyer entero), que la página pide al abrir Ligas (`/api/ligas`)
CLAVE_WEB = 'web:ligas'


def separar(web):
    """`(lo del lobby, el detalle)`: el lobby viaja en CADA visita y ya está al tope de lo que pesa (el self-check de
    `subir_web.py`: 45 KB comprimido), así que las fechas —todas las batallas— y el flyer entero van aparte, a
    `CLAVE_WEB`, y la página los pide al abrir Ligas (como el muro y las llaves viejas). En el lobby queda lo que el
    Inicio necesita: la tabla (para votar), `fl` (la imagen del flyer, para el escenario), `prox`, `vota` y `f0`, el
    resumen de la última fecha (`{j, t, n}`: su jornada, cuándo se cerró la última batalla y cuántas tienen veredicto).
    `ks` del lobby: sólo los nombres de la tabla y de `ult`; el detalle trae los de todas las fechas."""
    if not web:
        return None, None
    lobby, det = [], {}
    SOLO_DET = ('of', 'anu', 'fechas', 'flyer', 'ks', 'flyers', 'staff', 'vids', 'info', 'vlink', 'temps')
    for L in web.get('ligas') or []:
        y = {k: v for k, v in L.items() if k not in SOLO_DET}
        nombres = {f[0] for f in L.get('tabla') or []} | {n for u in L.get('ult') or [] for n in u[:3] if n}
        y['ks'] = {n: k for n, k in (L.get('ks') or {}).items() if n in nombres}
        if L.get('flyer'):
            y['fl'] = L['flyer']['u']
        f0 = (L.get('fechas') or [None])[0]
        if f0:
            y['f0'] = {'j': f0['j'], 't': f0['t'], 'n': sum(1 for b in f0['b'] if b[2])}
        lobby.append(y)
        det[L['id']] = {k: L[k] for k in SOLO_DET if L.get(k)}
    lob = {'t': web.get('t'), 'ligas': lobby}
    # 🏆 el Salón de campeones viaja en el lobby: es corto (una fila por liga terminada) y la portada lo muestra al abrir
    if web.get('salon'):
        lob['salon'] = web['salon']
    det_out = {'t': web.get('t'), 'ligas': det}
    # 🏆 las temporadas terminadas, enteras (`completadas`): sólo en el detalle, que la página pide al abrir Ligas
    if web.get('completadas'):
        det_out['comp'] = {c['id']: c for c in web['completadas']}
    # 🔔 lo nuevo para «Seguir la liga» no es de la página: `subir_web.py` lo saca de acá y lo sube aparte (`para_nov()`)
    if web.get('nov') is not None:
        det_out['_nov'] = web['nov']
    return lob, det_out


#: la clave de KV con lo nuevo de cada liga, para «Seguir la liga» (la lee el vigía: `ligasSeguidas()` en avisos.js)
CLAVE_NOV = 'ligas:nov'


def para_nov(web):
    """🔔 Lo que lee el vigía para avisarle a quien sigue cada liga: `{items: [{id, liga, t, titulo, cuerpo, url}]}`.
    Cambia sólo cuando entra algo nuevo: la escritura de KV es una por novedad, no una por corrida."""
    return {'items': (web or {}).get('nov') or []}


def para_kv(web):
    """🗳️ Lo que lee el Worker para validar un voto de «¿quién gana la liga?» (`validarVotoLiga()` en bot/avisos.js):
    `{lista: [{id, hasta, op}]}` con las mismas opciones que la página (la tabla de `para_web()`). Va también lo cerrado,
    así el Worker contesta «cerrada» y no «no existe». Sin Discord IDs: a diferencia de `encuestas`, nadie queda afuera
    de votar a nadie (un rapero puede votarse)."""
    lista = []
    for L in (web or {}).get('ligas') or []:
        if L.get('vota') and len(L.get('tabla') or []) >= 2:
            lista.append({'id': L['id'], 'hasta': L['vota'], 'op': [f[0] for f in L['tabla']]})
    return {'lista': lista}


def duelos(desde=None, ruta=None, ps=None, r=None, hasta=None):
    """Para `rankings.agregar()`: `[(instante, a, b, ganador)]` de todas las ligas, con resultado, desde `desde` y antes de
    `hasta` (🏁 el cierre de la temporada, `comun/temporada.fin()`). Con
    el nombre de ESE servidor (`por_servidor()`): el «FORCE» de Urban es ForceGP y cuenta en sus duelos.
    `r`: nombre → el de la Lista (`rankings.duelos_de_ligas()` le pasa el del motor). Con él, la batalla cuyas dos
    puntas dan la misma persona no es un duelo (`contra_si()`): «CRIZJ vs PIPAS» (FMS Perú, 13/10) le daba a CrisZJ
    dos jugados y uno ganado contra sí mismo."""
    out = []
    tope = dt.datetime.fromisoformat(str(hasta).replace('Z', '+00:00')) if hasta else None
    ps = por_servidor() if ps is None else ps
    # 🤝 las ligas de un servidor que no suma no cuentan como duelos (`bot/tiers.py`: «el Tier 2 no suma»; desde el
    # 20/10/2026, el beneficio `duelos` de cada servidor)
    try:
        import tiers as _TI
        # 🚪 a uno que bajó a Tier 4, lo ya batallado le cuenta como le contaba; lo de mientras está ahí, no (26/12/2026)
        bajos, pausas, en_t = _TI.sin_contar('duelos'), (_TI._j('datos', 'niveles.json') or {}).get('pausas') or {}, _TI.en_tramos
    except Exception:                                    # noqa: BLE001
        bajos, pausas, en_t = set(), {}, None
    for x in (leer(ruta).get('ligas') or {}).values():
        if x.get('sv') in bajos:
            continue
        tramos = (pausas.get(x.get('sv')) or {}).get('tramos')
        sv_m = ps.get(x.get('sv')) or {}
        de = lambda n: sv_m.get(clave(n)) or n           # noqa: E731
        fin = (lambda n: r(de(n))) if r else de          # noqa: E731
        for _id, t, _j, a, b, gana, como, _ex in x.get('batallas') or []:
            if not gana or (desde and t < desde) or (tramos and en_t(tramos, t)):
                continue
            try:
                ti = dt.datetime.fromisoformat(t.replace('Z', '+00:00'))
            except ValueError:
                continue
            if tope and ti >= tope:
                continue
            pa, pb = fin(a), fin(b)
            # 🪞 nadie pelea contra sí mismo: con un AKA de más, ese duelo no es de nadie (`contra_si()`)
            if contra_si(_id, t, a, b, pa, pb):
                continue
            out.append((ti, pa, pb, fin(gana)))
    return out


def _self_check():
    print('\n══ LAS LIGAS ══\n')
    mal = 0
    _DICHAS['d'] = {}                                    # los casos de abajo no dependen de lo que se leyó en los chats

    def ok(c, q, extra=''):
        nonlocal mal
        mal += not c
        # `str()`: varios pasan la lista que dio, y un caso del contrato que fallaba tiraba un TypeError en vez del rojo
        print('   %s %s%s' % ('✅' if c else '🔴', q, ('  ' + str(extra)) if extra and not c else ''))

    def ms(*textos):
        return [{'id': str(1000 + i), 't': '2026-10-0%dT20:00:00Z' % (1 + i % 9), 'content': x} for i, x in enumerate(textos)]
    # FMH: «GANA DIRECTO» del host
    u = leer_liga('fmh-albiceleste', ms(
        '# ==== <:FMH_Albiceleste:1> JORNADA 3 - SALTA ====',
        '# <:FMH_Albiceleste:1> ZIGNOS 🇩🇴 <:VSAzul:2> BENJIXO 🇺🇾 <:FMH_Albiceleste:1>',
        '# BENJIXO 🇺🇾 (muy bueno)',
        '**ZIGNOS 🇩🇴 :  36.5 (109.5)**\nBENJIXO 🇺🇾 : 27 (81)\n**ZIGNOS 🇩🇴 GANA DIRECTO, POR 9.5 PTS! +3**'))
    ok(u and u[0][3:7] == ['ZIGNOS', 'BENJIXO', 'ZIGNOS', 'directa'] and u[0][2] == 3,
       'FMH: el «GANA DIRECTO» del host decide, no el voto de un jurado; y la jornada sale del separador', str(u))
    # FMH: el PTB TOTAL con +2 y +1 (réplica) y la negrita que NO es el ganador
    u = leer_liga('fmh-under', ms(
        '# <:FMH_UNDER:1> CINEXFILO 🇻🇪 VS MAKMA 🇻🇪 🎮 <:FMH_UNDER:1> - JORNADA 4',
        '# <:FMH_UNDER:1> ⚔️ RÉPLICA ⚔️ <:FMH_UNDER:1>',
        '# PTB TOTAL\n**CINEXFILO 🇻🇪: 117** +2\nMAKMA 🇻🇪: 121.5 +1'))
    ok(u and u[0][5:8] == ['CINEXFILO', 'replica', 'b'],
       'FMH: el +2 del PTB TOTAL gana aunque tenga menos PTB, y el 🎮 marca al ExtraPlayer', str(u))
    # FMH: réplica sin cierre claro → pendiente (no se adivina)
    u = leer_liga('fmh-carimex', ms(
        '# <:FMH_Carimex:1> AGUSTÍN🇨🇱🇵🇪 VS KASAAXT🇩🇴<:FMH_Carimex:1>',
        '# Kasaatx:29.5\nAgustín:27', '# <:FMH_Carimex:1> REPLICA<:FMH_Carimex:1>', '# AGUSTIN', '# KASAATX X LA MÍNIMA'))
    ok(u and u[0][5] == '', 'FMH: una réplica con votos sueltos y sin cierre queda pendiente', str(u))
    # FMH: PTB TOTAL X3 sin marcas y sin réplica, con diferencia de directa
    u = leer_liga('fmh-espana', ms(
        '# <:FMHESP:1> TROT<a:Bandera_espana:2> <:vs:3> DIEGO<a:Bandera_ECUADOR:4>🎮 <:FMHESP:1>',
        '# <:FMHESP:1> PTB TOTAL X3 <:FMHESP:1>\n**TROT<a:Bandera_espana:2>: 106.5**\nDIEGO<a:Bandera_ECUADOR:4>: 100.5'))
    ok(u and u[0][5:7] == ['TROT', 'directa'], 'FMH: PTB TOTAL ×3 sin réplica y 6 de diferencia es directa', str(u))
    # DDF Titans: GANADOR con nombre, y la réplica con la flecha y la bandera sola
    d1 = leer_liga('fms-titans', ms(
        '# <:FDSPeru:1>ᗷᗩTᗩᒪᒪᗩՏ ᗪᗴ ᒍOᖇᑎᗩᗪᗩ1<:FDSPeru:1>',
        '# <a:chile:1>𝙺𝚁𝚃 𝚅𝚂 𝙳𝙾𝙼𝙸𝙽𝙸𝙲𝙺<a:Per:2>', '# 👈 22.5 - 18.5', '# GANADOR KRT<a:CL:3>',
        '# <a:bolivia:1>𝙴𝚅𝙰𝙽𝙶𝙴𝙻𝙸𝙽𝙴 𝚅𝚂 𝙳𝙾𝙼𝙸𝙽𝙸𝙲𝙺<a:Per:2>', '# X 23 - 24', '# REPLICA:<a:bolivia:1><a:Per:2>',
        '# 👈EVANGELINE<a:bolivia:1>', '# GANADOR REPLICA <a:bolivia:1>'))
    ok(len(d1) == 2 and d1[0][5:7] == ['KRT', 'directa'] and d1[1][5:7] == ['EVANGELINE', 'replica'] and d1[0][2] == 1,
       'FMS TITANS: GANADOR con nombre; con la bandera sola, la flecha de la réplica; la jornada en sílabas', str(d1))
    # DDF Perú: la mano
    d2 = leer_liga('fms-peru', ms(
        '# JORNADA 1', '# 🇵🇪DREXX <:versus_:1> SOL🇵🇪\n**24 PTB - 29.5 PTB**\n🫱',
        '# 🇵🇪NEXUS <:versus_:1> SILENCE🇵🇪\n👈👉**29 - 29.5 PTB**\n**REPLICA:** 👉',
        '# 🇵🇪SOL <:versus_:1> LSD🇵🇪\n**27 PTB - 27 PTB**\n        ❎️\n# 🇵🇪SOL🇵🇪'))
    ok([x[5:7] for x in d2] == [['SOL', 'directa'], ['SILENCE', 'replica'], ['SOL', 'replica']],
       'FMS PERU: la mano dice quién; la réplica, con flecha o con el nombre solo', str([x[3:7] for x in d2]))
    # Snake: el PTB OFICIAL, y la liga por su emoji
    sn = ms('<:snkLIGA:1> __**PTB OFICIAL**__ <:snkLIGA:1>\n🇦🇷 RUBIK - 125 <:1pt:2>\n🇦🇷 MCO - 127,5 <:2pts:3>',
            '<:NewChapter:1> __**PTB OFICIAL**__ <:NewChapter:1>\n🇩🇴 ZIGNOS - 113 <:3pts:4>\n🇦🇷 DELUXE - 112,5 <:0pts:5>')
    g, nc = leer_liga('snake-generations', sn), leer_liga('snake-new-chapter', sn)
    ok(len(g) == 1 and g[0][5:7] == ['MCO', 'replica'] and len(nc) == 1 and nc[0][5:7] == ['ZIGNOS', 'directa'],
       'Snake: cada liga por el emoji de su título; 2 y 1 es réplica, 3 y 0 directa', str(g) + str(nc))
    t = tabla(d2)
    ok(t[0][0] == 'SOL' and t[0][1:] == [2, 2, 5], 'la tabla: directa 3, réplica 2 y 1', str(t))
    ok(lados('# <:FMH_UNDER:1> MTZ 🇲🇽 VS NEISMC 🇦🇷 (EXHIBICION)') is None and lados('# PTB TOTAL X3') is None,
       'una exhibición o un PTB TOTAL no abren una batalla')

    # 🧹 PUNTO 42 DE LA AUDITORÍA DE LOS LECTORES (19/11/2026), con las filas guardadas de verdad (`datos/ligas.json`): de
    # las 82 «Sin veredicto todavía» de la página, 4 títulos no eran batallas y 2 eran pendientes de un par que ya cerró
    ok(lados('# <:FMH_Tricolor:1> MOCHI 🇨🇴 VS PROSU 🇨🇴 jornada 1 <:FMH_Tricolor:1>')[:2] == ('MOCHI', 'PROSU')
       and lados('# CINEXFILO 🇻🇪 VS MAKMA 🇻🇪 - JORNADA 4')[:2] == ('CINEXFILO', 'MAKMA')
       and lados('# EFE VS ORTIZ - RECUPERATIVA')[:2] == ('EFE', 'ORTIZ'),
       'la jornada al final del título se va también sin raya («PROSU jornada 1», FMH Tricolor, 06/09); con raya, y la '
       'recuperativa, como antes')
    ok(no_es_batalla('SUMATORIA TOTAL DEL BNA', 'EIDP') and no_es_batalla('MC 1', 'MC 2') and no_es_batalla('MC1', 'MC2')
       and not no_es_batalla('MC AREPA', 'TELMEX') and not no_es_batalla('LEYENDA.X5', 'SOUL B')
       and not no_es_batalla('TOKIO', 'TOKIO 2') and not no_es_batalla('HN 56', 'MTZ'),
       '«SUMATORIA TOTAL DEL BNA vs EIDP» (FMH Albiceleste, 29/08) y «MC 1 vs MC 2» (FDS Perú, jornada 5, 10/11) no son '
       'batallas; un nombre con número de verdad, sí')
    u = leer_liga('fds-peru', ms('# <:FDSPERU:1> MC 1 <:vs:2> MC 2 | Jornada 5 <:FDSPERU:1>\nTotal:\nMC 1: (40)\nMC 2: (38)',
                                 '# <:FDSPERU:1> TELMEX <:vs:2> CINEXFILO | Jornada 3 <:FDSPERU:1>\n## Gana CINEXFILO'))
    ok([x[3:7] for x in u] == [['TELMEX', 'CINEXFILO', 'CINEXFILO', 'directa']],
       'la plantilla de FDS se lee y se deja afuera: la batalla de verdad que sigue, igual', str(u))
    _bnc = [{'id': '1553440578547748988', 't': '2026-09-26T16:18:15Z', 'content': '# Mierdatax vs Mierplink'}]
    ok(leer_liga('fmh-carimex', _bnc) == [] and len(leer_liga('fmh-carimex', [dict(_bnc[0], id='1')])) == 1,
       '«Mierdatax vs Mierplink» (FMH Carimex, 26/09) va por su mensaje (`anular`), no por una regla')
    tri = [['1546261125560270858', '2026-09-06T20:49:40Z', None, 'MOCHI', 'PROSU jornada 1', '', '', ''],
           ['1559364406263939113', '2026-10-13T00:37:26Z', 4, 'JUPITER', 'MTZ', '', '', 'b'],
           ['1559685231768764508', '2026-10-13T21:52:16Z', 4, 'BLOODY', 'PROSU', 'BLOODY', 'directa', ''],
           ['1561187791872721068', '2026-10-18T01:22:55Z', 4, 'JUPITER', 'MTZ', 'JUPITER', 'directa', 'b']]
    rt = repasar(tri)
    ok([x[0] for x in rt] == ['1546261125560270858', '1559685231768764508', '1561187791872721068']
       and rt[0][3:6] == ['MOCHI', 'PROSU', ''] and tri[0][4] == 'PROSU jornada 1',
       'lo guardado con las reglas de hoy (FMH Tricolor): «PROSU jornada 1» pasa a PROSU y sigue pendiente, y el Jupiter vs '
       'MTZ pendiente del 13/10 se va porque cerró el 18/10, en la misma jornada; lo de entrada no se toca', str(rt))
    alb = [['1543042429547057184', '2026-08-28T23:39:43Z', None, 'EIDP', 'BNA', '', '', ''],
           ['1543067862237974548', '2026-08-29T01:20:47Z', None, 'SUMATORIA TOTAL DEL BNA', 'EIDP', '', '', '']]
    fds = [['1569563665345019948', '2026-11-10T04:05:38Z', 3, 'TELMEX', 'CINEXFILO', 'CINEXFILO', 'directa', ''],
           ['1569678234612801619', '2026-11-10T11:40:54Z', 5, 'MC 1', 'MC 2', '', '', '']]
    ok([x[0] for x in repasar(alb)] == ['1543042429547057184'] and [x[0] for x in repasar(fds)] == ['1569563665345019948'],
       'lo guardado que no es una batalla se va: la SUMATORIA (EIDP vs BNA sigue pendiente: no se lee como su cierre) y la '
       'plantilla de FDS')
    pla = [['1563275766467141643', '2026-10-23T19:39:46Z', None, 'MASINO', 'LVEL', '', '', ''],
           ['1563989380857598105', '2026-10-25T18:55:25Z', None, 'MASINO', 'LVEL', 'MASINO', 'directa', '']]
    ok([x[0] for x in repasar(pla)] == ['1563989380857598105']
       and len(repasar(pla, [{'id': 1, 'tipo': 'ganador', 'dato': {'bat': '1563275766467141643', 'gana': 'LVEL'}}])) == 2,
       'Masino vs Lvel (FMS Plaza, 23/10 y 25/10): la pendiente se va; si el staff de la liga la nombró, se queda')
    # y lo que NO se saca: GUTI no es GUTY (dos cuentas), otra jornada es una revancha, la pendiente que va después de una
    # cerrada puede cerrar todavía (FMS Ceuta, Last vs Marcos), y pasados los 21 días puede ser otra temporada.
    # ⚠️ La GUTY vs TOKIO cerrada y las de ANA y BETO son de ejemplo: no son de nadie
    gut = [['1543775380148846633', '2026-08-31T00:12:12Z', None, 'GUTI', 'TOKIO', '', '', ''],
           ['1547000000000000000', '2026-09-08T20:00:00Z', None, 'GUTY', 'TOKIO', 'GUTY', 'directa', '']]
    ceu = [['1562560267026698243', '2026-10-21T20:16:38Z', None, 'MARCOS', 'LAST', 'MARCOS', 'replica', ''],
           ['1565402894189207644', '2026-10-29T16:32:13Z', None, 'LAST', 'MARCOS', '', '', '']]
    rev = [['1', '2026-10-09T20:00:00Z', 2, 'ANA', 'BETO', '', '', ''], ['2', '2026-10-16T20:00:00Z', 4, 'ANA', 'BETO', 'ANA', 'directa', '']]
    lej = [['1', '2026-09-01T20:00:00Z', None, 'ANA', 'BETO', '', '', ''], ['2', '2026-10-01T20:00:00Z', None, 'BETO', 'ANA', 'ANA', 'directa', '']]
    # 🔴 y la pendiente que tiene OTRA PENDIENTE del mismo par después (revisión del 20/11/2026): sólo la saca una CERRADA.
    # ADRIAGNER vs TOKIO (FMS World Series, jornada 2), las dos filas de verdad de datos/ligas.json, las dos sin ganador:
    # sin pedir que la de después esté cerrada (`not x[5]`), la del 19/10 se perdía y nada se ponía rojo
    wse = [['1561878838181629982', '2026-10-19T23:08:53Z', 2, 'ADRIAGNER', 'TOKIO', '', '', ''],
           ['1562828337028665354', '2026-10-22T14:01:51Z', 2, 'ADRIAGNER', 'TOKIO', '', '', '']]
    # 🔤 la misma persona con dos grafías en una liga (19/12/2026): sólo la que nadie conoce, hacia una que sí
    _tk = [['1', '2026-12-04T00:00:00Z', None, 'TOKYO', 'MARTÍNEZ', 'TOKYO', 'directa', ''], ['2', '2026-12-05T00:00:00Z', None, 'TOKIO', 'LAST', 'LAST', 'directa', ''],
           ['3', '2026-12-06T00:00:00Z', None, 'GUTI', 'GUTY', 'GUTI', 'directa', ''], ['4', '2026-12-07T00:00:00Z', None, 'LASTT', 'LAST', 'LASTT', 'directa', '']]
    _rt = repasar(_tk, None, {'TOKIO', 'MARTÍNEZ', 'LAST', 'GUTI', 'GUTY'}.__contains__)
    ok([x[3:6] for x in _rt] == [['TOKIO', 'MARTÍNEZ', 'TOKIO'], ['TOKIO', 'LAST', 'LAST'], ['GUTI', 'GUTY', 'GUTI'], ['LASTT', 'LAST', 'LASTT']]
       and repasar(_tk) == _tk, 'TOKYO es TOKIO en su liga; GUTI y GUTY son dos, y los dos de una batalla nunca se juntan', str(_rt))
    ok(all(len(repasar(x)) == 2 for x in (gut, ceu, rev, lej, wse)),
       'no se saca: GUTI pendiente con GUTY cerrada (dos cuentas), otra jornada, la pendiente de después, la de 30 días '
       'antes y la que tiene otra pendiente después (ADRIAGNER vs TOKIO, World Series, 19/10 y 22/10)',
       str([len(repasar(x)) for x in (gut, ceu, rev, lej, wse)]))

    # 🔱 FRZ, la FZ LEAGUE: cada jornada cerrada en un mensaje, sólo la temporada más nueva
    fz = leer_liga('fzl', [
        {'id': '10', 't': '2026-02-01T20:00:00Z', 'content': '**FREESTYLE ZONE LEAGUE <:FZL:1> - TEMPORADA 15 JORNADA 2\n'
                                                              'VIEJO 🇦🇷 VENCE DE MANERA DIRECTA A OTRO 🇨🇱**'},
        {'id': '20', 't': '2026-04-17T20:00:00Z', 'content': '**FMS WORLD SERIES 2026 <:W:1> - TEMPORADA 2 JORNADA 4\n'
                                                              'RAGNA 🇨🇱 VENCE DE MANERA DIRECTA A CEKO 🇦🇷**'},
        {'id': '30', 't': '2026-08-25T20:00:00Z', 'content': '**FZ LEAGUE <:FZL:1> - TEMPORADA 16 JORNADA 4\n\n'
                                                              'JUASMIO 🇨🇴 VENCE TRAS RÉPLICA A CEIM 🇨🇱\n'
                                                              'CEKO 🇦🇷 VENCE DE MANERA DIRECTA A VENUS 🇨🇱\n'
                                                              'SOL 🇵🇪 & TOKIO 🇦🇷 DIVIDEN PUNTOS\n<@1> 🇨🇴 VENCE TRAS '
                                                              'RÉPLICA A <@2> 🇨🇱\n**\n||@everyone||'}])
    ok([x[2:7] for x in fz] == [[4, 'JUASMIO', 'CEIM', 'JUASMIO', 'replica'], [4, 'CEKO', 'VENUS', 'CEKO', 'directa']]
       and [x[0] for x in fz] == ['30-0', '30-1'],
       'FZ LEAGUE: «VENCE DE MANERA DIRECTA» y «TRAS RÉPLICA» de la temporada más nueva; ni la World Series, ni el '
       'empate («dividen puntos»), ni las menciones; y un id por batalla aunque compartan mensaje', str(fz))
    ok(sorted(['30-1', '9', '30-0', '29'], key=_orden) == ['9', '29', '30-0', '30-1'], 'los ids se ordenan por mensaje y orden')
    u2 = VENCE.match(_plano('CEKO 🇦🇷 VENCE A BM 🇦🇷 DE MANERA DIRECTA'))
    ok(u2 and u2.group(4) and u2.group(5).upper() == 'DIRECTA', 'y el orden de su canal «tabla» («VENCE A X DE MANERA DIRECTA»)')

    # 🎙️ FDS (20/10/2026): un mensaje por batalla; el PTB del cierre decide; los cierres cortos; el df no es batalla
    pfd = {}
    fd = leer_liga('fds-peru', ms(
        '# <:FDSPERU:1> JORNADA 1 <:FDSPERU:1>',
        '# __ MC AREPA <:vs:2>  CINEXFILO __\n\nEasy mode\n\nMC Arepa: (2) (2) (2) (3) (1) (1)  11\nCinexfilo: (2) (2) (2) (2) (3) (2) 13\n'
        'RESULTADOS 92 CINE - 87 MCarepa\nREPLICA',
        '# __ MC AREPA <:vs:2>  CINEXFILO __\n# REPLICA\nMC Arepa (2) (1) (2) (1)  6\nCinexfilo (2) (1) (3) (1)  7\n'
        '# GANADOR POR LA MINIMA Cine\n# <:alerta:3>  Resultados <:alerta:3>\nMC arepa +100\nCinefilox +300',
        '# <:FDSPERU:1> Artezzy <:vs:2> Cronox <:FDSPERU:1>\n\n##  Gana Artezzy por df el rival no se presentó.',
        '# Gana : Pepe Mujica 66 - Giansito 60',
        '# <:FDSPERU:1> JORNADA 2 <:FDSPERU:1>',
        '# <:FDSPERU:1> SIN LIMITES <:vs:2> SOL| Jornada 2 <:FDSPERU:1>\n\nEasy mode\nSOL: (0) (0.) (1) (1) (0.) (0) = 4\n'
        'SIN LIMITES: (1) (0.) (2) (0) (0.) (0) = 4\n\nTotal:\n\nSOL: (44.5)\nSIN LIMITES: (46)\n\nRéplica:\n\n'
        'SIN LIMITES: (1) (0.) (2) (0.) (1) (0) (3) (1) = 9\nSOL: (2) (1) (0) (1) (0) (0.) (1) (2) =  7.5\n\nPTB:\n \nSOL: (+100)\nSIN LIMITES: (+300)',
        '# <:FDSPERU:1> Pepe Mujica <:vs:2> Cinexfilo | Jornada 2 <:FDSPERU:1>\n\nTotal:\n\nPepe Mujica: (44.5)\nCinexfilo: (37)\n\n'
        'PTB:\n \nPepe Mujica: (+500)\nCinexfilo: (-250)',
        '# <:FDSPERU:1>  Giansito  <:vs:2> Telmex <:FDSPERU:1>\n\n##  Gana Giansito',
        '1 ROUND EASY MODE\n\nMato\n\nReplica\n\nPoxe 0 0 0 0:0\nMato 0 0 0 0:0'), pfd)
    ok([x[2:7] for x in fd] == [[1, 'MC AREPA', 'CINEXFILO', 'CINEXFILO', 'replica'], [1, 'Pepe Mujica', 'Giansito', 'Pepe Mujica', 'directa'],
                                [2, 'SIN LIMITES', 'SOL', 'SIN LIMITES', 'replica'], [2, 'Pepe Mujica', 'Cinexfilo', 'Pepe Mujica', 'directa'],
                                [2, 'Giansito', 'Telmex', 'Giansito', 'directa']],
       'FDS: la réplica cierra en el mensaje siguiente («GANADOR POR LA MINIMA Cine»), el PTB +300/+100 es réplica y +500/-250 '
       'directa, «Gana : A 66 - B 60» y «Gana X» a secas; el «por df» no es batalla, y una planilla sin título no reabre nada',
       str([x[2:7] for x in fd]))
    ok(pfd.get('1006') == [46.0, 44.5] and pfd.get('1007') == [44.5, 37.0] and '1008' not in pfd,
       'FDS: el total de cada lado, en el orden del título, sólo cuando lo dijo', str(pfd))
    ok(_cual('POR LA MINIMA Cine', 'MC AREPA', 'CINEXFILO') == 'b' and _cual('Cinefilox', 'MC AREPA', 'CINEXFILO') == 'b'
       and _cual('MC arepa', 'MC AREPA', 'CINEXFILO') == 'a' and _cual('Sol', 'SIN LIMITES', 'SOL') == 'b'
       and _cual('ganador', 'MC AREPA', 'CINEXFILO') is None and _cual('C', 'CAMPOY', 'CEKO') is None,
       'los apodos del cierre: el principio del nombre o un parecido claro, nunca con los dos lados parecidos')
    ok(lados('# <:FDSPERU:1> SIN LIMITES <:vs:2> SOL| Jornada 2 <:FDSPERU:1>')[:2] == ('SIN LIMITES', 'SOL'),
       'el «| Jornada 2» del título de FDS no es parte del nombre')
    # 🏟️ FMS ARENA (12/12/2026, Marcosq14: «¿por qué la tabla está mal?»): la jornada adelante del título, «Ganador:» con
    # la negrita en cualquier lado, la réplica en su renglón, el PTB de cada lado, «perdieron los dos» y «aún no»
    LIGAS['_fms'] = {'fam': 'FD', 'n': 'FMS', 'sv': ''}
    pfm, nul = {}, set()
    fm = leer_liga('_fms', ms(
        '# JORNADA 1: marcos🇪🇸  vs Krish 🇪🇸 \n\nJurado cartier: marcos \nJurado nxz: marcos \n\nGanador: **marcos🇪🇸 **',
        '# JORNADA 1: CINEXFILO🇻🇪  vs Kurai🇨🇴 \n\n**No se disputo, perdieron los dos**',
        '# JORNADA 1: Drakm🇭🇳  vs itohimo🇵🇪 \n\n**Ganador: itoshimo🇵🇪 **',
        '# JORNADA 2:   Leonar-T🇲🇽 vs itohimo🇵🇪 \n\n**Replica**\n\n**Ganador: Itohimo🇵🇪 **\n\nLeonar-T🇲🇽 : 132,5 PTB\n'
        'Itohimo🇵🇪 : 132,5 PTB',
        '# JORNADA 2: MC Dl🇲🇽 vs Hirex🇨🇴 \n\n**Ganador: MC Dl🇲🇽 **\n\nMC Dl🇲🇽 ; 132,5 PTB \nHirex🇨🇴 : 97,5 PTB',
        '# JORNADA 3: Itohimo🇵🇪 vs Richard🇪🇨 \n\n**Aun no se disputa**',
        '# JORNADA 1: Adriagner🇳🇮  vs Medster🇪🇸  \n\n**Medster🇪🇸 : 247,5 PTB**\n**Adriagner🇳🇮: 192,5 ptb**'), pfm, None, nul)
    del LIGAS['_fms']
    ok([x[2:7] for x in fm] == [[1, 'marcos', 'Krish', 'marcos', 'directa'], [1, 'Drakm', 'itohimo', 'itohimo', 'directa'],
                                [2, 'Leonar-T', 'itohimo', 'itohimo', 'replica'], [2, 'MC Dl', 'Hirex', 'MC Dl', 'directa'],
                                [3, 'Itohimo', 'Richard', '', ''], [1, 'Adriagner', 'Medster', '', '']]
       and nul == {'1001'},
       'FMS Arena: «JORNADA 1:» no es del nombre, «Ganador:» cierra (aunque escriban «itoshimo»), la réplica da 2 y 1, '
       '«perdieron los dos» no es batalla, «aún no se disputa» espera, y el PTB solo no cierra', str([x[2:7] for x in fm]))
    ok(pfm.get('1003') == [132.5, 132.5] and pfm.get('1004') == [132.5, 97.5] and pfm.get('1006') == [192.5, 247.5],
       'FMS Arena: el PTB de cada lado («: 122,5 PTB», también con «;»), en el orden del título', str(pfm))
    tp = tabla_publicada([{'id': '1', 't': 't', 'content': '# UFL TRICOLOR J3\n-# 🏆 CAMPEÓN 🏆\n<:UFL:1> **Mathias** 🇻🇪 | 7 PTS • 155 PTB\n'
                           '<:A:2> **Lvel** 🇻🇪 | 7 PTS • 107.5 PTB\n5. **Ismel** 🇻🇪 | 2 PTS • 110 PTB\nMVP: N/A'}])
    ok(tp and tp['filas'] == [('Mathias', 7), ('Lvel', 7), ('Ismel', 2)]
       and contrastar([['MATHIAS', 3, 2, 7], ['Lvel', 3, 2, 6]], tp) == [('Lvel', 7, 6), ('Ismel', 2, None)],
       'la tabla que publica la liga, en texto, y dónde no coincide con la leída (sólo para comprobar)', str(tp))
    ok(repasar([['9', 't', 1, 'JORNADA 1 marcos', 'Krish', 'JORNADA 1 marcos', 'directa', '']])[0][3:6] ==
       ['marcos', 'Krish', 'marcos'], 'lo guardado como «JORNADA 1 marcos» vuelve a ser «marcos»')
    # «## SE LA LLEVA MATO» (FDS Perú, J7): el mismo cierre que «## GANA MATO»
    sl = leer_liga('fds-peru', ms('# <:FDSPERU:1> PEPE MUJICA <:vs:2> MATO <:FDSPERU:1> | JORNADA 7\n\nLRS:36\nMATO: 41\n\n'
                                  'REPLICA:\nLRS: 5\nMATO: 6\n\n## SE LA LLEVA MATO'))
    ok([x[3:7] for x in sl] == [['PEPE MUJICA', 'MATO', 'MATO', 'replica']], 'FDS: «SE LA LLEVA X» cierra, con su réplica',
       str(sl))
    # 🏔️ FMH Andes, 29/10/2026 (Zetryko: «que no me detecta… y aparte los puntos»): tres cierres que no se leían
    ok(lados('# MARTÍNEZ🇺🇾VS DEUX🇨🇱')[:2] == ('MARTÍNEZ', 'DEUX'), 'el VS pegado a la bandera abre la batalla')
    _an = _u([{'id': '1', 't': 't1', 'content': '# OEP 🇨🇴 VS ZETRYKO 🇨🇱'},
              {'id': '2', 't': 't2', 'content': '** OEP 🇨🇴 ** 20.5\n** ZETRYKO 🇨🇱 ** 29.5\n\n# 🎖️ GANADOR 🎖️ \n** ZETRYKO 🇨🇱 X 9 pts **'},
              {'id': '3', 't': 't3', 'content': '# DEUXS 🇨🇱 <:VSAzul:1> MAKMA 🇻🇪'},
              {'id': '4', 't': 't4', 'content': '# ⚔️ RÉPLICA ⚔️'},
              {'id': '5', 't': 't5', 'content': '**DEUXS 🇨🇱 : 🟢 +2**\nMAKMA 🇻🇪 : 🔴 +1\n**DEUXS 🇨🇱 GANA DESPUES DE DOS REPLICA.**'}])
    ok([(b['gana'], b['como']) for b in _an] == [('ZETRYKO', 'directa'), ('DEUXS', 'replica')],
       '«GANADOR · ZETRYKO X 9 pts» es directa y «GANA DESPUÉS DE DOS RÉPLICA» es en réplica', _an)
    _bs = [['9', '2026-09-16T02:27:51Z', 3, 'MARTYNEZ', 'FORZA', '', '', 'b'],
           ['8', '2026-10-21T23:13:57Z', 3, 'ZETRYCO', 'MCO', 'ZETRYCO', 'replica', 'b']]
    _n = u_resumen([{'content': '- MARTINEZ 🇺🇾 LE GANA A FORZA 🇻🇪🎮 DIRECTO.\n- MCO 🇦🇷 LE GANA A ZETRYCO 🇨🇱 DIRECTO.'}], _bs)
    ok(_n == 1 and _bs[0][5:7] == ['MARTYNEZ', 'directa'] and _bs[1][5] == 'ZETRYCO',
       'el RESUMEN del host cierra lo pendiente («MARTINEZ» es el «MARTYNEZ» del título) y nunca pisa lo leído', _bs)

    # 👑 LKR (21/10/2026): el título, los puntos y el «GANADOR» en mensajes separados; la réplica, y los apodos del cierre
    lk = leer_liga('lkr-champions', ms(
        '# Shadow 🇨🇴 vs Mc_Glock 🇲🇽', 'Shadow - X - I - X - X - I - I.5: 3.5\nGlock - 0.5 - 0.5 - I.5 - 0.5 - X - 0.5: 3.5\n\nReplica',
        'Glock - 0.5 - X - I: 1.5\nShadow - X - 0.5 - X: 0.5\n\nGANADOR GLOCK',
        '# Monet🇲🇽 vs Matthias🇻🇪', 'Matthias🇻🇪 : 4\nMonet🇲🇽 : 2.5\nGanador Matthias 🇻🇪',
        '# Soul B 🇨🇱 vs Dios 🇲🇽', 'Soul - 1.5 - 1 - 1.5: 4\nDios - 1 - 1.5 - 1: 3.5\n\nGANADOR Replica',
        'Dios - I - X - 0.5: 1.5\nSoul - 0.5 - I - I: 2.5\n\nGANADOR SOUL',
        '# SHADOW<a:Colombia:1> VS KUSOH<a:mexico:2>', 'SHADOW<a:COLOMBIA:3>\n.5 - .5 - .5= 1.5\n\nKUSOH<a:MEXICO:4>\n1 - 1 - .5 =2.5\nGANADOR: KUSOH<a:MEXICO:4>',
        '# Last🇺🇾 VS KUDE🇦🇷', 'Last🇺🇾 = 3\nKude🇦🇷 = 4'))
    ok([x[3:7] for x in lk] == [['Shadow', 'Mc_Glock', 'Mc_Glock', 'replica'], ['Monet', 'Matthias', 'Matthias', 'directa'],
                                ['Soul B', 'Dios', 'Soul B', 'replica'], ['SHADOW', 'KUSOH', 'KUSOH', 'directa'],
                                ['Last', 'KUDE', 'KUDE', 'directa']],
       'LKR: «GANADOR X» en otro mensaje, «Replica» y «GANADOR Replica» abren la réplica, el apodo del cierre (GLOCK, '
       'SOUL) y sin cierre gana el de más puntos (15/11/2026: FMS LATAM se cierra así)', str([x[3:7] for x in lk]))

    # 🏳️ FMS Ceuta (16/11/2026): los DF suman en su tabla (`df_cuenta`), nunca como batalla
    _dfs = []
    _ce = leer_liga('ceu-fms-ceuta', ms(
        '# ANA VS BETO', 'ANA DF', '# CARLA VS DANI Y BETO', 'CARLA 2 DF´S', '# DANI VS ANA', '3 pt DANI',
        '# BETO VS CARLA (NINGUNO VINO)', '+ 1PTO CADA UNO Y 40 PTB', '# ANA VS CARLA', 'ANA: 40\n\nCARLA: 30\n# +3 PUNTOS ANA'), {}, _dfs)
    _lk0 = []
    leer_liga('lkr-champions', ms('# ANA VS BETO', 'ANA DF'), {}, _lk0)
    ok([x[3:7] for x in _ce] == [['ANA', 'CARLA', 'ANA', 'directa']] and
       [(e[3], e[4]) for e in _dfs] == [('ANA', 3), ('CARLA', 6), ('DANI', 3), ('BETO', 1), ('CARLA', 1)] and
       [f[:4] for f in tabla(_ce, None, _dfs)] == [['CARLA', 1, 0, 7], ['ANA', 1, 1, 6], ['DANI', 0, 0, 3], ['BETO', 0, 0, 1]]
       and not _lk0,
       'Ceuta: «ANA DF» son 3 para Ana, «2 DF´S» son 6, «3 pt DANI» sin puntajes es un DF, «NINGUNO VINO» con «1 PTO '
       'CADA UNO» da 1 a cada uno; suman puntos y no batallas, y en una liga sin `df_cuenta` no suman nada',
       str(_dfs) + str(tabla(_ce, None, _dfs)))
    _al = con_alias([{'id': '1', 'content': '# ANDY VS ZIARKI\nANDY MC: 3\nandy: 5 / Andy mc 2\nZIARKIS 4'}],
                    {'ZIARKI': 'IVAN', 'ANDY': 'ANDY MC'})[0]['content']
    ok(_al == '# ANDY MC VS IVAN\nANDY MC: 3\nANDY MC: 5 / Andy mc 2\nZIARKIS 4' and
       con_alias([{'content': 'ANDY'}], None)[0]['content'] == 'ANDY' and
       not leer_liga('ceu-fms-ceuta', [{'id': '1556037547639967785', 't': '2026-10-03T20:17:00Z', 'content': '# ANA VS BETO'},
                                       {'id': '2', 't': '2026-10-03T20:20:00Z', 'content': 'ANA 10\nBETO 5\n# GANADOR: ANA'}]),
       'Ceuta: los apodos de la liga (Ziarki es Ivan, Andy es Andy MC; «Andy MC» no se vuelve «Andy MC MC» y «ZIARKIS» '
       'es otra palabra), sin `alias` no se toca nada, y la batalla que la liga anuló (`anular`) no cuenta', _al)
    # 🏟️ lo que cambió el staff de su servidor (16/11/2026): sobre lo leído, en orden, y sin tocar lo de entrada
    _lb = [['10', '2026-11-01T20:00:00Z', None, 'ANA', 'ZIARKI', '', '', ''],
           ['11', '2026-11-02T20:00:00Z', None, 'BETO', 'CARLA', 'BETO', 'directa', ''],
           ['12', '2026-11-03T20:00:00Z', None, 'ANA', 'BETO', 'ANA', 'directa', '']]
    _cs = [{'id': 1, 'tipo': 'nombre', 'dato': {'nombre': 'ZIARKI', 'es': 'IVAN'}},
           {'id': 2, 'tipo': 'ganador', 'dato': {'bat': '10', 'gana': 'IVAN', 'como': 'replica'}},
           {'id': 3, 'tipo': 'no_cuenta', 'dato': {'bat': '12'}},
           {'id': 4, 'tipo': 'cargar', 'dato': {'a': 'CARLA', 'b': 'DANI', 'gana': 'DANI', 'como': 'directa', 'dia': '2026-11-04'}},
           {'id': 5, 'tipo': 'ganador', 'dato': {'bat': '11', 'gana': 'DANI', 'como': 'directa'}},
           {'id': 6, 'tipo': 'df', 'dato': {'nombre': 'ANA', 'pts': 3, 'dia': '2026-11-05'}}]
    _ab, _ad = aplicar_cambios('ceu-fms-ceuta', _lb, [['s9', '2026-11-01T00:00:00Z', None, 'VIEJO', 3]], _cs)
    _al_ = aplicar_cambios('lkr-champions', _lb, [], _cs[5:])[1]
    ok([x[3:7] for x in _ab] == [['ANA', 'IVAN', 'IVAN', 'replica'], ['BETO', 'CARLA', 'BETO', 'directa'], ['CARLA', 'DANI', 'DANI', 'directa']]
       and _ab[2][0] == 's4' and [(e[3], e[4]) for e in _ad] == [('ANA', 3)] and not _al_ and _lb[0][4] == 'ZIARKI'
       and [f[:4] for f in tabla(_ab, None, _ad)] == [['ANA', 1, 0, 4], ['BETO', 1, 1, 3], ['DANI', 1, 1, 3], ['IVAN', 1, 1, 2],
                                                  ['CARLA', 2, 0, 0]],
       'el staff de la liga: un nombre suyo (Ziarki es Ivan), quién ganó, una que no cuenta, una cargada; un ganador que no es '
       'de esa batalla no hace nada; un DF sólo donde los DF cuentan; y lo leído no se toca', str(_ab) + str(_ad))
    # 🎮 el invitado, un nombre en UNA batalla y los puntos sueltos (18/11/2026: OG de invitado en FMH España, el «me
    # equivoqué, es Kusoh» de LKR, el punto de Under en Ceuta): en cualquier liga, sin DF
    _lb2 = [['20', '2026-09-12T16:44:13Z', None, 'CARLOSMO', 'OG', 'CARLOSMO', 'replica', ''],
            ['21', '2026-09-13T14:13:20Z', None, 'ORTIZ', 'SNX', 'ORTIZ', 'directa', ''],
            ['22', '2026-09-14T14:13:20Z', None, 'ORTIZ', 'OG', 'OG', 'directa', '']]
    _cs2 = [{'id': 7, 'tipo': 'invitado', 'dato': {'bat': '20', 'quien': 'OG'}},
            {'id': 8, 'tipo': 'lado', 'dato': {'bat': '21', 'de': 'SNX', 'es': 'KUSOH'}},
            {'id': 9, 'tipo': 'puntos', 'dato': {'nombre': 'ORTIZ', 'pts': -1, 'dia': '2026-09-20'}},
            {'id': 10, 'tipo': 'invitado', 'dato': {'quien': 'NADIE'}}]
    _ab2, _ad2 = aplicar_cambios('fmh-espana', _lb2, [], _cs2)
    _ab3 = aplicar_cambios('fmh-espana', _lb2, [], [{'id': 11, 'tipo': 'invitado', 'dato': {'quien': 'OG'}}])[0]
    ok(_ab2[0][7] == 'b' and _ab2[1][3:6] == ['ORTIZ', 'KUSOH', 'ORTIZ'] and _ab2[2][7] == '' and [x[7] for x in _ab3] == ['b', '', 'b']
       and [(e[3], e[4]) for e in _ad2] == [('ORTIZ', -1)] and _lb2[0][7] == '' and _lb2[1][4] == 'SNX',
       'el staff de la liga: el invitado (en una batalla o en todas las suyas) sale de la tabla y su rival cobra; «SNX era '
       'KUSOH» sólo en esa batalla; un punto de menos sin batalla, en una liga sin DF; lo leído no se toca',
       str(_ab2) + str(_ad2))
    # 🆔 un ID de Discord (suelto o como mención) es quien lo tiene en el padrón; uno que no es de nadie no se aplica
    _pid = [{'discord_id': '123456789012345678', 'raw': 'KUSOH'}]
    _ab4 = aplicar_cambios('fmh-espana', _lb2, [], [
        {'id': 12, 'tipo': 'lado', 'dato': {'bat': '21', 'de': 'SNX', 'es': '<@!123456789012345678>'}},
        {'id': 13, 'tipo': 'invitado', 'dato': {'quien': '999999999999999999'}}], _pid)[0]
    ok(_ab4[1][3:6] == ['ORTIZ', 'KUSOH', 'ORTIZ'] and [x[7] for x in _ab4] == ['', '', ''],
       'un cambio de liga con un ID de Discord: el ID es quien lo tiene en el padrón, y un ID de nadie no crea a nadie',
       str(_ab4))
    _t2 = {f[0]: f[1:4] for f in tabla(_ab2, None, _ad2)}
    ok(_t2 == {'ORTIZ': [2, 1, 2], 'CARLOSMO': [1, 1, 2], 'OG': [1, 1, 3], 'KUSOH': [1, 0, 0]},
       'y la tabla queda así: Ortiz 2 jugadas 1 ganada 3−1 puntos, Carlosmo cobra la réplica, OG sólo la que jugó de verdad', _t2)
    _enf = [{'id': '1', 't': '2026-11-14T21:06:00Z', 'content': '@everyone\nANA 🇪🇸 vs BETO 🇦🇷\n🔥 CARLA 🇪🇸 vs 1200 🇰🇷 🔥\n'
             'DANI 🇪🇸 vs CARLA MC 🇻🇪'}]
    _res = [{'id': '2', 't': '2026-11-15T17:56:00Z', 'content': '<@&9>\n# PRIMERA BATALLA DE LIGA'},
            {'id': '3', 't': '2026-11-16T20:23:00Z', 'content': '<@&9>\n# MAIN EVENT\nCarla 🇪🇸 +3 pt'},
            {'id': '4', 't': '2026-11-16T21:00:00Z', 'content': 'ANA +2 pts'}]
    _rs = resultados_sueltos('ceu-fms-ceuta', _res, _enf, [['0', '2026-11-15T16:00:00Z', None, 'BETO', 'ANA', 'BETO',
                                                          'directa', '']])
    ok([x[3:7] for x in _rs] == [['CARLA', '1200', 'CARLA', 'directa']],
       'Ceuta T2: el «+3 pt» del canal de resultados con el rival de la cartelera (el 🔥 si es el MAIN EVENT y el '
       'nombre está en dos cruces); sin «+N» no hay batalla, y la que ya leyó veredictos no se cuenta dos veces', str(_rs))

    # 🖼️ el flyer: un afiche, no un separador
    ok(es_flyer({'ct': 'image/jpeg', 'w': 1080, 'h': 1350}) and not es_flyer({'ct': 'image/jpeg', 'w': 1400, 'h': 200})
       and not es_flyer({'ct': 'image/png', 'w': 2172, 'h': 238}) and not es_flyer({'ct': 'image/gif', 'w': 500, 'h': 500}),
       'el flyer es un afiche: ni la línea separadora, ni un banner, ni un gif')
    ok(titulo_flyer('# <:FMHESP:1> STORMED<a:Bandera_espana:2> <:vs:3> JOSELIYO<a:Bandera_espana:2> <:FMHESP:1>\nUltima')
       == 'STORMED vs JOSELIYO' and titulo_flyer('# ONCEAVA BATALLA CONFIRMADA 🇻🇪 VS 🇦🇷 <@12> @everyone')
       == 'ONCEAVA BATALLA CONFIRMADA 🇻🇪 VS 🇦🇷', 'de qué es el flyer: la batalla, o el renglón sin menciones')
    sr = [{'id': '1', 't': '2026-10-11T21:57:00Z', 'content': '# <:snkLIGA:1> SNAKE LEAGUE GENERATIONS',
           'adj': [{'u': 'https://cdn/x.jpg', 'w': 1080, 'h': 1350, 'ct': 'image/jpeg'}]},
          {'id': '2', 't': '2026-10-11T21:58:00Z', 'content': '', 'adj': [{'u': 'https://cdn/s.jpg', 'w': 1400, 'h': 200,
                                                                            'ct': 'image/jpeg'}]}]
    fg, fn = flyer_de(LIGAS['snake-generations'], sr), flyer_de(LIGAS['snake-new-chapter'], sr)
    ok(fg and fg['id'] == '1' and fg['w'] == 1080 and fn is None,
       'en el canal compartido de Snake Rap, el afiche va a la liga de su emoji; el separador no es afiche', str(fg))
    ok(lados('# MARCOS VS MOTE RA <@1320135304916762695>')[:2] == ('MARCOS', 'MOTE RA'),
       'una mención en el título de la batalla no es parte del nombre')
    # 🟩 el cuadrado verde de FMS Ceuta no es un afiche; uno de fondo liso con letras, sí. Y los anotados se saltean
    from PIL import Image as _Im, ImageDraw as _Dr
    _liso = _Im.new('RGB', (1284, 1277), (115, 247, 75))
    _con = _liso.copy()
    _Dr.Draw(_con).rectangle((200, 500, 1100, 760), fill=(10, 10, 10))
    _ms = [{'id': '9', 't': 'a', 'content': 'x', 'adj': [{'ct': 'image/png', 'w': 900, 'h': 900, 'u': 'u9'}]},
           {'id': '8', 't': 'b', 'content': 'y', 'adj': [{'ct': 'image/png', 'w': 900, 'h': 900, 'u': 'u8'}]}]
    ok(es_liso(_liso) and not es_liso(_con) and flyer_de({}, _ms, {'8'})['id'] == '9'
       and [f['id'] for f in flyers_de({}, _ms, saltar={'8'})] == ['9'],
       'una imagen de un solo color no es un flyer, y la anotada en `lisos` no se vuelve a bajar')
    ok(_flyer_nuevo('x', {'id': '1', 't': 'a', 'src': 'https://cdn/x'}, {'id': '1', 'url': 'https://r2/1.webp'}, False)
       == {'id': '1', 'url': 'https://r2/1.webp'} and _flyer_nuevo('x', {'id': '2', 'src': 's'}, None, False) is None,
       'el mismo afiche no se vuelve a subir, y sin la copia en R2 no se guarda (el de Discord vence)')

    # 🗓️ la próxima fecha: lo que el anuncio DICE
    ahora = dt.datetime(2026, 10, 14, 23, 0, tzinfo=dt.timezone.utc)

    def px(lid, *textos, t='2026-10-14T17:53:00Z'):
        return proxima_de(LIGAS[lid], [{'id': str(9 + i), 't': t, 'content': x} for i, x in enumerate(textos)], ahora)
    p = px('fmh-espana', '# <:FMHESP:1> STORMED <:vs:3> JOSELIYO\nUltima Batalla de la Jornada 6 en Barcelona, '
                         'Nos vemos este Domingo 18 de Octubre!')
    ok(p == {'d': '2026-10-18', 't': '', 'j': 6, 'id': '9'}, '«nos vemos este Domingo 18 de Octubre»: el día, sin hora', str(p))
    p = px('fmh-espana', 'la jornada 6 se juega el 18 de octubre a las 21:00 🇪🇸')
    ok(p and p['t'] == '2026-10-18T19:00:00Z', 'con hora y bandera, el instante (21:00 de Madrid son las 19 UTC)', str(p))
    ok(px('fmh-carimex', '# YA PUEDEN HACER SUS BATALLAS,TIENEN PLAZO HASTA EL 24 DE OCTUBRE … JORNADA 8') is None,
       '«plazo hasta el 24» no es una fecha: es un límite')
    ok(px('fmh-tricolor', 'Tercera Batalla de la Jornada 4, nos vemos este 10 de Octubre!') is None,
       'una fecha que ya pasó no es la próxima')
    p = px('fmh-andes', '# JORNADA 4\n**CONTINUAMOS CON EL TOUR Y HOY LA SEDE ES LIMA**', t='2026-10-14T13:21:00Z')
    ok(p and p['d'] == '2026-10-14' and p['j'] == 4, '«HOY la sede…» con la jornada: hoy, en la hora de la liga', str(p))
    ok(px('fms-world-series', '# HOY PUEDO DESPUÉS DE LAS 6pm COLOMBIA 🇨🇴 O YA', '# LA JORNADA TERMINA EL JUEVES') is None,
       '«hoy puedo…» no habla de la fecha, y «termina el jueves» es un límite')
    p = px('snake-generations', '<:snkLIGA:1> JORNADA 5 <t:1792000000:F>')
    ok(p and p['t'] == dt.datetime.fromtimestamp(1792000000, dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
       'la marca de Discord <t:…> es el instante exacto', str(p))

    # 🏟️ lo que viaja: las fechas, el flyer, la próxima y la encuesta
    dd = {'t': 'x', 'ligas': {'fms-peru': {'n': 'FMS Perú', 'sv': 'DDF', 'jornada': 2, 'batallas': [
        ['1', '2026-10-06T18:00:00Z', 1, 'SOL', 'LSD', 'SOL', 'directa', ''],
        ['2', '2026-10-07T18:00:00Z', 1, 'NEXUS', 'PIPAS', 'PIPAS', 'replica', ''],
        ['3', '2026-10-13T18:00:00Z', 2, 'SOL', 'PIPAS', '', '', ''],
        ['4', '2026-10-14T03:00:00Z', None, 'LSD', 'NEXUS', 'LSD', 'directa', '']],
        'flyer': {'id': '77', 't': '2026-10-13T00:00:00Z', 'tit': 'SOL vs PIPAS'},
        'prox': {'d': '2026-10-18', 't': '', 'j': 2, 'id': '78'}},
        'fmh-andes': {'n': 'FMH Andes', 'sv': 'URBF', 'batallas': [['5', '2026-09-01T00:00:00Z', 1, 'A', 'B', 'A', 'directa', '']],
                      'flyer': {'id': '79', 't': '2026-09-01T00:00:00Z', 'tit': '', 'url': 'https://r2/ligas/x.webp', 'w': 720,
                                'h': 900}, 'prox': {'d': '2026-10-01', 't': '', 'j': None, 'id': '80'}}}}
    # sin las decisiones de verdad: una liga de esta prueba que Dlx dé por terminada en ✅ Decidir la pondría roja
    w = para_web(dd, claves={}, ps={}, ahora=ahora, resolver=lambda x: x, decis={})
    lp = [x for x in w['ligas'] if x['id'] == 'fms-peru'][0]
    la = [x for x in w['ligas'] if x['id'] == 'fmh-andes'][0]
    ok([(f['j'], f['d'], len(f['b'])) for f in lp['fechas']] == [(None, '2026-10-13', 1), (2, '2026-10-13', 1), (1, '2026-10-07', 2)]
       and [x[:4] for x in lp['fechas'][1]['b']] == [['SOL', 'PIPAS', '', '']],
       'las fechas: por jornada, o por el día en que se cerró (en Lima, el 14/10 03:00 UTC es el 13), la más nueva primero; '
       'la que no tiene cierre va sin ganador', str(lp['fechas']))
    ok('flyer' not in lp and la['flyer']['u'] == 'https://r2/ligas/x.webp' and la['flyer']['link'].endswith('/79'),
       'el flyer viaja sólo si está en R2, con el link a su mensaje')
    ok(lp['prox']['d'] == '2026-10-18' and lp['prox']['link'].endswith('/78') and 'prox' not in la,
       'la próxima fecha viaja si no pasó')
    ok(lp['vota'] == '2026-11-08T23:59:59Z' and la['vota'] == '2026-10-22T23:59:59Z',
       'la encuesta cierra 21 días después de la última fecha de la liga: la próxima anunciada o la última batalla',
       str((lp['vota'], la['vota'])))
    ok(vota([['1', '2026-09-01T00:00:00Z']]) == '2026-09-22T00:00:00Z' and vota([]) == '',
       'sin fecha anunciada, 21 días después de la última batalla; sin batallas, no hay encuesta')
    kv = para_kv(w)
    ok(kv['lista'][0] == {'id': 'fms-peru', 'hasta': '2026-11-08T23:59:59Z', 'op': [f[0] for f in lp['tabla']]}
       and kv['lista'][0]['op'] == ['SOL', 'LSD', 'PIPAS', 'NEXUS'] and len(kv['lista']) == 2,
       'lo que valida el Worker: las mismas opciones que la tabla de la página', str(kv))
    lob, det = separar(w)
    lo = {x['id']: x for x in lob['ligas']}
    ok('fechas' not in lo['fms-peru'] and 'flyer' not in lo['fmh-andes'] and lo['fmh-andes']['fl'] == 'https://r2/ligas/x.webp'
       and lo['fms-peru']['f0'] == {'j': None, 't': '2026-10-14T03:00:00Z', 'n': 1} and lo['fms-peru']['vota']
       and det['ligas']['fms-peru']['fechas'] == lp['fechas'] and det['ligas']['fmh-andes']['flyer'] == la['flyer']
       and para_kv(lob) == kv,
       'el lobby lleva lo del Inicio (la tabla, `fl`, `f0`, `vota`); las fechas y el flyer entero van aparte', str(lo['fms-peru']))

    # 🏆 el Salón de campeones y lo que publica el muro (16/10/2026)
    t9 = dt.datetime(2026, 10, 16, 12, tzinfo=dt.timezone.utc)
    dz = {'ligas': {'fzl': {'n': 'FZ League', 'sv': 'FRZ', 'batallas': [
        ['%d' % i, '2026-09-%02dT20:00:00Z' % (1 + i), i, 'CEKO', 'R%d' % i, 'CEKO', 'directa', ''] for i in range(1, 6)] + [
        ['9', '2026-09-08T20:00:00Z', 6, 'JUAS', 'R9', 'JUAS', 'replica', '']]}}}
    wz = para_web(dz, claves={'CEKO': 'ceko'}, ps={}, ahora=t9, resolver=lambda x: x, decis={})
    ok(ultima(dz['ligas']['fzl']['batallas']) == '2026-09-08'
       and [(L['id'], u) for L, u in terminadas(wz, {}, t9, desde='')] == [('fzl', '2026-09-08')]
       and not terminadas(wz, {}, t9, desde='2026-09-22T00:00:00'),
       'una liga parada hace más de tres semanas, sin fecha anunciada, se pregunta (una vez por cada parada); si paró '
       'antes del arranque de la temporada, no')
    dfin = {FIN: [{'liga': 'fzl', 'n': 'FZ League', 'sv': 'FRZ', 'ult': '2026-09-08', 'temporada': 'prueba',
                   'campeon': 'CEKO', 'podio': podio(['CEKO', 'JUAS', 'R1'], 'CEKO'), 't': '2026-10-16T12:00:00Z'}]}
    wf = para_web(dz, claves={'CEKO': 'ceko'}, ps={}, ahora=t9, resolver=lambda x: x, decis=dfin)
    ok(not terminadas(wf, dfin, t9, desde='') and wf['ligas'][0]['fin'] == {'c': 'CEKO', 'p': ['CEKO', 'JUAS', 'R1'], 'f': 'dlx'}
       and wf['salon'][0]['c'] == 'CEKO' and wf['salon'][0]['ks'] == {'CEKO': 'ceko'}
       and separar(wf)[0]['salon'] == wf['salon'],
       'con el campeón confirmado: no se vuelve a preguntar, la liga lo lleva (`fin`) y entra al Salón, que viaja en el lobby')
    ok(not terminadas(wz, {SIGUE: {'fzl': {'ult': '2026-09-08'}}}, t9, desde=''),
       '«todavía no terminó» no se vuelve a preguntar mientras no juegue y pare otra vez')
    ok(podio(['A', 'B', 'C', 'D'], 'C') == ['C', 'A', 'B'], 'el podio: el campeón y los dos primeros de la tabla que no son él')
    hz = hitos(dz, resolver=lambda x: x, ps={}, desde='')
    ok(not hitos(dz, resolver=lambda x: x, ps={}, desde='2026-09-22T00:00:00'),
       'lo que pasó antes del arranque de la temporada no se publica')
    inv = [h for h in hz if h['que'] == 'invicto']
    pun = [h for h in hz if h['que'] == 'punta']
    ok(len(inv) == 1 and inv[0]['quien'] == ['CEKO'] and inv[0]['t'] == '2026-09-06T20:00:00Z',
       'invicto: una vez, en la batalla de su quinta ganada sin perder', str(inv))
    ok([(h['quien'], h['t'][:10]) for h in pun] == [(['CEKO'], '2026-09-04')],
       'la punta: recién con 3 jugadas, sola, y se publica cuando cambia (no en cada fecha)', str(pun))
    # ⚠️ con `d={}`: sin eso lee las ligas de verdad, y desde que un servidor anunció un campeón (FMH España, 11/11/2026)
    # «nada confirmado» dejaba de dar vacío y el self-check se ponía rojo sin que nada estuviera mal
    ok(campeones_hitos(dfin, d={})[0]['que'] == 'campeon' and campeones_hitos({}, d={}) == [],
       'el campeón confirmado también se publica')
    _self_check_contra_si(ok)
    _self_check_pagina(ok)
    _self_check_temporadas(ok)
    _self_check_canales(ok)
    _self_check_alarma(ok)
    print('\n  %s\n' % ('todo ok' if not mal else '🔴 %d problema(s)' % mal))
    return 1 if mal else 0


def _self_check_alarma(ok):
    """🔕 La liga que no cierra (punto 43 de la auditoría del 19/11/2026), con las filas guardadas de verdad: las
    primeras de FMS World Series y los números de cada liga en la historia de `datos/ligas.json`."""
    utc = dt.timezone.utc

    def filas(pre, n, cerradas, dia0, dias=5):
        """`n` batallas de relleno, `cerradas` con ganador: los conteos de una liga de verdad sin copiar sus nombres."""
        return [['%s%d' % (pre, i), '2026-%s-%02dT20:00:00Z' % (dia0[:2], int(dia0[3:]) + i % dias), 1, 'A%d' % i,
                 'B%d' % i, 'A%d' % i if i < cerradas else '', 'directa' if i < cerradas else '', ''] for i in range(n)]

    # las cuatro primeras de FMS World Series (DDF, D2), como están guardadas: ninguna cerró nunca
    ws = [['1559713123630456983', '2026-10-13T23:43:06Z', 1, 'SNAKE', 'MATTHIAS', '', '', ''],
          ['1559717712996081685', '2026-10-14T00:01:20Z', 1, 'LEONAR T', 'ISMEL', '', '', ''],
          ['1560069385735897261', '2026-10-14T23:18:46Z', 1, 'LEONAR T', 'ADRIAGNER', '', '', ''],
          ['1560074292903940108', '2026-10-14T23:38:16Z', 1, 'CÁLIZ', 'MAJIZTRAL', '', '', '']]
    peru = filas('p', 40, 35, '10-06')                      # FMS Perú, el mismo lector y el mismo host: 35 de 40
    lg = {'fms-world-series': {'n': 'FMS World Series', 'sv': 'DDF', 'fam': 'D2'},
          'fms-peru': {'n': 'FMS Perú', 'sv': 'DDF', 'fam': 'D2'}}
    fams = {k: x['fam'] for k, x in lg.items()}
    # ⚠️ con su `cerrada` de verdad (revisión del 20/11/2026: datos/ligas.json la tiene desde el 12/11, y el caso de antes
    # no): la familia cuenta también las temporadas cerradas y los canales borrados, y FMS Perú sigue siendo la vara
    d = {'ligas': {'fms-world-series': {'batallas': ws},
                   'fms-peru': {'batallas': peru, 'cerrada': {'t': '2026-11-12T01:59:01Z', 'fuente': 'canales'}}}}
    a1 = dt.datetime(2026, 10, 17, 20, tzinfo=utc)
    a2 = dt.datetime(2026, 10, 17, 23, 30, tzinfo=utc)
    e1, e2 = cierres_por_liga(d, fams, a1, {}), cierres_por_liga(d, fams, a2, {})
    n1, m1 = alarmas(e1, {})
    n2, m2 = alarmas(e2, m1)
    e3 = cierres_por_liga(d, fams, dt.datetime(2026, 11, 20, tzinfo=utc), {})
    n3, m3 = alarmas(e3, m2)
    ok(n1 == [] and n2 == ['fms-world-series'] and m2['fms-world-series']['que'] == 'cero' and n3 == []
       and m3 == m2 and (e2['fms-world-series']['rc'], e2['fms-world-series']['rn']) == (35, 40)
       and (e3['fms-world-series']['rc'], e3['fms-world-series']['rn']) == (35, 40) and 'fms-peru' not in e3,
       'FMS World Series (DDF): suena el 17/10 a la noche, cuando ya hay 3 batallas de más de 3 días sin ningún cierre '
       '(a la tarde eran 2: la primera fecha todavía se podía estar votando), y no vuelve a sonar: el 20/11 sigue avisada',
       [n1, n2, n3, e2])
    # una que cerró ayer dice que el lector la entiende, aunque las viejas sigan pendientes
    d_ayer = {'ligas': {'x': {'batallas': ws[:3] + [['9', '2026-10-17T02:00:00Z', 1, 'C', 'D', 'C', 'directa', '']]}}}
    ok(que_falla(cierres_por_liga(d_ayer, {'x': 'D2'}, a2, {})['x']) == '',
       'una batalla que cerró ayer saca a la liga de «ninguna cerrada»: el lector entiende su cierre')
    # 🔁 y una liga que cerró su temporada no avisa; si arranca otra y tampoco cierra, vuelve a sonar
    d_cer = {'ligas': {'fms-world-series': {'batallas': ws, 'cerrada': {'t': '2026-11-01T12:00:00Z', 'fuente': 'canales'}},
                       'fms-peru': {'batallas': peru}}}
    e_cer = cierres_por_liga(d_cer, fams, dt.datetime(2026, 11, 2, tzinfo=utc), {})
    nueva = [[str(5000 + i), '2026-11-0%dT20:00:00Z' % (2 + i), 1, 'E%d' % i, 'F%d' % i, '', '', ''] for i in range(3)]
    d_nv = {'ligas': {'fms-world-series': dict(d_cer['ligas']['fms-world-series'], batallas=ws + nueva),
                      'fms-peru': {'batallas': peru}}}
    n_nv, _m = alarmas(cierres_por_liga(d_nv, fams, dt.datetime(2026, 11, 9, tzinfo=utc), {}), m2)
    ok('fms-world-series' not in e_cer and alarmas(e_cer, m2) == ([], {}) and n_nv == ['fms-world-series'],
       'una liga sin temporada abierta (DDF borró sus canales) no avisa y se olvida; la temporada que arranca después, '
       'si tampoco cierra, vuelve a sonar', [e_cer, n_nv])
    # y si su primera batalla se va (un título que `repasar()` saca, como la SUMATORIA del punto 42, o una que borra el
    # staff), sigue siendo la misma temporada y no vuelve a sonar
    d_sin1 = {'ligas': {'fms-world-series': {'batallas': ws[1:] + nueva}, 'fms-peru': {'batallas': peru}}}
    e_sin1 = cierres_por_liga(d_sin1, fams, dt.datetime(2026, 11, 20, tzinfo=utc), {})
    ok(e_sin1['fms-world-series']['desde'] != m2['fms-world-series']['desde'] and alarmas(e_sin1, m2)[0] == [],
       'lo avisado es de la temporada, no de su primera batalla: si ésa se va, World Series no vuelve a sonar', e_sin1)

    # 📉 LAS QUE CIERRAN POCO, con los números del 20/11/2026 que va a ver el ciclo (ya con `repasar()`, punto 42): FMH
    # Carimex 21 de 36 y FMH Tricolor 13 de 22 contra las otras FMH; FMH Under (16 de 22, el 96 % de su familia) está en
    # la media —hoy ni se evalúa: Dlx cerró su temporada el 19/10—, y FMS Plaza (LKR, 43 de 54, el 80 %, contra el 96 %
    # de las otras del lector K) cierra menos pero no tanto. ⚠️ Y el mínimo de 10 de cada lado (revisión del 20/11/2026):
    # Dimension Word Series 26 (DDF, lector K) cierra 2 de 3; con un mínimo de 3 sonaría, y nada se ponía rojo (las
    # otras del lector K van en 92 y 89 para que, con ésta, den las 95 y 91 de verdad)
    u = {'fmh-albiceleste': (23, 21), 'fmh-andes': (23, 23), 'fmh-carimex': (36, 21), 'fmh-tricolor': (22, 13),
         'fmh-under': (22, 16), 'fmh-espana': (46, 35), 'lkr-fms-plaza': (54, 43), 'lkr-otras': (92, 89),
         'ddf-dimension-word-series-26': (3, 2)}
    d_u = {'ligas': {k: {'batallas': filas(k[4:7], n, c, '10-01', 25)} for k, (n, c) in u.items()}}
    f_u = {k: 'K' if k.startswith(('lkr', 'ddf')) else 'U' for k in u}
    e_u = cierres_por_liga(d_u, f_u, dt.datetime(2026, 11, 20, tzinfo=utc), {})
    ok({k for k, e in e_u.items() if que_falla(e)} == {'fmh-carimex', 'fmh-tricolor'}
       and (e_u['fmh-carimex']['rc'], e_u['fmh-carimex']['rn']) == (108, 136)
       and (e_u['ddf-dimension-word-series-26']['c'], e_u['ddf-dimension-word-series-26']['n']) == (2, 3),
       'cierra muy por debajo de su familia: FMH Carimex (21 de 36 contra 108 de 136) y FMH Tricolor (13 de 22 contra '
       '116 de 150); FMH Under, FMS Plaza y Dimension Word Series 26 (2 de 3: muy pocas para comparar), no',
       {k: (e['c'], e['n'], e['rc'], e['rn']) for k, e in e_u.items()})
    # ⏸️ el borde, en la historia de `datos/ligas.json`: Carimex sonó el 13/10 (14 de 29 contra 50 de 79, el 76 % de su
    # familia), el 21/10 a la 01:58 subió al 80,2 % (20 de 36 contra 70 de 101) y a las 17:28 bajó al 79,8 % (contra 71
    # de 102). Sin el margen de `ALARMA_VUELVE` habría sonado otra vez a las 16 horas
    def e_(c, n, rc, rn, desde='2026-08-28T01:13:17Z'):
        return {'fam': 'U', 'desde': desde, 'n': n, 'c': c, 'cerradas': c, 'rn': rn, 'rc': rc}
    h1, mh = alarmas({'fmh-carimex': e_(14, 29, 50, 79)}, {})
    h2, mh = alarmas({'fmh-carimex': e_(20, 36, 70, 101)}, mh)
    h3, mh = alarmas({'fmh-carimex': e_(20, 36, 71, 102)}, mh)
    h4, mh2 = alarmas({'fmh-carimex': e_(33, 37, 108, 138)}, mh)
    h5, _mh = alarmas({'fmh-carimex': e_(21, 36, 108, 136)}, mh2)
    ok((h1, h2, h3) == (['fmh-carimex'], [], []) and h4 == [] and mh2 == {} and h5 == ['fmh-carimex'],
       'FMH Carimex suena una vez el 13/10 y no otra el 21/10 por cruzar el borde; si vuelve a cerrar como las demás FMH '
       'se olvida, y si vuelve a caer, suena', [h1, h2, h3, h4, mh2, h5])

    # 🧪 qué lector cerraría más, sobre los mensajes de hoy: se informa y no se cambia
    km = [{'id': str(3000 + i), 't': '2026-11-0%dT20:00:00Z' % (1 + i), 'content': x} for i, x in
          enumerate(['# ANA vs BETO', 'ANA 28 - BETO 25', 'GANADOR ANA', '# CARLA vs DANI', 'GANADOR DANI'])]
    L_ws = dict(lg['fms-world-series'])
    ln = linea_alarma('fms-world-series', L_ws, e2['fms-world-series'], km)
    ln0 = linea_alarma('fms-world-series', L_ws, e2['fms-world-series'], [])
    um = [{'id': '1', 't': '2026-10-02T20:00:00Z', 'content': '# ZIGNOS 🇩🇴 VS BENJIXO 🇺🇾'},
          {'id': '2', 't': '2026-10-02T21:00:00Z', 'content': '**ZIGNOS 🇩🇴 GANA DIRECTO, POR 9.5 PTS! +3**'}]
    ln_u = linea_alarma('fmh-carimex', {'n': 'FMH Carimex', 'sv': 'URBF', 'fam': 'U'}, e_u['fmh-carimex'], um)
    sd = [dict(m, content=m['content'] if '# ' in m['content'] else 'buenas noches') for m in km]
    ln1 = linea_alarma('fms-world-series', L_ws, e2['fms-world-series'], sd)
    ok(ln[0].startswith('🔕 **FMS World Series** (DDF) · 3 batallas desde el 13/10 y ninguna cerrada')
       and 'cerró 2 de 2' in ln[1] and 'cerró 0 de 2. Lo que no entendió: ' in ln1[1] and '(2)' in ln1[1]
       and 'no hay con qué ver' in ln0[1] and ln_u[0].startswith('📉 **FMH Carimex** (URBF) · cierra 21 de 36 (58 %)')
       and 'cerró 1 de 1' in ln_u[1],
       'el aviso dice cuántas cerró con lo que se leyó hoy y QUÉ no entendió de las otras; sin mensajes, que no hay con qué '
       'verlo', [ln, ln1, ln0, ln_u])

    # 📮 se anota como avisada sólo si salió, y sin --aplicar no sale
    mandados = []

    def mandar(ok_):
        return lambda titulo, lineas: mandados.append((titulo, lineas)) or ok_
    import contextlib
    with contextlib.redirect_stdout(io.StringIO()):
        r_mal = avisar_alarmas(d, {}, a2, {}, {}, True, lg, mandar(False))
        r_bien = avisar_alarmas(d, {}, a2, {}, {}, True, lg, mandar(True))
        n_env = len(mandados)
        r_seco = avisar_alarmas(d, {}, a2, {}, {}, False, lg, mandar(True))
    ok(r_mal == {} and list(r_bien) == ['fms-world-series'] and n_env == 2 and len(mandados) == 2
       and list(r_seco) == ['fms-world-series'] and mandados[-1][0] == '🏟️ Las ligas: una no cierra sus batallas',
       'si Discord no tomó el aviso no se anota (se vuelve a probar en la corrida siguiente); sin --aplicar no se manda',
       [r_mal, r_bien, len(mandados)])
    # 🔴 (revisión del 20/11/2026) varias a la vez: el título dice cuántas, y en tandas que entran enteras; se anota sólo la
    # liga cuyo aviso salió. Antes: «una no cierra» con tres, `lineas[:24]` (12 ligas) y todas anotadas igual
    _bl = [('l%02d' % i, ['🔕 **Liga %d** · ninguna cerrada' % i, '   🧪 hoy no leí nada']) for i in range(13)]
    env = []
    sal3 = _avisar_alarmas(_bl[:3], lambda t, ls: env.append((t, ls)) or True)
    env2 = []
    sal13 = _avisar_alarmas(_bl, lambda t, ls: env2.append((t, ls)) or len(env2) == 1)
    ok(sal3 == {'l00', 'l01', 'l02'} and len(env) == 1 and env[0][0] == '🏟️ Las ligas: 3 no cierran sus batallas'
       and len(env2) == 2 and len(env2[0][1]) == ALARMA_RENGLONES and env2[0][0] == '🏟️ Las ligas: 12 no cierran sus batallas'
       and env2[1][0] == '🏟️ Las ligas: una no cierra sus batallas' and sal13 == {'l%02d' % i for i in range(12)},
       'tres a la vez: «3 no cierran», en un aviso; trece: dos avisos que entran enteros, y si el segundo no sale, la '
       'decimotercera no queda anotada', [sal3, [x[0] for x in env2], sorted(sal13)])
    # … y `avisar_alarmas()` anota sólo esas: dos ligas que no cierran, un aviso por liga (con el tope en 2 renglones), y
    # el segundo no sale
    ws2 = [[x[0] + '2'] + x[1:] for x in ws]
    d2 = {'ligas': dict(d['ligas'], **{'fms-world-series-2': {'batallas': ws2}})}
    lg2 = dict(lg, **{'fms-world-series-2': {'n': 'FMS World Series 2', 'sv': 'DDF', 'fam': 'D2'}})
    envm = []
    _tope = globals()['ALARMA_RENGLONES']
    globals()['ALARMA_RENGLONES'] = 2
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            r_par = avisar_alarmas(d2, {}, a2, {}, {}, True, lg2, lambda t, ls: envm.append(t) or len(envm) == 1)
    finally:
        globals()['ALARMA_RENGLONES'] = _tope
    ok(len(envm) == 2 and list(r_par) == ['fms-world-series'],
       'con dos avisos y el segundo sin salir, queda anotada sólo la liga del primero', [envm, r_par])


def _self_check_contra_si(ok):
    """🪞 Una batalla de alguien contra sí mismo no suma (la auditoría de los lectores, punto 19, 19/11/2026). Con las
    batallas reales de FMS Perú (`datos/ligas.json`, 13/11): las 13 de CRIZJ, CRISZJ y PIPAS, y las seis de SOL que
    faltan para su fila. «CRIZJ vs PIPAS» (J3, 13/10, msg 1559695385902059541) es la que da CrisZJ contra CrisZJ."""
    import contextlib
    import tempfile
    print('\n  🪞 CrisZJ contra CrisZJ (FMS Perú, J3, 13/10)')
    fp = [['1557138200290529313', '2026-10-06T21:11:17Z', 1, 'CRIZJ', 'NEXUS', 'NEXUS', 'directa', ''],
          ['1557141675460137072', '2026-10-06T21:25:05Z', 1, 'LSD', 'PIPAS', 'LSD', 'directa', ''],
          ['1557151769702957208', '2026-10-06T22:05:12Z', 1, 'PIPAS', 'DREXX', 'DREXX', 'directa', ''],
          ['1557155534686134314', '2026-10-06T22:20:10Z', 1, 'CRIZJ', 'SILENCE', 'SILENCE', 'directa', ''],
          ['1557814887151833099', '2026-10-08T18:00:11Z', 2, 'CRISZJ', 'DOMINICK', 'CRISZJ', 'directa', ''],
          ['1557826883758858321', '2026-10-08T18:47:52Z', 2, 'PIPAS', 'NEXUS', 'PIPAS', 'directa', ''],
          ['1558287387149336587', '2026-10-10T01:17:44Z', 2, 'JEIXDER', 'PIPAS', 'JEIXDER', 'directa', ''],
          ['1558599598531022859', '2026-10-10T21:58:21Z', 3, 'DREXX', 'CRISZJ', 'CRISZJ', 'directa', ''],
          ['1558626659580649583', '2026-10-10T23:45:53Z', 3, 'DOMINICK', 'PIPAS', 'DOMINICK', 'directa', ''],
          ['1558924510663544924', '2026-10-11T19:29:26Z', 3, 'PIPAS', 'SOL', 'SOL', 'directa', ''],
          ['1559321821692694599', '2026-10-12T21:48:13Z', 3, 'FISICS', 'CRIZJ', 'CRIZJ', 'directa', ''],
          ['1559695385902059541', '2026-10-13T22:32:37Z', 3, 'CRIZJ', 'PIPAS', 'CRIZJ', 'directa', ''],
          ['1560026077584294039', '2026-10-14T20:26:40Z', 3, 'CRIZJ', 'LSD', 'LSD', 'directa', ''],
          ['1557084774512988264', '2026-10-06T17:38:59Z', 1, 'DREXX', 'SOL', 'SOL', 'directa', ''],
          ['1557562858374565893', '2026-10-08T01:18:43Z', 1, 'DOMINICK', 'SOL', 'SOL', 'directa', ''],
          ['1558299378295250956', '2026-10-10T02:05:23Z', 2, 'JEIXDER', 'SOL', 'JEIXDER', 'directa', ''],
          ['1558930621860946061', '2026-10-11T19:53:43Z', 3, 'SOL', 'LSD', 'SOL', 'replica', ''],
          ['1560413674991001724', '2026-10-15T22:06:51Z', 3, 'SOL', 'S1LENCE', 'SOL', 'directa', ''],
          ['1560460323192967269', '2026-10-16T01:12:13Z', 3, 'SOL', 'FISICS', '', '', '']]
    # el padrón de hoy: CRIZJ y CRISZJ son CrisZJ, y PIPAS también desde el 15/10 (el alias del #408)
    hoy = lambda n: {'crizj': 'CrisZJ', 'criszj': 'CrisZJ', 'pipas': 'CrisZJ'}.get(clave(n), n)  # noqa: E731
    sep = lambda n: {'crizj': 'CrisZJ', 'criszj': 'CrisZJ'}.get(clave(n), n)                     # noqa: E731
    antes = dict(CONTRA_SI)
    CONTRA_SI.clear()
    try:
        def fila(tb, n):
            return next((f[1:] for f in tb if f[0] == n), None)
        crudo = tabla(fp)
        ok(fila(crudo, 'CRIZJ') == [5, 2, 6] and fila(crudo, 'PIPAS') == [7, 1, 3] and not CONTRA_SI,
           'con los nombres como los escribe la liga son dos filas, y nadie pelea contra sí mismo', str(crudo))
        ok(fila(tabla(fp, sep), 'CrisZJ') == [7, 4, 12] and not CONTRA_SI,
           'sin el alias de Pipas, CrisZJ es 7/4/12 (lo que dice el informe si se separan)')
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            tbs = [tabla(fp, hoy) for _ in range(3)]
        tb = tbs[0]
        ok(fila(tb, 'CrisZJ') == [12, 4, 12],
           'con el alias, «CRIZJ vs PIPAS» no suma: CrisZJ 12/4/12, no 14/6/18 (dos jugadas, dos ganadas y 6 puntos de '
           'una batalla contra sí mismo)', str(fila(tb, 'CrisZJ')))
        ok([f[0] for f in tb].index('SOL') < [f[0] for f in tb].index('CrisZJ') and fila(tb, 'SOL') == [6, 5, 14],
           'y SOL (6/5/14) queda arriba de CrisZJ: el 3.º de FMS Perú ya no sale de esa batalla')
        ok(list(CONTRA_SI) == ['1559695385902059541'] and out.getvalue().count('🪞') == 1
           and '«CRIZJ» contra «PIPAS»' in out.getvalue() and '13/10' in out.getvalue(),
           'se avisa una sola vez, con la fecha y los dos nombres, aunque la tabla se arme tres veces', out.getvalue())
        # los duelos: el Ranking Duelos y el Win% (`rankings.duelos_de_ligas()` le pasa el padrón)
        # ⚠️ sin los beneficios de verdad (revisión del punto 19, 20/11/2026): si DDF perdiera `duelos` en `bot/tiers.py`,
        # esto se ponía rojo sin que nada estuviera mal
        import tiers as _TI
        _sin = _TI.sin
        _TI.sin = lambda *a, **k: set()
        try:
            with tempfile.TemporaryDirectory() as tmp:
                ruta = os.path.join(tmp, 'ligas.json')
                with io.open(ruta, 'w', encoding='utf-8') as f:
                    json.dump({'ligas': {'fms-peru': {'n': 'FMS Perú', 'sv': 'DDF', 'batallas': fp}}}, f, ensure_ascii=False)
                with contextlib.redirect_stdout(io.StringIO()):
                    du, du0 = duelos(ruta=ruta, ps={}, r=hoy), duelos(ruta=ruta, ps={})
                    _ts = sorted(x[0] for x in du0)
                    dh = duelos(ruta=ruta, ps={}, hasta=_ts[-1].isoformat()), duelos(ruta=ruta, ps={}, hasta='2027-01-01T05:00:00+00:00')
        finally:
            _TI.sin = _sin
        ok(len(du0) == 18 and len(du) == 17 and not [x for x in du if clave(x[1]) == clave(x[2])]
           and sum(1 for x in du if 'CrisZJ' in x[1:3]) == 12 and sum(1 for x in du if x[3] == 'CrisZJ') == 4,
           'en los duelos tampoco: 17 de 18, y CrisZJ 4 ganados de 12 en vez de 5 de 14', str(len(du)))
        ok(len(dh[0]) == sum(1 for t in _ts if t < _ts[-1]) and dh[1] == du0,
           '🏁 `hasta` deja afuera lo de ese instante en adelante, y con el cierre de la T1 no saca nada de octubre')
        # 📣 y la punta y el invicto del muro (`_hitos_de()`): cuatro ganadas y la de contra sí mismo no son cinco
        cuatro = [[str(i), '2026-10-0%dT20:00:00Z' % i, 1, 'CRISZJ', x, 'CRISZJ', 'directa', '']
                  for i, x in enumerate(('NEXUS', 'DOMINICK', 'DREXX', 'FISICS'), 1)]
        yo = [['5', '2026-10-05T20:00:00Z', 2, 'CRIZJ', 'PIPAS', 'CRIZJ', 'directa', '']]
        quinta = [['6', '2026-10-06T20:00:00Z', 2, 'CRISZJ', 'SOL', 'CRISZJ', 'directa', '']]
        with contextlib.redirect_stdout(io.StringIO()):
            h1 = [h for h in _hitos_de(cuatro + yo, hoy, {}) if h['que'] == 'invicto']
            h2 = [h for h in _hitos_de(cuatro + yo + quinta, hoy, {}) if h['que'] == 'invicto']
        ok(not h1 and [h['t'][:10] for h in h2] == ['2026-10-06'],
           'el invicto de cinco lo da la quinta ganada de verdad, no la batalla contra sí mismo', str(h1) + str(h2))
    finally:
        CONTRA_SI.clear()
        CONTRA_SI.update(antes)


def _self_check_temporadas(ok):
    """🏆 Las temporadas, el campeón que anuncia cada servidor y las ligas que el bot encuentra solo (11/11/2026)."""
    import tempfile
    L = dict(LIGAS['fmh-espana'])
    an, ver = L['an'], L['ver']
    nom = ['ORTIZ', 'CARLOSMO', 'JOSELIYO']
    t0 = '2026-08-28T00:00:00Z'

    def m(i, t, txt, canal):
        return {'id': str(i), 't': t, 'content': txt, 'canal': canal}
    # los dos renglones de verdad (11/11/2026)
    c1 = campeon_en(L, [m(10, '2026-11-11T14:57:31Z', '# <a:fuego_rojo:1>💍<:FMHESP:2> ORTIZ🇪🇸 CAMPEÓN<a:Trofeob:3>', an)],
                    nom, t0, 5)
    c2 = campeon_en(L, [m(11, '2026-11-11T12:04:24Z', '# <a:fuego_rojo:1>💍ORTIZ🇪🇸  CAMPEÓN DE FMH ESPAÑA<:FMHESP:2> T.5 2026💍',
                          ver)], nom, t0, 5)
    ok(bool(c1) and c1['c'] == 'ORTIZ' and c1['canal'] == an and bool(c2) and c2['c'] == 'ORTIZ' and c2['n'] == 5,
       'el campeón que anuncia su servidor: «ORTIZ CAMPEÓN» en sus anuncios, «ORTIZ CAMPEÓN DE FMH ESPAÑA T.5» en los '
       'veredictos', [c1, c2])
    trampas = [('# ¿QUE NECESITA ORTIZ PARA SER CAMPEÓN DE FMH ESPAÑA 🤔💍?', an),
               ('<@1>, el actual campeón nacional viene a defender su título de **FMH España**', an),
               ('ORTIZ, CAMPEÓN DE LA RED BULL CABRANA, JUEGA HOY EN FMH ESPAÑA', ver),
               ('ORTIZ CAMPEÓN', ver),
               ('Primera Batalla de la Jornada 7 en Segovia, ORTIZ el campeón de FMH España', an),
               ('ORTIZ CAMPEÓN DE FMH ESPAÑA T.4', ver),
               ('MATEO CAMPEÓN DE FMH ESPAÑA', ver),
               ('ORTIZ VA A SER CAMPEÓN DE FMH ESPAÑA', ver)]
    malas = [t for t, c in trampas if campeon_en(L, [m(20, '2026-11-10T00:00:00Z', t, c)], nom, t0, 5)]
    ok(not malas, 'y no lo es: una pregunta, «el actual campeón», otro título, el aliento de un jurado, una jornada, otra '
       'temporada, alguien que no está arriba, un «va a ser»', malas)
    ok(campeon_en(L, [m(30, '2026-08-20T00:00:00Z', '# ORTIZ CAMPEÓN DE FMH ESPAÑA', ver)], nom, t0) is None,
       'un anuncio de antes del arranque de esa temporada es de otra')
    ok(_nombra('LA FINAL DE HOY', 'AL') is False and _nombra('CAMPEÓN: MC KAN', 'MCKAN') and _nombra('ORTIZ🇪🇸 GANA', 'Ortiz'),
       'el nombre, por palabras enteras: «AL» no está en «FINAL», y «MC KAN» es «MCKAN»')
    ok(num_temporada('FMH ESPAÑA T.5 - TOLEDO J2') == 5 and num_temporada('TEMPORADA # 3') == 3
       and num_temporada('SEASON 2') == 2 and num_temporada('JORNADA 4') is None,
       'el número de la temporada: «T.5», «TEMPORADA # 3», «SEASON 2»; una jornada no')

    # 🏆 las temporadas: el campeón cierra la suya, el veredicto que llega tarde sigue en ella y la siguiente arranca de cero
    def b(i, dia, a, bb, g='', como='directa'):
        return [str(i), '2026-%sT20:00:00Z' % dia, None, a, bb, g, como if g else '', '']
    bs = [b(1, '10-01', 'A', 'B', 'A'), b(2, '10-02', 'C', 'D', 'C'), b(3, '10-03', 'A', 'C', 'A'),
          b(4, '10-06', 'B', 'D', 'B'), b(5, '10-20', 'E', 'F', 'E'), b(6, '10-21', 'A', 'E', '')]
    anuncio = {'t': '2026-10-05T12:00:00Z', 'c': 'A', 'p': ['A', 'B', 'C'], 'fuente': 'anuncio', 'n': 5, 'msg': '9',
               'ult': '2026-10-06', 'desde': bs[0][1]}
    ts = temporadas(bs, [anuncio])
    ok([[x[0] for x in t['bats']] for t in ts] == [['1', '2', '3', '4'], ['5', '6']] and ts[0]['c'] == 'A'
       and ts[0]['n'] == 5 and not ts[1]['hasta'],
       'las temporadas: el campeón cierra la suya; el veredicto que llega tarde entre dos de su tabla sigue en ella, y la '
       'siguiente arranca de cero', [[x[0] for x in t['bats']] for t in ts])
    ts2 = temporadas(bs[:4], [{'t': '2026-10-05T12:00:00Z', 'c': '', 'fuente': 'canales'},
                              {'t': '2026-10-06T23:59:59Z', 'c': 'B', 'p': ['B'], 'fuente': 'dlx'}])
    ts3 = temporadas(bs[:4], [anuncio, {'t': '2026-10-06T23:59:59Z', 'c': 'B', 'p': ['B'], 'fuente': 'dlx'}])
    ok(len(ts2) == 1 and ts2[0]['c'] == 'B' and len(ts3) == 1 and ts3[0]['c'] == 'B' and ts3[0]['fuente'] == 'dlx',
       'dos cierres seguidos no arman una temporada vacía: queda el que trae campeón, y si los dos, el de Dlx',
       [(t['c'], t['fuente']) for t in ts2 + ts3])
    ok(actual_de(temporadas(bs[:4] + [b(7, '10-20', 'E', 'F')], [anuncio]))['c'] == 'A',
       'la que terminó se sigue viendo hasta el primer resultado de la siguiente')
    ts4 = temporadas(bs, cierres_de('fmh-espana', {'temps': [anuncio]}, {NO_ANUNCIO: ['9']}))
    ok(len(ts4) == 1 and not ts4[0]['hasta']
       and not campeones({NO_ANUNCIO: ['9']}, {'ligas': {'fmh-espana': {'n': 'X', 'sv': 'URBF', 'batallas': bs[:4],
                                                                        'temps': [anuncio]}}}, lambda x: x, {}, desde=''),
       'un anuncio leído mal se anula con su id en `ligas_anuncio_no`: no cierra nada ni entra al Salón')

    # 🖥️ la página: la de ahora, y la que terminó en «Ligas completadas», con sus cartas aparte
    ahora = dt.datetime(2026, 10, 22, tzinfo=dt.timezone.utc)
    d1 = {'ligas': {'fmh-espana': {'n': 'FMH España', 'sv': 'URBF', 'batallas': bs, 'temps': [anuncio], 'tn': 6,
                                   'tn_desde': bs[4][1]}}}
    w = para_web(d1, claves={}, ps={}, ahora=ahora, resolver=lambda x: x, decis={})
    y, cid = w['ligas'][0], 'fmh-espana~2026-10-01'
    ok(y['id'] == 'fmh-espana' and y['bat'] == 1 and y['lt'] == 6 and 'fin' not in y
       and y['temps'] == [{'id': cid, 'lt': 5, 'c': 'A', 'd': '2026-10-01', 'h': '2026-10-05'}]
       and [(c['id'], c['fin']['c'], c['bat'], c['liga']) for c in w['completadas']] == [(cid, 'A', 4, 'fmh-espana')]
       and w['salon'][0]['c'] == 'A' and w['salon'][0].get('lt') == 5,
       'en la página, la temporada de ahora (`lt`), las de antes en `temps` y enteras en `completadas`, y su campeón en el '
       'Salón', str((y.get('temps'), w.get('completadas', [{}])[0].get('id'), w.get('salon'))))
    lob, det = separar(w)
    ok(det['comp'][cid]['tabla'][0][0] == 'A' and det['ligas']['fmh-espana']['temps'] and 'temps' not in lob['ligas'][0],
       'las terminadas y la lista de temporadas viajan en el detalle, no en el lobby')
    d2 = {'ligas': {'fmh-espana': {'n': 'FMH España', 'sv': 'URBF', 'batallas': bs[:4], 'temps': [anuncio], 'tn': 5,
                                   'tn_desde': bs[0][1]}}}
    a2 = dt.datetime(2026, 10, 8, tzinfo=dt.timezone.utc)
    w2 = para_web(d2, claves={}, ps={}, ahora=a2, resolver=lambda x: x, decis={})
    y2 = w2['ligas'][0]
    ok(y2['fin'] == {'c': 'A', 'p': ['A', 'B', 'C'], 'f': 'anuncio'} and y2['vota'] == '2026-10-05T12:00:00Z'
       and y2.get('lt') == 5 and 'completadas' not in w2 and not terminadas(w2, {}, a2, desde=''),
       'la que acaba de terminar se ve con su campeón y su podio, la encuesta cerró al terminar (y se sigue viendo) y no se '
       'le pregunta a Dlx', str(y2.get('fin')))
    d3 = {'ligas': {'fms-titans': {'n': 'FMS Titans', 'sv': 'DDF', 'batallas': bs[:4],
                                   'cerrada': {'t': '2026-10-08T00:00:00Z', 'fuente': 'canales'}}}}
    a3 = dt.datetime(2026, 10, 9, tzinfo=dt.timezone.utc)
    w3 = para_web(d3, claves={}, ps={}, ahora=a3, resolver=lambda x: x, decis={})
    ok(w3['ligas'][0]['cerrada'] == '2026-10-08T00:00:00Z' and 'fin' not in w3['ligas'][0]
       and [(x['id'], u) for x, u in terminadas(w3, {}, a3, desde='')] == [('fms-titans', '2026-10-06')],
       'sin canales: terminó, y se le pregunta a Dlx quién la ganó ya, sin esperar las tres semanas')
    dfin = {FIN: [{'liga': 'fmh-espana', 'n': 'FMH España', 'sv': 'URBF', 'ult': '2026-10-06', 'campeon': 'B',
                   'podio': ['B', 'A', 'C'], 't': '2026-10-09T00:00:00Z'}]}
    cp = campeones(dfin, d2, lambda x: x, {}, desde='')
    ok(len(cp) == 1 and cp[0]['campeon'] == 'B' and cp[0]['fuente'] == 'dlx',
       'si Dlx contestó la misma parada que anunció su servidor, una sola fila: la de Dlx', cp)
    ok(not campeones({}, d2, lambda x: x, {}, desde='2026-11-01T00:00:00')
       and campeones({}, {'ligas': {'fzl': {'n': 'FZ League', 'sv': 'FRZ', 'batallas': [], 'temps': [dict(anuncio, c='CEKO')]}}},
                     lambda x: x, {}, desde='')[0]['podio'] == ['A', 'B', 'C'],
       'lo que terminó antes del arranque de la Liga Global no da insignias; la anunciada que se quedó sin batallas (FZ '
       'League reemplaza la temporada) sale con el podio guardado')
    ok(tabla_temporada('fmh-espana', '2026-10-06', d=d1, resolver=lambda x: x, ps={}, decis={})[:2] == ['A', 'B']
       and tabla_temporada('fmh-espana', '2026-10-20', d=d1, resolver=lambda x: x, ps={}, decis={}) == ['E', 'F'],
       'el podio que pregunta ✅ Decidir sale de la tabla de ESA temporada')

    # 🆕 las ligas nuevas: qué categoría es una liga, quién la lee y qué entra
    lst = [{'id': '100', 'type': 4, 'name': '𝑫𝑰𝑴𝑬𝑵𝑺𝑰𝑶𝑵 𝑾𝑶𝑹𝑫 𝑺𝑬𝑹𝑰𝑬𝑺 𝟐𝟔 🌌'},
           {'id': '101', 'type': 0, 'parent_id': '100', 'name': '📢・noticias', 'position': 1},
           {'id': '102', 'type': 0, 'parent_id': '100', 'name': '⚖️・veredictos', 'position': 2},
           {'id': '103', 'type': 0, 'parent_id': '100', 'name': '🗓️・jornadas', 'position': 3},
           {'id': '200', 'type': 4, 'name': 'FMS INTERNACIONAL'},
           {'id': '201', 'type': 0, 'parent_id': '200', 'name': 'veredictos'},
           {'id': '202', 'type': 0, 'parent_id': '200', 'name': 'llaves'},
           {'id': '203', 'type': 0, 'parent_id': '200', 'name': 'tabla'},
           {'id': '300', 'type': 4, 'name': 'Torneos y Eventos'},
           {'id': '301', 'type': 0, 'parent_id': '300', 'name': 'resultados'},
           {'id': '302', 'type': 0, 'parent_id': '300', 'name': 'fechas'},
           {'id': '400', 'type': 4, 'name': 'LIGA VACÍA'},
           {'id': '500', 'type': 4, 'name': 'FMS TITANS'},
           {'id': '501', 'type': 0, 'parent_id': '500', 'name': 'veredictos'},
           {'id': '502', 'type': 0, 'parent_id': '500', 'name': 'tabla'}]
    conocidas = {'x': {'sv': 'DDF', 'ver': '501', 'cc': 'PE'}}
    cs = candidatas('DDF', lst, conocidas)
    ok([(c['cat'], c['n'], c['ver'], c['an'], c['tabla'], c['cc']) for c in cs] == [('100', 'Dimension Word Series 26', '102',
                                                                                    '101', '', 'PE')],
       'una liga nueva: veredictos, algo de liga y su nombre (en letras de fantasía); un torneo con llaves no, unos '
       '«Torneos y Eventos» no, una categoría vacía no, y la de una liga que ya está tampoco', cs)
    # 🏟️ las que el servidor eligió en su /setup (21/11/2026): sin mirar los nombres, pero con categoría propia
    lst2 = lst + [{'id': '600', 'type': 4, 'name': 'Los Domingos 🎤'},
                  {'id': '601', 'type': 0, 'parent_id': '600', 'name': 'batallas', 'position': 1},
                  {'id': '602', 'type': 0, 'parent_id': '600', 'name': 'posiciones', 'position': 2},
                  {'id': '603', 'type': 0, 'parent_id': '600', 'name': 'avisos', 'position': 3},
                  {'id': '700', 'type': 0, 'name': 'resultados-sueltos'},
                  {'id': '800', 'type': 4, 'name': 'Comunidad'},
                  {'id': '801', 'type': 0, 'parent_id': '800', 'name': 'resultados'},
                  {'id': '802', 'type': 0, 'parent_id': '800', 'name': 'anuncios-de-eventos'}]
    ce = candidatas('DDF', lst2, conocidas, elegidos=['601', '700', '201', '102', '501', '801', '999'], eventos=['802'])
    cd = {c['cat']: c for c in ce}
    ok(set(cd) == {'100', '600'} and cd['600']['ver'] == '601' and cd['600']['an'] == '603' and cd['600'].get('setup')
       and cd['600']['n'] == nombre_liga('Los Domingos 🎤') and cd['100']['ver'] == '102' and cd['100'].get('setup'),
       'las ligas del /setup: entra la categoría aunque no se llame «liga», con el canal elegido de resultados; no la de un '
       'canal sin categoría, la de los eventos (con llaves, o con un canal de eventos del /setup), una que ya se lee ni un '
       'canal que no existe', [(c['cat'], c['ver'], c['an']) for c in ce])
    ok(ligas_del_setup({'DDF': {'confirmado': True, 'canales_setup': {'lg': ['1700000000000000102', 'x'], 'an': '1700000000000000201',
                                                                      'll': ['1700000000000000202']}},
                        'NO': {'confirmado': False, 'canales_setup': {'lg': ['1700000000000000103']}}})
       == {'DDF': {'lg': ['1700000000000000102'], 'ev': ['1700000000000000201', '1700000000000000202']}},
       'de `datos/servidores.json`: las de los confirmados, con los canales de sus eventos aparte')
    km = [{'id': str(3000 + i), 't': '2026-11-0%dT20:00:00Z' % (1 + i), 'content': x} for i, x in
          enumerate(['# ANA vs BETO', 'ANA 28 - BETO 25', 'GANADOR ANA', '# CARLA vs DANI', 'GANADOR DANI'])]
    mz = [{'id': str(i), 't': '2026-10-02T2%d:00:00Z' % i, 'content': c} for i, c in enumerate(
        ['# ANA 🇦🇷 VS BETO 🇨🇱', 'ANA +3\nBETO +0', '# CAMI 🇦🇷 VS DANI 🇨🇱\n**CAMI VENCE A DANI DIRECTO**'])]
    n_g, f_g = elegir_lector(mz)
    lg_g = _sumar_nuevas({}, {'nuevas': {'g': {'fam': 'G', 'ver': '1', 'n': 'G', 'sv': 'X'}}})
    ok(f_g == 'G' and max(v for k, v in n_g.items() if k != 'G') < 2 and 'g' in lg_g,
       'una liga nueva que mezcla dos formatos la lee el lector general: ninguno solo llegaba', n_g)
    f16 = {'%d-0' % i: ['%d-0' % i, '2026-09-%02dT10:00:00Z' % i, i, 'ANA', 'BETO', 'ANA', 'directa', ''] for i in range(1, 5)}
    f17 = [['30-0', '2026-11-22T03:00:00Z', 1, 'ANA', 'CAMI', 'CAMI', 'directa', '']]
    q1, c1 = _temporada_nueva(f16, f17)
    q2, c2 = _temporada_nueva(dict(f16, **{f17[0][0]: f17[0], 'vieja-0': ['vieja-0', '2026-11-22T02:00:00Z', 1, 'ANA', 'X', 'X', '', '']}), f17)
    q3, c3 = _temporada_nueva(f16, [f16['1-0'], f16['2-0']])
    ts_f = temporadas(sorted(list(q1.values()) + f17, key=lambda b: b[1]), cierres_de('f', {'cortes': [c1]}, {}))
    ok(len(q1) == 4 and c1['msg'] == '30' and set(q2) == set(f16) and not c2 and not q3 and not c3 and [len(t['bats']) for t in ts_f] == [4, 1],
       'la FZ League arranca la 17 y la 16 se queda, separada; releer la misma no la duplica ni la corta', [q2.keys(), c2, q3, c3])
    n_k, fam = elegir_lector(km, 'K')
    ok(fam == 'K' and n_k['K'] == 2 and elegir_lector(km[:3], 'K')[1] == '',
       'el lector de una liga nueva es el que cierra más batallas; con una sola no alcanza', n_k)
    hb = [b(1, '09-01', 'A', 'B', 'A'), b(2, '09-05', 'C', 'D', 'C'), b(3, '10-20', 'E', 'F', 'E'), b(4, '10-22', 'G', 'H')]
    ok([x[0] for x in _desde_el_hueco(hb)] == ['3', '4'] and len(_desde_el_hueco(hb[:2])) == 2,
       'la primera lectura de una liga nueva empieza después de su último parón de más de tres semanas')
    a4 = dt.datetime(2026, 11, 11, tzinfo=dt.timezone.utc)
    nv = descubrir(None, {'DDF': {'g': '1', 'lst': lst}}, {'vieja': {'sv': 'DDF', 'ver': '999', 'fam': ''},
                                                          'leida': {'sv': 'DDF', 'ver': '998', 'fam': 'K'}}, a4, elegidas={})
    nueva = [v for v in nv.values() if v.get('cat') == '100']
    ok(len(nueva) == 1 and nueva[0]['fam'] == '' and nueva[0]['auto'] and nueva[0]['n'] == 'Dimension Word Series 26'
       and 'vieja' not in nv and 'leida' in nv,
       'lo que se encuentra se guarda sin lector hasta probarlo; la que nunca se leyó y ya no está, se va', sorted(nv))
    # ⏸️ la que espera su lector propio (`ligas_esperan`, 15/11/2026: FMS Ceuta) no entra, ni nueva ni guardada de antes
    nq = descubrir(None, {'DDF': {'g': '1', 'lst': lst}}, {'antes': {'sv': 'DDF', 'cat': '100', 'ver': '5', 'fam': 'K'}},
                   a4, quietas={'DDF': {'100'}}, elegidas={})
    ok(not [v for v in nq.values() if v.get('cat') == '100'],
       'una liga en `ligas_esperan` no entra aunque un lector la lea, ni la que ya estaba guardada', sorted(nq))
    lg = {'x': {'n': 'X', 'sv': 'DDF', 'fam': 'K', 'ver': '1'}}
    _sumar_nuevas(lg, {'nuevas': {'x': {'fam': 'K', 'ver': '9'}, 'n1': {'n': 'N', 'sv': 'DDF', 'fam': 'K', 'ver': '2'},
                                  'n2': {'n': 'M', 'sv': 'DDF', 'fam': '', 'ver': '3'}}})
    ok(set(lg) == {'x', 'n1'} and lg['x']['ver'] == '1', 'a `LIGAS` entran las nuevas que ya se leen; las de arriba mandan')
    # 📜 el lector de FFS (familia FF, 11/11/2026), con renglones de verdad de sus cinco ligas
    def mf(*textos):
        return [{'id': str(5000 + i), 't': '2026-04-0%dT20:00:00Z' % (1 + i % 9), 'content': x} for i, x in enumerate(textos)]
    ff = _ff(mf(
        '# PCYKA 🇦🇷 VS FRANCISCOPRRR 🇦🇷\n**PCYKA VENCE A FRANCISCOPRRR DIRECTO**\n**JURADOS**\n**34.5 PTB - BOCAMIO - 32.5 PTB**\n'
        '**PTB TOTAL PCYKA : 172.5**\nPTB TOTAL FRANCISCOPRRR : 162.5\n@everyone <@&1427829282566311967>',
        '# ZETRYCO 🇨🇱 VS NUMBER 🇺🇾\n**ZETRYCO VENCE A NUMBER DESPUES DE DOS REPLICAS**\n**JURADOS**\n**42 PTB - BOCAMIO - 41 PTB**',
        '# PCYKA 🇦🇷 VS VIZE 🇦🇷\n**PCYKA VENCE A VIZE X DEFAULT**\n**JURADOS**\n**30 PTB - BOCAMIO - 20 PTB**',
        '# HUMILDA🇨🇴 VS ELITE🇨🇱\n**HUMILDA VENCE A ELITE EN REPLICA (POR DEFAULT)**\n**JURADOS**\n**140 PTB - DEFAULT - 140 PTB**',
        '# GP 🇻🇪🎮 VS SALMON 🇨🇱\n**GP VENCE A LUZ DIRECTO**',
        '# RICARDFLEX🇪🇨 VS SNE🇨🇴\n**RICARD LE GANÓ DIRECTA A SNE**',
        '# ALVIN🇦🇷 VS JUNIOR🇪🇸🎮\n**JUNIOR LE GANA A ALVIN DIRECTA**\n**JURADOS**\n**33.5 PTB - BOCAMIO - 31 PTB**\n'
        '**PTB TOTAL JUNIOR: 185 PTB**\nPTB TOTAL ALVIN: 155 PTB',
        '# SNOW VS CAMILA\n**SNOW VENCE A CAMILA**',
        '# SKILER VS PROSU EX\n**PROSU VENCE A SKILER EN REPICA**',
        '# BELGAN 🇨🇱 VS JOBAINS 🇨🇱 (EXHIBICIÓN)\n**BELGAN VENCE A JOBAINS DIRECTO**',
        '# DEFAULTS +0 - +3 (30-32)\n## VARGAS🇨🇴 VENCE CINEXFILO🇻🇪\n## FEAR🇨🇴 VENCE A NFK🇨🇴'))
    res = [(x['a'], x['b'], x['gana'], x['como'], bool(x.get('df')), x.get('ea'), x.get('eb'), x.get('ptbv')) for x in ff]
    ok(res == [('PCYKA', 'FRANCISCOPRRR', 'PCYKA', 'directa', False, False, False, (34.5, 32.5)),
               ('ZETRYCO', 'NUMBER', 'ZETRYCO', 'replica', False, False, False, (42.0, 41.0)),
               ('PCYKA', 'VIZE', '', '', True, False, False, (30.0, 20.0)),
               ('HUMILDA', 'ELITE', '', '', True, False, False, (140.0, 140.0)),
               ('GP', 'SALMON', 'GP', 'directa', False, True, False, None),
               ('RICARDFLEX', 'SNE', 'RICARDFLEX', 'directa', False, False, False, None),
               ('ALVIN', 'JUNIOR', 'JUNIOR', 'directa', False, False, True, (31.0, 33.5)),
               ('SNOW', 'CAMILA', '', '', False, False, False, None),
               ('SKILER', 'PROSU', 'PROSU', 'replica', False, False, True, None)],
       'FFS: directo, dos réplicas, el default no es batalla, el cierre que nombra mal al que perdió, el apodo («RICARD»), '
       '«le ganó», el PTB del jurado dado vuelta por el TOTAL, sin «directo» ni «réplica» queda pendiente, el «EX» de 2025 '
       'es el invitado; la exhibición y la lista de defaults no son batallas', res)
    ok(elegir_lector(mf(*(['# A%d VS B%d\n**A%d VENCE A B%d DIRECTO**' % (i, i, i, i) for i in range(3)])))[1] == 'FF',
       'y una liga nueva que escribe así se lee con FF')
    with tempfile.TemporaryDirectory() as tmp:
        ruta = os.path.join(tmp, 'servidores.json')
        with io.open(ruta, 'w', encoding='utf-8') as f:
            json.dump({'servidores': {'DDF': {'categorias_fuera': {'ids': ['1']}}}}, f)
        p1 = marcar_fuera({'a': {'sv': 'DDF', 'cat': '100', 'fam': 'K'}, 'b': {'sv': 'DDF', 'cat': '200', 'fam': ''}}, ruta)
        p2 = marcar_fuera({'a': {'sv': 'DDF', 'cat': '100', 'fam': 'K'}}, ruta)
        with io.open(ruta, encoding='utf-8') as f:
            ids = json.load(f)['servidores']['DDF']['categorias_fuera']['ids']
    ok(p1 == ['a'] and p2 == [] and ids == ['1', '100'],
       'la categoría de la liga nueva sale de los eventos: sólo la que ya se lee, y una vez', ids)


def _self_check_canales(ok):
    """♻️ Lo que se encontró leyendo los ocho servidores con liga, canal por canal (25/12/2026)."""
    ok(num_temporada('UFL Carimex C1') == 1 and num_temporada('# CICLO 2') == 2 and num_temporada('CICLO 17 · TEMPORADA 9') == 9,
       'un ciclo es una temporada, y si dice las dos manda la temporada')
    ok(num_actual({'vre': r'FZ\s*LEAGUE'}, [{'t': '1', 'content': 'FZ LEAGUE CICLO 17'}, {'t': '2', 'content': 'FZ LEAGUE T16'}]) == 16,
       'el número del ciclo no tapa el de la temporada')

    def ch(i, n, p='', ty=0):
        return {'id': str(i), 'name': n, 'type': ty, 'parent_id': str(p) if p else None, 'position': i}
    lst = [ch(1, 'FMS KRONO🏟️', ty=4), ch(11, 'anuncios🎤', 1), ch(12, 'tabla🏆', 1), ch(13, 'line-up🏟️', 1), ch(14, 'veredicto⚔️', 1),
           ch(2, 'MULTIVERS', ty=4), ch(21, '⚔️line-up', 2), ch(22, 'veredictos', 2),
           ch(3, '5 VIDAS', ty=4), ch(31, 'veredictos', 3), ch(32, 'vidas', 3),
           ch(4, 'La Liga (LFV)💢', ty=4), ch(41, 'tabla', 4), ch(42, 'veredictos', 4)]
    con = {'vieja-espana': {'sv': 'LKR', 'ver': '999', 'an': '11', 'tabla': '12'},
           'argentina': {'sv': 'LKR', 'ver': '42', 'tabla': '41', 'cat': '4', 'reciclada': 'x'}}
    ok({c['cat'] for c in candidatas('LKR', lst, con)} == {'1', '2', '4'},
       'una liga nueva en los canales de otra que terminó, y la que sólo muestra su plantel, se encuentran; 5 VIDAS no es liga')

    class R:
        def __init__(self, c):
            self.status_code = c

    class S:
        def __init__(self, c):
            self.c = c

        def get(self, *_a, **_k):
            return R(self.c)
    base = lambda: {'x': {'sv': 'LKR', 'cat': '4', 'n': 'FMS Argentina', 'ver': '42', 'vre': 'ARG', 'cc': 'AR'}}  # noqa: E731
    mp = {'LKR': {'lst': lst}}
    a, b, c = base(), base(), base()
    _renombradas(S(200), mp, a, {'x': '7'}, 'hoy')
    _renombradas(S(404), mp, b, {'x': '7'}, 'hoy')
    _renombradas(S(500), mp, c, {'x': '7'}, 'hoy')
    ok(a['x']['n'] == 'La Liga LFV' and not a['x'].get('reciclada') and b['x'].get('reciclada') == 'hoy' and c == base(),
       'con sus batallas ahí, la categoría renombrada es la misma liga; vaciada, es otra; sin respuesta, no se toca', (a, b, c))
    u = ubicar({'ver': '14', 'an': '', 'tabla': ''}, lst)
    ok(u['tabla'] == '12' and u['mas'] == ['11'], 'la tabla y los anuncios que nadie escribió se buscan en su categoría', u)

    # 📢 el campeón sin nombre en el título
    q = {'664288438563897354': 'giansito', '1494178897908990136': 'Mosquitrap 🦟'}
    L = {'vre': r'FDS\s*PER[UÚ]', 'ver': 'v', 'an': 'f', 'mas': ['g']}
    m = {'id': '9', 't': '2026-12-20T02:37:00Z', 'canal': 'g', 'content': '# 🏆 TENEMOS CAMPEÓN DE LA FDS PERÚ\n\n¡Después de 9 jornadas largas, '
                                                                          '<@664288438563897354> 🇵🇪 se consagró!\n<@77>'}
    x = campeon_en(L, [m], ['Giansito', 'SOL', 'Artezzy'], quien=lambda i: q.get(i, ''))
    ok(x and x['c'] == 'Giansito', 'el campeón mencionado dos renglones más abajo (FDS Perú)', x)
    ok(campeon_en(L, [dict(m, canal='v')], ['Giansito', 'SOL'], quien=lambda i: q.get(i, '')) is None, 'en el canal de los jurados, no')
    ok(campeon_en(L, [dict(m, content='CAMPEÓN DE LA FDS PERÚ\nSOL o Artezzy')], ['Giansito', 'SOL', 'Artezzy']) is None,
       'con dos candidatos no se elige')
    x = campeon_en({'vre': 'PLAZA', 'ver': 'v', 'an': 'f', 'mas': ['g']}, [dict(m, content='🏆 CAMPEÓN DE LA LIGA 🏆\n<@1494178897908990136>')],
                   ['Chop', 'Mosquitrap 🦟', 'LAST'], quien=lambda i: q.get(i, ''))
    ok(x and x['c'] == 'Mosquitrap 🦟', 'el canal «campeones» de su categoría vale como el suyo (FMS Plaza)', x)

    # 🏁 la última jornada publicada
    fs = [['Road', 22, None], ['Liberia', 20, None]] + [['p%d' % i, 10 - i, None] for i in range(8)]
    of = [{'liga': 'z', 't': '2026-12-20T17:23:00Z', 'j': 9, 'filas': fs, 'msg': '5'}]
    h = lambda d: dt.datetime(2026, 12, d, 20, tzinfo=dt.timezone.utc)  # noqa: E731
    ok((campeon_de_tabla(of, 'z', '', h(25)) or {}).get('c') == 'Road' and campeon_de_tabla(of, 'z', '', h(21)) is None
       and campeon_de_tabla([dict(of[0], j=8)], 'z', '', h(25)) is None and campeon_de_tabla([dict(of[0], filas=fs[:7])], 'z', '', h(25)) is None,
       'diez en la tabla y la jornada 9 publicada hace días: campeón el primero; en la 8, o recién publicada, no')

    # 👥 cuatro ligas en un canal
    ls = {'and': {'vre': r'UFL\s+ANDES', 'gente': []}, 'car': {'vre': r'UFL\s+CARIMEX', 'corto': r'LINE\s*UP.*CARIMEX', 'gente': []},
          'arg': {'vre': r'UFL\s+ARGENSPANA', 'gente': ['LVS', 'Toxico']}}
    tb = [{'t': '2026-10-09T22:54:00Z', 'content': '# UFL ANDES J1\n**Hac** 🇨🇱 | 3 PTS • 50 PTB\n**Hedorah** 🇨🇱 | 2 PTS • 54 PTB\n'
                                                   '**Matito** 🇧🇴 | 2 PTS • 50 PTB\n**Xervoe** 🇨🇱 | 1 PT • 53 PTB'}]
    an = [{'t': '2026-10-04T19:47:00Z', 'content': '• LINE UP Completo de CARIMEX •\n\n• **MC Glock** 🇲🇽\n• **Shaggy** 🇵🇷\n• **Last** 🇺🇾\n• **Monet**🇲🇽'},
          {'t': '2026-12-10T06:04:00Z', 'content': '**LINE UP COMPLETO DE UFL CARIMEX**\nMonet🇲🇽\nXervoe🇨🇱\nMr.Shaggy🇵🇷\nMatito🇧🇴'}]
    pl = planteles(ls, tb, an)
    d = [de_cual(pl, '2026-10-05T03:00:00Z', ['Monet', 'MC Glock']), de_cual(pl, '2026-10-12T23:00:00Z', ['Xervoe', 'Hac']),
         de_cual(pl, '2026-12-10T18:00:00Z', ['Monet', 'Xervoe']), de_cual(pl, '2026-10-11T00:00:00Z', ['Toxico']),
         de_cual(pl, '2026-10-11T00:00:00Z', ['Nadie'])]
    ok(d == ['car', 'and', 'car', 'arg', None], 'cada batalla va a la liga de su gente, con el plantel de ese día (UFL)', (d, pl))

    # 📅 lo del día, antes del resumen de la jornada (FZ League)
    z = {'vre': r'FZ\s*LEAGUE|\bFZL\b'}
    e = '<:FZL:1283845791005413486>'
    dia = [{'id': str(i), 't': '2026-%sZ' % t, 'content': x} for i, t, x in (
        (1, '09-04T02:50:00', '# %s | JORNADA 9 | SOL 🆚 CEKO' % e), (2, '09-04T02:51:00', e + ' | **RESULTADO JORNADA 9**: CEKO 🇦🇷 x 3 PUNTOS'),
        (3, '11-13T02:02:00', '# %s | JORNADA 1 | 🇨🇴 JUASMIO 🆚 RAGNA 🇨🇱 | JORNADA 1 | %s' % (e, e)), (4, '11-13T02:15:00', e + ' | **RESULTADO JORNADA 1:** 🇨🇱 RAGNA'),
        (5, '11-25T03:39:00', '# %s | JORNADA 2 | 🇵🇪 ITOHIMO 🆚 CEKO 🇦🇷 | JORNADA 2 | %s' % (e, e)), (6, '11-25T03:40:00', e + ' | **RESULTADO JORNADA 2:** 🇦🇷 CEKO'),
        (7, '12-01T04:19:00', '# %s | JORNADA 3 | 🇲🇽 MTZ 🆚 JUASMIO 🇨🇴 | JORNADA 3 |\n%s | **RESULTADO JORNADA 3:** 🇨🇴 JUASMIO x 2 PUNTOS' % (e, e)),
        (8, '12-02T04:19:00', '<:FZLC:1296995434199384085> | **BATALLA FINAL**: JUASMIO 🆚 CEKO'), (9, '12-02T04:20:00', 'RESULTADO: CEKO'))]
    base = [['x', '2026-09-08T20:00:00Z', 9, 'SOL', 'CEKO', 'CEKO', 'directa', ''], ['y', '2026-11-22T03:49:00Z', 1, 'RAGNA', 'JUASMIO', 'RAGNA', 'directa', '']]
    rd = resultados_del_dia(z, dia, base)
    ok([x[2:7] for x in rd] == [[2, 'ITOHIMO', 'CEKO', 'CEKO', ''], [3, 'MTZ', 'JUASMIO', 'JUASMIO', 'replica']],
       'lo que se dijo el mismo día se ve antes del resumen; lo que ya está, otra temporada u otra copa, no', rd)
    ok([f[0] for f in tabla(base + rd) if f[0] in ('ITOHIMO', 'MTZ')] == ['MTZ'], 'sin saber si fue directa o réplica, no suma puntos')

    # 📣 la que sigue anunciando no se pregunta
    lt = {'ligas': [{'id': 'zz', 'n': 'Z', 'vota': '2026-11-29T00:00:00Z', 'ult_t': '2026-11-08T00:00:00Z'}]}
    n_t = [len(terminadas({'ligas': [dict(lt['ligas'][0], **k)]}, {}, h(25), '')) for k in ({}, {'anu': '2026-12-20T00:00:00Z'}, {'anu': '2026-11-20T00:00:00Z'})]
    ok(n_t == [1, 0, 1], 'una liga que anunció una jornada esta semana no se da por terminada (FMH Tricolor)', n_t)

    # 📖 lo dicho conversando
    b = lambda i, dia, a, c, g: [str(i), '2026-%sT20:00:00Z' % dia, 1, a, c, g, 'directa', '']  # noqa: E731
    bs = [b(1, '11-01', 'A', 'B', 'A'), b(2, '11-05', 'C', 'A', 'C')]
    _DICHAS['d'] = {'sin_campeon': [{'liga': 'q', 't': '2026-11-10T23:00:00Z', 'n': 5}],
                    'campeones': [{'liga': 'w', 't': '2026-11-10T23:00:00Z', 'c': 'A', 'n': 5, 'msg': '3'}]}
    t1 = temporadas(bs, cierres_de('q', {}, {}))
    t2 = temporadas(bs, cierres_de('w', {}, {}))
    t3 = temporadas(bs, cierres_de('q', {}, {FIN: [{'liga': 'q', 'ult': '2026-11-05', 'campeon': 'C'}]}))
    _DICHAS['d'] = {'retirados': [{'liga': 'q', 'ult': '2026-11-05'}]}
    dr = _sin_retirados({FIN: [{'liga': 'q', 'ult': '2026-11-05', 'campeon': 'C'}, {'liga': 'z', 'ult': '2026-11-05', 'campeon': 'D'}]})
    ok(not campeones(dr, {'ligas': {}}, desde='')[1:] and campeones(dr, {'ligas': {}}, desde='')[0]['campeon'] == 'D' and fin_de(dr, 'q', '2026-11-05'),
       'el campeón confirmado sin prueba se retira, y la liga no se vuelve a preguntar', dr)
    _DICHAS['d'] = {}
    ok(t1[-1]['fuente'] == 'medias' and not t1[-1]['c'] and t2[-1]['c'] == 'A' and t2[-1]['fuente'] == 'anuncio' and t3[-1]['c'] == 'C',
       'la que quedó a medias no tiene campeón, la definición sí, y lo que contestó Dlx manda', (t1, t2, t3))


def _self_check_pagina(ok):
    """📊 Lo de la página completa de cada liga (17/10/2026): el PTB, el staff, la galería, las fechas por semana, los
    videos y las novedades para «Seguir la liga»."""
    def ms(*textos):
        return [{'id': str(2000 + i), 't': '2026-10-0%dT20:00:00Z' % (1 + i % 9), 'content': x} for i, x in enumerate(textos)]
    pt = {}
    u = leer_liga('fmh-albiceleste', ms(
        '# <:FMH_Albiceleste:1> ZIGNOS 🇩🇴 <:VSAzul:2> BENJIXO 🇺🇾 <:FMH_Albiceleste:1>',
        '**ZIGNOS 🇩🇴 :  36.5 (109.5)**\nBENJIXO 🇺🇾 : 27 (81)\n**ZIGNOS 🇩🇴 GANA DIRECTO, POR 9.5 PTS! +3**'), pt)
    pt2 = {}
    leer_liga('fmh-under', ms(
        '# <:FMH_UNDER:1> CINEXFILO 🇻🇪 VS MAKMA 🇻🇪 🎮 <:FMH_UNDER:1> - JORNADA 4',
        '# <:FMH_UNDER:1> ⚔️ RÉPLICA ⚔️ <:FMH_UNDER:1>',
        '# PTB TOTAL\n**MAKMA 🇻🇪: 121.5** +1\nCINEXFILO 🇻🇪: 117 +2'), pt2)
    ok(u and pt.get(u[0][0]) == [36.5, 27.0] and list(pt2.values()) == [[39.0, 40.5]],
       'el PTB de FMH, en la escala del promedio: el número (no la suma entre paréntesis), y el PTB TOTAL dividido 3; de '
       'cada lado aunque vengan al revés', [pt, pt2])
    pt3 = {}
    leer_liga('fms-titans', ms('# 🇵🇪CRIZJ VS NEXUS🇵🇪\n# 👉 19.5 - 22\n# GANADOR NEXUS🇵🇪'), pt3)
    pt4 = {}
    leer_liga('fms-peru', ms('# 🇵🇪DREXX <:versus_:1> SOL🇵🇪\n**24 PTB - 29.5 PTB**\n🫱'), pt4)
    pt5 = {}
    leer_liga('snake-generations', ms('<:snkLIGA:1> __**PTB OFICIAL**__ <:snkLIGA:1>\n🇦🇷 RUBIK - 125 <:1pt:2>\n'
                                      '🇦🇷 MCO - 127,5 <:2pts:3>'), pt5)
    ok(list(pt3.values()) == [[19.5, 22.0]] and list(pt4.values()) == [[24.0, 29.5]] and list(pt5.values()) == [[125.0, 127.5]],
       'el PTB de DDF (la flecha y «a PTB - b PTB») y el PTB OFICIAL de Snake', [pt3, pt4, pt5])
    L = LIGAS['snake-generations']
    ver = [{'id': '1', 't': '2026-10-10T00:00:00Z', 'content': '<:snkLIGA:1> PTB OFICIAL', 'au': '11', 'aun': 'Juez'},
           {'id': '2', 't': '2026-10-11T00:00:00Z', 'content': '<:NewChapter:1> PTB OFICIAL', 'au': '22', 'aun': 'Otro'},
           {'id': '3', 't': '2026-10-12T00:00:00Z', 'content': '<:snkLIGA:1> x', 'au': '33', 'aun': 'Bot', 'bot': True}]
    an = [{'id': '4', 't': '2026-10-09T00:00:00Z', 'content': '<:snkLIGA:1> JORNADA 3', 'au': '44', 'aun': 'Orga'},
          {'id': '5', 't': '2026-10-13T00:00:00Z', 'content': '<:snkLIGA:1> JORNADA 4', 'au': '44', 'aun': 'Orga'}]
    ahora = dt.datetime(2026, 10, 17, tzinfo=dt.timezone.utc)
    st = staff_de(L, ver, an, viejo=[['99', 'Viejo', 1, 0, '2026-09-30T00:00:00Z'], ['98', 'Ido', 1, 0, '2026-07-01T00:00:00Z']],
                  ahora=ahora)
    ok([x[:4] for x in st] == [['44', 'Orga', 2, 0], ['11', 'Juez', 0, 1], ['99', 'Viejo', 1, 0]],
       'el staff: quién publica en anuncios y en veredictos de ESA liga (no la otra del canal), sin bots; el de antes '
       'se queda 60 días', st)
    an2 = [{'id': '6', 't': '2026-10-01T00:00:00Z', 'content': '<:snkLIGA:1> afiche',
            'adj': [{'u': 'https://x/a.png', 'w': 1080, 'h': 1350, 'ct': 'image/png'}, {'u': 'https://x/b.png', 'w': 1080,
                    'h': 1350, 'ct': 'image/png'}]},
           {'id': '7', 't': '2026-10-05T00:00:00Z', 'content': '<:snkLIGA:1> otro',
            'adj': [{'u': 'https://x/c.png', 'w': 1400, 'h': 200, 'ct': 'image/png'}]},
           {'id': '8', 't': '2026-06-01T00:00:00Z', 'content': '<:snkLIGA:1> viejo',
            'adj': [{'u': 'https://x/d.png', 'w': 1080, 'h': 1350, 'ct': 'image/png'}]}]
    fl = flyers_de(L, sorted(an2, key=lambda m: m['id']), desde='2026-09-01')
    gal = _flyers_nuevos('x', fl, [{'id': '6', 'url': 'https://r2/6.webp', 't': '2026-10-01T00:00:00Z'},
                                   {'id': '5', 'url': 'https://r2/5.webp', 't': '2026-09-20T00:00:00Z'}], aplicar=False)
    ok([f['id'] for f in fl] == ['6', '6-1'] and [f['id'] for f in gal] == ['6', '5'],
       'la galería: dos afiches de un mensaje son dos, el banner no, lo de antes de la temporada no; sin --aplicar no '
       'sube nada y lo que ya estaba en R2 se queda', [fl, gal])
    z = dt.timezone(dt.timedelta(hours=-5))
    bats = [['1', '2026-09-21T20:00:00Z', None, 'A', 'B', 'A', 'directa', ''],
            ['2', '2026-09-23T20:00:00Z', None, 'C', 'D', 'D', 'replica', ''],
            ['3', '2026-09-29T20:00:00Z', None, 'A', 'C', '', '', ''],
            ['4', '2026-10-03T20:00:00Z', 2, 'B', 'D', 'B', 'directa', '']]
    fs = _fechas(bats, lambda x: x, z, ptb={'1': [30, 25]}, vids={frozenset(('c', 'd')): 'vidCD'})
    ok([(f['j'], f['s'], f['d'], len(f['b'])) for f in fs] == [(2, '', '2026-10-03', 1), (None, '', '2026-09-29', 1),
                                                                (None, '2026-09-21', '2026-09-23', 2)]
       and fs[2]['b'][0][4:7] == [30, 25, '1'] and fs[2]['b'][1][7] == 'vidCD',
       'las fechas: sin jornada, por semana (y un día solo es ese día); con el PTB, el veredicto y el video', fs)
    vj = {'videos': {'v1': ['SIX 🆚 DTR || Jornada #1 - Snake League VI', 'SR', ['Six']],
                     'v2': ['A 🆚 B || Copa X', 'SR', []], 'v3': ['RUBIK VS ZETA | Final', 'URBF', []],
                     'v4': ['Algo sin cruce', 'SR', []]}}
    lista, porp = _videos(L, [['1', '', 1, 'A', 'B', 'A', 'directa', '']], vj)
    ok(sorted(v[0] for v in lista) == ['v1', 'v2'] and porp == {frozenset(('a', 'b')): 'v2'},
       'los videos de la liga: los que la nombran y los de una de sus batallas, sólo de su servidor', [lista, porp])
    antes = {'1': ['1', 't', 1, 'A', 'B', '', '', '']}
    ahora2 = dt.datetime(2026, 10, 17, 12, tzinfo=dt.timezone.utc)
    n1 = novedades('lg', antes, [['1', 't', 1, 'A', 'B', 'A', 'directa', ''], ['2', 't', 1, 'C', 'D', 'C', 'directa', '']],
                   {'d': '2026-10-10'}, {'d': '2026-10-18', 'j': 6}, [], ahora=ahora2)
    n2 = novedades('lg', None, [['1', 't', 1, 'A', 'B', 'A', 'directa', '']], None, {'d': '2026-10-18'}, [], ahora=ahora2)
    n3 = novedades('lg', antes, [['1', 't', 1, 'A', 'B', '', '', '']], {'d': '2026-10-18'}, {'d': '2026-10-18'},
                   n1 + [{'id': 'r:viejo', 't': '2026-10-10T00:00:00Z'}], ahora=ahora2)
    ok([(n['que'], n.get('ids') or n.get('d')) for n in n1] == [('res', ['1', '2']), ('fecha', '2026-10-18')]
       and n2 == [] and [n['id'] for n in n3] == [n['id'] for n in n1],
       'lo nuevo para quien sigue la liga: los resultados juntos en uno, la fecha anunciada; la primera lectura no '
       'es novedad, y lo de hace más de 48 horas vence', [n1, n2, n3])
    # 🏟️ los mismos casos que el lector en vivo (`bot/ligas_vivo_prueba.mjs`): si un cierre se lee distinto, falla acá o allá
    with io.open(os.path.join(SCR, 'ligas_vivo_casos.json'), encoding='utf-8') as f:
        casos = json.load(f)['casos']
    LIGAS['_u'], LIGAS['_k'] = {'fam': 'U', 'n': 'U', 'sv': ''}, {'fam': 'K', 'n': 'K', 'sv': ''}
    for c in casos:
        ms = [{'id': str(i + 1), 't': '2026-11-04T00:00:%02dZ' % i, 'content': x} for i, x in enumerate(c['msgs'])]
        res = [[b[3], b[4], b[5], b[6]] for b in leer_liga('_u' if c['fam'] == 'U' else '_k', ms)]
        ok(res == c['res'], 'el mismo que el lector en vivo: ' + c['n'], res)
    del LIGAS['_u'], LIGAS['_k']
    # 🔴 un canal que se fue (`ubicar()`)
    lst = [{'id': '1', 'type': 4, 'name': '🌠 𝗙𝗠𝗦 WORLD SERIES T1'}, {'id': '2', 'type': 0, 'parent_id': '1', 'name': '『⚔️』𝘝𝘦𝘳𝘦𝘥𝘪𝘤𝘵𝘰𝘴'},
           {'id': '3', 'type': 0, 'parent_id': '1', 'name': '『📌』ANUNCIOS'}, {'id': '4', 'type': 0, 'parent_id': '1', 'name': '「👀」Visuales'},
           {'id': '5', 'type': 2, 'parent_id': '1', 'name': 'la llamada'}, {'id': '6', 'type': 0, 'parent_id': '1', 'name': '「💽」BEATS'}]
    L0 = {'vre': r'FMS\s+WORLD\s+SERIES', 'ver': '99', 'an': '98', 'tabla': '97'}
    u = ubicar(L0, lst)
    ok(u['ver'] == '2' and u['an'] == '3' and u['faltan'] == ['tabla'] and u['movidos'] == {'ver': '2', 'an': '3'}
       and (u['vis'], u['beat'], u['voz']) == ('4', '6', '5'),
       'un canal que se fue se busca en la categoría de su liga, aunque el nombre venga en letras de fantasía; lo que no '
       'aparece queda en `faltan`, y sus vecinos salen solos', u)
    u2 = ubicar({'vre': 'NADA', 'ver': '2', 'an': '', 'tabla': ''}, lst)
    u3 = ubicar({'vre': 'NADA', 'ver': '99', 'an': '', 'tabla': ''}, lst)
    ok(u2['faltan'] == [] and u2['movidos'] == {} and u3['faltan'] == ['ver'] and u3['vis'] == '',
       'si el canal está no se toca; sin su categoría, falta, y sin canal no hay vecinos', [u2, u3])


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        return _self_check()
    if '--tablas' in sys.argv:
        print('\n══ LAS TABLAS QUE PUBLICA CADA LIGA, CONTRA LO LEÍDO ══\n')
        comprobar_tablas()
        return 0
    print('\n══ LAS LIGAS ══\n')
    correr(aplicar='--aplicar' in sys.argv)
    return 0


# 🆕 las ligas que el bot encontró solo (`descubrir()`), a `LIGAS`, para todo el que importa este módulo: la página, las
# cartas de liga, el muro y ✅ Decidir las ven igual que las escritas arriba
try:
    _sumar_nuevas()
except Exception:                                        # noqa: BLE001
    pass

if __name__ == '__main__':
    sys.exit(main())
