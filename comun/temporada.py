# -*- coding: utf-8 -*-
"""EN QUE TEMPORADA ESTAMOS. Un solo lugar.

    from comun.temporada import ACTUAL, carpeta_fotos
    ACTUAL            # 't1'
    carpeta_fotos()   # .../comun/fotos/t1

POR QUE ES UN MODULO Y NO UNA CONSTANTE SUELTA
----------------------------------------------
🔴 Porque este repo ya se comio tres veces la misma forma en un dia: **la
decision existe en un lado y el codigo la lee de otro**. La temporada va a
aparecer en la ruta de las fotos, en el nombre del Sheet, en las claves de
KV y en la carta Historica; escrita cuatro veces, el dia que arranque la T2
alguna se va a quedar en 't1' y **no va a avisar** — va a salir una carta
valida con la cara de la temporada pasada.

⚠️ CAMBIAR ESTO NO BORRA NADA, Y ESA ES LA GRACIA. Las fotos de la T1 viven
en `fotos/t1/` y ahi se quedan cuando esto diga `t2`. Es lo que quiere decir
«congelada por temporada»: la Historica necesita la cara que cada uno tenia
en cada temporada, no la ultima.
"""
import os

SCR = os.path.dirname(os.path.abspath(__file__))

# 🔴 EL UNICO LUGAR. Al arrancar la T2 se cambia aca y nada mas.
ACTUAL = 't1'

# 🔴 DESDE CUANDO CUENTA LA FASE DE PRUEBA. Es la hora del reset del
# 22/09/2026, en UTC. Desde el arranque de la temporada (`FECHAS`), lo que
# cuenta es `INICIO`, que se calcula abajo: ver `inicio()`.
#
# ⚠️ SIN ESTO EL RESET SE DESHACE SOLO, y en la primera corrida. Los
# canales de llaves de Discord siguen teniendo las **25 llaves de la
# pre-temporada** —la mas nueva es del 21/09— y el lector las detecta
# igual de bien que a una nueva. El dia que `llaves_a_entrada.py`
# empiece a escribir, esas 25 entran a `Entrada`, se procesan y
# **repueblan las hojas que se acaban de vaciar**. No falla: al
# contrario, funciona perfecto y deja la T1 arrancando con los datos
# que se borraron a proposito.
#
# ⚠️ ES LA FECHA DE **PUBLICACION** DEL MENSAJE, no la de su ultima
# edicion. El 96 % de las llaves se edita despues —a veces dias— asi
# que una llave de la pre editada hoy seguiria siendo de la pre. Es la
# misma razon por la que `_ddmm()` usa `timestamp`.
INICIO_PRUEBA = '2026-09-22T00:00:00+00:00'

# 🔑 CUÁNDO SE JUEGA CADA TEMPORADA, para la página. Dlx, 25/09/2026: *«la
# temporada 1 ya tiene fecha de arranque: 5 de octubre hasta el 31 de
# diciembre»*, y *«estamos en prueba todavía»*: desde `INICIO` hasta el
# arranque es la FASE DE PRUEBA.
#
# 🔴 Y EL ARRANQUE MUEVE `INICIO`: lo jugado en la fase de prueba NO cuenta.
# Dlx, 25/09/2026, a «¿el 5 de octubre lo de la fase de prueba se borra y
# todos arrancan de cero, o sigue sumando?»: *«Se borra»*. Ver `inicio()` y
# el paso 0 de `bot/pipeline.py`.
#
# 📅 SE MOVIÓ AL 12 (Dlx, 02/10/2026: *«El 12»*), con la idea de llegar a 8
# servidores antes de arrancar. La fase de prueba dura una semana más y el
# final no se toca.
#
# ✅ Y DESPUÉS, SIN RESET (Dlx, 08/10/2026): *«we never reset and this could
# be considered t1, but we need to setup a starting date for all the servers
# to count for»*; a «¿la T1 arranca el 22/09?», *«A»*, y termina el 31/12.
# La T1 ES la fase de prueba: lo jugado desde el 22/09 cuenta, para todos los
# servidores igual (por la fecha en que se publicó cada llave). Ver
# `SIN_CORTE`.
#
# 🗓️ Y TERMINA EL DOMINGO 03/01/2027 (Dlx, 27/12/2026: *«que la temporada oficialmente cierre el domingo 3»*): el
# último día es el 3 entero, y desde el lunes 4 a las 00:00 ET nada suma. Hasta ese día era el 31/12.
FECHAS = {'t1': ('2026-09-22', '2027-01-03')}

