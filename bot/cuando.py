# -*- coding: utf-8 -*-
"""CUANDO EMPIEZA, DE VERDAD. De «EN 30 MINUTOS» a una hora.

    python bot/cuando.py            lo que sale de los anuncios de hoy
    python bot/cuando.py --auto     el self-check, sin red

🔴 EXISTE PARA LA CUENTA ATRAS. Dlx, 23/09/2026: *«quizas el appscript
dentro del oficial sheet puede hacer un countdown del tiempo que
pongamos? entonces si dice en 30m pues cada segundo va restando»*. Para
restar hace falta un **instante**, y lo que el anuncio trae es una
frase.

⚠️ ESTO CONTRADICE A `anuncios.py` A PROPOSITO, Y CONVIENE LEER POR QUE.
Su encabezado dice: *«el HORARIO es texto libre —"EN 30 MINUTOS",
"ahora"— asi que NO se convierte a una fecha. Inventar un timestamp a
partir de "ahora" seria poner un dato plausible donde hay una frase»*.
Eso era correcto **mientras el timestamp saliera de la nada**. No es el
caso: sale de **dos datos que los dos estan registrados** —la hora del
mensaje (`cuando`, que la da Discord) y el desfase que el mensaje
declara—. «EN 30 MINUTOS» publicado a las 01:30 es la 01:00 + 30, no una
suposicion.

⚠️ LA REGLA QUE SE MANTIENE ES LA OTRA: lo que no se puede derivar
devuelve `None` y no se muestra ninguna cuenta. Un reloj que corre hacia
una hora inventada es peor que no tener reloj.

🔴 LAS HORAS ABSOLUTAS NO SE PARSEAN, Y ES UNA DECISION. «a las 21:00»
no dice **de donde**: la Liga es de Argentina, Chile, Colombia, España y
México, que son cinco husos. Un anuncio a las 21:00 de Madrid y otro a
las 21:00 de Bogotá son siete horas distintas, y el error no se ve — sale
una cuenta atrás perfectamente formada que termina cuando no es. Lo
relativo («en 30») no tiene ese problema: es relativo al mensaje, y la
hora del mensaje la pone Discord en UTC.

🔑 SALVO CON BANDERA, DESDE EL 27/09/2026: «22:30 🇨🇱» dice de dónde. Snake
Rap anuncia así casi siempre, y esos eventos salían «sin hora» en el
calendario (Dlx: *«ahí ve tú»*). Ver `hora_bandera()`: el día sale de la
fecha si la trae —con el mes escrito, o con números y dentro de los 45 días
siguientes—, del día de la semana si lo dice, y si no, SÓLO si el anuncio no
trae una fecha aparte y la hora cae en las 18 horas siguientes — lo demás
sigue en `None`, porque un evento en el día equivocado es peor que uno sin
hora. Y con una hora así, «FECHA: AHORA» es la hora de publicación.
"""
import datetime as _dt
import io
import json
import os
import re
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

#: «EN 30 MINUTOS», «EN 15 MIN», «en 15», «EN 2 HORAS», «en media hora».
#:
#: ⚠️ EL NUMERO SIN UNIDAD SON MINUTOS, y sale de los datos, no de una
#: preferencia: medido sobre los 25 anuncios reales, los que dicen «EN
#: 15» a secas son avisos de que falta un rato para empezar. Nadie
#: anuncia un evento «en 15 horas» sin escribir «horas».
_EN = re.compile(r'\ben\s+(\d{1,3})\s*(m|min|mins|minuto|minutos|'
                 r'h|hs|hr|hrs|hora|horas)?\b', re.I)
_MEDIA = re.compile(r'\ben\s+media\s+hora\b', re.I)
#: 🔑 Y `YAYAYA`, `YAYAYAYAYAYAAAAAA` y `RIGHT NOW!`: así escribe «ya mismo»
#: DIMENSIÓN DEL FREESTYLE (03/10/2026), en el campo HORARIO de cada anuncio
_AHORA = re.compile(r'\b(ahora|(?:ya)+a*|empez(ando|amos)|arrancamos|'
                    r'comenzamos|en\s+vivo|right\s+now)\b', re.I)

_HORAS = ('h', 'hs', 'hr', 'hrs', 'hora', 'horas')

#: Mas alla de esto, la frase no habla del arranque.
#:
#: ⚠️ ES UN TOPE DE CORDURA, no un filtro de vigencia. «EN 300» es casi
#: seguro un cupo mal leido o parte de otra frase; cinco horas de aviso
#: existen, cinco dias no se anuncian con «en».
TOPE_MIN = 60 * 12


def desfase(horario):
    """Minutos desde el anuncio hasta el evento. `None` si no se sabe.

    `0` es «ahora», que **no** es lo mismo que `None`: uno dice que
    empieza al publicarse y el otro que no se puede saber.
    """
    t = str(horario or '').strip()
    if not t:
        return None
    if _MEDIA.search(t):
        return 30
    m = _EN.search(t)
    if m:
        n = int(m.group(1))
        unidad = (m.group(2) or '').lower()
        mins = n * 60 if unidad in _HORAS else n
        return mins if 0 < mins <= TOPE_MIN else None
    # ⚠️ «ahora» SE PREGUNTA DESPUES DE «en N», y no antes. «en 15 ya
    # arrancamos» trae las dos cosas, y la que manda es la que da el
    # numero: contestar 0 ahi adelantaría el evento un cuarto de hora.
    if _AHORA.search(t):
        return 0
    return None


def ahora_utc():
    """El ahora en UTC, naive — el mismo formato que `cuando`.

    ⚠️ `utcnow()` esta deprecado y devuelve naive; `now(timezone.utc)`
    devuelve aware. Mezclar los dos revienta al restarlos, asi que se
    normaliza a naive en un solo lugar.
    """
    return _dt.datetime.now(_dt.timezone.utc).replace(tzinfo=None)


def _leer_iso(s):
    """`'2026-09-23T01:30:41'` -> datetime naive UTC. `None` si no."""
    t = str(s or '')[:19]
    try:
        return _dt.datetime.strptime(t, '%Y-%m-%dT%H:%M:%S')
    except ValueError:
        return None


