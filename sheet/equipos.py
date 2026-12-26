# -*- coding: utf-8 -*-
"""UN LADO DE LA LLAVE PUEDE SER UN EQUIPO. Como se parte y como suma.

    python sheet/equipos.py        el self-check con los casos reales

🔴 DLX, 22/09/2026: «se reparten entre los 3 pero no cuenta para Duelos».
Son **dos reglas y son separadas**:

  · los puntos del puesto se **dividen** entre los integrantes
  · la batalla **no** entra a `1v1`, asi que no mueve el win%, ni DNA/DIN,
    ni nada que se mida por duelos

Un 3v3 no es comparable con un 1v1 en ninguna de las dos cosas. Sumarle a
cada uno el puesto completo infla el evento; contar la batalla como duelo
le da a una persona un duelo que no peleo sola.

🔴 Y HASTA HOY EL LECTOR NO SABIA QUE EXISTIAN. El primer evento de la T1
—#349, «EL RAP FECHA 5», FFA, un 3v3— entro con el **equipo entero como
un rapero**:

    Resultados:  «Sin límites 🇵🇪+Trot🇪🇸+Soneto 🇪🇨»   Cuartos   2500
    1v1:         «sosa+papa+ bna🇯🇴» vs «marto🇦🇷+ erian 🇵🇦 + melomaniaco»

O sea: **nadie individual sumo un punto**, dos «nombres» cayeron en
`Pendientes` como desconocidos —porque no son personas— y cuatro duelos
quedaron registrados entre entidades que no existen. Y no fallo nada: las
filas se escribieron, el evento quedo ✅ y el Ranking siguio en blanco.

⚠️ PARTIR POR `+` ES SEGURO, MEDIDO. Ni un nombre del padron (875) ni un
alias de `AKAs` (185) contiene `+`. Si algun dia entra uno, este archivo
es el unico lugar que hay que tocar.

⚠️ Y LOS CARACTERES DEL DIBUJO DEL BRACKET SE CAEN ACA. El lector trajo
`⌞Hassan🇪🇬 +` y `⌞sosa+papa+ bna🇯🇴⌝`: `⌞` y `⌝` son parte del **dibujo**
de la llave, no del nombre. Medido: ningun nombre real tiene un caracter
de dibujo (los unicos sobre U+2000 son 🦠 🧠 👑, de tres nicks).

🔴 UN `+` SUELTO AL FINAL NO ES UN INDIVIDUO: ES UN EQUIPO CORTADO. Es el
caso de `⌞Hassan🇪🇬 +`, donde el lector perdio a los otros dos. Tratarlo
como una persona le daria a Hassan **el puesto completo de un equipo**,
que es exactamente el error que estas reglas evitan, disfrazado de dato
limpio. Por eso `integrantes()` devuelve tambien si quedo cortado, y
quien lo llame tiene que mandarlo a `Pendientes` en vez de cargarlo.
"""
import re
import sys
import unicodedata

#: Lo que el dibujo de la llave mete y no es parte de ningun nombre.
#: `⌞⌟⌜⌝` son esquinas, `└┘┌┐│─├┤┬┴┼` cajas, `╭╮╯╰` redondeadas.
DIBUJO = '⌞⌟⌜⌝└┘┌┐│─├┤┬┴┼╭╮╯╰║═╔╗╚╝▏▕'
_DIBUJO = re.compile('[' + re.escape(DIBUJO) + ']')

#: Los separadores de integrantes.
#:
#: 🔴 LOS DOS, Y EL SEGUNDO ES EL QUE EXPLICA TODO ESTO. La coma ya estaba:
#: `motor.equipo()` partia por coma desde siempre y `sumar()` ya dividia los
#: puntos, y `resultados._filas_uno()` ya descartaba del `1v1` los lados con
#: coma. O sea que **las dos reglas de Dlx ya estaban implementadas** — y
#: nunca se activaron, porque la gente escribe `sosa+papa+bna` y no
#: `sosa, papa, bna`. Es la forma que `CLAUDE.md` llama «un default que no es
#: la decision»: la decision vivia en el codigo con el formato equivocado.
#:
#: ⚠️ ` y ` NO se parte, a proposito: un nombre suelto con « y » es un
#: nombre. La llave que escribe así sus equipos se lee entera (`con_y()`).
#:
#: 👥 `&` SÍ, DESDE EL 01/12/2026 (las pandillas de la T1, Dlx: «arregla
#: todo»). El lector ya leía `&` como equipo para seguir quién pasa
#: (`escuchar._equipo()`, `_miembros()` y la página), y el motor no: tres
#: llaves de WOF y una de SGR pagaron a «Panchoc & darnbless» campeón con
#: 7.500 como UNA persona (#717), al DUPLAZO entero así (#703) y a
#: «LIL GOSU & 🇪🇬» (#701), con Panchok, DarnBless, R-Flow, 1200 y los
#: demás en cero por esas batallas. Medido sobre las llaves de la T1: ningún
#: nombre de la Lista ni de AKAs lleva `&`, y todos los lados con `&` de la
#: temporada son parejas.
SEPS = ('+', ',', '&')
SEP = '+'                       # el que usa la gente; se deja por claridad