# 🔑 LAS TEMPORADAS QUE NO CORTAN: arrancan con la fase de prueba adentro.
# Para ellas no hay arranque (`arranque()` da `''`): no se archiva ni se vacía
# nada (`toca_arranque()`), las llaves cuentan desde `INICIO_PRUEBA` y todo lo
# que se guardó como «prueba» —el Pase en el objeto, el Most Wanted, las
# insignias, los multiplicadores, las misiones— SIGUE SIENDO de esta
# temporada. Por eso no se renombra nada: el sistema sigue andando como anduvo
# desde el 22/09, que es lo que Dlx decidió.
#
# ⚠️ «prueba» ES EL NOMBRE INTERNO DE LA T1, y la T2 lo tiene que saber: el
# día que arranque, lo guardado como «prueba» es de la T1 (la Histórica, las
# insignias que quedan para siempre). Ver `NOVEDADES.md`.
SIN_CORTE = {'t1'}

# 🔑 HASTA CUÁNDO LA FOTO SE CAMBIA SIN LÍMITE, inclusive y en hora del este.
# Dlx, 25/09/2026, a «¿la foto es libre hasta el 5 de octubre?»: *«Sí. O sea
# hay cambios ilimitados hasta el 9»*. Después rige «una por temporada»
# —`/foto` y la página, que usan la misma regla— y lo que se haya cambiado
# antes NO cuenta como el cambio de la temporada. `bot/desplegar.py` se lo
# pasa al Worker como `FOTO_LIBRE_HASTA`.
#
# 📅 Con el arranque en el 12, pasa al 16: los mismos cuatro días después del
# arranque que había entre el 5 y el 9.
FOTO_LIBRE = {'t1': '2026-10-16'}


def _medianoche_et(dia):
    """`'2026-10-05'` -> la medianoche de ese día en Nueva York, en UTC.

    ⚠️ CON EL HORARIO DE VERANO DE ESE DÍA, no con un -4 fijo: la T2 puede
    arrancar en invierno (-5).
    """
    import datetime as _dt
    try:
        import zoneinfo
        et = zoneinfo.ZoneInfo('America/New_York')
    except Exception:                                    # noqa: BLE001
        et = _dt.timezone(_dt.timedelta(hours=-4))
    return (_dt.datetime.fromisoformat(dia).replace(tzinfo=et)
            .astimezone(_dt.timezone.utc))


def foto_libre_hasta(cual=None):
    """El instante —ISO, en UTC— en que termina el cambio libre. `''` si no hay.

    ⚠️ EL DÍA ES INCLUSIVE Y EN HORA DEL ESTE, con su horario de verano: el 9
    de octubre termina a las 00:00 del 10 en Nueva York, que son las 04:00 UTC.
    """
    import datetime as _dt
    dia = FOTO_LIBRE.get(cual or ACTUAL)
    if not dia:
        return ''
    otro = (_dt.date.fromisoformat(dia) + _dt.timedelta(days=1)).isoformat()
    return _medianoche_et(otro).strftime('%Y-%m-%dT%H:%M:%SZ')


def arranque(cual=None):
    """Cuándo arranca la temporada: las 00:00 ET de su primer día, en UTC.

    `''` si la temporada no corta (`SIN_CORTE`): arrancó con la prueba adentro."""
    if (cual or ACTUAL) in SIN_CORTE:
        return ''
    ini = (FECHAS.get(cual or ACTUAL) or ('',))[0]
    return _medianoche_et(ini).strftime('%Y-%m-%dT%H:%M:%S+00:00') if ini else ''