#: la marca de tiempo de Discord: `<t:1790109000>` o `<t:1790109000:F>`
_MARCA = re.compile(r'<t:(\d{9,11})(?::[A-Za-z])?>')

#: el huso de cada bandera, para «22:30 🇨🇱». ⚠️ Sin EE.UU.: tiene varios.
#: El mismo mapa que `ZONA_BANDERA` de bot/avisos.js.
ZONA_BANDERA = {
    'AR': 'America/Argentina/Buenos_Aires', 'BO': 'America/La_Paz',
    'BR': 'America/Sao_Paulo', 'CL': 'America/Santiago', 'CO': 'America/Bogota',
    'CR': 'America/Costa_Rica', 'CU': 'America/Havana', 'DO': 'America/Santo_Domingo',
    'EC': 'America/Guayaquil', 'ES': 'Europe/Madrid', 'GT': 'America/Guatemala',
    'HN': 'America/Tegucigalpa', 'MX': 'America/Mexico_City', 'NI': 'America/Managua',
    'PA': 'America/Panama', 'PE': 'America/Lima', 'PR': 'America/Puerto_Rico',
    'PY': 'America/Asuncion', 'SV': 'America/El_Salvador', 'UY': 'America/Montevideo',
    'VE': 'America/Caracas',
    # 🗽 «9 PM ET», «9 PM EST» o «hora del este» (20/12/2026): así escribe DRA sus horas, y no entraban al calendario. No es
    # una bandera: la 🇺🇸 sola sigue sin hora, porque tiene varios husos
    '*ESTE': 'America/New_York',
}
_BANDERA = re.compile('([\U0001F1E6-\U0001F1FF])([\U0001F1E6-\U0001F1FF])')
#: 🔑 EL PAÍS ESCRITO, CUANDO NO HAY BANDERA (04/10/2026): Urban anunció su Red Bull con «4 PM COLOMBIA» y la
#: página lo mostró sin hora, y la ACADEMIA escribe «ARRANCA 7PM CHILE». Sin tildes y en mayúsculas, como queda
#: después de `_sin_tildes()`. El mismo mapa que `PAIS_NOMBRE` de bot/avisos.js.
PAIS_NOMBRE = {
    'ARGENTINA': 'AR', 'ARG': 'AR', 'BOLIVIA': 'BO', 'BRASIL': 'BR', 'CHILE': 'CL', 'COLOMBIA': 'CO',
    'COSTA RICA': 'CR', 'CUBA': 'CU', 'REPUBLICA DOMINICANA': 'DO', 'ECUADOR': 'EC', 'ESPANA': 'ES',
    'GUATEMALA': 'GT', 'HONDURAS': 'HN', 'MEXICO': 'MX', 'NICARAGUA': 'NI', 'PANAMA': 'PA', 'PERU': 'PE',
    'PUERTO RICO': 'PR', 'PARAGUAY': 'PY', 'EL SALVADOR': 'SV', 'URUGUAY': 'UY', 'VENEZUELA': 'VE',
    'MEX': 'MX', 'COL': 'CO',
}
#: la hora del este escrita: con palabras, o ET / EST / EDT pegado a la hora («est» y «et» sueltos no dicen nada)
_ESTE = re.compile(r'\bHORA DEL ESTE\b|\bNUEVA YORK\b|\bNEW YORK\b|(?<=[\dMS.])\s*\(?\s*(?:ET|EST|EDT)\b')


def _pais_escrito(texto):
    """El código del primer país escrito con todas las letras («4 PM COLOMBIA» -> `CO`), o `None`."""
    t = _sin_tildes(texto)
    hallados = [(m.start(), cc) for nombre, cc in PAIS_NOMBRE.items()
                for m in [re.search(r'\b%s\b' % nombre, t)] if m]
    e = _ESTE.search(t)
    if e:
        hallados.append((e.start(), '*ESTE'))
    return min(hallados)[1] if hallados else None
#: «22:30», «22.30», «22h30» / «23 HS», «23hs», y «8 pm» o «8:30 PM»
_HHMM = re.compile(r'(?<![\d/])(\d{1,2})[:.h](\d{2})(?!\d)\s*(?:([ap])\.?\s*m\b\.?)?', re.I)
_HH = re.compile(r'(?<![\d/:])(\d{1,2})\s*(?:(hs|hrs|h)\b|([ap])\.?\s*m\b\.?)', re.I)
#: el día de la semana, sin tildes. `weekday()` de Python: lunes es 0.
_DIAS = ('LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO')


def _sin_tildes(s):
    import unicodedata
    return ''.join(c for c in unicodedata.normalize('NFD', str(s or ''))
                   if unicodedata.category(c) != 'Mn').upper()


def _dia_de(texto):
    t = _sin_tildes(texto)
    for i, d in enumerate(_DIAS):
        if re.search(r'\b%s\b' % d, t):
            return i
    return None


def dia_del_nombre(nombre):
    """El día de la semana que dice el NOMBRE del anuncio, o `''`: la fecha cuando el anuncio no trae una aparte.

    🔴 FAT BATTLES PALOOZA T.3 FECHA 4 (la ACADEMIA, 12/10/2026): «( DOMINGO - MAÑANA )» va en el título, la fecha
    vino vacía y la hora «23:00 🇪🇸» se tomó del día en que se publicó —el sábado—. El evento quedó un día antes en el
    calendario y no se cruzó con su llave, que se publicó el domingo. Lo mismo en el JS (`diaDelNombre()`)."""
    d = _dia_de(nombre)
    return _DIAS[d] if d is not None else ''