# 🔴 EL PARENTESIS TAMBIEN SEPARA, Y NO SABERLO INVENTO PERSONAS. Medido el
# 24/09/2026 sobre los lados reales de las llaves de la T1, hay 14 con
# paréntesis y **todos** tienen la forma `A(B)` o `A(B+C)`:
#
#     nhp(sinlimites+fleivacheck)        gekto🇦🇷(chianluka+makma+nhp)
#     Hassan🇮🇶(tam+kc)                  SAITO🇨🇴(blody🇨🇴+cj)
#     Makma 🇻🇪(vandu)                   money maker(cj)
#
# Partir sólo por `+` daba `nhp(sinlimites` y `fleivacheck)` — **las dos
# mitades del mismo nombre, con el paréntesis desbalanceado**— y cada pedazo
# se volvía una persona en `Resultados`, en el pool, en la vitrina y en la
# web. De ahí salieron `papa`, `money maker(cj)` y `El ultra knowledge
# instintivo 🇬🇦`.
#
# ⚠️ ESTO NO DECIDE QUE SIGNIFICA EL PARENTESIS, y a propósito. Puede ser
# «a quién eliminó» o una batalla a varias bandas; no se sabe y no hace
# falta saberlo. Lo único que se arregla es la **tokenización**: bajo
# cualquiera de las dos lecturas, `nhp(sinlimites` no es un nombre. Con el
# paréntesis como separador salen `nhp`, `sinlimites` y `fleivacheck`, que
# son tres nombres reales — estrictamente mejor que antes en los dos casos.
#
# 🔑 Y LO QUE HAY ADENTRO ES **A QUIEN LE GANO**, medido, no supuesto. La
# primera versión de esto trató el paréntesis como un separador de equipo
# —`gekto(chianluka+makma)` -> tres personas— y eso movió el ranking
# entero: los puntos se reparten entre los integrantes, así que el ganador
# cobraba un tercio y sus dos víctimas cobraban el resto. CJ pasó a #1 con
# 2 eventos.
#
# Lo que lo resolvió fue mirar la progresión de una llave:
#
#     cuartos       gekto🇦🇷(chianluka🇦🇷)      vs  Makma 🇻🇪
#     semifinales   gekto🇦🇷(chianluka+makma)   vs  nhp(sinlimites+…)
#
# El paréntesis **crece cada ronda, y le agrega justo al que acaba de
# vencer**. Un equipo no gana integrantes a mitad de torneo. Igual
# `hassan(tam)` -> `Hassan(tam+kc)` -> `Hassan(tam+kc+cj)`.
#
# ⚠️ ASI QUE SE BORRA ENTERO y el competidor es lo que va ANTES. No se
# pierde a nadie: cada vencido aparece como su propio lado en la batalla
# donde perdió, que es donde le corresponde.
#
# ⚠️ Y SE BORRA **ANTES** DE PARTIR POR `+`. `makma + tam + agus(yinn)` es
# el equipo de tres que le ganó a yinn: partir primero metería a yinn de
# cuarto integrante y le repartiría puntos que no ganó.
_PAREN = re.compile(r'[(（][^)）]*[)）]?')


