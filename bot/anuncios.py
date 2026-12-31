# -*- coding: utf-8 -*-
"""LOS EVENTOS ANUNCIADOS Y SUS INSCRIPCIONES, desde Discord.

    python bot/anuncios.py            lee y muestra lo que encuentra
    python bot/anuncios.py --aplicar  lo guarda en datos/anuncios.json
    python bot/anuncios.py --auto     el self-check, sin red

🔴 HASTA HOY EL BOT SOLO LEIA LLAVES, O SEA EL FINAL. Dlx, 23/09/2026:
*«necesitamos q el bot lea los canales donde se anuncian los eventos y
donde se anuncian que se abren las inscripciones»*.

Y tiene tres cosas que las llaves **no pueden tener**, porque el anuncio
existe antes que el bracket:

  · el evento **antes** de que se juegue — el Lobby tiene un bloque
    «📅 EVENTOS ACTIVOS» que hoy está vacío
  · los **CUPOS** (`12 / 16`), que son las inscripciones en curso
  · el **ORGANIZADOR**, que no se registra en ningún otro lado. El
    Lobby tiene «👑 TOP ORGANIZADORES» con nombres pegados a mano de la
    pre-temporada, y esto es su fuente

⚠️ EL ANUNCIO ES UNA PLANTILLA, NO TEXTO LIBRE, y por eso se puede leer:

    ** • 🉐 ╎DESGRACIAS EN TOKYO VOL 10 ╎ 🉐 • **
    💻 __`ORGANIZADOR:Lewis`__
    🎫 __`CUPOS:12 / 16`__
    🌘 __`MODALIDAD:1v1`__
    ⌚ __`HORARIO:EN 30 MINUTOS`__

⚠️ Y EL CAMPO VIENE EN DOS FORMAS, medido sobre los anuncios reales:
`__`CUPOS:12/16`__` y `__`CUPOS:`__ 12/16` —el valor adentro o afuera
del backtick—. Las dos entran; pedir una sola dejaría la mitad afuera y
no fallaría.

🔴 EL `HORARIO` ES TEXTO LIBRE —«EN 30 MINUTOS», «ahora»— ASI QUE NO SE
CONVIERTE A UNA FECHA. Se muestra tal cual. Inventar un timestamp a
partir de «ahora» sería poner un dato plausible donde hay una frase, que
es justo lo que este proyecto evita en todas partes.

⚠️ SOLO LEE DONDE EL BOT ESTA. Medido: de los nueve servidores, los
otros siete devuelven **403**. No es un fallo, es que el bot no está
invitado — se cuenta y se sigue.
"""
import io
import json
import os
import re
import sys
import time
import unicodedata
import clave_ciclo as CC  # noqa: E402  la clave del ciclo, en un solo lugar

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE)
sys.path.insert(0, SCR)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

SALIDA = os.path.join(BASE, 'datos', 'anuncios.json')

#: qué nombre de canal suena a anuncios de evento. ⚠️ SE BUSCA POR
#: NOMBRE y se recuerda, igual que `datos/canales_llaves.json`: pedirle
#: a Dlx la lista de IDs sería una lista que envejece sola.
PATRON = re.compile(r'evento|anuncio|novedad|torneo|competenc', re.I)
#: y el de inscripciones, que es otra cosa: ahí la gente se anota
PATRON_INSC = re.compile(r'inscrip|registro|anotad|convocat', re.I)
#: los de staff, que también matchean y no son para el hub. Ver `canales()`.
STAFF = re.compile(r'staff|moderat|admin|organiz', re.I)  # 🏛️ y «organiz»: el canal «organizar-eventos» de la ACADEMIA (04/10/2026) es del staff y dice «eventos»

#: los campos de la plantilla. La clave es como queda en el JSON.
CAMPOS = {
    'organizador': r'ORGANIZADOR',
    'cupos': r'CUPOS',
    'rango': r'RANGO',
    'modalidad': r'MODALIDAD',
    'premios': r'PREMIOS',
    # ⚠️ «INICIO DEL TORNEO» ES EL HORARIO DE SNAKE RAP, y trae la hora
    # como marca de Discord —`<t:1790109000:F>`—, que es exacta. Ver
    # `cuando.momento()`. «HORA INSCRIPCIONES» NO: es cuándo se abre la
    # lista, no cuándo arranca.
    'horario': r'HORARIO|INICIO(?:\s+DEL\s+TORNEO)?',
}


def _limpio(s):
    """El texto sin los emoji personalizados ni los adornos de Discord."""
    # 🔑 ENTRE DOS CIFRAS SUELTAS, EL EMOJI ES EL «VS»: `FORMATO: 1<:escudo_dc:…>1`
    # (DIMENSIÓN DEL FREESTYLE, 03/10/2026) se leía «11». Sólo de 1 a 9 a cada
    # lado: así se escribe una modalidad, y no una hora ni un cupo
    s = re.sub(r'(?<![0-9])([1-9])[ \t]*<a?:\w+:\d+>[ \t]*([1-9])(?![0-9])', r'\1vs\2', str(s or ''))
    s = re.sub(r'<a?:(\w+):\d+>', '', s)
    s = re.sub(r'<#\d+>|<@!?&?\d+>', '', s)
    return s


# ── el lector ancho: el anuncio de cada servidor, como lo escribe ────────
#
# 🔴 LA PLANTILLA DE FFA NO ES LA DE TODOS. Dlx, 25/09/2026: *«cada sv tiene
# su forma de hacer sus cosas como anunciar cosas»*. Medido ese día sobre
# los últimos 263 mensajes de los 10 canales que escucha el vigía: el
# lector de la plantilla se perdía
#
#   DRA   «¡5 VIDAS LEGENDS - Edición #5!», TRAP SEASON, SEVEN STREET,
#         SATURN BATTLES, «## Torneo 🏆: Plaza Underground ##»
#   SR    GENESIS BATTLES (seis fechas), MITSUBISHI, FIRE RAP, NITRO KINGS,
#         POLO RALPH LAUREN, COPA FEDERACIÓN, INFINITY RAP
#   FFA   BELLAS ARTES, Plaza FFA
#
# O sea que de DRA —el servidor de la Liga— no avisaba NINGÚN evento.
#
# ⚠️ LO QUE TIENEN EN COMÚN NO ES LA FORMA, SON LOS CAMPOS. Cada servidor
# los escribe a su manera —`𝐎𝐑𝐆𝐀𝐍𝐈𝐙𝐀𝐃𝐎𝐑` en letras decoradas,
# `〔𝐑𝐀𝐍𝐆𝐎〕:`, `(ORGANIZADO):`, `↝**__CUPOS__**:`, `● FECHA:`,
# `Organizador 💼:` o el valor en la línea de abajo— pero son los mismos.
# Se normaliza cada línea (NFKD: la letra decorada vuelve a ser letra; sin
# tildes; mayúsculas; lo que no es letra, número o `:` es un espacio) y se
# pregunta si EMPIEZA con uno de estos nombres.
#
# ⚠️ VIVE TAMBIÉN EN `bot/avisos.js`, IGUAL: el vigía lee con eso. Los ata
# `bot/avisos_casos.json` — ver `bot/avisos_casos.py`.

#: (palabras, tipo, prioridad para el horario: menos es mejor). Las de más
#: palabras van antes: «HORA INSCRIPCIONES» no es la hora del evento.
VOCAB = (
    (('INICIO', 'DEL', 'TORNEO'), 'horario', 1),
    (('INICIO', 'DEL', 'EVENTO'), 'horario', 1),
    (('HORA', 'DE', 'INSCRIPCIONES'), 'inscripciones', 9),
    (('HORA', 'DE', 'INSCRIPCION'), 'inscripciones', 9),
    (('HORA', 'INSCRIPCIONES'), 'inscripciones', 9),
    (('HORA', 'INSCRIPCION'), 'inscripciones', 9),
    (('HORARIO', 'CONFIRMADO'), 'horario', 2),
    # 🔴 ANTES QUE «FECHA» Y «DIA», que se las comían: «📅 FECHA Y HORARIO»
    # de Snake Rap (SNAKE ARENA VOL. 2, 26/09/2026) salía como el campo
    # FECHA con el valor «Y HORARIO», y la marca de Discord de la línea de
    # abajo —la hora exacta del evento— no se leía nunca. El evento no
    # aparecía en «lo que viene» ni en su día del calendario.
    (('FECHA', 'Y', 'HORARIO'), 'horario', 2),
    (('FECHA', 'Y', 'HORA'), 'horario', 2),
    (('DIA', 'Y', 'HORARIO'), 'horario', 2),
    (('DIA', 'Y', 'HORA'), 'horario', 2),
    (('ORGANIZADO', 'POR'), 'organizador', 9),
    (('FORMATO', 'DE', 'COMPETENCIA'), 'modalidad', 9),
    # 🌀 FREESTYLE ZONE (FRZ, 14/10/2026): «⏳ | **EL TORNEO COMIENZA EN 10 MINUTOS**», sin dos puntos y con dos
    # palabras delante. Va también en `VOCAB` de bot/avisos.js
    (('EL', 'TORNEO', 'COMIENZA'), 'horario', 2),
    (('EL', 'TORNEO', 'EMPIEZA'), 'horario', 2),
    (('EL', 'TORNEO', 'ARRANCA'), 'horario', 2),
    (('EL', 'EVENTO', 'COMIENZA'), 'horario', 2),
    (('EL', 'EVENTO', 'EMPIEZA'), 'horario', 2),
    (('EL', 'EVENTO', 'ARRANCA'), 'horario', 2),
    (('INICIO',), 'horario', 1),
    (('HORARIOS',), 'horario', 2),
    (('HORARIO',), 'horario', 2),
    (('CUANDO',), 'horario', 2),
    (('ARRANCA',), 'horario', 2),
    (('COMIENZA',), 'horario', 2),
    (('EMPIEZA',), 'horario', 2),
    (('HORA',), 'horario', 3),
    (('FECHA',), 'fecha', 9),
    (('DIA',), 'fecha', 9),
    (('ORGANIZADORES',), 'organizador', 9),
    (('ORGANIZADORA',), 'organizador', 9),
    (('ORGANIZADOR',), 'organizador', 9),
    (('ORGANIZACION',), 'organizador', 9),
    (('ORGANIZACIOR',), 'organizador', 9),
    (('ORGANIZADO',), 'organizador', 9),
    (('ORGANIZA',), 'organizador', 9),
    (('CUPOS',), 'cupos', 9),
    (('CUPO',), 'cupos', 9),
    (('RANGOS',), 'rango', 9),
    (('RANGO',), 'rango', 9),
    (('MODALIDAD',), 'modalidad', 9),
    (('FORMATO',), 'modalidad', 9),
    (('PREMIOS',), 'premios', 9),
    (('PREMIO',), 'premios', 9),
    (('RECOMPENSA',), 'premios', 9),
    # 🆚 FVS (12/10/2026): «𝐁𝐄𝐍𝐄𝐅𝐈𝐂𝐈𝐎𝐒» y abajo «puntos de ascenso»
    (('BENEFICIOS',), 'premios', 9),
    (('BENEFICIO',), 'premios', 9),
    (('JURADOS',), 'jurado', 9),
    (('JURADO',), 'jurado', 9),
    (('JUECES',), 'jurado', 9),
    (('JUEZ',), 'jurado', 9),
    (('DJ',), 'dj', 9),
    (('HOST',), 'host', 9),
    (('INSCRIPCIONES',), 'inscripciones', 9),
    (('INSCRIPCION',), 'inscripciones', 9),
    # ⚠️ «Torneo 🏆: Plaza Underground» (DRA): el campo ES el nombre
    (('TORNEO',), 'titulo', 9),
)

#: un título así no es un evento: es la segunda parte de otro, o un resultado
NO_TITULOS = ('SUPLENTES', 'CLASIFICADOS', 'RESULTADOS', 'FELICIDADES',
              'CANCELAD', 'POSTERGAD', 'SE CANCELA', 'LLAVE', 'BRACKET')

# 📣 EL AVISO DE QUE ALGO EMPIEZA NO ES OTRO EVENTO (17/11/2026, Dlx: «veo que hay eventos llamados únanse a la llamada,
# wtf»). «UNANSE A LA LLAMADA!!» (CH), «¡INICIO LA COMPE! ENTRENN!!» (CH): un llamado con @everyone y una hora sumaba
# las dos señales y quedaba en el calendario como un evento más, sin llave. Se mira el nombre ya normalizado
# (`norm_linea`: mayúsculas, sin tildes). ⚠️ «ENTRENAMIENTO» sí puede ser un evento: por eso `ENTREN+` y un borde
NO_EVENTO = re.compile(r'(UNANSE|UNETE|ENTREN+(?![A-Z])|INICI[OA] LA COMPE|YA (?:INICIA|COMIENZA|EMPIEZA|EMPEZAMOS|ARRANCA)|'
                       r'EMPEZAMOS|ARRANCAMOS|COMENZAMOS|VENGAN A LA LLAMADA|A LA LLAMADA|CONECTENSE)')
# 👥 y la presentación del staff tampoco: un mensaje que sólo trae jurados, DJ, host u organizador («UN PLACER MOSTRAR AL
# EQUIPO DE TRABAJO DE ESTA NACIONAL», ACADEMIA, 07/11) presenta a la gente de un evento que ya se anunció
SOLO_STAFF = frozenset({'organizador', 'jurado', 'dj', 'host', 'mencion'})
# 🏷️ Y LO QUE ESTÁ DONDE VA EL NOMBRE PERO NO LO ES: la etiqueta de la plantilla sin llenar («NOMBRE», «NOMBRE DE LA
# COMPETENCIA», DDF), un encabezado («DATOS DEL EVENTO», ACADEMIA) o un campo que el lector no conocía («HORARIOS DE
# INSCRIPCION: ya», DDS). Ahí el evento SÍ es un evento: queda, con el nombre de su formato (`sin_nombre()`)
# ⚠️ «DETALLES DEL EVENTO» también (#531, FFA, 26/10/2026: el anuncio de Kravitz se leyó con ese nombre, la llave sin
# título lo heredó media hora después y MES AWARDS dijo «yinn, campeón de DETALLES DEL EVENTO»), y el «Inserte nombre
# de la compe» de la plantilla de FFA (#470, 14/10, que estaba en la llave). Punto 36 de la auditoría del 19/11
NO_NOMBRE = re.compile(r'(NOMBRE(?: (?:DEL?|DE LA) [A-Z]+)?\W*$|TITULO\W*$|DATOS DEL EVENTO|DETALLES DEL EVENTO|'
                       r'INSERTE (?:AQUI )?(?:EL )?NOMBRE|INFORMACION\b|INDICACIONES|'
                       r'RECOMENDACIONES|REGLAS\b|HORARIOS? DE INSCRIPCION|INSCRIPCIONES?\W*:)')


def sin_nombre(modalidad):
    """🏷️ El nombre de un evento cuyo título es una etiqueta sin llenar: «COMPE» y su formato («COMPE PANDILLAS»,
    «COMPE 1VS1»), o «COMPE SIN NOMBRE». Igual que `sinNombre()` de avisos.js"""
    m = re.sub(r'\s+', ' ', re.sub(r'<a?:\w+:\d+>|[^\w\s/+-]', ' ', str(modalidad or ''))).strip().upper()[:24]
    return 'COMPE ' + m if re.search(r'[A-Z0-9]', m) else 'COMPE SIN NOMBRE'


def norm_linea(s):
    """`↝**__𝐂𝐔𝐏𝐎𝐒__**: ♾️` -> `CUPOS :`. Ver el encabezado de esta parte.

    ⚠️ Las marcas de Discord salen antes, enteras: `<t:1789412400:t>` y
    `<a:reloj:123>` traen letras y `:` que parecerían campos.
    """
    import unicodedata
    s = re.sub(r'<a?:\w+:\d+>|<@!?&?\d+>|<#\d+>|<t:-?\d+(?::[a-zA-Z])?>', ' ',
               str(s or ''))
    s = unicodedata.normalize('NFKD', s)
    out = []
    for c in s:
        if unicodedata.category(c).startswith('M'):
            continue
        for u in c.upper():
            out.append(u if ('A' <= u <= 'Z' or '0' <= u <= '9' or u == ':')
                       else ' ')
    return ' '.join(''.join(out).split())


def campo_linea(nl):
    """`(tipo, prioridad, palabras)` si la línea normalizada es un campo.

    ⚠️ Y NO UNA ORACIÓN QUE EMPIEZA IGUAL: después del nombre tiene que
    venir `:`, nada (el valor está abajo), o pocas palabras —«- **PREMIO**
    ROL CAMPEÓN» de BELLAS ARTES no lleva dos puntos—.
    """
    toks = nl.replace(':', ' : ').split()
    for pal, tipo, pri in VOCAB:
        if tuple(toks[:len(pal)]) == pal:
            resto = toks[len(pal):]
            # «Torneo: X» es el nombre; «TORNEO SNAKE», un título
            if tipo == 'titulo' and (not resto or resto[0] != ':'):
                return None
            if not resto or resto[0] == ':' or len(resto) <= 8:
                return tipo, pri, len(pal)
            return None
    return None


def _frase(raw, c):
    """¿La línea es una ORACIÓN que empieza con el nombre de un campo de hora?

    🔴 «# HORARIOS PARA LA FINAL NACIONAL ALBICELESTE 🕚» (URBF, 02/10/2026)
    no es un horario: es el título de un mensaje para confirmar asistencia
    con reacciones. Contaba como el campo HORARIO —valor «PARA LA FINAL
    NACIONAL ALBICELESTE»—, así que el título salía de la línea de abajo
    («✅ - ESTE EMOJI CONFIRMA TU ASISTENCIA…») y el mensaje pasaba por un
    evento que «se está jugando ahora». Dlx lo vio en el Inicio.

    ⚠️ La señal no es un umbral nuevo: sin dos puntos, tres palabras o más,
    y NINGÚN número ni marca de hora de Discord. Un horario de verdad trae
    una hora —«HORA 22:00», «EMPIEZA EN 10 MINUTOS», `<t:…>`— o los dos
    puntos —«HORARIO: ya arrancamos»—. Los números se miran después de
    normalizar, así «𝟐𝟎:𝟑𝟎» cuenta.
    """
    if not c or c[0] != 'horario':
        return False
    resto = norm_linea(raw).replace(':', ' : ').split()[c[2]:]
    return (len(resto) >= 3 and resto[0] != ':'
            and not re.search(r'[0-9]', ''.join(resto))
            and '<t:' not in str(raw or ''))


def campo_de(raw):
    """El campo de una línea cruda: `campo_linea()` sobre `norm_linea()`,
    salvo que sea una frase (ver `_frase()`). Lo mismo que `campoDe()` de
    `bot/avisos.js`."""
    c = campo_linea(norm_linea(raw))
    return None if _frase(raw, c) else c


def _dos_puntos(s):
    """Dónde están los dos puntos del campo: el primero fuera de `<…>`."""
    dentro = 0
    for i, c in enumerate(s):
        if c == '<':
            dentro += 1
        elif c == '>' and dentro:
            dentro -= 1
        elif c in ':：' and not dentro:
            return i
    return -1


def _valor_linea(raw, k, siguientes):
    """El valor de un campo: lo que sigue a los dos puntos; si no hay dos
    puntos, lo que queda de la línea; si eso está vacío, la línea de abajo
    —salvo que sea otro campo—."""
    r = _limpio(raw)
    i = _dos_puntos(r)
    if i >= 0:
        v = _valor(r[i + 1:])
        if v:
            return v
    else:
        resto = ' '.join(norm_linea(r).replace(':', ' : ').split()[k:])
        if resto:
            return resto
    for s in siguientes[:3]:
        if s.strip():
            if campo_de(s):
                return ''
            return _valor(_limpio(s))
    return ''