def fecha_con_nombre(fecha, nombre):
    """La fecha que se le pasa a `hora_bandera()`: la del anuncio y, si viene vacía o es sólo la edición («Fecha 7»,
    `_NUMERO_SUELTO`), el día que dice el nombre (`dia_del_nombre()`).

    🔴 EL NÚMERO SUELTO NO TAPA EL DÍA DEL NOMBRE (revisión del 20/11/2026). Desde que «7» cuenta como si no hubiera
    fecha, «GENESIS SÁBADO» con «Fecha 7» publicado el jueves salía el jueves: `momento()` sólo miraba el nombre con
    la fecha vacía. Antes daba `None`. Hoy ningún anuncio de verdad lo tiene (las 14 FECHAS sueltas son de SR y sus
    nombres no dicen un día). Igual que `fechaConNombre()` de bot/avisos.js."""
    f = str(fecha or '')
    if not f.strip() or _NUMERO_SUELTO.match(f):
        return dia_del_nombre(nombre) or f
    return f


_MESES = ('ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE',
          'DICIEMBRE')
_FECHA_MES = re.compile(r'\b(\d{1,2})\s*(?:DE\s+)?(%s|SETIEMBRE)\b' % '|'.join(_MESES))


def _fecha_escrita(texto):
    """`(mes, día)` de «29 de noviembre» / «29 NOVIEMBRE», o `None`. Sólo con el mes escrito; la de números
    («06/11») es `_fecha_numerica()`, que tiene ventana. Igual que `fechaEscrita()` de bot/avisos.js."""
    m = _FECHA_MES.search(_sin_tildes(texto))
    if not m:
        return None
    mes = 9 if m.group(2) == 'SETIEMBRE' else _MESES.index(m.group(2)) + 1
    return (mes, int(m.group(1))) if 1 <= int(m.group(1)) <= 31 else None


#: 📅 «06/11», «30/8/2026», «(15/8/2026)», «19/09/26»: la fecha con números, día y después mes, como la escribe
#: la Liga. ⚠️ SÓLO DEL CAMPO FECHA, no del horario: ahí un «8/12» es un cupo y un «1/8» un rango. Con `[0-9]` y
#: no `\d`, para que lea lo mismo que el `\d` de JS.
_FECHA_NUM = re.compile(r'(?<![0-9/])([0-9]{1,2})\s*/\s*([0-9]{1,2})(?:\s*/\s*([0-9]{4}|[0-9]{2}))?(?![0-9/])')
#: 🔢 UN NÚMERO SUELTO ES LA EDICIÓN, NO EL DÍA: «Fecha 7» de GENESIS BATTLES (SR) es la séptima fecha de la liga.
#: Medido sobre los 596 anuncios de la historia de datos/anuncios.json (19/11/2026): las 14 FECHAS que son sólo un
#: número (del 1 al 8) son todas de SR —GENESIS BATTLES, FLEIVA FREE y MITSUBISHI— y todas son eso.
_NUMERO_SUELTO = re.compile(r'^\s*[0-9]{1,3}\s*$')
#: hasta cuántos días después del anuncio se cree una fecha con números. Una hacia atrás, como la del mes escrito
FECHA_NUM_DIAS = 45
#: ⏱️ LA FECHA QUE CUENTA DESDE LA PUBLICACIÓN: «AHORA», «YAAA», «right now», «en 20 minutos», «en media hora». Tiene
#: que EMPEZAR así (revisión del 20/11/2026): `desfase()` reconoce la frase en cualquier parte, y con «21:00 🇦🇷»
#: publicado el 20/11 a las 15:00 «EN 2 SEMANAS» daba las 15:02, «en 3 dias» las 15:03, y «Arrancamos mañana», «ya se
#: anunciará», «Mañana ya» y «EN VIVO por twitch» la hora de publicación: un evento de dentro de días, con el aviso de
#: «empieza ya». Antes daban `None`. De las 128 FECHAS distintas de la historia, sólo DISCORD STYLE 19 («AHORA (si
#: completamos)») cae acá. `_FECHA_NO_YA` se mira sin tildes. Igual que `FECHA_YA` de bot/avisos.js
_FECHA_YA = re.compile(r'^[\W_]*(?:ahora|(?:ya)+a*|right\s+now|en\s+media\s+hora|'
                       r'en\s+[0-9]{1,3}\s*(?:m|min|mins|minutos?|h|hs|hr|hrs|horas?)?)\b', re.I)
_FECHA_NO_YA = re.compile(r'\b(?:MANANA|DIAS?|SEMANAS?|MES(?:ES)?|ANUNCIA\w*)\b')


def _fecha_ya(fecha):
    """¿La FECHA dice que arranca al publicarse, o en unos minutos («AHORA», «en 20 minutos»)? Ver `_FECHA_YA`."""
    f = str(fecha or '')
    return bool(_FECHA_YA.match(f)) and not _FECHA_NO_YA.search(_sin_tildes(f))


def _es_manana(fecha):
    """¿La FECHA dice «mañana» y nada más? «Mañana ya» o «mañana confirmamos» no son un día."""
    return re.sub(r'[^A-Z0-9]', '', _sin_tildes(fecha).upper()) == 'MANANA'


def _fecha_numerica(texto):
    """`(día, mes, año o None)` de «06/11» o «30/8/2026», o `None`. Igual que `fechaNumerica()` de bot/avisos.js."""
    m = _FECHA_NUM.search(str(texto or ''))
    if not m:
        return None
    a = m.group(3)
    return int(m.group(1)), int(m.group(2)), ((2000 + int(a)) if len(a) == 2 else int(a)) if a else None


def _hora_de(texto):
    """`(hora, minutos)` de «22:30», «23 HS» o «8 pm»; `None` si no hay."""
    t = str(texto or '')
    m = _HHMM.search(t)
    if m:
        h, mi, ap = int(m.group(1)), int(m.group(2)), (m.group(3) or '').lower()
    else:
        m = _HH.search(t)
        if not m:
            return None
        h, mi, ap = int(m.group(1)), 0, (m.group(3) or '').lower()
    if ap == 'p' and h < 12:
        h += 12
    elif ap == 'a' and h == 12:
        h = 0
    return (h, mi) if 0 <= h <= 23 and 0 <= mi <= 59 else None