def sin_parentesis(s, abierto=True, por=''):
    """`s` sin sus paréntesis, CONTANDO los que van uno adentro del otro.

    🔴 PUERTAS TORCIDAS (WOF, #841, 25/12/2026): «(Juancito//MCO 🇦🇷 & hanzo (suplente) 🇨🇱)». `[^)]*[)]` cierra en el
    PRIMER «)», el de «(suplente)», y lo que quedaba de la pareja campeona era « 🇨🇱)»: ésa fue la «persona» que cobró los
    7.500, con ficha, nota de MVP y puesto en la Lista. `abierto`: el que no cierra nunca se va hasta el final (hay llaves
    que lo cortan); en falso se queda como vino, que es lo que hace el motor con un nombre."""
    s, fuera, pend, hondo = str(s or ''), [], [], 0
    for c in s:
        if c in '(（':
            hondo += 1
        if not hondo:
            fuera.append(c)
            continue
        pend.append(c)
        if c in ')）':
            hondo -= 1
            if not hondo:
                fuera.append(por)
                pend = []
    return ''.join(fuera) + ('' if abierto else ''.join(pend))


def _envuelto(s):
    """Lo de adentro si el lado ENTERO es un paréntesis con dos o más nombres —«(Julda 🇨🇴 & Soul B 🇮🇶)»—; si no, `s`.
    Ahí no hay nadie delante de quien ser la historia: son la pareja, y borrarlo los dejaba a los dos en cero (#841)."""
    t = s.strip()
    if t[:1] not in ('(', '（') or t[-1:] not in (')', '）') or sin_parentesis(t[:-1], abierto=False)[:1] not in ('(', '（'):
        return s
    dentro = sin_parentesis(t[1:-1])
    return dentro if any(x in dentro for x in SEPS) else s


#: 🚫 el equipo por su número, sin decir quiénes son: «Dupla 4», «Equipo #2», «TEAM 3», «Grupo 1»
_MARCADOR = re.compile(r'^[^\w]*(?:(?:duplas?|d[uú]os?|parejas?|equipos?|teams?|bandos?|tr[ií]os?|grupos?)\s*(?:n[°º]\s*)?'
                       r'#?\s*\d{1,2}[^\w]*)+$', re.I)


def es_marcador(lado):
    """¿«Dupla 4»? El lugar de un equipo en la llave, no una persona: nunca cobra (#841, «Dupla 4» cobró 3.500 de
    semifinalista). El lector lo cambia por sus integrantes (`escuchar._duplas_numeradas()`); si nadie los dice, se
    pregunta (`motor.procesar()`, «SIN NOMBRE:»)."""
    return bool(_MARCADOR.match(limpiar(lado)))


#: 😶 el emoji propio de Discord (`<:logocypherhood:1258…>`, `<a:fuego:123>`): adorno o bandera, nunca un nombre
_EMOJI_PROPIO = re.compile(r'<a?:\w+:\d+>')
#: 😶 un integrante que es sólo emojis propios, con el separador que lo une: detrás de otro y delante de otro
_SOLO_EMOJI_ATRAS = re.compile(r'\s*[+,&]\s*(?:<a?:\w+:\d+>\s*)+(?=[+,&]|$)')
_SOLO_EMOJI_ADELANTE = re.compile(r'^\s*(?:<a?:\w+:\d+>\s*)+[+,&]\s*')
#: 📛 la arroba escrita a mano delante de un nombre (`@j.nibbana`): es cómo se escribió, no parte del nombre. ⚠️ La mención
#: de verdad (`<@123…>`) no se toca: ésa es la cuenta, y el lector la resuelve aparte
_ARROBA = re.compile(r'^@(?=[^\W\d_]|\d)')


def limpiar(s):
    """Un nombre sin los caracteres del dibujo de la llave.

    😶 Y sin el emoji propio de Discord ni la arroba de adelante (17/11/2026, Dlx: «arregla también lo de los emojis
    como personas»). CHOP COMPE CEO V.2 (#636, CH) escribió un lado «@j.nibbana, <:logocypherhood:…>»: la coma lo partía
    en un equipo de dos y el logo del servidor cobraba la mitad de los puntos como una persona más; en el #576 (ACAD)
    pasó con «OKAM, <:emoji_5:…>», la bandera de OKAM hecha emoji. `norm()` ya los ignoraba para comparar, así que nadie
    cambia de identidad: cambia lo que se muestra y quién cobra"""
    return _ARROBA.sub('', _EMOJI_PROPIO.sub(' ', _DIBUJO.sub('', str(s or ''))).strip()).strip()