def campos_lineas(texto):
    """`{tipo: valor}` de las líneas que son campos, con el lector ancho.

    El horario se queda con el de más prioridad: INICIO DEL TORNEO gana a
    HORARIO, y HORARIO a HORA. Del resto, el primero.
    """
    lineas = str(texto or '').splitlines()
    out, pri = {}, {}
    for i, raw in enumerate(lineas):
        c = campo_de(raw)
        if not c:
            continue
        tipo, p, k = c
        if tipo in out and tipo != 'horario':
            continue
        v = _valor_linea(raw, k, lineas[i + 1:])
        # 🔴 UN HORARIO CON HORA LE GANA A UNO SIN NÚMEROS, aunque su etiqueta valga menos (DISCORD STYLE 20, DDS,
        # 08/11/2026): «🌎 HORARIOS INTERNACIONALES» es un título —la tabla de países va abajo— y le ganaba a
        # «🕖 HORA: 7:00 PM 🇵🇪», así que el evento quedaba sin hora. Igual que `camposLineas()` de bot/avisos.js
        if tipo == 'horario':
            p = (0 if re.search(r'\d|<t:', v or '') else 1, p)
        if tipo in out and pri[tipo] <= p:
            continue
        out[tipo], pri[tipo] = v, p
    return out


def _tarjeta(m):
    """El nombre de la tarjeta del Centro de Competencias de DRA, o `''`.

    La publica su bot como un embed —`🏆 NOMBRE` y «¡Inscríbete presionando
    el botón de abajo!»— sin texto en el mensaje, así que el lector de
    texto no la ve.
    """
    for e in (m.get('embeds') or []):
        t = str(e.get('title') or '').strip()
        if t.startswith('🏆') and 'INSCRIB' in norm_linea(e.get('description')):
            return t[1:].strip()[:70]
    return ''


def campo(texto, nombre):
    """El valor de un campo de la plantilla, o `''`.

    ⚠️ LAS DOS FORMAS. Medido sobre los anuncios reales de FFA:

        __`ORGANIZADOR:Lewis`__      el valor adentro del backtick
        __`ORGANIZADOR:`__ @nacho    el valor afuera

    Un patrón que pida sólo una deja la mitad de los anuncios sin
    organizador — y sin fallar, que es lo que lo haría difícil de ver.
    """
    t = _limpio(texto)
    # el nombre puede traer alternativas —`HORARIO|INICIO…`—: en un grupo
    # que no captura, para que el valor siga siendo el grupo 1
    nombre = '(?:%s)' % nombre
    # 1 · adentro:  __`CAMPO: valor`__
    m = re.search(r'`\s*%s\s*:\s*([^`\n]*)`' % nombre, t, re.I)
    if m and m.group(1).strip():
        return m.group(1).strip().replace(':infinity:', '∞')
    # 2 · afuera:   __`CAMPO:`__ valor
    m = re.search(r'`\s*%s\s*:?\s*`__?\s*([^\n]*)' % nombre, t, re.I)
    if m and m.group(1).strip():
        return _valor(m.group(1))
    # 3 · sin backticks:  CAMPO: valor
    #
    # 🔴 Y CON LA NEGRITA EN EL MEDIO: `**ORGANIZADOR**: …`. Es como escribe
    # Snake Rap, y con `CAMPO\s*:` no matcheaba ningún campo: el anuncio
    # tenía cinco y el lector contaba cero, así que lo tiraba por «no
    # parece un anuncio». Medido el 24/09/2026 con sus tres últimos.
    #
    # ⚠️ LOS ESPACIOS, SOLO HORIZONTALES. Con `\s` el hueco después de los
    # dos puntos cruzaba el salto de línea: el organizador de Snake Rap es
    # una mención —`_limpio()` la saca— y el campo vacío se quedaba con la
    # línea siguiente, «◾️ HORA INSCRIPCIONES».
    m = re.search(r'\b%s[*_~ \t]*:[*_~ \t]*([^\n]+)' % nombre, t, re.I)
    return _valor(m.group(1)) if m else ''


#: los nombres de campo de la plantilla, para detectar una captura que
#: se pasó de largo. Ver `_valor()`.
_OTROS_CAMPOS = re.compile(
    r'\b(ORGANIZADOR|CUPOS|RANGO|MODALIDAD|PREMIOS|HORARIO|JURADO|DJ|HOST|'
    r'INDICACIONES|LINK)\s*:', re.I)


def _valor(s):
    """El valor sin el adorno de Markdown, **sin comerse el nombre**.

    🔴 `strip(' _*`')` LE SACABA EL `_` FINAL A `@nachonc_`, que es parte
    del usuario. El `__` de Markdown se saca como **par**, no como
    caracteres sueltos: son dos cosas distintas que se escriben igual, y
    limpiar de más cambia el dato sin fallar.

    🔴 Y UNA CAPTURA QUE SE PASO DE LARGO NO ES UN VALOR. Cuando el
    campo viene vacío —`__`ORGANIZADOR:`__` y nada más en la línea— el
    patrón alcanzaba a agarrar el cierre o el campo siguiente, y el
    organizador quedaba en `**`, `🎫 CUPOS: 16` o `JURADO:`. Medido:
    **3 de los 8 organizadores** eran eso.

    ⚠️ La señal es exacta y no un umbral: si lo capturado contiene
    **otro nombre de campo**, la captura se pasó. Y si después de sacar
    el adorno no queda ninguna letra ni número, no era un valor.
    """
    s = re.sub(r'__(.*?)__', r'\1', str(s or ''))
    s = re.sub(r'\*\*(.*?)\*\*', r'\1', s)
    # ⚠️ NO SE SACA `_` ACA: el par `__` ya lo quitó el regex de arriba,
    # y un `_` suelto al final es parte del nombre. Se comió el de
    # `@nachonc_` dos veces en esta misma función — la segunda, después
    # de escribir el comentario que dice que no hay que hacerlo.
    s = s.strip().strip('`').strip(' *')
    # 🔴 Y EL ADORNO QUE QUEDÓ SIN PAR, adelante o al final: «__ ⭐ 4:45PM»,
    # «EN 15 __», «__** <t:…>». Al final sólo en tandas —`__`, `**`— para no
    # comerse el `_` de `@nachonc_` (ver arriba).
    s = s.lstrip(' *_`~')
    s = re.sub(r'(?:\*\*|__|`|~~)+\s*$', '', s).strip()
    if _OTROS_CAMPOS.search(s):
        return ''
    if not re.search(r'[\w]', s, re.UNICODE):
        return ''
    # «CUPOS: :infinity:» adentro de un código no lo convierte Discord, y salía así en la página y en el aviso del
    # celular (03/10/2026). Después de mirar si hay letras: «∞» solo no las tiene. Igual en `valor()` de avisos.js
    return s.replace(':infinity:', '∞')


def nombre_de(texto):
    """El nombre del evento: el título de la plantilla.

    ⚠️ ES LA PRIMERA LINEA CON ADORNO, no la primera línea. Los anuncios
    abren con `# ` o con `** • … • **` y a veces traen una fila de
    `▬▬▬` antes; tomar la primera línea a secas devolvía la fila de
    guiones.
    """
    lineas = _limpio(texto).splitlines()
    valor_abajo = False
    reserva = ''
    for i, l in enumerate(lineas):
        # 🆚 EL TÍTULO DE PUROS EMOJIS (FVS, 13/09/2026: «# 👀👀👀 #», un evento sorpresa): es el nombre que puso el
        # organizador, y queda de reserva por si no hay otro
        if not reserva and re.match(r'\s*#', l) and not re.search(r'[^\W_]', l.replace('#', '')) \
                and re.search('[\U0001F300-\U0001FAFF]', l):
            reserva = re.sub(r'[#\s]+', '', l)[:20]
            continue
        # una línea que ya es un campo no es el título (con el lector ancho:
        # `〔𝐎𝐑𝐆𝐀𝐍𝐈𝐙𝐀𝐃𝐎𝐑〕:` también es un campo)
        c = campo_de(l)
        if c:
            # 🔑 Y SI SU VALOR VA EN EL RENGLÓN DE ABAJO, ESE RENGLÓN TAMPOCO (FVS, 12/10/2026): «# 𝐁𝐄𝐍𝐄𝐅𝐈𝐂𝐈𝐎𝐒» y
            # abajo «puntos de ascenso» —con un título de puros emojis, «👀👀👀», el evento se llamaba así—
            valor_abajo = not _valor_linea(l, c[2], [])
            continue
        if valor_abajo and l.strip():
            valor_abajo = False
            continue
        # ⚠️ «ETIQUETA:» no es el título… SALVO UN ENCABEZADO CON VALOR (ACADEMIA, 12/11/2026): «# RBCW: LATAM 🌐» es el
        # nombre de la nacional, y saltándolo el evento se llamaba con la oración de abajo, «NUESTRO SIGUIENTE DESTINO
        # ES PARA REPRESENTAR A TODO EL CONTINENTE!!!». Los campos de verdad («# FORMATO : 1vs1») ya los tomó
        # `campo_de()` arriba, y un encabezado sin valor («## HORARIOS :») se sigue saltando
        if re.match(r'\s*[A-ZÁÉÍÓÚÑ]+\s*:', _sin_md(l)) and not _encabezado_con_valor(l):
            continue
        t = _titulo(l)
        # ⚠️ y una oración no es un nombre: «ANTES DE ESE MENSAJE NO PONGAN NINGUN OTRO.», «INSCRIBANSE CON SU AKA…
        # EJEMPLO. (Colesito )» (FVS). Seis palabras o más y un punto al final o seguido de otra palabra —«VOL. 1» no—
        if t and not (len(t.split()) >= 6 and re.search(r'\.\s*$|\.\s+[^\W\d_(]|\.\s+\(', t)):
            return t
    return reserva


def _encabezado_con_valor(l):
    """¿Un encabezado de Markdown (`#`, `##`, `###`) con letras después de los dos puntos? «# RBCW: LATAM 🌐» sí;
    «## HORARIOS :» y «REGLAS: …» sin `#`, no."""
    if not re.match(r'\s*#{1,3}\s', str(l or '')):
        return False
    s = _sin_md(l)
    return bool(re.search(r'[^\W\d_]', s[s.find(':') + 1:]))


def _sin_md(l):
    """La línea sin el Markdown de Discord: negritas, subrayados, código,
    encabezados (`#`), citas (`>`) y el `-#` de texto chico."""
    s = str(l or '')
    for x in ('**', '__', '~~', '`', '*'):
        s = s.replace(x, '')
    return s.strip().lstrip('#>-').strip()


_ADORNO = re.compile(r'^[^\w¿¡]+|[^\w\)\]!?.]+$', re.UNICODE)


def _titulo(l):
    """Una línea -> el título limpio, o `''` si no sirve de título."""
    # ⚠️ la marca de hora de Discord tampoco: «*<t:1788470340:d>*» sola en
    # una línea quedaba como un título «t:1788470340:d»
    s = re.sub(r'@everyone|@here|https?://\S+|<t:-?\d+(?::[a-zA-Z])?>', '',
               _sin_md(l))
    # la línea de adorno no tiene letras
    # 🔴 Y LA LETRA DECORADA ES LETRA (FVS, 12/10/2026): «# 𝐅𝐎𝐑 𝐅𝐀𝐈𝐓𝐇» no tenía ninguna de éstas y se saltaba;
    # «𝐋𝐀 𝐒𝐔𝐏𝐄𝐑𝐕𝐈𝐕𝐄𝐍𝐂𝐈𝐀 … #4» pasaba sólo por el «4». Se mira normalizada, como sale al final
    import unicodedata as _u
    if not re.search(r'[A-Za-zÁÉÍÓÚÑáéíóúñ0-9]', _u.normalize('NFKC', s)):
        return ''
    # 🔴 EL TITULO VIENE ENVUELTO: `• 🉐 ╎NOMBRE ╎ 🉐 •`. Si hay
    # separadores `╎`, el nombre es lo del MEDIO; el resto son
    # adornos que cambian en cada anuncio.
    if '╎' in s:
        partes = [x.strip() for x in s.split('╎') if x.strip()]
        if partes:
            s = max(partes, key=len)
    # y los otros envoltorios: `❪🗽❫『GENESIS BATTLES』`, `〈🟣〈INFINITY RAP〉〉`
    for a, b in (('『', '』'), ('「', '」'), ('〈', '〉')):
        i = s.find(a)
        j = s.find(b, i + 1) if i >= 0 else -1
        if i >= 0 and j > i:
            s = s[i + 1:j]
            break
    # un paréntesis o corchete que sólo guarda un emoji: «[👑] POLO … [👑]»
    s = re.sub(r'[\[(][^\w\[\]()]*[\])]', ' ', s, flags=re.UNICODE)
    # lo que queda no puede empezar ni terminar en un emoji suelto, ni en el
    # `_` de una cursiva, ni en un paréntesis o corchete sin su par
    # —«( NITRO KINGS )», «🔥 [Plaza FFA] 🔥»—
    s = _ADORNO.sub('', s).strip('_ ')
    if s.startswith('(') and s.endswith(')'):
        s = s[1:-1].strip()
    if s.endswith(')') and '(' not in s:
        s = s[:-1]
    if s.endswith(']') and '[' not in s:
        s = s[:-1]
    s = _ADORNO.sub('', s).strip('_ ')
    # 🔑 LA LETRA DECORADA SE LEE COMO LETRA: «𝐋𝐀 𝐒𝐔𝐏𝐄𝐑𝐕𝐈𝐕𝐄𝐍𝐂𝐈𝐀…» es «LA
    # SUPERVIVENCIA…», que es como se busca y como se ve en todos lados
    import unicodedata
    s = unicodedata.normalize('NFKC', s)
    return re.sub(r'\s+', ' ', s)[:70] if len(s) >= 3 else ''


def cupos(s):
    """`'12 / 16'` -> `(12, 16)`. `(None, None)` si no se entiende.

    ⚠️ HAY ANUNCIOS CON `CUPOS: 12/16/24/32/36` y con `CUPOS: ♾️`. El
    primero es una lista de tamaños posibles y el segundo es «sin
    límite»: ninguno de los dos es «12 de 16», así que no se fuerza.
    """
    nums = re.findall(r'\d+', str(s or ''))
    if len(nums) == 2:
        return int(nums[0]), int(nums[1])
    return None, None


def huella_cuenta(cuenta):
    """La huella de una cuenta de Discord (16 hex), o `''` sin cuenta.

    🔑 PARA SABER QUE EL ANUNCIO Y LA LLAVE LOS PUBLICÓ LA MISMA PERSONA sin
    guardar la cuenta: `datos/anuncios.json` va al repo público. Es la misma
    huella que `llaves_a_entrada.huella_autor()` y que `datos/autores_llaves.json`
    —si cambia acá, cambia allá—. Ver `llaves_a_entrada.anuncio_de_llave()`.
    """
    import hashlib
    x = str(cuenta or '').strip()
    return hashlib.sha1(('lg-autor:' + x).encode('utf-8')).hexdigest()[:16] if x else ''


#: lo que en un campo de jurado, host o DJ no es una persona
NO_PERSONA = re.compile(r'^(?:@?(?:everyone|here)|tod[oa]s?|invitad\w*|jurados?\b.*|por definir|a definir|tba|'
                        r'n/?a|no hay|ninguno|sin dj|(?:o\s+)?quien\s+sea|cualquiera|-+|\?+)$', re.I)
#: «yo», «@Yo», «CAPAZ yo»: quien publicó el anuncio
YO = re.compile(r'^(?:capaz\s+)?@?yo\b', re.I)
#: los campos de la gente del evento, como los escribe cada servidor (`CAMPOS_LINEA` ya los reconoce)
STAFF_CAMPOS = {'jurado': r'JURADOS?|JUECES|JUEZ', 'host': r'HOST', 'dj': r'DJ'}


def staff_de(m):
    """`{'jurado': [...], 'host': [...], 'dj': [...]}` del anuncio `m`, sin los vacíos; y `autor`, quien lo publicó.

    🔑 Dlx, 08/10/2026: *«que ponga quién lo organiza y si es que el bot detecta quiénes son los jurados, hosts y dj,
    de los canales del bot vigía»*. El lector ya reconocía esos campos —para que no se colaran en el organizador— y los
    tiraba. Medido ese día sobre 142 anuncios: 40 dicen el host, 20 el jurado y 18 el DJ.

    ⚠️ LO QUE NO ES UNA PERSONA SE VA: «HOST: @everyone» (URBF lo llama así), «TODOS», «Jurados invitados ✨», «???».
    ⚠️ «yo» —y «@Yo», «CAPAZ yo»— es quien publicó el anuncio, y la mención `<@id>` es el nombre que Discord manda
    resuelto en el mismo mensaje, como hace `parsear()` con el organizador.
    """
    au = m.get('author') or {}
    autor = _nombre_visible(au.get('global_name') or au.get('username'))
    men = {str(x.get('id')): _nombre_visible(x.get('global_name') or x.get('username'))
           for x in (m.get('mentions') or [])}
    # ⚠️ LA MENCIÓN VA COMO FICHA HASTA EL FINAL: un nombre visible trae «|», «-» o espacios
    # («Flennzs | ⛩️»), y partido por los separadores eran dos personas
    fichas = []

    def ficha(mm):
        n = men.get(mm.group(1))
        if not n:
            return ' '
        fichas.append(n)
        return ' QQM%dQQ ' % (len(fichas) - 1)
    txt = re.sub(r'<@!?(\d+)>', ficha, m.get('content') or '')
    anchos = campos_lineas(txt)
    out = {}
    for k, pat in STAFF_CAMPOS.items():
        v = campo(txt, pat) or anchos.get(k) or ''
        gente = []
        v = re.sub(r'[└├│┗┣•·▸➢*_`@]', ' ', v)
        for p in re.split(r'\s+-\s+|\s*[,/|&+]\s*|\s+y\s+|\s+(?=QQM\d+QQ)|(?<=QQ)\s+', v):
            p = p.strip(' .:')
            mf = re.fullmatch(r'QQM(\d+)QQ', p)
            p = fichas[int(mf.group(1))] if mf else _nombre_visible(re.sub(r'QQM\d+QQ', '', p))
            if YO.match(p):
                p = autor
            if re.search(r'\w', p) and not NO_PERSONA.match(p) and '???' not in p and len(p) <= 32 \
                    and p not in gente:
                gente.append(p)
        if gente:
            out[k] = gente[:6]
    # 🆚 «DJ Y HOST» en un solo renglón (FVS): la misma gente para los dos
    junto = unicodedata.normalize('NFKC', txt)
    if 'dj' in out and 'host' not in out and re.search(r'\bDJ\s*(?:Y|&|/|\+)\s*HOST', junto, re.I):
        out['host'] = list(out['dj'])
    if 'host' in out and 'dj' not in out and re.search(r'\bHOST\s*(?:Y|&|/|\+)\s*DJ\b', junto, re.I):
        out['dj'] = list(out['host'])
    return out, autor


#: la etiqueta del organizador en su renglón: «ORGANIZADOR», «ORGANIZADORES», «ORGANIZA», «ORGANIZADO POR»
ORG_ETIQUETA = re.compile(r'ORGANIZ(?:ADOR(?:ES|A)?|ACI[OÓ]N|ADO(?:\s+POR)?|A)\b', re.I)