def fin(cual=None):
    """🏁 EL CIERRE: el instante —ISO, en UTC— desde el que lo que se compita ya NO suma a la temporada. `''` si no hay.

    🔑 Dlx, 25/12/2026: enero es pretemporada, y desde el cierre (04/01/2027 a las 00:00 ET) nada suma a la T1. Antes el
    único límite era `INICIO`, el de abajo: la T1 seguía sumando sola hasta que alguien cambiara `ACTUAL` a mano.

    ES LA MISMA REGLA QUE `INICIO`: manda cuándo se PUBLICÓ la llave. La que se publicó el último día y terminó pasada
    la medianoche cuenta; una que se corrige después también, porque su mensaje sigue siendo el de ese día.

    ⚠️ NO MIRA LA HORA DE AHORA, sólo la de cada evento. Por eso antes del cierre no cambia nada y no hay que prenderlo.
    ⚠️ UN SOLO LUGAR: sale de `FECHAS`, y quien suma algo a la temporada pregunta acá (`cuenta()`), no escribe la fecha.
    ⚠️ LO QUE NO SUMA IGUAL SE GUARDA Y SE VE: el evento, los Puntos de Tienda, el ELO histórico y las insignias siguen.
    """
    import datetime as _dt
    ultimo = (FECHAS.get(cual or ACTUAL) or ('', ''))[1]
    if not ultimo:
        return ''
    otro = (_dt.date.fromisoformat(ultimo) + _dt.timedelta(days=1)).isoformat()
    return _medianoche_et(otro).strftime('%Y-%m-%dT%H:%M:%S+00:00')


def instante(t):
    """`t` como fecha en UTC: ya lo es, o viene en ms (los de Discord) o en ISO. `None` si no se entiende."""
    import datetime as _dt
    if t is None or t == '' or isinstance(t, bool):
        return None
    if isinstance(t, (int, float)):
        return _dt.datetime.fromtimestamp(t / 1000.0, _dt.timezone.utc)
    if not isinstance(t, _dt.datetime):
        try:
            t = _dt.datetime.fromisoformat(str(t).replace('Z', '+00:00'))
        except ValueError:
            return None
    return t if t.tzinfo else t.replace(tzinfo=_dt.timezone.utc)


def cuenta(t, cual=None):
    """¿Lo que pasó en `t` (ver `instante()`) es de antes del cierre de la temporada? Sin fecha, sí: como hasta ahora."""
    f, t = fin(cual), instante(t)
    return not f or t is None or t < instante(f)


def cerro(ahora=None, cual=None):
    """¿Ya pasó el cierre?"""
    f = fin(cual)
    return bool(f) and instante(ahora or _ahora()) >= instante(f)


#: la temporada que viene, mientras no tenga fecha en `FECHAS`: cómo se nombra y cuándo se espera (Dlx, 19/12/2026). El
#: día que la tenga, `vuelve()` dice esa fecha y esto deja de leerse
PROXIMA = ('Temporada 2', 'en febrero')


def descanso(ahora=None):
    """🌙 ¿Es pretemporada? Entre el cierre de una temporada y el arranque de la que sigue.

    🔑 Dlx, 25/12/2026: enero es pretemporada, no hay Most Wanted y lo que prometía puntos de Temporada tiene que decirlo.
    SE PRENDE Y SE APAGA SOLO: sale de `FECHAS` y `ACTUAL`, no de una bandera. La T2 arranca con su fecha en `FECHAS` y
    `ACTUAL = 't2'`; si alguien cambia `ACTUAL` antes de esa fecha, sigue siendo descanso hasta que llegue.

    ⚠️ Con la fecha de la T2 puesta pero `ACTUAL` todavía en la que cerró, sigue el descanso aunque la fecha pase: hasta
    que cambie, lo que se compite no suma a ninguna temporada (`cuenta()`), y un texto que dijera otra cosa mentiría.
    """
    a = arranque()
    if a and instante(ahora or _ahora()) < instante(a):
        return any(cerro(ahora, x) for x in FECHAS if x != ACTUAL)
    return cerro(ahora)