def hora_bandera(horario, publicado, fecha=''):
    """«22:30 🇨🇱» -> ISO UTC, con el día que corresponde. `None` si no.

    ⚠️ EL DÍA ES LO DELICADO, no la hora. Con día de la semana —«Domingo
    00:00 🇦🇷»— es el próximo domingo. Sin día, se asume el mismo en que se
    anunció SÓLO si el anuncio no trae una fecha aparte (`fecha`: «FECHA:
    HORARIOS DEL FIN DE SEMANA») y la hora cae dentro de las 18 horas
    siguientes: medido sobre los 11 anuncios reales con bandera, todos
    arrancaban entre 12 minutos y 9 horas después de publicarse. Una hora de
    tolerancia hacia atrás, para el que se anuncia cuando ya empezó.

    📅 LA FECHA CON NÚMEROS ES UN DÍA, DESDE EL 20/11/2026 (el punto 38 de la
    auditoría de los lectores): «FECHA: 06/11» es el 6 de noviembre si cae
    entre un día antes del anuncio y `FECHA_NUM_DIAS` después; si no, sigue
    siendo «una fecha aparte» y no hay hora. Un número suelto («7») es la
    edición, así que cuenta como si no hubiera fecha. Y «FECHA: AHORA» es la
    hora de publicación (con «en 20 minutos», 20 después), no «hoy».
    """
    t = str(horario or '')
    b = _BANDERA.search(t)
    hm = _hora_de(t)
    if not hm:
        return None
    # la bandera gana; sin bandera, el país escrito («4 PM COLOMBIA»)
    cc = (chr(ord(b.group(1)) - 0x1F1E6 + 65) + chr(ord(b.group(2)) - 0x1F1E6 + 65)) if b else _pais_escrito(t)
    if not cc:
        return None
    zona = ZONA_BANDERA.get(cc)
    pub = _leer_iso(publicado)
    if not zona or pub is None:
        return None
    try:
        from zoneinfo import ZoneInfo
        z = ZoneInfo(zona)
    except Exception:                                    # noqa: BLE001
        return None
    utc = _dt.timezone.utc
    # 📅 LA FECHA CON EL MES ESCRITO MANDA SOBRE EL DÍA DE LA SEMANA (DISCORD STYLE 20, DDS, 08/11/2026: «FECHA: Domingo
    # 29 de noviembre», anunciado tres semanas antes). Con el «domingo» solo caía en el domingo siguiente al anuncio
    fe = _fecha_escrita(fecha) or _fecha_escrita(t)
    if fe:
        loc0 = pub.replace(tzinfo=utc).astimezone(z)
        for y in (loc0.year, loc0.year + 1):
            try:
                d = _dt.date(y, fe[0], fe[1])
            except ValueError:
                return None
            if d >= loc0.date() - _dt.timedelta(days=1):
                cand = _dt.datetime(d.year, d.month, d.day, hm[0], hm[1], tzinfo=z)
                return cand.astimezone(utc).replace(tzinfo=None).strftime('%Y-%m-%dT%H:%M:%S')
        return None
    f = str(fecha or '').strip()
    # 🔢 «Fecha 7» ES LA EDICIÓN (GENESIS BATTLES, SR, 26/09/2026, msg 1553208802965323837): «INICIO: 22:30 🇨🇱»,
    # publicado 33 minutos antes, quedaba sin cuenta atrás porque el «7» se tomaba por una fecha que no es un día.
    # Lo mismo las fechas 5 y 6 de GENESIS, la 1 de MITSUBISHI y la 2 de FLEIVA FREE
    if _NUMERO_SUELTO.match(f):
        f = ''
    # 📅 «FECHA: 06/11» (Duo Style Vol.5, DDS, publicado el 12/10/2026 con «🇵🇪 Perú: 7:00 PM»): era el viernes 6 de
    # noviembre, y sin hora salió en el calendario el día del anuncio, figuró 25 días como pasado y su staff cayó en las
    # MES AWARDS de octubre. Se lee como día/mes sólo entre −1 y +`FECHA_NUM_DIAS` días: medido el 20/11/2026, entran
    # las 21 fechas con números de datos/anuncios.json y 31 de las 34 de su historia. Las tres que quedan afuera son una
    # plantilla vieja —«01/08/26» publicada el 08/08 (CELEBRITY DEATH MATCH Vol. 2, CH)— y dos capturas de la Liga en
    # FFA, «1/1» y «28/37 D». (La primera versión de CHOP COMPE CHILL V1, CH, decía «17/11/2026» el 19/11: también queda afuera, y
    # después la corrigieron.) Fuera de esa ventana es una fecha que no se entiende: sin hora, como antes
    fn = _fecha_numerica(f)
    if fn:
        hoy0 = pub.replace(tzinfo=utc).astimezone(z).date()
        d = None
        for y in ((fn[2],) if fn[2] else (hoy0.year, hoy0.year + 1)):
            try:
                d = _dt.date(y, fn[1], fn[0])
            except ValueError:
                return None
            if d >= hoy0 - _dt.timedelta(days=1):
                break
        if not hoy0 - _dt.timedelta(days=1) <= d <= hoy0 + _dt.timedelta(days=FECHA_NUM_DIAS):
            return None
        cand = _dt.datetime(d.year, d.month, d.day, hm[0], hm[1], tzinfo=z)
        return cand.astimezone(utc).replace(tzinfo=None).strftime('%Y-%m-%dT%H:%M:%S')
    dia = _dia_de(t)
    # 🌅 «FECHA: Mañana», y nada más (EFS GOD LEVEL, 12/12/2026: «- Mañana» con «- 5pm🇲🇽»; quedaba sin hora): el día
    # siguiente al del anuncio, en la zona de esa hora. ⚠️ De madrugada no se adivina: a la 1 AM «mañana» suele ser ese
    # mismo día, después de dormir. Igual que `horaBandera()` de bot/avisos.js
    if dia is None and _es_manana(f):
        loc = pub.replace(tzinfo=_dt.timezone.utc).astimezone(z)
        if loc.hour < 5:
            return None
        d = loc.date() + _dt.timedelta(days=1)
        cand = _dt.datetime(d.year, d.month, d.day, hm[0], hm[1], tzinfo=z)
        return cand.astimezone(_dt.timezone.utc).replace(tzinfo=None).strftime('%Y-%m-%dT%H:%M:%S')
    if dia is None and f:
        dia = _dia_de(f)
        if dia is None and not re.match(r'^hoy\b', f, re.I):
            # ⏱️ «FECHA: AHORA» ES LA HORA DE PUBLICACIÓN, no «hoy» (DISCORD STYLE 19, DDS, 01/11/2026, msg
            # 1566592890958774393: «FECHA: AHORA (si completamos)» con «HORA: 6:40 🇵🇪 Perú», publicado a las 6:20 PM
            # de Lima). Como «hoy», el «6:40» sin PM daba las 6:40 de la MAÑANA siguiente —dentro de las 18 horas, así
            # que una hora inventada con 12 de error—; la publicación queda 20 minutos antes de lo real, que es lo que
            # el anuncio dice: ahora, si se completa. Con «en 20 minutos», 20 después.
            # ⚠️ SÓLO ACÁ, CON UNA HORA Y SU PAÍS QUE LA FECHA ANULABA, y no en `momento()` para cualquier anuncio:
            # sin hora que leer el calendario toma la de la llave cuando se juega (`sh` en `bot/subir_web.py`), y con
            # la de publicación otros cuatro de DDS se corrían (SIX SEVEN STYLE del 16/11, «hoy y ahora», 18 horas antes)
            # 🔴 Y SÓLO SI LA FECHA EMPIEZA CON ESO (`_fecha_ya()`, revisión del 20/11/2026): «EN 2 SEMANAS» o
            # «Arrancamos mañana» no son la hora de publicación
            d0 = desfase(f) if _fecha_ya(f) else None
            if d0 is None:
                return None                 # una fecha aparte que no es un día
            return (pub + _dt.timedelta(minutes=d0)).strftime('%Y-%m-%dT%H:%M:%S')
    utc = _dt.timezone.utc
    loc = pub.replace(tzinfo=utc).astimezone(z)
    d = loc.date() + _dt.timedelta(days=(dia - loc.weekday()) % 7 if dia is not None else 0)
    cand = _dt.datetime(d.year, d.month, d.day, hm[0], hm[1], tzinfo=z)
    if cand < loc - _dt.timedelta(hours=1):
        d = d + _dt.timedelta(days=7 if dia is not None else 1)
        cand = _dt.datetime(d.year, d.month, d.day, hm[0], hm[1], tzinfo=z)
    if dia is None and cand - loc > _dt.timedelta(hours=18):
        return None
    return cand.astimezone(utc).replace(tzinfo=None).strftime('%Y-%m-%dT%H:%M:%S')