#: 👥 «SOL Y SADIK»: la «y» como separador, pero SÓLO POR LLAVE. Ver `con_y()`.
_Y = re.compile(r'\s+[yY]\s+')
#: 🚫 lo que la llave escribe en el lugar de un lado que no existe: no es nadie
#:
#: 🎟️ Y «REPECHAJE» (19/11/2026): es el lugar que llena quien gane el repechaje, no una persona. PORNO MASCOTAS (#640,
#: CEU, 29/10) escribe «[GEOKA] VS [ REPECHAJE]» y «REPECHAJE» cobraba cuartos —2.000—, con su fila en la vitrina, en MW,
#: en insignias y en debutantes, y una pregunta «¿quién es REPECHAJE?». ⚠️ ACÁ Y NO EN `escuchar.VACIO`: el cupo vacío
#: borra la batalla, y en PORNO GAY (#638, 28/10) «REPECHAJE 🆚 KRISH» es una batalla de verdad —Krish la perdió contra
#: el que salió del repechaje y cobra sus cuartos—. Como nadie, el lado no cobra y la batalla del rival se queda
NADIE = re.compile(r'^\s*(?:walk\s*-?\s*over|w\s*\.?\s*o\s*\.?|bye|pase\s+libre|libre|repechaje)\s*$', re.I)
#: qué parte de los lados de una llave tiene que traer « y » para leerla como de equipos
Y_MINIMO = 0.75


def no_es_nadie(lado):
    """¿«WALKOVER», «BYE», «W.O.»…? El lugar vacío de una llave, no una persona."""
    return bool(NADIE.match(limpiar(lado)))


def con_y(lados):
    """👥 `{lado: lado con « + »}` de una llave que escribe sus equipos con « y », o `{}`.

    🔴 La DDS del 10/10 (#444) es un 2 contra 2 escrito «SOL Y SADIK», «CHASE Y MCO»: 29 de sus 32 lados. Como « y » no
    separa (arriba, `SEPS`), cargó 13 «personas» que no existen —«SOL Y SADIK» campeón con 10.000— y a los 26 raperos de
    verdad, MCO entre ellos, en cero. Lo vio Dlx en Pendientes el 12/11/2026 y dijo «Sí, arréglalo».

    ⚠️ LA REGLA DE ARRIBA SIGUE: un nombre suelto con « y » no se parte. Se parte la LLAVE cuando casi todos sus lados
    (`Y_MINIMO`, con cuatro o más) traen « y » y ninguno trae otro separador: ahí la « y » es el formato, no un nombre."""
    ls = {str(x or '').strip() for x in lados or []}
    ls = {x for x in ls if limpiar(x) and not no_es_nadie(x)}
    if len(ls) < 4 or any(s in x for x in ls for s in SEPS):
        return {}
    con = [x for x in ls if _Y.search(limpiar(x))]
    if len(con) < Y_MINIMO * len(ls):
        return {}
    return {x: _Y.sub(' + ', limpiar(x)) for x in con}


def no_es_persona(m):
    """🚫 Un «integrante» sin una letra ni un número —«}», un emoji propio, una bandera sola— no es una persona: es
    adorno o un dedazo. Dlx, 17/11/2026: *«arregla las filas viejas del #576 y #636 y todas las demás»*: el #634 (FFA)
    tenía el lado «Ariaxer, }» y la llave le pagó la mitad de los puntos a «}». Se pregunta sobre lo LIMPIO (sin el
    emoji propio ni la arroba) y sin las banderas, que son letras de símbolo y no de nombre."""
    t = re.sub('[\U0001F1E6-\U0001F1FF]', '', limpiar(m))
    return not any(unicodedata.category(c)[0] in 'LN' for c in t)


