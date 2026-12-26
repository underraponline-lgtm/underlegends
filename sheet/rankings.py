# -*- coding: utf-8 -*-
"""DE `Resultados` Y `1v1` A LA VITRINA. Que columnas se pueden recalcular.

    python sheet/rankings.py --cobertura   de donde sale cada columna
    python sheet/rankings.py --probar      una llave de 16, agregada
    python sheet/rankings.py --comparar    lo calculado contra el Oficial
    python sheet/rankings.py --escribir    la tabla recalculada, SIN escribir
    python sheet/rankings.py --escribir --aplicar    escribirla de verdad
    python sheet/rankings.py --auto        el self-check

🔴 EL SHEET NO CALCULA NADA, Y ESE ES EL PROBLEMA DE FONDO.

`CLAUDE.md` lo tiene medido celda por celda: **cero formulas** en las
cuatro hojas de ranking del Oficial. Es una vitrina de algo calculado
afuera, y «afuera» resulto ser un lugar que ya no existe — los 348
eventos se procesaron y su detalle por persona no quedo guardado.

Mientras siga asi, **la vitrina no se puede regenerar**: si alguien la
borra, no hay de donde volver a armarla. Eso es lo contrario de «que se
mantenga solo».

Este modulo agrega `Resultados` y `1v1` a las columnas del ranking, dice
cuales NO puede calcular, y **desde el 21/09/2026 escribe la hoja**.

⚠️ **RECALCULAR EL RANKING LO REORDENA, o sea que hay que reescribir la
tabla ENTERA.** No alcanza con pisar celdas: el `#` y el orden dependen
de `Puntos`, asi que las filas se mueven. Y reescribirla entera con lo
que este modulo sabe calcular **borraria** las cuatro columnas de Most
Wanted y el `Rango`, que salen de otro lado. Escribir de menos en una
hoja publica no falla: deja ceros donde habia datos. Por eso esas se
**arrastran** de la fila que esa persona tenia, y por eso existe
`sin_dueno()`.

🔴 **Y ESA ERA LA RAZON POR LA QUE NO HABIA ESCRITOR — resulto ser una
razon para escribirlo con guardias, no para no escribirlo.** El agujero
existia de verdad: `DE_DONDE` prometia la racha `🔥` y `agregar()` **no
la calculaba**, y tampoco estaba en `ARRASTRE`, asi que la primera
escritura se la habria borrado a todo el mundo. Ahora la racha se
calcula y **ninguna columna puede quedar sin dueño**: si alguna lo
queda, `tabla_nueva()` devuelve el aviso y no escribe.

⚠️ **CUATRO PUERTAS ANTES DE TOCAR LA HOJA**, porque es publica:

    1. `Resultados` vacia          -> no escribe (hoy es el caso)
    2. una columna sin dueño       -> no escribe
    3. sin respaldo del Oficial    -> no escribe
    4. la tabla encogeria          -> no escribe sin `--achicar`

⚠️ **Y HOY NO PUEDE CORRER IGUAL.** `Resultados` tiene 0 filas: los 348
eventos de la pre se procesaron y su detalle no quedo. La hoja se llena
sola a partir del primer evento de la T1 que pase por
`sheet/procesar_entrada.py`.
"""
import datetime as _dt
import io
import json
import os
import re
import sys
import unicodedata
from collections import defaultdict

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, SCR)
sys.path.insert(0, BASE)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

# ⚠️ el ID vive en `planillas.py`: la T1 estrena planilla y una
# copia suelta lee la vieja sin fallar. Ver el encabezado de ese modulo.
from planillas import OFICIAL  # noqa: E402
# ⚠️ el estilo de las cinco vitrinas vive en un solo lugar: `sheet/estilo.py`
import estilo  # noqa: E402
import ovr as _OVR  # noqa: E402
import ajustes_mano as _AJ  # noqa: E402
# 🔤 LAS SIGLAS QUE SE LEEN, EN LAS VITRINAS (Dlx, 03/10/2026: «sí cámbialas para evitar confusiones»): la columna
# de Snake Rap dice SNK y la de Urban Freestyle URB, y `Sv` también. Adentro —`Resultados`, las cuentas, los
# pools— todo sigue con el código (SR, URBF). Se traduce en el borde y en ningún otro lado: al ESCRIBIR, `ver()`;
# al LEER lo que una vitrina dice, `cod()` (lo usan también `construir_pool_temporada` y `_competitivo`)
sys.path.insert(0, os.path.join(BASE, 'bot'))
from siglas import sigla as ver, codigo as cod  # noqa: E402
HOJA = 'Ranking Temporada'
# 🔴 HASTA DÓNDE SE LEE UNA VITRINA: hasta la AZ, y no hasta la AA. Las lecturas pedían `A:AA` —27 columnas— y la
# Temporada tiene 29 desde que se sumaron FRZ y DRA: esas dos no se leían, así que el ciclo NUNCA las escribía (se
# quedaban con los números del 22/09) y `construir_pool_temporada`, que sí las lee todas, sacaba el servidor de
# cada uno con DRA viejo. Y FFS y DDF no llegaban a la cabecera. Medido el 03/10/2026, al cambiar SR por SNK
HASTA = 'AZ'
FILA_CAB = 16

# Las columnas por servidor de la vitrina. ⚠️ SON CONTEOS DE EVENTOS, no
# de puntos: medido sobre Bloody, 13+46+5+4+16+4 y su DRA dan sus 95 `Ev`.
#
# 🔴 ERAN SIETE Y FALTABAN **FFA Y EFA**, los dos servidores sin columna.
# Medido el 22/09/2026 con el primer evento de la T1, que fue de FFA: el
# `Sv` de una persona sale del servidor donde más jugó, y ese argmax
# recorre esta tupla — así que las 6 personas del #349 salieron **sin
# servidor**, indistinguibles de alguien que nunca compitió.
#
# ⚠️ Y NO ERA SÓLO LA VITRINA: `sheet/construir_pool_temporada.py` tiene
# la misma lista, así que el hueco llegaba hasta la carta. La de País
# reventaba buscando `sv_.png`.
SERVIDORES = ('FFA', 'EFA', 'TWR', 'TFC', 'SR', 'FTN', 'URBF', 'FRZ', 'DRA', 'FFS', 'DDF', 'ACAD', 'FVS', 'FDS', 'LKR', 'CH', 'DDS', 'CEU', 'CHZ')
# 🧭 Y LOS QUE ENTRARON SOLOS CON /setup Y DLX APROBÓ (19/11/2026, «Que sumen · Tier 3»), AL FINAL y en el orden en que
# se aprobaron (`tiers.con_setup()`): es lo que hacía a mano `herramientas/sumar_servidor.py` con esta lista, y lo que la
# vitrina sabe agregar sola (`columnas_que_faltan()`: sólo crece al final). Lo escrito arriba no se mueve. Sin aprobar no
# entra, y entonces sus eventos no suman (`tiers.beneficios()`). ⚠️ La línea de arriba sigue siendo la que leen
# `tiers.en_el_codigo()` y `sumar_servidor.py`: esto la extiende, no la reemplaza
try:
    import tiers as _TIERS_SETUP                          # noqa: E402
    SERVIDORES = _TIERS_SETUP.con_setup(SERVIDORES)
except Exception:                                         # noqa: BLE001
    pass

# columna de la vitrina -> de donde sale. `None` = no se puede hoy.
DE_DONDE = {
    'Puntos': 'Resultados: suma de Puntos',
    'Ev': 'Resultados: eventos distintos',
    '🥇': 'Resultados: posición Campeón',
    '🥈': 'Resultados: posición Subcampeón',
    '🥉': 'Resultados: posición Tercero',
    '🎖️': 'Resultados: posición Semifinal',
    '4️⃣': 'Resultados: eventos de escala 4-7',
    '8️⃣': 'Resultados: eventos de escala 8-15',
    '➕': 'Resultados: eventos de escala 16+',
    'Win%': '1v1: ganados sobre jugados',
    # ⚠️ POR `Evento #`, NO POR `Fecha`. Esta linea decia «por fecha» y
    # la fecha de la hoja es `28/04` sin año: con dos temporadas encima
    # no ordena. Ver `_racha()`.
    '🔥': ('Resultados: eventos seguidos llegando al cuarto de arriba de la '
           'llave (semifinal en una de 16, la final en una de 8), actual/máxima, '
           'en el orden en que se jugaron; sólo cuentan los que jugó'),
    'Rapero': 'padrón: Nombre + la bandera de País',
    'Sv': 'Resultados: el servidor con más eventos',
    '✅': 'padrón: la columna Verificado',
    '#': 'el orden por Puntos',
    '🎯': 'Most Wanted (datos/mw.json): a cuántos cazó. Ver `sumar_mw()`',
    '💀': 'Most Wanted (datos/mw.json): cuántas veces lo cazaron',
    '🛡️': 'Most Wanted (datos/mw.json): cuántas veces sobrevivió',
    'Rango': None,  # sale del Score del Ranking Competitivo
    # `(10/07)・🥇` — la fecha del último evento y qué puesto hizo. Sale de
    # `Resultados`, pero pide que la Fecha sea ordenable y hoy es `28/04`
    # sin año: con dos temporadas encima, «la última» deja de ser la última.
    # ⚠️ ESTO DECIA «pide fecha con año» Y NO LA PIDE. Se ordena por
    # `Evento #`, que es monotono —la misma solucion que la racha ya
    # usaba tres funciones mas abajo—. La fecha se muestra, no se ordena.
    'Último Resultado': 'Resultados: el evento con el # más alto y su puesto',
}
for _s in SERVIDORES:
    DE_DONDE[_s] = 'Resultados: eventos en ese servidor'

POS = {'campeon': '🥇', 'subcampeon': '🥈', 'tercero': '🥉',
       # 🔴 EL CUARTO PUESTO ES UN SEMIFINALISTA, y no estaba. `motor.py`
       # lo da a quien perdió la semifinal y después el partido por el
       # tercero: llegó a semifinal igual que el que no jugó ese partido.
       # Sin esta línea no contaba como semifinal en `SEM`, en la racha ni
       # en la `T` del Competitivo (que toma esta misma tabla).
       'cuarto': '🎖️',
       'semifinal': '🎖️'}

#: 🔑 HASTA DONDE LLEGO, como el tamaño de la ronda en que quedó afuera.
#: El campeón es 1; el que perdió la final, 2; los semifinalistas, 4.
LLEGO = {'campeon': 1, 'subcampeon': 2, 'tercero': 4, 'cuarto': 4,
         'semifinal': 4, 'cuartos': 8, 'octavos': 16, 'r32': 32,
         'dieciseisavos': 32, 'r64': 64}


def _umbral(tamano):
    """Hasta dónde hay que llegar para que ese evento sume a la racha.

    🔴 LA DEFINICION ES DE DLX, 25/09/2026: *«RACHA es llegar a semifinal
    cuando el formato es de octavos, o cuando es de cuartos a la gran
    final. Y si es más de 16 supongo hasta semifinal igual? o cuartos?
    ahí veremos»*.

        llave de 16 (octavos)      semifinal  (LLEGO <= 4)
        llave de 8  (cuartos)      la final   (LLEGO <= 2)
        más de 16                  semifinal  — su «supongo», a confirmar
        menos de 8                 la final   — no lo dijo; a confirmar

    ⚠️ EL FORMATO ES LA PRIMERA RONDA DE LA LLAVE, NO LA GENTE ANOTADA.
    Un evento de 29 personas en tríos arranca en cuartos: son 8 lados.
    Se deduce de la ronda más temprana en que alguien quedó afuera —ver
    `agregar()`—, que es lo que `Resultados` guarda de cada uno.
    """
    # 🔑 (a) Y (b) CERRADAS EL 25/09/2026. Dlx: *«(a) ¿cuál crees? (b) sí»*.
    # La regla que las junta es LLEGAR AL CUARTO DE ARRIBA DE LA LLAVE: la
    # final en una de 8, la semifinal en una de 16, cuartos en una de 32,
    # octavos en una de 64. Cuesta lo mismo en todas. Debajo de 8, la
    # final, que es lo que Dlx confirmó.
    if tamano >= 32:
        return tamano // 4
    return 4 if tamano >= 16 else 2


def _orden_fecha(fecha, num):
    """`'28/09'` + `#` -> una clave que ordena cronológicamente.

    🔴 EL `Evento #` NO ES CRONOLOGICO, aunque así lo decía este archivo.
    Los eventos de una misma corrida se numeran en orden **alfabético**
    (`procesar_entrada.py`): el #355, del 23/09, quedó después del #353 y
    el #354, del 24/09. Para una racha el orden es todo, así que manda la
    fecha y el número sólo desempata dentro del día.

    ⚠️ LA FECHA NO TRAE AÑO. El año sale del arranque de la temporada
    (`comun/temporada.INICIO`): un mes anterior al del arranque es del año
    siguiente, así una temporada que cruza diciembre no se desordena.
    """
    try:
        dia, mes = [int(x) for x in str(fecha).strip().split('/')[:2]]
    except ValueError:
        return (9999, 99, 99, num)
    try:
        from comun.temporada import INICIO
        anio0, mes0 = int(INICIO[:4]), int(INICIO[5:7])
    except (ImportError, ValueError):
        anio0, mes0 = 2026, 1
    return (anio0 + (1 if mes < mes0 else 0), mes, dia, num)

# 🔴 LO QUE NO SE CALCULA SE **ARRASTRA** DE LA FILA QUE ESA PERSONA
# TENIA. Reescribir la tabla entera con solo lo que sale de `Resultados`
# dejaria estas columnas en blanco, y **escribir de menos en una hoja
# publica no falla**: deja huecos donde habia datos.
#
# ⚠️ VIVE ACA ARRIBA Y NO ADENTRO DE `tabla_nueva()` para que el
# self-check la pueda cruzar contra la cabecera. Ver `sin_dueno()`: una
# columna que no se calcula **ni** se arrastra se borra en silencio, y
# eso ya paso con `🔥`.
# ⚠️ `Último Resultado` SALIO DE ACA porque ahora SE CALCULA. Dejarlo en
# los dos lados no falla: `tabla_nueva()` pregunta primero por el
# arrastre, asi que el valor calculado **nunca llegaria a la hoja** y
# seguiria mostrando el de la pre-temporada. Dos fuentes para una
# columna es una que gana callada.
#
# 🔴 Y `Rango` SALIO DE ACA EL 23/09/2026, por el mismo motivo que
# `Rapero`: **se puede calcular**, y arrastrarlo lo dejaba vacío para
# siempre. Una columna que se copia de su propia fila anterior no tiene
# semilla — después del reset no había rango que copiar, así que no se
# llenaba, así que la corrida siguiente tampoco tenía de dónde copiar.
# Medido: 21 de 21 personas con el `Rango` en blanco, que es el dato
# más delicado del proyecto. Ahora sale de `rangos_de()`.
#
# 🔴 Y LAS TRES DE MOST WANTED SALIERON EL 27/09/2026, con el MW andando:
# arrastradas no tenían semilla —nadie las había llenado nunca— y el MW
# ya dice quién cazó a quién. Salen de `sumar_mw()`.
ARRASTRE = ('✅',)


def arrastre_en_git():
    """De dónde vuelve lo que la vitrina no puede recalcular, o None.

    🔴 LA VITRINA SE QUEDÓ CONGELADA EL 25/09/2026 DESDE LAS 2:22 PM ET. La
    puerta de `--escribir` pedía un respaldo completo en
    `docs/sheet_respaldo/`, y ese mismo día salieron del repo —son datos de
    personas y el repo es público—, así que en Actions la puerta decía «no
    hay» en cada corrida y el paso quedaba en verde igual. La encontró la
    revisión de ese día: la corrida de la 1:52 PM escribió 85 filas y la de
    las 2:22 PM, ninguna.

    ⚠️ Y AQUEL RESPALDO TAMPOCO PROTEGÍA NADA EN EL CICLO: era un archivo
    del 22/09 que cumplía la puerta para siempre. Lo que de verdad no vuelve
    solo son las columnas de `ARRASTRE` —`✅` sale del padrón—, y
    `datos/temporada_pool.json` las guarda (`caz`, `czd`, `sob`) y el ciclo
    lo commitea cada media hora. Ese historial es mejor respaldo que el
    completo: tiene media hora, no tres días.
    """
    import subprocess
    ruta = os.path.join(BASE, 'datos', 'temporada_pool.json')
    try:
        r = subprocess.run(['git', 'log', '-1', '--format=%ct',
                            '--', 'datos/temporada_pool.json'], cwd=BASE,
                           capture_output=True, text=True, timeout=30)
        with io.open(ruta, encoding='utf-8') as f:
            pool = json.load(f)
    except (OSError, ValueError, subprocess.SubprocessError):
        return None
    cuando = (r.stdout or '').strip()
    if r.returncode or not cuando:
        return None
    if pool and not all(c in pool[0] for c in ('caz', 'czd', 'sob')):
        return None
    # la hora en ET, como todas las del proyecto
    import datetime as _dt
    t = _dt.datetime.fromtimestamp(int(cuando), _dt.timezone.utc)
    try:
        from zoneinfo import ZoneInfo
        t = t.astimezone(ZoneInfo('America/New_York'))
        return 'datos/temporada_pool.json en git (%s ET)' % t.strftime('%d/%m %I:%M %p')
    except Exception:                                    # noqa: BLE001
        return 'datos/temporada_pool.json en git (%s UTC)' % t.strftime('%d/%m %H:%M')

# El `#` no se calcula ni se arrastra: se numera al final, despues de
# ordenar.
#
# 🔴 Y `Rapero` SALIO DE `ARRASTRE` PARA ENTRAR ACA. Arrastrarlo hacia
# que la hoja conservara **la grafia vieja para siempre**: el nombre de
# la fila anterior ganaba sobre el resuelto. Medido el 23/09/2026, los
# dos pools quedaron con la misma gente escrita distinto —`MAKMA` en
# Temporada contra `Makma` en Competitivo— y cualquier cruce entre las
# dos hojas los contaba como personas distintas: `puedo_generar` daba
# «19 de 23» sobre 19 personas reales.
#
# ⚠️ Es un caso de la regla de este mismo archivo, al reves: `ARRASTRE`
# es para lo que NO se puede calcular, y el nombre **es la clave**, o
# sea lo mas calculable que hay.
APARTE = ('#', 'Rapero')

#: Las que se calculan **fuera** de `agregar()`, o sea que tienen dueño
#: aunque no aparezcan en sus filas.
#:
#: ⚠️ SIN ESTO, `sin_dueno()` MARCA `Rango` COMO HUERFANA y la escritura
#: se niega entera. Es correcto que pregunte: la guarda existe para que
#: una columna no se borre en silencio. Lo que hay que decirle es que
#: esta columna sí tiene quien la llene — `rangos_de()` — porque su
#: fuente es el Score y no el registro crudo.
CALCULADAS = ('Rango',)
ESCALA_COL = {'4-7': '4️⃣', '8-15': '8️⃣', '16+': '➕'}


def _kk(s):
    """🔑 LA CLAVE DE UNA PERSONA ES LA DE TODO EL SISTEMA: `nombres.clave()` (18/10/2026, Dlx: «¿por qué no en
    general?»). Era `NFKD` + letras y números, que no pliega la «ø» ni las letras de fantasía: «TöKīØ» y «TøKīØ🦠🧠» eran
    dos claves. ⚠️ Es la identidad del ranking: se cambió midiendo `canon()` sobre los 1.512 nombres reales (las llaves,
    el padrón, los alias y los organizadores) antes y después."""
    import nombres as _NB
    return _NB.clave(s)


def _norm(s):
    import unicodedata
    s = unicodedata.normalize('NFD', str(s or '').lower())
    return ''.join(c for c in s if unicodedata.category(c) != 'Mn').strip()


_ALIAS = None


def canon(quien):
    """El nombre real de esa persona, según el mapa de AKAs. O el mismo.

    🔴 EL MAPA DE 186 ALIAS SE CALCULABA Y NO LO LEIA NADIE. Medido el
    24/09/2026: `construir_pool_temporada`, `construir_pool_competitivo`,
    `padron`, `subir_web` y `subir_datos` lo mencionaban **cero** veces.
    `sheet/construir_akas.py` lo construía, `pendientes.py` lo miraba para
    avisar, y el camino que atribuye resultados a una persona lo ignoraba.

    Es *«el dato estaba y el pipeline lo tiraba»* otra vez, y el síntoma
    fue Makma: nueve filas del padrón son un alias de otra fila, así que
    **nueve personas se contaban dos veces**. Makma 🇻🇪 juntaba los 16.000
    puntos y Makmah 🇦🇷 tenía el Discord ID — la web mostraba al primero
    como #1 de FFA y `/card` le daba al segundo una tarjeta vacía. Hasta
    su `/foto` cayó en la mitad equivocada.

    ⚠️ VA EN `agregar()` Y NO EN CADA VITRINA. Es el embudo único: las
    cinco salen de este dict, así que canonizar acá mueve los puntos, los
    eventos, los podios, los servidores, los duelos y la racha de una vez.
    Puesto en una vitrina quedaría bien en ésa y mal en las otras cuatro.

    ⚠️ Y SE HACE ANTES DE ACUMULAR, no después. Sumar dos filas y después
    renombrar una deja dos entradas; la fusión tiene que pasar en la clave.
    """
    global _ALIAS
    if _ALIAS is None:
        _ALIAS = {}
        try:
            p = os.path.join(BASE, 'datos', 'akas.json')
            with io.open(p, encoding='utf-8') as f:
                _ak = json.load(f) or {}
            _ALIAS = {_kk(k): v for k, v in (_ak.get('alias') or {}).items() if _kk(k)}
            # 🚩 «dante🇦🇷» es Delux y «dante🇲🇽» es Dantemx (Dlx, 19/12/2026): ver `construir_akas.con_bandera()`
            _CON_BANDERA.clear()
            _CON_BANDERA.update({_kk(k): v for k, v in (_ak.get('por_bandera') or {}).items() if _kk(k)})
        except (OSError, ValueError):
            # ⚠️ SIN MAPA SE SIGUE, con los nombres crudos. Quedarse sin
            # vitrinas porque falta un json es peor que no fusionar.
            _ALIAS = {}
    # 🔴 SE SIGUE LA CADENA HASTA EL FINAL, no un solo salto.
    # `datos/akas.json` tiene `gekto -> geekto` y `geekto -> Presagio`,
    # así que con un salto único `canon('gekto')` daba **`geekto`**, que
    # es otro alias. Una fila escrita `gekto` y otra escrita `geekto`
    # terminaban en dos personas distintas de la vitrina siendo la
    # misma — el bug de Makma otra vez, un eslabón más adentro.
    #
    # ⚠️ `construir_akas.py` YA LO AVISA al construir el mapa
    # («⚠️ cadena: "gekto" -> "geekto" -> "Presagio"») y el aviso no
    # alcanzaba: quien lee el mapa tenía que saber seguirlo.
    #
    # ⚠️ CON TOPE, PORQUE UN CICLO CUELGA. `a -> b -> a` es un empate
    # declarado mal en la hoja, y ocho de los nueve «enlaces» de hoy
    # son `bna -> BNA`, que apunta a sí mismo con otra caja: eso para
    # solo porque se compara la clave normalizada, no el texto.
    vis, act = set(), _su_bandera(quien) or quien or ''
    for _ in range(8):
        k = _kk(act)
        if k in vis:
            break
        vis.add(k)
        sig = _ALIAS.get(k) or (_por_letras(act) if len(vis) == 1 else None)
        if not sig:
            break
        act = sig
    # si pasó por el mapa, la identidad está DECLARADA: ver `_grafia()`
    return _grafia(act or quien, declarado=(act or '') != (quien or ''))


_LETRAS = None
#: `{nombre: {país: persona}}` de los nombres que son de dos personas (`datos/akas.json`, `por_bandera`)
_CON_BANDERA = {}


def _su_bandera(nombre):
    """La persona de un nombre que es de DOS y que su única bandera separa («dante🇦🇷» -> Delux), o `None`."""
    m = _CON_BANDERA.get(_kk(nombre or '')) if _CON_BANDERA else None
    if not m:
        return None
    import letras
    cc = letras.pais(nombre)
    return m.get(next(iter(cc))) if len(cc) == 1 else None


def _por_letras(nombre):
    """🔤 «TOKIO» es TøKīØ y «MΛ𝕏IΞ» es MAXIE (Dlx, 19/12/2026: «estas personas son iguales»): la persona de la Lista, o de los
    AKAs, que se escribe igual en letras de siempre (`letras.py`), si es una sola y la bandera no dice otra cosa. `None` si el
    nombre ya es de alguien tal cual está escrito, o si no señala a nadie."""
    global _LETRAS
    if _LETRAS is None:
        _LETRAS = ({}, set())
        try:
            import construir_padron as PAD
            import letras
            gente = PAD.cargar()
            cc = {p['raw']: next(iter(letras.pais(p.get('full') or '')), '') for p in gente if p.get('raw')}
            pares = [(p['raw'], p['raw'], cc[p['raw']]) for p in gente if p.get('raw')]
            pares += [(a, b, cc.get(b, '')) for a, b in _ALIAS.items() if b in cc]
            _LETRAS = (letras.indice(pares), {_kk(p['raw']) for p in gente if p.get('raw')})
        except Exception:                                # noqa: BLE001 — sin la Lista, como antes
            pass
    if _kk(nombre) in _LETRAS[1]:
        return None
    import letras
    return letras.unico(nombre, _LETRAS[0])


def _clave_fila(n):
    """La identidad de un nombre, LA MISMA que usa el ranking: `canon()`.

    ⚠️ Y NO SOLO LETRAS Y NÚMEROS: con eso `Volk 🇲🇽` y `volk 🇨🇴` —dos
    desconocidos con banderas distintas, que el ranking mantiene
    separados— compartían la fila vieja y uno se llevaba la del otro. La
    fila anterior de cada uno tiene que buscarse con la misma identidad
    con que se agrupa.
    """
    return canon(str(n or '').strip())


_GRAFIA = None
#: los que no están en el padrón ni tienen alias: (clave, banderas) -> grafía
_DESCONOCIDOS = {}
#: claves que la hoja AKAs declara como dos personas que solo cambian de
#: bandera (`Zeta 🇨🇴` / `Zeta 🇲🇽`)
_POR_BANDERA = set()
#: una bandera es un PAR de indicadores regionales
_BANDERA2 = re.compile('[\U0001F1E6-\U0001F1FF]{2}')


def _grafia(nombre, declarado=False):
    """UNA sola forma de escribir a cada persona. La del padrón si está.

    🔴 EL RANKING AGRUPABA POR COMO ESTABA ESCRITO, NO POR QUIEN ERA.
    `canon()` devolvía el nombre tal cual cuando no era un alias, y
    `agregar()` usa ese texto como clave: `MAU KC` y `Mau Kc` eran dos
    claves y por lo tanto **dos personas**. Medido el 24/09/2026 sobre el
    pool que escribió el ciclo:

        MAU KC 5.250  +  Mau Kc 5.250   semifinalista en #350 y en #354
        Denik  5.250  +  DENIK  1.250
        RICARD 2.000  +  ricard 1.250
        Volk🇲🇽 5.250 +  volk🇨🇴 1.250

    Mau Kc tiene 10.500 en dos eventos y figuraba como dos de 5.250.

    ⚠️ LO DESTAPÓ UN ARREGLO, NO LO CAUSÓ. Hasta el 24/09 la
    canonización difusa contra las inscripciones (corte 0.66) juntaba
    estas variantes de casualidad —y de paso le cambiaba el nombre a
    gente que no era—. Sacada esa, quedó a la vista que la identidad
    dependía de las mayúsculas.

    🔴 LA BANDERA SEPARA A LOS DESCONOCIDOS, Y A NADIE MÁS. La primera
    versión de esto juntaba `volk🇨🇴` con `Volk🇲🇽` apoyada en la regla
    escrita —*la bandera en una llave es decoración*—, y Dlx la corrigió
    el mismo día: *«la bandera no siempre es decoración»*. Las dos cosas
    son ciertas en casos distintos:

      · alguien DEL PADRÓN, o con un alias declarado: la identidad ya
        está resuelta y la bandera es decoración. El mismo Hassan aparece
        como 🇪🇬, 🇮🇶 y 🇦🇴, y es uno.
      · alguien que el sistema NO conoce: no hay nada más que el nombre y
        la bandera, y dos banderas distintas pueden ser dos personas. Se
        juntan sólo si la bandera coincide —`MAU KC 🇨🇴` con `Mau Kc 🇨🇴`—.
        Si son la misma, se declara el alias y pasan al primer caso.

    ⚠️ LA DEL PADRÓN GANA porque es el AKA oficial: Dlx, 24/09/2026,
    *«esos nombres deberían ser los que aparecen en la lista de raperos
    del sheet operativo, ya que ese es su oficial AKA»*. Si no está en el
    padrón, la primera que aparece — y `Resultados` se lee siempre en el
    mismo orden, así que es siempre la misma.
    """
    global _GRAFIA
    if _GRAFIA is None:
        _GRAFIA = {}
        # los nombres que la hoja AKAs distingue SOLO por la bandera
        try:
            with io.open(os.path.join(BASE, 'datos', 'akas.json'),
                         encoding='utf-8') as f:
                for x in (json.load(f) or {}).get('no_confundir') or []:
                    if len(x) >= 2:
                        a, b = (_kk(str(v)) for v in x[:2])
                        if a and a == b:
                            _POR_BANDERA.add(a)
        except (OSError, ValueError):
            pass
        try:
            with io.open(os.path.join(BASE, 'datos', 'padron.json'),
                         encoding='utf-8') as f:
                for x in json.load(f) or []:
                    r = str(x.get('raw') or '').strip()
                    kk = _kk(r)
                    if kk and kk not in _GRAFIA:
                        _GRAFIA[kk] = r
        except (OSError, ValueError):
            # sin padrón se sigue: quedan las grafías de la primera vez
            pass
    kk = _kk(nombre or '')
    if not kk:
        return nombre
    # 🔴 SALVO QUE ESE NOMBRE ESTÉ DECLARADO COMO DOS PERSONAS QUE SÓLO
    # CAMBIAN DE BANDERA. La guía de Dlx (parte 5) tiene `Zeta 🇨🇴 ≠ Zeta
    # 🇲🇽`: con la clave de letras son la misma, así que aunque «Zeta» esté
    # en el padrón, ahí la bandera manda. Es la otra cara de su «la
    # bandera no siempre es decoración».
    if kk in _POR_BANDERA:
        fl = frozenset(_BANDERA2.findall(nombre or ''))
        return _DESCONOCIDOS.setdefault((kk, fl), nombre)
    if kk in _GRAFIA:
        return _GRAFIA[kk]
    if declarado:
        return _GRAFIA.setdefault(kk, nombre)
    fl = frozenset(_BANDERA2.findall(nombre or ''))
    return _DESCONOCIDOS.setdefault((kk, fl), nombre)