def momento(anuncio):
    """Cuándo arranca ese anuncio, en ISO UTC. `None` si no se puede.

    `anuncio` es un dict de `bot/anuncios.py`: usa `horario` y `cuando`.

    ⚠️ LA MARCA DE DISCORD GANA A TODO: es la hora exacta que el propio
    Discord le muestra a cada uno en su zona. Snake Rap la usa —«INICIO
    DEL TORNEO: <t:1790109000:F>»—, y no depende de cuándo se publicó el
    anuncio como «EN 30 MINUTOS».
    """
    m = _MARCA.search(str(anuncio.get('horario') or ''))
    if m:
        return _dt.datetime.fromtimestamp(int(m.group(1)), _dt.timezone.utc) \
            .replace(tzinfo=None).strftime('%Y-%m-%dT%H:%M:%S')
    d = desfase(anuncio.get('horario'))
    if d is None:
        # 🔑 «22:30 🇨🇱»: ver `hora_bandera()`
        return hora_bandera(anuncio.get('horario'), anuncio.get('cuando'),
                            fecha_con_nombre(anuncio.get('fecha'), anuncio.get('nombre')))
    t = _leer_iso(anuncio.get('cuando'))
    if t is None:
        return None
    return (t + _dt.timedelta(minutes=d)).strftime('%Y-%m-%dT%H:%M:%S')