def integrantes(lado):
    """`(nombres, cortado)` de un lado de la llave.

    Un lado individual devuelve `([ese nombre], False)`. Un equipo
    devuelve sus integrantes. `cortado` es True cuando hay un separador
    sin nada al lado —el lector perdio integrantes— y entonces **esto no
    se carga**: va a `Pendientes`.
    """
    # 😶 un integrante que sólo es un emoji propio (`OKAM, <:emoji_5:…>`) no es nadie ni un corte: era adorno. Se saca
    # con su separador ANTES de limpiar, porque limpio deja la coma suelta y eso parece un lado cortado
    lado = _SOLO_EMOJI_ATRAS.sub('', _SOLO_EMOJI_ADELANTE.sub('', str(lado or '')))
    s = limpiar(lado)
    if not s:
        return [], False
    # ⚠️ EL PARENTESIS SE NORMALIZA A `+` ANTES DE MIRAR SI HAY SEPARADOR.
    # Ver `CIERRA` arriba: `Makma 🇻🇪(vandu)` no tiene ningún `+` ni `,`, así
    # que con el chequeo viejo salía como UN nombre llamado
    # `Makma 🇻🇪(vandu)` — y ése también era una persona inventada.
    # 🔴 EL PARENTESIS SE BORRA ENTERO, NO SEPARA. Ver `CIERRA` arriba.
    # 👯 salvo que el lado ENTERO sea el paréntesis con su pareja adentro, y contando los anidados (#841)
    s = limpiar(sin_parentesis(_envuelto(s)))
    if not s:
        return [], False
    if not any(x in s for x in SEPS):
        return [s], False
    # se parte por todos los separadores a la vez: `sosa+papa, bna` es un
    # equipo de tres y no de dos con uno pegado
    trozos = [s]
    for x in SEPS:
        trozos = [t for p in trozos for t in p.split(x)]
    trozos = [limpiar(t) for t in trozos]
    # un trozo vacio significa un separador sin nombre: el lado vino cortado; uno sin letras ni números («}») no es
    # un corte ni una persona: se saca (ver `no_es_persona()`)
    cortado = any(not t for t in trozos)
    nombres = [t for t in trozos if t and not no_es_persona(t)]
    return nombres, cortado


def es_equipo(lado):
    n, _ = integrantes(lado)
    return len(n) > 1


def reparto(puntos, cuantos):
    """Los puntos de UN integrante. Dlx: «se reparten entre los 3».

    ⚠️ SE DEVUELVE EL COCIENTE EXACTO Y NO SE REDONDEA ACA. Redondear
    tres veces 2500/3 da 833·3 = 2499 y el evento pierde un punto, o da
    834·3 = 2502 y gana dos. Quien escriba la fila decide como presentarlo;
    lo que este archivo garantiza es que la suma sea la que fue.
    """
    try:
        cuantos = int(cuantos)
        if cuantos < 1:
            return 0.0
        return float(puntos) / cuantos
    except (TypeError, ValueError):
        return 0.0


def cuenta_como_duelo(lado_a, lado_b):
    """¿Esta batalla va a `1v1`? Solo si los dos lados son una persona.

    ⚠️ LOS **DOS** LADOS. Un 1v3 no es un duelo tampoco, y aunque hoy no
    exista ese formato, preguntar por uno solo deja la puerta abierta a
    que entre sin que nadie lo decida.
    """
    return not (es_equipo(lado_a) or es_equipo(lado_b))


def es_duelo(lado_a, lado_b, ganador, notas=''):
    """¿Esta batalla es un DUELO? La regla entera, en un solo lugar.

    🔴 LA CARTA Y EL PERFIL CONTABAN DISTINTO. La hoja `1v1` —de donde
    salen los duelos de las cartas— dejaba afuera los triples, el tercero
    que sale del podio y el pokémon; el perfil de la página miraba sólo
    que fueran dos lados sin coma. Medido el 27/09/2026: Colesito 2/3 en
    su carta y 3/4 en su perfil —el tercero «sin batalla» del #351—, y lo
    mismo Velatz, Xubaru, MAU KC y Kravitz.

    Las cuatro condiciones, las cuatro de Dlx:
      · los dos lados son una persona (*«solo vale cuando el formato es
        1v1, no 1v3 o 2v2»*, 21/09);
      · hay ganador;
      · no es un triple partido en filas (*«triple»* en la nota);
      · no es el tercero que dice el PODIO, que no se peleó en la llave,
        ni una batalla con un pokémon, que aparece y no pelea (§10.2).
    """
    a, c, g = (str(x or '').strip() for x in (lado_a, lado_b, ganador))
    if not (a and c and g) or not cuenta_como_duelo(a, c):
        return False
    n = str(notas or '').lower()
    # ⚠️ Y EL EQUIPO QUE LA LLAVE NOMBRA CON UN NOMBRE («TEAM VENECIA», Dlx
    # 29/09/2026): parece un lado de una persona y son dos que no se sabe
    # quiénes son. Ver `llaves_a_entrada.marcar_equipos()`.
    return not ('triple' in n or 'podio' in n or re.search(r'pokemon\s*:', n)
                or re.search(r'sin integrantes\s*:', n))