def vuelve(ahora=None):
    """Cuándo vuelve todo, para los textos del descanso: «la Temporada 2, en febrero», o con su día si ya tiene fecha."""
    meses = ('enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre',
             'noviembre', 'diciembre')
    t = instante(ahora or _ahora())
    for cual, (ini, _fin) in sorted(FECHAS.items(), key=lambda kv: kv[1][0]):
        if ini and cual not in SIN_CORTE and _medianoche_et(ini) > t:
            return 'la Temporada %s, el %d de %s' % (cual[1:], int(ini[8:10]), meses[int(ini[5:7]) - 1])
    return 'la %s, %s' % PROXIMA


#: 🌙 lo que se gana compitiendo en pretemporada, corto. ⚠️ TIENE QUE SER VERDAD (comprobado el 25/12/2026): la racha
#: (`bot/racha.py`) y las cabezas con precio (`bot/precios.py`) pagan Puntos de Tienda sin mirar la temporada; las
#: Misiones y los multiplicadores no pagan nada hasta que arranque la que sigue. En la página: `bot/pretemporada.js`
PRE = 'Pretemporada: ganas Puntos de Tienda'


def pre_txt(ahora=None, solo=False):
    """🌙 La línea entera del descanso, la misma en todos lados. `solo`: sin «Pretemporada:», para debajo de ese título."""
    s = ('%s con tu racha y con cada cabeza con precio que cazas. Los puntos de Temporada vuelven con %s.'
         % (PRE, vuelve(ahora)))
    s = s.split(': ', 1)[1] if solo else s
    return s[:1].upper() + s[1:]


def es_cierre(t):
    """¿`t` es justo el instante del cierre? (la última semana del Most Wanted termina ahí, no un lunes)"""
    f, t = fin(), instante(t)
    return bool(f) and t is not None and t == instante(f)


def cierre_txt():
    """El cierre como se lee: «jueves 31/12 a medianoche». ⚠️ Con el último día que cuenta, no con el 1/1 a las 12 AM."""
    import datetime as _dt
    ultimo = (FECHAS.get(ACTUAL) or ('', ''))[1]
    if not ultimo:
        return ''
    d = _dt.date.fromisoformat(ultimo)
    return '%s %d/%d a medianoche' % (('lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo')[d.weekday()],
                                      d.day, d.month)