def organizadores(m):
    """👥 `[{'n': nombre, 'id': cuenta o ''}]`: quiénes organizan, DE A UNO y con su cuenta cuando se sabe.

    🔑 Dlx, 14/10/2026 (con «Cómo se juega»): *«asegurate que los organizadores tengan su foto y perfil»*. El
    `organizador` de `parsear()` es un texto, y fallaba de tres maneras, las tres medidas ese día:

        LA BELLA ARTE … VOL 6   «FLENNZS 🇲🇽 + LEWITO 🇦🇷 + AX 🇻🇪»   →  «FLENNZS LEWITO AX», UNA persona
        LA REDENCIÓN VOL.4      «__`ORGANIZADOR:`__ <@…>🇨🇱»        →  vacío (la «`» después de los dos puntos)
        DEM UZBEKISTAN          «ORGANIZADOR: Yo»                    →  el nombre de Discord de quien publicó

    Acá se lee el RENGLÓN CRUDO: las banderas y los emojis separan como un «+», la mención es la cuenta (Discord la
    manda resuelta en `mentions`) y «yo» es quien publicó, con SU cuenta. ⚠️ Lo que no está separado no se parte:
    «MR STILL BALLIN» es una persona, y adivinar dónde termina un nombre es interpretar identidades.
    """
    au = m.get('author') or {}
    autor = (_nombre_visible(au.get('global_name') or au.get('username')), str(au.get('id') or ''))
    men = {str(x.get('id')): _nombre_visible(x.get('global_name') or x.get('username'))
           for x in (m.get('mentions') or [])}
    linea = ''
    # las letras de fantasía (𝐎𝐑𝐆𝐀𝐍𝐈𝐙𝐀𝐃𝐎𝐑, FVS) pasadas a comunes, como `_nombre_visible()`
    ls = [''.join(unicodedata.normalize('NFKC', c) if 0x1D400 <= ord(c) <= 0x1D7FF else c for c in l)
          for l in str(m.get('content') or '').splitlines()]
    for j, l in enumerate(ls):
        e = ORG_ETIQUETA.search(l)
        # ⚠️ la etiqueta abre el renglón (antes, sólo viñetas, emojis o formato): «Entra cuando los organizadores
        # hagan el anuncio…» es una regla, no el campo
        if e and not re.search(r'[^\W\d_]', l[:e.start()]):
            linea = l[e.end():]
            # y el valor en el renglón de abajo (FVS: «# ➤ 𝐎𝐑𝐆𝐀𝐍𝐈𝐙𝐀𝐃𝐎𝐑 :» y abajo «# 𐬺 yo»)
            if not re.search(r'\w', re.sub(r'<a?:\w+:\d+>', '', linea)) and j + 1 < len(ls):
                linea = ls[j + 1]
            break
    # lo de adelante de la etiqueta: los dos puntos, el formato y la viñeta («:`__ », «** », «⇢ », «# 𐬺 »)
    # 🔴 Y EL SELECTOR DE VARIANTE (U+FE0F) Y EL UNIDOR (U+200D) que dejan los emojis (pasada del 19/10/2026): «️: SHADOW»
    # quedaba con eso adelante y no era un nombre, y seis anuncios de la T1 perdían a su organizador
    linea = re.sub(r'^[\s*_`~:|>⇢→↝#➤▸►└├╰┈𐬺\-\ufe0f\u200d]+', '', linea)
    fichas = []

    def ficha(mm):
        fichas.append(mm.group(1))
        return ' + QQM%dQQ + ' % (len(fichas) - 1)
    linea = re.sub(r'<@!?(\d+)>', ficha, linea)
    # 🔴 la mención de un ROL (`<@&id>`) o de un canal no es nadie: antes el `&` la partía en dos y su número llegaba a la
    # página como un organizador («1130…738> ORGANIZADOR», pasada del 19/10/2026)
    linea = re.sub(r'<@&\d+>|<#\d+>', ' + ', linea)
    # las banderas y los emojis del servidor separan: «FLENNZS <a:MEXICO:…> + LEWITO»
    linea = re.sub(r'<a?:\w+:\d+>', ' + ', linea)
    linea = re.sub('[\U0001F1E6-\U0001F1FF]{2}', ' + ', linea)
    out = []
    for p in re.split(r'\s+-\s+|\s*[,/|&+]\s*|\s+y\s+', linea):
        p = re.sub(r'[*`~]|__', '', p).strip(' .:\ufe0f\u200d')
        mf = re.fullmatch(r'QQM(\d+)QQ', p)
        if mf:
            did = fichas[int(mf.group(1))]
            n, i = men.get(did, ''), did
        elif YO.match(p):
            n, i = autor
        else:
            # sin los emojis sueltos de adelante o de atrás («💻 Lewis»), que no son parte del nombre
            n = ''.join(c for c in _nombre_visible(p) if unicodedata.category(c) not in ('So', 'Sk', 'Cf')).strip()
            i = ''
        # ni la conjunción suelta ni la etiqueta misma («… y <@&rol> ORGANIZADOR»)
        if n.lower() in ('y', 'e', 'and') or ORG_ETIQUETA.fullmatch(n):
            continue
        if n and re.search(r'\w', n) and not NO_PERSONA.match(n) and '???' not in n and len(n) <= 32 \
                and all(x['n'].lower() != n.lower() for x in out):
            out.append({'n': n, 'id': i})
    return out[:6]


def _nombre_visible(s):
    """El nombre como se lee: sin el guion o el signo de adelante («- 𝘾𝙍𝙊𝙉𝙊𝙓 🇨🇱», «! DSM-5») y con las letras de
    fantasía (U+1D400…) pasadas a comunes, como `escuchar.plano()`."""
    s = ''.join(unicodedata.normalize('NFKC', c) if 0x1D400 <= ord(c) <= 0x1D7FF else c for c in str(s or ''))
    # y la viñeta de la plantilla: «# 𐬺 yo» (FVS), «└ @Pipas» (DDF), «➤ X»
    return s.strip().lstrip('-!@·•~#➤▸►└├╰┈𐬺 ').strip()


def parsear(m, servidor, canal, guild=''):
    """Un mensaje -> un anuncio, o `None` si no parece uno."""
    txt = m.get('content') or ''
    # 🔑 EL LECTOR ANCHO: los campos como los escribe cada servidor (ver
    # `campos_lineas()`), y la tarjeta del Centro de Competencias de DRA,
    # que no trae texto.
    anchos = campos_lineas(txt)
    tarjeta = '' if txt.strip() else _tarjeta(m)
    nom = tarjeta or _titulo(anchos.get('titulo') or '') or nombre_de(txt)
    org = campo(txt, CAMPOS['organizador'])
    # ⚠️ EL ORGANIZADOR COMO MENCIÓN —`ORGANIZADOR: <@123…>`, que es como lo
    # escribe Snake Rap— lo borra `_limpio()`. El nombre viene en el mismo
    # mensaje: Discord manda las menciones resueltas en `mentions`, así que
    # no hace falta ninguna llamada más.
    if not org:
        mm = re.search(r'ORGANIZADOR[*_~ \t]*:[*_~ \t]*<@!?(\d+)>', txt, re.I)
        if mm:
            u = next((x for x in (m.get('mentions') or [])
                      if str(x.get('id')) == mm.group(1)), None)
            if u:
                org = '@' + (u.get('global_name') or u.get('username') or '')
    # 🔴 LA FIRMA ES TENER AL MENOS DOS CAMPOS DE LA PLANTILLA, no tener
    # un título. En estos canales también se pega un link suelto, un
    # `@everyone` o una tabla de clasificados, y todos tienen «primera
    # línea con letras». Pedir dos campos separa el anuncio del resto
    # sin ningún umbral inventado.
    puestos = {k: campo(txt, v) for k, v in CAMPOS.items()}
    # ⚠️ LA PLANTILLA MANDA donde la hay —así FFA lee igual que siempre— y
    # el lector ancho completa lo que ella no ve.
    for k in puestos:
        if not puestos[k] and anchos.get(k):
            puestos[k] = anchos[k]
    if not org:
        org = anchos.get('organizador') or ''
    # 🆚 SIN LA VIÑETA, Y «YO» ES QUIEN PUBLICÓ (FVS, 12/10/2026): «# 𐬺 yo» llegaba así a la página, y los «yo»
    # de Urban Freestyle se contaban en la Copa de la Liga como UNA persona llamada «yo»
    staff, autor = staff_de(m)
    # 🔑 LA CUENTA de cada uno del staff, cuando se sabe: la mención trae su ID, y «yo» es el de quien publicó. Con el
    # nombre solo, «John pork» —su nombre de Discord— no se unía con Adriagner, el de la Lista (Dlx, 18/10/2026: «este
    # es John pork, aka Adriagner»). Va aparte (`staff_cuentas`, {nombre: id}): `staff` sigue siendo de nombres
    _au = m.get('author') or {}
    _por = {_nombre_visible(x.get('global_name') or x.get('username')): str(x.get('id'))
            for x in (m.get('mentions') or []) if x.get('id')}
    if autor and _au.get('id'):
        _por.setdefault(autor, str(_au['id']))
    staff_cuentas = {n: _por[n] for ns in staff.values() for n in ns if n in _por}
    org = re.sub(r'^[#\s➤▸►└├╰┈𐬺]+', '', str(org or '')).strip()
    if YO.match(org) and autor:
        org = autor
    # 🔴 Y CUENTAN LOS CAMPOS PRESENTES, no sólo los que traen valor: en
    # «(RANGO)» sin nada al lado, la forma ya dice que es un anuncio.
    tipos = {k for k, v in puestos.items() if v} | \
        {k for k in anchos if k != 'titulo'}
    if tarjeta:
        tipos |= {'tarjeta', 'boton'}
    # ⚠️ UNA HORA Y UN @everyone TAMBIÉN SON DOS SEÑALES: el RAMDOM de DRA
    # trae sólo «HORARIOS» con la lista por país, y a todos llamados.
    if ('horario' in tipos or 'fecha' in tipos) and \
            ('@everyone' in txt or '@here' in txt):
        tipos.add('mencion')
    if len(tipos) < 2 or not nom:
        return None
    # ⚠️ Un título así no es un evento: es la segunda parte de uno
    # («SUPLENTES»), un resultado («FELICIDADES»), o una prueba del sistema
    # de competencias de DRA, que se llaman «prueba» a secas.
    n = norm_linea(nom)
    if n.startswith(NO_TITULOS) or n == 'PRUEBA':
        return None
    # 📣 ni el «¡únanse, ya empieza!» ni la presentación del staff (ver `NO_EVENTO` y `SOLO_STAFF`)
    if NO_EVENTO.match(n) or not (tipos - SOLO_STAFF):
        return None
    # 🏷️ la etiqueta sin llenar o un encabezado no son el nombre: el evento queda, nombrado por su formato
    if NO_NOMBRE.match(n):
        nom = sin_nombre(puestos.get('modalidad'))
    a, b = cupos(puestos.get('cupos'))
    # 🔑 SIN HORARIO, LA MARCA DE DISCORD DE CUALQUIER PARTE DEL MENSAJE. Es
    # la hora exacta del evento (`cuando.momento()` le da prioridad), la
    # pongan bajo el nombre que la pongan. ⚠️ Va DESPUÉS de decidir si es un
    # anuncio: sólo completa el valor, no suma una señal.
    if not puestos.get('horario'):
        mk = re.search(r'<t:\d{9,11}(?::[tTfFR])?>', txt)
        if mk:
            puestos['horario'] = mk.group(0)
    return {
        'nombre': nom, 'servidor': servidor, 'canal': canal,
        'msg_id': m.get('id'), 'cuando': (m.get('timestamp') or '')[:19],
        # 🔑 PARA PODER LINKEAR AL ANUNCIO. Dlx, 24/09/2026: «lo que se
        # viene proximamente, EN VIVO (con el link del canal o
        # invitacion)». Un link de Discord es
        # `discord.com/channels/<guild>/<canal>/<mensaje>` y los tres
        # existen justo aca, al leer — despues no: `datos/anuncios.json`
        # guardaba el NOMBRE del canal y el id del mensaje, y con eso no
        # se puede armar nada.
        'canal_id': m.get('channel_id') or '', 'guild_id': guild or '',
        'organizador': org,
        # 👥 y DE A UNO, con su cuenta cuando se sabe (14/10/2026): ver `organizadores()`
        'orgs': organizadores(m),
        # 🔑 QUIÉN LO PUBLICÓ, como huella: una llave sin título se reconoce
        # por la hora y, si hay dos anuncios a esa hora, por quién publicó
        # los dos (Dlx, 03/10/2026). Ver `llaves_a_entrada.anuncio_de_llave()`
        'autor_h': huella_cuenta((m.get('author') or {}).get('id')),
        'cupos_texto': puestos.get('cupos') or '',
        'inscriptos': a, 'cupo_total': b,
        'rango': puestos.get('rango') or '',
        'modalidad': puestos.get('modalidad') or '',
        'horario': puestos.get('horario') or '',
        # 🔑 PARA SABER CUÁNDO NO ADIVINAR EL DÍA de «22:30 🇨🇱»: ver
        # `cuando.hora_bandera()`
        'fecha': puestos.get('fecha') or anchos.get('fecha') or '',
        'premios': puestos.get('premios') or '',
        # ⚖️ jurado, host y DJ, y quien lo publicó (Dlx, 08/10/2026): ver `staff_de()`
        'staff': staff, 'autor': autor, 'staff_cuentas': staff_cuentas,
    }


# ── lo que guardó el vigía ────────────────────────────────────────────
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'


def del_vigia():
    """Las inscripciones que el vigía leyó cada minuto (`/avisos/inscritos`),
    en la forma de `leer()`. `[]` si no contesta.

    🔑 Dlx, 29/09/2026: *«tienes que estar chequeando las inscripciones
    constantemente»*. Los organizadores limpian el canal después del evento,
    y este lector pasa cada media hora: lo que se anotaba y se borraba en el
    medio no quedaba en ningún lado. El vigía (`bot/avisos.js`) lo lee cada
    minuto mientras hay un evento y lo guarda tres días.

    ⚠️ CON LA MISMA REGLA DE ACÁ (`es_inscripcion`, hasta 60 letras): el vigía
    guarda todo lo del canal, charla incluida.
    ⚠️ LA CLAVE SALE DEL TOKEN DEL BOT (`claveCiclo()` del Worker): la ruta
    trae Discord IDs y no es pública.
    """
    import datetime as dt
    import requests
    import fotos as F
    try:
        k = CC.clave(F.env('DISCORD_TOKEN'))
        r = requests.get(WORKER + '/avisos/inscritos', headers={'x-lg-ciclo': k}, timeout=20)
        filas = (r.json() or {}).get('inscritos') or [] if r.ok else []
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ el vigía no dio sus inscripciones (%s)' % str(e)[:60])
        return []
    out = []
    for f in filas:
        txt = (f.get('texto') or '').strip()
        if not txt or len(txt) > 60 or not es_inscripcion(txt) or not f.get('id'):
            continue
        cuando = dt.datetime.fromtimestamp(int(f.get('pub') or 0) / 1000.0, dt.timezone.utc)
        out.append({'servidor': f.get('sv') or '', 'canal': f.get('nombre') or '',
                    'texto': txt[:60], 'quien': f.get('autor') or '',
                    'discord_id': f.get('autor_id') or '', 'msg_id': str(f['id']),
                    'cuando': cuando.strftime('%Y-%m-%dT%H:%M:%S')})
    return out


# ── los anuncios que son una imagen ──────────────────────────────────
# 🖼️ Dlx, 05/10/2026: *«¿no puedes hacer una forma para detectar lo que dicen
# las imágenes?»*. La ACADEMIA anuncia con un afiche y nada más —«@everyone» y
# la imagen—, así que VALHALLA VOL1 (7 PM Chile, domingo 4) no llegó ni al
# calendario. El ciclo baja el afiche achicado, lo manda al Worker
# (`/avisos/ocr`, con su clave) y la IA de Cloudflare devuelve el texto, que
# pasa por `parsear()` como cualquier anuncio.
#
# ⚠️ SÓLO LO QUE PARECE UN AFICHE: un mensaje de eventos con imagen, poco
# texto propio y de los últimos días, que el lector de texto no entendió. Un
# fichaje con su texto ya se lee; lo viejo ya pasó.
# ⚠️ UNA VEZ POR IMAGEN: lo leído se guarda en `datos/ocr_anuncios.json`
# (también si no tenía texto), que va al repo con el ciclo (`guardar.sh`).
OCR = os.path.join(BASE, 'datos', 'ocr_anuncios.json')
OCR_HORAS = 72
OCR_TEXTO_MAX = 160
OCR_TOPE = 8
OCR_DIAS = 30
OCR_ANCHO = 640


def _sin_menciones(txt):
    return re.sub(r'<[@#][!&]?\d+>|@everyone|@here', ' ', str(txt or '')).strip()


def imagen_de(m):
    """El primer adjunto que es una imagen, o `None`."""
    for a in (m.get('attachments') or []):
        if str(a.get('content_type') or '').startswith('image/') and a.get('width'):
            return a
    return None


def pide_ocr(m, ahora=None):
    """¿Este mensaje es un afiche que vale la pena leer? Ver el bloque de arriba."""
    import datetime as dt
    if not imagen_de(m) or len(_sin_menciones(m.get('content'))) > OCR_TEXTO_MAX:
        return False
    try:
        t = dt.datetime.fromisoformat(str(m.get('timestamp') or '').replace('Z', '+00:00'))
    except ValueError:
        return False
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    return (ahora - t).total_seconds() <= OCR_HORAS * 3600


def de_la_liga(m):
    """¿La imagen la publicó la Liga —Dlx (`DUENO`) o su bot (`BOT_ID`)—? Entonces no es el afiche de un evento.

    🔴 LAS CAPTURAS DE LA LIGA ENTRABAN AL CALENDARIO COMO EVENTOS (auditoría de los lectores, 19/11/2026). Dlx sube a
    las novedades de FFA las capturas de la página: «FREESTYLE FOR ALL 57» (la ficha de Panchok, 05/10), «LOS QUE MANDAN
    95» (15/10), «T1 63» (la carta de Agus, 22/10) y «LAS LIGAS» (04/11). Con una imagen y poco texto parecían afiches,
    la IA las leía y cada una estuvo 71 horas en el calendario. De los 26 afiches que pasaron por el calendario,
    éstos son los cuatro de su cuenta (la huella 797ecd0ceee716c6 de `datos/anuncios.json`), y ninguno era un evento.
    ⚠️ Sólo para el afiche: su TEXTO se sigue leyendo como cualquier anuncio, y `pide_ocr()` no cambia (también decide
    qué llaves en imagen lee `escuchar.py`). Lo mismo en el vigía: `esAfiche()` de bot/avisos.js."""
    return str((m.get('author') or {}).get('id') or '') in (BOT_ID, DUENO)


def afiche_a_leer(m, mem, ahora=None):
    """¿Se lee el afiche de `m`, que el lector de texto no entendió? `'nuevo'` (de estos días: `pide_ocr()`), `'viejo'`
    (ya leído y guardado en `mem`, pasadas las 72 horas: ver `afiche_guardado_vigente()`) o `''`. El que subió la Liga,
    nunca: ver `de_la_liga()`."""
    if de_la_liga(m):
        return ''
    if pide_ocr(m, ahora):
        return 'nuevo'
    return 'viejo' if imagen_de(m) and str(m.get('id') or '') in (mem or {}).get('msgs', {}) else ''