def _self_check():
    print('\n══ EQUIPOS ══\n')
    mal = 0

    # los cinco lados reales del evento #349
    casos = [
        ('makma 🇻🇪 + tam 🇻🇪 + agus🇦🇷', 3, False),
        ('Sin límites 🇵🇪+Trot🇪🇸+Soneto 🇪🇨', 3, False),
        ('sosa+papa+ bna🇯🇴', 3, False),
        ('marto🇦🇷+ erian 🇵🇦 + melomaniaco', 3, False),
        ('Snow🇨🇴 + Velatz🇨🇱 + yinn', 3, False),
        ('⌞sosa+papa+ bna🇯🇴⌝', 3, False),
        # 🔴 el cortado: un `+` sin nada al lado
        ('⌞Hassan🇪🇬 +', 1, True),
        # y los individuales, que no se tocan
        ('Konan', 1, False),
        ('Bloody 🇨🇴', 1, False),
        ('TøKīØ🦠🧠', 1, False),
        # la coma, que es lo que el motor ya soportaba
        ('Konan, Bloody', 2, False),
        ('sosa+papa, bna🇯🇴', 3, False),
    ]
    print('   %-34s %-8s %s' % ('lado', 'sale', 'cortado'))
    for lado, n, cort in casos:
        nn, cc = integrantes(lado)
        ok = len(nn) == n and cc == cort
        mal += not ok
        print('   %s %-32s %-8s %s'
              % ('✅' if ok else '🔴', lado[:32], len(nn),
                 'SI' if cc else 'no'))

    print('')
    # 🔴 EL CORTADO NO PUEDE PASAR POR INDIVIDUO. Es el caso que le daría
    # a Hassan el puesto completo de un equipo de tres.
    # 😶 el emoji propio y la arroba no son personas (#636 y #576)
    # 👯 la pareja envuelta en un paréntesis, con otro adentro, y el marcador (PUERTAS TORCIDAS, WOF, #841)
    ok = (integrantes('(Juancito//MCO 🇦🇷 & hanzo (suplente) 🇨🇱)') == (['Juancito//MCO 🇦🇷', 'hanzo  🇨🇱'], False)
          and integrantes('(Julda 🇨🇴 & Soul B 🇮🇶)') == (['Julda 🇨🇴', 'Soul B 🇮🇶'], False)
          and integrantes('gekto🇦🇷(chianluka+makma (P))') == (['gekto🇦🇷'], False)
          and integrantes('(Ana) & (Bea)') == ([], True) and integrantes('nhp(a+b') == (['nhp'], False)
          and es_marcador('Dupla 4') and es_marcador('**Equipo #2**') and es_marcador('Dupla 3 Dupla 1')
          and not es_marcador('Dupla 4 (Ana + Bea)') and not es_marcador('Dúo Dinámico') and not es_marcador('Team 99 Problemas'))
    mal += not ok
    print('   %s la pareja entre paréntesis son sus dos integrantes, y «Dupla 4» es un marcador (#841)' % ('✅' if ok else '🔴'))
    ok = (integrantes('@j.nibbana, <:logocypherhood:1258928534743683176>') == (['j.nibbana'], False)
          and integrantes('OKAM, <:emoji_5:1462319885810925610>') == (['OKAM'], False)
          and integrantes('Ariaxer, }') == (['Ariaxer'], False) and integrantes('Ana, ') == (['Ana'], True)
          and no_es_persona('}') and no_es_persona('🇨🇴') and not no_es_persona('0223 🇧🇧')
          and integrantes('Snow, <@123456789012345678>')[0] == ['Snow', '<@123456789012345678>'])
    print('   %s un emoji propio no es un integrante, la arroba escrita se va, y la mención de verdad se queda'
          % ('✅' if ok else '🔴'))
    mal += not ok
    nn, cc = integrantes('⌞Hassan🇪🇬 +')
    ok = cc is True and len(nn) == 1
    print('   %s un `+` suelto avisa que está cortado' % ('✅' if ok else '🔴'))
    mal += not ok

    # el reparto
    pruebas = [(2500, 3, 2500.0 / 3), (2500, 1, 2500.0), (0, 3, 0.0),
               (2500, 0, 0.0)]
    todo = all(abs(reparto(p, c) - e) < 1e-9 for p, c, e in pruebas)
    print('   %s el puesto se reparte (2500/3 = %.2f, y la suma da %.0f)'
          % ('✅' if todo else '🔴', reparto(2500, 3), reparto(2500, 3) * 3))
    mal += not todo

    # los duelos
    duelos = [(('Konan', 'Bloody'), True),
              (('sosa+papa', 'Konan'), False),
              (('Konan', 'a+b+c'), False),
              (('a+b', 'c+d'), False)]
    todo = all(cuenta_como_duelo(a, b) is e for (a, b), e in duelos)
    print('   %s solo cuenta como duelo si los DOS lados son una persona'
          % ('✅' if todo else '🔴'))
    mal += not todo

    # ⚠️ « y » NO se parte en un nombre suelto (la llave entera sí: `con_y()`). Y `&` SÍ, desde el 01/12/2026: los
    # lados reales de la T1 con `&`, y el `&` que queda colgando de una bandera (#701: «LIL GOSU & 🇪🇬», la bandera de
    # su pareja escrita adelante) no deja una persona llamada «LIL GOSU &»
    n1, _ = integrantes('Snow & Velatz')
    n2, _ = integrantes('Juan y Pedro')
    n3, c3 = integrantes('penescrotopene & lvl & Afinnpapa')
    n4, c4 = integrantes('LIL GOSU & 🇪🇬, Erian')
    ok = (len(n1) == 2 and len(n2) == 1 and len(n3) == 3 and not c3 and n4 == ['LIL GOSU', 'Erian'] and not c4
          and integrantes('R-flow & Panchok')[0] == ['R-flow', 'Panchok'] and not cuenta_como_duelo('Panchoc & darnbless', 'Ana'))
    print('   %s `&` parte (el DUPLAZO de WOF, #703) y « y » suelta no; la bandera colgada de un `&` no es nadie'
          % ('✅' if ok else '🔴 %r %r %r %r' % (n1, n2, n3, n4)))
    mal += not ok

    # 👥 la « y » de una llave de equipos (la DDS del 10/10, #444), y nunca la de un nombre suelto
    _ll = ['SOL Y SADIK', 'ABRAHAM Y CHOP', 'CHASE Y MCO', 'VILCA Y DANU', 'WALKOVER', 'Kun y Carlos']
    _cy = con_y(_ll)
    ok = (_cy.get('SOL Y SADIK') == 'SOL + SADIK' and _cy.get('Kun y Carlos') == 'Kun + Carlos' and 'WALKOVER' not in _cy
          and con_y(['Ana y Beto', 'Caro', 'Dani', 'Eze']) == {} and con_y(['A y B', 'C y D', 'E y F', 'G + H']) == {}
          and con_y(['A y B', 'C y D']) == {} and no_es_nadie('WALKOVER') and no_es_nadie(' W.O. ') and no_es_nadie('bye')
          and not no_es_nadie('Wolf') and not no_es_nadie('Libreta'))
    print('   %s la « y » parte una llave de equipos, no un nombre suelto; «WALKOVER» no es nadie'
          % ('✅' if ok else '🔴 %r' % _cy))
    mal += not ok

    # 🎟️ «REPECHAJE» tampoco (#640 y #638, CEU, 29 y 28/10): el lugar del que gane el repechaje
    ok = no_es_nadie('REPECHAJE') and no_es_nadie(' Repechaje ') and not no_es_nadie('Repechaje Kid')
    print('   %s «REPECHAJE» es el lugar del que gane el repechaje, no una persona (#640, CEU, 29/10)'
          % ('✅' if ok else '🔴'))
    mal += not ok

    # el dibujo del bracket
    ok = limpiar('⌞Hassan🇪🇬⌝') == 'Hassan🇪🇬'
    print('   %s los caracteres del dibujo de la llave se caen'
          % ('✅' if ok else '🔴 %r' % limpiar('⌞Hassan🇪🇬⌝')))
    mal += not ok

    print('\n   %s\n' % ('todo ok' if not mal else '🔴 %d problema(s)' % mal))
    return 1 if mal else 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    raise SystemExit(_self_check())