def proximos(anuncios, ahora=None, cuantos=3, margen_min=0):
    """Los que todavía no empezaron, del más cercano al más lejano.

    🔴 SOLO LOS FUTUROS, Y ESE ES EL PUNTO DE LA FUNCION. Medido sobre
    los 25 anuncios reales: **«Lamanija 4x4 · EN 15» se publicó el 21/09
    a las 05:23**, o sea que su cuenta atrás terminó hace dos días. Una
    lista que no filtre muestra un contador en negativo, o peor, uno que
    diga «en 15 minutos» para siempre porque se recalcula desde una
    frase en vez de desde una hora.

    ⚠️ `margen_min` deja pasar los que arrancaron recién: un evento que
    empezó hace diez minutos sigue siendo la respuesta correcta a «¿qué
    está pasando?». Con 0 se van en cuanto cruzan la hora.
    """
    ahora = ahora or ahora_utc()
    corte = ahora - _dt.timedelta(minutes=margen_min)
    out = []
    for a in anuncios or ():
        iso = momento(a)
        if not iso:
            continue
        t = _leer_iso(iso)
        if t is None or t < corte:
            continue
        out.append((iso, a))
    out.sort(key=lambda x: x[0])
    # 🔴 EL ANUNCIO ENTERO, NO SIETE CLAVES. Esto devolvía un dict armado a
    # mano y `bot/subir_web.py` le pedía `msg_id`, `guild_id`, `canal_id`,
    # `modalidad` y `premios`, que no estaban: «Lo que viene» salía sin el
    # link que Dlx pidió, sin modalidad ni premio, y sin excluirse de «Lo que
    # pasó». Y `cupos` se leía de una clave que el anuncio no tiene: la suya
    # es `cupos_texto`. Encontrado por la auditoría del 25/09/2026.
    #
    # ⚠️ `cuando` pasa a ser el ARRANQUE; el de la publicación queda en
    # `publicado`.
    return [dict(a, cuando=iso, publicado=a.get('cuando') or '',
                 nombre=a.get('nombre') or 'sin nombre',
                 servidor=a.get('servidor') or '', horario=a.get('horario') or '',
                 faltan_min=int((_leer_iso(iso) - ahora).total_seconds() // 60),
                 cupos=a.get('cupos_texto') or a.get('cupos') or '',
                 inscripciones=a.get('inscripciones') or '')
            for iso, a in out[:cuantos]]


def texto_falta(minutos):
    """`95` -> `'1 h 35 min'`. Para la vitrina, que no tiene segundos."""
    if minutos is None:
        return ''
    if minutos <= 0:
        return 'ahora'
    h, m = divmod(int(minutos), 60)
    if h and m:
        return '%d h %d min' % (h, m)
    if h:
        return '%d h' % h
    return '%d min' % m


def _cargar():
    try:
        with io.open(os.path.join(BASE, 'datos', 'anuncios.json'),
                     encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def _self_check():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:                                    # noqa: BLE001
        pass
    print('\n  cuando.py — self-check\n')
    mal = 0

    def ok(cond, que):
        nonlocal mal
        mal += not cond
        print('   %s %s' % ('ok' if cond else '🔴', que))

    # 🔴 LAS FRASES SON LAS REALES, sacadas de datos/anuncios.json. Un
    # parser probado con las frases que uno inventa acierta siempre.
    print('  las frases que aparecen de verdad')
    casos = [
        ('EN 30 MINUTOS', 30), ('en 15 se abren inscripciones', 15),
        ('EN 15', 15), ('EN 15 __', 15), ('ahora', 0), ('Ahora', 0),
        ('', None), (None, None),
        ('EN 2 HORAS', 120), ('en media hora', 30), ('en 1 hora', 60),
        ('EN 45 MIN', 45),
    ]
    for t, esp in casos:
        d = desfase(t)
        ok(d == esp, '%-32r -> %s' % (t, d if d is not None else '— (no se sabe)'))

    print('\n  lo que NO se convierte, a propósito')
    for t in ('a las 21:00', 'mañana', 'el sábado', 'cuando se llene',
              'EN 9999', '??'):
        ok(desfase(t) is None, '%-22r no da ninguna hora' % t)

    # ⚠️ «en 15 ya arrancamos» tiene las dos señales y gana el número
    ok(desfase('en 15 ya arrancamos') == 15,
       'con número y «ya», manda el número')

    print('\n  de la frase a la hora')
    a = {'horario': 'EN 30 MINUTOS', 'cuando': '2026-09-23T01:30:41'}
    ok(momento(a) == '2026-09-23T02:00:41', 'anuncio 01:30 + 30 min = 02:00')
    ok(momento({'horario': 'ahora', 'cuando': '2026-09-23T03:13:45'})
       == '2026-09-23T03:13:45', '«ahora» es la hora del propio mensaje')
    ok(momento({'horario': 'EN 30', 'cuando': 'basura'}) is None,
       'sin hora de mensaje no hay cuenta')
    ok(momento({'horario': '', 'cuando': '2026-09-23T01:30:41'}) is None,
       'sin frase tampoco')
    # la de Snake Rap: la marca de Discord, exacta y sin mirar `cuando`
    ok(momento({'horario': '<t:1790109000:F>', 'cuando': 'basura'})
       == '2026-09-22T20:30:00', 'la marca <t:…> de Snake Rap es la hora exacta')
    # URBF, 14/11/2026: `<t:…:s>` no es de los siete estilos de siempre y no se leía
    ok(momento({'horario': '<t:1790109000:s>', 'cuando': 'basura'})
       == '2026-09-22T20:30:00', 'la marca <t:…:s> también')

    print('\n  la hora con bandera (los casos reales)')
    casos = [
        # (horario, publicado UTC, fecha, esperado UTC)
        ('22:30 🇨🇱', '2026-09-26T00:57:15', '', '2026-09-26T01:30:00'),   # Chile, horario de verano
        ('18:00 🇨🇱', '2026-08-30T21:30:00', '', '2026-08-30T22:00:00'),   # Chile, antes del cambio
        ('Domingo 00:00 🇦🇷', '2026-09-26T13:05:46', '', '2026-09-27T03:00:00'),
        ('23 HS 🇦🇷', '2026-08-25T01:30:00', '', '2026-08-25T02:00:00'),
        ('🇨🇷 20:30', '2026-09-27T01:29:00', '', '2026-09-27T02:30:00'),
        ('21:30 🇨🇱', '2026-08-29T16:41:00', '', '2026-08-30T01:30:00'),   # 9 h después
        ('22:30 🇨🇱', '2026-09-26T01:40:00', '', '2026-09-26T01:30:00'),   # se anunció ya empezado
        # DISCORD STYLE 20 (DDS): la fecha con el mes escrito, tres semanas después del anuncio
        ('7:00 PM 🇵🇪 Perú.', '2026-11-08T05:10:49', 'Domingo 29 de noviembre.', '2026-11-30T00:00:00'),
        ('21:00 🇦🇷', '2026-12-20T15:00:00', '2 de enero', '2027-01-03T00:00:00'),   # el año que viene
    ]
    for h, pub, f, esp in casos:
        got = hora_bandera(h, pub, f)
        ok(got == esp, '%-20s publicado %s -> %s' % (h, pub[5:16], got))
    ok(hora_bandera('22:30 🇨🇱', '2026-09-26T00:57:15', 'Sábado 4/10') is not None,
       'con el día en la fecha, se usa ese día')
    ok(hora_bandera('22:30 🇨🇱', '2026-09-26T00:57:15', 'Sábado') == '2026-09-27T01:30:00',
       'con sólo el día de la semana, el próximo')
    ok(hora_bandera('22:30 🇨🇱', '2026-09-26T00:57:15', '[PRÓXIMAMENTE]') is None,
       'con una fecha aparte que no es un día: sin hora (podría ser otro día)')

    # 📅 EL PUNTO 38 DE LA AUDITORÍA DE LOS LECTORES (19/11/2026): la FECHA anulaba una hora que se podía leer
    print('\n  la fecha con números, el número suelto y «AHORA» (los casos reales)')
    casos = [
        # Duo Style Vol.5 (DDS, msg 1559343495137726485): el viernes 6/11, no el día del anuncio
        ('🇵🇪 Perú: 7:00 PM', '2026-10-12T23:14:20', '06/11', '2026-11-07T00:00:00'),
        # RAPEROS UNDERDOGS y la COMPE C (CEU, agosto): con el año, y entre paréntesis
        ('21:00🇪🇸', '2026-08-27T14:05:09', '30/8/2026', '2026-08-30T19:00:00'),
        ('(16:30🇪🇸 )', '2026-08-14T15:21:54', '(15/8/2026)', '2026-08-15T14:30:00'),
        ('22:30 🇨🇱', '2026-09-26T00:57:15', '04/10', '2026-10-05T01:30:00'),     # antes daba sin hora
        ('22:30 🇨🇱', '2026-09-26T00:57:15', '25/09/26', '2026-09-26T01:30:00'),  # el día es el de Chile, no el UTC
        ('23:30 🇨🇱', '2026-09-26T04:00:00', '25/09/26', '2026-09-26T02:30:00'),  # subido pasada la medianoche
        # GENESIS BATTLES «Fecha 7» (SR, msg 1553208802965323837), MITSUBISHI «1» y FLEIVA FREE «2»: la edición
        ('22:30 🇨🇱', '2026-09-26T00:57:15', '7', '2026-09-26T01:30:00'),
        ('18:00 🇨🇱', '2026-08-30T21:30:27', '1', '2026-08-30T22:00:00'),
        ('23 HS 🇦🇷', '2026-08-25T01:30:52', '2', '2026-08-25T02:00:00'),
    ]
    for h, pub, f, esp in casos:
        got = hora_bandera(h, pub, f)
        ok(got == esp, '%-20s %-12r publicado %s -> %s' % (h, f, pub[5:16], got))
    # la ventana: lo de antes de ayer y lo de más de 45 días es una plantilla vieja o la captura de otra cosa
    ok(hora_bandera('21:00 🇲🇽', '2026-11-19T19:46:46', '17/11/2026') is None,
       '«17/11/2026» publicado el 19/11 (CHOP COMPE CHILL V1, CH): sin hora')
    ok(hora_bandera('21:00 🇦🇷', '2026-10-05T06:09:00', '1/1') is None,
       '«1/1» publicado el 05/10 (la captura de FREESTYLE FOR ALL 57): a 88 días, sin hora')
    ok(hora_bandera('21:00 🇦🇷', '2026-10-05T06:09:00', '19/11') == '2026-11-20T00:00:00'
       and hora_bandera('21:00 🇦🇷', '2026-10-05T06:09:00', '20/11') is None,
       'el 19/11 está a 45 días del 05/10 y entra; el 20/11, no')
    ok(hora_bandera('21:00 🇦🇷', '2026-10-05T06:09:00', '28/37 D') is None
       and hora_bandera('21:00 🇦🇷', '2026-10-05T06:09:00', '31/02') is None,
       'un mes o un día que no existen («28/37 D», FFA, y «31/02»): sin hora')
    ok(hora_bandera('21:00 🇦🇷', '2026-10-05T06:09:00', '3 2V2') is None,
       'un número con algo más («3 2V2», FFA) no es suelto: sigue siendo una fecha aparte')
    ds19 = {'nombre': 'DISCORD STYLE 19', 'horario': '6:40 🇵🇪 Perú', 'fecha': 'AHORA (si completamos)',
            'cuando': '2026-11-01T23:20:51'}
    ok(momento(ds19) == '2026-11-01T23:20:51',
       '«FECHA: AHORA» (DISCORD STYLE 19, DDS) es la hora de publicación, no las 6:40 AM del día siguiente: %s'
       % momento(ds19))
    ok(hora_bandera('22:30 🇨🇱', '2026-09-26T22:10:00', 'en 20 minutos') == '2026-09-26T22:30:00',
       '«FECHA: en 20 minutos», con su hora: 20 minutos después de publicarse')
    # 🌅 «Mañana» a secas es el día siguiente, también en fin de año; de madrugada no se adivina
    ok(momento({'horario': '- 5pm🇲🇽', 'fecha': '- Mañana', 'cuando': '2026-12-12T20:17:38'}) == '2026-12-13T23:00:00'
       and momento({'horario': '21:00 🇦🇷', 'fecha': 'MAÑANA 🔥', 'cuando': '2026-12-31T20:00:00'}) == '2027-01-02T00:00:00'
       and momento({'horario': '21:00 🇦🇷', 'fecha': 'mañana', 'cuando': '2026-12-31T04:30:00'}) is None,
       '«Mañana» (EFS GOD LEVEL, 12/12) es el día siguiente al del anuncio')
    # 🔴 sólo si la FECHA EMPIEZA con eso (revisión del 20/11/2026): `desfase()` la encuentra en cualquier parte, y «EN 2
    # SEMANAS» daba las 15:02 del día de publicación. Estas no son la hora de publicación: sin hora, como antes
    _no_ya = ('EN 2 SEMANAS', 'en 3 dias', 'Arrancamos mañana', 'ya se anunciará', 'Mañana ya', 'EN VIVO por twitch')
    _mal_ya = [f for f in _no_ya if hora_bandera('21:00 🇦🇷', '2026-11-20T15:00:00', f) is not None]
    ok(not _mal_ya and hora_bandera('21:00 🇦🇷', '2026-11-20T15:00:00', 'YAAA') == '2026-11-20T15:00:00'
       and hora_bandera('21:00 🇦🇷', '2026-11-20T15:00:00', 'en media hora') == '2026-11-20T15:30:00',
       '«EN 2 SEMANAS», «en 3 dias», «Arrancamos mañana», «ya se anunciará»…: no son la hora de publicación; «YAAA» y '
       '«en media hora», sí  %s' % _mal_ya)
    # 🔴 y el número suelto no tapa el día que dice el nombre: «GENESIS SÁBADO» con «Fecha 7», publicado el jueves 24/09
    # a las 7 PM de Chile, es el sábado a las 22:30 y no el jueves (`fecha_con_nombre()`)
    ok(momento({'nombre': 'GENESIS SABADO', 'horario': '22:30 🇨🇱', 'fecha': '7', 'cuando': '2026-09-24T22:00:00'})
       == '2026-09-27T01:30:00'
       and momento({'nombre': 'GENESIS BATTLES', 'horario': '22:30 🇨🇱', 'fecha': '7', 'cuando': '2026-09-26T00:57:15'})
       == '2026-09-26T01:30:00' and fecha_con_nombre('7', 'COPA') == '7' and fecha_con_nombre('', 'LA DEL LUNES') == 'LUNES',
       '«Fecha 7» con «SÁBADO» en el nombre es el sábado; sin día en el nombre, la edición, como antes')
    ok(momento({'horario': '', 'fecha': 'hoy y ahora', 'cuando': '2026-11-16T00:26:14'}) is None
       and momento({'horario': '', 'fecha': 'en 20 minutos', 'cuando': '2026-11-10T21:01:25'}) is None,
       'sin hora que leer, la FECHA relativa no da una (SIX SEVEN STYLE y COMPE SIN NOMBRE, DDS: la pone la llave)')
    ok(momento({'horario': '22:00 HS ARG (45 minutos dps d', 'fecha': 'HOY YAYAYA', 'nombre': 'no se k poner style',
                'cuando': '2026-10-29T00:15:00'}) == '2026-10-29T01:00:00',
       '«HOY YAYAYA» con «22:00 HS ARG» (DDS, 29/10) sigue siendo hoy a las 22')
    ok(momento({'horario': 'EN 30', 'fecha': 'AHORIIITA', 'cuando': '2026-11-13T17:11:34'}) == '2026-11-13T17:41:34',
       'con las dos, manda el horario (COMPE PASA Y LLEVATE A 1, ACAD)')
    ok(momento({'horario': 'CUANDO TODO ESTÉ LISTO', 'fecha': 'HOY', 'cuando': '2026-10-26T22:09:18'}) is None,
       '«HOY» no es una hora: sigue sin hora')
    ok(hora_bandera('20:00 🇨🇱', '2026-09-26T00:57:15', '') is None,
       'sin día y a más de 18 h: sin hora')
    ok(hora_bandera('21:00', '2026-09-26T00:57:15', '') is None,
       'sin bandera, como siempre: sin hora')
    ok(hora_bandera('21:00 🇺🇸', '2026-09-26T00:57:15', '') is None,
       'EE.UU. tiene varios husos: sin hora')
    for h in ('9 PM ET', '9 pm est', '21:00 ET', '9 PM (ET)', '9:00 p. m. hora del este', '9 PM, hora de Nueva York', '9 pm est, 8 pm 🇲🇽'[:8]):
        ok(hora_bandera(h, '2026-12-20T19:00:00', 'lunes 21 de diciembre') == '2026-12-22T02:00:00', '«%s» es la hora del este' % h)
    ok(hora_bandera('9 PM este lunes', '2026-12-20T19:00:00', '') is None, '«este lunes» no es una zona')
    ok(hora_bandera('4 PM mex,5 PM Col', '2026-12-20T19:00:00', '') == '2026-12-20T22:00:00', '«4 PM mex»: la de México')
    ok(hora_bandera('RANGO 1/8 🇨🇱', '2026-09-26T00:57:15', '') is None,
       'un «1/8» no es una hora')

    print('\n  solo los que todavía no pasaron')
    ahora = _dt.datetime(2026, 9, 23, 2, 0, 0)
    ann = [
        {'nombre': 'ya pasó', 'horario': 'EN 15',
         'cuando': '2026-09-21T05:23:14'},          # el caso real de Lamanija
        {'nombre': 'en 30', 'horario': 'EN 30 MINUTOS',
         'cuando': '2026-09-23T02:00:00'},
        {'nombre': 'en 10', 'horario': 'EN 10',
         'cuando': '2026-09-23T02:00:00'},
        {'nombre': 'sin hora', 'horario': '', 'cuando': '2026-09-23T02:00:00'},
    ]
    p = proximos(ann, ahora=ahora)
    ok([x['nombre'] for x in p] == ['en 10', 'en 30'],
       'ordena por cercanía y deja fuera el pasado y el que no se sabe: %s'
       % [x['nombre'] for x in p])
    ok(p[0]['faltan_min'] == 10, 'y dice cuántos minutos faltan (%s)'
       % p[0]['faltan_min'])

    # 🔴 EL DE HACE DOS DIAS NO PUEDE ENTRAR. Es el que destapa que la
    # cuenta se calcula desde una HORA y no desde la frase: parseando la
    # frase cada vez, «EN 15» diria «en 15 minutos» para siempre.
    ok(all(x['nombre'] != 'ya pasó' for x in p),
       'un «EN 15» del 21/09 no dice «en 15 minutos» hoy')

    print('\n  el texto de la vitrina')
    for m, esp in ((95, '1 h 35 min'), (60, '1 h'), (5, '5 min'),
                   (0, 'ahora'), (-3, 'ahora'), (None, '')):
        ok(texto_falta(m) == esp, '%-5s -> %r' % (m, texto_falta(m)))

    print('\n  %s\n' % ('todo ok' if not mal else '🔴 %d problema(s)' % mal))
    return 1 if mal else 0


def main():
    if '--auto' in sys.argv:
        return _self_check()
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:                                    # noqa: BLE001
        pass
    d = _cargar()
    ann = d.get('anuncios') or []
    print('\n  %d anuncio(s) guardados · leídos %s\n'
          % (len(ann), d.get('cuando', '?')))
    con, sin = 0, 0
    for a in ann:
        iso = momento(a)
        if iso:
            con += 1
        else:
            sin += 1
    print('  %d con hora deducible · %d sin ella\n' % (con, sin))
    p = proximos(ann, cuantos=5, margen_min=30)
    if not p:
        print('  no hay ninguno por empezar.\n')
        print('  ⚠️ Es lo esperable si los anuncios son viejos: la cuenta')
        print('     sale de la hora del mensaje, no de la frase.\n')
        return 0
    print('  los que vienen:\n')
    for x in p:
        print('   %-38s %-6s  %s  (decía «%s»)'
              % (x['nombre'][:38], x['servidor'],
                 texto_falta(x['faltan_min']), x['horario']))
    print('')
    return 0


if __name__ == '__main__':
    raise SystemExit(main() or 0)