_HORA_AFICHE = re.compile(r'\b\d{1,2}(?:[:.]\d{2})?\s*(?:A\.?\s?M|P\.?\s?M|HS|HRS)\b|\b\d{1,2}:\d{2}\b', re.I)
_FECHA_AFICHE = re.compile(r'\b(?:LUNES|MARTES|MI[EÉ]RCOLES|JUEVES|VIERNES|S[AÁ]BADO|DOMINGO|HOY|MA[NÑ]ANA)\b'
                           r'|\b\d{1,2}\s+DE\s+(?:ENERO|FEBRERO|MARZO|ABRIL|MAYO|JUNIO|JULIO|AGOSTO|SEPTIEMBRE|'
                           r'SETIEMBRE|OCTUBRE|NOVIEMBRE|DICIEMBRE)\b|\b\d{1,2}/\d{1,2}\b', re.I)


def _pegar_renglones(ls):
    """Los renglones del afiche con «DE <MES>» y «HORA <PAÍS>» pegados al de arriba. Ver `rotular_afiche()`.

    ⚠️ SÓLO SI EL DE ARRIBA ES DE LO MISMO: «DE NOVIEMBRE» va con un renglón que termina en el día («SÁBADO 21») y
    «HORA PERU» con uno que trae una hora («7:00 PM»). Suelto, «HORA PERU» debajo del título se pegaría al nombre del
    evento. «HORAS EN OTROS PAÍSES» no es «HORA <PAÍS>»: no se toca."""
    import cuando as _C
    mes = re.compile(r'^\(?\s*DE\s+(?:%s|SETIEMBRE)\b' % '|'.join(_C._MESES))
    pais = re.compile(r'^\(?\s*HORA\s+(?:DE\s+|EN\s+)?(?:%s)\b' % '|'.join(sorted(_C.PAIS_NOMBRE, key=len, reverse=True)))
    out = []
    for l in ls:
        t = _C._sin_tildes(l)
        if out and ((mes.match(t) and re.search(r'\b\d{1,2}\s*$', out[-1]))
                    or (pais.match(t) and _HORA_AFICHE.search(out[-1]))):
            out[-1] += ' ' + l
        else:
            out.append(l)
    return out


#: 🔑 EL AFICHE YA LEÍDO SIGUE MIENTRAS SU EVENTO NO PASÓ (TORNEO CLASIFICATORIO, DDS, 18/11/2026, anunciado para el
#: sábado 21). `pide_ocr()` corta a las 72 horas para no pagarle a la IA por afiches viejos, y con eso el anuncio se
#: caía del calendario tres días después de publicarse, aunque el evento fuera recién al cuarto. Lo que ya está en
#: `datos/ocr_anuncios.json` no cuesta nada: se vuelve a leer de ahí hasta estas horas DESPUÉS de que arrancó, para que
#: la llave que se publica durante el evento todavía encuentre su anuncio (`llaves_a_entrada.anuncio_de_llave()` mira
#: hasta 5 horas). Sin momento —no se sabe cuándo es— no se queda: es lo de siempre.
AFICHE_HORAS_DESPUES = 12


def afiche_guardado_vigente(m, mem, a, ahora=None):
    """¿El afiche de `m`, ya leído (`mem`) y pasado de `OCR_HORAS`, sigue? `a` es el anuncio que dio su texto."""
    import datetime as dt
    import cuando as _C
    if not a or str(m.get('id') or '') not in (mem or {}).get('msgs', {}):
        return False
    t = _C._leer_iso(_C.momento(a))
    if t is None:
        return False
    ahora = (ahora or dt.datetime.now(dt.timezone.utc)).replace(tzinfo=None)
    return ahora <= t + dt.timedelta(hours=AFICHE_HORAS_DESPUES)


def rotular_afiche(texto, publicado=None):
    """El texto de un afiche con los rótulos de una plantilla, para `parsear()`.

    Un afiche no escribe «HORARIO:» —pone «7PM CHILE» en grande—, así que el
    lector de plantillas no ve ningún campo. Se le ponen: el renglón con una
    hora es el HORARIO, el que tiene un día es la FECHA, el que dice PREMIO es
    el premio; y el primer renglón es el nombre, con el segundo si es corto
    («VALHALLA» y «VOL1»: un nombre; «MUERTE SUBITA» y «TORNEO DE
    FREESTYLE»: el nombre y su bajada).

    ⚠️ Lo que ya es un campo («CUPOS: 16») queda como está.

    🔴 UN HORARIO DE CLASES NO ES UN AFICHE (LKR, 15/11/2026: «Nº HORA LUNES MARTES…» y «2D0 AÑO SECCIÓN "B"», subido
    a fms-anuncios, entró al calendario como evento). Tres o más franjas «7:00 - 8:20», o un renglón con cuatro días de
    la semana: es una tabla, no un evento. Se devuelve vacío y `parsear()` no ve nada.

    🔴 EL AFICHE PARTE LA FECHA Y LA HORA EN RENGLONES (TORNEO CLASIFICATORIO, DDS, 18/11/2026): «SÁBADO 21» / «DE
    NOVIEMBRE» / «7:00 PM» / «HORA PERU». Leído renglón por renglón, la fecha quedaba sin mes y la hora sin país, así
    que `cuando.momento()` no sabía cuándo era y el evento del sábado salió en «Lo que pasó» el mismo día en que se
    anunció. «DE <MES>» se pega al renglón de arriba cuando ése termina en un número (el día), y «HORA <PAÍS>» cuando
    el de arriba trae una hora: ver `_pegar_renglones()`.

    🔴 UN «CONFIRMADO» O UN «LINE UP» CIERRA EL NOMBRE (#562, LKR, 02/11/2026). El line-up de la FMS Colombia de LKR
    repite «Freestyle Master Series» / «LINE UP» / «#FMSColombia» en cada tarjeta, y debajo «CONFIRMADO» / «ZZZ», el
    primer confirmado. Al título se le pega un renglón corto que aparezca antes del primer campo, así que el evento
    quedó «Freestyle Master Series ZZZ» y así llegó a la página y a Discord. Los rótulos del line-up (`_ROTULO_LINEUP`)
    no son nombre, y lo que viene debajo de uno que va DESPUÉS del nombre es la gente, no el evento. ⚠️ Un rótulo al
    principio, antes de cualquier nombre, es el encabezado del afiche: el nombre viene abajo («LINE UP» / «LA COMPE» /
    «VOL2» es LA COMPE VOL2). ⚠️ NO SE PIDE QUE EL CORTO SEA EL SEGUNDO
    RENGLÓN: «Red Bull» / «19 CONTRA» / «TODOS» (DDF, 09/11) y «321» / «Red Bull» / «BATALA» (DDF, 15/11) se llaman
    «Red Bull TODOS» y «321 BATALA» justamente por eso; medido sobre los 88 afiches leídos, pedirlo cambiaba esos dos
    nombres y otros dos.

    🔴 EL AFICHE DE OTRA FECHA NO ES UN ANUNCIO (auditoría de los lectores, 19/11/2026). Con `publicado` —cuándo se
    subió—, si la fecha escrita ya pasó o cae a más de `AFICHE_DIAS` días, se devuelve vacío: la JORNADA 1 de FMS en
    Vorterix (LKR, 02/11: «DOM. 18 DE OCTUBRE», dos semanas antes) y la Red Bull Batalla del «7 DE FEBRERO» (LKR, 30/10
    dos veces y 02/11) entraron al calendario: 56 horas la JORNADA, hasta 20 la Red Bull. Ver `_fecha_fuera()`. ⚠️ NO SE
    PIDE una hora que se pueda convertir: `cuando.momento()` no sabe cuándo es en 19 de los 26 afiches que entraron,
    y pedirla sacaría del calendario al menos 9 eventos reales (MUERTE SUBITA, RED BULL CREW ×2, DUO STYLE, 321
    BATALA, TORNEO CLASIFICATORIO…). Sin fecha con el mes escrito, el afiche queda como hasta hoy."""
    ls = [l.strip() for l in str(texto or '').splitlines() if l.strip()]
    franjas = sum(bool(re.search(r'\b\d{1,2}[:.]\d{2}\s*[-–a]\s*\d{1,2}[:.]\d{2}\b', l)) for l in ls)
    if franjas >= 3 or any(len(re.findall(r'\b(?:%s)\b' % '|'.join(('LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES',
                                                                    'SABADO', 'DOMINGO')), norm_linea(l))) >= 4
                           for l in ls):
        return ''
    ls = _pegar_renglones(ls)
    titulo, resto, visto = [], [], False
    # ⚠️ el nombre ya se cerró: pasó un rótulo de line-up después de él (#562)
    cerrado = False
    for l in ls:
        if campo_de(l):
            visto = True
            resto.append(l)
        elif _HORA_AFICHE.search(l):
            visto = True
            resto.append('HORARIO: ' + l)
        elif _FECHA_AFICHE.search(l):
            visto = True
            resto.append('FECHA: ' + l)
        elif re.search(r'\bPREMIO', l, re.I):
            visto = True
            resto.append('PREMIO: ' + l)
        elif _ROTULO_LINEUP.match(norm_linea(l)):
            resto.append(l)
            cerrado = cerrado or bool(titulo)
        elif not visto and not cerrado and (not titulo or (len(titulo) == 1 and len(l) <= 6)):
            titulo.append(l)
        else:
            resto.append(l)
    if publicado and _fecha_fuera(resto, publicado):
        return ''
    return '\n'.join((['# ' + ' '.join(titulo)] if titulo else []) + resto)


#: los rótulos de un line-up, que van arriba de cada nombre y no son el nombre del evento (#562, ver `rotular_afiche()`)
_ROTULO_LINEUP = re.compile(r'^(?:LINE ?-? ?UP|CONFIRMAD[OA]S?)$')
#: 📅 a cuántos días de publicado puede caer la fecha del afiche. Medido sobre los afiches leídos por la IA (el historial
#: de `datos/ocr_anuncios.json`, 96 al 20/11): los eventos de verdad caen entre el mismo día y 21 días después (DISCORD
#: STYLE 20, DDS, subido el 08/11 para el 29/11; después, FREESTYLE MASTER HONGO a 17); lo que no era de Discord, a 97 y
#: 100 días (la Red Bull del 7 de febrero) o ya jugado (la JORNADA 1: a 350, contada hacia adelante)
AFICHE_DIAS = 45


def _fecha_fuera(resto, publicado):
    """¿La fecha escrita del afiche (con el mes: `cuando._fecha_escrita()`) ya pasó, o cae a más de `AFICHE_DIAS` días de
    `publicado`? `resto` son los renglones ya rotulados. La FECHA primero y, si no trae el mes, el HORARIO, igual que
    `cuando.hora_bandera()`. Un día de tolerancia hacia atrás, para el que se sube pasada la medianoche.

    🔴 TAMBIÉN EN EL CAMBIO DE AÑO (revisión del 20/11/2026). Se probaba el año de `publicado` y el siguiente, nunca el
    anterior: «31 DE DICIEMBRE» subido el 01/01 a las 02:30 UTC —el 31 a la noche en América— daba el 31/12 del año
    que viene y se descartaba. La T1 cierra el 31/12, y esa noche puede haber eventos. Un año que no tiene esa fecha
    (el 29 de febrero) se saltea; si ninguno la tiene, no está fuera, como antes."""
    import datetime as dt
    import cuando as _C
    pub = _C._leer_iso(str(publicado or '').replace('Z', ''))
    if pub is None:
        return False
    tipo = [(l, ('fecha' if l.startswith('FECHA: ') else 'horario' if l.startswith('HORARIO: ')
                 else (campo_de(l) or ('',))[0])) for l in resto]
    fe = next((f for k in ('fecha', 'horario') for l, t in tipo if t == k for f in [_C._fecha_escrita(l)] if f), None)
    if not fe:
        return False
    valida = False
    for y in (pub.year - 1, pub.year, pub.year + 1):
        try:
            d = dt.date(y, fe[0], fe[1])
        except ValueError:
            continue
        valida = True
        if d >= pub.date() - dt.timedelta(days=1):
            return (d - pub.date()).days > AFICHE_DIAS
    return valida


def _ocr_memoria(ruta=None):
    """Lo ya leído por la IA. `ruta`: la de los afiches (`OCR`) o la de las llaves en imagen (`escuchar.OCR_LLAVES`)."""
    try:
        with io.open(ruta or OCR, encoding='utf-8') as f:
            d = json.load(f)
        return d if isinstance(d.get('msgs'), dict) else {'msgs': {}}
    except (OSError, ValueError, AttributeError):
        return {'msgs': {}}