def _ahora():
    import datetime as _dt
    return _dt.datetime.now(_dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S+00:00')


def inicio(ahora=None):
    """Desde cuándo cuentan las llaves: la fase de prueba, o la temporada.

    🔑 CAMBIA SOLO. Cada corrida del ciclo es un proceso nuevo que importa
    esto de cero, así que a las 00:00 ET del arranque `INICIO` pasa a esa
    hora sin que nadie toque nada, y las llaves de la fase de prueba dejan
    de leerse. Lo que ya estaba cargado lo archiva y vacía el paso 0 del
    ciclo (`toca_arranque()`).
    """
    a = arranque()
    return a if a and (ahora or _ahora()) >= a else INICIO_PRUEBA


INICIO = inicio()

#: dónde queda anotado que el arranque ya se hizo: `{temporada: instante}`.
#: Va commiteado (`bot/ci/guardar.sh`): el ciclo corre en runners limpios.
ARRANQUES = os.path.join(os.path.dirname(SCR), 'datos', 'arranque.json')


def _arranques():
    import json
    try:
        with open(ARRANQUES, encoding='utf-8') as f:
            return json.load(f) or {}
    except (OSError, ValueError):
        return {}


def toca_arranque(ahora=None):
    """¿Hay que archivar y vaciar la fase de prueba? Una sola vez por temporada."""
    a = arranque()
    return bool(a) and (ahora or _ahora()) >= a and ACTUAL not in _arranques()


def anotar_arranque(extra=None):
    import json
    d = _arranques()
    d[ACTUAL] = dict({'cuando': _ahora()}, **(extra or {}))
    with open(ARRANQUES, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
        f.write('\n')


# Las temporadas que existieron, en orden. La pre-temporada NO esta: Dlx,
# 16/09/2026, «esa info sera borrada e inutilizada, era info de prueba».
TODAS = ('t1',)


# 🔴 EL SELLO QUE VA IMPRESO EN LA CARTA, al costado. Dlx: *«la de
# temporada y competitiva se pueden sacar de PRE, pero ese PRE sera T1
# cuando empiece la nueva temporada»*.
#
# ⚠️ ESTABA ESCRITO A MANO EN **CUATRO** ARCHIVOS —`normal_v3.py`,
# `gencomp.py`, `todos_sv.py` y `maqueta.py`— y los cuatro decian en su
# comentario *«un solo lugar para cambiarlo»*. Eran cuatro lugares, y
# el dia del reset las cuatro cartas siguieron diciendo **PRE** con la
# T1 ya empezada. No fallaba: imprimia la temporada equivocada.
#
# Ahora sale de `ACTUAL`, que es el unico lugar donde la temporada vive
# de verdad.
SELLO = ACTUAL.upper()


def carpeta_fotos(cual=None):
    """Donde vive el espejo local de las fotos de esa temporada.

    ⚠️ ES UN CACHE, NO LA FUENTE. La fuente es R2 (`fotos/<temporada>/`), que
    es donde la foto queda congelada de verdad. Esta carpeta esta en
    `.gitignore` a proposito: son 10,4 MB de fotos de personas reales y
    meterlas en el historial de git las vuelve permanentes, tambien para
    quien despues se vaya. Se llena con `python bot/fotos.py --espejo`.
    """
    return os.path.join(SCR, 'fotos', cual or ACTUAL)


def sal_fotos():
    """El tramo impredecible de la ruta de las fotos. `''` si no está puesto.

    🔴 POR QUE EXISTE. El bucket de R2 es **público** —tiene que serlo: las
    cartas se muestran en Discord y Discord las trae él mismo desde su
    proxy— y hasta el 22/09/2026 la foto de cada uno vivía en
    `fotos/t1/<clave>.webp`. O sea que **sabiendo el nombre de alguien se
    bajaba su cara**, desde cualquier lado, sin credenciales.

    ⚠️ LO QUE ESTÁ MAL NO ES QUE LA CARA SE VEA. Es su avatar de Discord:
    cualquiera del servidor lo ve. Lo que agregaba R2 es **permanencia y
    enlazabilidad** — una copia fuera de contexto, hotlinkeable, que
    sobrevive a que la persona se vaya. Es exactamente lo que `CLAUDE.md`
    no quiso para git: *«el historial las volvería permanentes, también
    para quien después se vaya»*.

    ⚠️ Y ALCANZA CON QUE LA CLAVE NO SE ADIVINE, porque el bucket **no se
    puede enumerar**: medido el 22/09, pedir `/`, `/fotos/` o
    `/fotos/t1/` devuelve 404. Sin listado y sin clave adivinable no hay
    por dónde entrar. Por eso no hace falta un bucket aparte — que
    significaría infraestructura nueva y un segundo lugar donde las
    credenciales se desincronizan.

    ⚠️ LAS CARTAS NO LLEVAN SAL, a propósito. Se comparten en Discord: que
    su URL sea adivinable es el costo de que el bot funcione, y lo que
    muestran —puesto y país— es lo que la persona va a publicar igual.
    La cara no.
    """
    v = os.environ.get('FOTOS_SAL', '').strip()
    if v:
        return v
    # ⚠️ El `.env` no está cargado en todos los llamadores, así que se lee
    # del archivo si hace falta. Sin él se devuelve '' y la ruta queda como
    # la vieja: eso mantiene andando a quien todavía no tiene el valor, en
    # vez de escribir en una carpeta equivocada y perder las fotos.
    p = os.path.join(os.path.dirname(SCR), '.env')
    try:
        with open(p, encoding='utf-8') as f:
            for l in f:
                if l.startswith('FOTOS_SAL='):
                    return l.split('=', 1)[1].strip()
    except OSError:
        pass
    return ''


def carpeta_r2(cual=None):
    """El prefijo de R2 donde viven las fotos de esa temporada."""
    s = sal_fotos()
    return 'fotos/%s%s/' % ((s + '-') if s else '', cual or ACTUAL)


def clave_foto(nombre, cual=None):
    """La clave de R2 de la foto de esa persona en esa temporada."""
    return '%s%s.webp' % (carpeta_r2(cual), nombre)


def _con_t2(cual, ini, f):
    """Corre `f()` como si la T2 tuviera fecha (`ini`) y la temporada de ahora fuera `cual`. Sólo para las pruebas."""
    global ACTUAL
    antes, tenia = ACTUAL, FECHAS.get('t2')
    ACTUAL, FECHAS['t2'] = cual, (ini, '2027-07-31')
    try:
        return f()
    finally:
        ACTUAL = antes
        if tenia is None:
            del FECHAS['t2']
        else:
            FECHAS['t2'] = tenia


def mal_fechas():
    """Las fechas, sin red: cuántas cosas dan mal. Lo corre CI (`--auto`)."""
    casos = [
        ('🌙 el descanso: hoy no, el 03/01 a las 23:59 ET no, y desde el 04/01 a las 00:00 ET sí',
         ACTUAL != 't1' or [descanso(x) for x in ('2026-12-25T12:00:00Z', '2026-12-28T16:00:00Z', '2027-01-04T04:59:59Z',
                                                  '2027-01-04T05:00:00Z', '2027-01-04T16:00:00Z')]
         == [False, False, False, True, True]),
        ('🌙 y termina solo con la T2: a las 00:00 ET de su primer día, también si `ACTUAL` se cambió antes',
         _con_t2('t2', '2027-02-08', lambda: [descanso(x) for x in ('2027-01-20T12:00:00Z', '2027-02-08T04:59:59Z',
                                                                    '2027-02-08T05:00:00Z', '2027-03-01T12:00:00Z')])
         == [True, True, False, False]),
        ('🌙 con la fecha puesta y `ACTUAL` sin cambiar sigue el descanso: nada suma todavía',
         _con_t2('t1', '2027-02-08', lambda: descanso('2027-02-09T12:00:00Z') and not cuenta('2027-02-09T12:00:00Z'))),
        ('🌙 cuándo vuelve: «en febrero» sin fecha, y con su día cuando la tenga',
         ('t2' in FECHAS or vuelve('2027-01-04T12:00:00Z') == 'la Temporada 2, en febrero')
         and _con_t2('t1', '2027-02-08', lambda: vuelve('2027-01-04T12:00:00Z')) == 'la Temporada 2, el 8 de febrero'),
        ('🏁 el cierre se lee «domingo 3/1 a medianoche» y sólo ese instante lo es',
         ACTUAL != 't1' or (cierre_txt() == 'domingo 3/1 a medianoche' and es_cierre('2027-01-04T05:00:00Z')
                            and not es_cierre('2026-12-28T16:00:00Z') and not es_cierre(''))),
        ('la T1 no corta: no tiene arranque, no se vacía nada y empieza el 22/09',
         arranque('t1') == '' and not toca_arranque('2026-12-01T00:00:00+00:00')
         and FECHAS['t1'][0] == INICIO_PRUEBA[:10]),
        ('la foto es libre hasta el fin del 16/10 ET',
         foto_libre_hasta('t1') == '2026-10-17T04:00:00Z'),
        ('y las llaves cuentan desde el 22/09 toda la temporada',
         inicio('2026-10-12T04:00:00+00:00') == INICIO_PRUEBA
         and inicio('2027-01-03T23:00:00+00:00') == INICIO_PRUEBA),
        ('en invierno la medianoche del este es a las 05:00 UTC',
         _medianoche_et('2027-01-15').strftime('%H') == '05'),
        ('🏁 la T1 cierra el 04/01/2027 a las 00:00 ET',
         fin('t1') == '2027-01-04T05:00:00+00:00'),
        ('lo del 03/01 a las 23:59:59 ET suma, y lo del 04/01 a las 00:00 ET ya no',
         cuenta('2027-01-04T04:59:59Z', 't1') and not cuenta('2027-01-04T05:00:00Z', 't1')),
        ('el instante puede venir en ms, en ISO o como fecha, y sin fecha suma como siempre',
         cuenta(1799038799000, 't1') and not cuenta(1799038800000, 't1')
         and not cuenta(_medianoche_et('2027-01-04'), 't1') and cuenta(None, 't1') and cuenta('', 't1')),
        ('una temporada sin fechas no cierra nunca',
         fin('t99') == '' and cuenta('2031-01-01T00:00:00Z', 't99') and not cerro('2031-01-01T00:00:00Z', 't99')),
        ('y `cerro()` cambia en ese mismo instante',
         not cerro('2027-01-04T04:59:59+00:00', 't1') and cerro('2027-01-04T05:00:00+00:00', 't1')),
    ]
    mal = 0
    for que, ok in casos:
        mal += not ok
        print('  %s %s' % ('ok' if ok else '🔴', que))
    return mal


def _self_check():
    """Que la temporada diga lo mismo en los tres lugares donde vive.

    🔴 CAMBIAR `ACTUAL` NO ROMPE NADA HOY Y ROMPE TODO MAÑANA, y por eso
    hace falta preguntarlo. El dia que esto diga `t2`:

      · `carpeta_fotos()` y `clave_foto()` apuntan a `fotos/t2/`, que
        **va a estar vacio** hasta que se corra `bot/fotos.py`
      · `comun/respaldo.py` busca la cara ahi, no la encuentra, y cae a
        la inicial — en las 138 cartas, sin un solo error
      · el Worker sirve `fotos/t2/<quien>.webp`, que da 404

    Nada de eso falla: sale una carta valida con la inicial gigante. Es
    exactamente el bug que este proyecto ya se comio con los avatares y
    que costo 93 de 112 cartas.

    ⚠️ Y EL BINDING DEL WORKER ES EL QUE MAS FACIL SE OLVIDA. Vive en
    Cloudflare, no en el repo: `bot/desplegar.py` lo inyecta al
    desplegar, asi que cambiar `ACTUAL` **y no volver a desplegar** deja
    al bot pidiendo la temporada vieja mientras las cartas se dibujan
    con la nueva. El Worker tiene un default de `'t1'` —para que un
    deploy viejo sin binding no escriba en `fotos/undefined/`— y ese
    default es justo lo que hace silencioso el olvido.
    """
    import json
    print('LA TEMPORADA\n')
    print('  ACTUAL       %s' % ACTUAL)
    print('  TODAS        %s' % ', '.join(TODAS))
    mal = mal_fechas()

    if ACTUAL not in TODAS:
        print('  🔴 ACTUAL no está en TODAS: la Histórica no la va a ver')
        mal += 1

    carp = carpeta_fotos()
    n = len(os.listdir(carp)) if os.path.isdir(carp) else 0
    print('  espejo local %s  (%d foto(s))'
          % (os.path.relpath(carp, os.path.dirname(SCR)), n))
    if not n:
        # no es un fallo: esta gitignoreado y en un clone limpio no esta
        print('               ⚠️ vacío — se llena con '
              '`python bot/fotos.py --espejo`')

    # 🔴 R2 ES LA FUENTE: si ahi no hay fotos de ESTA temporada, las
    # cartas salen con la inicial y nada avisa.
    try:
        raiz = os.path.dirname(SCR)
        import sys as _s
        _s.path.insert(0, os.path.join(raiz, 'bot'))
        import requests
        import fotos as _F
        s = requests.Session()
        s.headers['Authorization'] = 'Bearer ' + _F.env('CLOUDFLARE_API_TOKEN')
        hay = _F.ya_en_r2(s)
        # 🔴 EL PREFIJO SALE DE `carpeta_r2()`. Armarlo a mano aca dio
        # «R2 no tiene NINGUNA foto de esta temporada» el dia que se
        # agrego la sal — con las 443 arriba. Tercer lugar donde pasa
        # lo mismo en una hora: por eso hay UNA funcion.
        mias = [k for k in hay if k.startswith(carpeta_r2())]
        otras = len(hay) - len(mias)
        print('  en R2        %d foto(s) en %s  (%d de otras '
              'temporadas)' % (len(mias), carpeta_r2(), otras))
        if not mias:
            print('  🔴 R2 no tiene NINGUNA foto en %s: las ' % carpeta_r2() +
                  'cartas\n     saldrían con la inicial, sin fallar. '
                  'Corré `python bot/fotos.py --bajar`.')
            mal += 1
    except Exception as e:                               # noqa: BLE001
        print('  ·  R2: no pude preguntar (%s)' % str(e)[:44])

    # 🔴 EL BINDING DEL WORKER, QUE VIVE EN CLOUDFLARE Y NO EN EL REPO.
    #
    # ⚠️ LA CUENTA SE PREGUNTA, NO SE LEE DEL .env: no hay ninguna clave
    # de cuenta ahi —`desplegar.py` la saca de `GET /accounts`— y buscar
    # una que no existe daba `None`, con eso una URL invalida y un 404
    # que se leia como «el Worker no tiene el binding».
    visto_worker = False
    try:
        import desplegar as _D
        tok = _D.entorno().get('CLOUDFLARE_API_TOKEN')
        s2 = requests.Session()
        s2.headers['Authorization'] = 'Bearer ' + tok
        API = 'https://api.cloudflare.com/client/v4'
        ctas = (s2.get('%s/accounts' % API, timeout=30).json()
                .get('result') or [])
        cta = ctas[0]['id'] if ctas else None
        r = s2.get('%s/accounts/%s/workers/scripts/%s/settings'
                   % (API, cta, _D.NOMBRE), timeout=30)
        if r.status_code == 200:
            bind = {b.get('name'): b.get('text')
                    for b in (r.json().get('result') or {}).get('bindings', [])}
            suya = bind.get('TEMPORADA')
            visto_worker = True
            igual = suya == ACTUAL
            print('  el Worker    TEMPORADA=%s  %s'
                  % (suya or '(sin binding)', '✅' if igual else '🔴'))
            if not igual:
                print('  🔴 el bot pide la temporada %r y las cartas se '
                      'dibujan\n     con %r. Vuelve a desplegar: '
                      '`python bot/desplegar.py`' % (suya or 't1', ACTUAL))
                mal += 1
        else:
            print('  ·  el Worker: no pude leer sus bindings (%s)'
                  % r.status_code)
    except Exception as e:                               # noqa: BLE001
        print('  ·  el Worker: no pude preguntar (%s)' % str(e)[:44])

    print('')
    if mal:
        return mal
    # ⚠️ SE DICE SOLO LO QUE SE COMPROBO. La primera version cerraba con
    # «dice lo mismo en el repo, en R2 y en el bot» aunque la consulta al
    # Worker hubiera fallado — o sea afirmando lo que no habia mirado,
    # que es el mismo error que este chequeo existe para encontrar.
    if visto_worker:
        print('  ✅ la temporada dice lo mismo en el repo, en R2 y en el bot')
    else:
        print('  ✅ el repo y R2 coinciden')
        print('  ⚠️ al Worker no se le pudo preguntar: su binding queda '
              'sin comprobar')
    return 0


if __name__ == '__main__':
    import sys
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        print('\n  temporada.py — las fechas, sin red\n')
        sys.exit(1 if mal_fechas() else 0)
    sys.exit(1 if _self_check() else 0)