def _trolls():
    """`f(nombre) -> bool`: ¿es un nombre que no entra a ningún ranking?

    ⚠️ SI NO SE PUEDE SABER, NADIE ES TROLL: sacar gente del ranking por
    un archivo que no se pudo leer sería peor que dejar a un troll.
    """
    try:
        import decidir as _DEC
        fuera = _DEC.no_rankear()
        return lambda q: bool(fuera) and _DEC.norm(q) in fuera
    except Exception:                                    # noqa: BLE001
        return lambda q: False


#: los días que tiene alguien, desde su primer evento, para «volver a jugar»
VUELVE_DIAS = 14


def retencion(filas, ahora=None):
    """Quién vuelve a jugar un segundo evento, por semana de debut. Sin nombres.

    Dlx, 29/09/2026 (a la «tasa de segundo evento» del Deep Research): *«Va»*.
    La pre-temporada terminó con el 42 % jugando UNA sola vez: esto dice,
    cada semana, si eso se mueve.

    `filas` son las de `agregar.filas`: `(evento, servidor, instante UTC,
    rapero canónico, puntos)`, ya sin trolls. Vuelve quien juega otro evento
    **otro día** (en hora del este) dentro de `VUELVE_DIAS` de su primero:
    dos llaves la misma noche no es volver. La semana se nombra por su lunes
    en hora del este, y está `completa` cuando a todos sus debutantes ya se
    les cumplieron los 14 días; antes, `volvieron` es lo que va.

    ⚠️ SÓLO CONTEOS: el archivo va al repo público.
    """
    try:
        from zoneinfo import ZoneInfo
        et = ZoneInfo('America/New_York')
    except Exception:                                    # noqa: BLE001
        et = _dt.timezone(_dt.timedelta(hours=-4))
    ahora = ahora or _dt.datetime.now(_dt.timezone.utc)
    por = defaultdict(dict)                 # rapero -> {evento: instante}
    for num, _sv, t, quien, _pts in filas:
        if t is None or not quien:
            continue
        viejo = por[quien].get(num)
        if viejo is None or t < viejo:
            por[quien][num] = t
    semanas = defaultdict(lambda: [0, 0])
    un_evento = diez = 0
    for evs in por.values():
        ts = sorted(evs.values())
        un_evento += len(ts) == 1
        diez += len(ts) >= 10
        t1 = ts[0]
        d1 = t1.astimezone(et).date()
        lunes = d1 - _dt.timedelta(days=d1.weekday())
        c = semanas[lunes]
        c[0] += 1
        c[1] += any(t.astimezone(et).date() > d1
                    and t - t1 <= _dt.timedelta(days=VUELVE_DIAS) for t in ts[1:])
    hoy = ahora.astimezone(et).date()
    return {
        'v': 1, 'cuando': ahora.astimezone(_dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'definicion': 'jugó otro evento, otro día, dentro de los %d días de su primero' % VUELVE_DIAS,
        'jugadores': len(por), 'un_evento': un_evento, 'diez_o_mas': diez,
        'cohortes': [{'semana': l.isoformat(), 'nuevos': c[0], 'volvieron': c[1],
                      'completa': hoy > l + _dt.timedelta(days=6 + VUELVE_DIAS)}
                     for l, c in sorted(semanas.items())],
    }


#: cuántos días sin jugar hacen a alguien «enfriado» (jugó 2 o más eventos y no volvió): tres semanas, porque la Liga
#: juega varios eventos por semana y quien falta una semana puede estar de viaje
ENFRIA_DIAS = 21


def primerizos(filas, ahora=None, duelos=None):
    """🔁 Quién jugó UNA sola vez y quién se enfrió, CON NOMBRE, para la lista del Dashboard.

    El research del Dashboard (25/10/2026, Dlx: *«arranco con todo lo demás»*): el número de la vuelta no dice a
    quién mirar; una lista sí (TopDeck la llama «oportunidad de retención»). Mismas `filas` que `retencion()`.

    `una`: `[nombre, servidor de su evento, día del evento]`, lo más nuevo primero (a quien debutó ayer todavía se lo
    puede traer). `frio`: `[nombre, servidor del último, primer día, último día, eventos]`, quien más jugó primero.
    `hist`: cuántos jugaron 1, 2… 9 y 10 o más eventos (la barra «1» es el 42 %).

    ⚠️ CON NOMBRES: va a `.cache/` (no se commitea) y de ahí al objeto (`bot/primerizos.py`), NUNCA al repo público.
    """
    try:
        from zoneinfo import ZoneInfo
        et = ZoneInfo('America/New_York')
    except Exception:                                    # noqa: BLE001
        et = _dt.timezone(_dt.timedelta(hours=-4))
    ahora = ahora or _dt.datetime.now(_dt.timezone.utc)
    hoy = ahora.astimezone(et).date()
    por = defaultdict(dict)                 # rapero -> {evento: (instante, servidor)}
    for num, sv, t, quien, _pts in filas:
        if t is None or not quien:
            continue
        viejo = por[quien].get(num)
        if viejo is None or t < viejo[0]:
            por[quien][num] = (t, sv or '')
    una, frio, hist = [], [], defaultdict(int)
    # 🏟️ de qué servidor viene cada uno (el de su debut) y si volvió en 14 días: sólo los debuts que ya cumplieron los 14
    # días, para que el número no baje solo por la gente recién llegada
    origen = defaultdict(lambda: [0, 0])
    for quien, evs in por.items():
        xs = sorted(evs.values(), key=lambda x: x[0])
        hist[min(len(xs), 10)] += 1
        t1 = xs[0][0]
        if xs[0][1] and (ahora - t1).days >= VUELVE_DIAS:
            o = origen[xs[0][1]]
            o[0] += 1
            o[1] += any(x[0].astimezone(et).date() > t1.astimezone(et).date() and x[0] - t1 <= _dt.timedelta(days=VUELVE_DIAS)
                        for x in xs[1:])
        d1, du = xs[0][0].astimezone(et).date(), xs[-1][0].astimezone(et).date()
        if len(xs) == 1:
            una.append([quien, xs[0][1], d1.isoformat()])
        elif (hoy - du).days >= ENFRIA_DIAS:
            frio.append([quien, xs[-1][1], d1.isoformat(), du.isoformat(), len(xs)])
    una.sort(key=lambda f: f[2], reverse=True)
    frio.sort(key=lambda f: (-f[4], f[3]))
    embudo = _embudo(por, duelos or [], ahora, et)
    # 📅 los días en que jugó cada uno (hora del este): con esto `bot/primerizos.py` mide si los avisados volvieron más
    # que los que no. ⚠️ Se queda en `.cache/`: no viaja al objeto
    jugo = {q: sorted({x[0].astimezone(et).date().isoformat() for x in evs.values()}) for q, evs in por.items()}
    return {'v': 1, 'cuando': ahora.astimezone(_dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
            'enfria_dias': ENFRIA_DIAS, 'jugadores': len(por), 'hist': {str(k): v for k, v in sorted(hist.items())},
            'n_una': len(una), 'n_frio': len(frio), 'una': una[:500], 'frio': frio[:250],
            'por_sv': {sv: o for sv, o in sorted(origen.items())}, 'embudo': embudo, 'jugo': jugo}


def _embudo(por, duelos, ahora, et):
    """🔁 EL EMBUDO DEL PRIMERIZO (25/10/2026, el research: «muestra en personas dónde muerden las cuatro victorias
    seguidas»). De los que debutaron hace 14 días o más —fuera de la semana del arranque, donde «debuta» todo el que ya
    jugaba—: cuántos ganaron al menos una batalla en su debut, cuántos volvieron (otro evento, otro día, en 14 días) y
    cuántos llegaron a 3 y a 5 eventos. Y la vuelta según cómo les fue: ganó alguna o no; y su primera batalla —la ganó,
    la perdió con uno de los fuertes (el cuarto de arriba en eventos jugados en la temporada: quien ya sabe competir) o con otro—.

    `[n, volvieron]` en cada corte. Sin duelos de su debut (un evento por equipos, o la llave sin batallas), cae en
    `sin_duelos`. Sólo conteos."""
    debut = {}
    for q, evs in por.items():
        xs = sorted(evs.items(), key=lambda kv: kv[1][0])
        debut[q] = (xs[0][0], xs[0][1][0], [x[1][0] for x in xs])
    if not debut:
        return None
    arranque = min(v[1] for v in debut.values()).astimezone(et).date()
    arranque -= _dt.timedelta(days=arranque.weekday())
    # los fuertes: el cuarto de arriba en eventos jugados (proxy de quién ya sabe competir; los puntos no llegan acá)
    evs_n = sorted((len(v[2]) for v in debut.values()), reverse=True)
    corte = evs_n[max(0, len(evs_n) // 4 - 1)] if evs_n else 0
    fuerte = {q for q, v in debut.items() if len(v[2]) >= max(2, corte)}
    por_ev = defaultdict(list)
    for num, a, b, gan in duelos:
        por_ev[num].append((a, b, gan))
    e = {'n': 0, 'gano': 0, 'volvio': 0, 'tres': 0, 'cinco': 0, 'si_gano': [0, 0], 'no_gano': [0, 0],
         'paso': [0, 0], 'cayo_fuerte': [0, 0], 'cayo_otro': [0, 0], 'sin_duelos': [0, 0], 'corte_fuerte': corte}
    for q, (num, t1, ts) in debut.items():
        d1 = t1.astimezone(et).date()
        if (ahora - t1).days < VUELVE_DIAS or d1 - _dt.timedelta(days=d1.weekday()) == arranque:
            continue
        volvio = any(t.astimezone(et).date() > d1 and t - t1 <= _dt.timedelta(days=VUELVE_DIAS) for t in ts[1:])
        mios = [x for x in por_ev.get(num, []) if q in (x[0], x[1])]
        gano = any(x[2] == q for x in mios)
        e['n'] += 1
        e['volvio'] += volvio
        e['tres'] += len(ts) >= 3
        e['cinco'] += len(ts) >= 5
        e['gano'] += gano
        # ⚠️ «GANÓ O NO» SÓLO ENTRE LOS QUE TIENEN DUELOS LEÍDOS (25/10/2026): con datos reales, 141 de 235 debutaron en
        # eventos sin batallas leídas (por equipos, o la llave sin cruces) y caían en «no ganó», mezclando «perdió» con
        # «no se sabe». Van aparte, en `sin_duelos`
        if mios:
            c = e['si_gano'] if gano else e['no_gano']
            c[0] += 1
            c[1] += volvio
        if not mios:
            k = 'sin_duelos'
        elif mios[0][2] == q:
            k = 'paso'
        else:
            k = 'cayo_fuerte' if (mios[0][1] if mios[0][0] == q else mios[0][0]) in fuerte else 'cayo_otro'
        e[k][0] += 1
        e[k][1] += volvio
    return e


#: donde la deja para `bot/primerizos.py` (`.cache/`: tiene nombres y no se commitea)
PRIMERIZOS = os.path.join(BASE, '.cache', 'primerizos.json')


#: donde la deja para `pipeline._estado_final`, que la mete en
#: `datos/estado_escuchar.json`. En `.cache/` (no se commitea) para no tener
#: el mismo dato en dos archivos del repo.
RETENCION = os.path.join(BASE, '.cache', 'retencion.json')


def escribir_retencion(filas, duelos=None):
    """Quién vuelve a jugar, en `RETENCION`, para el mapa en vivo."""
    try:
        r = retencion(filas)
        os.makedirs(os.path.dirname(RETENCION), exist_ok=True)
        with io.open(RETENCION, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(r, f, ensure_ascii=False, indent=1)
        ult = [c for c in r['cohortes'] if c['completa']]
        # 🔁 y quiénes son, con nombre: para la lista del Dashboard (ver `primerizos()`)
        with io.open(PRIMERIZOS, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(primerizos(filas, duelos=duelos), f, ensure_ascii=False)
        print('   🗺️ quién vuelve a jugar: %d jugadores, %d con un solo evento%s'
              % (r['jugadores'], r['un_evento'],
                 (' · semana del %s: volvieron %d de %d' % (ult[-1]['semana'], ult[-1]['volvieron'], ult[-1]['nuevos']))
                 if ult else ''))
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude medir quién vuelve a jugar: %s' % str(e)[:100])


def duelos_de_ligas():
    """🏟️ Los duelos de las LIGAS de los servidores (`bot/ligas.py`), para `agregar(duelos_extra=…)`:
    `[(instante, a, b, ganador)]` de esta temporada, con los nombres pasados por el padrón. `[]` si no se puede leer.

    Dlx, 12/10/2026: *«1. A»* —las batallas de liga cuentan como DUELOS (el Ranking Duelos y el Win%) y el Score no—.
    Por eso entran sólo a esto: `competitivo.py` lee `Resultados` y no los ve.

    🪞 EL PADRÓN SE APLICA ADENTRO DE `ligas.duelos()` (`r=`) Y NO ACÁ, porque recién con los nombres de la Lista se ve
    que una batalla es de alguien contra sí mismo, y ahí se saca (`ligas.contra_si()`). «CRIZJ vs PIPAS» (FMS Perú, J3,
    13/10): con el alias Pipas → CrisZJ eran dos duelos jugados y uno ganado de CrisZJ contra CrisZJ (la auditoría de los
    lectores, punto 19, 19/11/2026)."""
    try:
        _b = os.path.join(BASE, 'bot')
        if _b not in sys.path:
            sys.path.insert(0, _b)
        import ligas as _LI
        import motor as _MO
        from comun import temporada as _T
        desde = str(getattr(_T, 'INICIO', '') or '')[:10]
        r, _n = _MO._resolvedor()
        # 🏁 y hasta el cierre de la temporada: una batalla de liga de enero no es un duelo de la T1
        return _LI.duelos(desde + 'T00:00:00Z' if desde else None, r=r, hasta=_T.fin())
    except Exception as e:                                # noqa: BLE001
        print('   ⚠️ sin los duelos de las ligas (%s)' % str(e)[:80])
        return []


def _faltas_marcadas():
    """`[(evento, nombre)]`: quienes se anotaron y no fueron, marcados por el organizador (`bot/no_vino.py`). Sin eso, nadie."""
    if _FALTAS[0] is None:
        try:
            _b = os.path.join(BASE, 'bot')
            if _b not in sys.path:
                sys.path.append(_b)
            import no_vino as _NV
            _FALTAS[0] = _NV.faltas()
        except Exception as e:                           # noqa: BLE001  nunca frena el ranking
            print('  ⚠️ sin las faltas marcadas: %r' % e)
            _FALTAS[0] = []
    return _FALTAS[0]


_FALTAS = [None]


def agregar(filas_res, filas_uno, instantes=None, factor=None, duelos_extra=None, faltas=None):
    """Las filas crudas -> {rapero: {columna: valor}}.

    `factor(servidor, instante, evento, rapero) -> multiplicador` multiplica
    los puntos de cada fila: el multiplicador de la semana, el evento dorado
    y «Volvé». SÓLO los pide la Temporada (`agregar_temporada()`); sin
    `factor`, los puntos crudos —que es lo que ve el Competitivo—.

    Deja en `agregar.filas` cada fila como `(evento, servidor, instante,
    rapero, puntos crudos)`: de ahí salen «Volvé», el Pasaporte y la
    Asistencia, que miran a cada persona a lo largo de la semana.

    `instantes` es `{número de evento: ms}` —cuándo se publicó su llave—;
    sin pasarlo se lee de `datos/llaves_t1.json`. Ver `llaves_web.orden()`.

    ⚠️ TOMA FILAS, NO LEE LA PLANILLA. Asi se puede probar con una llave
    inventada sin tocar el Sheet, que es como se verifico con `--probar`
    mientras `Resultados` esta vacia.

    `filas_res` son las 11 columnas de `Resultados` y `filas_uno` las 9
    de `1v1`, en el orden de la hoja.

    🔴 Y CANONIZA LOS NOMBRES CONTRA EL MAPA DE AKAs. Ver `canon()`: sin
    eso, nueve personas se cuentan dos veces.
    """
    import llaves_web as LW
    if instantes is None:
        try:
            instantes = LW.instantes()
        except Exception:                                # noqa: BLE001
            instantes = {}

    def cuando(n, fecha):
        return LW.orden(instantes.get(n), fecha, n)

    d = defaultdict(lambda: defaultdict(int))
    filas_ev = []
    evs = defaultdict(set)
    sv_ev, fecha_ev = {}, {}             # num -> servidor y fecha del evento
    ultimo = defaultdict(list)          # (num, fecha, puesto) por persona
    jugo = defaultdict(list)            # (orden, num, puesto) por persona
    tamano = {}                         # num -> la primera ronda de su llave
    es_troll = _trolls()
    for f in filas_res:
        f = list(f) + [''] * 11
        num, sv, esc, quien = str(f[0]).strip(), str(f[2]).strip(), \
            str(f[3]).strip(), str(f[4]).strip()
        if not quien:
            continue
        quien = canon(quien)
        # 🔴 LOS TROLL NO ENTRAN A NINGUNA VITRINA. Ver `decidir.no_rankear()`.
        if es_troll(quien):
            continue
        pos = _norm(f[6])
        try:
            pts = int(float(str(f[7]).replace(',', '') or 0))
        except ValueError:
            pts = 0
        # ✋ UN AJUSTE A MANO SON PUNTOS Y NADA MÁS (`sheet/ajustes_mano.py`, Dlx 01/12/2026): ni un evento jugado (`Ev`),
        # ni puesto, ni escala, ni servidor, ni racha, ni «Volvé» (`agregar.filas`). Y sin el multiplicador de la semana:
        # lo que Dlx escribió es lo que se suma
        if _AJ.es_ajuste(f):
            d[quien]['Puntos'] += pts
            d[quien]['Ev'] += 0
            continue
        try:
            _num = int(float(num or 0))
        except ValueError:
            _num = 0
        _ms = instantes.get(_num) or LW.ms_de_fecha(str(f[1]).strip())
        _t = _dt.datetime.fromtimestamp(_ms / 1000, _dt.timezone.utc) if _ms else None
        filas_ev.append((_num, sv, _t, quien, pts))
        # 🔑 LO DE LA SEMANA —el multiplicador, el evento dorado y «Volvé»—,
        # sólo si lo piden: ver `agregar_temporada()`
        if factor:
            pts = int(round(pts * factor(sv, _t, _num, quien)))
        r = d[quien]
        r['Puntos'] += pts
        evs[quien].add(num)
        if pos in POS:
            r[POS[pos]] += 1
        if esc in ESCALA_COL:
            r[ESCALA_COL[esc]] += 1
        if sv in SERVIDORES:
            r[sv] += 1
        try:
            _n = int(float(num or 0))
        except ValueError:
            _n = 0
        ultimo[quien].append((_n, str(f[1]).strip(), POS.get(pos, '')))
        sv_ev.setdefault(_n, sv)
        fecha_ev.setdefault(_n, str(f[1]).strip())
        jugo[quien].append((cuando(_n, f[1]), _n, pos))
        if pos in LLEGO:
            tamano[_n] = max(tamano.get(_n, 0), LLEGO[pos])

    # 🔴 LA RACHA SON EVENTOS, NO DUELOS. Hasta el 25/09/2026 la `🔥` era
    # «duelos 1v1 ganados seguidos», y el hub se contradecía: la tarjeta de
    # Hassan decía «RACHA DE 8» —ocho duelos— y los récords del Inicio
    # daban a Makmah, porque ahí se descartaba a quien tuviera una racha
    # más larga que sus eventos (8 > 6). Dlx lo definió: eventos seguidos
    # llegando a semifinal o a la final según la llave. Ver `_umbral()`.
    #
    # ⚠️ LA RACHA SE CALCULA MÁS ABAJO, junto al servidor de cada uno.

    # ⚠️ `Ev` SON EVENTOS DISTINTOS, NO FILAS. Una persona tiene una fila
    # por evento, pero si alguna vez entra dos veces —un reproceso a medias,
    # un equipo contado aparte— contar filas la infla sin avisar.
    for quien, s in evs.items():
        d[quien]['Ev'] = len(s)

    # 🔴 `Último Resultado` SE PUEDE CALCULAR, Y `DE_DONDE` DECIA QUE NO.
    # Estaba anotado como *«pide que la Fecha sea ordenable y hoy es
    # 28/04 sin año»*, o sea marcado como imposible por el mismo motivo
    # que la racha... y la racha **ya se resolvió** ordenando por
    # `Evento #`, que es monótono. La conclusión no se actualizó con el
    # hallazgo: quedó una columna dada por perdida teniendo la respuesta
    # tres funciones más arriba.
    #
    # ⚠️ Se muestra la fecha igual —`(22/09)・🥇`— porque es lo que la
    # persona quiere leer; lo que NO se usa es para ordenar.
    for quien, filas in ultimo.items():
        n, fecha, pos = max(filas, key=lambda x: cuando(x[0], x[1]))
        d[quien]['Último Resultado'] = ('(%s)・%s' % (fecha, pos) if pos
                                        else '(%s)' % fecha)

    # el servidor es aquel donde jugo mas, igual que en el pool.
    # ⚠️ Y EL EMPATE, IGUAL QUE EN EL POOL: gana el orden de `SERVIDORES`.
    # Era `max(vistos)` sobre (eventos, servidor), que desempata por ORDEN
    # ALFABÉTICO: con un evento en FFA y otro en SR el Sheet decía SR y la
    # carta —`construir_pool_temporada`, `max(SERVIDORES, …)`— FFA. No se
    # veía hasta el 27/09/2026, cuando entró el primer evento de Snake Rap.
    for quien, r in d.items():
        r['Sv'] = (max(SERVIDORES, key=lambda s: r.get(s, 0))
                   if any(r.get(s, 0) for s in SERVIDORES) else '')

    # 🔑 LA RACHA: los eventos que JUGÓ, en el orden en que se jugaron.
    #
    # 🔴 «FALTAR CORTA» SE PROBÓ Y SE SACÓ EL MISMO DÍA. Dlx, 25/09/2026, a
    # «faltar a un evento, ¿corta la racha?»: *«sí creo»*; lo apliqué a los
    # eventos del servidor de cada uno y a las 6:30 AM ET aclaró: *«creo que
    # es algo muy complicado de aplicar, entonces mejor no. A lo que me
    # refería era de que si un usuario SE INSCRIBE a un evento pero luego
    # no va, a eso se le quita racha»*.
    #
    # 🚫 Y ESO LO MARCA EL ORGANIZADOR DESDE EL 22/12/2026 (`bot/no_vino.py`):
    # con las inscripciones solas se castigaba a quien quedó afuera. Entra
    # como un evento al que no llegó, en su lugar por fecha. Sólo a quien ya
    # tiene historia, y nunca si sí está en los resultados de ese evento.
    for n, nombre in (_faltas_marcadas() if faltas is None else faltas):
        q = canon(nombre)
        if q in jugo and n in fecha_ev and all(x[1] != n for x in jugo[q]):
            jugo[q].append((cuando(n, fecha_ev[n]), n, 'No vino'))
    for quien, lista in jugo.items():
        oks = [LLEGO.get(pos, 999) <= _umbral(tamano.get(n, 0))
               for _k, n, pos in sorted(lista)]
        d[quien]['🔥'] = _racha(oks)

    # los duelos
    #
    # 🔴 EL ORDEN SALE DEL `Evento #`, NO DE LA `Fecha`, y esto no es un
    # atajo: la fecha de la hoja es `28/04` **sin año**, asi que con dos
    # temporadas encima «el duelo anterior» deja de estar definido. El
    # numero de evento es monotono —`Config!B27 + 1`— y dentro de un
    # evento el orden de la hoja ya es el de la llave, porque
    # `resultados._filas_uno()` las escribe ronda por ronda y
    # `resultados.reescribir()` conserva ese orden.
    #
    # ⚠️ El docstring de `DE_DONDE` decia «por fecha» y la fecha es justo
    # el campo que no se puede ordenar. Ordenar por lo que no ordena no
    # falla: da una racha plausible y equivocada.
    g, j = defaultdict(int), defaultdict(int)
    hist = defaultdict(list)
    # 🔁 y los duelos de las llaves, en el orden de la llave, con su evento: para el embudo del primerizo
    # (`primerizos()`: ¿ganó alguna en su debut?, ¿con quién cayó?). Los de las ligas no: no son un debut
    duelos_ev = []
    orden = []
    for i, f in enumerate(filas_uno):
        f = list(f) + [''] * 9
        try:
            num = int(float(str(f[0]).strip() or 0))
        except ValueError:
            num = 0
        orden.append((cuando(num, f[1]), i, f))
    # 🏟️ Y LOS DE LAS LIGAS (`duelos_de_ligas()`, Dlx 12/10/2026: «1. A»), en su lugar en el tiempo. ⚠️ Sólo cuentan
    # para quien ya juega en la Liga —tiene fila—: una liga no da de alta a nadie en las vitrinas
    liga = set()
    for k, (ti, a, b, gan) in enumerate(duelos_extra or []):
        orden.append(((ti.timestamp() * 1000, 0), len(filas_uno) + k, ['', '', '', '', a, b, gan]))
        liga.add(len(filas_uno) + k)
    for _num, _i, f in sorted(orden, key=lambda x: (x[0], x[1])):
        a, b, gan = str(f[4]).strip(), str(f[5]).strip(), str(f[6]).strip()
        if not (a and b and gan):
            continue
        # ⚠️ LOS TRES, INCLUIDO EL GANADOR. Si `a` se canoniza y `gan` no,
        # `x == gan` da False y la persona pierde un duelo que ganó — un
        # Win% plausible y equivocado, que no falla en ningún lado.
        a, b, gan = canon(a), canon(b), canon(gan)
        if _i not in liga:
            try:
                duelos_ev.append((int(float(str(f[0]).strip() or 0)), a, b, gan))
            except ValueError:
                pass
        # ⚠️ EL TROLL SALE, SU RIVAL NO: el que le ganó conserva el duelo
        # ganado y el que le perdió, el perdido. Sólo no se le cuentan al
        # troll, que no tiene fila.
        for x in (a, b):
            if es_troll(x) or (_i in liga and x not in d):
                continue
            j[x] += 1
            hist[x].append(x == gan)
        if not es_troll(gan) and not (_i in liga and gan not in d):
            g[gan] += 1
    # 🔑 SIN WIN% HASTA LOS 10 EVENTOS (Dlx, 07/10/2026: *«asegurate de que nadie pueda tener un win rate hasta que
    # tenga 10 eventos»*). El mismo piso que el Competitivo —`comun/requisitos.py`, no un 10 escrito acá—: con dos
    # eventos un 100 % no dice nada. Los duelos (`_duelos`, ganados y jugados) siguen: eso no es un porcentaje
    try:
        from comun import requisitos as _RQ
        piso_wr = _RQ.minimo('competitivo', 'ev') or 10
    except Exception:                                    # noqa: BLE001
        piso_wr = 10
    for quien in set(list(j) + list(d)):
        if j.get(quien):
            if (d[quien].get('Ev') or 0) >= piso_wr:
                d[quien]['Win%'] = '%.1f%%' % (100.0 * g.get(quien, 0) / j[quien])
            d[quien]['_duelos'] = '%d/%d' % (g.get(quien, 0), j[quien])
            # la de duelos sigue existiendo para su propia vitrina
            d[quien]['_racha_duelos'] = _racha(hist[quien])
            # ⚠️ Y LOS DOS NUMEROS SUELTOS, que es lo que el `Ranking
            # Duelos` ordena. `_duelos` es texto —`12/18`— y una vitrina
            # que ordena por texto pone «9/10» arriba de «12/18».
            d[quien]['_dg'] = g.get(quien, 0)
            d[quien]['_dj'] = j[quien]
            d[quien]['_dp'] = j[quien] - g.get(quien, 0)
    agregar.filas = filas_ev
    agregar.duelos = duelos_ev
    return {k: dict(v) for k, v in d.items()}


def _racha(gano):
    """`actual/máxima` a partir de la lista de duelos en orden.

    ⚠️ ES TEXTO Y NO UN NUMERO, a proposito: `CLAUDE.md` lo tiene
    anotado como trampa del Sheet —*«la columna 🔥 guarda texto
    actual/maxima; si se lee como numero, todos los TAG de racha
    desaparecen»*—. Devolver `3` en vez de `3/7` rompe la carta sin
    romper la hoja.
    """
    act = mejor = 0
    for ok in gano:
        act = act + 1 if ok else 0
        mejor = max(mejor, act)
    return '%d/%d' % (act, mejor)


def sin_dueno(cab, ag, viejo=None):
    """Las columnas de la cabecera que nadie llena. [] si todas tienen.

    🔴 CON `viejo`, SOLO CUENTAN LAS QUE HOY TIENEN ALGO PUESTO, y sin ese
    matiz esta guarda no dejaba escribir NUNCA. Medido el 22/09/2026 con
    el primer evento de la T1 cargado: 15 columnas «sin dueño», y seis de
    ellas son **los otros servidores** —TWR, TFC, SR, FTN, URBF, FRZ—. Un
    evento de FFA no le da dueño a la columna de TWR, asi que esperar a
    que las siete lo tengan es esperar a que haya pasado un evento en
    cada servidor: media temporada con la vitrina en blanco.

    ⚠️ LA GUARDA EXISTE PARA NO BORRAR DATOS, no para exigir datos. Si la
    columna esta vacia hoy, escribirla vacia no borra nada. `viejo` son
    las filas **con nombre**, y eso importa: la hoja tiene 135 valores
    sueltos en la columna `DRA` sobre filas **sin rapero** —restos del
    reset—, y un numero que no es de nadie no es un dato que se pueda
    perder. Dejarlos seria peor: en cuanto entren los nombres de la T1,
    esos numeros se alinean al lado de gente a la que no pertenecen.

    🔴 ESTE ES EL CHEQUEO QUE FALTABA Y EL BUG QUE ENCONTRO. `DE_DONDE`
    prometia `🔥` —*«1v1: racha actual/máxima»*— y `agregar()` **no la
    calculaba**; tampoco estaba en `ARRASTRE`. O sea que la primera
    escritura habria borrado la racha de todo el mundo, y la carta se
    habria quedado sin su TAG de racha, sin un solo error en ningun
    lado: la hoja acepta un blanco igual que un numero.

    ⚠️ SE PREGUNTA CONTRA LOS DATOS DE VERDAD, no contra `DE_DONDE`. La
    version obvia era cruzar la cabecera con el diccionario de
    documentacion, y eso es justo lo que fallaba: `DE_DONDE` **decia**
    que `🔥` salia del registro crudo. Lo que importa no es lo que el
    modulo promete sino lo que sus filas traen puestas.

    ⚠️ Y SE MIRA LA UNION DE TODAS LAS PERSONAS, no una. Nadie tiene
    todas las columnas —quien nunca hizo podio no tiene `🥇`— asi que
    preguntar fila por fila marcaria media tabla. Una columna tiene
    dueño si **alguien** la trae.
    """
    traidas = set()
    for v in (ag or {}).values():
        traidas.update(k for k in v if not str(k).startswith('_'))
    cand = [c for c in cab
            if c and cod(c) not in traidas and c not in ARRASTRE
            and c not in APARTE and c not in CALCULADAS]
    if viejo is None:
        # sin la hoja de hoy no se puede saber si hay algo que perder, y
        # entonces se contesta lo estricto: es el lado seguro
        return cand
    icol = {c: i for i, c in enumerate(cab)}
    con_datos = set()
    for f in viejo.values():
        for c in cand:
            i = icol.get(c)
            if i is not None and i < len(f) and str(f[i]).strip():
                con_datos.add(c)
    return [c for c in cand if c in con_datos]


def _leer(sid, rng):
    """Lee un rango. **Reintenta si Google pide esperar.**

    🔴 SIN EL REINTENTO, UN 429 TUMBA EL PASO ENTERO. Pasó el
    23/09/2026: `cabecera_oficial()` pidió `Ranking Temporada!A1:AA1`,
    Google contestó `429 Too Many Requests` y `rankings.py --escribir`
    murió con un Traceback — o sea que la vitrina principal **no se
    recalculó** esa corrida, con `Resultados` ya actualizado. Salió un
    ciclo «success» con la portada vieja.

    ⚠️ UN 429 ES «ESPERÁ», NO «ESTÁ MAL». La cuota de lectura son 60 por
    minuto y por usuario; el ciclo las gasta de a ráfagas. `reintentar`
    ya existía y lo usaban los tres builders — este camino no, y es el
    que más lee desde que las cinco vitrinas se visten.
    """
    from reintentar import leer as _reint

    def _pedir():
        import requests
        from escribir import token
        r = requests.get('https://sheets.googleapis.com/v4/spreadsheets'
                         '/%s/values/%s' % (sid, requests.utils.quote(rng)),
                         headers={'Authorization': 'Bearer ' + token()},
                         timeout=90)
        r.raise_for_status()
        return r.json().get('values', [])
    # ⚠️ EL `lambda` ENVUELVE LA LLAMADA ENTERA, no su resultado. Es el
    # error que este repo ya se comió: `_reint(sh.worksheet('X').get)`
    # evalúa `worksheet(...)` —que también pega a la API— **antes** de
    # entrar al reintento.
    return _reint(_pedir)


#: lo que identifica la cabecera de cada vitrina. Ver `fila_cabecera()`.
MARCAS = {
    'Ranking Temporada': ('Rapero', 'Puntos'),
    'Ranking Competitivo': ('Rapero', 'Score'),
    'Ranking Podios': ('Rapero', 'Pts Podio'),
    'Ranking Duelos': ('Rapero', 'Ganados'),
    'Ranking Mundial': ('País', 'Puntos'),
}
_CACHE_FILA = {}


def _sin_sheet(hoja):
    """🏆 ¿Esta vitrina ya no vive en el Sheet? (etapa 5b: `espejo_t1.SIN_SHEET`)"""
    try:
        import espejo_t1 as _EJ
        return hoja in _EJ.SIN_SHEET
    except Exception:                                    # noqa: BLE001
        return False


def _leer_vitrina(hoja, rng):
    """`_leer(OFICIAL, '<hoja>!<rng>')`, o lo mismo desde su archivo si la vitrina ya no vive en el Sheet (etapa
    5b): `espejo_t1.valores_de()` contesta como la API. Sin archivo, frena."""
    if _sin_sheet(hoja):
        import espejo_t1 as _EJ
        g = _EJ.grilla(hoja)
        if g is None:
            _EJ.sin_archivo(hoja)
        return _EJ.valores_de(g, '%s!%s' % (hoja, rng))
    return _leer(OFICIAL, '%s!%s' % (hoja, rng))


def fila_cabecera(hoja, refresco=False):
    """En qué fila está la cabecera de esa hoja, buscándola. 1-based.

    🔴 ESTABA CLAVADA EN `FILA_CAB = 16`, Y ESO REVENTO EN EL MISMO
    MODULO QUE MOVIO LA CABECERA. Medido el 22/09/2026: se rehizo
    `Ranking Temporada` con la cabecera en la fila 1 y el escritor
    siguio leyendo la 16 —vacia—, asi que `cab` salia vacia, cada fila
    salia `[]` y el relleno murio con `IndexError`.

    ⚠️ ES LA MISMA LECCION QUE ESTE MISMO CAMBIO LE APLICO A LOS DOS
    BUILDERS quince minutos antes: un numero de fila describe el DISEÑO
    de la hoja, no el dato. Tenerlo escrito obliga a acordarse de
    cambiarlo en cada lector, y el que se olvida **no falla igual**:
    el builder levanta `ValueError` y esto devolvia una tabla vacia.

    ⚠️ Y SE CACHEA POR CORRIDA, porque `tabla_nueva()` la pide varias
    veces y cada una es una lectura de la API.
    """
    # 🏆 la que ya no vive en el Sheet tiene la cabecera en la 1 de su archivo, siempre: no se lee nada (etapa 5b)
    if _sin_sheet(hoja):
        return 1
    if not refresco and hoja in _CACHE_FILA:
        return _CACHE_FILA[hoja]
    marcas = MARCAS.get(hoja) or ('Rapero',)
    v = _leer(OFICIAL, '%s!A1:%s40' % (hoja, HASTA))
    for i, f in enumerate(v, 1):
        h = [str(c).strip() for c in f]
        if all(m in h for m in marcas):
            _CACHE_FILA[hoja] = i
            return i
    # no se encontro: se contesta la de siempre y quien lea vera vacio
    _CACHE_FILA[hoja] = FILA_CAB if hoja == HOJA else 1
    return _CACHE_FILA[hoja]


def cabecera_oficial(hoja=None, fila=None):
    """La cabecera de esa hoja, tal cual está. Por defecto, la de Temporada.

    ⚠️ TOMA HOJA Y FILA porque cada vitrina tiene la suya en un renglón
    distinto —16, 12, 11— y las nuevas nacen en la 1. Leerla en vez de
    escribirla es lo que permite agregar una columna a la hoja y que el
    escritor la llene sin tocar código.
    """
    hoja = hoja or HOJA
    # 🏆 la que ya no vive en el Sheet: la de su archivo (etapa 5b)
    if _sin_sheet(hoja):
        import espejo_t1 as _EJ
        d = _EJ.leer(hoja)
        if d is None:
            _EJ.sin_archivo(hoja)
        return [str(c).strip() for c in d.get('cabecera') or []]
    # ⚠️ SE BUSCA, no se asume la 16. Ver `fila_cabecera()`.
    fila = fila_cabecera(hoja) if fila is None else fila
    v = _leer(OFICIAL, '%s!A%d:%s%d' % (hoja, fila, HASTA, fila))
    return [str(c).strip() for c in (v[0] if v else [])]


def columnas_que_faltan(cab, nueva=None):
    """Las columnas de `CAB_TEMPORADA` que le faltan AL FINAL a la cabecera `cab` de la hoja, o `[]`.

    🔴 LA CABECERA DE LA HOJA NO CRECÍA SOLA (05/10/2026). `tabla_nueva()` y la escritura arman la tabla con la
    cabecera que TIENE la hoja —es lo que deja agregarle una columna a mano—, y la única que la alargaba era
    `rehacer_estructura()`, que se corre a mano y vacía la hoja. LCW (la ACADEMIA) entró a `SERVIDORES` el 04/10 y nadie
    la corrió: sus eventos no se escribían en ninguna columna, y `construir_pool_temporada.py`, que busca los servidores
    por la cabecera, les dio otro servidor —el escudo de su Temporada— a seis personas que jugaron más ahí (Kochi: 4 en
    ACAD y 1 en URB, salía de URB). La columna `Sv` de la vitrina sí decía LCW.

    ⚠️ SÓLO SI LA DE LA HOJA ES EL PRINCIPIO DE LA NUEVA: se comparan por su código (`SR` y `SNK` son la misma
    columna) y sin el selector de variante de los emoji. Una hoja con otra forma no se toca: eso es
    `rehacer_estructura()`, a mano.
    """
    nueva = CAB_TEMPORADA if nueva is None else nueva
    n = lambda c: ver(cod(str(c).strip())).replace(chr(0xFE0F), '')
    vieja = [n(c) for c in cab]
    if not vieja or len(vieja) >= len(nueva) or vieja != [n(c) for c in nueva[:len(vieja)]]:
        return []
    return list(nueva[len(vieja):])


def alargar_cabecera(faltan, cab, hoja=None, sid=None):
    """Escribe `faltan` a continuación de la cabecera `cab` de la hoja, y le suma a la grilla las columnas que le
    falten. Ver `columnas_que_faltan()`: sólo agrega al final, nunca mueve ni borra."""
    if not faltan:
        return
    sid = sid or OFICIAL
    hoja = hoja or HOJA
    fila = fila_cabecera(hoja)
    total = len(cab) + len(faltan)
    props = _hoja_id(sid, hoja)
    if props and props['gridProperties']['columnCount'] < total:
        _api('POST', sid, ':batchUpdate', json={'requests': [{'appendDimension': {
            'sheetId': props['sheetId'], 'dimension': 'COLUMNS',
            'length': total - props['gridProperties']['columnCount']}}]})
    _api('PUT', sid, '/values/%s?valueInputOption=RAW'
         % _q('%s!%s%d:%s%d' % (hoja, _col(len(cab) + 1), fila, _col(total), fila)),
         json={'values': [list(faltan)]})


def rangos_de(res):
    """`{rapero: 'SSS'|…|'E'}` desde el Score. `{}` si no se puede.

    🔴 LA UNICA FUENTE DEL RANGO, para las cinco vitrinas y las cuatro
    cartas. `comun/rangos.de_score()` con el Score de
    `sheet/competitivo.py` — o sea el mismo número que decide la letra
    en la carta. *«El rango es uno solo por persona y tiene que dar
    igual en todas sus cartas»*, y eso incluye lo que la gente lee en
    el Sheet: hoy alguien abre el ranking, se ve «A», tira `/card` y le
    sale «B». Con esto no puede pasar.

    ⚠️ NO LEVANTA. Es un adorno de la vitrina, no su contenido: si el
    cálculo falla, la tabla se escribe igual con el rango en blanco. Lo
    que no puede pasar es que una columna nueva tumbe la escritura.
    Quien necesite distinguir «nadie tiene letra» de «falló», usa
    `rangos_estricto()`: la misma cuenta, sin el `except`.
    """
    try:
        return rangos_estricto(res)
    except Exception:                                    # noqa: BLE001
        return {}


def rangos_estricto(res):
    """`rangos_de()` SIN EL `except`: la misma cuenta, y si falla, levanta.

    🆕 La pide «Ganale a alguien más fuerte» (`bot/misiones.py`, 14/10/2026):
    allá un `{}` por un error se leería como «nadie tiene letra», sacaría la
    misión del sorteo y cambiaría las misiones de toda la semana.
    """
    from competitivo import calcular
    from comun.rangos import de_score
    from comun.requisitos import minimo
    # 🔴 EL RANGO ES EL DEL COMPETITIVO, Y EL COMPETITIVO PIDE 10.
    # Quien no entra a esa hoja todavía no tiene letra.
    #
    # Dlx, 23/09/2026: *«el ranking competitivo no aparece nadie
    # hasta q tenga 10 eventos. Mira los requisitos de las
    # tarjetas»*. La respuesta estaba en `comun/requisitos.py` desde
    # siempre; lo que faltaba era aplicarla.
    #
    # ⚠️ ESTO YA ESTUVO PUESTO Y LO SAQUÉ, apoyado en la línea de
    # `CLAUDE.md` que dice *«el requisito bloquea la carta, no el
    # dato»* y que los que caen *«tienen derecho a ver su rango en
    # su Temporada»*. Esa línea se escribió cuando el corte sacaba
    # gente **del pool** —ahí sí perdían todo— y no describe esto:
    # acá el pool no se toca, sólo no se les inventa una letra que
    # todavía no ganaron. La decisión de Dlx manda sobre mi lectura.
    #
    # ⚠️ Y ASÍ LAS TRES PANTALLAS DICEN LO MISMO: el Sheet, la
    # página pública (`MIN_EV_RANGO`, que ya gateaba en 10) y la
    # carta. Era la única incoherencia que quedaba del rango.
    piso = minimo('competitivo', 'ev')
    # 🔴 CON LOS ALIAS JUNTOS, COMO EL `Ranking Competitivo` (17/11/2026). La vitrina que DECIDE el rango canoniza
    # las filas antes de `calcular()` (ver `escribir_competitivo()`), y ésta no: quien tiene filas con dos nombres
    # sacaba una letra con la mitad de sus eventos —o ninguna, si la mitad no llegaba a 10—. Lo destapó Over
    # (antes «Mr Still Ballin»): 7 eventos con un nombre y 5 con el otro, «S» en el Competitivo y en su carta, y
    # sin letra en la Temporada. Medido ese día: 7 personas con otra letra en la Temporada, Podios, Duelos y
    # Mundial que en el Competitivo (Mito, Abyssus, Gocho, Shadow, Over, Zaik y Lvel). Es la regla de arriba:
    # *«el rango es uno solo por persona»*. `canon()` es idempotente, así que quien ya pasa filas canonizadas
    # (`misiones.rangos_al()`) recibe lo mismo.
    res = [list(f[:4]) + [canon(str(f[4]).strip())] + list(f[5:]) if len(f) > 4 else f for f in res or []]
    return {q: de_score(v['score'])
            for q, v in calcular(res).items()
            if (v.get('ev') or 0) >= piso}


def _desempate(v, quien):
    """Lo que ordena a dos con el mismo OVR y los mismos puntos.

    La cadena de la guía (Parte 2, §10.8): 🥇 → 🥈 → eventos → WR%, y el
    nombre al final para que el orden no dependa del dict.

    ⚠️ «EVENTOS» VA DE MAYOR A MENOR, y es una lectura: la guía no dice
    el sentido. Con los mismos puntos y las mismas medallas, adelante
    queda quien compitió más.
    """
    g = lambda c: _OVR.num(v.get(c) or 0)
    return (-g('🥇'), -g('🥈'), -g('Ev'), -g('Win%'), str(quien).lower())


def _como_pool(n):
    """El nombre como lo guarda el pool (`raw`): sin banderas ni `❓`.

    ⚠️ ES LA REGLA DE `construir_pool_temporada`, que saca `raw` de la
    columna `Rapero`, y es el nombre con que `bot/most_wanted.py` anota a
    cada uno. `_clave_fila()` no sirve para esto: quien no está en el padrón
    lleva la bandera en la clave (`MTZ 🇲🇽`) y el MW lo nombra `MTZ`. Las
    mayúsculas se respetan: `Volk` y `volk` son dos personas.
    """
    return re.sub(r'[\U0001F1E6-\U0001F1FF]', '', str(n or '')).replace('❓', '').strip()


def sumar_mw(ag, suma=None):
    """El Most Wanted en la Temporada: lo cobrado a `Puntos`, y 🎯 💀 🛡️.

    🔑 Dlx, 27/09/2026, a «¿los puntos del MW suman ya a la Temporada
    (Puntos y OVR)?»: *«sí»*. Lo que cada uno cobró —cazando, y la mitad de
    su recompensa cada vez que sobrevivió— va a `Puntos`; 🎯 💀 🛡️ son
    cuántas veces cazó, lo cazaron y sobrevivió. 🎯 es además el quinto
    componente del OVR (`sheet/ovr.py`, peso 12 %).

    ⚠️ NUNCA AL COMPETITIVO (Dlx: *«MW no cuenta para competitivo»*). Por
    eso no va dentro de `agregar()`, que también alimenta el Score, sino en
    las vitrinas de la Temporada: `tabla_nueva()` y `escribir_todas()` (y la
    portada del Sheet, `sheet/lobby.py`, hasta que se borró el 12/11/2026).

    ⚠️ VA UNA CORRIDA ATRÁS: las vitrinas (paso 1c) leen el `datos/mw.json`
    de la corrida anterior, porque el MW (2b) necesita los pools que salen
    de ellas. Media hora.

    ⚠️ SI NO SE PUEDE LEER EL MW NO TOCA NADA y devuelve `None`: escribir
    ceros bajaría los puntos y el OVR de todos por una corrida, y las
    tarjetas se redibujarían dos veces. Sin las tres columnas, `sin_dueno()`
    frena la escritura, que es lo que tiene que pasar.

    Devuelve a cuántas personas les sumó algo.
    """
    if suma is None:
        try:
            _b = os.path.join(BASE, 'bot')
            if _b not in sys.path:
                sys.path.insert(0, _b)
            import most_wanted as _MW
            suma = _MW.suma()[0]
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ no pude leer el Most Wanted (%s): la vitrina no lo suma' % str(e)[:80])
            return None
    por = {_como_pool(n): m for n, m in (suma or {}).items()}
    tocadas = 0
    for quien, v in ag.items():
        m = por.get(_como_pool(quien)) or {}
        v['🎯'], v['💀'], v['🛡️'] = m.get('caz', 0), m.get('czd', 0), m.get('sob', 0)
        if m.get('pts'):
            v['Puntos'] = v.get('Puntos', 0) + m['pts']
        tocadas += bool(m)
    return tocadas


def sumar_precios(ag, suma=None):
    """El precio por cabeza en la Temporada: lo que cada uno cobró cazando, a `Puntos`.

    🔑 Dlx, 28/09/2026, a «el que caza, ¿qué cobra?»: *«ambos»* —los Puntos
    de Tienda a su billetera y lo mismo a su Temporada—, porque *«MW is for
    puntos temporada mainly»*. Quién cazó qué lo resuelve `bot/precios.py`.

    ⚠️ NUNCA AL COMPETITIVO, como el Most Wanted, y por lo mismo va una
    corrida atrás: lee el `datos/precios.json` de la anterior.

    ⚠️ SI NO SE PUEDE LEER NO SUMA NADA y devuelve `None`. Sin archivo o sin
    cazas, `0`: no hay nada que sumar. Devuelve a cuántos les sumó.
    """
    if suma is None:
        try:
            _b = os.path.join(BASE, 'bot')
            if _b not in sys.path:
                sys.path.insert(0, _b)
            import precios as _PR
            suma = (_PR.leer() or {}).get('suma') or {}
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ no pude leer los precios por cabeza (%s): la vitrina no los suma' % str(e)[:80])
            return None
    por = {_como_pool(n): pts for n, pts in (suma or {}).items() if pts}
    tocadas = 0
    for quien, v in ag.items():
        pts = por.get(_como_pool(quien)) or 0
        if pts:
            v['Puntos'] = v.get('Puntos', 0) + pts
            tocadas += 1
    return tocadas


def todas_las_filas():
    """`(filas, duelos)` como los deja `agregar()`, con TODOS los eventos: también los de después del cierre.

    🏁 Con la temporada cerrada la tabla se calcula sin los de enero (`espejo_t1.solo_temporada()`), pero lo de la semana
    no es de la tabla: quién vuelve a jugar, las divisiones, las misiones y los tiers de las crews. Con las filas cortadas,
    en enero no jugaría nadie y todas las crews bajarían de tier cada lunes. Mientras nada se corte son las mismas filas que
    dejó la tabla, y no se recalcula nada. Deja `agregar.filas` y `agregar.duelos` como estaban."""
    import espejo_t1 as EJ
    antes = getattr(agregar, 'filas', None) or [], getattr(agregar, 'duelos', None)
    res, uno = EJ.fuente('Resultados', 'rankings'), EJ.fuente('1v1', 'rankings')
    if len(EJ.solo_temporada(res)) == len(res) and len(EJ.solo_temporada(uno)) == len(uno):
        return antes
    agregar(res, uno)
    out = agregar.filas, agregar.duelos
    agregar.filas, agregar.duelos = antes
    return out


def _semanales(filas):
    """🏟️ Las divisiones de la semana (`bot/divisiones.py`) y 🎯 las misiones (`bot/misiones.py`). Nunca frenan la
    vitrina. Corre también con `Resultados` vacía: es el día que arranca una temporada (ver `--escribir`)."""
    try:
        import divisiones as _DV
        _d = _DV.correr(filas, aplicar=True)
        print('   🏟️ las divisiones de la semana del %s: %d jugando' % (
            _d['sem'], sum(len(g) for gs in _d['divs'] for g in gs)))
    except Exception as e:                           # noqa: BLE001
        print('   ⚠️ las divisiones no se calcularon: %s' % str(e)[:160])
    try:
        # 🧪 LA PRUEBA EN SOMBRA DEL ELO NUEVO (Dlx, 20/11/2026: «todos inician de 0 ahora», y que la vea «sólo yo»):
        # aparte, a `datos/divisiones_prueba.json`, que no lee nada de lo que paga. `None` si la prueba no corre
        import divisiones as _DV
        _p = _DV.correr_prueba(filas, aplicar=True)
        if _p:
            print('   🧪 la prueba del ELO nuevo (desde el %s): %d jugando' % (
                _p['prueba'], sum(len(g) for gs in _p['divs'] for g in gs)))
    except Exception as e:                           # noqa: BLE001
        print('   ⚠️ la prueba del ELO nuevo no se calculó: %s' % str(e)[:160])
    try:
        import misiones as _MI
        _m = _MI.correr(aplicar=True)
        _s = (_m.get('semanas') or {}).get(_m.get('sem') or '') or {}
        print('   🎯 las misiones de la semana del %s: %d cumplieron alguna' % (_m.get('sem'), len(_s.get('pts') or {})))
    except Exception as e:                           # noqa: BLE001
        print('   ⚠️ las misiones no se calcularon: %s' % str(e)[:160])


def sumar_misiones(ag, suma=None):
    """🎯 Las misiones de la semana en la Temporada: lo que cada uno sumó cumpliéndolas, a `Puntos`.

    Dlx, 04/10/2026 (*«3. A»*): *«cada una suma puntos de Temporada, y completar las tres da un bono»*. Quién cumplió
    qué lo resuelve `bot/misiones.py`. ⚠️ NUNCA AL COMPETITIVO, y una corrida atrás, como el precio por cabeza: lee el
    `datos/misiones.json` de la anterior. Sin archivo, `None` y no suma nada. Devuelve a cuántos les sumó."""
    if suma is None:
        try:
            _b = os.path.join(BASE, 'bot')
            if _b not in sys.path:
                sys.path.insert(0, _b)
            import misiones as _MI
            import multiplicadores as _MU
            d = _MI.leer() or {}
            # 🔴 SÓLO LAS DE ESTA TEMPORADA (revisión del 05/10/2026): el primer evento de la T1 sumaba lo de la prueba
            # —el archivo es el de la corrida anterior—. Uno sin temporada es de antes de la marca: de la prueba
            if str(d.get('temp') or 'prueba').lower() != str(_MU.temporada_actual() or '').lower():
                print('   🎯 las misiones guardadas son de otra temporada: esta vez no suman')
                return 0
            suma = d.get('suma') or {}
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ no pude leer las misiones (%s): la vitrina no las suma' % str(e)[:80])
            return None
    por = {_como_pool(n): pts for n, pts in (suma or {}).items() if pts}
    tocadas = 0
    for quien, v in ag.items():
        pts = por.get(_como_pool(quien)) or 0
        if pts:
            v['Puntos'] = v.get('Puntos', 0) + pts
            tocadas += 1
    return tocadas


def sumar_writing(ag, suma=None):
    """✍️ El Writing Challenge de FFA en la Temporada: lo que cada uno sumó por su puesto en cada fecha, a `Puntos`.

    Dlx, 14/10/2026: *«cuenta para la Liga»*, con puntos de Temporada (y de Tienda, insignia y misión: ver
    `bot/writing.py`, donde viven las reglas y los números). ⚠️ NUNCA AL COMPETITIVO NI COMO DUELO, y una corrida
    atrás, como las misiones: lee el `datos/writing.json` de la anterior, sólo las fechas de esta temporada.

    🔑 Y QUIEN SÓLO ESCRIBIÓ TIENE SU FILA (Dlx, 15/10/2026: *«en sí hemos participado en la temporada en este evento,
    entonces sí cuenta por el Writing Challenge»*). Hasta ese día sumaba sólo a quien ya tenía fila; ahora quien hizo el
    Writing y nunca jugó un evento entra a la vitrina con esos puntos y 0 eventos. Sin archivo, `None` y no suma nada.
    Devuelve a cuántos les sumó."""
    if suma is None:
        try:
            _b = os.path.join(BASE, 'bot')
            if _b not in sys.path:
                sys.path.insert(0, _b)
            import writing as _WR
            suma = _WR.suma(canon=canon, es_troll=_trolls())
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ no pude leer el Writing Challenge (%s): la vitrina no lo suma' % str(e)[:80])
            return None
    por = {_como_pool(n): pts for n, pts in (suma or {}).items() if pts}
    nombres = {_como_pool(n): n for n, pts in (suma or {}).items() if pts}
    tocadas = 0
    for quien, v in ag.items():
        pts = por.pop(_como_pool(quien), 0)
        if pts:
            v['Puntos'] = v.get('Puntos', 0) + pts
            tocadas += 1
    # ✍️ los que sólo escribieron: su fila, con lo del Writing y 0 eventos
    for k, pts in por.items():
        ag[nombres[k]] = {'Puntos': pts, 'Ev': 0}
        tocadas += 1
    return tocadas


def agregar_temporada(filas_res, filas_uno, instantes=None):
    """La Temporada: `agregar()` con los multiplicadores de la semana y el Most Wanted.

    🔑 ES LO QUE SEPARA LA TEMPORADA DEL COMPETITIVO. Los dos salen de
    `Resultados`; el Competitivo usa `agregar()` pelado, así que el Score no
    ve ni los multiplicadores (Dlx, 27/09/2026: *«esto no afectaría el
    competitivo»*) ni el MW (*«MW no cuenta para competitivo»*). Lo usan las
    vitrinas de la Temporada, Podios y Mundial, y la portada.

    ⚠️ SI LOS MULTIPLICADORES NO SE PUEDEN LEER, REVIENTA (ver
    `multiplicadores.factor_de()`): mejor no escribir la vitrina esa vez que
    escribirla sin multiplicar y bajarle los puntos a todos una corrida.
    """
    _b = os.path.join(BASE, 'bot')
    if _b not in sys.path:
        sys.path.insert(0, _b)
    import multiplicadores as _MU
    # primero las filas, crudas: «Volvé» y los bonos miran a cada persona
    # a lo largo de la semana, y eso hay que saberlo antes de multiplicar
    agregar(filas_res, filas_uno, instantes)
    filas = agregar.filas
    ag = agregar(filas_res, filas_uno, instantes, factor=_MU.factor_de(filas=filas), duelos_extra=duelos_de_ligas())
    # 🔑 LOS BONOS FIJOS DE LA SEMANA: el Pasaporte y la Asistencia
    for quien, b in _MU.bonos(filas).items():
        if quien in ag:
            ag[quien]['Puntos'] = ag[quien].get('Puntos', 0) + b['pts']
    sumar_mw(ag)
    # 🔑 Y EL PRECIO POR CABEZA: lo cobrado cazando (Dlx: «ambos»)
    sumar_precios(ag)
    # 🎯 Y LAS MISIONES DE LA SEMANA (Dlx, 04/10: «3. A»)
    sumar_misiones(ag)
    # ✍️ Y EL WRITING CHALLENGE DE FFA (Dlx, 14/10: «cuenta para la Liga»)
    sumar_writing(ag)
    return ag


#: lo de cada uno EN CADA SERVIDOR, para su carta de Servidor (ver `por_servidor()`)
POR_SERVIDOR = os.path.join(BASE, 'datos', 'por_servidor.json')


def por_servidor(filas_res, filas_uno, ag=None, instantes=None):
    """`{rapero: {sv: {ovr, ev, oro, pod, racha, duelos, pts}}}`: lo de cada uno en cada servidor.

    🔴 Dlx, 03/10/2026, con la carta de Servidor de Catarsis en URBF toda en «—» y un jugador quejándose: *«la info
    de cada servidor en sus tarjetas tiene que ser diferente para cada tarjeta de servidor… para cada usuario»*. La
    carta usaba los números de la temporada entera —`03_Servidor/generar.py` los llamaba «prestados»— y la de otro
    servidor era la misma con otra camiseta: todas decían lo mismo.

    Es `agregar()` sobre las filas de ESE servidor, con los mismos multiplicadores que la Temporada: los eventos, los
    títulos, los podios (las tres medallas, como `pod`), la racha (eventos seguidos llegando arriba, en ese servidor)
    y los duelos de sus llaves. El OVR, con la fórmula de la Temporada contra los topes de la temporada entera
    (`ovr.con_topes()`): comparable entre servidores. Lo de toda la Liga —el Most Wanted, los bonos de la semana, el
    precio por cabeza— no es de ningún servidor y no entra.

    `ag`: la Temporada ya calculada (`agregar_temporada()`), de donde salen los topes; sin ella, se calcula.
    ⚠️ Deja `agregar.filas` como estaba: lo leen los multiplicadores.
    """
    _b = os.path.join(BASE, 'bot')
    if _b not in sys.path:
        sys.path.insert(0, _b)
    import multiplicadores as _MU
    antes = getattr(agregar, 'filas', None)
    if ag is None:
        ag = agregar_temporada(filas_res, filas_uno, instantes)
    agregar(filas_res, filas_uno, instantes)
    factor = _MU.factor_de(filas=agregar.filas)
    tope = _OVR.topes([_comp_ovr(v) for v in ag.values()])

    def _n(x):
        try:
            return int(float(str(x).strip() or 0))
        except ValueError:
            return 0
    res_sv, sv_de = defaultdict(list), {}
    for f in filas_res:
        f2 = list(f) + [''] * 11
        sv = str(f2[2]).strip()
        if sv in SERVIDORES:
            res_sv[sv].append(f)
            sv_de.setdefault(_n(f2[0]), sv)
    uno_sv = defaultdict(list)
    for f in filas_uno:
        sv = sv_de.get(_n((list(f) + [''])[0]))
        if sv:
            uno_sv[sv].append(f)
    out = defaultdict(dict)
    for sv, filas in res_sv.items():
        a = agregar(filas, uno_sv.get(sv, []), instantes, factor=factor)
        quienes = sorted(a)
        ovrs = _OVR.con_topes([_comp_ovr(a[q]) for q in quienes], tope)
        for q, o in zip(quienes, ovrs):
            v = a[q]
            # ✋ un ajuste a mano en un servidor donde no jugó no le da carta de ese servidor (`sheet/ajustes_mano.py`)
            if not v.get('Ev'):
                continue
            out[q][sv] = {'ovr': o, 'ev': v.get('Ev', 0), 'oro': v.get('🥇', 0),
                          'pod': v.get('🥇', 0) + v.get('🥈', 0) + v.get('🥉', 0),
                          'racha': v.get('🔥', '0/0'), 'duelos': v.get('_duelos', ''),
                          'pts': v.get('Puntos', 0)}
    agregar.filas = antes
    return {q: dict(v) for q, v in out.items()}


def escribir_por_servidor(ps):
    """`datos/por_servidor.json`, si cambió. Lo lee la carta de Servidor y su huella (`bot/que_cambio.py`)."""
    nuevo = {'_leeme': 'Lo de cada uno en cada servidor (sheet/rankings.por_servidor). Lo escribe el ciclo '
                       '(paso 1c, `rankings.py --otras --aplicar`); lo leen 03_Servidor/generar.py y que_cambio.',
             'gente': ps}
    try:
        with io.open(POR_SERVIDOR, encoding='utf-8') as f:
            if json.load(f) == nuevo:
                return False
    except (OSError, ValueError):
        pass
    with io.open(POR_SERVIDOR, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(nuevo, f, ensure_ascii=False, indent=1, sort_keys=True)
    return True


def _comp_ovr(v):
    """Las cinco componentes del OVR de esa persona, desde `agregar()`.

    ⚠️ `pod` SON LAS TRES MEDALLAS, no solo el oro. El builder del pool
    ya se comio ese bug —sumaba las tres y guardaba solo el oro— y si aca
    se leyera distinto, las dos mitades del mismo numero se separarian.
    """
    g = lambda c: _OVR.num(v.get(c) or 0)
    return (g('Puntos'), g('Ev'), g('Win%'),
            g('🥇') + g('🥈') + g('🥉'), g('🎯'))


def _nombres_vitrina(filas):
    """Los nombres de la columna `Rapero` de unas filas de la vitrina."""
    try:
        cab = cabecera_oficial()
        i = (cab + columnas_que_faltan(cab)).index('Rapero')
    except (ValueError, Exception):                      # noqa: BLE001
        return set()
    return {str((list(f) + [''] * (i + 1))[i]).strip() for f in filas or []} - {''}


#: cuántas filas menos se aceptan como gente que se unió (ver `aviso_encoge()`); más que esto se confirma a mano
UNIDOS_MAX = 3


def salen_por_no_cuenta(salen, sacados=None):
    """🚫 ¿Todos los que se van de la vitrina estaban en un evento que se sacó a propósito? Pura si se le pasa `sacados`.

    🔴 LA #567 (05/11/2026). Dlx dijo que no contaba, y Inko, que jugó sólo ésa, se iba de la tabla. El guardián frenó la
    Temporada entera —está para un `Resultados` leído a medias— y le mandó un DM a Dlx: «No cuenta» traía una alarma atrás.
    ⚠️ SÓLO SI SON TODOS: uno solo de afuera y frena como siempre, porque ahí sí puede faltar algo."""
    from comun.claves import clave
    if sacados is None:
        sys.path.insert(0, SCR)
        import decidir as DEC
        sacados = DEC._decisiones().get('sacados_quien') or {}
    return bool(salen) and all(clave(x) in sacados for x in salen)


def salen_sin_motivo(salen, nuevos, filas_res, filas_ev, sacados=None, canon_=None):
    """🧩 De los que se van de la vitrina, los que se van SIN que los datos lo expliquen: `{nombre: por qué frena}`.
    Vacío = se puede escribir. Pura si se le pasan `sacados` y `canon_`; `filas_res` y `filas_ev` son las filas de
    `Resultados` y `Eventos Procesados` (la primera columna es el número del evento; la quinta de `Resultados`, el
    rapero), y `nuevos`, los nombres de la tabla que se va a escribir.

    🔴 LAS PANDILLAS DEL 01/12/2026. Se volvieron a leer los eventos por equipos para que cada integrante tuviera su
    fila (#492, #468, #681, #701, #703, #717…) y se sacaron dos duplicados (#680 y #730): «Cardan & Deikka», «Afinn &
    Lvl» y compañía se fueron de la tabla, entraron sus integrantes, y quedó en 961 contra 968. El guardián (que está
    para un `Resultados` leído a medias) frenó la Temporada desde la corrida de las 11:42 AM ET, y como el Competitivo
    sale directo de `Resultados` y la Temporada de esta vitrina, los dos pools se separaron: Liberia con 27 eventos en
    una y 28 en la otra, y `subir_web.py --auto` en rojo. Los resultados estaban bien; lo que estaba mal era la pregunta: contaba
    PERSONAS, y un recálculo cambia quiénes son sin perder nada.

    ⚠️ AHORA SE PREGUNTA POR CADA UNO QUE SE VA, y se va bien si:
      · su evento no cuenta (`salen_por_no_cuenta()`, la #567), o
      · sigue en la tabla con otra grafía u otro AKA («MAU KC 🇨🇴» → «Mau KC», «Lvl» → «lvl»), o
      · ya no tiene NINGUNA fila en `Resultados` Y `Resultados` está entero: los mismos eventos que `Eventos
        Procesados`, ni uno de más ni uno de menos. Es la firma de un recálculo o de un duplicado sacado (que se va de
        las dos hojas): los nombres cambian y los eventos quedan. Lo que el guardián caza, un `Resultados` a medias o un
        reproceso cortado que borró un evento sin volver a escribirlo, deja un evento procesado sin filas, y ahí frena
        como siempre. ⚠️ Un evento con MENOS filas que antes no se ve desde acá (no hay foto de antes): desde que
        `Resultados` es un archivo que escribe sólo GitHub de una vez (`espejo_t1.al_escribir()`), eso no pasa a medias.
      · Y quien todavía tiene filas y no está en la tabla nueva frena siempre: eso no es un recálculo, es la tabla.
    Sirve igual para la próxima pandilla, el próximo duplicado y el próximo «Funk🇻🇪 = Tenor»: no hay lista de eventos."""
    from comun.claves import clave
    if canon_ is None:
        canon_ = canon
    if sacados is None:
        try:
            sys.path.insert(0, SCR)
            import decidir as DEC
            sacados = DEC._decisiones().get('sacados_quien') or {}
        except Exception:                                # noqa: BLE001
            sacados = {}
    ck = lambda n: clave(canon_(str(n or '').strip()))  # noqa: E731
    quedan = {ck(n) for n in nuevos or ()}

    def _ev(f):
        return str((list(f) or [''])[0]).strip()
    en_res = {_ev(f) for f in filas_res or ()} - {''}
    en_ev = {_ev(f) for f in filas_ev or ()} - {''}
    sin_filas = sorted(en_ev - en_res, key=lambda s: (len(s), s))
    de_mas = sorted(en_res - en_ev, key=lambda s: (len(s), s))
    entero = bool(en_ev) and not sin_filas and not de_mas
    con_filas = {ck((list(f) + [''] * 5)[4]) for f in filas_res or ()}
    mal = {}
    for n in salen or ():
        if clave(n) in sacados or ck(n) in quedan:
            continue
        if ck(n) in con_filas:
            mal[n] = 'tiene filas en `Resultados` y no está en la tabla nueva'
        elif not entero:
            mal[n] = ('`Resultados` no está entero: %s' % ('; '.join(x for x in (
                ('%d evento(s) procesado(s) sin filas (%s)' % (len(sin_filas), ', '.join('#' + s for s in sin_filas[:5])))
                if sin_filas else '',
                ('%d con filas y sin procesar (%s)' % (len(de_mas), ', '.join('#' + s for s in de_mas[:5])))
                if de_mas else '') if x) or 'no hay `Eventos Procesados`'))
    return mal


def aviso_encoge(hubo, ahora, ev_antes, ev_ahora):
    """El aviso de una tabla con menos personas, o `None`. Pura: la prueba el self-check.

    🔴 DOS QUE SE UNEN NO SON «LA TABLA ENCOGE» (06/10/2026, 11:22 PM). El lector reconoció a XNOAH como Elbesaabuelas
    por su cuenta de Discord y la tabla nueva los juntó, con la vieja todavía en dos filas —el alias que las une se arma
    al final de esa corrida—: 359 contra 358, y la Temporada no se escribió. Faltaba una fila y no faltaba ningún
    resultado. El guardián está para un `Resultados` leído a medias, y eso SIEMPRE baja los eventos; unir a dos no.
    Con `UNIDOS_MAX` filas menos o menos y los eventos sin bajar, es gente que se unió: se dice y se escribe. Era 5 y la revisión de esa noche lo bajó a 3: un reproceso cortado en la misma corrida que entra un evento nuevo también puede dejar los eventos parejos, y en una corrida se unen una o dos personas, no cinco. Si no,
    lo de siempre: `menos)`, que frena sin `--achicar`.
    """
    if ahora >= hubo:
        return None
    if ev_antes is not None and ev_ahora is not None and ev_ahora >= ev_antes and hubo - ahora <= UNIDOS_MAX:
        return ('%d persona(s) se unieron con otra: la tabla pasa de %d a %d y los eventos no bajan (%d → %d)'
                % (hubo - ahora, hubo, ahora, ev_antes, ev_ahora))
    return 'la tabla pasaría de %d a %d personas (%d menos)' % (hubo, ahora, hubo - ahora)


def tabla_nueva():
    """La `Ranking Temporada` entera, recalculada. (filas, avisos).

    🔴 LAS COLUMNAS QUE NO SE PUEDEN CALCULAR SE **ARRASTRAN**, NO SE
    BORRAN. Las tres de Most Wanted y el `Rango` salen de otro lado; una
    reescritura que solo sepa lo que sale de `Resultados` las dejaria en
    blanco, y **escribir de menos en una hoja publica no falla**: deja
    ceros donde habia datos. Se copian de la fila que esa persona tenia.

    ⚠️ Y POR ESO HAY QUE REESCRIBIR LA TABLA ENTERA y no pisar celdas: el
    `#` y el orden dependen de `Puntos`, asi que al recalcular **las
    filas se mueven**. Arrastrar por nombre es lo que permite reordenar
    sin perder lo que no se calcula.

    ⚠️ Quien no estaba antes entra con esas columnas vacias, y es lo
    correcto: no tiene registro de Most Wanted todavia, y su `Rango` lo
    pone el pipeline del Competitivo.
    """
    import espejo_t1 as EJ
    # ✋ con los ajustes a mano para los Puntos (`sheet/ajustes_mano.py`); todo lo demás, sólo los eventos jugados
    # 🏁 y sólo lo que suma a la temporada: lo publicado después del cierre no (`espejo_t1.solo_temporada()`)
    res_aj = EJ.fuente('Resultados', 'rankings', ajustes=True, temporada=True)
    uno = EJ.fuente('1v1', 'rankings', temporada=True)
    res = _AJ.sin_ajustes(res_aj)
    avisos = []
    if not res:
        return None, ['`Resultados` está vacía: no hay de dónde calcular']
    ag = agregar_temporada(res_aj, uno)
    rg = rangos_de(res)

    cab = cabecera_oficial()
    # 🔴 con las columnas del código que la hoja todavía no tiene, al final (ver `columnas_que_faltan()`): una columna
    # que no está en la cabecera no se calcula, y los eventos de ese servidor se perdían
    cab = cab + columnas_que_faltan(cab)
    icol = {c: i for i, c in enumerate(cab)}
    viejo = {}
    # ⚠️ LO LEÍDO SE GUARDA: `main()` lo compara con lo calculado para no
    # reescribir una vitrina que ya dice lo mismo (`ya_dice()`), sin volver
    # a leerla
    tabla_nueva.leidas = _leer_vitrina(HOJA, 'A%d:%s' % (fila_cabecera(HOJA) + 1, HASTA))
    for f in tabla_nueva.leidas:
        f = list(f) + [''] * len(cab)
        nom = str(f[icol.get('Rapero', 1)]).strip()
        # 🔴 LA MISMA CLAVE PARA GUARDAR Y PARA BUSCAR. Acá se guardaba
        # SIN bandera (`MAU KC 🇨🇴` -> `mau kc`) y abajo se buscaba CON
        # bandera (`mau kc 🇨🇴`), así que nadie con bandera en el nombre
        # enganchaba nunca con su fila anterior. Se veía en el aviso de
        # cada corrida —«20 sin fila anterior: dxg🇲🇽🇨🇴🇨🇴, Garxziiscity
        # 🇦🇿…, KC 🇨🇴, Volk 🇲🇽, BLANKO 🇺🇸…»— y **todos** tenían bandera:
        # ese número no podía bajar nunca, y un aviso que no baja enseña a
        # no leerlo. Medido el 24/09/2026.
        #
        # ⚠️ Y ES LA CLAVE DE `canon()`: sólo letras y números. Cubre de
        # paso lo que el comentario de abajo ya nombraba como riesgo
        # —`Rodri LP` contra `RodriLP`, una tilde, un espacio de más—.
        base = _clave_fila(nom)
        if base:
            viejo[base] = f

    # 🔴 NINGUNA COLUMNA PUEDE QUEDAR SIN DUEÑO. Si una no se calcula ni
    # se arrastra, esta escritura la deja en blanco para las 138 sin un
    # solo error. Se pregunta **antes** de escribir, no despues.
    # ⚠️ SE LE PASA `viejo`, o sea lo que la hoja tiene HOY en filas con
    # nombre. Sin eso la pregunta es «¿alguien llena esta columna?» y la
    # respuesta es no para los seis servidores donde todavia no hubo
    # eventos — media temporada sin poder escribir. Ver `sin_dueno()`.
    huerfanas = sin_dueno(cab, ag, viejo)
    if huerfanas:
        return None, ['no escribo: %d columna(s) se borrarían en silencio '
                      '(%s). Ver `sin_dueno()`.'
                      % (len(huerfanas), ', '.join(huerfanas))]

    filas = []
    perdidos = []
    # ⚠️ QUIEN DE LA VITRINA VIEJA ENCONTRO DUEÑO. Es lo que mide la
    # deriva de nombres, y va colgado de la funcion —igual que
    # `resolver.fallo` en `motor.py`— para no cambiarle la firma a algo
    # que llaman cuatro lugares. Ver la guarda de `main()`.
    enganchadas = set()
    for quien, v in ag.items():
        prev = viejo.get(_clave_fila(quien), [])
        # 🔴 NO ENCONTRAR LA FILA VIEJA NO ES LO MISMO QUE SER NUEVO, y
        # se parecen mucho. Si el nombre de `Resultados` no escribe
        # igual que el de la vitrina —`Rodri LP` contra `RodriLP`, una
        # tilde, un espacio de más— el arrastre no engancha y esa
        # persona pierde su `Rango` y sus tres de Most Wanted. Sale una
        # fila válida con el Rango en blanco, que es justo el dato más
        # delicado del proyecto: el rango es UNO por persona y tiene que
        # dar igual en sus cuatro cartas.
        if not prev and viejo:
            perdidos.append(quien)
        if prev:
            enganchadas.add(_clave_fila(quien))
        fila = [''] * len(cab)
        for c, i in icol.items():
            cc = cod(c)
            if c in ARRASTRE:
                fila[i] = prev[i] if i < len(prev) else ''
            elif cc in v:
                fila[i] = ver(v[cc]) if cc == 'Sv' else v[cc]
        # 🔴 EL RANGO SE CALCULA, NO SE ARRASTRA — y estuvo VACIO para
        # las 21 personas hasta el 23/09/2026.
        #
        # Estaba en `ARRASTRE`, o sea que cada fila copiaba el `Rango`
        # de su propia fila anterior. Es un **candado**: después del
        # reset no había fila anterior con rango, así que no había de
        # dónde copiar, así que quedaba vacío, así que la corrida
        # siguiente tampoco tenía de dónde copiar. El dato no podía
        # entrar nunca. El docstring de arriba decía *«su Rango lo pone
        # el pipeline del Competitivo»* y **nadie lo ponía**: el
        # Competitivo escribe en SU hoja.
        #
        # ⚠️ ES LA MISMA FORMA QUE «quién debe tener carta no puede
        # salir de quién ya la tiene», y falla en el mismo caso: el
        # primero. Una columna que se arrastra de sí misma no tiene
        # semilla.
        #
        # ⚠️ Y SALE DEL SCORE, que es la regla central del proyecto:
        # *«el rango sale del Score competitivo. Siempre»*. El mismo
        # `calcular()` que llena `Ranking Competitivo`, así que la
        # vitrina y las cuatro cartas no pueden discrepar.
        if 'Rango' in icol:
            fila[icol['Rango']] = rg.get(quien, '')
        # ⚠️ SIEMPRE, no solo si está vacío. Antes decía `if not
        # fila[...]` porque `Rapero` se arrastraba, y eso congelaba la
        # grafía de la primera vez: la hoja se quedaba con `MAKMA`
        # mientras el resto del sistema usaba `Makma`. Ver `APARTE`.
        fila[icol.get('Rapero', 1)] = quien
        filas.append((_comp_ovr(v), fila, _desempate(v, quien)))

    # 🔴 EL ORDEN Y EL `#` SALEN DEL **OVR**, NO DE LOS PUNTOS.
    # Dlx, 24/09/2026: *«OVR… porque en si el OVR va a variar en mas
    # factores que puntos y MW»*. Hasta ese dia esta hoja ordenaba por
    # `Puntos` y el pool —o sea la carta, su pastilla y el hub— por OVR,
    # asi que **CJ era #1 en la planilla y #6 en la web** con los mismos
    # datos: 12.500 puntos de un solo evento dan OVR 74 contra el 86 de
    # Hassan. Dos pantallas, un dato, dos respuestas.
    #
    # ⚠️ LA FORMULA NO SE COPIA: se llama a `sheet/ovr.py`, que es el
    # mismo que usa `construir_pool_temporada.py`. Copiarla seria el bug
    # de las crews y el del divisor — dos lugares que empiezan iguales y
    # se separan solos.
    #
    # ⚠️ EL OVR SE NORMALIZA CONTRA EL GRUPO, asi que hay que calcularlo
    # con **todas** las filas juntas y no una por una. Verificado el
    # 24/09/2026: con las 74 de la vitrina y con las 70 del pool los
    # cinco topes dan identicos y el numero coincide persona por persona.
    _ovrs = _OVR.calcular([c for c, _f, _d in filas])
    # ⚠️ DESEMPATE POR PUNTOS. El OVR es un entero redondeado, asi que
    # hay empates de verdad; sin un segundo criterio el orden entre ellos
    # depende de como vino el dict y **cambia solo entre corridas**, con
    # la tabla entera moviendose sin que nadie compita.
    #
    # ⚠️ Y DESPUES, LA CADENA DE LA GUIA (Parte 2, §10.8): *«Puntos → 🥇 →
    # 🥈 → eventos → WR%»*. Con puntos solos el agujero seguia: dos con el
    # mismo OVR y los mismos puntos volvian a depender del dict. El nombre
    # cierra la cadena para que el orden no pueda cambiar solo.
    filas = [f for _o, _p, _d, f in sorted(
        [(-o, -_OVR.num(c[0]), d, f)
         for o, (c, f, d) in zip(_ovrs, filas)],
        key=lambda t: (t[0], t[1], t[2]))]
    # 🔑 FUERA DE CONCURSO: el número es de los miembros; el resto queda en
    # su lugar por mérito, con «—». Ver `verificados.numerar()`.
    for f, n in zip(filas, _puestos([f[icol['Rapero']] for f in filas])):
        f[icol['#']] = n if n else FUERA

    # 🔴 UN TROLL QUE SALE NO ES «LA TABLA ENCOGE». El guardián de abajo
    # cuenta personas para atajar un `Resultados` leído a medias, y el
    # 24/09/2026 atajó lo contrario: sacar a «El ultra knowledge
    # instintivo» dejaba 86 contra 87, y la hoja no se escribió — con lo
    # que el pool y el hub siguieron mostrándolo. Los que salen por
    # `decidir.no_rankear()` no cuentan como perdidos; cualquier otro, sí.
    es_troll = _trolls()
    trolls_fuera = [k for k in viejo if es_troll(k)]
    if trolls_fuera:
        avisos.append('sale(n) %d nombre(s) troll: %s'
                      % (len(trolls_fuera), ', '.join(trolls_fuera)))
    hubo = len(viejo) - len(trolls_fuera)
    ahora = len(filas)
    # 🔑 los eventos de las dos tablas: separan «se unieron» de «se perdió algo» (ver `aviso_encoge()`)
    iev = icol.get('Ev')

    def _ev(f):
        try:
            return int(float(str(f[iev]).strip() or 0))
        except (ValueError, IndexError, TypeError):
            return 0
    ev_antes = sum(_ev(f) for k, f in viejo.items() if not es_troll(k)) if iev is not None else None
    ev_ahora = sum(_ev(f) for f in filas) if iev is not None else None
    _enc = aviso_encoge(hubo, ahora, ev_antes, ev_ahora)
    if _enc:
        avisos.append(_enc)
    if perdidos:
        # ⚠️ YA NO DICE «con Rango en blanco» ni «con Most Wanted en
        # blanco»: los dos se calculan (23/09 y 27/09). Lo único que se
        # arrastra es el ✅.
        avisos.append('%d sin fila anterior: entran con el ✅ '
                      'en blanco (%s%s)'
                      % (len(perdidos), ', '.join(perdidos[:6]),
                         '…' if len(perdidos) > 6 else ''))
    tabla_nueva.viejo_ids = list(viejo)
    tabla_nueva.enganchadas = enganchadas
    # `filas` ya son las filas: el orden por OVR las desarma arriba.
    return filas, avisos


tabla_nueva.viejo_ids = []
tabla_nueva.enganchadas = set()


# ══ LAS OTRAS VITRINAS ══════════════════════════════════════════════
#
# 🔴 ESTE MODULO ESCRIBIA UNA SOLA HOJA Y HAY CINCO. Dlx, 22/09/2026,
# mirando el Oficial despues del primer evento de la T1: *«no
# actualizaste los demas rankings»*. Tenia razon — `Ranking Temporada`
# se recalculaba y las otras cuatro seguian con los numeros pegados a
# mano de la pre-temporada.
#
# ⚠️ LAS TRES DE ACA SALEN DE LO MISMO QUE LA DE TEMPORADA: `agregar()`
# ya cuenta medallas, duelos y puntos por persona. No hacia falta un
# calculo nuevo, hacia falta **escribir lo que ya se sabia**.
#
# ⚠️ `Ranking de Ligas` NO ENTRA, y es a proposito: sus columnas son
# `Pts FMS` y `PTB`, que salen de ligas externas —FRZ, Snake— y no de
# ningun evento nuestro. Calcularla seria inventarla.

#: hoja -> (nombre, fila de la cabecera). La fila es la de HOY; cuando
#: la estructura se rehaga, se cambia acá y en un solo lugar.
#: ⚠️ LA FILA NO SE DECLARA: `escribir_todas()` la busca con
#: `fila_cabecera()`. Tenerla escrita fue lo que rompio el relleno el dia
#: que la cabecera se movio a la fila 1.
VITRINAS = ('temporada', 'competitivo', 'podios', 'duelos', 'mundial')
NOMBRE = {'temporada': 'Ranking Temporada', 'competitivo': 'Ranking Competitivo',
          'podios': 'Ranking Podios',
          'duelos': 'Ranking Duelos', 'mundial': 'Ranking Mundial'}

CAB_DUELOS = ['#', 'Rapero', 'Sv', 'Duelos', 'Ganados', 'Perdidos',
              'Win%', '🔥', 'Rango']

# 🔴 `Rango` ENTRA A LA CABECERA DEL COMPETITIVO, y por eso esta pasa a
# estar declarada acá en vez de leerse de la hoja. Es la vitrina que
# **decide** la letra —tiene el Score y las cinco dimensiones— y era la
# única de las cinco que no la mostraba: había que cruzarla con
# Temporada para saber qué rango daba su propio número.
#
# ⚠️ Va en la cuarta columna, pegada a la identidad y antes de los
# números, igual que en `Ranking Temporada`. Que las dos hojas pongan el
# rango en el mismo lugar es la mitad de que se lean como una familia.
CAB_COMPETITIVO = ['#', 'Rapero', 'Sv', 'Rango', 'Ev', 'Score', 'Confianza',
                   '⚡ Eficiencia', '🎯 Consistencia', '👑 Dominancia',
                   '🔥 Racha', '🌍 Diversidad', 'Posición # Temporada']

#: Las que se rehacen de cero, con su color de pestaña. Ver `rehacer_hoja()`.
#: El navy y el blurple son los que la planilla ya usa.
REHACER = {
    'duelos': {'red': 0.349, 'green': 0.400, 'blue': 0.949},   # blurple
    'mundial': {'red': 0.149, 'green': 0.698, 'blue': 0.647},  # teal
    # ⚠️ EL COMPETITIVO TAMBIEN, y por lo mismo que Podios: su banner
    # trae los líderes por dimensión **pegados a mano** —«Tuca 100/100»,
    # «Bau 100»— que son de la pre-temporada. Un banner que no se
    # recalcula es una vitrina que envejece.
    'competitivo': {'red': 0.353, 'green': 0.408, 'blue': 0.949},
}

# 🔴 LA CABECERA NUEVA DE `Ranking Temporada`, Y EL MOMENTO ES AHORA.
#
# Tiene todas las columnas que ya tenía, en un orden pensado —identidad,
# después los números grandes, después el desglose, y los servidores al
# final— más **FFA y EFA**, que faltaban.
#
# ⚠️ REHACERLA CUESTA LO QUE HAYA EN LAS COLUMNAS QUE NO SE CALCULAN, y
# medido el 22/09/2026 eso es **cero**: `Rango`, las tres de Most Wanted,
# `✅` y `Último Resultado` están **todas vacías** después del reset. Lo
# único con dato era `Rapero`, que el cálculo produce igual.
#
# Dentro de dos semanas eso deja de ser cierto y rehacerla pasa a ser una
# operación con pérdida. Por eso se hace hoy.
CAB_TEMPORADA = [
    '#', 'Rapero', 'Sv', 'Rango', 'Puntos', 'Ev', 'Win%', '🔥',
    '🥇', '🥈', '🥉', '🎖️', '4️⃣', '8️⃣', '➕',
    '🎯', '💀', '🛡️', 'Último Resultado', '✅',
] + [ver(s) for s in SERVIDORES]

CAB_PODIOS = ['#', 'Rapero', '🥇', '🥈', '🥉', 'Pts Podio', '✅',
              'Vs Ranking Temporada', 'Vs Ranking Competitivo']

# 🔴 EL MUNDIAL SE REHACE PORQUE SU EVENTO NO EXISTE. Dlx, 22/09/2026:
# *«actualizar el ranking mundial que ese evento fifa ya no se esta
# haciendo»*.
#
# La hoja traia TRES cosas mezcladas: las selecciones (1 capitan + 4
# representantes por pais), la **Fecha FIFA** —el torneo mensual— y un
# «ranking pasivo» que suma los puntos de los representantes. Lo que se
# cae es el torneo; lo que queda en pie es justamente el pasivo, que no
# necesita ningun evento: son los puntos que la gente ya hizo, sumados
# por pais.
#
# ⚠️ POR ESO PASA DE SELECCIONES A PAISES. Una seleccion es una decision
# de la Directiva —el capitan elige— y sin Fecha FIFA no compite contra
# nadie: la tabla diria quien fue elegido, no quien rindio. Sumando por
# pais la hoja mide lo mismo que su propia linea prometia y se
# recalcula sola.
CAB_MUNDIAL = ['#', 'País', 'Raperos', 'Puntos', 'Eventos', '🥇',
               'Mejor', 'Pts del mejor']


def tabla_competitivo(res, orden_temp, sv_de, piso=None, oficial=False):
    """`Ranking Competitivo`: el Score y las cinco dimensiones.

    🔴 ESTE CALCULO NO EXISTIA. El Score se **leia** del Sheet y el Sheet
    lo recibia pegado desde un lugar que ya no existe, asi que con la T1
    arrancada nadie tenia Score — y sin Score no hay rango, que es la
    regla central del proyecto: *«el rango sale del Score competitivo.
    Siempre»*, y aparece en las cuatro tarjetas.

    Vive en `sheet/competitivo.py`, con la formula verificada contra las
    138 filas reales de la pre-temporada.
    """
    from competitivo import calcular
    from comun.rangos import de_score
    from comun.requisitos import minimo
    # 🔴 EN EL COMPETITIVO NO APARECE NADIE HASTA LOS 10 EVENTOS.
    #
    # Dlx, 23/09/2026: *«mira el ranking competitivo no aparece nadie
    # hasta q tenga 10 eventos. Mira los requisitos de las tarjetas…
    # estas son preguntas con respuestas muy sencillas»*. Y es asi: el
    # requisito ya estaba escrito en `comun/requisitos.py`, sólo no se
    # aplicaba acá. La hoja listaba a **las 45**, con gente de 1 evento.
    #
    # ⚠️ ESTO RESUELVE LA INCOHERENCIA DE LAS TRES PANTALLAS. Masino, con
    # 1 evento: el Sheet decía «Rango A», la página pública «Falta 9 EV»
    # y su carta Competitiva estaba bloqueada. Con la puerta puesta, las
    # tres dicen lo mismo — el rango **es** el competitivo, y el
    # competitivo pide 10.
    #
    # ⚠️ EL 10 NO SE ESCRIBE ACA: sale de `comun/requisitos.py`, que es
    # la fuente y ya tiene su self-check.
    # ⚠️ `piso=0` TRAE A TODOS, y lo usa `construir_pool_competitivo.py`.
    # La puerta es de la **vitrina**: los pools necesitan el Score de
    # todos porque las cartas de País y Servidor —que no piden 10
    # eventos— lo usan para el OVR Nacional y para ordenar dentro del
    # rango. Leer la hoja filtrada como fuente de datos fue exactamente
    # el error que dejó a los 45 en `score: 0.0`.
    if piso is None:
        piso = minimo('competitivo', 'ev')
    # 🔴 LAS FILAS SE CANONIZAN **ANTES** DE `calcular()`, Y FALTABA. La
    # canonización se puso en `agregar()` porque es el embudo de las cinco
    # vitrinas — pero ésta no pasa por ahí: recibe las filas crudas de
    # `Resultados` y se las da a `competitivo.calcular()`, que agrupa por
    # el nombre tal cual vino de la llave.
    #
    # El síntoma: `temporada_pool.json` decía `Makmah` y
    # `competitivo_pool.json` decía `Makma` **el mismo día y desde la misma
    # hoja**. Y eso rompe cosas que no se ven: `bot/rehacer.py` busca a la
    # persona en el pool competitivo, así que «rehacer las cartas de
    # Makmah» contestaba *«no está en el pool»* teniéndolo.
    #
    # ⚠️ Y NO SE ARREGLA EN `competitivo.py`: `rankings` lo importa, así
    # que importar al revés sería un ciclo. Se arregla acá, que es donde
    # las filas entran.
    res = [list(f[:4]) + [canon(str(f[4]).strip())] + list(f[5:])
           if len(f) > 4 else f for f in res]
    c = {q: v for q, v in calcular(res).items() if (v.get('ev') or 0) >= piso}
    filas = []
    for quien, v in c.items():
        # 🔴 LA HOJA QUE **DECIDE** EL RANGO NO LO MOSTRABA. Tiene el
        # Score y las cinco dimensiones, o sea todo lo que hace falta
        # para saber la letra, y la letra no estaba en ninguna columna.
        # La regla del proyecto es que el rango sale de acá —*«el rango
        # sale del Score competitivo. Siempre»*— así que esconderlo
        # justo en su propia hoja obliga a cruzarla con otra.
        filas.append((v['score'], [
            0, quien, ver(sv_de.get(quien, '')), de_score(v['score']),
            v['ev'], v['score'], v['conf'],
            v['E'], v['C'], v['Dm'], v['T'], v['V'],
            _texto_pos(orden_temp.get(quien)),
        ]))
    filas.sort(key=lambda x: -x[0])
    # 🔑 fuera de concurso: el `#` es de los miembros (ver `_numerar_filas`)
    return _numerar_filas([f for _s, f in filas], oficial)


def _texto_pos(v):
    """`3` -> `3º`, vacío -> ''. Para las columnas «Vs Ranking X»."""
    return '%dº' % v if v else ''


#: lo que va en el `#` de quien está fuera de concurso
FUERA = '—'


def _verificados():
    """El módulo del portón (`bot/verificados.py`), o `None` si no se puede importar."""
    try:
        _b = os.path.join(BASE, 'bot')
        if _b not in sys.path:
            sys.path.insert(0, _b)
        import verificados as _V
        return _V
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude abrir el portón (%s): numero a todos' % str(e)[:80])
        return None


def _oficial():
    """`f(nombre) -> bool` del portón, o `None` si no se sabe.

    ⚠️ SIN EL DATO NO SE LE SACA EL NÚMERO A NADIE: `None` numera a todos,
    como antes de «fuera de concurso». Un corte de Discord no puede
    convertirse en 96 personas sin puesto.
    """
    _V = _verificados()
    return _V.por_nombre() if _V else None


def _puestos(nombres, oficial=False):
    """Los puestos oficiales de `nombres`, en ese orden (`None` = fuera de concurso).

    La regla vive en `verificados.numerar()`; acá sólo se le pregunta.
    `oficial=False` lo pregunta al portón; `None` numera a todos (el
    self-check lo usa así, sin red ni archivos).
    """
    if oficial is False:
        oficial = _oficial()
    _V = _verificados()
    if _V is None:
        return list(range(1, len(nombres) + 1))
    return _V.numerar(nombres, oficial)


def _orden_oficial(archivo, oficial):
    """`{rapero: puesto oficial}` de un pool de `datos/`, en su orden (`pos`)."""
    try:
        with io.open(os.path.join(BASE, 'datos', archivo), encoding='utf-8') as f:
            pool = [x for x in json.load(f) if x.get('raw') and x.get('pos')]
    except (OSError, ValueError):
        return {}
    pool.sort(key=lambda x: x['pos'])
    return {x['raw']: n for x, n in zip(pool, _puestos([x['raw'] for x in pool], oficial)) if n}


def _numerar_filas(filas, oficial=False):
    """Pone el `#` (columna 0) de una vitrina ya ordenada: número o «—»."""
    for f, n in zip(filas, _puestos([f[1] for f in filas], oficial)):
        f[0] = n if n else FUERA
    return filas


def tabla_podios(ag, orden_temp, orden_comp, oficial=False):
    """`Ranking Podios`: quién sube más al podio. Filas ya ordenadas.

    ⚠️ `Pts Podio` NO ES `Puntos`. Es lo que el propio encabezado de la
    hoja dice —*«solo cuentan 1ros, 2dos y 3ros»*—: un puntaje del
    podio, no la suma de la temporada. Se arma con la escala que la hoja
    ya usaba: 5 por oro, 3 por plata, 1 por bronce.
    """
    filas = []
    for quien, v in ag.items():
        oro, pla, bro = v.get('🥇', 0), v.get('🥈', 0), v.get('🥉', 0)
        if not (oro or pla or bro):
            continue                      # sin podio no entra a esta hoja
        pts = oro * 5 + pla * 3 + bro * 1
        filas.append((pts, oro, [
            0, quien, oro or '', pla or '', bro or '', pts, '',
            _texto_pos(orden_temp.get(quien)),
            _texto_pos(orden_comp.get(quien)),
        ]))
    # ⚠️ EMPATE POR ORO. Con los mismos puntos de podio, gana el que
    # tiene mas primeros puestos: es lo que la hoja se llama.
    filas.sort(key=lambda x: (-x[0], -x[1]))
    return _numerar_filas([f for _p, _o, f in filas], oficial)


def tabla_duelos(ag, rangos, oficial=False):
    """`Ranking Duelos`: quién ganó más duelos. Dlx lo pidió el 22/09.

    ⚠️ SE ORDENA POR GANADOS Y NO POR Win%. Un 1/1 da 100 % y no dice
    nada; la pregunta que Dlx hizo es *«quién tiene más duelos
    ganados»*. El Win% va igual, como columna.

    ⚠️ Y SOLO ENTRA QUIEN PELEO AL MENOS UNO. Una tabla de duelos llena
    de ceros esconde a los que sí pelearon.
    """
    filas = []
    for quien, v in ag.items():
        j = int(v.get('_dj') or 0)
        if not j:
            continue
        g = int(v.get('_dg') or 0)
        filas.append((g, j and 1.0 * g / j, [
            0, quien, ver(v.get('Sv', '')), j, g, int(v.get('_dp') or 0),
            # ⚠️ EN DUELOS, LA RACHA DE DUELOS: hasta que Dlx diga si esta
            # vitrina también pasa a la de eventos, se queda con lo suyo
            v.get('Win%', ''), v.get('_racha_duelos', ''), rangos.get(quien, ''),
        ]))
    filas.sort(key=lambda x: (-x[0], -x[1]))
    return _numerar_filas([f for _g, _w, f in filas], oficial)


def tabla_mundial(ag, pais_de):
    """`Ranking Mundial`: los países, por los puntos que su gente hizo.

    `pais_de` es `{rapero: 'Argentina'}`. Ver `CAB_MUNDIAL` arriba por
    qué esta hoja dejó de ser selecciones.

    ⚠️ `Raperos` ES CUÁNTOS APORTARON, no cuántos hay en el padrón. Un
    país con 33 personas y 2 compitiendo tiene 2 acá, y esa es la
    respuesta honesta: la tabla mide lo que se hizo esta temporada.
    """
    por = {}
    for quien, v in ag.items():
        p = (pais_de.get(quien) or '').strip()
        if not p:
            continue
        d = por.setdefault(p, {'n': 0, 'pts': 0, 'ev': 0, 'oro': 0,
                               'mejor': '', 'mejor_pts': -1})
        d['n'] += 1
        d['pts'] += int(v.get('Puntos') or 0)
        d['ev'] += int(v.get('Ev') or 0)
        d['oro'] += int(v.get('🥇') or 0)
        if int(v.get('Puntos') or 0) > d['mejor_pts']:
            d['mejor'], d['mejor_pts'] = quien, int(v.get('Puntos') or 0)
    filas = sorted(por.items(), key=lambda kv: -kv[1]['pts'])
    out = []
    for n, (p, d) in enumerate(filas, 1):
        out.append([n, p, d['n'], d['pts'], d['ev'], d['oro'] or '',
                    d['mejor'], d['mejor_pts'] if d['mejor_pts'] >= 0 else ''])
    return out


def _api(metodo, sid, cola, **kw):
    """Una llamada a la API de Sheets, con reintento por cuota.

    ⚠️ ESCRIBIR TAMBIÉN TIENE CUOTA —60 por minuto— y el paso que viste
    las cinco vitrinas manda varios `batchUpdate` seguidos. Ver `_leer`.
    """
    from reintentar import leer as _reint

    def _pedir():
        import requests
        from escribir import token
        r = requests.request(metodo, 'https://sheets.googleapis.com/v4'
                             '/spreadsheets/%s%s' % (sid, cola),
                             headers={'Authorization': 'Bearer ' + token()},
                             timeout=120, **kw)
        if r.status_code >= 300:
            # ⚠️ EL CÓDIGO VA EN EL TEXTO porque `reintentar._es_cuota()`
            # busca «429» ahí. Un `RuntimeError` que sólo diga «falló»
            # se reintentaría nunca.
            raise RuntimeError('%s %s -> %s: %s'
                               % (metodo, cola[:60], r.status_code,
                                  r.text[:200]))
        return r.json() if r.content else {}
    # ⚠️ UN `batchUpdate` CAMBIA LA ESTRUCTURA —bandas, condicionales,
    # pestañas—, así que la metadata guardada deja de valer. Ver `_meta()`.
    if metodo != 'GET' and ':batchUpdate' in cola:
        _META.pop(sid, None)
    return _reint(_pedir)


#: la metadata de cada documento, por corrida. Ver `_meta()`.
_META = {}


def _meta(sid, refresco=False):
    """`{pestaña: su metadata}` del documento: propiedades, bandas y
    reglas condicionales. **Una** lectura, **con** reintento.

    🔴 ERAN CUATRO `requests.get` SUELTOS Y NINGUNO REINTENTABA:
    `hoja_existe()`, `crear_hoja()`, `_hoja_id()` y `_adornos()`. Medido
    el 24/09/2026: el paso de Podios/Duelos/Mundial murió **en tres de
    cuatro corridas seguidas** —de las 2:22 PM a las 3:52 PM ET—, las
    tres en uno de estos dos: `?fields=sheets.properties` y
    `?fields=sheets(…bandedRanges…)`. `_leer()` y `_api()` tenían su
    reintento; la lectura que falló no pasaba por ninguno. Ninguna
    corrida figuró como fallida: el ciclo sigue, y las tres vitrinas se
    quedaron con los números de la corrida anterior.

    ⚠️ Y SE PEDÍAN DE A DOS POR HOJA, DOS VECES POR HOJA. `rehacer_hoja()`
    pedía la pestaña y después sus adornos, y `vestir()` las dos cosas
    otra vez: cuatro lecturas de metadata por vitrina, con la cuota en 60
    por minuto. Ahora es una, que se guarda hasta el próximo
    `batchUpdate` —que es lo único que la cambia—.
    """
    if refresco or sid not in _META:
        d = _api('GET', sid, '?fields=sheets(properties,'
                 'bandedRanges.bandedRangeId,conditionalFormats)')
        _META[sid] = {x['properties']['title']: x
                      for x in d.get('sheets') or []}
    return _META[sid]


def _mismo(mandado, leido):
    """¿La celda quedó con lo que se mandó? Compara número con número.

    🔴 `'32.0'` CONTRA `'32'` NO ES UN FALLO, Y SE REPORTABA COMO UNO.
    Sheets guarda un número y lo devuelve en su forma corta: mandarle
    `32.0` y leer `32` es la misma celda. Medido el 23/09/2026 en
    `Ranking Competitivo`: **«🔴 2 celda(s) no entraron»** con las dos
    bien escritas — las dimensiones son floats y las que caen redondas
    pierden el `.0` al volver.

    ⚠️ ES LA ALARMA FALSA DE SIEMPRE, y su costo no es el ruido: es que
    un verificador que grita por algo correcto **enseña a ignorarlo**, y
    el día que una celda de verdad no entre nadie va a mirar. Es la
    lección de las 188 del `audit` y la de los avisos repetidos.

    ⚠️ Y NO SE AFLOJA MÁS QUE ESO: si alguno de los dos no es un número,
    se compara el texto tal cual. `'12/16'` tiene que seguir siendo
    distinto de una fecha.
    """
    a, b = str(mandado).strip(), str(leido).strip()
    if a == b:
        return True
    try:
        return float(a) == float(b)
    except (TypeError, ValueError):
        return False


def alias_vivos(hoja=None, sid=None):
    """Los nombres de una vitrina que siguen siendo un ALIAS de otro.

    🔴 EXISTE PORQUE UNA CELDA NO ENTRO Y EL VERIFICADOR DIJO QUE SI.
    El 24/09/2026 se declaró `XXXXX -> Xubaru`, `escribir_vitrina()`
    mandó `Xubaru` en la fila 11 —comprobado interceptando la llamada— y
    contestó **0 celdas malas**, «74 quedaron», «la vitrina quedó como se
    calculó». La hoja seguía diciendo `XXXXX 🇳🇴`. En la misma
    corrida `Fokox -> Focox` y `gekto -> Presagio` sí entraron, así que no
    fue el mapa ni la tabla: fue **esa celda**. Repetir el comando lo
    arregló y no se pudo reproducir.

    ⚠️ NO SE SABE POR QUE, Y ESTE CHEQUEO NO LO AVERIGUA. Lo que hace es
    convertirlo en ruido en vez de silencio: `_mismo()` compara lo que
    mandé contra lo que leí, o sea que si el problema está **en la
    lectura** las dos mitades se equivocan juntas y la comparación pasa.
    Esto pregunta otra cosa —¿quedó algún alias vivo en la hoja?— con una
    lectura nueva y contra `datos/akas.json`, que es la fuente.

    ⚠️ Y CAZA UN SEGUNDO CASO, que es el que va a volver: declarar un
    alias nuevo y olvidar reescribir la vitrina. Ahí no falla nada
    tampoco — la hoja sigue mostrando a la misma persona dos veces.

    Devuelve `[(nombre_en_la_hoja, nombre_real), …]`, vacío si está bien.
    """
    hoja = hoja or HOJA
    fila = fila_cabecera(hoja)
    v = _leer(sid or OFICIAL, '%s!A%d:C300' % (hoja, fila))
    # ⚠️ la columna del nombre se BUSCA, como en todo el resto de este
    # archivo: un índice escrito describe el diseño de la hoja de hoy.
    cab = v[0] if v else []
    try:
        c = [str(x).strip().lower() for x in cab].index('rapero')
    except ValueError:
        c = 1
    malos = []
    for f in v[1:]:
        n = str(f[c]).strip() if len(f) > c else ''
        if not n:
            continue
        real = canon(n)
        if real and _norm(real) != _norm(n):
            malos.append((n, real))
    return malos


def escribir_vitrina(filas, cab, sid=None, hoja=None, fila_cab=None):
    """Reemplaza `Ranking Temporada` por `filas`. Devuelve qué pasó.

    Los tres últimos son para `--ensayo`, que corre **este mismo código**
    contra una pestaña de prueba. Un escritor que sólo se va a ejecutar
    una vez, el día del reset, y nunca antes, es un escritor que se
    estrena con gente mirando.

    🔴 SE ESCRIBE PRIMERO Y SE LIMPIA LA COLA DESPUES, en ese orden, y
    no es cosmético. Al revés —limpiar y después escribir— hay un
    instante en que la vitrina pública está **vacía**, y si el segundo
    pedido falla se queda así. Escribiendo primero, lo peor que puede
    pasar es una tabla completa con filas viejas colgando debajo, que la
    corrida siguiente arregla sola.

    ⚠️ Y LA COLA HAY QUE LIMPIARLA. La tabla se reordena y **encoge**:
    escribir 100 filas sobre 138 deja 38 fantasmas abajo, con su `#`
    viejo, y nada falla. Es el mismo error que este repo ya documentó en
    los conteos por archivos: lo que quedó de antes se lee como si fuera
    de ahora.

    ⚠️ SE VERIFICA LEYENDO. Un 200 dice que la API aceptó el pedido, no
    que la hoja quedó como se pidió — `escribir.poner()` tiene medido el
    caso de la celda combinada que se traga los valores en silencio.
    """
    sid = sid or OFICIAL
    hoja = hoja or HOJA
    fila_cab = fila_cabecera(hoja) if fila_cab is None else fila_cab
    n = len(filas)
    ancho = len(cab)
    fin = fila_cab + n
    cuerpo = [list(f) + [''] * (ancho - len(f)) for f in filas]

    _api('PUT', sid,
         '/values/%s?valueInputOption=RAW'
         % _q("%s!A%d:%s%d" % (hoja, fila_cab + 1, _col(ancho), fin)),
         json={'values': cuerpo})
    _api('POST', sid,
         '/values/%s:clear' % _q('%s!A%d:%s' % (hoja, fin + 1, _col(ancho))),
         json={})

    leido = _leer(sid, '%s!A%d:%s' % (hoja, fila_cab + 1, _col(ancho)))
    vivas = [f for f in leido if any(str(c).strip() for c in f)]
    malas = []
    for i, esperada in enumerate(cuerpo):
        real = list(leido[i]) if i < len(leido) else []
        for j, val in enumerate(esperada):
            got = str(real[j]) if j < len(real) else ''
            if not _mismo(val, got):
                malas.append('fila %d col %s: mandé %r y quedó %r'
                             % (fila_cab + 1 + i, _col(j + 1),
                                str(val)[:14], got[:14]))
    return {'escritas': n, 'quedaron': len(vivas), 'malas': malas[:8],
            'total_malas': len(malas)}


#: la huella del diseño con que se vistió cada vitrina. Ver `huella_diseno()`.
DISENO = os.path.join(BASE, 'datos', 'vitrinas_diseno.json')


def huella_diseno(cab, filas):
    """Lo que `vestir()` le mandaría a esa vitrina, resumido en 12 caracteres.

    🔴 UNA CACHÉ QUE MIRA LOS DATOS NO VE EL CÓDIGO, y `ya_dice()` miraba
    sólo los datos: si cambia `sheet/estilo.py` —un color, una banda— y los
    números no, la vitrina decía «igual» y el diseño nuevo no se aplicaba
    hasta el próximo evento. Es la forma que `CLAUDE.md` documenta con las
    cartas. Se hashea lo que se mandaría (con la hoja 0, para que no dependa
    del id), así que cualquier cambio de diseño cambia la huella.
    """
    import hashlib
    pet = (estilo.formato(0, cab, len(filas)) + estilo.por_fila(0, cab, filas)
           + estilo.condicionales(0, cab, len(filas)))
    return hashlib.sha1(json.dumps(pet, sort_keys=True, ensure_ascii=False,
                                   default=str).encode('utf-8')).hexdigest()[:12]


def _disenos():
    try:
        with io.open(DISENO, encoding='utf-8') as f:
            return json.load(f) or {}
    except (OSError, ValueError):
        return {}


def anotar_diseno(hoja, cab, filas):
    """Guarda con qué diseño quedó vestida esa vitrina."""
    d = _disenos()
    d[hoja] = huella_diseno(cab, filas)
    try:
        with io.open(DISENO, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(d, f, ensure_ascii=False, indent=1, sort_keys=True)
            f.write('\n')
    except OSError:
        pass


def ya_dice(sid, hoja, fila_cab, cab, filas, leido=None):
    """¿La vitrina ya dice exactamente `filas`, con esa cabecera y vestida?

    🔴 LAS CINCO VITRINAS SE REESCRIBÍAN EN CADA CORRIDA, IGUALES. Medido el
    28/09/2026 leyendo el log de una corrida quieta: el paso 1c tardaba 37 s
    en escribir, leer de vuelta y volver a vestir cinco hojas que no habían
    cambiado —el Sheet sólo cambia cuando entra un evento—, con la cuota en
    60 pedidos por minuto que ya tumbó corridas enteras.

    ⚠️ SE COMPARA COMO VERIFICA `escribir_vitrina()`: celda por celda con
    `_mismo()`, contra lo que la hoja muestra. Y la cola cuenta —una fila
    vieja colgando abajo es un cambio—.

    ⚠️ Y TIENE QUE ESTAR VESTIDA: si una corrida escribió y el diseño falló,
    los datos ya coinciden y sin esto nunca se volvería a vestir.

    ⚠️ Y CON EL MISMO DISEÑO: ver `huella_diseno()`. Se pregunta primero
    porque no cuesta ninguna lectura.

    `leido` evita la lectura cuando quien llama ya leyó el cuerpo (desde la
    fila siguiente a la cabecera): es lo que hace `tabla_nueva()`.
    """
    if _disenos().get(hoja) != huella_diseno(cab, filas):
        return False
    ancho = len(cab)
    if leido is None:
        todo = _leer(sid, '%s!A%d:%s' % (hoja, fila_cab, _col(ancho)))
        if not todo or [str(c).strip() for c in todo[0]][:ancho] != \
                [str(c).strip() for c in cab]:
            return False
        leido = todo[1:]
    if len(leido) != len(filas):
        return False
    for f, g in zip(filas, leido):
        f = list(f) + [''] * (ancho - len(f))
        g = list(g) + [''] * (ancho - len(g))
        if not all(_mismo(a, b) for a, b in zip(f[:ancho], g[:ancho])):
            return False
    bandas, _n = _adornos(sid, hoja)
    return bool(bandas)


def hoja_existe(sid, nombre):
    """`True` si esa pestaña está en el documento. Ver `_meta()`."""
    return nombre in _meta(sid)


def crear_hoja(sid, nombre, cab, color=None):
    """Crea la pestaña con su cabecera congelada. No hace nada si ya está.

    ⚠️ CABECERA EN LA FILA 1 Y CONGELADA, que es como tienen que nacer
    las hojas nuevas. Las viejas la tienen en la 16, la 12 y la 11, con
    un banner arriba, y eso es lo que obliga a que cada script lleve
    escrito en qué fila empieza cada una.
    """
    if hoja_existe(sid, nombre):
        return False
    _api('POST', sid, ':batchUpdate', json={'requests': [
        {'addSheet': {'properties': {
            'title': nombre,
            'gridProperties': {'rowCount': 1000, 'columnCount': max(len(cab), 12),
                               'frozenRowCount': 1},
            'tabColorStyle': {'rgbColor': color or {'red': 0.35, 'green': 0.40,
                                                    'blue': 0.95}},
        }}}]})
    _api('PUT', sid, '/values/%s?valueInputOption=RAW'
         % _q('%s!A1:%s1' % (nombre, _col(len(cab)))), json={'values': [cab]})
    # la cabecera, con el mismo navy de las otras hojas
    hid = ((_meta(sid).get(nombre) or {}).get('properties') or {}).get('sheetId')
    if hid is not None:
        _api('POST', sid, ':batchUpdate', json={'requests': [
            {'repeatCell': {
                'range': {'sheetId': hid, 'startRowIndex': 0, 'endRowIndex': 1},
                'cell': {'userEnteredFormat': {
                    'backgroundColorStyle': {'rgbColor': {
                        'red': 0.118, 'green': 0.118, 'blue': 0.173}},
                    'textFormat': {'bold': True, 'foregroundColorStyle': {
                        'rgbColor': {'red': 1, 'green': 1, 'blue': 1}}},
                }},
                'fields': 'userEnteredFormat(backgroundColorStyle,textFormat)',
            }}]})
    return True


def _hoja_id(sid, nombre):
    """Las propiedades de esa pestaña, o `None`. Ver `_meta()`."""
    x = _meta(sid).get(nombre)
    return x['properties'] if x else None


def _adornos(sid, nombre):
    """Las bandas y las reglas condicionales que la hoja YA tiene.

    🔴 HAY QUE SACARLAS ANTES DE PONER LAS NUEVAS, y las dos fallan
    distinto. `addBanding` sobre una hoja que ya tiene una banda da
    **400 `You can't add a banded range that overlaps`** y con eso se cae
    el batch entero: o sea que la primera corrida deja la vitrina linda y
    la segunda la rompe. Las condicionales **no** fallan, se apilan: a la
    décima corrida la hoja tiene diez reglas iguales, y eso sí se nota
    porque Sheets se pone lento.

    ⚠️ `updateCells` con `userEnteredFormat` NO las borra: banding y
    condicionales son objetos de la hoja, no formato de celda. Es por eso
    que `rehacer_hoja()` las dejaba pasar aunque limpie todo.
    """
    x = _meta(sid).get(nombre) or {}
    return ([b['bandedRangeId'] for b in x.get('bandedRanges', [])],
            len(x.get('conditionalFormats', [])))


def rehacer_hoja(sid, nombre, cab, filas, color=None):
    """Deja la hoja con cabecera en la fila 1, congelada y SIN merges.

    🔴 ESTA ES LA PRIMITIVA DEL REDISEÑO, y nació de un fallo medido.
    Escribir el `Ranking Mundial` nuevo sobre el viejo mandó 8 filas y
    **31 celdas volvieron vacías**: la maqueta de selecciones tiene
    celdas combinadas, y una combinada se traga lo que le escribís sin
    devolver ningún error. `escribir_vitrina()` lo detecta porque
    verifica leyendo — si no, la hoja habría quedado a medias y el
    informe habría dicho «8 escritas».

    ⚠️ POR ESO SE DESARMAN LOS MERGES PRIMERO. Pisar celdas no alcanza
    cuando la hoja vieja tiene otra forma; hay que rehacerla.

    ⚠️ Y EL ORDEN ES: desarmar, limpiar, escribir. Limpiar al final
    dejaría la tabla nueva y después la borraría.
    """
    props = _hoja_id(sid, nombre)
    if props is None:
        crear_hoja(sid, nombre, cab, color)
        props = _hoja_id(sid, nombre)
    hid = props['sheetId']
    filas_hoja = props['gridProperties']['rowCount']
    cols_hoja = props['gridProperties']['columnCount']
    ancho = max(len(cab), 1)

    bandas, n_cond = _adornos(sid, nombre)
    peticiones = [{'unmergeCells': {'range': {'sheetId': hid}}}]
    # ⚠️ LAS CONDICIONALES SE BORRAN DE ATRAS PARA ADELANTE. Borrar la 0
    # corre las demas un lugar, asi que borrar 0,1,2 saltea la del medio
    # y deja la mitad puestas. Es el mismo error que borrar de una lista
    # mientras se la recorre.
    peticiones += [{'deleteConditionalFormatRule': {'sheetId': hid, 'index': i}}
                   for i in range(n_cond - 1, -1, -1)]
    peticiones += [{'deleteBanding': {'bandedRangeId': b}} for b in bandas]
    peticiones.append({'updateCells': {'range': {'sheetId': hid},
                                       'fields': 'userEnteredValue,userEnteredFormat'}})
    if color:
        peticiones.append({'updateSheetProperties': {
            'properties': {'sheetId': hid, 'tabColorStyle': {'rgbColor': color}},
            'fields': 'tabColorStyle'}})
    _api('POST', sid, ':batchUpdate', json={'requests': peticiones})

    _api('PUT', sid, '/values/%s?valueInputOption=RAW'
         % _q('%s!A1:%s1' % (nombre, _col(ancho))), json={'values': [cab]})
    escritas = escribir_vitrina(filas, cab, sid=sid, hoja=nombre, fila_cab=1)
    # ⚠️ LIMPIA: el batch de arriba ya le sacó bandas y condicionales, así
    # que preguntarle cuáles tiene es una lectura que contesta «ninguna».
    vestir(sid, nombre, cab, filas, hid=hid, limpia=True)
    return escritas, (filas_hoja, cols_hoja)


def vestir(sid, nombre, cab, filas, hid=None, limpia=False):
    """Le pone el diseño a una vitrina ya escrita. Ver `sheet/estilo.py`.

    🔴 LO LLAMAN LAS DOS RUTAS, Y ESO ES EL PUNTO. `Ranking Temporada` y
    `Ranking Podios` no se rehacen —conservan columnas que no se
    calculan— así que pasan por `escribir_vitrina()` y se quedaban
    **sin** el rediseño. Medido el 23/09/2026 leyendo la planilla: las
    tres rehechas tenían banda y dos columnas congeladas, y las dos que
    más se miran seguían igual que antes.

    ⚠️ ERA EXACTAMENTE «el rediseño no se nota»: se notaba en las tres
    hojas que nadie abre y no en la portada. Dlx pidió que se note.

    ⚠️ EL ESTILO VA **DESPUES** DE ESCRIBIR: `por_fila()` pinta la celda
    de `Rango` con el color de ese rango, o sea que necesita los valores
    puestos, y `formato()` necesita cuántas filas hay para no pedir
    bandas sobre un rango vacío — que es un 400 que tumba el batch.
    """
    if hid is None:
        props = _hoja_id(sid, nombre)
        if props is None:
            return False
        hid = props['sheetId']
    # limpiar lo de antes: las bandas chocan y las condicionales se apilan
    bandas, n_cond = ([], 0) if limpia else _adornos(sid, nombre)
    previas = ([{'deleteConditionalFormatRule': {'sheetId': hid, 'index': i}}
                for i in range(n_cond - 1, -1, -1)]
               + [{'deleteBanding': {'bandedRangeId': b}} for b in bandas])
    pet = previas + (estilo.formato(hid, cab, len(filas))
                     + estilo.por_fila(hid, cab, filas)
                     + estilo.condicionales(hid, cab, len(filas)))
    if pet:
        _api('POST', sid, ':batchUpdate', json={'requests': pet})
    return True


def rehacer_estructura(dry=True):
    """Pone `Ranking Temporada` y `Ranking Podios` con la cabecera arriba.

    🔴 ES LA MITAD ESTRUCTURAL DEL REDISEÑO. Las vitrinas viejas tienen
    la cabecera en la fila 16, la 12 y la 11, con un banner arriba y
    celdas combinadas — y ese banner **se pega a mano**, así que miente
    apenas cambian los datos: el de Podios seguía diciendo *«Zignos — 99
    pts»* y *«Axinu — 24 oros»*, números de la pre-temporada, con la T1
    ya arrancada.

    🏆 Y DESDE EL 12/11/2026 NO SE CORRE: las vitrinas ya no viven en el Sheet (etapa 5b), su archivo tiene la
    cabecera en la 1 siempre y el Sheet quedó congelado como estaba.

    ⚠️ NO BORRA LO QUE NO SE PUEDE RECALCULAR: se comprueba antes. Ver
    `CAB_TEMPORADA`, donde está medido que hoy no hay nada que perder.

    ⚠️ Y DESPUÉS HAY QUE VOLVER A ESCRIBIR EL CUERPO. Esto deja la hoja
    con su cabecera nueva y vacía; `tabla_nueva()` la lee y la llena.
    """
    if _sin_sheet(HOJA) or _sin_sheet('Ranking Podios'):
        return {'freno': 'las vitrinas ya no viven en el Sheet (etapa 5b): no hay estructura que rehacer'}
    pendientes = []
    cab_vieja = cabecera_oficial()
    # 🔴 LA COMPROBACIÓN, ANTES DE TOCAR NADA: ninguna columna que no se
    # calcule puede tener datos. Si los tiene, esto no corre.
    v = _leer(OFICIAL, '%s!A%d:%s' % (HOJA, fila_cabecera(HOJA) + 1, HASTA))
    icol = {c: i for i, c in enumerate(cab_vieja)}
    con_datos = []
    for c in ARRASTRE:
        if c == 'Rapero':
            continue                  # se recalcula
        i = icol.get(c)
        if i is None:
            continue
        n = sum(1 for f in v if len(f) > i and str(f[i]).strip()
                and len(f) > 1 and str(f[1]).strip())
        if n:
            con_datos.append('%s (%d)' % (c, n))
    if con_datos:
        return {'freno': 'hay columnas con datos que no se recalculan: %s'
                         % ', '.join(con_datos)}

    # ⚠️ `ver(c)`: la cabecera vieja dice SR donde la nueva dice SNK, y es la misma columna
    faltan = [c for c in cab_vieja if c and ver(c) not in CAB_TEMPORADA]
    if faltan:
        return {'freno': 'la cabecera nueva perdería %s' % ', '.join(faltan)}

    # los tonos que la planilla ya usa: el ámbar de las bandas y el
    # dorado de los podios
    pendientes.append((HOJA, CAB_TEMPORADA,
                       {'red': 0.722, 'green': 0.525, 'blue': 0.043}))
    pendientes.append(('Ranking Podios', CAB_PODIOS,
                       {'red': 0.898, 'green': 0.725, 'blue': 0.290}))
    if dry:
        return {'haria': [(n, len(c)) for n, c, _x in pendientes],
                'cab_vieja': len(cab_vieja), 'cab_nueva': len(CAB_TEMPORADA),
                'agrega': [c for c in CAB_TEMPORADA if c not in cab_vieja]}
    out = {}
    for nombre, cab, color in pendientes:
        r, _ = rehacer_hoja(OFICIAL, nombre, cab, [], color=color)
        out[nombre] = r
    return out


def identidad():
    """`(pais_de, rango_de)` por nombre de rapero, desde el padrón y el pool.

    ⚠️ EL PAIS SALE DEL PADRON Y EL RANGO DEL POOL COMPETITIVO, y no es
    lo mismo preguntarle a los dos: el país es identidad y está para
    todos, el rango sale del Score y **sólo lo tiene quien compite**.
    Mezclarlos daría un rango inventado para quien no tiene Score.
    """
    pais, rango = {}, {}
    # 🔴 EL NOMBRE DEL PAIS SALE DE `datos/padron.json` Y NO DE
    # `padron.seguro()`, que trae `cc` —el codigo ISO— y no el nombre.
    # Pedirle `pais` a esa fila devuelve **cadena vacia sin fallar**, y
    # con eso el Ranking Mundial salia con **cero paises** teniendo
    # quince personas con puntos. Es la forma de siempre: el dato estaba
    # y se pedia por otro nombre.
    try:
        p = os.path.join(BASE, 'datos', 'padron.json')
        with io.open(p, encoding='utf-8') as f:
            for x in json.load(f):
                if x.get('raw'):
                    pais[x['raw']] = (x.get('pais') or '').strip()
    except (OSError, ValueError):
        pass
    try:
        p = os.path.join(BASE, 'datos', 'competitivo_pool.json')
        with io.open(p, encoding='utf-8') as f:
            for x in json.load(f):
                if x.get('raw'):
                    rango[x['raw']] = x.get('rango') or ''
    except (OSError, ValueError):
        pass
    return pais, rango


def escribir_todas(dry=True):
    """Recalcula y escribe Podios, Duelos y Mundial. `{hoja: resultado}`.

    ⚠️ `Ranking Temporada` NO ENTRA ACA: tiene arrastre de columnas que
    no se calculan —`Rango`, las tres de Most Wanted— y por eso su
    escritura pasa por `tabla_nueva()`, que las conserva. Estas tres se
    calculan enteras, así que no hay nada que arrastrar.
    """
    import espejo_t1 as EJ
    # ✋ con los ajustes a mano para los Puntos (`sheet/ajustes_mano.py`); todo lo demás, sólo los eventos jugados
    # 🏁 y sólo lo que suma a la temporada, como `tabla_nueva()`
    res_aj = EJ.fuente('Resultados', 'rankings', ajustes=True, temporada=True)
    uno = EJ.fuente('1v1', 'rankings', temporada=True)
    res = _AJ.sin_ajustes(res_aj)
    # los mismos Puntos que la Temporada: con multiplicadores y MW
    ag = agregar_temporada(res_aj, uno)
    # 🔑 Y LO DE CADA UNO EN CADA SERVIDOR, para su carta de Servidor (Dlx, 03/10/2026). Ver `por_servidor()`. No frena
    # las vitrinas: si falla, la carta sigue con lo que había
    if not dry:
        try:
            ps = por_servidor(res_aj, uno, ag=ag)
            # 🏷️ Y LOS HECHOS DEL TAG DE CADA SERVIDOR, en el mismo archivo (14/10/2026): finales ahí, si jugó el
            # primer evento, si le ganó al dueño… (`sheet/hechos_tags.servidor()`). En el mismo archivo y no en otro
            # porque el sello de la Servidor ya hashea entero lo de cada servidor (`que_cambio.huellas()`, `psv=`).
            # Sin ellos la carta sale con la cascada de la fila: no frena nada
            try:
                import hechos_tags as _HT
                ps = _HT.con_hechos(ps)
            except Exception as e:                       # noqa: BLE001
                print('   ⚠️ sin los hechos de los TAG de la Servidor (%s)' % str(e)[:80])
            if escribir_por_servidor(ps):
                print('   ✓ datos/por_servidor.json: lo de cada uno en cada servidor')
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ no pude calcular lo de cada servidor (%s)' % str(e)[:80])
    pais_de, _rango_pool = identidad()
    # 🔴 UN SOLO ORIGEN PARA EL RANGO, Y EL POOL DEJA DE SER RESPALDO.
    #
    # `identidad()` lo saca de `datos/competitivo_pool.json`, que **no
    # tiene la puerta de los 10 eventos**. Mientras `rangos_de()` daba
    # letra a todos daba igual cuál ganara; con la puerta puesta el pool
    # se volvió una gotera: medido el 23/09/2026, `Ranking Temporada`
    # quedó con 0 letras y `Ranking Duelos` con **5**, sacadas de ahí.
    #
    # ⚠️ Y UN RESPALDO QUE NO SIGUE LA REGLA NO ES UN RESPALDO: sirve el
    # dato justo cuando la regla dice que no hay dato. Quien no aparece
    # en `Resultados` tampoco tiene Score, así que no pierde ninguna
    # letra que hubiera ganado.
    rango_de = rangos_de(res)

    # el puesto OFICIAL de cada uno en las dos tablas grandes, para las
    # columnas «Vs Ranking …»
    # 🔴 SALÍA DE LOS PUNTOS, y la Temporada se ordena por OVR: la columna
    # decía otro número que la hoja de al lado. Ahora sale del pool —el
    # mismo orden que la carta y la página— y con «fuera de concurso».
    oficial = _oficial()
    orden_temp = _orden_oficial('temporada_pool.json', oficial)
    orden_comp = _orden_oficial('competitivo_pool.json', oficial)

    sv_de = {k: v.get('Sv', '') for k, v in ag.items()}
    trabajos = [
        ('competitivo', tabla_competitivo(res, orden_temp, sv_de, oficial=oficial),
         CAB_COMPETITIVO),
        ('podios', tabla_podios(ag, orden_temp, orden_comp, oficial=oficial), None),
        ('duelos', tabla_duelos(ag, rango_de, oficial=oficial), CAB_DUELOS),
        ('mundial', tabla_mundial(ag, pais_de), CAB_MUNDIAL),
    ]
    out = {}
    for cual, filas, cab in trabajos:
        nombre = NOMBRE[cual]
        # ⚠️ LAS QUE SE REHACEN TIENEN LA CABECERA EN LA FILA 1 SIEMPRE
        # —`rehacer_hoja()` la pone ahí—, así que buscarla es una lectura
        # que no cambia nada. Tres de cuatro, con la cuota en 60 por minuto.
        fila_cab = 1 if cual in REHACER else fila_cabecera(nombre)
        if cab is None:
            cab = cabecera_oficial(hoja=nombre, fila=fila_cab)
        out[cual] = {'filas': len(filas), 'hoja': nombre, 'cab': len(cab)}
        if dry:
            out[cual]['muestra'] = filas[:3]
            continue
        # 🏆 lo calculado, también a datos/ (etapa 5b de sacar el Sheet): ver `espejo_t1.al_escribir_vitrina()`
        _r = EJ.al_escribir_vitrina(nombre, cab, filas)
        # 🏆 ya no vive en el Sheet (etapa 5b): el archivo y listo
        if nombre in EJ.SIN_SHEET:
            out[cual]['r'] = ({'escritas': 0, 'quedaron': len(filas), 'malas': [], 'total_malas': 0, 'igual': True}
                              if _r is False else
                              {'escritas': len(filas), 'quedaron': len(filas), 'malas': [], 'total_malas': 0}
                              if _r else
                              {'escritas': 0, 'quedaron': 0, 'malas': ['no pude dejarla en datos/'], 'total_malas': 1})
            continue
        # 🔑 LA QUE YA DICE LO MISMO NO SE REHACE: una lectura en vez de
        # borrar, escribir, leer de vuelta y vestir. Ver `ya_dice()`.
        if ya_dice(OFICIAL, nombre, fila_cab, cab, filas):
            out[cual]['r'] = {'escritas': 0, 'quedaron': len(filas), 'malas': [],
                              'total_malas': 0, 'igual': True}
            continue
        # 🔴 LAS QUE NACEN O CAMBIAN DE FORMA SE **REHACEN**; las que
        # conservan su maqueta se escriben encima.
        #
        # `Ranking Duelos` es nueva y `Ranking Mundial` cambia de
        # contenido —de selecciones a países— así que su maqueta vieja
        # ya no sirve: sus celdas combinadas se tragaron 31 valores en
        # la primera prueba. `Ranking Podios` mantiene sus columnas, así
        # que se le pisa el cuerpo y se le deja el encabezado.
        if cual in REHACER:
            r, _ = rehacer_hoja(OFICIAL, nombre, cab, filas,
                                color=REHACER[cual])
            out[cual]['r'] = r
            # la huella del diseño con que quedó: ver `huella_diseno()`
            if not r.get('total_malas'):
                anotar_diseno(nombre, cab, filas)
        else:
            out[cual]['r'] = escribir_vitrina(filas, cab, hoja=nombre,
                                              fila_cab=fila_cab)
            # ⚠️ EL DISEÑO TAMBIEN ACA. Conservar la maqueta no es lo
            # mismo que no vestirla: Podios se escribe encima porque sus
            # columnas se mantienen, y aun asi tiene que verse como las
            # otras cuatro. Sin esto el rediseño se notaba en las tres
            # hojas que nadie abre.
            if fila_cab == 1 and vestir(OFICIAL, nombre, cab, filas):
                anotar_diseno(nombre, cab, filas)
    return out


def _col(n):
    """1 -> A, 27 -> AA."""
    s = ''
    while n:
        n, r = divmod(n - 1, 26)
        s = chr(ord('A') + r) + s
    return s


def _q(s):
    import requests
    return requests.utils.quote(s)


ENSAYO = '_ensayo_vitrina'


def ensayo():
    """Corre el escritor de verdad contra una pestaña de prueba.

    🔴 POR QUE ESTO EXISTE. `escribir_vitrina()` se va a ejecutar **una
    vez**, el día del reset, sobre la hoja que mira toda la Liga, y hasta
    hoy nunca se había ejecutado. Este repo ya tiene la lección escrita
    en el paso 1 del ciclo: *«si no se ejercita, el día que se encienda
    se estrena»*. Tres bugs de esta semana sólo aparecieron corriendo de
    verdad, y los tres pasan la lectura del diff.

    ⚠️ VA CONTRA EL **OPERATIVO**, en una pestaña que se crea y se borra
    acá mismo. No hay nada que perder: la pestaña nace vacía y muere en
    la misma corrida, también si algo revienta.

    ⚠️ LO QUE DE VERDAD PRUEBA ES QUE LA COLA SE LIMPIA. Escribir sobre
    una hoja vacía anda siempre; el caso que rompe es la segunda
    escritura, más corta que la primera, que deja filas viejas colgando
    con su `#` de antes. Por eso escribe 8 y después 3.
    """
    from planillas import operativo
    sid = operativo()
    print('\n══ ENSAYO DEL ESCRITOR, EN UNA PESTAÑA DE PRUEBA ══\n')
    print('   planilla  %s' % sid)
    print('   pestaña   %s  (se crea y se borra acá)\n' % ENSAYO)

    # ⚠️ SI QUEDÓ UNA DE ANTES, SE BORRA. El `finally` de abajo cubre
    # las excepciones pero no que a alguien le corten el job: un tab
    # huérfano haría fallar el `addSheet` por título repetido, y el
    # ensayo pasaría de «probó el escritor» a «no pudo ni empezar» todas
    # las semanas.
    vieja = [s['properties']['sheetId']
             for s in _api('GET', sid, '?fields=sheets.properties')['sheets']
             if s['properties']['title'] == ENSAYO]
    if vieja:
        print('   (había una pestaña de un ensayo cortado: la borro)')
        _api('POST', sid, ':batchUpdate', json={'requests': [
            {'deleteSheet': {'sheetId': v}} for v in vieja]})

    hid = _api('POST', sid, ':batchUpdate', json={'requests': [
        {'addSheet': {'properties': {'title': ENSAYO}}}]})
    hid = hid['replies'][0]['addSheet']['properties']['sheetId']
    mal = 0
    try:
        cab = ['#', 'Rapero', 'Puntos', '🔥']
        _api('PUT', sid, '/values/%s?valueInputOption=RAW'
             % _q('%s!A1:D1' % ENSAYO), json={'values': [cab]})

        largo = [[i, 'R%02d' % i, 100 - i, '%d/%d' % (i % 3, i)]
                 for i in range(1, 9)]
        r1 = escribir_vitrina(largo, cab, sid=sid, hoja=ENSAYO, fila_cab=1)
        corto = largo[:3]
        r2 = escribir_vitrina(corto, cab, sid=sid, hoja=ENSAYO, fila_cab=1)

        for que, ok, detalle in [
            ('la primera escritura deja 8 filas',
             r1['quedaron'] == 8 and not r1['malas'], r1),
            ('la segunda deja 3 y NO 8: la cola se limpió',
             r2['quedaron'] == 3, r2),
            ('y lo que quedó es lo que se mandó', not r2['malas'], r2),
        ]:
            mal += not ok
            print('   %s %s' % ('✅' if ok else '🔴', que))
            if not ok:
                print('      %s' % detalle)

        # 🔴 QUE EL VERIFICADOR PUEDA FALLAR, Y CON EL CASO DE VERDAD.
        # Un chequeo que sólo da verde no distingue «escribió bien» de
        # «no miró». El caso que este verificador existe para agarrar
        # está medido en `escribir.poner()`: una **celda combinada se
        # traga los valores en silencio** y la API igual contesta 200.
        # Pasó el 20/09 escribiendo `Config`. Acá se reproduce a mano.
        _api('POST', sid, ':batchUpdate', json={'requests': [
            {'mergeCells': {'mergeType': 'MERGE_ALL', 'range': {
                'sheetId': hid, 'startRowIndex': 2, 'endRowIndex': 3,
                'startColumnIndex': 1, 'endColumnIndex': 3}}}]})
        r3 = escribir_vitrina(corto, cab, sid=sid, hoja=ENSAYO, fila_cab=1)
        ok = bool(r3['malas'])
        mal += not ok
        print('   %s con una celda combinada, el verificador GRITA  (%s)'
              % ('✅' if ok else '🔴',
                 r3['malas'][0] if r3['malas'] else 'no dijo nada'))
    finally:
        _api('POST', sid, ':batchUpdate',
             json={'requests': [{'deleteSheet': {'sheetId': hid}}]})
        print('\n   pestaña borrada')
    print('')
    return mal


def _self_check():
    """Lo que se puede probar sin la planilla: la racha y el guardián."""
    mal = 0

    print('\n  la racha, con los duelos en orden')
    for que, gano, esp in [
        ('todo ganado', [1, 1, 1], '3/3'),
        ('cortada al final', [1, 1, 0], '0/2'),
        ('vuelve a arrancar', [1, 1, 0, 1], '1/2'),
        ('nunca gano', [0, 0], '0/0'),
        ('un solo duelo', [1], '1/1'),
    ]:
        r = _racha([bool(x) for x in gano])
        ok = r == esp
        mal += not ok
        print('   %s %-20s %s -> %s' % ('✅' if ok else '🔴', que, gano, r))

    # 🔴 EL ORDEN ES POR `Evento #` Y LA HOJA PUEDE TRAERLOS MEZCLADOS.
    # `resultados.reescribir()` saca las filas de un evento reprocesado y
    # las vuelve a agregar **al final**, asi que el #1 puede quedar debajo
    # del #2. Leyendo en el orden del archivo la racha sale distinta y
    # sigue siendo un numero creible.
    print('\n  y no en el orden en que estan en la hoja')
    #        num, fecha, sv, ronda, A,     B,     ganador, perdedor, notas
    uno = [[2, '', '', '', 'Ana', 'Bea', 'Bea', 'Ana', ''],
           [1, '', '', '', 'Ana', 'Cyn', 'Ana', 'Cyn', ''],
           [3, '', '', '', 'Ana', 'Dia', 'Ana', 'Dia', '']]
    ag = agregar([], uno)
    ok = ag.get('Ana', {}).get('_racha_duelos') == '1/1'
    mal += not ok
    print('   %s Ana gana el #1, pierde el #2, gana el #3 -> %s '
          '(en orden de hoja daria 1/2)'
          % ('✅' if ok else '🔴', ag.get('Ana', {}).get('_racha_duelos')))

    # 🏟️ los duelos de las ligas (Dlx, 12/10/2026: «1. A»): suman a quien ya juega en la Liga, y a nadie lo dan de alta
    import datetime as _dtl
    _r1 = [[1, '22/09', 'FFA', '8-15', 'Ana', 'ar', 'Campeón', 10, '', 10, '']]
    _ext = [(_dtl.datetime(2026, 10, 1, tzinfo=_dtl.timezone.utc), 'Ana', 'Zed', 'Ana'),
            (_dtl.datetime(2026, 10, 2, tzinfo=_dtl.timezone.utc), 'Ana', 'Zed', 'Zed')]
    agl = agregar(_r1, [], duelos_extra=_ext)
    ok = agl.get('Ana', {}).get('_dj') == 2 and agl['Ana'].get('_dg') == 1 and 'Zed' not in agl
    mal += not ok
    print('   %s las batallas de liga suman duelos a Ana (1 de 2), y Zed, que no juega en la Liga, no entra'
          % ('✅' if ok else '🔴'))
    # 🪞 Y LA DE ALGUIEN CONTRA SÍ MISMO NO ES UN DUELO (la auditoría de los lectores, punto 19, 19/11/2026). FMS Perú J3
    # (DDF, 13/10, msg 1559695385902059541): «CRIZJ vs PIPAS», y con el alias Pipas → CrisZJ eran dos duelos jugados y
    # uno ganado de CrisZJ contra CrisZJ. El padrón se aplica ADENTRO de `ligas.duelos()` (`r=`): ahí se ve y se saca
    import contextlib as _cl
    _bt = os.path.join(BASE, 'bot')
    if _bt not in sys.path:
        sys.path.insert(0, _bt)
    import ligas as _LIx
    import motor as _MOx
    import tiers as _TIx
    from comun import temporada as _TEx
    # ⚠️ con la temporada y los beneficios fijos (revisión del punto 19, 20/11/2026): `duelos_de_ligas()` filtra desde
    # `temporada.INICIO` y `ligas.duelos()` saca los servidores sin `duelos` (`tiers.sin`). Con la T2 arrancada, o si DDF
    # perdiera el beneficio, esto se ponía rojo con el código bien
    _gl = (_LIx.leer, _MOx._resolvedor, dict(_LIx.CONTRA_SI), _TEx.INICIO, _TIx.sin)
    try:
        _TEx.INICIO = _TEx.INICIO_PRUEBA
        _TIx.sin = lambda *a, **k: set()
        _LIx.leer = lambda ruta=None: {'ligas': {'fms-peru': {'n': 'FMS Perú', 'sv': 'DDF', 'batallas': [
            ['1559695385902059541', '2026-10-13T22:32:37Z', 3, 'CRIZJ', 'PIPAS', 'CRIZJ', 'directa', ''],
            ['1560026077584294039', '2026-10-14T20:26:40Z', 3, 'CRIZJ', 'LSD', 'LSD', 'directa', '']]}}}
        _MOx._resolvedor = lambda: ((lambda n: {'CRIZJ': 'CrisZJ', 'PIPAS': 'CrisZJ'}.get(n, n)), 0)
        with _cl.redirect_stdout(io.StringIO()):
            _dl = duelos_de_ligas()
        _agp = agregar([[1, '22/09', 'DDF', '8-15', 'CrisZJ', 'pe', 'Campeón', 10, '', 10, ''],
                        [1, '22/09', 'DDF', '8-15', 'LSD', 'pe', 'Subcampeón', 5, '', 5, '']], [], duelos_extra=_dl)
    finally:
        _LIx.leer, _MOx._resolvedor = _gl[0], _gl[1]
        _LIx.CONTRA_SI.clear()
        _LIx.CONTRA_SI.update(_gl[2])
        _TEx.INICIO, _TIx.sin = _gl[3], _gl[4]
    ok = [x[1:] for x in _dl] == [('CrisZJ', 'LSD', 'LSD')] and _agp.get('CrisZJ', {}).get('_duelos') == '0/1'
    mal += not ok
    print('   %s «CRIZJ vs PIPAS» (FMS Perú, 13/10) con el alias de Pipas no es un duelo: CrisZJ 0/1 y no 1/3 (%s)'
          % ('✅' if ok else '🔴', _agp.get('CrisZJ', {}).get('_duelos')))

    # 🔑 LA RACHA DE EVENTOS, como la definió Dlx el 25/09/2026. Ver
    # `_umbral()`: semifinal si la llave es de 16, la final si es de 8.
    print('\n  la racha de eventos (semifinal en llave de 16, final en llave de 8)')

    def R(num, fecha, quien, pos):
        return [num, fecha, 'FFA', '16+', quien, 'ar', pos, 10, '', 10, '']
    res = [
        # #1, 22/09, llave de 16 (alguien quedó en octavos): semifinal SUMA
        R(1, '22/09', 'Ana', 'Semifinal'), R(1, '22/09', 'Bea', 'Cuarto'),
        R(1, '22/09', 'Zed', 'Octavos'),
        # #2, del 25/09 aunque tenga número 2: llave de 8, semifinal NO suma
        R(2, '25/09', 'Ana', 'Semifinal'), R(2, '25/09', 'Zed', 'Cuartos'),
        # #3, 24/09, llave de 8: subcampeón SUMA
        R(3, '24/09', 'Ana', 'Subcampeón'), R(3, '24/09', 'Zed', 'Cuartos'),
    ]
    ag = agregar(res, [])
    for que, got, esp in [
        ('Ana: #1 ✓ (22/09) · #3 ✓ (24/09) · #2 ✗ (25/09) — por FECHA, no por número',
         ag.get('Ana', {}).get('🔥'), '0/2'),
        ('Bea: el cuarto puesto es semifinal en una llave de 16',
         ag.get('Bea', {}).get('🔥'), '1/1'),
        ('Zed: quedó en octavos y en cuartos, nunca suma',
         ag.get('Zed', {}).get('🔥'), '0/0'),
        ('y el cuarto puesto cuenta como semifinal en SEM',
         ag.get('Bea', {}).get('🎖️'), 1),
    ]:
        ok = got == esp
        mal += not ok
        print('   %s %s -> %s' % ('✅' if ok else '🔴', que, got))
    res7 = [R(1, '22/09', 'Ana', 'Semifinal'), R(1, '22/09', 'Zed', 'Octavos'),
            [2, '23/09', 'SR', '16+', 'Zed', 'ar', 'Octavos', 10, '', 10, ''],
            R(3, '24/09', 'Ana', 'Semifinal'), R(3, '24/09', 'Zed', 'Octavos')]
    ag7 = agregar(res7, [], instantes={})
    res8 = res7 + [R(4, '25/09', 'Zed', 'Octavos'), R(5, '26/09', 'Ana', 'Semifinal'),
                   R(5, '26/09', 'Zed', 'Octavos')]
    ag8 = agregar(res8, [], instantes={})
    # 🚫 PERO ANOTARSE Y NO IR SÍ, si el organizador lo marcó: corta en su fecha, no suma un evento ni toca los puntos;
    # y no hace nada a quien sí está en los resultados ni a quien no tiene historia
    ag9 = agregar(res8, [], instantes={}, faltas=[(4, 'Ana'), (5, 'Zed'), (4, 'Nadie'), (99, 'Ana')])
    ok = ag9['Ana'].get('🔥') == '1/2' and ag9['Ana']['Ev'] == ag8['Ana']['Ev'] and ag9['Ana']['Puntos'] == ag8['Ana']['Puntos'] \
        and ag9['Zed'].get('🔥') == ag8['Zed'].get('🔥') and 'Nadie' not in ag9
    mal += not ok
    print('   %s anotarse y no ir, marcado por el organizador, corta la racha en su fecha (%s)' % ('✅' if ok else '🔴', ag9['Ana'].get('🔥')))
    # 🔑 FALTAR NO CORTA (Dlx, 25/09/2026: «mejor no»): sólo los que jugó
    ok = ag7['Ana'].get('🔥') == '2/2' and ag8['Ana'].get('🔥') == '3/3'
    mal += not ok
    print('   %s faltar a un evento no corta la racha (%s · %s)'
          % ('✅' if ok else '🔴', ag7['Ana'].get('🔥'), ag8['Ana'].get('🔥')))
    ok = _umbral(32) == 8 and _umbral(64) == 16 and _umbral(16) == 4 and _umbral(8) == 2 \
        and _umbral(4) == 2
    mal += not ok
    print('   %s el cuarto de arriba: cuartos en 32, octavos en 64, semis en 16, final en 8'
          % ('✅' if ok else '🔴'))
    ok = (_orden_fecha('02/01', 9) > _orden_fecha('28/12', 1)
          and _orden_fecha('23/09', 355) < _orden_fecha('24/09', 353))
    mal += not ok
    print('   %s la fecha ordena aunque cruce diciembre y aunque el # esté corrido'
          % ('✅' if ok else '🔴'))
    # 🔴 DOS EVENTOS EL MISMO DÍA: manda cuándo se publicó cada llave. El
    # #10 salió a las 6 PM y el #11 a las 3 PM: por número, Ana llegaba a
    # semifinal en el ÚLTIMO; por hora, en el primero y después no.
    import llaves_web as _LW
    _t = lambda h: _LW.ms_de_fecha('23/09') + (h - 12) * 3600000
    res5 = [R(10, '23/09', 'Ana', 'Cuartos'), R(10, '23/09', 'Zed', 'Octavos'),
            R(11, '23/09', 'Ana', 'Semifinal'), R(11, '23/09', 'Zed', 'Octavos')]
    ag5 = agregar(res5, [], instantes={10: _t(18), 11: _t(15)})
    ag6 = agregar(res5, [], instantes={})
    ok = (ag5['Ana'].get('🔥') == '0/1' and ag6['Ana'].get('🔥') == '1/1'
          and ag5['Ana'].get('Último Resultado') == '(23/09)')
    mal += not ok
    print('   %s el mismo día, por la hora de la llave y no por el #   %s · sin hora %s'
          % ('✅' if ok else '🔴', ag5['Ana'].get('🔥'), ag6['Ana'].get('🔥')))

    print('\n  ninguna columna se borra en silencio')
    cab = ['#', 'Rapero', 'Puntos', '🔥', 'Rango', 'Sv', 'Ev']
    ag2 = agregar([[1, '', 'DRA', '8-15', 'Ana', '', 'campeon', 10, '', 10,
                    '']], uno)
    casos = [
        ('con la racha calculada, ninguna huérfana',
         sin_dueno(cab, ag2) == []),
        ('si `🔥` dejara de calcularse, se avisa',
         sin_dueno(cab, {'Ana': {k: v for k, v in ag2['Ana'].items()
                                 if k != '🔥'}}) == ['🔥']),
        ('una columna nueva en la hoja también',
         sin_dueno(cab + ['Nueva'], ag2) == ['Nueva']),
        # 🔴 CON LA HOJA DE HOY, UNA COLUMNA VACIA NO BLOQUEA. Es lo que
        # dejaba la vitrina sin escribir toda la temporada: un evento de
        # FFA no le da dueño a la columna de TWR.
        ('una columna que HOY está vacía no bloquea',
         sin_dueno(cab + ['TWR'], ag2,
                   {'ana': ['1', 'Ana', '10', '1/1', 'A', 'DRA', '1', '']})
         == []),
        # ⚠️ Y si la columna SI tiene algo puesto en la fila de alguien,
        # sigue bloqueando: es para lo que la guarda existe.
        ('pero si tiene un dato de alguien, sí bloquea',
         sin_dueno(cab + ['TWR'], ag2,
                   {'ana': ['1', 'Ana', '10', '1/1', 'A', 'DRA', '1', '900']})
         == ['TWR']),
        # 🔴 Y UN VALOR EN UNA FILA SIN NOMBRE NO ES UN DATO. La hoja
        # tiene 135 asi en la columna `DRA`, restos del reset: `viejo`
        # solo trae filas con nombre, asi que no llegan acá.
        ('un valor suelto sin rapero no cuenta como dato',
         sin_dueno(cab + ['TWR'], ag2, {}) == []),
        ('el `#` no cuenta: se numera al final',
         '#' not in sin_dueno(cab, ag2)),
        # alcanza con que UNA persona la traiga: el que nunca hizo podio
        # no tiene `🥇` y eso no la vuelve huérfana
        ('basta con que alguien traiga la columna',
         sin_dueno(['🥇'], ag2) == []
         and sin_dueno(['🥇'], {'Bea': {'Puntos': 3}}) == ['🥇']),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # ── que `32.0` y `32` sean la misma celda ────────────────────────
    print('\n  el verificador de la vitrina')
    ok = _mismo('32.0', '32') and _mismo('0.50', '.5') and _mismo(' 7 ', '7')
    mal += not ok
    print('   %s `32.0` y `32` son la misma celda' % ('✅' if ok else '🔴'))
    # 🔴 pero no se afloja más que eso: `12/16` no puede volverse fecha
    ok = (not _mismo('12/16', '16/12') and not _mismo('Konan', 'konan')
          and not _mismo('5', '') and not _mismo('', '5'))
    mal += not ok
    print('   %s y un texto distinto SIGUE siendo distinto'
          % ('✅' if ok else '🔴'))
    ok = _mismo('', '') and _mismo('—', '—')
    mal += not ok
    print('   %s el vacío y los guiones se comparan igual que antes'
          % ('✅' if ok else '🔴'))

    print('\n  la letra de columna')
    for n, esp in ((1, 'A'), (26, 'Z'), (27, 'AA'), (28, 'AB')):
        ok = _col(n) == esp
        mal += not ok
        print('   %s %2d -> %s' % ('✅' if ok else '🔴', n, _col(n)))

    # 🔴 LAS TRES VITRINAS NUEVAS, CON DATOS ARMADOS. `Ranking Duelos`
    # hoy sale con **cero filas** —el único evento de la T1 fue por
    # equipos y por equipos no cuentan como duelos— así que sin esto se
    # estrenaría el día del primer 1v1, con gente mirando. Es la misma
    # razón por la que existe `--ensayo`.
    print('\n  las tres vitrinas nuevas')
    res = [
        [1, '22/09', 'FFA', '16+', 'Ana', 'ar', 'Campeón', 10000, '', 10000, ''],
        [1, '22/09', 'FFA', '16+', 'Bea', 've', 'Subcampeón', 7500, '', 7500, ''],
        [1, '22/09', 'FFA', '16+', 'Cid', 'ar', 'Tercero', 6000, '', 6000, ''],
        [2, '23/09', 'DRA', '8-15', 'Ana', 'ar', 'Campeón', 5000, '', 5000, ''],
    ]
    uno = [
        [1, '22/09', 'FFA', 'final', 'Ana', 'Bea', 'Ana', 'Bea', ''],
        [1, '22/09', 'FFA', 'semis', 'Ana', 'Cid', 'Ana', 'Cid', ''],
        [1, '22/09', 'FFA', 'semis', 'Bea', 'Cid', 'Bea', 'Cid', ''],
        [2, '23/09', 'DRA', 'final', 'Bea', 'Ana', 'Bea', 'Ana', ''],
    ]
    ag3 = agregar(res, uno)

    d = tabla_duelos(ag3, {'Ana': 'S', 'Bea': 'A'}, oficial=None)
    # Ana: 3 duelos, 2 ganados. Bea: 3 duelos, 2 ganados. Cid: 2, 0.
    ok = (len(d) == 3 and d[0][1] in ('Ana', 'Bea') and d[0][4] == 2
          and d[-1][1] == 'Cid' and d[-1][4] == 0)
    mal += not ok
    print('   %s Duelos ordena por GANADOS   %s'
          % ('✅' if ok else '🔴',
             ' · '.join('%s %s/%s' % (f[1], f[4], f[3]) for f in d)))
    # ⚠️ Y NO POR Win%: un 1/1 da 100 % y no dice nada. Cid, con 0 de 2,
    # tiene que quedar último aunque haya peleado más que un 1/1.
    ok = d[-1][4] == 0
    mal += not ok
    print('   %s y el que no ganó ninguno queda último'
          % ('✅' if ok else '🔴'))
    # quien no peleó no entra
    ok = all(f[3] for f in d)
    mal += not ok
    print('   %s quien no peleó ningún duelo no entra a esa hoja'
          % ('✅' if ok else '🔴'))

    p = tabla_podios(ag3, {'Ana': 1, 'Bea': 2}, {}, oficial=None)

    # 🔑 FUERA DE CONCURSO: quien no es miembro queda en su lugar con «—» y
    # los demás se numeran seguido
    fc = _numerar_filas([[0, 'Ana'], [0, 'Bea'], [0, 'Cid']], lambda n: n != 'Bea')
    ok = [f[0] for f in fc] == [1, FUERA, 2]
    mal += not ok
    print('   %s fuera de concurso: Bea sin número, Cid #2   %s'
          % ('✅' if ok else '🔴', [f[0] for f in fc]))
    ok = [f[0] for f in _numerar_filas([[0, 'Ana'], [0, 'Bea']], None)] == [1, 2]
    mal += not ok
    print('   %s sin saber quién es miembro, numeran todos' % ('✅' if ok else '🔴'))
    # Ana 2 oros = 10 pts, Bea 1 plata = 3, Cid 1 bronce = 1
    ok = len(p) == 3 and p[0][1] == 'Ana' and p[0][5] == 10
    mal += not ok
    print('   %s Podios: 5 por oro, 3 por plata, 1 por bronce   %s'
          % ('✅' if ok else '🔴',
             ' · '.join('%s %s' % (f[1], f[5]) for f in p)))

    m = tabla_mundial(ag3, {'Ana': 'Argentina', 'Bea': 'Venezuela',
                            'Cid': 'Argentina'})
    # Argentina = Ana 15000 + Cid 6000 = 21000, con 2 raperos
    ok = len(m) == 2 and m[0][1] == 'Argentina' and m[0][2] == 2 \
        and m[0][3] == 21000
    mal += not ok
    print('   %s Mundial suma por país   %s'
          % ('✅' if ok else '🔴',
             ' · '.join('%s %s (%s)' % (f[1], f[3], f[2]) for f in m)))
    # ⚠️ quien no tiene país no puede inventar uno
    m2 = tabla_mundial(ag3, {'Ana': 'Argentina'})
    ok = len(m2) == 1 and m2[0][2] == 1
    mal += not ok
    print('   %s y quien no tiene país no entra   %d país(es)'
          % ('✅' if ok else '🔴', len(m2)))

    # 🔴 `Último Resultado` ORDENA POR `Evento #`, NO POR LA FECHA NI POR
    # EL ORDEN DE LA HOJA. Estaba dado por imposible —«pide fecha con
    # año»— teniendo la respuesta tres funciones más arriba, en la racha.
    print('\n  el último resultado')
    res4 = [
        [1, '22/09', 'FFA', '16+', 'Ana', 'ar', 'Campeón', 10000, '', 0, ''],
        [3, '24/09', 'TWR', '16+', 'Ana', 'ar', 'Subcampeón', 7500, '', 0, ''],
        [2, '23/09', 'DRA', '16+', 'Ana', 'ar', 'Cuartos', 2500, '', 0, ''],
    ]
    ag4 = agregar(res4, [])
    ok = ag4['Ana'].get('Último Resultado') == '(24/09)・🥈'
    mal += not ok
    print('   %s el # más alto, no el último de la lista   %s'
          % ('✅' if ok else '🔴', ag4['Ana'].get('Último Resultado')))
    # ⚠️ Y NO PUEDE SEGUIR EN `ARRASTRE`: ahí ganaría el valor viejo y el
    # calculado no llegaría nunca a la hoja.
    ok = 'Último Resultado' not in ARRASTRE
    mal += not ok
    print('   %s y ya no se arrastra, o el calculado no llegaría'
          % ('✅' if ok else '🔴'))

    # 🔴 Y LO QUE **SI** SE ARRASTRA TIENE QUE SEGUIR AHI. Esto faltaba y
    # lo destapó `herramientas/chequeo_que_no_chequea.py`: al sacar
    # `Rango` de `ARRASTRE` dejé sólo asserts de tipo «no está», y ésos
    # siguen en verde aunque la tupla se **vacíe**. O sea que el
    # self-check dejó de mirar la constante que protege.
    #
    # ⚠️ Lo que cuesta es concreto: estas cuatro no las calcula
    # `agregar()`, así que si se caen de `ARRASTRE` la próxima escritura
    # las deja **en blanco para todos** — y `sin_dueno()` no lo frena,
    # porque su trabajo es exactamente preguntar si alguien las llena.
    lleva = ('✅',)
    faltan = [c for c in lleva if c not in ARRASTRE]
    mal += bool(faltan)
    print('   %s la que NO se calcula sigue en ARRASTRE  %s'
          % ('✅' if not faltan else '🔴', faltan or '✅'))
    # 🔑 Y LAS DE MOST WANTED YA NO: se calculan en `sumar_mw()`, y si
    # volvieran a ARRASTRE ganaría el valor viejo (que es el vacío)
    vuelven = [c for c in ('🎯', '💀', '🛡️') if c in ARRASTRE]
    mal += bool(vuelven)
    print('   %s las de Most Wanted se calculan, no se arrastran  %s'
          % ('✅' if not vuelven else '🔴', vuelven or '—'))
    agm = {'MTZ 🇲🇽': {'Puntos': 7500}, 'Hassan': {'Puntos': 44000}, 'volk 🇨🇴': {'Puntos': 100}}
    n_mw = sumar_mw(agm, {'MTZ': {'pts': 12000, 'caz': 1, 'czd': 0, 'sob': 0},
                          'Volk': {'pts': 500, 'caz': 0, 'czd': 1, 'sob': 0}})
    ok = (n_mw == 1 and agm['MTZ 🇲🇽']['Puntos'] == 19500 and agm['MTZ 🇲🇽']['🎯'] == 1
          and agm['Hassan'] == {'Puntos': 44000, '🎯': 0, '💀': 0, '🛡️': 0}
          and agm['volk 🇨🇴']['Puntos'] == 100)
    mal += not ok
    print('   %s el Most Wanted suma a los Puntos y llena 🎯 💀 🛡️ (MTZ con bandera '
          'engancha; volk no es Volk)' % ('✅' if ok else '🔴'))
    # 🔑 el precio por cabeza: lo cobrado, a los Puntos (Dlx: «ambos»)
    agp = {'MTZ 🇲🇽': {'Puntos': 1000}, 'Hassan': {'Puntos': 2000}}
    n_pr = sumar_precios(agp, {'MTZ': 3000, 'Nadie': 500, 'Hassan': 0})
    ok = n_pr == 1 and agp['MTZ 🇲🇽']['Puntos'] == 4000 and agp['Hassan']['Puntos'] == 2000
    mal += not ok
    print('   %s el precio por cabeza cobrado suma a los Puntos (y nada más)' % ('✅' if ok else '🔴'))
    # ✍️ el Writing Challenge de FFA (Dlx, 14/10/2026): a los Puntos de quien tiene fila, y desde el 15/10 (Dlx: «sí
    # cuenta») quien sólo escribió tiene la suya, con 0 eventos
    agw = {'Lvel 🇻🇪': {'Puntos': 1000}, 'Hassan': {'Puntos': 2000}}
    n_wr = sumar_writing(agw, {'Lvel': 1600, 'Adrianex': 300})
    ok = (n_wr == 2 and agw['Lvel 🇻🇪']['Puntos'] == 2600 and agw['Hassan']['Puntos'] == 2000
          and agw.get('Adrianex') == {'Puntos': 300, 'Ev': 0} and 'Lvel' not in agw)
    mal += not ok
    print('   %s el Writing Challenge suma a los Puntos de quien tiene fila, y quien sólo escribió tiene la suya'
          % ('✅' if ok else '🔴'))
    # 🔑 el multiplicador: sólo con `factor`, por servidor y por semana
    resm = [[1, '27/09', 'SR', '16+', 'Ana', 'ar', 'Campeón', 10000, '', 0, ''],
            [2, '27/09', 'FFA', '16+', 'Ana', 'ar', 'Subcampeón', 7500, '', 0, '']]
    fx = lambda sv, t, *_: 2 if sv == 'SR' and t else 1
    crudo = agregar(resm, [], instantes={1: 1790200000000, 2: 1790200000000})
    doble = agregar(resm, [], instantes={1: 1790200000000, 2: 1790200000000}, factor=fx)
    ok = (crudo['Ana']['Puntos'] == 17500 and doble['Ana']['Puntos'] == 27500
          and [(x[0], x[1], x[3], x[4]) for x in agregar.filas] == [(1, 'SR', 'Ana', 10000), (2, 'FFA', 'Ana', 7500)])
    mal += not ok
    print('   %s el multiplicador de la semana: sólo si se lo pide (el Competitivo ve %s, la '
          'Temporada %s)' % ('✅' if ok else '🔴', crudo['Ana']['Puntos'], doble['Ana']['Puntos']))
    # 🏁 el cierre de la temporada: la tabla sin lo de enero, y lo de la semana (`todas_las_filas()`) con todo
    import espejo_t1 as _EJc
    t0 = 1798779600000                                   # el 01/01/2027 a las 00:00 ET
    resc = [[1, '31/12', 'FFA', '16+', 'Ana', 'ar', 'Campeón', 10000, '', 0, ''],
            [2, '01/01', 'FFA', '16+', 'Ana', 'ar', 'Campeón', 10000, '', 0, ''],
            [2, '01/01', 'FFA', '16+', 'Beto', 'ar', 'Subcampeón', 7500, '', 0, '']]
    unoc = [[1, '31/12', 'FFA', 'Final', 'Ana', 'Beto', 'Ana', '', ''], [2, '01/01', 'FFA', 'Final', 'Ana', 'Beto', 'Ana', '', '']]
    insc = {1: t0 - 1000, 2: t0}
    _fuente0, _solo0 = _EJc.fuente, _EJc.solo_temporada
    _EJc.solo_temporada = lambda f, cual=None, instantes=None: _solo0(f, 't1', insc)
    _EJc.fuente = lambda h, *a, **k: resc if h == 'Resultados' else unoc
    try:
        agc = agregar(_solo0(resc, 't1', insc), _solo0(unoc, 't1', insc), instantes=insc, faltas=[])
        antes_f = agregar.filas
        tf, td = todas_las_filas()
        ok = (agc['Ana']['Puntos'] == 10000 and agc['Ana']['Ev'] == 1 and agc['Ana']['_duelos'] == '1/1'
              and 'Puntos' not in agc.get('Beto', {}) and len(antes_f) == 1 and agregar.filas is antes_f
              and [x[0] for x in tf] == [1, 2, 2] and len(td) == 2)
    finally:
        _EJc.fuente, _EJc.solo_temporada = _fuente0, _solo0
    mal += not ok
    print('   %s 🏁 lo del 31/12 a las 23:59 ET suma, lo del 01/01 a las 00:00 no, y las divisiones y las crews lo ven igual'
          % ('✅' if ok else '🔴'))
    # 🔑 lo de cada servidor, separado (la carta de Servidor, 03/10/2026): Ana campeona en SR y subcampeona en FFA,
    # con un duelo ganado en SR; Beto sólo en FFA. Cada servidor con lo suyo, y el OVR contra los topes de la temporada
    resp = [[1, '27/09', 'SR', '4-7', 'Ana', 'ar', 'Campeón', 3000, '', 0, ''],
            [1, '27/09', 'SR', '4-7', 'Beto', 'ar', 'Subcampeón', 2000, '', 0, ''],
            [2, '28/09', 'FFA', '4-7', 'Ana', 'ar', 'Subcampeón', 2000, '', 0, ''],
            [2, '28/09', 'FFA', '4-7', 'Beto', 'ar', 'Campeón', 3000, '', 0, '']]
    unop = [[1, '27/09', 'SR', 'Final', 'Ana', 'Beto', 'Ana', '', '']]
    agp_ = agregar(resp, unop, instantes={})
    _fl = agregar.filas
    try:
        ps = por_servidor(resp, unop, ag=agp_, instantes={})
    except Exception as e:                               # noqa: BLE001
        ps = {'error': str(e)}
    a_sr, a_ffa = (ps.get('Ana') or {}).get('SR') or {}, (ps.get('Ana') or {}).get('FFA') or {}
    ok = (a_sr.get('ev') == 1 and a_sr.get('oro') == 1 and a_sr.get('pod') == 1 and a_sr.get('duelos') == '1/1'
          and a_ffa.get('oro') == 0 and a_ffa.get('pod') == 1 and not a_ffa.get('duelos')
          and 'SR' in (ps.get('Beto') or {}) and 40 <= a_sr.get('ovr', 0) <= 99
          and agregar.filas is _fl)
    mal += not ok
    print('   %s lo de cada servidor, separado: Ana en SR %s, en FFA %s' % ('✅' if ok else '🔴', a_sr, a_ffa))
    # y que de verdad no las produzca `agregar()`, que es el porqué
    traidas = set()
    for v in ag.values():
        traidas.update(v)
    cruce = [c for c in lleva if c in traidas]
    mal += bool(cruce)
    print('   %s y ninguna la calcula `agregar()` (si no, sobra)  %s'
          % ('✅' if not cruce else '🔴', cruce or '—'))

    # ── el rango, que es la regla central del proyecto ────────────────
    print('\n  el rango sale del Score')
    # 🔴 ESTABA VACIO PARA LAS 21 PERSONAS. Se arrastraba de su propia
    # fila anterior, o sea que sin semilla no entraba nunca. Estas tres
    # pruebas cierran las tres mitades del candado.
    ok = 'Rango' not in ARRASTRE
    mal += not ok
    print('   %s NO se arrastra: una columna que se copia de sí misma '
          'no tiene semilla' % ('✅' if ok else '🔴'))
    ok = 'Rango' in CALCULADAS
    mal += not ok
    print('   %s y `sin_dueno()` sabe que tiene quien la llene'
          % ('✅' if ok else '🔴'))
    # que la guarda no lo marque huérfano aunque `agregar()` no lo traiga
    cab_r = ['#', 'Rapero', 'Rango', 'Puntos']
    ag_r = {'Ana': {'Puntos': 100}}
    ok = 'Rango' not in sin_dueno(cab_r, ag_r)
    mal += not ok
    print('   %s la escritura no se niega por el Rango' % ('✅' if ok else '🔴'))
    # y que de verdad salga del Score, con los umbrales de comun/rangos
    from comun.rangos import de_score
    ok = (de_score(91.1) == 'SSS' and de_score(47.8) == 'B'
          and de_score(0) == 'E')
    mal += not ok
    print('   %s los umbrales son los de comun/rangos.py (91.1→SSS, '
          '47.8→B, 0→E)' % ('✅' if ok else '🔴'))

    # 🔴 DEBAJO DE LOS 10 EVENTOS NO HAY LETRA. Dlx, 23/09/2026: «el
    # ranking competitivo no aparece nadie hasta q tenga 10 eventos».
    # Es lo que hace que el Sheet, la página pública y la carta digan lo
    # mismo.
    from comun.requisitos import minimo as _min
    piso = _min('competitivo', 'ev')
    poco = [[1, '22/09', 'FFA', '16+', 'Poco', 'ar', 'Campeón', 10000,
             '', 0, '']]
    mucho = [[i, '22/09', 'FFA', '16+', 'Mucho', 'ar', 'Campeón', 10000,
              '', 0, ''] for i in range(1, piso + 1)]
    r = rangos_de(poco + mucho)
    ok = 'Poco' not in r
    mal += not ok
    print('   %s con 1 evento NO tiene letra (el competitivo pide %d)'
          % ('✅' if ok else '🔴', piso))
    ok = 'Mucho' in r
    mal += not ok
    print('   %s con %d sí, y sale del Score   %s'
          % ('✅' if ok else '🔴', piso, r.get('Mucho', '—')))
    # ⚠️ y el piso no se escribe acá: sale de comun/requisitos.py
    ok = piso == 10
    mal += not ok
    print('   %s el piso sale de comun/requisitos.py (%s)'
          % ('✅' if ok else '🔴', piso))

    # 🔑 LA VITRINA QUE YA DICE LO MISMO NO SE REESCRIBE (`ya_dice()`)
    print('\n  una vitrina igual no se reescribe')
    global _leer, _adornos, _disenos
    _l, _a, _d = _leer, _adornos, _disenos
    hoja = [['Rapero', 'Puntos'], ['Ana', '1250'], ['Bea', '900']]
    vestida = [True]
    cab = ['Rapero', 'Puntos']
    diseno = {'H': huella_diseno(cab, [['Ana', 1250.0], ['Bea', 900]])}
    try:
        _leer = lambda sid, rng: [list(f) for f in hoja]              # noqa: E731
        _adornos = lambda sid, n: ([7] if vestida[0] else [], 0)       # noqa: E731
        _disenos = lambda: diseno                                     # noqa: E731
        casos = [
            ('igual, con los números como los muestra la hoja',
             ya_dice('x', 'H', 1, cab, [['Ana', 1250.0], ['Bea', 900]]), True),
            ('un número distinto', ya_dice('x', 'H', 1, cab, [['Ana', 1300], ['Bea', 900]]), False),
            ('una fila de menos: la cola vieja es un cambio',
             ya_dice('x', 'H', 1, cab, [['Ana', 1250]]), False),
            ('otra cabecera', ya_dice('x', 'H', 1, ['Rapero', 'Pts'], [['Ana', 1250], ['Bea', 900]]), False),
            ('lo ya leído sirve, sin volver a leer',
             ya_dice('x', 'H', 1, cab, [['Ana', 1250], ['Bea', 900]],
                     leido=[['Ana', '1250'], ['Bea', '900']]), True),
        ]
        vestida[0] = False
        casos.append(('igual pero sin vestir: se reescribe, o nunca se vestiría',
                      ya_dice('x', 'H', 1, cab, [['Ana', 1250], ['Bea', 900]]), False))
        vestida[0] = True
        diseno['H'] = 'otro-diseno'
        casos.append(('igual pero con otro diseño (cambió `estilo.py`): se reescribe',
                      ya_dice('x', 'H', 1, cab, [['Ana', 1250], ['Bea', 900]]), False))
    finally:
        _leer, _adornos, _disenos = _l, _a, _d
    for que, dio, esp in casos:
        ok = dio == esp
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🔴 LA CABECERA DE LA HOJA CRECE SOLA AL FINAL (ver `columnas_que_faltan()`, 05/10/2026)
    print('\n  la cabecera de la hoja, contra la del código')
    vieja = list(CAB_TEMPORADA[:-1])
    casos = [
        ('le falta la última (LCW el 04/10): se agrega', columnas_que_faltan(vieja), [CAB_TEMPORADA[-1]]),
        ('completa: nada', columnas_que_faltan(list(CAB_TEMPORADA)), []),
        ('con SR donde ahora dice SNK es la misma columna: falta igual la última',
         columnas_que_faltan([('SR' if c == 'SNK' else c) for c in vieja]), [CAB_TEMPORADA[-1]]),
        ('con otra forma (una columna distinta en el medio): no se toca',
         columnas_que_faltan(['#', 'Rapero', 'Otra'] + vieja[3:]), []),
        ('vacía: no se inventa', columnas_que_faltan([]), []),
    ]
    for que, dio, esp in casos:
        ok = dio == esp
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🧭 LOS DEL /setup APROBADOS, AL FINAL (19/11/2026): lo escrito a mano es el principio de la lista, igual que antes, y
    # lo que se agrega es sólo de los aprobados (`tiers.aprobados_setup()`)
    print('\n  la lista de servidores con los del /setup')
    _txt = io.open(os.path.abspath(__file__), encoding='utf-8').read()
    _m = re.search(r"^SERVIDORES = \((.*)\)$", _txt, re.M)
    _escritos = tuple(re.findall(r"'([^']*)'", _m.group(1))) if _m else ()
    try:
        import tiers as _TS
        _extra = tuple(_TS.aprobados_setup())
    except Exception:                                    # noqa: BLE001
        _extra = None
    casos = [
        ('lo escrito a mano va primero y en su orden', SERVIDORES[:len(_escritos)] == _escritos and bool(_escritos), True),
        ('lo que se agrega son sólo los del /setup que Dlx aprobó', _extra is not None
         and SERVIDORES[len(_escritos):] == tuple(s for s in _extra if s not in _escritos), True),
        ('y la vitrina los tiene al final', CAB_TEMPORADA[-len(SERVIDORES):] == [ver(s) for s in SERVIDORES], True),
    ]
    for que, dio, esp in casos:
        ok = dio == esp
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🔑 QUIÉN VUELVE A JUGAR (`retencion()`): otro DÍA, dentro de los 14
    print('\n  quién vuelve a jugar un segundo evento')
    utc = _dt.timezone.utc
    d0 = _dt.datetime(2026, 9, 22, 1, 0, tzinfo=utc)       # lunes 21/09, 9 PM ET
    dia = _dt.timedelta(days=1)
    filas = [(1, 'FFA', d0, 'Ana', 0), (2, 'FFA', d0 + 5 * dia, 'Ana', 0),      # vuelve
             (1, 'FFA', d0, 'Bea', 0),                                         # una sola
             (1, 'FFA', d0, 'Cris', 0), (3, 'SR', d0, 'Cris', 0),              # dos la misma noche
             (1, 'FFA', d0, 'Dani', 0), (4, 'FFA', d0 + 20 * dia, 'Dani', 0),  # vuelve tarde
             (4, 'FFA', d0 + 20 * dia, 'Eli', 0),                              # otra semana
             (5, 'FFA', None, 'Fede', 0)]                                      # sin fecha: no cuenta
    r1 = retencion(filas, ahora=d0 + 10 * dia)
    r2 = retencion(filas, ahora=d0 + 40 * dia)
    c1 = r2['cohortes'][0] if r2['cohortes'] else {}
    casos = [
        ('la semana se nombra por su lunes, en hora del este', c1.get('semana'), '2026-09-21'),
        ('4 debutaron esa semana y volvió 1 (dos la misma noche no es volver; a los 20 días, tarde)',
         (c1.get('nuevos'), c1.get('volvieron')), (4, 1)),
        ('a los 10 días la semana todavía no está completa', r1['cohortes'][0]['completa'], False),
        ('a los 40, sí', c1.get('completa'), True),
        ('la otra semana es otra cohorte', [c['nuevos'] for c in r2['cohortes']], [4, 1]),
        ('jugadores, con un solo evento y con 10 o más (sin fecha no cuenta)',
         (r2['jugadores'], r2['un_evento'], r2['diez_o_mas']), (5, 2, 0)),
        ('sin nombres adentro', 'Ana' in json.dumps(r2), False),
    ]
    for que, dio, esp in casos:
        ok = dio == esp
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    print('\n  el guardián de la tabla que encoge')
    for que, dio, esp in [
        ('una persona menos y los mismos eventos: se unieron, se escribe',
         'menos)' in (aviso_encoge(359, 358, 1200, 1200) or ''), False),
        ('y con eventos nuevos, igual', 'menos)' in (aviso_encoge(359, 358, 1200, 1230) or ''), False),
        ('una persona menos y menos eventos: frena',
         'menos)' in (aviso_encoge(359, 358, 1200, 1190) or ''), True),
        ('muchas menos aunque los eventos no bajen: frena',
         'menos)' in (aviso_encoge(359, 340, 1200, 1200) or ''), True),
        ('sin la columna de eventos: frena como antes', 'menos)' in (aviso_encoge(359, 358, None, None) or ''), True),
        ('la tabla que crece no avisa', aviso_encoge(358, 359, 1200, 1210), None),
        ('quien sale porque su evento no cuenta no frena', salen_por_no_cuenta(['Inko'], {'inko': 567}), True),
        ('pero con uno de afuera, frena', salen_por_no_cuenta(['Inko', 'Oasis'], {'inko': 567}), False),
        ('y sin nadie que salga, tampoco pasa', salen_por_no_cuenta([], {'inko': 567}), False),
        # 🧩 las pandillas del 01/12/2026: el equipo se va, entran sus integrantes, y los eventos son los mismos
        ('una pandilla que se vuelve a leer en sus integrantes no frena',
         salen_sin_motivo(['Ana & Beto', 'Cora'], ['Ana', 'Beto', 'cora'],
                          [['701', '', '', '', 'Ana'], ['701', '', '', '', 'Beto'], ['702', '', '', '', 'Cora']],
                          [['701'], ['702']], sacados={}, canon_=lambda n: n), {}),
        ('un duplicado sacado de las dos hojas tampoco',
         salen_sin_motivo(['Dani'], ['Ana'], [['701', '', '', '', 'Ana']], [['701']], sacados={},
                          canon_=lambda n: n), {}),
        ('pero un evento procesado sin filas frena (un Resultados a medias)',
         sorted(salen_sin_motivo(['Ana & Beto'], ['Cora'], [['702', '', '', '', 'Cora']], [['701'], ['702']],
                                 sacados={}, canon_=lambda n: n)), ['Ana & Beto']),
        ('y quien todavía tiene filas y no está en la tabla, también',
         sorted(salen_sin_motivo(['Ana'], ['Beto'], [['701', '', '', '', 'Ana'], ['701', '', '', '', 'Beto']],
                                 [['701']], sacados={}, canon_=lambda n: n)), ['Ana']),
        ('y sin Eventos Procesados no hay con qué saber: frena',
         sorted(salen_sin_motivo(['Dani'], ['Ana'], [['701', '', '', '', 'Ana']], [], sacados={},
                                 canon_=lambda n: n)), ['Dani']),
    ]:
        ok = dio == esp
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    return mal


def main():
    if '--auto' in sys.argv:
        print('\n══ LA VITRINA ══')
        return 1 if _self_check() else 0

    if '--ensayo' in sys.argv:
        return 1 if ensayo() else 0

    if '--estructura' in sys.argv:
        # rehace `Ranking Temporada` y `Ranking Podios` con la cabecera
        # en la fila 1. Ver `rehacer_estructura()`: comprueba antes que
        # no haya nada que no se pueda recalcular.
        print('\n══ REHACER LA ESTRUCTURA ══\n')
        d = rehacer_estructura(dry='--aplicar' not in sys.argv)
        if d.get('freno'):
            print('   🔴 no lo hago: %s\n' % d['freno'])
            return 1
        for k, v in d.items():
            print('   %s: %s' % (k, v))
        print('')
        return 0

    if '--otras' in sys.argv:
        # 🔴 LAS OTRAS TRES VITRINAS. Dlx, 22/09/2026: *«no actualizaste
        # los demas rankings»*. `Ranking Temporada` se recalculaba y
        # Podios, Duelos y Mundial seguian con los numeros pegados a
        # mano de la pre-temporada.
        dry = '--aplicar' not in sys.argv
        print('\n══ PODIOS · DUELOS · MUNDIAL ══\n')
        out = escribir_todas(dry=dry)
        mal = 0
        for cual, d in out.items():
            r = d.get('r') or {}
            if dry:
                print('   %-10s %-22s %3d fila(s)  (simulacro)'
                      % (cual, d['hoja'], d['filas']))
                continue
            malas = r.get('total_malas') or 0
            mal += bool(malas)
            if r.get('igual'):
                print('   %-10s %-22s ✓ igual: %d fila(s), no la reescribo'
                      % (cual, d['hoja'], r.get('quedaron', 0)))
                continue
            print('   %-10s %-22s %3d escritas · %d quedaron  %s'
                  % (cual, d['hoja'], r.get('escritas', 0),
                     r.get('quedaron', 0),
                     '🔴 %d celda(s) no entraron' % malas if malas else 'ok'))
            for m in (r.get('malas') or [])[:3]:
                print('        %s' % m)
        print('')
        return 1 if mal else 0

    if '--escribir' in sys.argv:
        print('\n══ RECALCULAR `Ranking Temporada` ══\n')
        filas, avisos = tabla_nueva()
        for a in avisos:
            print('   ⚠️ %s' % a)
        if filas is None:
            # 🔴 CON LA VITRINA VACÍA NO ES UN ERROR: ES EL ESTADO ENTRE EL
            # ARRANQUE Y EL PRIMER EVENTO. `sheet/resetear.py --prueba` vacía
            # las crudas y esta vitrina (`resetear.VITRINA`); salir con 1 acá
            # hacía que el ciclo avisara «la vitrina no se escribe» cada 6 h
            # hasta el primer evento de la T1.
            vivas = [f for f in _leer_vitrina(HOJA, 'A%d:AZ' % (fila_cabecera(HOJA) + 1))
                     if any(str(c).strip() for c in f)]
            if not vivas:
                print('\n   ✅ `Resultados` y la vitrina están vacías: nada que '
                      'escribir\n      (la temporada todavía no tiene eventos).\n')
                # 🔴 PERO LAS MISIONES Y LAS DIVISIONES SÍ (revisión del 05/10/2026): es el estado del día que arranca
                # una temporada, y sin esto quedaban las de la prueba —con su cierre ya pasado— hasta el primer evento
                if '--aplicar' in sys.argv:
                    _semanales([])
                return 0
            print('\n   🔴 No escribo: `Resultados` está vacía y la vitrina tiene '
                  '%d fila(s).\n      Si arrancó la temporada, la vacía '
                  '`sheet/resetear.py --prueba`.\n' % len(vivas))
            return 1
        cab = cabecera_oficial()
        # 🔴 lo que le falta al final, como en `tabla_nueva()`; se escribe recién antes de la tabla, si se escribe
        faltan = columnas_que_faltan(cab)
        cab = cab + faltan
        print('   %d fila(s) · %d columnas' % (len(filas), len(cab)))
        if faltan:
            print('   ➕ la cabecera de la hoja no tiene %s: se agrega al final' % ', '.join(faltan))
        print('\n   las tres primeras:')
        for f in filas[:3]:
            print('      ' + ' | '.join('%-9s' % str(c)[:9] for c in f[:10]))
        if '--aplicar' not in sys.argv:
            print('\n   (simulacro: no escribí nada — `--escribir --aplicar`)')
            print('   ⚠️ Es una hoja PÚBLICA. El respaldo completo está en')
            print('      docs/sheet_respaldo/ (sheet/respaldar.py).\n')
            return 0

        # 🗺️ quién vuelve a jugar, con las mismas filas: no se lee nada más
        # 🏁 con las de después del cierre también: ver `todas_las_filas()`
        _filas, _duelos = todas_las_filas()
        escribir_retencion(_filas, _duelos)
        # 🏟️ las divisiones y 🎯 las misiones de la semana, también con las mismas filas
        _semanales(_filas)

        # 🔴 TRES PUERTAS ANTES DE TOCAR UNA HOJA PÚBLICA, y cada una
        # tapa una forma distinta de romperla sin que nada falle.

        # 1 · respaldo. Misma regla que `sheet/resetear.py`: lo que se
        #     reemplaza entero tiene que poder volver.
        sys.path.insert(0, SCR)
        from resetear import hay_respaldo
        rp = hay_respaldo().get('oficial') or arrastre_en_git()
        print('\n   respaldo oficial   %s' % (rp or '🔴 NO HAY'))
        if not rp:
            print('\n   🔴 No escribo sin respaldo. '
                  '`python sheet/respaldar.py`\n')
            return 1

        # 2 · que no encoja sola. Un `Resultados` leído a medias —una
        #     página incompleta de la API, un reproceso cortado— da una
        #     tabla más chica y perfectamente válida. Es el guardián que
        #     `pipeline.py` ya tiene para los pools, por el mismo motivo.
        if any('menos)' in a for a in avisos) and '--achicar' not in sys.argv:
            # 📣 Y QUIÉNES (Dlx, 12/10/2026, «1. Dale»): el aviso del ciclo cita este renglón, y con los nombres se ve
            # de una mirada si es un `Resultados` leído a medias o una limpieza —ese día, siete «personas» que eran
            # varios nombres juntos («TNR JJ»), de dos eventos sacados a propósito—
            salen = sorted(_nombres_vitrina(tabla_nueva.leidas) - _nombres_vitrina(filas))
            # 🧩 cada uno con su motivo (01/12/2026, las pandillas): ver `salen_sin_motivo()`. Se decide ANTES de
            # imprimir, así una tabla que encoge con motivo no deja renglones 🔴 que el ciclo citaría en el aviso
            import espejo_t1 as _EJ0
            mal = salen_sin_motivo(salen, _nombres_vitrina(filas), _EJ0.fuente('Resultados', 'rankings'),
                                   _EJ0.fuente('Eventos Procesados', 'rankings')) if salen else {'': 'nadie sale'}
            if mal:
                print('\n   🔴 La tabla encogería. Si es a propósito —un reset,')
                print('      gente que se fue— repetí con `--achicar`.')
                if salen:
                    print('   🔴 saldrían %d: %s%s' % (len(salen), ', '.join(salen[:8]), '…' if len(salen) > 8 else ''))
                    for n, por in list(mal.items())[:2]:   # con «saldrían», los tres 🔴 que cita el aviso
                        print('   🔴 %s: %s' % (n, por))
                print()
                return 1
            print('\n   ✅ la tabla encoge y se explica: salen %d y ninguno se lleva un resultado\n'
                  '      (%s%s)\n'
                  '      Su evento no cuenta, sigue con otro nombre, o se volvió a leer: `Resultados` tiene\n'
                  '      los mismos eventos que `Eventos Procesados`. Ver `salen_sin_motivo()`\n'
                  % (len(salen), ', '.join(salen[:6]), '…' if len(salen) > 6 else ''))

        # 3b · que el arrastre haya enganchado. Media tabla sin fila
        #      anterior no es «entró media Liga nueva», es que los
        #      nombres de `Resultados` no escriben igual que los de la
        #      vitrina — y entonces esta escritura les borra el `Rango`.
        sin_prev = [a for a in avisos if 'sin fila anterior' in a]
        if sin_prev:
            print('   ⚠️ %s' % sin_prev[0])
        if sin_prev and '--nuevos' not in sys.argv:
            n = int(sin_prev[0].split()[0])
            # 🔴 SE MIDE LA PERDIDA DEL LADO VIEJO, NO LA NOVEDAD DEL
            # NUEVO, y antes era al reves. La guarda existe para cazar
            # **deriva de nombres**: gente que ya estaba en la vitrina y
            # deja de enganchar porque se escribe distinto, con lo cual
            # esta escritura le borra el `Rango`. Eso se ve en cuantas
            # filas VIEJAS quedaron sin dueño, no en cuantas nuevas hay.
            #
            # ⚠️ CONTANDO NOVEDAD, LA T1 ENTERA ES UN FALSO POSITIVO. La
            # temporada arranca de cero: **todos** son nuevos, asi que
            # `n > len(filas)/2` es cierto en cada corrida de las primeras
            # semanas y el paso del ciclo se niega a escribir siempre.
            # Medido el 22/09/2026 con el primer evento completo: 9 de 15
            # sin fila anterior, y los 9 eran gente nueva de verdad —la
            # vitrina tenia 6 filas y las 6 engancharon—.
            #
            # ⚠️ Y CON LA VITRINA VACIA NO HAY NADA QUE PERDER: si no hay
            # filas viejas, no hay deriva posible. Un `--nuevos` en el
            # ciclo apagaria la guarda para siempre; esto la deja
            # encendida para el unico caso que importa.
            viejo_ids = tabla_nueva.viejo_ids
            enganchadas = tabla_nueva.enganchadas
            huerfanas = [k for k in viejo_ids if k not in enganchadas]
            if viejo_ids and len(huerfanas) > len(viejo_ids) / 2:
                print('\n   🔴 %d de %d fila(s) VIEJAS se quedaron sin '
                      'dueño.\n      Eso no es gente que se fue: son '
                      'nombres que dejaron de\n      escribirse igual, y '
                      'esta escritura les borra el Rango.\n      Si de '
                      'verdad son nuevos, repetí con `--nuevos`.\n'
                      % (len(huerfanas), len(viejo_ids)))
                for k in huerfanas[:6]:
                    print('      · %s' % k)
                print('')
                return 1
            if n:
                print('      (%d sin fila anterior, y las %d viejas '
                      'engancharon: es gente nueva)'
                      % (n, len(viejo_ids) - len(huerfanas)))

        # 🏆 lo calculado, también a datos/ (etapa 5b de sacar el Sheet): ver `espejo_t1.al_escribir_vitrina()`
        import espejo_t1 as _EJ
        _r = _EJ.al_escribir_vitrina(HOJA, cab, filas)
        # 🏆 YA NO VIVE EN EL SHEET (etapa 5b, 12/11/2026): el archivo es la vitrina, y no se escribe ni se viste nada
        # en el Oficial. Las puertas de arriba (que no encoja, que el arrastre enganche) siguen valiendo
        if _sin_sheet(HOJA):
            if _r is None:
                print('\n   🔴 no pude dejar la vitrina en datos/ (ver arriba)\n')
                return 1
            print('\n   ✓ %s en datos/ (%d fila(s)%s): ya no se escribe en el Sheet\n'
                  % (HOJA, len(filas), '' if _r else ', igual que antes'))
            return 0
        # 🔑 SI YA DICE LO MISMO, NO SE TOCA. Ver `ya_dice()`: sin eventos
        # nuevos, la vitrina es igual corrida tras corrida.
        if ya_dice(OFICIAL, HOJA, fila_cabecera(HOJA), cab, filas,
                   leido=getattr(tabla_nueva, 'leidas', None)):
            print('\n   ✓ la vitrina ya dice esto: no la reescribo\n')
            return 0
        print('\n   escribiendo…')
        if faltan:
            alargar_cabecera(faltan, cab[:len(cab) - len(faltan)])
            print('   ➕ cabecera: %s' % ', '.join(faltan))
        r = escribir_vitrina(filas, cab)
        # ⚠️ LA PORTADA TAMBIEN SE VISTE. Es la hoja que más se mira y
        # era justo la que quedaba sin rediseño, porque no se rehace.
        try:
            f = fila_cabecera(HOJA)
            if f == 1 and vestir(OFICIAL, HOJA, cab, filas):
                print('   ✨ diseño aplicado')
                anotar_diseno(HOJA, cab, filas)
        except Exception as e:                           # noqa: BLE001
            # el diseño no puede tumbar una escritura que ya salió bien
            print('   ⚠️ el diseño no se aplicó: %s' % str(e)[:80])
        print('   %d fila(s) escritas · %d quedaron en la hoja'
              % (r['escritas'], r['quedaron']))
        if r['quedaron'] != r['escritas']:
            print('   🔴 sobran o faltan filas: la cola no quedó limpia')
        for m in r['malas']:
            print('   🔴 %s' % m)
        if r['total_malas'] > len(r['malas']):
            print('   🔴 … y %d celda(s) más'
                  % (r['total_malas'] - len(r['malas'])))
        ok = not r['malas'] and r['quedaron'] == r['escritas']
        # 🔴 Y UNA SEGUNDA PREGUNTA, CON UNA LECTURA NUEVA. Ver
        # `alias_vivos()`: la comparación de arriba dio limpia con una
        # celda sin entrar, porque compara contra lo que mandé.
        sobran = alias_vivos()
        if sobran:
            ok = False
            print('\n   🔴 %d nombre(s) de la hoja siguen siendo un '
                  'ALIAS de otra persona:' % len(sobran))
            for _n, _real in sobran[:8]:
                print('      · %-24s tendría que decir  %s'
                      % (_n, _real))
            print('      -> esa celda no entró, o falta reescribir la '
                  'vitrina.\n         Repite el comando y vuelve a mirar.')
        print('\n   %s\n' % ('✅ la vitrina quedó como se calculó'
                             if ok else '🔴 la hoja NO quedó como se pidió'))
        return 0 if ok else 1

    if '--cobertura' in sys.argv:
        print('\n══ QUÉ COLUMNA DE LA VITRINA SALE DE DÓNDE ══\n')
        cab = cabecera_oficial()
        print('   `%s` fila %d · %d columnas\n'
              % (HOJA, fila_cabecera(HOJA), len(cab)))
        hay = sum(1 for c in cab if DE_DONDE.get(c))
        for i, c in enumerate(cab):
            letra = chr(ord('A') + i) if i < 26 else 'A' + chr(ord('A') + i - 26)
            de = DE_DONDE.get(c, '🔴 no sé qué es')
            print('   %-3s %-11s %s' % (letra, c[:11], de or '⚠️ hoy NO se puede'))
        print('\n   %d de %d se pueden recalcular del registro crudo' % (hay, len(cab)))
        faltan = [c for c in cab if c in DE_DONDE and not DE_DONDE[c]]
        print('   %d no: %s' % (len(faltan), ', '.join(faltan)))
        print('\n   ⚠️ Las cuatro de Most Wanted y el Rango salen de otro lado,')
        print('      así que un escritor que sólo sepa lo de arriba las BORRA.')
        print('      Ver el docstring: por eso todavía no hay escritor.\n')
        return 0

    if '--probar' in sys.argv:
        from motor import procesar, _llave16, _resolvedor
        from resultados import _filas_res, _filas_uno, _pais_de
        print('\n══ UNA LLAVE DE 16, AGREGADA A COLUMNAS DE VITRINA ══\n')
        r, _ = _resolvedor()
        ev = procesar(_llave16(), num=349, fecha='20/09', servidor='DRA',
                      resolver=r)
        paises, clave = _pais_de()
        ag = agregar(_filas_res(ev, paises, clave), _filas_uno(ev))
        cols = ['Puntos', 'Ev', '🥇', '🥈', '🥉', '🎖️', '➕', 'DRA',
                'Win%', '🔥']
        print('   %-14s %s' % ('rapero', ' '.join('%7s' % c for c in cols)))
        for quien, v in sorted(ag.items(), key=lambda x: -x[1].get('Puntos', 0)):
            print('   %-14s %s' % (quien[:14],
                                   ' '.join('%7s' % v.get(c, '') for c in cols)))
        print('\n   %d persona(s). Los 🎯 💀 🛡️ y el Rango no están: no salen'
              '\n   del registro crudo. Ver `--cobertura`.\n' % len(ag))
        return 0

    if '--comparar' in sys.argv:
        from escribir import Hoja
        print('\n══ EL REGISTRO CRUDO CONTRA LA VITRINA ══\n')
        import espejo_t1 as _EJ
        res = _EJ.fuente('Resultados', 'rankings --comparar', ajustes=True, temporada=True)
        uno = _EJ.fuente('1v1', 'rankings --comparar', temporada=True)
        print('   `Resultados` %d filas · `1v1` %d filas' % (len(res), len(uno)))
        if not res:
            print('\n   🔴 El registro crudo está VACÍO, así que la vitrina')
            print('      NO se puede regenerar: si se borra, no hay de dónde.')
            print('      Los 348 eventos se procesaron y su detalle no quedó.')
            print('      Se llena solo a partir del primer evento de la T1 que')
            print('      pase por `sheet/procesar_entrada.py`.\n')
            return 1
        ag = agregar_temporada(res, uno)   # como la vitrina: multiplicada y con el MW
        cab = cabecera_oficial()
        viv = _leer_vitrina(HOJA, 'A%d:%s' % (fila_cabecera(HOJA) + 1, HASTA))
        icol = {c: i for i, c in enumerate(cab)}
        iguales = distintos = 0
        for f in viv:
            f = list(f) + [''] * len(cab)
            quien = str(f[icol.get('Rapero', 1)]).strip()
            base = quien.split(' ')[0] if quien else ''
            mio = ag.get(base) or ag.get(quien)
            if not mio:
                continue
            for c in ('Puntos', 'Ev', '🥇', '🥈', '🥉'):
                if c not in icol or c not in mio:
                    continue
                suyo = str(f[icol[c]]).strip().replace(',', '')
                if suyo == str(mio[c]):
                    iguales += 1
                else:
                    distintos += 1
                    if distintos <= 10:
                        print('   %-14s %-7s vitrina %-9s  crudo %s'
                              % (base[:14], c, suyo, mio[c]))
        print('\n   %d celda(s) coinciden · %d no' % (iguales, distintos))
        print('')
        return 0

    print(__doc__)
    return 0


if __name__ == '__main__':
    sys.exit(main())