def _ocr_guardar(mem, ruta=None, leeme=None):
    import datetime as dt
    corte = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=OCR_DIAS)).strftime('%Y-%m-%dT%H:%M:%S')
    # 🔴 sólo claves de mensaje (`<id>` o `<id>:<adjunto>`): una de 64 letras hexadecimales es un secreto, no un mensaje
    # —así quedó escrita la clave del ciclo en el repo público hasta el 13/10/2026 (ver `texto_de_imagen()`)—
    msgs = {k: v for k, v in mem['msgs'].items() if str(v.get('t') or '') >= corte and re.fullmatch(r'\d+(?::\d*)?', str(k))}
    out = {'_leeme': (leeme or 'El texto de los anuncios que son una imagen, leído por la IA de Cloudflare '
                      '(/avisos/ocr del Worker), por id del mensaje: así cada afiche se lee una sola '
                      'vez. Lo escribe bot/anuncios.py. Dlx, 05/10/2026.') + ' Se borra a los %d días.' % OCR_DIAS,
           'msgs': dict(sorted(msgs.items()))}
    with io.open(ruta or OCR, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write('\n')


def texto_de_imagen(m, mem, cuenta, tipo='afiche', tope=None, clave=None, ancho=None):
    """El texto del afiche de `m` (de la memoria o del Worker), o `''`.

    `cuenta` es `[n]`: cuántos se pidieron en esta corrida, para el tope. `tipo='llave'` le pide a la IA la llave en
    el formato que lee `escuchar.py` (ver `llave_de_imagen()` ahí), con su `tope` y su `clave` de memoria (el mensaje y
    el adjunto: la llave que se edita cambiando la imagen se vuelve a leer). `ancho`: con cuántos píxeles se manda; la
    tabla de una liga (`ligas._leer_tabla()`) va a su tamaño, que es como se midió su lectura."""
    import datetime as dt
    import requests
    import fotos as F
    mid = str(m.get('id') or '')
    k = str(clave or mid)
    if k in mem['msgs']:
        return mem['msgs'][k].get('texto') or ''
    if cuenta[0] >= (OCR_TOPE if tope is None else tope):
        return ''
    a = imagen_de(m)
    url = a.get('proxy_url') or a.get('url') or ''
    # una llave tiene letras chicas: se la manda más grande que un afiche
    ancho = ancho or (OCR_ANCHO * 2 if tipo == 'llave' else OCR_ANCHO)
    alto = max(1, round(int(a.get('height') or 1) * ancho / max(1, int(a.get('width') or 1))))
    url += ('&' if '?' in url else '?') + 'width=%d&height=%d&format=jpeg' % (ancho, alto)
    cuenta[0] += 1
    try:
        img = requests.get(url, timeout=30)
        if img.status_code != 200 or not img.content:
            print('   ⚠️ el afiche de %s no bajó (%s)' % (mid, img.status_code))
            return ''
        # 🔴 `ck`, NO `k` (13/10/2026): esto pisaba `k` —la clave de la memoria— con la clave del ciclo, y lo leído se
        # guardaba bajo ESA clave. Dos daños: la memoria no encontraba nunca lo leído, así que cada corrida le volvía a
        # pedir la imagen a la IA y la IA no lee igual dos veces (COMPE CHILL, URBF: 16 personas en una corrida y 4 en la
        # siguiente, y «Ranking Temporada no se está escribiendo» cada media hora); y la clave del ciclo quedaba escrita en
        # `datos/ocr_*.json`, que está en el repo PÚBLICO
        ck = CC.clave(F.env('DISCORD_TOKEN'))
        r = requests.post(WORKER + '/avisos/ocr' + ('?tipo=llave' if tipo == 'llave' else ''), data=img.content, timeout=90,
                          headers={'x-lg-ciclo': ck, 'content-type': 'image/jpeg'})
        if r.status_code != 200:
            print('   ⚠️ el Worker no leyó el afiche de %s (%s %s)' % (mid, r.status_code, r.text[:80]))
            return ''
        texto = str((r.json() or {}).get('texto') or '').strip()
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ el afiche de %s no se pudo leer (%s)' % (mid, str(e)[:70]))
        return ''
    # ⚠️ se guarda también vacío: un afiche sin texto no se vuelve a pedir
    mem['msgs'][k] = {'texto': texto[:3000],
                        't': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S')}
    mem['cambio'] = True
    return texto


# ── Discord ──────────────────────────────────────────────────────────
def _sesion():
    import requests
    import fotos as F
    s = requests.Session()
    s.headers['Authorization'] = 'Bot ' + F.env('DISCORD_TOKEN')
    return s


def canales(s):
    """`[(id, nombre, servidor, tipo, guild, categoría)]` de los canales que sirven.

    ⚠️ SE BUSCAN POR NOMBRE Y NO SE PIDEN. Es la misma decisión que
    `datos/canales_llaves.json`: una lista de IDs escrita a mano
    envejece sola y nadie se entera — el día que un servidor renombre o
    mueva su canal, el lector deja de leer y no falla.
    """
    out = []
    try:
        with io.open(os.path.join(BASE, 'datos', 'servidores.json'),
                     encoding='utf-8') as f:
            svs = json.load(f)['servidores']
    except (OSError, ValueError, KeyError):
        return out
    sin_acceso = 0
    #: 🔒 cuáles: ver `alertar.acceso()` (29/11/2026)
    canales.sin_acceso_sv = set()
    #: 🚪 y de ésos, los que ya no tienen al bot adentro (los demás son un permiso)
    canales.afuera_sv = set()
    # 🎛️ sin los que tienen apagado `calendario` en el Dashboard (`bot/tiers.py`, 20/10/2026): sus eventos no se promocionan
    try:
        import tiers as _TI
        # 🚪 a los de Tier 4 se les sigue leyendo: `guardar()` los pone aparte (`reconocidos`)
        sin_cal = _TI.sin_leer('calendario')
    except Exception:                                    # noqa: BLE001
        sin_cal = set()
    for cod, d in (svs.items() if isinstance(svs, dict) else []):
        if cod in sin_cal:
            continue
        g = d.get('guild_id') or d.get('guild')
        # 🔴 SÓLO LOS CONFIRMADOS (Dlx, 25/09/2026: «Olvida TFC, ya te dije
        # que no está»). Un servidor que no es de la Liga no aporta eventos.
        if not g or not d.get('confirmado'):
            continue
        r = s.get('https://discord.com/api/v10/guilds/%s/channels' % g,
                  timeout=25)
        # 🔴 UN 200 CON CERO CANALES TAMPOCO ES ESTAR ADENTRO (31/12/2026): a un bot que sacaron de un servidor público
        # (Cypherhood, el 29/12) Discord le contesta `200 []` y no 404, así que nadie se enteró en dos días
        cs = r.json() if r.status_code == 200 else None
        if not cs:
            sin_acceso += 1
            canales.sin_acceso_sv.add(cod)
            if not esta_adentro(s, g):
                canales.afuera_sv.add(cod)
            continue
        # 🔴 NI LOS DE UNA CATEGORÍA DE STAFF: FFS LEAGUE (28/09/2026) tiene
        # «𝔸ℕ𝕌ℕℂ𝕀𝕆𝕊» adentro de «𝒜𝒟𝑀𝐼𝒩𝐼𝒮𝒯𝑅𝒜𝒞𝐼𝒪𝒩», y el canal no dice
        # «staff». Ver `escuchar.categorias_staff()`.
        fuera = {str(x.get('id')) for x in cs if x.get('type') == 4 and
                 STAFF.search(unicodedata.normalize('NFKD', x.get('name') or ''))}
        # 🔑 Y LAS QUE EL SERVIDOR DECLARA AFUERA: las seis ligas regionales de
        # FFS (Dlx, 28/09/2026: «más adelante, al ranking de ligas»). Ver
        # `escuchar.categorias_fuera()`.
        fuera |= {str(i) for i in ((d.get('categorias_fuera') or {}).get('ids') or [])}
        for c in cs:
            if c.get('type') not in (0, 5) or str(c.get('parent_id') or '') in fuera:
                continue
            # 🔴 NORMALIZADO: los canales de Urban Freestyle (25/09/2026) se
            # llaman «「🏆」𝙀𝙫𝙚𝙣𝙩𝙤𝙨», en letras matemáticas, y el patrón no
            # los encontraba. NFKD las vuelve letras comunes (ver `_linea()`).
            n = unicodedata.normalize('NFKD', c.get('name', ''))
            # 🔴 LOS DE STAFF, NO. `［📰］anuncios-staff` de Snake Rap y
            # `✦🔒︱staff-anuncios` de FFA matchean «anuncio», y el bot es
            # Administrador en los dos: los lee. Lo que sale de acá va al
            # hub, o sea que un anuncio interno se publicaba.
            #
            # ⚠️ POR NOMBRE Y NO POR PERMISOS, y se probó al revés primero:
            # «lo que ve un miembro común» deja afuera `llaves-veredictos`
            # de DRA —sólo lo ve el Jurado— y el bot es Administrador en
            # cuatro de los cinco servidores, así que tampoco sirve «lo que
            # ve sólo por ser admin». Este lector ya elige por nombre.
            if STAFF.search(n):
                continue
            # ⚠️ EL GUILD VIAJA CON EL CANAL, y antes no. Sin él no se puede
            # armar el link a un mensaje —Discord pide los tres: guild,
            # canal y mensaje— y acá es el único lugar donde se sabe cuál
            # es. Ver `parsear()`. `escuchar._canales()` ya lo devolvía.
            if PATRON_INSC.search(n):
                out.append((c['id'], n, cod, 'inscripciones', g, str(c.get('parent_id') or '')))
            elif PATRON.search(n):
                out.append((c['id'], n, cod, 'eventos', g, str(c.get('parent_id') or '')))
        out += del_setup(cs, d, cod, g, fuera, out)
    canales.sin_acceso = sin_acceso
    return out


def _nombres_sv():
    """`{código: nombre}` de los servidores, para que el aviso diga «Cypherhood» y no «CH»."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
            return {k: x.get('nombre') or k for k, x in json.load(f)['servidores'].items() if isinstance(x, dict)}
    except (OSError, ValueError, KeyError):
        return {}


def del_setup(cs, d, cod, g, fuera, ya):
    """🧭 Los canales que el servidor eligió en su /setup (`canales_setup`, 19/11/2026: `an` anuncios, `in`
    inscripciones) y el nombre no encontró: se SUMAN, nunca reemplazan. Sólo si el canal existe, es de texto y no está
    en una categoría de afuera; uno que ya está en `ya` no se repite. Puro: lo prueba el self-check."""
    elegidos = (d or {}).get('canales_setup') or {}
    vistos = {str(x[0]) for x in ya or []}
    extra = []
    for k, tipo in (('an', 'eventos'), ('in', 'inscripciones')):
        cid = str(elegidos.get(k) or '')
        c = next((x for x in cs or [] if str(x.get('id')) == cid and x.get('type') in (0, 5)), None)
        if not c or cid in vistos or str(c.get('parent_id') or '') in (fuera or set()):
            continue
        vistos.add(cid)
        extra.append((c['id'], unicodedata.normalize('NFKD', c.get('name', '')), cod, tipo, g, str(c.get('parent_id') or '')))
    return extra


canales.sin_acceso = 0
canales.sin_acceso_sv = set()
canales.afuera_sv = set()


def esta_adentro(s, g):
    """¿El bot sigue en ese servidor? `False` sólo si Discord lo dice claro (404 al pedir su propia ficha, o 403 con
    «Missing Access»); con cualquier otra cosa, `True`: no se le dice a Dlx que lo sacaron por un corte de red."""
    try:
        r = s.get('https://discord.com/api/v10/guilds/%s/members/%s' % (g, BOT_ID), timeout=25)
        return not (r.status_code == 404 or (r.status_code == 403 and (r.json() or {}).get('code') == 50001))
    except Exception:                                    # noqa: BLE001
        return True


def marca_inscripcion(txt):
    """`'abiertas'`, `'cerradas'` o `''`. Ver `ABRE` / `CIERRA`.

    ⚠️ SE MIRA CERRAR PRIMERO. «inscripciones abiertas… ya cerradas» en
    un mismo mensaje quiere decir cerradas, y el orden del `if` es lo
    único que decide eso.
    """
    t = str(txt or '')
    if not _INSC.search(t):
        return ''
    if CIERRA.search(t):
        return 'cerradas'
    if ABRE.search(t):
        return 'abiertas'
    return ''


#: cuántos mensajes se piden por canal.
#:
#: 🔴 EL DE INSCRIPCIONES PIDE MAS, Y NO ES UN CAPRICHO. Ahí la gente
#: **charla** mientras se anota, así que la marca «INSCRIPCIONES
#: ABIERTAS» se va de pantalla en minutos. Medido el 23/09/2026: con 25
#: mensajes el canal de FFA llegaba hasta las **03:18** y la marca era
#: de las **03:15** — quedaba justo afuera, y el estado que se leía era
#: el de un anuncio de la noche anterior.
#:
#: ⚠️ 100 es el máximo de Discord por llamada, así que sigue siendo UNA.
#: Cuantos mensajes mirar por canal. `inscripciones` va alto a proposito:
#: cada persona escribe UNA vez y de ahi sale su Discord ID, que es lo
#: unico que no se puede deducir de ningun otro lado. Ver `leer()`.
POR_CANAL = {'eventos': 25, 'inscripciones': 600}

# 📢 LOS ANUNCIOS OFICIALES DE CADA SERVIDOR (12/11/2026, Dlx: «que sea un anuncio oficial, no un anuncio de evento» y, a
# la pregunta, «Sí, de todos»). Los canales de anuncios ya se leen para los eventos; lo que en un canal de ANUNCIOS o
# NOVEDADES no es un evento ni una marca de inscripciones es un anuncio del servidor, y antes se tiraba. Se guardan los
# más nuevos de cada uno (`OFICIALES_POR_SV`) y van al Inicio (`oficiales` del payload, `bot/subir_web.py`).
#: qué canal es de anuncios oficiales (no «eventos» ni «torneos»: ahí todo es de eventos)
OFICIAL = re.compile(r'anuncio|novedad|noticia|announce|news|comunicad', re.I)
#: el bot de la Liga (ULAYA, el `APP_ID` de bot/avisos.js): lo que publica en esos canales es de la Liga, no del servidor
BOT_ID = '1550026808404217926'
#: y la cuenta de Dlx (el `DUENO` de bot/avisos.js y de `verificados.py`; el self-check mira que sean el mismo). Ver
#: `de_la_liga()`
DUENO = '739338101603696681'
OFICIALES_POR_SV = 3
OFICIALES_TOPE = 30
OFICIALES_DIAS = 45


def oficial_de(m, servidor, canal, guild, canal_id):
    """Un mensaje de un canal de anuncios -> `{servidor, tit, tx, cuando, msg_id, link}`, o `None`.

    Sólo texto: las menciones y el Markdown se van; el título es la primera línea con letras. Sin texto, el del primer
    embed. Lo que publicó el bot de la Liga, o es muy corto para decir algo (un «@everyone» solo), no cuenta.
    """
    if str((m.get('author') or {}).get('id') or '') == BOT_ID:
        return None
    txt = _sin_menciones(m.get('content') or '')
    if not txt.strip():
        em = (m.get('embeds') or [{}])[0] or {}
        txt = '\n'.join(x for x in (em.get('title') or '', em.get('description') or '') if x)
    # los emojis propios de cada servidor (`<:RedBull:149…>`), los spoilers (`||`) y las líneas que son sólo un link se van:
    # medido sobre los canales de verdad el 12/11/2026, salían «<:RedBull:1496620418172194886> RED BULL BATALLA 2026»
    # y anuncios que eran un link de invitación solo
    txt = re.sub(r'<a?:\w+:\d+>', ' ', str(txt)).replace('||', ' ')
    lineas = [re.sub(r'\s+', ' ', _sin_md(l)).strip() for l in txt.splitlines()]
    lineas = [l for l in lineas if re.search(r'\w', l) and not re.fullmatch(r'<?https?://\S+>?', l)]
    if not lineas or len(' '.join(lineas)) < 25:
        return None
    mid = str(m.get('id') or '')
    return {'servidor': servidor, 'canal': canal, 'tit': lineas[0][:90], 'tx': ' '.join(lineas[1:])[:220],
            'cuando': (m.get('timestamp') or '')[:19], 'msg_id': mid,
            'link': 'https://discord.com/channels/%s/%s/%s' % (guild, canal_id, mid) if guild and canal_id and mid else ''}


def bajar_canal(s, cid, lim, cual=''):
    """`(mensajes, estado)` de un canal, del más nuevo al más viejo: `'leído'`, `'sin respuesta'` o el número que contestó
    Discord. No toca nada de afuera: se llama de a varios a la vez (`leer()`).

    🔴 UN TIMEOUT DE DISCORD TUMBABA LA LECTURA ENTERA. El 25/09/2026 a las 11:23 AM ET un `ReadTimeout` de un solo canal cortó
    el script: `datos/anuncios.json` no se actualizó y el paso quedó en verde (lo vio la lectura de los logs). Un reintento, y
    si tampoco, se sigue con el canal siguiente. ⚠️ Un 429 se espera y se pide de nuevo: no es un canal cerrado."""
    import requests
    msgs, antes, malas, esperas = [], None, 0, 0
    while len(msgs) < lim:
        pa = {'limit': min(100, lim - len(msgs))}
        if antes:
            pa['before'] = antes
        try:
            r = s.get('https://discord.com/api/v10/channels/%s/messages' % cid, params=pa, timeout=25)
        except requests.exceptions.RequestException as e:
            malas += 1
            if malas < 2:
                continue
            print('   ⚠️ %s: Discord no contestó (%s)' % (cual, str(e)[:70]))
            return msgs, 'sin respuesta'
        if r.status_code == 429 and esperas < 4:
            esperas += 1
            try:
                time.sleep(min(30, float(r.json().get('retry_after', 1)) + .3))
            except (ValueError, TypeError, AttributeError):
                time.sleep(1.5)
            continue
        if r.status_code != 200:
            return msgs, r.status_code
        malas = 0
        lote = r.json()
        if not lote:
            break
        msgs += lote
        antes = lote[-1].get('id')
    return msgs, 'leído'


def leer(s, por_canal=None):
    """`(anuncios, inscripciones)` de todos los canales que se puedan.

    Cada anuncio puede traer `estado` —abiertas/cerradas— si en su canal
    hubo una marca después de él.
    """
    import requests
    anuncios, inscr = [], []
    oficiales = []
    estados = {}
    #: los servidores cuyo canal de eventos no se pudo leer: ver `main()`
    leer.fallaron = set()
    #: 🔒 (29/11/2026) los servidores con algún canal que SÍ se leyó, y los que contestaron 401/403/404 en alguno: el
    #: 02/11 FVS dejó de verse y nada avisó, porque un 403 cortaba la lectura del canal sin decir nada. Ver `alertar.acceso()`
    leer.ok_sv, leer.mal_sv = set(), set()
    # 🖼️ los afiches ya leídos, y cuántos se piden en esta corrida (ver `texto_de_imagen()`)
    leer.ocr = _ocr_memoria()
    cuenta_ocr = [0]
    # ⚡ los canales se bajan de a varios a la vez y se leen en orden (31/12/2026): de uno en uno era casi un minuto de cada
    # vuelta del ciclo, esperando a Discord. Ver `bajar_canal()`
    from concurrent.futures import ThreadPoolExecutor
    lista = list(canales(s))
    with ThreadPoolExecutor(6) as ex:
        bajados = list(ex.map(lambda x: bajar_canal(s, x[0], por_canal or POR_CANAL.get(x[3], 25), '%s · %s' % (x[2], x[1])), lista))
    for (cid, nombre, cod, tipo, gid, cat), (msgs, estado) in zip(lista, bajados):
        # 🔴 DISCORD DA 100 POR PEDIDO Y ANTES SE PEDIA UNO SOLO, asi que
        # `inscripciones: 100` no era una eleccion: era el techo de la API
        # disfrazado de configuracion.
        #
        # ⚠️ Y HOY NO ATA — lo medi antes de creermelo. El canal de FFA
        # tiene **64 mensajes en total**, de los que 35 son inscripciones,
        # asi que paginar no cambio el numero. Se deja igual porque el
        # techo se alcanza solo: un evento de 30 personas son 30 mensajes,
        # y con la actividad de dos dias ya estaba en 64. El dia que pase
        # de 100, las inscripciones mas viejas se caen del borde **y el
        # numero de gente sin Discord ID sube con la actividad**, que es
        # exactamente al reves de lo que uno quiere.
        #
        # ⚠️ Lo que NO arregla paginar: de las 27 personas que compiten sin
        # estar en el padron, 22 no tienen ninguna inscripcion parecida
        # porque **nunca escribieron en el canal**. Eso no es un limite de
        # lectura, es un hecho — y pide otra cosa.
        #
        # ⚠️ Se pagina con `before`, que es el ultimo id visto. `limit` sigue
        # siendo 100 por pedido porque es el maximo que la API acepta.
        if estado == 'sin respuesta' and tipo == 'eventos':
            leer.fallaron.add(cod)
        if estado in (401, 403, 404):
            leer.mal_sv.add(cod)
        if msgs or estado == 'leído':
            leer.ok_sv.add(cod)
        if not msgs:
            continue
        for m in msgs:
            # 🔴 LA MARCA PUEDE ESTAR EN CUALQUIERA DE LOS DOS CANALES.
            # FFA la pone en `inscripciones` y el anuncio del evento vive
            # en `eventos`; buscarla sólo donde «corresponde» la perdería
            # la mitad de las veces. Discord devuelve del más nuevo al
            # más viejo, así que el primero que aparece es el vigente.
            mk = marca_inscripcion(m.get('content'))
            cu = (m.get('timestamp') or '')[:19]
            # ⚠️ LA MAS NUEVA DE TODO EL SERVIDOR, no la primera que
            # aparezca. Se recorren dos canales y Discord devuelve cada
            # uno del más nuevo al más viejo, así que «la primera» es la
            # más nueva **de ese canal** — y una de junio en el segundo
            # canal le ganaba a una de hoy en el primero.
            if mk and cu > (estados.get(cod, {}).get('cuando') or ''):
                estados[cod] = {'estado': mk, 'cuando': cu,
                                'canal': nombre,
                                'texto': (m.get('content') or '')[:80]}
            if tipo == 'eventos':
                a = parsear(m, cod, nombre, gid)
                # 🖼️ UN AFICHE: el mismo lector, sobre su texto (ver `texto_de_imagen()`)
                # ⚠️ el ya leído entra también pasadas las 72 horas, sin pedirle nada a la IA: ver
                # `afiche_guardado_vigente()`. 🔴 Y la imagen que subió la Liga no es un afiche: ver `de_la_liga()`
                cual = '' if a else afiche_a_leer(m, leer.ocr)
                viejo = cual == 'viejo'
                if cual:
                    t_img = texto_de_imagen(m, leer.ocr, cuenta_ocr)
                    if t_img:
                        # ⚠️ EL AFICHE PRIMERO: su título es el nombre del evento; lo que se
                        # escribe al lado («vengan a inscribirse…») es la invitación. Con cuándo se publicó: el de
                        # otra fecha no es un anuncio (ver `rotular_afiche()`)
                        a = parsear(dict(m, content=rotular_afiche(t_img, m.get('timestamp')) + '\n'
                                         + (m.get('content') or '')), cod, nombre, gid)
                        if a and viejo and not afiche_guardado_vigente(m, leer.ocr, a):
                            a = None
                        if a:
                            a['de_imagen'] = True
                if a:
                    # 🔑 la categoría del canal, para «Inscribite ya»: la invitación al canal de inscripciones
                    # de la misma categoría (Dlx, 03/10/2026). Ver `subir_web._inscribir()`
                    a['categoria_id'] = cat
                    anuncios.append(a)
                # 📢 y lo que no es un evento, en un canal de anuncios: un anuncio oficial del servidor
                elif not mk and OFICIAL.search(nombre or '') and not STAFF.search(nombre or ''):
                    o = oficial_de(m, cod, nombre, gid, cid)
                    if o:
                        oficiales.append(o)
            else:
                # ⚠️ EN INSCRIPCIONES LA GENTE SE ANOTA POSTEANDO SU
                # NOMBRE. No hay plantilla: lo que vale es **quién**
                # escribió y qué puso, que suele ser su AKA con bandera.
                txt = (m.get('content') or '').strip()
                if not txt or len(txt) > 60 or not es_inscripcion(txt):
                    continue
                u = (m.get('author') or {})
                # 🙋 la que puso nuestro bot por alguien que se anotó desde la página es de ESA persona (bot/anotarse.js)
                did = autor_inscripcion(m)
                if not did:
                    continue
                if u.get('bot'):
                    txt = re.sub(r'\s*<@\d+>\s*$', '', txt)      # queda «Konan 🇦🇷», como la de cualquiera
                inscr.append({'servidor': cod, 'canal': nombre,
                              'texto': txt[:60],
                              'quien': '' if u.get('bot') else u.get('username') or '',
                              'discord_id': did,
                              # 🔑 EL ID DEL MENSAJE, que es la unica
                              # llave estable: el texto se repite —mucha
                              # gente se anota dos veces— y la fecha no
                              # distingue dos anotados en el mismo
                              # segundo. Lo usa `guardar()` para
                              # acumular sin duplicar.
                              'msg_id': m.get('id') or '',
                              'cuando': (m.get('timestamp') or '')[:19]})
    # ⚠️ EL ESTADO ES POR SERVIDOR y se le cuelga a sus anuncios: lo que
    # la gente quiere saber es «¿puedo anotarme?», y eso lo contesta la
    # ultima marca del servidor, no cada evento por separado.
    for a in anuncios:
        e = estados.get(a['servidor'])
        if e and _vigente(e['cuando']):
            a['inscripciones'] = e['estado']
            a['inscripciones_cuando'] = e['cuando']
    leer.oficiales = oficiales
    return anuncios, inscr


def juntar_oficiales(nuevos, previos, ahora=None):
    """Los oficiales que se guardan: los de esta corrida y los de antes (un canal que hoy no se pudo leer no los
    borra), uno por mensaje, los más nuevos `OFICIALES_POR_SV` de cada servidor, de los últimos `OFICIALES_DIAS`."""
    import datetime as _dt
    hoy = ahora or _dt.datetime.utcnow()
    desde = (hoy - _dt.timedelta(days=OFICIALES_DIAS)).strftime('%Y-%m-%dT%H:%M:%S')
    fuera = anuncios_fuera()
    vistos, por_sv, out = set(), {}, []
    for o in sorted(list(nuevos or []) + list(previos or []), key=lambda x: str(x.get('cuando') or ''), reverse=True):
        mid = str(o.get('msg_id') or '')
        if not mid or mid in vistos or mid in fuera or str(o.get('cuando') or '') < desde:
            continue
        vistos.add(mid)
        sv = o.get('servidor') or ''
        if por_sv.get(sv, 0) >= OFICIALES_POR_SV:
            continue
        por_sv[sv] = por_sv.get(sv, 0) + 1
        out.append(o)
    return out[:OFICIALES_TOPE]


def _vigente(cuando, ahora=None):
    """¿Esa marca sigue diciendo algo de hoy? Ver `HORAS_VIGENTE`.

    🔴 SIN ESTO, UNA MARCA DE JUNIO SE LE PEGABA A UN EVENTO DE
    SEPTIEMBRE. «Inscripciones abiertas» es un estado transitorio: si la
    última vez que alguien lo escribió fue hace tres meses, lo que hay
    hoy no se sabe — y no saberlo es la respuesta correcta.
    """
    import datetime as _dt
    try:
        t = _dt.datetime.strptime(str(cuando)[:19], '%Y-%m-%dT%H:%M:%S')
    except (ValueError, TypeError):
        return False
    # naive y en UTC, como `t`: `utcnow()` está deprecado desde 3.12
    ahora = ahora or _dt.datetime.now(_dt.timezone.utc).replace(tzinfo=None)
    return (ahora - t).total_seconds() <= HORAS_VIGENTE * 3600


# 🔴 «INSCRIPCIONES ABIERTAS / CERRADAS» ES LA SEÑAL QUE DLX PIDIO, y es
# mucho más limpia que los cupos. Dlx, 23/09/2026: *«donde se anuncian
# que se abren las inscripciones»*.
#
# ⚠️ Y ES UNA CONVENCION QUE CRUZA SERVIDORES, medida: FFA escribe
# `# INSCRIPCIONES ABIERTAS COMPE TROL 0/12 @everyone` y DIMENSIÓN DEL
# FREESTYLE usa `# INSCRIPCIONES ABIERTAS` y `# INSCRIPCIONES CERRADAS`
# tal cual. No es el formato de un servidor: es como se dice.
#
# ⚠️ EL ESTADO ES EL DEL MENSAJE MAS RECIENTE, no la suma. «abiertas» y
# después «cerradas» quiere decir cerradas; contarlos daría un número
# sin sentido.
#: ⚠️ SE PIDEN LAS DOS PALABRAS EN EL MENSAJE, no pegadas. Un mensaje
#: que diga «inscripciones … ya cerradas» es un cierre aunque las
#: palabras estén separadas, y un patrón que las pida juntas lo lee como
#: apertura — al revés de lo que dice.
_INSC = re.compile(r'inscrip', re.I)
ABRE = re.compile(r'abiert\w*|se abren|abrimos', re.I)
CIERRA = re.compile(r'cerrad\w*|se cierran|cerramos', re.I)

#: cuántas horas vale una marca. Una apertura de hace tres meses no dice
#: nada de hoy: es un estado transitorio, no un hecho.
#:
#: 🔴 MEDIDO: sin esto, una marca de **junio** se le pegaba a los
#: anuncios de septiembre, y el Lobby habría dicho «inscripciones
#: abiertas» para un evento de hace tres meses.
HORAS_VIGENTE = 24

BANDERA = re.compile('[\U0001F1E6-\U0001F1FF]')
_CONOCIDOS = [None]


def _conocidos():
    """Los nombres del padrón y los alias, en minúscula. Se lee una vez."""
    if _CONOCIDOS[0] is not None:
        return _CONOCIDOS[0]
    s = set()
    for arch, saca in (('padron.json', lambda d: (x['raw'] for x in d)),
                       ('akas.json', lambda d: list(d.get('alias') or {}))):
        try:
            with io.open(os.path.join(BASE, 'datos', arch),
                         encoding='utf-8') as f:
                s.update(str(x).strip().lower() for x in saca(json.load(f)))
        except (OSError, ValueError, KeyError):
            pass
    _CONOCIDOS[0] = s
    return s


def autor_inscripcion(m):
    """De quién es una inscripción: de quien la escribió o, si la puso NUESTRO bot desde la página, de la cuenta que menciona al
    final («Konan 🇦🇷 <@id>»). De otro bot, ''. La misma regla que `autorDe()` de bot/anotarse.js."""
    a = m.get('author') or {}
    if not a.get('bot'):
        return str(a.get('id') or '')
    x = re.search(r'<@(\d{15,22})>\s*$', m.get('content') or '') if str(a.get('id') or '') == BOT_ID else None
    return x.group(1) if x else ''


def es_inscripcion(txt):
    """¿Este mensaje es alguien anotándose, o es charla?

    🔴 EN ESE CANAL SE HABLA, y sin separarlo la lista de inscriptos se
    llena de ruido. Medido el 23/09/2026 sobre los 23 mensajes de
    `✦📝︱inscripciones` de FFA:

        Fokox🇦🇷 · shuliot 🇦🇷 · Pichulamc · Zignos 🇩🇴 · Makma 🇻🇪   se anotan
        «ya» · «Empieza cuando ?» · «??» · «Va corriendo !»        charla

    ⚠️ LA REGLA ES **bandera O nombre conocido**, y no un umbral de
    largo ni «tiene pocas palabras». Las dos señales salen del dato:
    anotarse es decir quién sos, y quién sos se escribe con la bandera
    —que es la convención que el propio anuncio pide— o con un nombre
    que el padrón ya tiene.

    ⚠️ Y UNA PREGUNTA NUNCA ES UNA INSCRIPCIÓN, aunque traiga un nombre:
    *«Mi sicario no soy yo?»* lo trae.
    """
    t = str(txt or '').strip()
    if not t or '?' in t:
        return False
    if BANDERA.search(t):
        return True
    return BANDERA.sub('', t).strip().lower() in _conocidos()


#: Cuantas inscripciones se conservan. 4.000 son años a este ritmo y
#: pesan ~600 KB; el tope existe para que el archivo no crezca sin
#: techo, no porque sobren.
TOPE_INSCR = 4000


def apartar_reconocidos(anuncios, oficiales, niveles=None):
    """🚪 `(anuncios, oficiales, aparte)`: lo de los servidores en Tier 4 (26/12/2026) sale de las listas que lee todo lo
    demás —calendario, campana, Publicaciones, historias, foros— y queda guardado aparte, en `reconocidos`. Sólo lo que
    pasa DESDE que bajaron (`tiers.en_pausa()`, por la hora del evento): lo de antes se queda donde estaba, así su
    historial se sigue viendo. `aparte` va vacío si no hay ninguno: el archivo queda igual que siempre."""
    import cuando as CU
    import tiers as TI
    niveles = niveles if niveles is not None else (TI._j('datos', 'niveles.json') or {})
    rec = TI.reconocidos(niveles)
    if not rec:
        return list(anuncios), list(oficiales or []), {}
    fa = [a for a in anuncios if a.get('servidor') in rec
          and TI.en_pausa(a['servidor'], CU.momento(a) or a.get('cuando'), niveles)]
    fo = [o for o in oficiales or [] if o.get('servidor') in rec and TI.en_pausa(o['servidor'], o.get('cuando'), niveles)]
    ya = {id(x) for x in fa + fo}
    aparte = {k: v for k, v in (('anuncios', fa), ('oficiales', fo)) if v}
    return [a for a in anuncios if id(a) not in ya], [o for o in oficiales or [] if id(o) not in ya], aparte


def guardar(anuncios, inscr, oficiales=None):
    """Deja el cache en disco. **Las inscripciones se ACUMULAN.**

    🔴 PISARLAS ERA PERDERLAS, Y ESA ERA LA CAUSA DE LOS 21 SIN FILA.
    Dlx, 24/09/2026, sobre la gente que compite y no esta en `Lista de
    Raperos`: *«quizas sea un bug que se te olvido agregarlos»*. No fue
    un olvido y tampoco era gente nueva: medido ese dia, el canal
    `✦📝︎∣inscripciones` de FFA tiene **64 mensajes en total y los 35
    que son inscripciones son TODOS del mismo dia**. Este `guardar()`
    escribia `inscripciones: inscr` —lo que el canal tuviera en ese
    momento— asi que cada corrida **tiraba las de la corrida anterior**.

    O sea que quien se anoto para un evento de la semana pasada, compitio
    y quedo en la llave, ya no tiene inscripcion: su Discord ID existio,
    lo leimos, y lo borramos nosotros en la corrida siguiente. Sin ese ID
    `altas_desde_inscripciones.py` no puede darle de alta, y sin fila en
    el padron no tiene carta, ni pais, ni AKA.

    ⚠️ ES LA MISMA FORMA QUE `bot/avisar.py`, que este repo ya documenta:
    *«un dedup cuyo estado no sobrevive no es un dedup»*. Aca es un lector
    cuya memoria se pisa a si misma. Y no fallaba — el archivo siempre
    tenia inscripciones validas, las de hoy.

    ⚠️ NO RECUPERA EL PASADO. Lo que ya se perdio se perdio; esto evita
    que siga pasando. Los 21 de hoy hay que resolverlos de otra forma.

    ⚠️ LOS ANUNCIOS **SI** SE PISAN, a proposito: un anuncio describe un
    evento que cambia —se llena de cupos, se cierra— y lo que vale es su
    estado de ahora. Una inscripcion es un hecho con fecha: paso, y no
    deja de haber pasado.
    """
    os.makedirs(os.path.dirname(SALIDA), exist_ok=True)
    # 🔑 LOS ANUNCIOS QUE DLX SACÓ: un evento falso o que nunca salió. Dlx,
    # 28/09/2026, de ISLA DE SOCOTRA V.2 (URBF): *«you can delete it bc its a
    # fake event that never got released»*. El mensaje sigue en el canal del
    # servidor —no es nuestro—, así que el lector lo vuelve a leer en cada
    # corrida: se saca acá, por su id, y no llega ni al calendario, ni a «Lo que
    # pasó», ni al muro. Viven en `datos/decisiones.json` (`anuncios_fuera`).
    fuera = anuncios_fuera()
    if fuera:
        antes = len(anuncios)
        anuncios = [a for a in anuncios if str(a.get('msg_id') or '') not in fuera]
        if len(anuncios) < antes:
            print('   anuncios: %d fuera por decisión de Dlx' % (antes - len(anuncios)))
    previas = (cargar() or {}).get('inscripciones') or []

    # 🔴 DOS LLAVES, Y HAY QUE MIRAR LAS DOS. `msg_id` es la estable,
    # pero lo agregamos el 24/09/2026: las inscripciones guardadas antes
    # de ese dia no lo tienen. Con `msg_id or <respaldo>` un mensaje
    # re-leido entra con su `msg_id` y su copia vieja sigue guardada con
    # el respaldo — dos llaves distintas para el mismo mensaje, o sea un
    # duplicado. **Paso de verdad**: la primera corrida dijo «14 nuevas»
    # sobre un canal que no habia cambiado, y dejo 49 donde hay 35.
    #
    # ⚠️ Es el error que este repo llama «contar lo que hay en disco no es
    # contar lo que salio» visto desde el otro lado: el contador decia
    # 14 nuevas y eran cero.
    #
    # Son la misma inscripcion si coinciden por CUALQUIERA de las dos.
    def _fb(i):
        return '%s|%s|%s' % (i.get('discord_id'), i.get('texto'),
                             i.get('cuando'))

    v_id, v_fb, juntas = set(), set(), []
    # las nuevas primero, para que una inscripcion re-leida gane sobre su
    # copia vieja — asi la version con `msg_id` reemplaza a la de antes
    for i in list(inscr) + list(previas):
        mi, fb = i.get('msg_id') or '', _fb(i)
        if (mi and mi in v_id) or fb in v_fb:
            continue
        if mi:
            v_id.add(mi)
        v_fb.add(fb)
        juntas.append(i)
    juntas.sort(key=lambda i: str(i.get('cuando') or ''), reverse=True)
    # 🗑️ quien pidió salir (`/borrar-mis-datos`): ni la que se acaba de leer ni las de antes (bot/bajas.py)
    import bajas
    juntas = bajas.sin(juntas, bajas.ids())
    nuevas = len(juntas) - len(previas)
    if nuevas > 0 and previas:
        print('   inscripciones: %d nueva(s), %d guardadas'
              % (nuevas, len(juntas)))
    elif previas and len(juntas) < len(previas):
        # limpiar duplicados tambien es noticia, y callarlo haria pensar
        # que se perdieron inscripciones
        print('   inscripciones: %d duplicada(s) unificada(s), %d '
              'guardadas' % (len(previas) - len(juntas), len(juntas)))
    # 📢 los anuncios oficiales de cada servidor (ver `oficial_de()`): se juntan con los de antes
    # ⚠️ «los de antes» hoy son ninguno: esto se llamaba con el archivo ya abierto para escribir, o sea vacío, y `cargar()` no
    # traía nada. Se deja igual para no cambiar lo que sale en la página (visto el 26/12/2026; arreglarlo es otra decisión)
    # 🚪 y lo de los Tier 4, aparte (`apartar_reconocidos()`)
    anuncios, todos_of, aparte = apartar_reconocidos(anuncios, juntar_oficiales(oficiales, []))
    if aparte:
        print('   🚪 de servidores en Tier 4, guardados aparte: %s' % ' · '.join('%d %s' % (len(v), k) for k, v in aparte.items()))
    with io.open(SALIDA, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(dict({'cuando': time.strftime('%Y-%m-%dT%H:%M:%S+00:00',
                                                time.gmtime()),
                        'anuncios': anuncios,
                        'oficiales': todos_of,
                        'inscripciones': juntas[:TOPE_INSCR]}, **({'reconocidos': aparte} if aparte else {})),
                  f, ensure_ascii=False, indent=1)


def cargar():
    try:
        with io.open(SALIDA, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {'anuncios': [], 'inscripciones': [], 'cuando': ''}


def anuncios_fuera():
    """Los `msg_id` de los anuncios que no se muestran (`decisiones.json`, `anuncios_fuera`)."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'decisiones.json'), encoding='utf-8') as f:
            return {str(k) for k in ((json.load(f) or {}).get('anuncios_fuera') or {})}
    except (OSError, ValueError):
        return set()


# ── self-check ───────────────────────────────────────────────────────
REAL_A = """** • 🉐 ╎DESGRACIAS EN TOKYO VOL 10 ╎ 🉐 • **
💻  __`ORGANIZADOR:Lewis`__
🎫 __`CUPOS:12 / 16`__
🔮 __`RANGO:Bronce`__
🌘 __`MODALIDAD:1v1`__
⌚ __`HORARIO:EN 30 MINUTOS`__"""

REAL_B = """** • 🚇 ╎ELRAP FECHA 5 ╎ 🚇 • **
💻  __`ORGANIZADOR:`__ @nachonc_
🎫 __`CUPOS:`__ ♾️
🔮 __`RANGO:`__ bronce
⌚ __`HORARIO:`__ 22hs"""


def _self_check():
    print('\n  anuncios.py — self-check\n')
    mal = 0

    # 🚪 UN SERVIDOR PÚBLICO QUE SACÓ AL BOT contesta «200, cero canales» (Cypherhood, 29/12/2026): está afuera, no vacío
    class _R:
        def __init__(self, cod, j):
            self.status_code, self._j = cod, j

        def json(self):
            return self._j

    class _S:
        def get(self, url, **_k):
            g = url.split('/guilds/')[1].split('/')[0]
            if '/members/' in url:
                return _R(404, {'code': 10004}) if g == '1074328197400887388' else _R(200, {'roles': []})
            if g == '1074328197400887388':
                return _R(200, [])
            if g == '1468472442925092958':
                return _R(403, {'code': 50001})
            return _R(200, [{'id': '1', 'name': 'anuncios', 'type': 0, 'parent_id': None}])
    antes = (canales.sin_acceso, canales.sin_acceso_sv, canales.afuera_sv)
    try:
        leidos = {x[2] for x in canales(_S())}
        ok = (canales.sin_acceso_sv == {'CH', 'FFA'} and canales.afuera_sv == {'CH'} and 'DRA' in leidos
              and not leidos & {'CH', 'FFA'} and _nombres_sv().get('CH') == 'Cypherhood')
    finally:
        canales.sin_acceso, canales.sin_acceso_sv, canales.afuera_sv = antes
    mal += not ok
    print('   %s un servidor público que sacó al bot (200 sin canales) cuenta como afuera, y uno sin permiso no'
          % ('✅' if ok else '🔴'))

    # 🔴 LAS DOS FORMAS DEL CAMPO, con los dos anuncios reales de FFA.
    a = parsear({'content': REAL_A, 'id': '1', 'timestamp': '2026-09-23T01:30:00'},
                'FFA', 'eventos')
    b = parsear({'content': REAL_B, 'id': '2', 'timestamp': '2026-09-22T21:56:00'},
                'FFA', 'eventos')
    for et, x, nom, org in (('valor adentro del backtick', a,
                             'DESGRACIAS EN TOKYO VOL 10', 'Lewis'),
                            ('valor afuera', b, 'ELRAP FECHA 5', '@nachonc_')):
        ok = x and x['nombre'] == nom and x['organizador'] == org
        mal += not ok
        print('   %s %-28s %s · %s'
              % ('✅' if ok else '🔴', et,
                 (x or {}).get('nombre', '—'), (x or {}).get('organizador', '—')))

    # 🔑 QUIÉN LO PUBLICÓ, COMO HUELLA: la misma que la del autor de una llave
    # (`llaves_a_entrada.huella_autor()`), y nunca la cuenta
    import hashlib
    c = parsear({'content': REAL_A, 'id': '3', 'timestamp': '2026-09-23T01:30:00',
                 'author': {'id': '123456789012345678', 'username': 'x'}}, 'FFA', 'eventos')
    ok = (c and c['autor_h'] == hashlib.sha1(b'lg-autor:123456789012345678').hexdigest()[:16]
          and '123456789012345678' not in json.dumps(c) and a['autor_h'] == '')
    mal += not ok
    print('   %s quién publicó el anuncio, como huella (y vacía sin cuenta)' % ('✅' if ok else '🔴'))

    ok = a and a['inscriptos'] == 12 and a['cupo_total'] == 16
    mal += not ok
    print('   %s los cupos se parten en dos números   %s'
          % ('✅' if ok else '🔴',
             '%s de %s' % ((a or {}).get('inscriptos'), (a or {}).get('cupo_total'))))

    # 🔑 EL LECTOR ANCHO (25/09/2026): cada servidor, como lo escribe. Los
    # formatos de texto están en `bot/avisos_casos.json`; acá lo que ese
    # contrato no cubre.
    card = {'content': '', 'embeds': [{'title': '🏆 LA NOCHE DEL FREE',
                                       'description': '¡Inscríbete presionando el botón de abajo!'}]}
    x = parsear(card, 'DRA', 'competencias')
    ok = bool(x) and x['nombre'] == 'LA NOCHE DEL FREE'
    mal += not ok
    print('   %s la tarjeta del Centro de Competencias de DRA   %s'
          % ('✅' if ok else '🔴', (x or {}).get('nombre', '—')))
    x = parsear({'content': '', 'embeds': [{'title': '🏆 prueba',
                                           'description': '¡Inscríbete presionando el botón de abajo!'}]},
                'DRA', 'competencias')
    mal += bool(x)
    print('   %s y la de una prueba del sistema, no' % ('✅' if not x else '🔴'))
    # ⚖️ jurado, host y DJ (Dlx, 08/10/2026): las menciones como las manda Discord, «yo» es quien publicó, y
    # «@everyone» o «???» no son nadie
    st, au = staff_de({'content': '# COPA\n**JURADOS:** <@1> <@2> ???\n**HOST:** @everyone\n**DJ:** yo\n'
                                  '**CUPOS:** 16', 'author': {'global_name': '- 𝘾𝙍𝙊𝙉𝙊𝙓 🇨🇱'},
                       'mentions': [{'id': '1', 'global_name': 'Flennzs | ⛩️'}, {'id': '2', 'username': 'kravitz'}]})
    ok = st == {'jurado': ['Flennzs | ⛩️', 'kravitz'], 'dj': ['CRONOX 🇨🇱']} and au == 'CRONOX 🇨🇱'
    mal += not ok
    print('   %s jurado, host y DJ del anuncio: las menciones, «yo» y lo que no es nadie  %s' % ('✅' if ok else '🔴', st))
    # 👥 los organizadores de a uno y con su cuenta (Dlx, 14/10/2026: «que los organizadores tengan su foto y perfil»):
    # los tres casos de ese día, la plantilla de FVS y una regla que dice «organizadores» y no es el campo
    _au = {'id': '77', 'global_name': 'HERY'}
    _o = [organizadores({'content': '- **ORGANIZADOR** FLENNZS <a:MEXICO:1> + LEWITO <a:ARGENTINA:2> + AX <a:VE:3> ',
                         'author': _au}),
          organizadores({'content': '💻  __`ORGANIZADOR:`__ <@55>🇨🇱', 'author': _au,
                         'mentions': [{'id': '55', 'global_name': 'Velatz'}]}),
          organizadores({'content': '💻  __`ORGANIZADOR:`__ Yo ', 'author': _au}),
          organizadores({'content': '# ➤ 𝐎𝐑𝐆𝐀𝐍𝐈𝐙𝐀𝐃𝐎𝐑 :\n# 𐬺 yo\n', 'author': _au}),
          organizadores({'content': '3.▫️ 🎙️ Entra cuando los organizadores hagan el anuncio', 'author': _au}),
          organizadores({'content': '**ORGANIZADOR**: Kravitz y nachonc_', 'author': _au})]
    ok = (_o[0] == [{'n': 'FLENNZS', 'id': ''}, {'n': 'LEWITO', 'id': ''}, {'n': 'AX', 'id': ''}]
          and _o[1] == [{'n': 'Velatz', 'id': '55'}] and _o[2] == [{'n': 'HERY', 'id': '77'}] and _o[3] == _o[2]
          and _o[4] == [] and [x['n'] for x in _o[5]] == ['Kravitz', 'nachonc_'])
    mal += not ok
    print('   %s los organizadores de a uno, con su cuenta: «+» y banderas, la mención, «yo», FVS  %s'
          % ('✅' if ok else '🔴', '' if ok else _o))
    # 🆚 la plantilla de FVS: el título de puros emojis, «BENEFICIOS» y abajo su valor, «# 𐬺 yo» y «DJ Y HOST»
    fvs = parsear({'content': '┏━━━━✰( )✰━━━━┓\n# 👀👀👀 #\n┗━━━━✰( )✰━━━━┛\n\n# RANGO D\n\n# 𝐁𝐄𝐍𝐄𝐅𝐈𝐂𝐈𝐎𝐒\n'
                              'puntos de ascenso\n\n⚔️ ••• 𝐌𝐎𝐃𝐀𝐋𝐈𝐃𝐀𝐃 ••• ⚔️ \n1v1 \n\n# ➤ 𝐎𝐑𝐆𝐀𝐍𝐈𝐙𝐀𝐃𝐎𝐑 :\n# 𐬺 yo\n\n'
                              '# ➤ 𝐃𝐉 𝐘 𝐇𝐎𝐒𝐓 :\n# 𐬺 yo\n\nANTES DE ESE MENSAJE NO PONGAN NINGUN OTRO.',
                   'id': '1', 'timestamp': '2026-09-13T18:31:00', 'author': {'global_name': 'Mathhias'}}, 'FVS', 'anuncios')
    ok = bool(fvs) and fvs['nombre'] == '👀👀👀' and fvs['organizador'] == 'Mathhias' \
        and fvs['premios'] == 'puntos de ascenso' and fvs['staff'] == {'dj': ['Mathhias'], 'host': ['Mathhias']}
    mal += not ok
    print('   %s FVS: el título de emojis, BENEFICIOS, «# 𐬺 yo» es quien lo publicó y «DJ Y HOST» llena los dos  %s'
          % ('✅' if ok else '🔴', {k: fvs[k] for k in ('nombre', 'organizador', 'premios', 'staff')} if fvs else None))
    ok = campo_linea(norm_linea('⚙️*〔𝐎𝐑𝐆𝐀𝐍𝐈𝐙𝐀𝐃𝐎𝐑〕: @nachonc_')) == ('organizador', 9, 1) \
        and campo_linea(norm_linea('<:reloj:1> - 𝐇𝐎𝐑𝐀 𝐈𝐍𝐒𝐂𝐑𝐈𝐏𝐂𝐈𝐎𝐍𝐄𝐒 -'))[0] == 'inscripciones' \
        and campo_linea(norm_linea('Las inscripciones estarán abiertas 10 minutos antes en este canal')) is None \
        and campo_linea(norm_linea('## TORNEO SNAKE')) is None
    mal += not ok
    print('   %s un campo es un campo en letras decoradas; una oración, no' % ('✅' if ok else '🔴'))
    # 🔴 «HORARIOS PARA LA FINAL…» (URBF, 02/10/2026) es una frase; con una hora o los dos puntos, es el campo
    ok = campo_de('# HORARIOS PARA LA FINAL NACIONAL ALBICELESTE 🕚') is None \
        and campo_de('HORARIOS')[0] == 'horario' \
        and campo_de('EMPIEZA HOY A LAS <t:1790109000:t>')[0] == 'horario' \
        and campo_de('● HORA: EN 20 MINUTOS')[0] == 'horario' \
        and campo_de('COMIENZA EN 10 MINUTOS VAYAN ENTRANDO')[0] == 'horario' \
        and parsear({'content': '# HORARIOS PARA LA FINAL NACIONAL ALBICELESTE 🕚\n'
                     '✅ - ESTE EMOJI CONFIRMA TU ASISTENCIA A LAS HORAS Y AL EVENTO\n@everyone'}, 'X', 'x') is None
    mal += not ok
    print('   %s «HORARIOS PARA LA FINAL…» sin hora es un título, no un horario' % ('✅' if ok else '🔴'))
    # DISCORD STYLE 20 (DDS, 08/11/2026): la hora de verdad, antes o después del título «HORARIOS INTERNACIONALES»
    _dds = '📅 **FECHA:** Domingo 29 de noviembre.\n🕖 **HORA:** 7:00 PM 🇵🇪 Perú.\n\n🌎 **HORARIOS INTERNACIONALES**\n'
    ok = '7:00' in (campos_lineas(_dds).get('horario') or '') \
        and '7:00' in (campos_lineas('🌎 **HORARIOS INTERNACIONALES**\n🕖 **HORA:** 7:00 PM 🇵🇪').get('horario') or '')
    mal += not ok
    print('   %s «HORA: 7:00 PM 🇵🇪» le gana a «HORARIOS INTERNACIONALES», que no trae hora (DDS)' % ('✅' if ok else '🔴'))

    # ⚠️ Y LO QUE NO ES «12 de 16» NO SE FUERZA.
    casos = [('12/16/24/32/36', (None, None)), ('♾️', (None, None)),
             ('8 / 16', (8, 16)), ('', (None, None))]
    d = [c for c, e in casos if cupos(c) != e]
    mal += bool(d)
    print('   %s una lista de tamaños o un ∞ no son «x de y»%s'
          % ('✅' if not d else '🔴', '' if not d else '  %s' % d))

    # 🔴 LA FIRMA SON DOS CAMPOS, no un título: en estos canales hay
    # links sueltos, @everyone y tablas de clasificados.
    basura = ['@everyone\nhttps://discord.gg/xxx',
              '# ⭐ CLASIFICADOS: ⭐\n1.- RESPAWN\n2.- SOL',
              '▬▬▬▬▬▬▬▬▬▬']
    d = [t[:22] for t in basura
         if parsear({'content': t, 'id': 'x', 'timestamp': ''}, 'FFA', 'c')]
    mal += bool(d)
    print('   %s un link suelto o una tabla NO son un anuncio%s'
          % ('✅' if not d else '🔴', '' if not d else '  %s' % d))

    # el nombre no puede salir de la fila de adornos
    ok = nombre_de('▬▬▬▬▬▬\n# COPA X\n💻 `ORGANIZADOR:a`') == 'COPA X'
    mal += not ok
    print('   %s el nombre salta la fila de adornos   %r'
          % ('✅' if ok else '🔴',
             nombre_de('▬▬▬▬▬▬\n# COPA X\n💻 `ORGANIZADOR:a`')))

    # 🔴 ANOTARSE Y CHARLAR, con los mensajes reales de FFA.
    print('')
    casos = [('Fokox🇦🇷', True), ('shuliot 🇦🇷', True), ('Zignos 🇩🇴', True),
             ('ya', False), ('Empieza cuando ?', False), ('??', False),
             ('Va corriendo ! Estamos a full', False),
             ('Mi sicario no soy yo?', False)]
    d = [t for t, e in casos if es_inscripcion(t) is not e]
    mal += bool(d)
    print('   %s se separa anotarse de charlar%s'
          % ('✅' if not d else '🔴', '' if not d else '  %s' % d))
    # ⚠️ y un nombre del padrón SIN bandera también cuenta: `masino`
    ok = es_inscripcion('Pichulamc') or 'sin padrón' in ''
    print('   %s un nombre conocido sin bandera también   %s'
          % ('✅' if ok else 'ⓘ', es_inscripcion('Pichulamc')))

    # 🔴 «INSCRIPCIONES ABIERTAS / CERRADAS», que es la señal que Dlx
    # pidió. Los dos primeros son mensajes reales: el de FFA y el de
    # DIMENSIÓN DEL FREESTYLE.
    print('')
    casos = [
        ('# INSCRIPCIONES ABIERTAS COMPE TROL 0/12 @everyone', 'abiertas'),
        ('# INSCRIPCIONES CERRADAS @everyone', 'cerradas'),
        # ⚠️ separadas: un patrón que las pida pegadas lee esto como
        # apertura, o sea **al revés de lo que dice**
        ('inscripciones abiertas… ya cerradas', 'cerradas'),
        ('hola que tal', ''),
        ('se abren las inscripciones', 'abiertas'),
        ('cerrado el local', ''),          # sin «inscrip» no es la marca
    ]
    d = [(t[:26], marca_inscripcion(t)) for t, e in casos
         if marca_inscripcion(t) != e]
    mal += bool(d)
    print('   %s abiertas / cerradas se leen bien%s'
          % ('✅' if not d else '🔴', '' if not d else '  %s' % d))

    # 🔴 Y UNA MARCA VIEJA NO DICE NADA DE HOY. Medido: una de **junio**
    # se le estaba pegando a los anuncios de septiembre.
    import datetime as _dt
    ahora = _dt.datetime(2026, 9, 23, 6, 0, 0)
    ok = (_vigente('2026-09-23T03:15:00', ahora)
          and not _vigente('2026-06-17T18:29:00', ahora))
    mal += not ok
    print('   %s una marca de hace tres meses no cuenta como estado de hoy'
          % ('✅' if ok else '🔴'))

    # 🖼️ EL AFICHE DE VALHALLA VOL1 (ACADEMIA, 04/10/2026), con el texto que
    # devolvió la IA de verdad: «@everyone» y la imagen, nada más.
    import cuando as _C
    leido = ('VALHALLA \nVOL1\n\n7PM CHILE\nDOMINGO 4 DE OCTUBRE\n$10 DÓLARES DE PREMIO\n\n'
             'SOLO EN DISCORD: LA CREW')
    afiche = {'id': '1556352011316756530', 'channel_id': '1309243940448243856',
              'timestamp': '2026-10-04T17:07:00+00:00', 'content': '@everyone', 'author': {'id': '1'},
              'attachments': [{'content_type': 'image/png', 'width': 1024, 'height': 1451,
                               'proxy_url': 'https://media.discordapp.net/attachments/1/2/a.png?ex=1'}]}
    ok = parsear(afiche, 'ACAD', 'torneos') is None
    a = parsear(dict(afiche, content='@everyone\n' + rotular_afiche(leido)), 'ACAD', 'torneos')
    ok = ok and bool(a) and a['nombre'] == 'VALHALLA VOL1' and a['fecha'] == 'DOMINGO 4 DE OCTUBRE' \
        and _C.momento(a) == '2026-10-04T22:00:00'
    mal += not ok
    print('   %s un afiche: sin su texto no es nada; leído, VALHALLA VOL1 el 4/10 a las 7 PM de Chile%s'
          % ('✅' if ok else '🔴', '' if ok else '  %s' % (a and {k: a[k] for k in ('nombre', 'horario', 'fecha')})))
    dom = _dt.datetime(2026, 10, 4, 18, 0, tzinfo=_dt.timezone.utc)
    ok = (pide_ocr(afiche, dom)
          and not pide_ocr(dict(afiche, attachments=[]), dom)
          and not pide_ocr(dict(afiche, content='x' * 200), dom)
          and not pide_ocr(afiche, dom + _dt.timedelta(days=4)))
    mal += not ok
    print('   %s se lee sólo lo que parece un afiche: con imagen, poco texto y de estos días'
          % ('✅' if ok else '🔴'))
    # 🔴 el horario de clases de LKR (15/11/2026) no es un evento; el VALHALLA de arriba sigue siéndolo
    _clase = ('Nº    HORA    LUNES    MARTES    MIÉRCOLES    JUEVES    VIERNES\n2    7:00 - 8:20\n'
              '3    8:20 - 9:40    VALORES Y CIUDADANIA\n4    9:40 - 11:00    FCTP\n2D0 AÑO SECCIÓN "B" - GUIA: X')
    ok = rotular_afiche(_clase) == '' and parsear(dict(afiche, content='@everyone\n' + rotular_afiche(_clase)),
                                                  'LKR', 'fms-anuncios') is None and a is not None
    mal += not ok
    print('   %s un horario de clases no es un afiche: franjas «7:00 - 8:20» y los días de la semana en fila'
          % ('✅' if ok else '🔴'))
    ok = parsear(dict(afiche, content='@everyone\n' + rotular_afiche('GANADOR DE LA COMPE\nfelicidades')),
                 'ACAD', 'torneos') is None
    mal += not ok
    print('   %s un afiche sin hora ni fecha no es un anuncio' % ('✅' if ok else '🔴'))
    # 🔴 EL TORNEO CLASIFICATORIO DE DDS (18/11/2026), con el texto que devolvió la IA: la fecha y la hora partidas
    _dds = ('TORNEO CLASIFICATORIO\nPOR UN CUPO A LA \nDISCORD LEAGUE STYLE 2 WORLD\n\nSÁBADO 21 \nDE NOVIEMBRE\n'
            '7:00 PM\nHORA PERU\n\nHORAS EN OTROS PAÍSES\n\nColombia: 7:00 PM\nMéxico (CDMX): 6:00 PM\n'
            'Estados Unidos (Los Angeles): 1:00 AM (22)\n\n¡DEMUESTRA TU NIVEL \nY ASEGURA TU CUPO!')
    af_dds = dict(afiche, id='1572422869164498946', timestamp='2026-11-18T01:27:06+00:00')
    a2 = parsear(dict(af_dds, content='@everyone\n' + rotular_afiche(_dds)), 'DDS', 'anuncios')
    ok = bool(a2) and a2['nombre'] == 'TORNEO CLASIFICATORIO' and a2['fecha'] == 'SÁBADO 21 DE NOVIEMBRE' \
        and _C.momento(a2) == '2026-11-22T00:00:00'
    # ⚠️ y «HORA PERU» suelto debajo del título no se pega al nombre: el de arriba no trae hora
    a3 = parsear(dict(afiche, content='@everyone\n' + rotular_afiche('LA COMPE\nHORA PERU\nSÁBADO 21\n7 PM')),
                 'DDS', 'anuncios')
    ok = ok and bool(a3) and a3['nombre'] == 'LA COMPE'
    mal += not ok
    print('   %s un afiche con «DE NOVIEMBRE» y «HORA PERU» en su renglón: el sábado 21/11 a las 7 PM de Perú%s'
          % ('✅' if ok else '🔴', '' if ok else '  %s · %s' % (a2 and {k: a2[k] for k in ('nombre', 'horario', 'fecha')},
                                                                 a3 and a3['nombre'])))
    mem = {'msgs': {'1572422869164498946': {'texto': _dds, 't': '2026-11-18T01:32:21'}}}
    d20 = _dt.datetime(2026, 11, 21, 3, 0, tzinfo=_dt.timezone.utc)
    ok = (not pide_ocr(af_dds, d20)
          and afiche_guardado_vigente(af_dds, mem, a2, d20)
          and afiche_guardado_vigente(af_dds, mem, a2, d20 + _dt.timedelta(hours=32))
          and not afiche_guardado_vigente(af_dds, mem, a2, d20 + _dt.timedelta(hours=34))
          and not afiche_guardado_vigente(af_dds, {'msgs': {}}, a2, d20)
          and not afiche_guardado_vigente(afiche, {'msgs': {afiche['id']: {}}},
                                          parsear(dict(afiche, content='@everyone\n# X\nCUPOS: 8'), 'ACAD', 'torneos'), d20))
    mal += not ok
    print('   %s un afiche ya leído sigue pasadas las 72 horas mientras su evento no pasó (hasta %d horas después);'
          ' sin leer o sin hora, no' % ('✅' if ok else '🔴', AFICHE_HORAS_DESPUES))
    # 🔴 LOS QUE MANDAN 95 (FFA, novedades, 15/10/2026): la captura que subió Dlx no se lee como afiche, ni nueva ni ya
    # leída, ni lo que sube el bot; la de un organizador, sí. Y las dos cuentas, las mismas que en avisos.js y verificados
    af_lqm = dict(afiche, id='1560102246736470056', timestamp='2026-10-15T01:29:20+00:00', author={'id': DUENO})
    d15 = _dt.datetime(2026, 10, 15, 2, 0, tzinfo=_dt.timezone.utc)
    mem_lqm = {'msgs': {af_lqm['id']: {'texto': 'LOS QUE MANDAN\n95'}}}
    try:
        import verificados as _VE
        with io.open(os.path.join(SCR, 'avisos.js'), encoding='utf-8') as _f:
            _js = _f.read()
        cuentas = (DUENO == _VE.DUENO and "export const DUENO = '%s'" % DUENO in _js
                   and "export const APP_ID = '%s'" % BOT_ID in _js)
    except Exception:                                    # noqa: BLE001
        cuentas = False
    ok = (cuentas and afiche_a_leer(af_lqm, mem_lqm, d15) == ''
          and afiche_a_leer(af_lqm, mem_lqm, d15 + _dt.timedelta(days=5)) == ''
          and afiche_a_leer(dict(af_lqm, author={'id': BOT_ID}), {'msgs': {}}, d15) == ''
          and afiche_a_leer(dict(af_lqm, author={'id': '1'}), {'msgs': {}}, d15) == 'nuevo'
          and afiche_a_leer(dict(af_lqm, author={'id': '1'}), mem_lqm, d15 + _dt.timedelta(days=5)) == 'viejo'
          and pide_ocr(af_lqm, d15))
    mal += not ok
    print('   %s la imagen que sube la Liga (Dlx o su bot) no se lee como afiche; la de un organizador, sí%s'
          % ('✅' if ok else '🔴', '' if cuentas else '  (las cuentas no son las de avisos.js o verificados.py)'))
    # 🔴 EL AFICHE DE OTRA FECHA (LKR, con el texto que devolvió la IA): la JORNADA 1 de FMS en Vorterix, subida el 02/11
    # para el 18/10, y la Red Bull Batalla del 7 de febrero, subida el 30/10 (dos veces) y el 02/11. Sin cuándo se
    # publicó, como hasta hoy. Y el más lejano de verdad, que estuvo en el calendario: DISCORD STYLE 20 (DDS, msg
    # 1568858360151941140), subido el 08/11 para el 29/11, a 21 días (el texto de la IA, sin los horarios de cada país)
    _jor =('JORNADA 1\nBUENOS AIRES\nDOM. 18 DE OCTUBRE\nLUGAR: TEATRO VORTERIX\nINICIO FMS: 17:30H\n'
            'ENTRADAS EN: FMS.TV\nOCB | VORTERIX | mts | ALLACCESS')
    _rb = ('Red Bull\nBATALLA\n5 VIDAS\n\nY O I K E R \t\t\t\t\tJ O T A\n8 : 0 0 \t\t\t\t\t\t8 : 0 0\n\nC H U T Y\n\n'
           '7 DE FEBRERO\n\n16 HRS MEX | 17 HRS COL | 19 HRS ARG | 23 HRS ESP\n\nredbull.com/batalla')
    _hongo = 'FREESTYLE MASTER\nHONGO\n24 DE OCTUBRE\n20:00'
    _ds20 = ('DISCORD STYLE FREESTYLE LEAGUE\n\nDISCORD STYLE 20\n\nUNA ÚLTIMA JORNADA\nUN RECUERDO MÁS QUE DEJAR\n\n'
             'FECHA: DOMINGO \n29 DE NOVIEMBRE\n\nHORA: 7:00 PM PERÚ\n\nHORARIOS INTERNACIONALES\n\nPERÚ: 7:00 PM\n'
             'ESPAÑA: 1:00 AM DEL LUNES 30\n\nINSCRIPCIONES\nSE ABRIRÁN UNOS DÍAS ANTES.')
    ok = (rotular_afiche(_jor, '2026-11-02T11:19:25+00:00') == ''
          and parsear(dict(afiche, content='@everyone\n' + rotular_afiche(_jor, '2026-11-02T11:19:25+00:00')),
                      'LKR', 'anuncios') is None
          and rotular_afiche(_rb, '2026-10-30T00:23:47+00:00') == ''
          and parsear(dict(afiche, content='@everyone\n' + rotular_afiche(_rb)), 'LKR', 'anuncios') is not None
          and rotular_afiche(_hongo, '2026-10-07T04:02:39+00:00') != ''
          and rotular_afiche(_ds20, '2026-11-08T05:23:01+00:00') != ''
          and rotular_afiche(leido, afiche['timestamp']) == rotular_afiche(leido)
          and rotular_afiche(_dds, af_dds['timestamp']) == rotular_afiche(_dds)
          # ⚠️ pasada la medianoche, el de ayer sigue: un día de tolerancia
          and rotular_afiche('LA COMPE\n18 DE OCTUBRE\n9 PM', '2026-10-19T03:30:00') != ''
          # 🔴 y en el cambio de año: el 31/12 subido el 01/01 a las 02:30 UTC (el 31 a la noche en América) sigue;
          # subido el 03/01, ya pasó
          and rotular_afiche('GRAN CIERRE\n31 DE DICIEMBRE\n11 PM ARGENTINA', '2027-01-01T02:30:00+00:00') != ''
          and rotular_afiche('GRAN CIERRE\n31 DE DICIEMBRE\n11 PM ARGENTINA', '2027-01-03T02:30:00+00:00') == ''
          # ⚠️ el 29 de febrero no corta la búsqueda: 2026 y 2027 no lo tienen, 2028 sí (a 90 días: fuera; a 9, no)
          and rotular_afiche('LA COMPE\n29 DE FEBRERO\n9 PM', '2027-12-01T18:00:00') == ''
          and rotular_afiche('LA COMPE\n29 DE FEBRERO\n9 PM', '2028-02-20T18:00:00') != '')
    # ⚠️ y `leer()` le pasa cuándo se publicó: sin eso, nada de lo de arriba llega al ciclo y estos casos seguirían en
    # verde, porque prueban `rotular_afiche()` suelta
    try:
        import inspect as _ins
        pasa_pub = "rotular_afiche(t_img, m.get('timestamp'))" in _ins.getsource(leer)
    except (OSError, TypeError):
        pasa_pub = False
    ok = ok and pasa_pub
    mal += not ok
    print('   %s un afiche cuya fecha ya pasó (JORNADA 1, 02/11 para el 18/10) o cae a más de %d días (Red Bull, 30/10 '
          'y 02/11 para el 7/2) no es un anuncio; el de 21 días (DISCORD STYLE 20) y el 31/12 subido el 01/01, sí%s'
          % ('✅' if ok else '🔴', AFICHE_DIAS, '' if pasa_pub else '  (leer() no le pasa cuándo se publicó)'))
    # 🔴 #562 (LKR, 02/11/2026): el line-up de la FMS Colombia, con el texto que devolvió la IA. El «ZZZ» de abajo del
    # «CONFIRMADO» se pegaba al nombre; ahora el nombre es «Freestyle Master Series», VALHALLA VOL1 sigue entero y
    # «Red Bull» / «19 CONTRA» / «TODOS» (DDF, 09/11/2026) sigue siendo «Red Bull TODOS»
    _fms = ('Freestyle Master Series\nLINE UP\n#FMSColombia\nFreestyle Master Series\nLINE UP\n#FMSColombia\n'
            'CONFIRMADO\nZZZ\n1ra Temporada\nCONFIRMADO\nLUISMc\nOCB | Tr- ce\nDOMINICAN\n1ra Temporada\n'
            'CONFIRMADO\nHIREX\nOCB | Tr- ce\nCONFIRMADO\nMATTHIAS\n1ra Temporada\nMATTHIAS\n11.10\n17:30HRS\n'
            'CONFIRMADO\nGERONIMO\nBOGOTÁ')
    a4 = parsear(dict(afiche, id='1566872940094554203', timestamp='2026-11-02T17:53:40+00:00',
                      content='@everyone\n' + rotular_afiche(_fms, '2026-11-02T17:53:40+00:00')), 'LKR', 'anuncios')
    a5 = parsear(dict(afiche, content='@everyone\n' + rotular_afiche('LINE UP\nLA COMPE\nVOL2\n8 PM')), 'LKR', 'anuncios')
    a6 = parsear(dict(afiche, content='@everyone\n' + rotular_afiche(
        'Red Bull\n19 CONTRA \nTODOS\n\n1 MC, VARIAS BATALLAS, 1 LOGRO\n\nDDF, | DISCORD\n\n9 DE NOVIEMBRE 2026',
        '2026-11-09T19:34:30+00:00')), 'DDF', 'Eventos')
    ok = bool(a4) and a4['nombre'] == 'Freestyle Master Series' and a['nombre'] == 'VALHALLA VOL1' \
        and bool(a5) and a5['nombre'] == 'LA COMPE VOL2' and bool(a6) and a6['nombre'] == 'Red Bull TODOS'
    mal += not ok
    print('   %s un afiche de line-up: ni «CONFIRMADO» ni el nombre de abajo se pegan al título (#562 «ZZZ»); '
          '«Red Bull TODOS», sí%s' % ('✅' if ok else '🔴', '' if ok else '  %s · %s · %s' % (
              a4 and a4['nombre'], a5 and a5['nombre'], a6 and a6['nombre'])))

    # 🏷️ #531 (FFA, 26/10/2026): el anuncio de Kravitz, armado con los campos que guardó `datos/anuncios.json` ese día
    # (el texto ya no está). Se leía «DETALLES DEL EVENTO» y la llave sin título lo heredó; ahora es un evento con el
    # nombre de su formato, como «DATOS DEL EVENTO». Y la plantilla de FFA del #470 (14/10), igual
    _det = ('# DETALLES DEL EVENTO\nORGANIZADOR: KRAVITZ\nRANGO: BRONCE III\nFECHA: HOY\nHORARIO: CUANDO TODO ESTÉ LISTO\n'
            'PREMIOS: ROL CAMPEON Y PUNTOS RANKING\nJURADO: Kravitz\nHOST: 🎤 KRAVITZ 🇨🇷\nDJ: Kravitz\n@everyone')
    a7 = parsear({'content': _det, 'id': '1564400559778300125', 'timestamp': '2026-10-26T22:09:18'}, 'FFA', 'eventos')
    a8 = parsear({'content': _det.replace('# DETALLES DEL EVENTO', '# __ Inserte Nombre de la Compe __\nMODALIDAD: 1 🆚 1'),
                  'id': '8', 'timestamp': '2026-10-14T05:18:09'}, 'FFA', 'eventos')
    a9 = parsear({'content': _det.replace('# DETALLES DEL EVENTO', '# FREESTYLE LEAGUE'), 'id': '9',
                  'timestamp': '2026-10-14T05:18:09'}, 'FFA', 'eventos')
    ok = bool(a7) and a7['nombre'] == 'COMPE SIN NOMBRE' and bool(a8) and a8['nombre'] == 'COMPE 1 1' \
        and bool(a9) and a9['nombre'] == 'FREESTYLE LEAGUE'
    mal += not ok
    print('   %s «DETALLES DEL EVENTO» (#531) e «Inserte Nombre de la Compe» (#470) no son el nombre: queda el formato%s'
          % ('✅' if ok else '🔴', '' if ok else '  %s · %s · %s' % (a7 and a7['nombre'], a8 and a8['nombre'],
                                                                     a9 and a9['nombre'])))

    # 📢 LOS ANUNCIOS OFICIALES: un anuncio de verdad sí; un «@everyone» solo, lo del bot de la Liga y lo vacío, no
    _cw = 'Konan 🇦🇷 <@700000000000000001>'
    ok_aw = (autor_inscripcion({'author': {'id': BOT_ID, 'bot': True}, 'content': _cw}) == '700000000000000001' and es_inscripcion(_cw)
             and autor_inscripcion({'author': {'id': '9', 'bot': True}, 'content': _cw}) == ''
             and autor_inscripcion({'author': {'id': BOT_ID, 'bot': True}, 'content': 'Inscripciones abiertas'}) == ''
             and autor_inscripcion({'author': {'id': '8'}, 'content': _cw}) == '8'
             and "export const APP = '%s'" % BOT_ID in io.open(os.path.join(SCR, 'anotarse.js'), encoding='utf-8').read())
    print('  %s  la inscripción desde la página es de la persona que menciona, no del bot' % ('ok ' if ok_aw else 'MAL'))
    mal += 0 if ok_aw else 1
    real = {'id': '1560000000000000001', 'timestamp': '2026-11-12T18:00:00+00:00', 'author': {'id': '9'},
            'content': '<@&123> **📢 NUEVA TEMPORADA DE LA LIGA FFA**\nEl lunes arrancamos con premios y cupos nuevos. ¡Los esperamos!'}
    o = oficial_de(real, 'FFA', 'anuncios', '11', '22')
    ok = (bool(o) and o['tit'] == '📢 NUEVA TEMPORADA DE LA LIGA FFA' and o['tx'].startswith('El lunes')
          and o['link'] == 'https://discord.com/channels/11/22/1560000000000000001'
          and oficial_de(dict(real, content='@everyone'), 'FFA', 'anuncios', '11', '22') is None
          and oficial_de(dict(real, author={'id': BOT_ID}), 'FFA', 'anuncios', '11', '22') is None
          and oficial_de({'id': '3', 'timestamp': 'x', 'author': {'id': '9'}, 'content': '',
                          'embeds': [{'title': 'Torneo de verano', 'description': 'Abren las inscripciones el viernes a la noche'}]},
                         'SR', 'novedades', '1', '2')['tit'] == 'Torneo de verano')
    rb = oficial_de(dict(real, content='<:RedBull:1496620418172194886> **RED BULL BATALLA 2026**\n|| 🚨 LA ÚLTIMA   INTERNACIONAL ||'),
                    'FRZ', 'anuncios', '1', '2')
    ok = ok and rb['tit'] == 'RED BULL BATALLA 2026' and rb['tx'] == '🚨 LA ÚLTIMA INTERNACIONAL' \
        and oficial_de(dict(real, content='https://discord.gg/xa3f4ABcU'), 'DDF', 'anuncios', '1', '2') is None
    mal += not ok
    print('   %s un anuncio oficial: el de verdad sí (con su link, sin emojis propios ni spoilers); un @everyone solo, un link '
          'solo y lo del bot de la Liga, no' % ('✅' if ok else '🔴'))
    import datetime as _dt2
    hoy = _dt2.datetime(2026, 11, 12, 20, 0)
    xs = [{'servidor': 'FFA', 'msg_id': str(i), 'cuando': '2026-11-%02dT10:00:00' % (1 + i)} for i in range(5)]
    viejo = {'servidor': 'SR', 'msg_id': '99', 'cuando': '2026-08-01T10:00:00'}
    j = juntar_oficiales(xs[:2], xs[1:] + [viejo], hoy)
    ok = [x['msg_id'] for x in j] == ['4', '3', '2'] and len(j) == OFICIALES_POR_SV
    mal += not ok
    print('   %s los oficiales: sin repetir, los %d más nuevos de cada servidor y nada de hace más de %d días'
          % ('✅' if ok else '🔴', OFICIALES_POR_SV, OFICIALES_DIAS))

    # 🧭 lo elegido en el /setup se suma a lo encontrado por nombre, sin repetir y sin lo de afuera (19/11/2026)
    cs = [{'id': '1', 'name': 'torneos-semanales', 'type': 0}, {'id': '2', 'name': 'anotate-aca', 'type': 0},
          {'id': '3', 'name': 'eventos', 'type': 0}, {'id': '4', 'name': 'oculto', 'type': 0, 'parent_id': '9'},
          {'id': '5', 'name': 'voz', 'type': 2}]
    ya = [('3', 'eventos', 'X', 'eventos', 'g', '')]
    e1 = del_setup(cs, {'canales_setup': {'an': '1', 'in': '2'}}, 'X', 'g', set(), ya)
    e2 = del_setup(cs, {'canales_setup': {'an': '3', 'in': '4'}}, 'X', 'g', {'9'}, ya)
    e3 = del_setup(cs, {'canales_setup': {'an': '5'}}, 'X', 'g', set(), ya) + del_setup(cs, {}, 'X', 'g', set(), ya)
    ok = ([(x[0], x[3]) for x in e1] == [('1', 'eventos'), ('2', 'inscripciones')] and e2 == [] and e3 == [])
    mal += not ok
    print('   %s los canales del /setup se suman a los encontrados por nombre; uno repetido, uno de afuera o uno de voz, no'
          % ('✅' if ok else '🔴'))

    print('\n  %s\n' % ('todo ok' if not mal else '🔴 %d problema(s)' % mal))
    return 1 if mal else 0


def main():
    if '--auto' in sys.argv:
        return _self_check()
    s = _sesion()
    anuncios, inscr = leer(s)
    # 🔑 Y LAS QUE EL VIGÍA LEYÓ CADA MINUTO, aunque el canal ya las haya
    # borrado: las del canal primero, así un mensaje editado queda como está
    # hoy (ver `del_vigia()` y `guardar()`)
    vig = del_vigia()
    if vig:
        vistos = {i.get('msg_id') for i in inscr}
        extra = [i for i in vig if i['msg_id'] not in vistos]
        inscr = list(inscr) + extra
        print('   inscripciones del vigía: %d (%d que el canal ya no tiene)' % (len(vig), len(extra)))
    # ⚠️ LOS ANUNCIOS SE PISAN (`guardar()`), así que un canal que no se pudo
    # leer borraba de la web los eventos de ese servidor hasta la corrida
    # siguiente. Se quedan los de antes, sólo de ese servidor.
    if getattr(leer, 'fallaron', None):
        _cg = cargar() or {}
        previos = [a for a in (_cg.get('anuncios') or []) + ((_cg.get('reconocidos') or {}).get('anuncios') or [])
                   if a.get('servidor') in leer.fallaron]
        anuncios += previos
        print('   ⚠️ sin leer: %s — quedan sus %d anuncio(s) de antes'
              % (', '.join(sorted(leer.fallaron)), len(previos)))
    # ⏰ la hora que el organizador le contestó a ULAYA (bot/hora.js), en su anuncio: antes de guardar, así el calendario y
    # todo lo que lee `datos/anuncios.json` la tienen sin una segunda fuente. Nunca frena la lectura
    try:
        import agenda as _AG
        import fotos as _F
        _tok = _F.env('DISCORD_TOKEN', obligatorio=False)
        n_h = _AG.con_hora_dicha(anuncios, _AG.traer(_tok).get('horas') if _tok else None, (cargar() or {}).get('anuncios'))
        if n_h:
            print('   ⏰ %d anuncio(s) con la hora que contestó su organizador' % n_h)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin las horas contestadas (%s)' % str(e)[:60])
    print('\n══ EVENTOS ANUNCIADOS ══\n')
    if canales.sin_acceso:
        print('   ⓘ %d servidor(es) sin acceso: el bot no está invitado\n'
              % canales.sin_acceso)
    # 🔒 si el bot dejó de ver un servidor que SÍ veía, UN DM a Dlx (y otro cuando vuelve). Nunca frena la lectura
    try:
        import alertar as _AL
        _AL.acceso(set(getattr(leer, 'ok_sv', set())),
                   set(getattr(canales, 'sin_acceso_sv', set())) | (set(getattr(leer, 'mal_sv', set())) - set(getattr(leer, 'ok_sv', set()))),
                   nombres=_nombres_sv(), afuera=set(getattr(canales, 'afuera_sv', set())))
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude mirar el acceso a los canales (%s)' % str(e)[:80])
    for a in anuncios[:12]:
        print('   [%s] %-34s %s' % (a['cuando'][:16], a['nombre'][:34],
                                    a['servidor']))
        print('        organiza %-14s cupos %-12s %s'
              % (a['organizador'][:14] or '—', a['cupos_texto'][:12] or '—',
                 a['horario'][:22]))
    print('\n   %d anuncio(s) · %d inscripción(es)' % (len(anuncios), len(inscr)))
    if inscr:
        print('\n   últimas inscripciones:')
        for i in inscr[:8]:
            print('      %-18s %-18s %s' % (i['texto'][:18], i['quien'][:18],
                                            i['servidor']))
    de_img = [a for a in anuncios if a.get('de_imagen')]
    if de_img:
        print('\n   🖼️ leídos de un afiche: %s' % ' · '.join('%s (%s)' % (a['nombre'][:30], a['servidor'])
                                                       for a in de_img))
    ofi = getattr(leer, 'oficiales', None) or []
    if ofi:
        print('\n   📢 anuncios oficiales: %s' % ' · '.join('%s «%s»' % (o['servidor'], o['tit'][:30]) for o in ofi[:6]))
    if '--aplicar' in sys.argv:
        guardar(anuncios, inscr, ofi)
        print('\n   -> %s' % os.path.relpath(SALIDA, BASE))
        if (getattr(leer, 'ocr', None) or {}).get('cambio'):
            _ocr_guardar(leer.ocr)
            print('   -> %s' % os.path.relpath(OCR, BASE))
    else:
        print('\n   (no guardé nada — corré con --aplicar)')
    print('')
    return 0


if __name__ == '__main__':
    raise SystemExit(main() or 0)
