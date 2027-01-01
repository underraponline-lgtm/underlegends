# -*- coding: utf-8 -*-
"""DE UNA LLAVE A PUESTOS Y PUNTOS. El calculo que hoy vive en el Apps Script.

    python sheet/motor.py --tablas     las tablas de Config, como las lee
    python sheet/motor.py --probar     una llave de 16 completa, de punta a punta

    from sheet.motor import procesar
    ev = procesar(batallas, num=349, fecha='20/09', servidor='DRA')
    from sheet.resultados import guardar
    guardar(ev, dry=False)

UNA BATALLA ES UNA FILA DE NUEVE CAMPOS, que es el formato de la hoja
`Entrada` y por lo tanto el unico que ya esta acordado:

    evento · servidor · fecha · participantes · ronda · ladoA · ladoB
    · ganador · notas

🔴 POR QUE SE PORTA, SI `Code.gs` YA LO HACE.

`procesarEvento` calcula esto desde 2025 y **nunca se ejecuto**: el `Log`
del Operativo dice `Total entradas 0` y los 348 eventos entraron por otro
camino. Dlx, 20/09: *«todo es automatico, lo del sheet es viejo»* — el bot
detecta y sube, sin pasar por el menu de la planilla. Este modulo es ese
calculo del lado de Python, para que `sheet/resultados.guardar()` reciba
algo que sumar.

⚠️ **LAS TABLAS SE LEEN DE `Config`, NO SE ESCRIBEN ACA.** Los puntos por
puesto son una decision de la Liga y viven en la planilla; copiarlos a
Python seria el cuarto lugar donde vive un numero que ya tiene duenio, y
este proyecto tiene tres casos documentados de lo que pasa entonces. El
costo es una llamada por evento, que ocurre una vez por torneo.

LO QUE CAMBIA RESPECTO DEL ORIGINAL, Y POR QUE
-----------------------------------------------
**1 · Los nombres se resuelven contra el padron ENTERO.**
`leerRaperos()` lee `A5:A500`. Los datos arrancan en la fila 10 y hay 875
raperos —hasta la 884—, asi que **ve 491 y no ve 384**: a un nombre de esa
mitad no lo encuentra y el evento termina en `Pendientes`, que es
exactamente lo que hay ahi. Aca entra por `sheet/padron.py`, que lee todo.

**2 · `Semifinal` sale de `Config` en vez de calcularse.** El original
ignora la fila `Semifinal` de la tabla y usa `floor((tercero+cuarto)/2)`.
Hoy dan lo mismo en las tres escalas —5250, 3500, 2625— asi que no hay
diferencia que medir; la diferencia es que **si alguien edita esa fila,
en el original no pasa nada**. Se usa el valor declarado y se avisa si no
coincide con el promedio, que es el chequeo que el original no tiene.

⚠️ **LOS PUNTOS DE MOST WANTED NO ESTAN PORTADOS.** `Code.gs` los suma
leyendo el registro de `Config!J2:M22`, y sin ese bloque cada fila sale con
`MW pts` vacio y `Puntos sin MW` igual al total. Es la respuesta honesta
—la misma que la carta Pais da con `—`— y no un cero disfrazado de dato.
Cuando se porten, entran en `_mw()` y nada mas cambia.
"""
import difflib
import os
import re
import sys
import unicodedata

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, SCR)
sys.path.insert(0, BASE)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass
from equipos import sin_parentesis                       # noqa: E402

# Las tres escalas y de que celdas sale cada tabla. ⚠️ SON RANGOS FIJOS,
# igual que en `Code.gs`, y por eso `docs/sheet_operativo.md` dice que en
# `Config` no se insertan ni se borran filas: mover una no falla, calcula mal.
RANGOS = {'16+': 'Config!A7:B14', '8-15': 'Config!C7:D12',
          '4-7': 'Config!A18:B23'}
MODS = 'Config!F5:G15'

# interno -> como se escribe en la hoja `Resultados`
ETIQUETA = {'campeon': 'Campeón', 'subcampeon': 'Subcampeón',
            'tercero': 'Tercero', 'cuarto': 'Cuarto',
            'semifinal': 'Semifinal', 'cuartos': 'Cuartos',
            'octavos': 'Octavos', 'r32': 'R32'}

# las rondas eliminatorias, de la mas honda a la menos, con su puesto
CAIDA = [('cuartos', 'cuartos'), ('octavos', 'octavos'), ('r32', 'r32')]

#: 🔑 R19 (Dlx, 13/10/2026, «Sí», PARA TODOS): LA RONDA QUE LA ESCALA 8-15 NO TIENE PAGA 625. Era una decisión por evento
#: —FVS UNDER, 12/10, *«b»*, «como URBAN LEAGUE en la guía §3.6»— y quedaba cobrando 0 el resto: medido el 13/10, 16
#: personas en cuatro eventos (#380, #398, #418 y #422), dos de ellas con «Nadie siguió (cobran la ronda)» que cobraban 0.
#: ⚠️ SÓLO LO QUE LA ESCALA NO TIENE: lo que `Config` paga manda, y un `paga: N` de Dlx para un evento también. Y sólo la
#: 8-15: la 4-7 no se decidió.
FUERA_DE_ESCALA = {'8-15': {'octavos': 625, 'r32': 625}}


def pago_fuera_de_escala(esc, puesto):
    """Lo que paga `puesto` en la escala `esc` cuando `Config` no lo tiene (`FUERA_DE_ESCALA`, R19), o 0."""
    return (FUERA_DE_ESCALA.get(esc) or {}).get(puesto, 0)


def final_sin_campeon(ganador, notas):
    """🏆 R24: ¿la final no tiene ganador y lleva la nota «sin campeón» de ✅ Decidir? (La doble no: eso lo mira
    `procesar()`.) Una función y no una línea suelta porque la usan dos: `procesar()` para pagar el promedio, y
    `decidir.suma_ya_no()` para saber si el aviso de SUMA de un evento ya cargado sigue saliendo."""
    return not str(ganador or '').strip() and 'sin campeón' in str(notas or '').lower()


#: los puestos de un solo dueño, los únicos que mira el chequeo de SUMA (§13): en semis y cuartos hay tantos perdedores
#: como batallas
PUESTOS_SUMA = ('campeon', 'subcampeon', 'tercero', 'cuarto')


def vale_el_puesto(tab, pu, sin_campeon=False):
    """🔴 Lo que un puesto de un solo dueño puede repartir, para el chequeo de SUMA (guía, Parte 2 §13): lo que dice la
    tabla, salvo el subcampeón de una final sin campeón (R24), que se lleva 1.º + 2.º entre los dos finalistas.

    ⚠️ UN SOLO LUGAR PARA ESTA REGLA (auditoría de los lectores, 19/11/2026): el arreglo del 17/11 la escribió dentro de
    `procesar()`, y las preguntas que el aviso viejo ya había abierto en ✅ Decidir —#8 del #611 y #9 del #613— seguían
    ahí, porque nada sabía que el aviso había dejado de salir. `decidir.suma_ya_no()` las cierra con esta misma cuenta:
    si mañana la regla cambia otra vez, el cierre la sigue sola."""
    if pu == 'subcampeon' and sin_campeon:
        return tab.get('campeon', 0) + tab.get('subcampeon', 0)
    return tab.get(pu, 0)

#: la fase de eliminación de una NAVE DE FUNA: paga por lugar, con empate.
#: Ver `procesar()` y `llaves_a_entrada.filas_funa()`.
FUNA_R = 'fase de eliminacion'

# 🔴 EL PUENTE ENTRE DOS VOCABULARIOS QUE TENIAN QUE COINCIDIR Y NO
# COINCIDIAN. `bot/escuchar.py` normaliza **toda** forma de escribir una
# ronda a un juego de nombres —`SEMIFINALES`, `TERCER LUGAR`,
# `DIECISEISAVOS`— y este modulo buscaba otros: `semifinal`, `tercer
# puesto`, `r32`. Tres de ocho no se encontraban nunca.
#
# Lo que costaba, medido el 23/09/2026 sobre las llaves cargadas:
# `por('semifinal')` devolvia **[]** en las dos, asi que **los cuatro
# perdedores de semifinal no recibieron ninguna fila**. Los de cuartos
# si —esa palabra coincide— y el campeon y el subcampeon tambien. O sea
# que la llave se cargaba entera menos una ronda, y justo la que mas
# puntos da despues del podio: `Config` dice **5250** para una de 16+.
#
# ⚠️ NO FALLABA NI AVISABA. Salia un evento valido al que le faltan dos
# personas, y esas dos quedan con `Ev=0` — o sea con su Bloqueada
# diciendo «0/1 PARTICIPACION» despues de haber llegado a semifinales.
# Se vio mirando la carta de MAU KC, no leyendo el codigo.
#
# ⚠️ Y LA DIRECCION DEL PUENTE IMPORTA: manda el lector, porque es lo
# que queda escrito en `Entrada`. Cambiar los nombres del motor y no los
# de la hoja dejaria los datos viejos sin leer.
DE_LLAVE = {
    # ⚠️ el filtro «normalmente equivale a R32 → 625» (guía de Dlx,
    # §3.6). La clasificatoria y las preliminares dependen de DÓNDE
    # están en la llave, así que no se mapean: se avisan (ver abajo).
    'filtros': 'r32',
    # 🔑 y la CLASIFICATORIA, como dieciseisavos (Dlx, 12/11/2026, por QCYO RAPEEN 12, #593: «Como dieciseisavos (625)»).
    # Cobraba 0 y se avisaba como ESCALA. Las preliminares siguen sin mapear: se avisan
    'clasificatorias': 'r32',
    'clasificatoria': 'r32',
    'semifinales': 'semifinal',
    'tercer lugar': 'tercer puesto',
    'dieciseisavos': 'r32',
    'gran final': 'final',
    'cuartos de final': 'cuartos',
}


#: 🔑 LOS FORMATOS DE VIDAS NO SON UNA LLAVE. Dlx, 28/09/2026: *«SNAKE ARENA
#: es formato TIPO 5 VIDAS donde sólo hay 5 competidores, como la Red Bull 5
#: Vidas»*. Cada batalla le quita una vida al que pierde, el ganador se queda
#: y el que llega a N derrotas queda afuera. No hay final ni semis: el lugar
#: sale del ORDEN EN QUE CAYERON, que es puntuar por posición y no por nombre
#: de ronda (guía de Dlx, §3.6). La ronda se escribe «5 vidas» en `Entrada`.
#:
#: ⚠️ Y SON UNO DE MUCHOS. Dlx, el mismo día: *«hay muchos formatos de rap…
#: pandillas, multiverse, etc.»*. Lo que el motor necesita de cualquiera es
#: lo mismo: el LUGAR final de cada uno (eso paga) y las batallas 1v1 (eso es
#: duelo). Un formato nuevo es otra forma de sacar el lugar, no otro motor.
VIDAS = re.compile(r'^(\d+)\s*vidas?$')


#: 🔑 LA DOBLE ELIMINACIÓN (Dlx, 07/10/2026, con la plantilla de 8 de PLEXKITS). Dos llaves —la de ganadores y la de
#: perdedores— y la gran final; el lector las escribe así (`escuchar.DOBLE_G`). Como las vidas, es otra forma de sacar
#: el LUGAR: cada uno queda afuera con su SEGUNDA derrota, y el orden en que caen es el lugar. Ver `lugares_doble()`.
DOBLE_G, DOBLE_P = 'llave de ganadores', 'llave de perdedores'


def doble_de(batallas):
    """¿Es un evento de doble eliminación? El que tiene llave de perdedores."""
    return any(ronda_de(b.get('ronda')) == DOBLE_P for b in batallas)


def puesto_doble(n, gano=True):
    """Lo que paga el lugar `n` en la doble eliminación. Dlx, 07/10/2026 (*«por dónde cae»*), sobre la de 8: campeón
    el que gana la final, subcampeón el que la pierde, 3.º el que pierde la final de perdedores, 4.º el de antes,
    «Cuartos» los dos que caen antes (5.º y 6.º) y «Octavos» los dos primeros en caer (7.º y 8.º).

    🔑 DEL 9.º AL 16.º, «OCTAVOS» SI GANÓ ALGUNA BATALLA, Y «R32» EL QUE PERDIÓ LAS DOS QUE JUGÓ (Dlx, 08/10/2026,
    sobre la de FFA, de 17: *«lo que tú consideres»*). Con R32 para todos, la primera batalla de la llave de perdedores
    no cambiaba los puntos de nadie —el 9.º y el 16.º cobraban lo mismo— y quien acaba de perder no tenía por qué
    quedarse a jugarla. Así la primera en caer sigue cobrando menos, que es lo que Dlx eligió para la de 8. Del 17.º
    para abajo, R32.

    ⚠️ NO ES `puesto_de_lugar()`: ahí del 5.º al 8.º son todos «Cuartos» (lo que pagó la #320 5 VIDAS). Acá cada
    ronda de la llave de perdedores saca a dos —en la de 8— y Dlx eligió que la primera en caer cobre menos."""
    return ({1: 'campeon', 2: 'subcampeon', 3: 'tercero', 4: 'cuarto'}.get(n)
            or ('cuartos' if n <= 6 else 'octavos' if n <= 8 or (n <= 16 and gano) else 'r32'))


def pago_doble(tab, puesto):
    """Lo que cobra un puesto de la doble con la escala `tab`.

    🔴 LAS ESCALAS DE 8-15 Y DE 4-7 TERMINAN EN «CUARTOS» (`Config`), y la doble de 8 paga «Octavos» al 7.º y al 8.º:
    `tab.get('octavos', 0)` les daba CERO, callado, porque el aviso de `ESCALA:` saltea las rondas de la doble. Lo
    que la escala no tiene es la mitad del escalón de arriba, que es como baja la de 16+ (2.500 → 1.250 → 625)."""
    if tab.get(puesto):
        return tab[puesto]
    arriba = {'octavos': 'cuartos', 'r32': 'octavos'}.get(puesto)
    return pago_doble(tab, arriba) // 2 if arriba else 0


def lugares_doble(batallas, resolver=None):
    """`(orden, avisos)` de un evento de doble eliminación: los lados del campeón al primero que cayó.

    🔑 CADA UNO CAE EN SU ÚLTIMA BATALLA, SI LA PERDIÓ, en el orden de las filas —que es el de la llave: la de
    ganadores, la de perdedores y la final—. Casi siempre es su segunda derrota; cuando no, la llave manda:

      · LA GRAN FINAL ESCRITA UNA VEZ (FFA, Doble Eliminación Vol. 2, 08/10/2026; Dlx: *«MAKMA es de la llave de
        ganadores, nunca perdió una vida, pero ya perdió 1… ahora tiene PICHULA que ganarle una vez más»*). Si el
        campeón viene de perdedores hubo revancha, aunque la llave escriba la final una sola vez: el otro llega a su
        última batalla con UNA derrota y es el subcampeón igual.
      · QUIEN NO SIGUIÓ: ALEXIZ perdió en Octavos y no aparece en la de perdedores (la misma noche, KULRW entró
        directo ahí). Con la regla de las dos derrotas quedaban «en pie» y no se pagaba a nadie.

    Contar derrotas hacía que una llave bien escrita quedara sin pagar por cualquiera de las dos. Un lado es una
    persona o un equipo, por su clave (`_clave_lado()`).

    ⚠️ CON MÁS DE UNO EN PIE NO SE PAGA: la llave no terminó, o falta el ganador de alguna batalla. Se avisa."""
    perdidas, ultima, perdio, vistos, rep, avisos = {}, {}, {}, [], {}, []
    for i, b in enumerate(batallas):
        p = _perdedor(b)
        kp = _clave_lado(p) if p else ''
        for lado in (b.get('ladoA'), b.get('ladoB')):
            k = _clave_lado(lado)
            if not k:
                continue
            if k not in rep:
                vistos.append(k)
                rep[k] = lado
            ultima[k] = i
            perdio[k] = k == kp
        if kp:
            perdidas[kp] = perdidas.get(kp, 0) + 1
            if perdidas[kp] > 2:
                avisos.append('DOBLE: %s pierde %d veces — revisar el orden de las filas' % (rep.get(kp, p), perdidas[kp]))
    vivos = [k for k in vistos if not perdio[k]]
    if len(vivos) != 1:
        avisos.append('DOBLE: terminan %d en pie (%s): la llave no terminó o falta un ganador — no se pagan los '
                      'puestos' % (len(vivos), ', '.join(rep[k] for k in vivos) or '—'))
        return [], avisos
    cayeron = sorted((k for k in vistos if perdio[k]), key=lambda k: ultima[k])
    return [rep[k] for k in vivos + list(reversed(cayeron))], avisos


def puesto_de_lugar(n):
    """Lo que paga el lugar `n` cuando el formato ordena por POSICIÓN.

    Del 5.º al 8.º es lo de cuartos y del 9.º al 16.º lo de octavos: es lo
    que pagó la #320 5 VIDAS, donde el 5.º cobró 1.250 (guía, §10.1).
    """
    return ({1: 'campeon', 2: 'subcampeon', 3: 'tercero', 4: 'cuarto'}.get(n)
            or ('cuartos' if n <= 8 else 'octavos' if n <= 16 else 'r32'))


def norm(s):
    """minusculas sin tildes. Es `normPos` de Code.gs, igual."""
    s = unicodedata.normalize('NFD', str(s or '').lower())
    return ''.join(c for c in s if unicodedata.category(c) != 'Mn').strip()


def ronda_de(r):
    """El nombre que usa este módulo para esa ronda. Ver `DE_LLAVE`."""
    n = norm(r)
    return DE_LLAVE.get(n, n)


#: las rondas de una llave, de la primera a la última (para `piso_equipos()`)
ORDEN_RONDAS = ['r32', 'octavos', 'cuartos', 'semifinal', 'final']


def gano_y_no_siguio(batallas, resolver, equipo):
    """🎟️ `[(persona, lado, batalla)]`: quien ganó su ronda de a uno, no volvió a aparecer, y se sabe que no es otro con apodo.

    Dlx, 25/12/2026, la regla de los cupos: *«quien ganó conserva su victoria y cobra hasta la ronda en que se bajó»*. El
    motor paga al que PIERDE, así que quien ganaba y no seguía se quedaba en 0 y el que perdió contra él cobraba. Desde el
    02/10 (Geoka) se pagaba persona por persona (`decidir.cobra_ronda()`), porque quien no vuelve a aparecer también puede
    ser alguien que siguió con un nombre troll: Oasis jugó octavos como «Park-Ji Sung» y cuartos como Oasis.

    🔑 LO QUE SEPARA LOS DOS CASOS ES QUIÉN ENTRÓ. Si el que ganó está en la Lista y todos los que aparecen nuevos en la ronda
    siguiente también, ninguno es él. Con un solo nombre sin dueño entre los nuevos podría serlo: no se paga, y sigue la
    decisión de siempre. Andy (#840, FFA, 25/12): ganó octavos y cuartos, no contestó, y MCO —que ya había perdido— entró
    en su lugar; el host lo dijo en la llamada. Sin ronda siguiente no se sabe si siguió, y tampoco se paga."""
    conocidos = set((getattr(resolver, 'padron', None) or {}).values())
    if not conocidos:
        return []
    gente, pasan = {}, {}
    for b in batallas:
        r = ronda_de(b.get('ronda'))
        if r not in ORDEN_RONDAS:
            continue
        lados = [str(b.get(k) or '').strip() for k in ('ladoA', 'ladoB')]
        tambien = [x.strip() for m in re.finditer(r'también pasa\s*:\s*([^;|·]+)', str(b.get('notas') or ''), re.I)
                   for x in m.group(1).split(' / ')]
        # con equipos en la ronda no hay uno que entra por uno que sale
        if any(len(equipo(x) or [x]) > 1 for x in lados + tambien if x):
            gente[r] = None
            continue
        if gente.setdefault(r, set()) is None:
            continue
        gente[r] |= {resolver(x) for x in lados + tambien if x}
        for x in [str(b.get('ganador') or '').strip()] + tambien:
            if x:
                pasan.setdefault(r, []).append((resolver(x), x, b))
    out, orden = [], [r for r in ORDEN_RONDAS if r in gente]
    for r, sig in zip(orden, orden[1:]):
        if gente[r] is None or gente[sig] is None:
            continue
        nuevos = gente[sig] - {q for q, _x, _b in pasan.get(r) or []}
        # ⚠️ uno que entra por cada uno que falta: una batalla sin ganador no llega acá (es una pregunta de ✅ Decidir), y
        # quien está en ella parecería no haber seguido
        faltan = {q for q, _x, _b in pasan.get(r) or []} - gente[sig]
        # y alguien de la ronda anterior tiene que estar: si no, es otra llave (#634: la final, con dos que no venían de la semi)
        if nuevos - conocidos or len(faltan) > len(nuevos) or faltan == {q for q, _x, _b in pasan.get(r) or []}:
            continue
        despues = set().union(*(gente[x] or set() for x in orden[orden.index(sig):]))
        for q, x, b in pasan.get(r) or []:
            # 🔎 y nadie nuevo se llama parecido: «Noa» y Noah, «MAGMA» y Makmah, «Adriagner» y Adrianex están los dos en la
            # Lista y son el mismo (medido sobre la T1 el 26/12: 5 de 36)
            if any(difflib.SequenceMatcher(None, norm(q), norm(n)).ratio() >= .5 for n in nuevos):
                continue
            if q in conocidos and q not in despues and q not in {o[0] for o in out}:
                out.append((q, x, b))
    return out


def piso_equipos(batallas, tab, esc=None):
    """🪜 `(piso, integrantes)`: lo que cobran los eliminados de la última ronda DE A UNO antes de que la llave pase a
    equipos, y los integrantes de los equipos de ahí en adelante. `(0, [])` si la llave no es así: toda de a uno,
    toda por equipos, o con una ronda de a uno después de una por equipos. Ver el piso en `procesar()`. Con `esc`, la
    ronda que la escala no tiene paga lo de `FUERA_DE_ESCALA` (R19), como a los que cayeron ahí."""
    tipo = {}
    for b in batallas:
        r = ronda_de(b.get('ronda'))
        if r not in ORDEN_RONDAS:
            continue
        eq = any(len(equipo(x)) > 1 for x in (b.get('ladoA'), b.get('ladoB')) if x)
        tipo[r] = tipo.get(r, False) or eq
    rs = [r for r in ORDEN_RONDAS if r in tipo]
    i = next((k for k, r in enumerate(rs) if tipo[r]), None)
    if not i or not all(tipo[r] for r in rs[i:]):
        return 0, []
    _p = dict(CAIDA, semifinal='semifinal').get(rs[i - 1], '')
    piso = tab.get(_p, 0) or pago_fuera_de_escala(esc, _p)
    gente = []
    for b in batallas:
        if ronda_de(b.get('ronda')) in rs[i:]:
            for x in (b.get('ladoA'), b.get('ladoB')):
                for m in equipo(x) if x else []:
                    if m not in gente:
                        gente.append(m)
    return piso, gente


def escala_de(participantes):
    n = int(participantes or 0)
    return '16+' if n >= 16 else '8-15' if n >= 8 else '4-7' if n >= 4 else None


#: Lo que la llave escribe **al lado** del nombre y no es el nombre:
#: `(sustituto)`, y los emoji que no son banderas —`👻` marca algo del
#: torneo—. Las banderas ya las saca `comun/claves.clave()`.
#: 👯 y contando los paréntesis que van uno adentro del otro: ver `equipos.sin_parentesis()` (#841)
_EMOJI = re.compile('[\U0001F300-\U0001FAFF☀-➿]')


def _sin_anotaciones(n):
    """El nombre sin lo que la llave le agrega. Ver `resolver()`."""
    return _EMOJI.sub('', sin_parentesis(n, abierto=False)).strip()


def _clave_lado(n):
    """Un lado para compararlo con la nota `Sin integrantes:` —sin banderas,
    paréntesis, tildes ni espacios de más—. Ver `nadie` en `procesar()`."""
    return re.sub(r'\s+', ' ', norm(_sin_anotaciones(n)))


def equipo(nombre):
    """Los integrantes de un lado. Vive en `sheet/equipos.py`.

    🔴 ESTO PARTIA SOLO POR COMA Y POR ESO NUNCA SE ACTIVO. La division
    de puntos de `sumar()` esta escrita desde siempre —`pts // len(ms)`—
    y el primer evento por equipos de la T1 igual le dio el puesto
    completo a cada equipo: la gente escribe `sosa+papa+ bna🇯🇴`, no
    `sosa, papa, bna`. Medido el 22/09/2026 sobre #349: de 5 lados por
    equipos, **0 se partieron**, y los 15 integrantes reales no sumaron
    un punto. No fallo nada — se cargaron cinco «raperos» inventados.

    Es la forma que `CLAUDE.md` documenta tres veces: la decision existia
    en el codigo, leyendo otro formato. Ahora el separador vive en un solo
    lugar y lo usan tambien `resultados._filas_uno()` y el lector.
    """
    from equipos import integrantes
    ns, _cortado = integrantes(nombre)
    return ns


# ── lo que se lee de la planilla ──────────────────────────────────────

def _leer(rng):
    # 🔴 CON REINTENTO: las tablas de puntos se leen en cada carga de
    # eventos del ciclo, y un 429 acá tumbaba la carga entera. Es el mismo
    # agujero que mató el ciclo de las 6:52 AM ET del 24/09/2026 desde otro
    # archivo. Ver `sheet/reintentar.py`.
    # 🗄️ POR `escribir._pedir()` (etapa 4c de sacar el Sheet, 11/11/2026): reintenta el 429 y el 5xx igual que
    # `reintentar`, y es donde se compara cada lectura de `Config` con su archivo de `datos/` (`espejo_t1`)
    import requests
    from escribir import _pedir
    return _pedir('GET', '/values/%s' % requests.utils.quote(rng)).get('values', [])


def _pct(v):
    """`50%` o `0,5` o `0.5` -> 0.5. Vacio -> 0."""
    s = str(v or '').strip().replace(',', '.')
    if not s:
        return 0.0
    if s.endswith('%'):
        return float(s[:-1]) / 100.0
    x = float(s)
    # ⚠️ UN `50` SUELTO ES 50 %, NO 5000 %. La celda esta formateada como
    # porcentaje, asi que la API puede devolver `50%` o `0.5` segun como se
    # la haya escrito. Un numero mayor que 1 solo puede ser lo primero.
    return x / 100.0 if x > 1 else x


def tablas():
    """{escala: {puesto: puntos}} desde `Config`."""
    out = {}
    for esc, rng in RANGOS.items():
        d = {}
        for f in _leer(rng):
            if len(f) >= 2 and str(f[0]).strip() and str(f[1]).strip():
                try:
                    d[norm(f[0])] = int(float(str(f[1]).replace(',', '')))
                except ValueError:
                    continue
        out[esc] = d
    return out


def tablas_guardadas():
    """`tablas()` y `modificadores()` desde `datos/escala.json`, sin el Sheet.

    Es la copia de `Config` que `bot/subir_web.py` refresca cada vez que la
    lee bien, con los puestos como los muestra la Guía («Dieciseisavos» es
    `r32`). ⚠️ SÓLO PARA EL SELF-CHECK: procesar un evento de verdad con una
    copia es justo lo que el docstring de este módulo pide no hacer.
    """
    import io
    import json
    with io.open(os.path.join(BASE, 'datos', 'escala.json'), encoding='utf-8') as f:
        d = json.load(f) or {}
    de = {'dieciseisavos': 'r32'}
    tab = {e: {de.get(norm(k), norm(k)): int(v) for k, v in filas}
           for e, filas in (d.get('tablas') or {}).items()}
    walkin = {0: 1.0}
    walkin.update({int(k): v / 100.0 for k, v in d.get('walkin') or []})
    return tab, {'revivido': (d.get('revivido') or 50) / 100.0, 'walkin': walkin}


def modificadores():
    filas = {}
    for i, f in enumerate(_leer(MODS)):
        filas[5 + i] = f
    def col(n, j=1):
        f = filas.get(n) or []
        return f[j] if len(f) > j else ''
    return {'walkin': {0: _pct(col(7)), 1: _pct(col(8)),
                       2: _pct(col(9)), 3: 0.0},
            'revivido': _pct(col(12)), 'invitado': _pct(col(14))}


def _resolvedor():
    """nombre suelto -> nombre del padron. Cae con gracia si no responde.

    🔴 Y ANOTA LOS QUE NO ENCUENTRA, EN `resolver.fallo`.

    Sin eso, un nombre mal tipeado **se convierte en un rapero nuevo** y
    nadie se entera: probado el 20/09/2026, escribir `Konnan` en la final
    de una llave de 16 da un `Konnan` campeon con 10.000 puntos, sin un
    solo aviso. En un flujo donde las llaves las carga una persona a mano
    —que es el caso, Dlx 20/09— **ese es el fallo mas probable de todos**,
    y encima el mas caro: ensucia el padron, el ranking y las tarjetas a
    la vez, y se descubre cuando alguien pregunta quien es Konnan.

    ⚠️ Devolver el nombre tal cual sigue siendo lo correcto: el motor no
    puede decidir que hacer. Lo que no puede pasar es que no se avise.
    """
    def _pelado(n):
        return str(n or '').strip()

    try:
        from padron import seguro
        from comun.claves import clave
        p = seguro()
    except Exception:                                    # noqa: BLE001
        _pelado.fallo = set()
        _pelado.padron = {}
        _pelado.n_padron = 0
        return _pelado, 0
    porclave = {}
    for d in p.values():
        nom = d.get('nombre') or ''
        if nom:
            porclave.setdefault(clave(nom), nom)

    # 🔴 Y LOS AKAs, QUE ESTE RESOLVEDOR NO MIRABA. Dlx, 22/09/2026:
    # *«deberia usarse los AKAS registrados de como se verificaron o como
    # se encuentran en lista de raperos o akas»*.
    #
    # El indice se armaba **solo con los nombres del padron**, asi que un
    # alias registrado no servia de nada acá. Medido ese dia sobre la
    # llave #349: `Pichulitamc` cayo en `Pendientes` como «no esta en el
    # padron» **teniendo su fila en `AKAs`** —`Pichulitamc -> PichulaMc`,
    # uno de los 185 alias cargados—. La hoja existe, la cargamos, la
    # construye `sheet/construir_akas.py`, y el unico paso que resuelve
    # nombres de llaves leia otra cosa.
    #
    # Es la misma forma que `comun/crews.py` ya denunciaba de esta misma
    # hoja: *«la hoja AKAs del Operativo resuelve kibak -> valen, y este
    # cruce NO los resuelve»*.
    #
    # ⚠️ VAN DESPUES Y CON `setdefault`: un nombre real NUNCA lo pisa un
    # alias. Si alguien se llama igual que el alias de otro, gana la
    # persona — que es lo que evita unir a dos por parecido.
    try:
        import construir_akas as _AK
        _alias = (_AK.cargar() or {}).get('alias') or {}
        for _a, _real in _alias.items():
            k = clave(_a)
            if k and _real:
                # y el alias apunta al nombre del padron, no al texto
                # crudo de la hoja: si `PichulaMc` esta escrito distinto
                # alla, se resuelve una vez acá y no en cada llamada.
                porclave.setdefault(k, porclave.get(clave(_real), _real))
    except Exception:                                    # noqa: BLE001
        # sin AKAs se sigue con el padron: menos resolucion, no un fallo
        pass

    def resolver(n):
        n = str(n or '').strip()
        if not n:
            return ''
        hallado = porclave.get(clave(n))
        if hallado is None and '/' in n:
            # 🪪 «Juancito//MCO 🇦🇷» (WOF, #841, 25/12/2026): dos nombres con barra, y la Lista dice que los dos son de LA
            # MISMA persona. Si uno no está, o son dos personas, no se toca
            _dos = [porclave.get(clave(p)) for p in re.split(r'/+', n) if clave(p)]
            if len(_dos) > 1 and None not in _dos and len(set(_dos)) == 1:
                hallado = _dos[0]
        if hallado is None:
            # 🔴 SEGUNDO INTENTO SIN LAS ANOTACIONES DE LA LLAVE, y esto
            # es lo unico que las separa de un nombre desconocido.
            # Medido el 22/09/2026 sobre #349: `Pichulitamc🇦🇷👻`,
            # `Neo🇦🇷👻(pollo)` y `agus🇦🇷(yinn)` cayeron en `Pendientes`
            # como «no esta en el padron». Dos de los tres SI estan —Neo
            # y Agus— y lo que sobraba era el `👻` y el `(sustituto)` que
            # la llave escribe al lado del nombre.
            #
            # ⚠️ ES UN **RESPALDO**, NO UNA LIMPIEZA DE ENTRADA, y la
            # diferencia importa: `TøKīØ🦠🧠` es un nombre real del padron
            # **con emoji**. Limpiar siempre lo romperia. Se prueba tal
            # cual primero y solo si no aparece se reintenta pelado.
            #
            # ⚠️ Y `(algo)` SE TIRA, o sea que el puesto queda del titular
            # del casillero. `agus🇦🇷(yinn)` en la final quiere decir que
            # yinn entro por agus: quien cobra es una decision de la Liga,
            # no del parser, y el titular es la lectura conservadora. Si
            # Dlx decide al reves, se cambia aca y en un solo lugar.
            pelado = _sin_anotaciones(n)
            if pelado and pelado != n:
                hallado = porclave.get(clave(pelado))
            if hallado is None:
                # 🔴 SIN EL `(algo)`, AUNQUE NO ESTÉ EN EL PADRÓN. Antes se
                # devolvía `n` tal cual, así que un desconocido quedaba
                # bautizado con su anotación: `money maker(cj)` y `money
                # maker` eran dos personas en la vitrina —las dos estaban
                # en la hoja el 24/09/2026— y en `1v1` el duelo salía a
                # nombre de la versión con paréntesis. Lo de adentro es
                # a quién le ganó o quién entró por él, nunca su nombre.
                #
                # ⚠️ SÓLO EL PARÉNTESIS, NO LOS EMOJIS: `TøKīØ🦠🧠` es un
                # nombre real con emoji, que es la razón de arriba para
                # probar primero tal cual. Y sigue anotado como
                # desconocido, así que va a `Pendientes` igual — con el
                # nombre que alguien puede buscar.
                limpio = sin_parentesis(n, abierto=False).strip() or n
                resolver.fallo.add(limpio)
                return limpio
        return hallado
    resolver.fallo = set()
    resolver.padron = porclave
    # cuántos del PADRÓN (sin los alias): 0 es «no se pudo leer»
    resolver.n_padron = len(p)
    return resolver, len(porclave)


#: hasta cuántas palabras puede tener UN nombre de la Lista, para `juntos()`
JUNTOS_MAX = 3


def juntos(nombre, resolver, otros_lados=()):
    """👥 Los nombres de la Lista que un nombre desconocido junta sin «+», o `None`. Dlx, 12/10/2026, «2. Me gusta».

    La Fecha Rempalago Vol. 64 (FFA, 11/10) escribe los equipos «[Plink BNA Six JJ]», y el ranking los cargaba como UNA
    persona que no existe. Sólo si el nombre NO está en la Lista, no tiene separadores (eso ya es `equipo()`) y se arma
    ENTERO, palabra por palabra, con dos o más de la Lista —los alias cuentan: Plink es Guess—. Si sobra una palabra
    («Scot yinn guty», «Agustín la reliquia») no se adivina: queda como está y va a `Pendientes`.

    🔴 Y NO SI UNA PIEZA ES SU RIVAL EN ESA MISMA BATALLA (20/11/2026). LA BELLA ARTE DE LA DESGRACIA VOL5 (#467, FFA,
    13/10) escribe «MAGIC OG» —el nombre de Discord de Magic, cuya cuenta se anotó «magicog»— y esto lo partía en
    Magic + OG con OG en el OTRO lado del mismo triple de octavos: Magic cobraba la mitad de un equipo de dos (−625).
    Nadie está en los dos lados de UNA batalla, así que eso no es un equipo. `otros_lados` son las claves de sus rivales
    (`_rivales_de()`); con una pieza ahí no se adivina, y el nombre va a `Pendientes`.
    ⚠️ LA MISMA BATALLA, NO LA RONDA. La primera versión miraba la ronda entera («nadie juega dos lados de una ronda») y
    eso es falso en formatos que Dlx aprobó: en el draft el drafteado juega solo en una batalla y dentro de un equipo en
    otra de la MISMA ronda, y cobra las dos cosas (guía §9.1, «EL DRAFTEADO COBRA LAS DOS COSAS, ENTERAS»; NOVEDADES
    1.44, 28/09, el revivido «dos veces en la misma ronda»). En datos/llaves_t1.json pasa en 5 eventos de FFA —#454
    Erian, #542 LRS, #593 Six («Drafteado: six»), #647 Colesito, #665 NC—: con ese equipo escrito sin «+», la regla
    por ronda no lo partía (en #665 Trelok bajaba de 4.583 a 3.333) y dejaba un nombre inventado en `Pendientes`. El
    MULTIVERSE de la #489 (19/10), donde OG jugaba otro filtro de esa ronda, es la misma estructura que un draft: ahí
    lo cubre el alias de `akas_a_mano.json` («Magic OG» es Magic), no esta regla.
    ⚠️ Y NUNCA EL EVENTO: en la #456 de arriba Guess, BNA y Six juegan los cuartos de a uno y la final como equipo."""
    pad = getattr(resolver, 'padron', None) or {}
    try:
        from comun.claves import clave
    except ImportError:
        return None
    n = str(nombre or '').strip()
    if not pad or not n or len(equipo(n)) > 1 or clave(n) in pad or clave(_sin_anotaciones(n)) in pad:
        return None
    ws = [w for w in re.split(r'[\s\[\]]+', sin_parentesis(re.sub(r':[A-Za-z_]+:', ' ', n), abierto=False, por=' ')) if clave(w)]
    if len(ws) < 2:
        return None
    partes, i = [], 0
    while i < len(ws):
        for k in range(min(JUNTOS_MAX, len(ws) - i), 0, -1):
            t = ' '.join(ws[i:i + k])
            if clave(t) in pad:
                partes.append(pad[clave(t)])
                i += k
                break
        else:
            return None
    partes = list(dict.fromkeys(partes))
    if len(partes) < 2 or any(clave(p) in otros_lados for p in partes):
        return None
    return partes


def _es_uno_solo(x, cambio, ys, batallas, resolver):
    """🧍 ¿«ERIC KARMA» es UNA persona y no Eric + Karma? Sí si se partiría en dos justos, es el único lado de la llave que
    sería un equipo —nadie más escribe «+», «y» ni nombres juntos— y ninguno de los dos compite solo en ella.

    HUZZ y Hades (FFA, #811 y #846, diciembre de 2026) le pagaron a Eric y a Karma lo de «ERIC KARMA 🇵🇪», y la #853 (WOF)
    le pagó a Zeta la mitad de lo de «Julda z», que es Julda: en las tres todos iban de a uno. Medido en las 496 llaves de la
    T1: eran las únicas tres. Las otras dos con un solo equipo de dos (#465 y #865) son equipos de verdad, y se distinguen
    en que sus integrantes también compiten solos ahí. Sin partir, el nombre va a `Pendientes`: no se adivina quién es."""
    from comun.claves import clave
    dos = cambio[x].split(' + ')
    if len(dos) != 2:
        return False
    lados = {str(b.get(c) or '').strip() for b in batallas for c in ('ladoA', 'ladoB')} - {x, ''}
    if any(y in cambio or y in ys or len(equipo(y)) > 1 for y in lados):
        return False
    return not {clave(resolver(y)) for y in lados} & {clave(d) for d in dos}


def _siguio_con_otro_nombre(m, lado, b, batallas, resolver):
    """👥 ¿El integrante `m` del equipo `lado`, que ganó la batalla `b`, siguió en una ronda posterior escrito de otra
    forma? Sí si en una ronda posterior hay un lado del MISMO tamaño con todos sus compañeros (por persona) y, en el
    lugar que queda, un nombre que contiene al suyo o se le parece (0,85): «MOTOR V8» y «EL MOTOR V8» (#701, SGR,
    20/10/2026). Lo usa «ganó en equipo y no siguió»: sin esto el mismo cobraba dos veces, una por cada grafía."""
    import difflib
    from comun.claves import clave
    ms = equipo(lado) or []
    if len(ms) < 2 or m not in ms:
        return False
    r0 = ronda_de(b.get('ronda'))
    if r0 not in ORDEN_RONDAS:
        return False

    def igual(x, y):
        # la misma persona, o el mismo nombre con una letra de más o de menos («Carda» y «Cardan», «Calis» y «Calíz»)
        if resolver(x) == resolver(y):
            return True
        kx, ky = clave(x), clave(y)
        return (min(len(kx), len(ky)) >= 3
                and (kx in ky or ky in kx or difflib.SequenceMatcher(None, kx, ky).ratio() >= SIGUIO_PARECIDO))
    for b2 in batallas:
        r2 = ronda_de(b2.get('ronda'))
        if r2 not in ORDEN_RONDAS or ORDEN_RONDAS.index(r2) <= ORDEN_RONDAS.index(r0):
            continue
        for c in ('ladoA', 'ladoB'):
            ms2 = list(equipo(b2.get(c)) or [])
            if len(ms2) != len(ms):
                continue
            # cada uno del equipo con uno distinto del lado de después: primero los que son la misma persona
            libres, sobra = list(ms2), []
            for x in ms:
                y = next((y for y in libres if resolver(y) == resolver(x)), None)
                if y is None:
                    sobra.append(x)
                else:
                    libres.remove(y)
            for x in sobra:
                y = next((y for y in libres if igual(x, y)), None)
                if y is None:
                    break
                libres.remove(y)
            else:
                return True
    return False


#: cuánto se tienen que parecer dos grafías para ser el mismo integrante de un equipo que siguió (`_siguio_con_otro_nombre()`)
SIGUIO_PARECIDO = 0.8


def _rivales_de(nombre, batallas, resolver):
    """Las claves de los RIVALES del lado `nombre`: los otros lados de las filas donde juega él, para `juntos()`.

    Sólo sus filas, y no la ronda entera (20/11/2026): el drafteado juega dos lados de una ronda y es correcto (ver
    `juntos()`). Un triple son varias filas con el mismo ganador, así que el que cae ve al ganador y el ganador ve a
    todos. Un lado por equipos cuenta con cada integrante.

    ⚠️ MIRA EL PADRÓN Y NO LLAMA AL RESOLVEDOR: el resolvedor anota en `fallo` lo que no encuentra, y acá pasan lados
    que todavía no se resolvieron; uno que después se parte por `juntos()` quedaría en `Pendientes` como un nombre
    desconocido que nunca se cargó así. Lo que la llave le agrega al nombre del rival («OG🇻🇪👻(x)») no estorba:
    `equipo()` ya saca el paréntesis y `clave()` el emoji. (Hubo un respaldo con `_sin_anotaciones()` y no tenía caso
    posible: sólo daba distinto con un lado «(OG)», y ahí daba la clave de «sin nombre».)"""
    from comun.claves import clave
    pad = getattr(resolver, 'padron', None) or {}
    n = str(nombre or '').strip()
    lados = lambda b: [str(b.get(c) or '').strip() for c in ('ladoA', 'ladoB')]
    out = set()
    for b in batallas:
        if n not in lados(b):
            continue
        for y in lados(b):
            if not y or y == n:
                continue
            ks = set()
            for m in equipo(y) or [y]:
                v = pad.get(clave(m))
                if v:
                    ks.add(clave(v))
            out |= ks
    return out


def parecidos(nombre, resolver, n=3):
    """Los nombres del padron mas parecidos, para sugerir en un typo.

    ⚠️ ES LA MITAD DEL VALOR DE DETECTARLO. «no encontre Konnan» manda a
    alguien a buscar a mano entre 875 nombres; «no encontre Konnan,
    ¿sera Konan?» se arregla en cinco segundos.
    """
    import difflib
    from comun.claves import clave
    pad = getattr(resolver, 'padron', None) or {}
    if not pad:
        return []
    cerca = difflib.get_close_matches(clave(nombre), list(pad), n=n, cutoff=0.7)
    return [pad[c] for c in cerca]


# ── el calculo ────────────────────────────────────────────────────────

def _perdedor(b):
    """El lado que no gano. Se compara por CLAVE y no por texto.

    ⚠️ `Code.gs` hace `ladoA === ganador`, comparacion exacta de cadenas.
    Con `Konan ` y `Konan`, o `KONAN` y `Konan`, da falso y devuelve el
    lado equivocado: el campeon pasa a subcampeon **sin fallar**. Es el
    caso mas caro posible y lo decide un espacio.
    """
    g = norm(b.get('ganador'))
    a, c = b.get('ladoA', ''), b.get('ladoB', '')
    if norm(a) == g:
        return c
    if norm(c) == g:
        return a
    # el ganador no es ninguno de los dos lados tal cual: puede ser un
    # miembro de un equipo. Se busca por miembro antes de rendirse.
    if g in [norm(x) for x in equipo(a)]:
        return c
    if g in [norm(x) for x in equipo(c)]:
        return a
    return None


def vidas_de(batallas):
    """Cuántas vidas tiene el formato, si TODAS las batallas son de vidas.

    0 si no lo es —una llave común— o si mezcla: una fase de vidas seguida
    de una final no está en la guía, y adivinar cómo se paga es justo lo que
    la regla del «dejá una nota» pide no hacer. Esas rondas se avisan solas
    (`ESCALA:`), como cualquier ronda que la escala no conoce.
    """
    ns = set()
    for b in batallas:
        m = VIDAS.match(ronda_de(b.get('ronda')))
        if not m:
            return 0
        ns.add(int(m.group(1)))
    return ns.pop() if len(ns) == 1 else 0


def lugares_vidas(batallas, vidas, resolver):
    """El orden final de un evento de vidas: `(grupos, avisos)`.

    Cada grupo son los que comparten un lugar, del primero al último; casi
    siempre es una sola persona.

    🔑 EL LUGAR LO DA EL ORDEN EN QUE CAYERON: el último en quedarse sin
    vidas es 2.º, el anterior 3.º, y el que sigue en pie es el campeón. Es
    lo que Dlx aprobó para la Snake Arena Vol. 2 (*«sí dale»*, 28/09/2026).
    Las filas van en el orden en que se pelearon: ese orden ES el dato.

    ⚠️ LOS QUE TERMINAN EN PIE SE ORDENAN POR LAS VIDAS QUE LES QUEDAN, y con
    las mismas EMPATAN: un empate cobra el POZO de los lugares que comparte
    (guía, §10.1). La #320 5 VIDAS terminó con tres compartiendo del 3.º al
    5.º. Dos no pueden caer a la vez: cada batalla quita una sola vida.

    ⚠️ Una batalla sin ganador —una réplica empatada— no quita vidas.
    """
    perdidas, cayeron, vistos, avisos = {}, [], [], []
    for b in batallas:
        for q in (resolver(b.get('ladoA')), resolver(b.get('ladoB'))):
            if not q:
                continue
            if q not in perdidas:
                perdidas[q] = 0
                vistos.append(q)
            elif q in cayeron:
                avisos.append('VIDAS: %s pelea después de perder sus %d '
                              'vidas — revisar el orden de las filas'
                              % (q, vidas))
        p = _perdedor(b)
        if p is None:
            continue
        q = resolver(p)
        perdidas[q] = perdidas.get(q, 0) + 1
        if perdidas[q] == vidas:
            cayeron.append(q)
    vivos = [q for q in vistos if q not in cayeron]
    grupos = [[q for q in vivos if perdidas[q] == k]
              for k in sorted({perdidas[q] for q in vivos})]
    grupos += [[q] for q in reversed(cayeron)]
    if len(vivos) != 1:
        avisos.append('VIDAS: terminan %d en pie (%s): se ordenan por las '
                      'vidas que les quedan y los que tienen las mismas '
                      'empatan — revisar si el evento terminó así'
                      % (len(vivos), ', '.join(vivos) or '—'))
    return grupos, avisos


def procesar(batallas, num, fecha, servidor, participantes=None,
             tab=None, mods=None, resolver=None):
    """De una lista de batallas al dict que `resultados.guardar()` toma."""
    if not batallas:
        raise ValueError('no hay batallas')
    if participantes is None:
        participantes = max(int(b.get('participantes') or 0) for b in batallas)
    esc = escala_de(participantes)
    if not esc:
        raise ValueError('con %s participantes no hay escala (el minimo es 4)'
                         % participantes)
    tab = (tab or tablas())[esc]
    mods = mods if mods is not None else modificadores()
    if resolver is None:
        resolver, _ = _resolvedor()
    # ⚠️ SE MIRA LO QUE FALLA EN ESTE EVENTO, NO EN TODA LA CORRIDA. El
    # resolvedor se reusa entre eventos —cuesta una lectura del padron— asi
    # que sin este corte el segundo evento hereda los nombres rotos del
    # primero y no se sabe cual es de quien.
    antes = set(getattr(resolver, 'fallo', ()))
    # 👯 UNA CLAVE, UNA PERSONA, DENTRO DEL EVENTO (17/11/2026). La #491 escribía «YIN - SON 🇺🇸» en cuartos y
    # «YIN-SON 🇺🇸» en la semi y la final: la misma clave —el ranking ya los sumaba como uno—, pero dos filas en
    # `Resultados`, y cobraba 1.250 de cuartos ADEMÁS de los 1.500 de subcampeón. La primera grafía que aparece es la de
    # todas. La limpieza del paso 0c (`resultados.sin_adornos()`) lo arreglaba y la relectura del paso 1 lo volvía a armar
    from comun.claves import clave as _clave_p
    _base_res, _canon = resolver, {}

    def resolver(x, _b=_base_res):
        r = _b(x)
        k = _clave_p(r) if r else ''
        return _canon.setdefault(k, r) if k else r
    for _at in ('fallo', 'padron', 'n_padron'):
        if hasattr(_base_res, _at):
            setattr(resolver, _at, getattr(_base_res, _at))

    res, avisos = {}, []
    # 👥 LOS NOMBRES JUNTOS SIN «+», como equipo: ver `juntos()`. Se cambia el lado entero, también donde es el ganador.
    # Y no si una pieza es su rival en esa misma batalla («MAGIC OG» contra OG, #467): se dice y no se parte
    cambio, _no_parte = {}, set()
    for b in batallas:
        for c in ('ladoA', 'ladoB', 'ganador'):
            x = str(b.get(c) or '').strip()
            if x and x not in cambio and x not in _no_parte:
                j = juntos(x, resolver)
                if not j:
                    continue
                _ot = _rivales_de(x, batallas, resolver)
                if juntos(x, resolver, _ot):
                    cambio[x] = ' + '.join(j)
                else:
                    _no_parte.add(x)
                    from comun.claves import clave as _cl_j
                    avisos.append('JUNTOS NO: «%s» no se parte en %s: %s es su rival en esa misma batalla'
                                  % (x, ' + '.join(j), ', '.join(p for p in j if _cl_j(p) in _ot)))
    # 👥 Y LA LLAVE QUE ESCRIBE SUS EQUIPOS CON « Y » («SOL Y SADIK», la DDS del 10/10, #444), y 🚫 «WALKOVER», que es
    # el lugar vacío y no un rapero (cobraba 1.875). Ver `equipos.con_y()`. Dlx, 12/11/2026: «Sí, arréglalo»
    from equipos import con_y, es_marcador, no_es_nadie, no_es_persona
    _ys = con_y([b.get(c) for b in batallas for c in ('ladoA', 'ladoB')])
    # 🧍 EL ÚNICO «EQUIPO» DE DOS DE UNA LLAVE DONDE TODOS COMPITEN SOLOS ES UNA PERSONA (31/12/2026): ver `_es_uno_solo()`
    for x in [x for x in cambio if x not in _ys and _es_uno_solo(x, cambio, _ys, batallas, resolver)]:
        avisos.append('JUNTOS NO: «%s» no se parte en %s: en esa llave todos compiten solos' % (x, cambio.pop(x)))
    for x, e in _ys.items():
        if x not in cambio:
            cambio[x] = e
            avisos.append('CON Y: «%s» son %s (la llave escribe sus equipos con « y »)' % (x, e))
    for b in batallas:
        for c in ('ladoA', 'ladoB', 'ganador'):
            x = str(b.get(c) or '').strip()
            if x and no_es_nadie(x) and x not in cambio:
                cambio[x] = ''
                avisos.append('NADIE: «%s» es el lugar vacío de la llave, no una persona' % x)
    if cambio:
        batallas = [dict(b, **{c: cambio.get(str(b.get(c) or '').strip(), b.get(c))
                               for c in ('ladoA', 'ladoB', 'ganador')}) for b in batallas]
        # ⚠️ Y LAS NOTAS, que nombran lados: «Walk-in 1: MARK Y TOBALSILLO» tiene que decir el mismo equipo que la batalla,
        # y «Revivido: WALKOVER» no revive a nadie (se saca esa parte)
        _nadie = [x for x, e in cambio.items() if not e]
        _ren = sorted(((x, e) for x, e in _ys.items() if cambio.get(x) == e), key=lambda xe: -len(xe[0]))

        def _nota(n):
            n = str(n or '')
            for x, e in _ren:
                n = n.replace(x, e)
            for x in _nadie:
                n = re.sub(r'\s*[^;|:]*:\s*' + re.escape(x) + r'\s*(?=[;|]|$)', '', n)
            return re.sub(r'^\s*[;|]\s*|\s*[;|]\s*$', '', n)
        if _ren or _nadie:
            batallas = [dict(b, notas=_nota(b.get('notas'))) if b.get('notas') else b for b in batallas]
        for x, e in cambio.items():
            if e and not (x in _ys and _ys[x] == e):
                avisos.append('JUNTOS: «%s» son %s (un equipo escrito sin «+»)' % (x, e))
    # 🚫 UN LADO SIN NOMBRE NO COBRA NUNCA: «🇨🇱)» —lo que queda de un nombre mal leído— o «Dupla 4» —el lugar de un equipo
    # que la llave no dice quiénes son—. PUERTAS TORCIDAS (WOF, #841, 25/12/2026) les pagó 7.500 y 3.500, con ficha, nota de
    # MVP y puesto en la Lista. Es el mismo trato que «Sin integrantes» (`nadie`, abajo), y va a ✅ Decidir con su aviso.
    # ⚠️ Salvo que esté en la Lista tal cual: ahí es el nombre de alguien
    def _fantasma(m):
        return bool(str(m or '').strip()) and (no_es_persona(m) or es_marcador(m)) \
            and (not _clave_p(m) or _clave_p(m) not in (getattr(resolver, 'padron', None) or {}))
    _fant = {}
    for i, b in enumerate(batallas):
        for c in ('ladoA', 'ladoB'):
            x = str(b.get(c) or '').strip()
            ms = [m for m in (equipo(x) or [x]) if _fantasma(m)] if x else []
            if not ms:
                continue
            _fant.setdefault(x, ronda_de(b.get('ronda')))
            if len(ms) == len(equipo(x) or [x]) and 'sin integrantes: %s' % x.lower() not in str(b.get('notas') or '').lower():
                b = dict(b, notas='; '.join(n for n in (str(b.get('notas') or '').strip(), 'Sin integrantes: %s' % x) if n))
                batallas = batallas[:i] + [b] + batallas[i + 1:]
    for x, r in _fant.items():
        avisos.append('SIN NOMBRE: «%s» (%s) no dice quién es, y no cobra: hay que decir quiénes son' % (x, r))
    # 👥 EN UN LADO, CADA INTEGRANTE ES OTRA PERSONA (01/12/2026, las pandillas de la T1). DUO STYLE 2 VS 2 (#602, DDS)
    # escribe «VILCA Y DANU» en tres rondas, y desde que un alias unió DANU -> Vilca el lado es Vilca dos veces: Vilca
    # cobra las dos partes. Y «Funk🇦🇷+Funk🇻🇪+gian🇦🇷» (#681, FFA) son dos Funk de dos países que la clave junta.
    # Quién es cada uno no se adivina acá: se dice, y va a `Pendientes` («pelean en la misma batalla», como el alias
    # que choca), con el lado entero para que se pueda decidir
    _dos_veces = []
    for b in batallas:
        for c in ('ladoA', 'ladoB'):
            ms = equipo(b.get(c)) if b.get(c) else []
            if len(ms) < 2:
                continue
            # ⚠️ con el resolvedor de abajo y comparando la clave: el de arriba fija la grafía del evento con la primera
            # que ve («una clave, una persona»), y preguntarle acá, antes de pagar, cambiaba qué grafía queda
            qs = [_clave_p(_base_res(m) or '') for m in ms]
            for q in sorted({q for q in qs if q and qs.count(q) > 1}):
                k = (str(b.get(c)), q)
                if k not in _dos_veces:
                    _dos_veces.append(k)
                    avisos.append('MISMO LADO: %s pelean en la misma batalla y del mismo lado («%s»), y los dos son %s: '
                                  'son dos personas y una cobra por las dos'
                                  % (' y '.join('«%s»' % m for m, x in zip(ms, qs) if x == q), b.get(c),
                                     next(_base_res(m) for m, x in zip(ms, qs) if x == q)))
    # 🔑 R8 (Dlx, 13/10/2026, «Sí»): UNA BATALLA DE ALGUIEN CONTRA SÍ MISMO NO EXISTE: no paga ni es duelo. FVS UNDER
    # (#461) escribe a Mathias con las dos banderas —`[🇻🇪Mathias🇪🇸]`— y su final traía, además de «Mathias 🇪🇸 vs Rfran
    # 🇪🇸», una batalla «Mathias 🇪🇸 vs mathias 🇻🇪»: Mathhias contra Mathhias. Con ella no había campeón, Mathhias cobraba
    # 12.500 como «Subcampeón» (campeón y subcampeón juntos), Refran —que perdió la final— no tenía ninguna fila, y `1v1`
    # tenía un duelo de Mathhias contra sí mismo.
    # ⚠️ ANTES ESTO SÓLO SE AVISABA, y el aviso iba a ✅ Decidir como «revisar ese alias» (guía de Dlx, parte 5, «el
    # alias peligroso»). Acá el alias estaba bien: lo que sobraba era la batalla. El aviso sigue saliendo (`CONSIGO
    # MISMO:`), por consola y por #registros, para que un alias equivocado se vea; ya no va a ✅ Decidir.
    sobran = []
    # ⚠️ el lado «sin integrantes» no es nadie: no se resuelve (sería un nombre desconocido que no existe)
    _sin_int = {_clave_lado(x) for b in batallas
                for x in re.findall(r'sin integrantes\s*:\s*([^;|]+)', str(b.get('notas') or ''), re.I)}
    for b in batallas:
        a, c = b.get('ladoA'), b.get('ladoB')
        if _sin_int & {_clave_lado(a), _clave_lado(c)}:
            continue
        if a and c and len(equipo(a)) <= 1 and len(equipo(c)) <= 1:
            ra = resolver((equipo(a) or [a])[0])
            if ra and ra == resolver(c):
                sobran.append(b)
                avisos.append('CONSIGO MISMO: «%s» y «%s» son la misma persona (%s): esa batalla no paga ni es duelo'
                              % (a, c, ra))
    if sobran:
        batallas = [b for b in batallas if all(b is not x for x in sobran)]
        if not batallas:
            raise ValueError('todas las batallas eran de alguien contra sí mismo')
    # cada puesto que cobra cada uno, para el revivido (ver abajo)
    aportes = {}
    # 🔑 LOS REVIVIDOS SE CONOCEN ANTES DE REPARTIR: a ellos NO se
    # les saltea la primera derrota aunque ya tengan un puesto más
    # alto — la guía de Dlx (§3.7) dice que la conservan.
    revividos = set()
    for b in batallas:
        for mq in re.finditer(r'revivido\s*:\s*([^;|]+)',
                              str(b.get('notas') or ''), re.I):
            q = resolver(mq.group(1).strip())
            if q:
                revividos.add(q)
    # 🔑 EL DRAFTEADO COBRA LAS DOS COSAS, ENTERAS (guía, Parte 2, §9.1):
    # su eliminación Y su parte del equipo. Como el revivido, no se le
    # saltea la primera derrota; a diferencia del revivido, no se le
    # corta nada.
    drafteados = set()
    for b in batallas:
        for mq in re.finditer(r'drafteado\s*:\s*([^;|]+)',
                              str(b.get('notas') or ''), re.I):
            q = resolver(mq.group(1).strip())
            if q:
                drafteados.add(q)

    def _paga(b):
        """🔑 LA RONDA QUE LA ESCALA NO PAGA, SI DLX DIJO CUÁNTO (`paga: N` en la nota, de `decidir.paga_ronda()`).
        FVS UNDER (26/09/2026, 12 personas, escala 8-15) abre con tríos en «octavos», que esa escala no tiene: los
        cuatro que cayeron ahí cobraban 0. Dlx, 12/10/2026: «b», 625, como pagó URBAN LEAGUE (guía §3.6)."""
        m = re.search(r'paga\s*:\s*(\d+)', str(b.get('notas') or ''), re.I)
        return int(m.group(1)) if m else 0

    def _pk(b):
        """Los que la batalla marca como pokemon: no pelearon ahí."""
        return {q for q in (resolver(x.strip()) for x in re.findall(
            r'pokemon\s*:\s*([^;|]+)', str((b or {}).get('notas') or ''),
            re.I)) if q}

    # 🔴 EL EQUIPO SIN INTEGRANTES NO ES NADIE. Dlx, 29/09/2026, sobre la
    # DESGRACIAS EN TOKYO VOL 16 2VS2: *«team venecia no es un participante..
    # es un equipo.. no una crew ojo.. solo un equipo creado x este
    # evento»*. La llave lo escribe con UN nombre —«[TEAM VENECIA 🇲🇦 🇻🇪]»—,
    # así que era un integrante solo y cobraba la semifinal ENTERA de un
    # 2VS2: 5.250 a una persona que no existe. El lector lo marca
    # (`llaves_a_entrada.marcar_equipos()`) cuando no sabe quiénes son; acá
    # se deja de pagar y no se pregunta por él como nombre desconocido.
    nadie = set()
    for b in batallas:
        for x in re.findall(r'sin integrantes\s*:\s*([^;|]+)',
                            str(b.get('notas') or ''), re.I):
            if _clave_lado(x):
                nadie.add(_clave_lado(x))

    def sumar(lado, pts, puesto, salvo=(), fuera=()):
        if nadie and _clave_lado(lado) in nadie:
            return
        ms = equipo(lado)
        # 🔴 EL POKEMON NO COBRA NI DIVIDE (guía, Parte 2, §10.2 y §10.4):
        # *«equipo campeón de 4, uno es pokemon: 10.000 ÷ 3, no ÷ 4»*. Y
        # como no suma aporte, tampoco se lleva el puesto ni la medalla.
        if fuera:
            ms = [m for m in ms if resolver(m) not in fuera]
        if not ms:
            return
        # ⚠️ EL EQUIPO DIVIDE Y REDONDEA PARA ABAJO, como el original.
        cuota = pts // len(ms) if len(ms) > 1 else pts
        for m in ms:
            if _fantasma(m):                   # 🚫 su parte no la cobra nadie (arriba, «SIN NOMBRE»)
                continue
            q = resolver(m)
            # la cuota es la del equipo entero; `salvo` sólo saltea a quien
            # ya cobró un puesto más alto. Ver el bucle de `CAIDA`.
            if q in salvo:
                continue
            aportes.setdefault(q, []).append((puesto, cuota))
            d = res.setdefault(q, {'rapero': q, 'puntos': 0, 'posicion': '',
                                   'notas': ''})
            d['puntos'] += cuota
            d['posicion'] = ETIQUETA.get(puesto, puesto)

    def por(r):
        # ⚠️ LA RONDA DE LA BATALLA PASA POR `DE_LLAVE` ANTES DE
        # COMPARAR. Ver su comentario: el lector escribe `semifinales` y
        # acá se pregunta por `semifinal`.
        return [b for b in batallas if ronda_de(b.get('ronda')) == r]

    # 🔑 UN FORMATO DE VIDAS PAGA POR LUGAR, no por ronda. Sus batallas no
    # tienen final ni semis, así que lo de abajo no encuentra nada que pagar.
    vidas = vidas_de(batallas)
    if vidas:
        grupos, av = lugares_vidas(batallas, vidas, resolver)
        avisos += av
        gente = sum(len(g) for g in grupos)
        if gente != participantes:
            avisos.append('VIDAS: la fila dice %d participantes y pelearon %d'
                          % (participantes, gente))
        lugar = 1
        for g in grupos:
            hasta = lugar + len(g) - 1
            # 🔴 EL POZO (guía, §10.1): los que empatan se reparten lo que
            # valen JUNTOS los lugares que comparten. Nunca sale más de lo
            # que esos lugares valen.
            pozo = sum(tab.get(puesto_de_lugar(x), 0)
                       for x in range(lugar, hasta + 1))
            for q in g:
                sumar(q, pozo // len(g), puesto_de_lugar(lugar))
                if len(g) > 1:
                    # el chequeo de SUMA mira un puesto de un solo dueño; un
                    # empate reparte un pozo y la guía lo da como correcto
                    aportes[q][-1] = ('pozo', pozo // len(g))
                    res[q]['notas'] += 'Empate %d-%d ' % (lugar, hasta)
            lugar = hasta + 1

    # 🔑 LA DOBLE ELIMINACIÓN TAMBIÉN PAGA POR LUGAR, y su gran final se paga acá y no abajo: ver `lugares_doble()`
    doble = doble_de(batallas)
    if doble:
        orden, av = lugares_doble(batallas, resolver)
        avisos += av
        gano = {_clave_lado(b.get('ganador')) for b in batallas if b.get('ganador')}
        for i, lado in enumerate(orden, 1):
            p = puesto_doble(i, _clave_lado(lado) in gano)
            sumar(lado, pago_doble(tab, p), p)

    final = (por('final') or [None])[0]
    tercer = (por('tercer puesto') or [None])[0]

    # 🏆 R24 DE ✅ DECIDIR: LA FINAL SIN CAMPEÓN (Dlx, 12/11/2026: «me gustan todas»). Nadie dijo quién ganó en 7 días: los
    # dos finalistas cobran el promedio de 1.º y 2.º, como la semifinal es el de 3.º y 4.º. Quedan como Subcampeón
    # —llegaron a la final y no se sabe más— y el campeonato no lo cobra nadie
    sin_campeon = bool(final and not doble and final_sin_campeon(final.get('ganador'), final.get('notas')))
    if sin_campeon:
        prom = (tab.get('campeon', 0) + tab.get('subcampeon', 0)) // 2
        for lado in (final.get('ladoA'), final.get('ladoB')):
            if not lado:
                continue
            sumar(lado, prom, 'subcampeon', fuera=_pk(final))
            for m in equipo(lado) or [lado]:
                q = resolver(m)
                if q in res:
                    res[q]['notas'] += 'Final sin campeón '
    if final and not doble and not sin_campeon:
        sumar(final.get('ganador'), tab.get('campeon', 0), 'campeon',
              fuera=_pk(final))
        sub = _perdedor(final)
        if sub is None:
            avisos.append('la final: el ganador %r no es ninguno de los dos '
                          'lados' % final.get('ganador'))
        else:
            sumar(sub, tab.get('subcampeon', 0), 'subcampeon',
                  fuera=_pk(final))

    if tercer:
        sumar(tercer.get('ganador'), tab.get('tercero', 0), 'tercero',
              fuera=_pk(tercer))
        c4 = _perdedor(tercer)
        if c4 is not None:
            sumar(c4, tab.get('cuarto', 0), 'cuarto', fuera=_pk(tercer))
        # 🎟️ EL QUE PERDIÓ LA SEMI Y SIGUIÓ NO JUEGA EL TERCER PUESTO (cupo cedido, 26/12/2026): con esa batalla en la llave
        # nadie le anotaba su semi, y como revivido cobraba sólo la mitad del final. La guía (§3.7) dice que conserva los
        # puntos de la ronda donde perdió la primera vez. Medido en SNAKE INSIGNIA (#496): Agus cobraba 5.000 siendo campeón
        jugo3 = {resolver(m) for lado in (tercer.get('ladoA'), tercer.get('ladoB')) if lado for m in equipo(lado) or [lado]}
        for b in ([] if doble else por('semifinal')):
            p = _perdedor(b)
            ms = [resolver(m) for m in equipo(p) or [p]] if p is not None else []
            if any(m in revividos and m not in jugo3 for m in ms):
                sumar(p, tab.get('semifinal', 0), 'semifinal',
                      salvo={m for m in ms if m not in revividos or m in jugo3}, fuera=_pk(b))
    # 🔴 EN LA DOBLE, «SEMIFINAL» ES UNA RONDA DE LA LLAVE DE GANADORES (FFA, 07/10/2026) y quien la pierde no queda
    # afuera: ya cobra por dónde cae (`puesto_doble()`). Pagarla acá le sumaba 5.250 más al 5.º y al 6.º
    elif not doble:
        semis = por('semifinal')
        # 🔴 UNA SOLA TAMBIÉN (auditoría del 14/10/2026): era `len(semis) >= 2`, y en QCYO (#465) la otra semi se juntó
        # para la final y francis, que perdió la suya, cobraba 0
        if semis:
            # ⚠️ EL VALOR DECLARADO MANDA, Y SE COMPRUEBA. Ver el docstring.
            prom = (tab.get('tercero', 0) + tab.get('cuarto', 0)) // 2
            sf = tab.get('semifinal', prom)
            if sf != prom:
                avisos.append('Config dice Semifinal=%d y el promedio de '
                              'tercero/cuarto da %d. Uso el de Config.'
                              % (sf, prom))
            for b in semis:
                p = _perdedor(b)
                if p is not None:
                    sumar(p, sf, 'semifinal', fuera=_pk(b))

    # 🔑 LA NAVE DE FUNA (CYPHER, aniquilación). Dlx, 29/09/2026: la fase de
    # eliminación saca a uno por ronda de beats —el que más reacciones junta
    # en Discord— y la llave sólo marca con ❌ a los que cayeron, NO EN QUÉ
    # ORDEN. Así que empatan: se reparten lo que valen JUNTOS los lugares
    # que ocupan, después de todos los que llegaron más lejos (la final, el
    # tercero, las semis si las hubo). Es la regla del empate de los 5 vidas
    # (guía, §10.1: «el pozo»). Quien quedó en pie sin llegar a la final va
    # antes que los que cayeron. Ver `llaves_a_entrada.filas_funa()`.
    fase = [b for b in batallas if ronda_de(b.get('ronda')) == FUNA_R]
    if fase:
        arriba = set()
        for b in batallas:
            if b in fase:
                continue
            for lado in (b.get('ladoA'), b.get('ladoB'), b.get('ganador')):
                for m in (equipo(lado) if lado else []):
                    if not (nadie and _clave_lado(m) in nadie):
                        arriba.add(resolver(m))
        grupos, vistos = [], set(arriba)
        for pie in (True, False):
            g = []
            for b in fase:
                if ('quedo en pie' in norm(b.get('notas'))) != pie:
                    continue
                p = _perdedor(b)
                for m in (equipo(p) if p else []):
                    q = resolver(m)
                    if q and q not in vistos:
                        g.append(q)
                        vistos.add(q)
            if g:
                grupos.append(g)
        lugar = len(arriba) + 1
        for g in grupos:
            hasta = lugar + len(g) - 1
            pozo = sum(tab.get(puesto_de_lugar(x), 0) for x in range(lugar, hasta + 1))
            for q in g:
                # ⚠️ EL PUESTO ES EL DEL ÚLTIMO LUGAR DEL EMPATE, no el del
                # primero: «Cuarto» cuenta como semifinal (`rankings.POS`) y
                # le daría una semi —SEM, la racha, la T del Competitivo— a
                # trece que cayeron en la fase. Cobran el pozo igual.
                sumar(q, pozo // len(g), puesto_de_lugar(hasta))
                if q in aportes and aportes[q]:
                    aportes[q][-1] = ('pozo', pozo // len(g))
                if q in res:
                    res[q]['notas'] += 'Nave de funa %d-%d ' % (lugar, hasta)
            lugar = hasta + 1

    # ⚠️ EL QUE YA TIENE PUESTO NO SE PISA. Quien perdio en cuartos pero
    # jugo el tercer puesto ya cobro; el original lo cuida igual.
    for ronda, puesto in CAIDA:
        for b in por(ronda):
            p = _perdedor(b)
            if p is None or (nadie and _clave_lado(p) in nadie):
                continue
            # 🔴 SE MIRA A CADA INTEGRANTE, NO SÓLO AL PRIMERO. Esto
            # preguntaba si el PRIMER integrante del equipo perdedor ya
            # tenía puesto, y si lo tenía salteaba al equipo ENTERO. En
            # CARABOBO (24/09/2026) `nc` perdió cuartos con `g8` y después
            # llegó a la final con otra dupla: como `nc` ya cobraba el
            # subcampeonato, `g8` se quedaba sin sus cuartos. Ahora cobra
            # cada uno el que no tiene un puesto más alto, con la cuota
            # del equipo completo.
            ya = (({resolver(m) for m in (equipo(p) or [p])} & set(res))
                  - revividos - drafteados)
            if ya and len(ya) == len(equipo(p) or [p]):
                continue
            # 🔑 R19: la ronda que la escala 8-15 no tiene paga 625 (`pago_fuera_de_escala()`)
            sumar(p, tab.get(puesto, 0) or _paga(b) or pago_fuera_de_escala(esc, puesto), puesto,
                  salvo=ya, fuera=_pk(b))

    # 🔑 EL QUE GANÓ SU RONDA Y NO SIGUIÓ, si Dlx dijo que la cobra (`cobra: X` en la nota de esa batalla; ver
    # `decidir.cobra_ronda()`). Se le paga la ronda como a quien la perdió, y sólo si no tiene ya un puesto: el motor
    # paga al que PIERDE, así que sin esto se quedaba en 0. Dlx, 02/10/2026, Geoka en la DOS GENERACIONES VOL 2: «B»
    COBRA = dict(CAIDA, semifinal='semifinal')
    for b in batallas:
        for mq in re.finditer(r'cobra\s*:\s*([^;|]+)', str(b.get('notas') or ''), re.I):
            x = mq.group(1).strip()
            puesto = COBRA.get(ronda_de(b.get('ronda')))
            if not puesto:
                continue
            # 🔴 UN EQUIPO SE COBRA INTEGRANTE POR INTEGRANTE (la revisión del 11/11/2026). `cobra: MCO + MATHIAS` es el
            # LADO entero, y `resolver()` de un lado entero no es nadie de `res`: así que se le pagaba la ronda a los dos,
            # también a MCO, que siguió y ya cobraba la final —y se le pisaba el puesto con «Cuartos»—. Pasó de verdad: la
            # #491, con el «Nadie siguió» que escribió R22, dio a MCO 4.500 en vez de 3.250 y bajó a Majiztral de
            # Semifinal a Cuartos. Ahora cobra su parte sólo quien no tiene ya un puesto, como el equipo que la perdió
            ms = equipo(x) or [x]
            pts = tab.get(puesto, 0) or _paga(b) or pago_fuera_de_escala(esc, puesto)
            for m in ms:
                # 👥 el equipo sin integrantes no es nadie, tampoco en el `cobra:` (19/11/2026). La semi sin final de
                # la 2v2 1 (#621, FDS, R26) llega con «cobra: last 🏳️‍⚧️ - Leyenda x5 🇦🇷:», y preguntarle al resolvedor
                # por él lo dejaba anotado como un nombre desconocido aunque `sumar()` no le pagara
                if nadie and _clave_lado(m) in nadie:
                    continue
                q = resolver(m)
                if not q or q in res:
                    continue
                # 🔑 y «nadie siguió» en una ronda que la escala 8-15 no tiene cobra lo mismo (R19): cobraba 0
                sumar(m, pts // len(ms), puesto)
                if q in res:
                    # «nadie siguió» (`decidir.NADIE`, 07/10/2026): no se sabe quién ganó, así que no dice «ganó»
                    res[q]['notas'] += ('Nadie siguió ' if 'nadie siguió' in str(b.get('notas') or '').lower()
                                        else 'Ganó y no siguió ')

    # 👥 Y EN UNA BATALLA DE EQUIPOS LO COBRA SOLO (Dlx, 11/11/2026: «Sí, cobra solo»). En la #491 (pandillas) ganaron
    # MCO + MATHIAS y a la semi siguió MCO con otros: Mathias se quedaba en 0 si se contestaba «Ganaron MCO + MATHIAS», y
    # en 1.250 con «Nadie siguió». En equipos no hay duelo, así que pagarle su parte de la ronda que ganó hace que TODAS
    # las respuestas paguen lo mismo, y la pregunta se cierra sola (`decidir.R22`). Lo de Geoka sigue igual para el 1 contra
    # 1: ahí quien no sigue puede ser un nombre troll y se decide por persona. Cobra su parte —la ronda dividida por el
    # equipo, como la cobra el equipo que la perdió— y sólo quien no tiene ya un puesto
    #
    # 🏆 Y TAMBIÉN EL EQUIPO DE «también pasa:» (de la auditoría de los lectores del 20/11/2026, rama `claude/lectores-hoy`,
    # traído con las pandillas el 01/12/2026). En un grupo donde pasan varios, el lector escribe de ganador sólo al PRIMERO
    # que pasa y a los demás los anota en la nota (`llaves_a_entrada.TAMBIEN_PASA`): «triple (5 bandas, pasan 2); también
    # pasa: ojos de tailandia🇹🇭+pichula🇦🇷». Esto leía sólo el ganador, así que el equipo que pasaba segundo no cobraba
    # nunca. QCYO RAPEEN (#563, FFA, 02/11): PichulaMc pasó los octavos con Six y no siguió (le faltan 625). QCYO RAPEEN 12
    # (#593, FFA, 08/11): «okam🇨🇷+GHV🇨🇷» pasó la clasificatoria, okam siguió y GHV quedó en 0 (le faltan 312). ⚠️ SÓLO
    # LOS LADOS DE 2 O MÁS: el que pasa solo y no sigue es el 1 contra 1 de Geoka, y ahí se decide por persona. Y la nota
    # se corta también en «·»: ahí empieza la ruta del evento (« · cuenta nueva, con su anuncio»), no un nombre
    for b in batallas:
        puesto = COBRA.get(ronda_de(b.get('ronda')))
        if not puesto:
            continue
        g = str(b.get('ganador') or '').strip()
        # ⚠️ y se corta también en «·»: es como el lector le pega a TODAS las notas de un evento la ruta por la que entró
        # (`llaves_a_entrada.RUTA_CUENTA_NUEVA`, « · cuenta nueva, con su anuncio»). Sin ese corte el último que pasa
        # quedaba «Solo · cuenta nueva, con su anuncio», `equipo()` lo partía por la coma y el que pasa solo era un
        # equipo de dos fantasmas: medido con las filas de #593 y ese sufijo, 5 nombres inventados y ~2.200 puntos.
        # Ningún nombre del padrón lleva «·»
        tambien = [x.strip() for mq in re.finditer(r'también pasa\s*:\s*([^;|·]+)', str(b.get('notas') or ''), re.I)
                   for x in mq.group(1).split(' / ')]
        pk = _pk(b)
        for lado in [g] + tambien:
            if not lado or (nadie and _clave_lado(lado) in nadie):
                continue
            # ⚠️ el tamaño ANTES de resolver: el que pasa solo en la nota y no sigue no cobra, y preguntarle al
            # resolvedor por él lo dejaría anotado como un nombre desconocido para `Pendientes`
            eq = equipo(lado) or []
            if len(eq) < 2:
                continue
            ms = [m for m in eq if resolver(m) not in pk]
            if not ms:
                continue
            cuota = (tab.get(puesto, 0) or _paga(b) or pago_fuera_de_escala(esc, puesto)) // len(ms)
            for m in ms:
                q = resolver(m)
                if not q or q in res:
                    continue
                # 👥 SÍ SIGUIÓ, ESCRITO DE OTRA FORMA (01/12/2026). La #701 (SGR) escribe «MOTOR V8 & BLOODY» en cuartos
                # y «EL MOTOR V8 & BLOODY» en la semi y la final: el mismo equipo —el lector lo sigue—, pero «MOTOR V8» no
                # tenía puesto y cobraba ADEMÁS sus cuartos como «ganó y no siguió». Si el equipo siguió entero en una
                # ronda posterior, con este integrante escrito parecido, no es alguien que no siguió
                if _siguio_con_otro_nombre(m, lado, b, batallas, resolver):
                    continue
                sumar(m, cuota, puesto)
                if q in res:
                    res[q]['notas'] += 'Ganó en equipo y no siguió '

    # 🎟️ Y DE A UNO, CUANDO SE SABE QUE NO ES OTRO CON APODO: ver `gano_y_no_siguio()` (Dlx, 25/12/2026)
    if not (doble or vidas):
        for q, lado, b in gano_y_no_siguio(batallas, resolver, equipo):
            puesto = COBRA.get(ronda_de(b.get('ronda')))
            if not puesto or q in res or q in _pk(b) or (nadie and _clave_lado(lado) in nadie):
                continue
            sumar(lado, tab.get(puesto, 0) or _paga(b) or pago_fuera_de_escala(esc, puesto), puesto)
            if q in res:
                res[q]['notas'] += 'Ganó y no siguió '

    # 🔴 EL REVIVIDO: 50 % DE SU PUESTO FINAL + LA PRIMERA DERROTA ENTERA.
    # Guía de formatos de Dlx (23/09/2026, §3.7): «TORNEO DE PLAZAS — RBK
    # pierde octavos vs Ragna, revive vs Ian → 1250 completos + 625 (el
    # 50 % de su posición final)». Sin esto cobraba los dos puestos
    # enteros: Snow, 5.958 en TOKYO VOL.12 donde le tocan 4.291.
    ORDEN_P = ['r32', 'octavos', 'cuartos', 'semifinal', 'cuarto',
               'tercero', 'subcampeon', 'campeon']
    for q in revividos:
        ap = aportes.get(q) or []
        d = res.get(q)
        if not d or not ap:
            continue
        # 🔑 EL QUE YA ENTRA REVIVIDO —la «R» suelta, `SIX 🇦🇷 R`— aparece UNA vez:
        # la primera derrota fue antes de esta llave y no está acá. Cobra la
        # mitad de su puesto final, y nada más. Dlx, 01/10/2026: «C» (es
        # revivido y cobra la mitad). Antes no se tocaba y cobraba el puesto entero
        if len(ap) < 2:
            d['puntos'] = int(ap[0][1] * mods.get('revivido', 0.5))
            d['notas'] += '(R) '
            continue
        ap = sorted(ap, key=lambda x: ORDEN_P.index(x[0])
                    if x[0] in ORDEN_P else -1)
        primera, final = ap[0], ap[-1]
        d['puntos'] = primera[1] + int(final[1] * mods.get('revivido', 0.5))
        d['posicion'] = ETIQUETA.get(final[0], final[0])
        d['notas'] += '(R) '

    # el drafteado conserva todo lo que sumó; su puesto es el más alto
    for q in drafteados - revividos:
        ap = aportes.get(q) or []
        d = res.get(q)
        if not d or len(ap) < 2:
            continue
        alto = max(ap, key=lambda x: ORDEN_P.index(x[0])
                   if x[0] in ORDEN_P else -1)
        d['posicion'] = ETIQUETA.get(alto[0], alto[0])
        d['notas'] += 'Drafteado '

    # 🏆 Y QUIEN SUMÓ EN DOS EQUIPOS QUEDA EN SU MEJOR PUESTO (19/12/2026). En GRAND THEFT AUTO (UFLUC, #686) Emi perdió la
    # semi con Cinexfilo y el equipo que les ganó se lo llevó a la final, que ganaron: cobraba bien su parte de los dos
    # puestos, pero figuraba «Semifinal» —el último que se le sumó, y la semi se paga después de la final—. Sin la palabra
    # Campeón no hay título, ni Drop, ni su nombre en el aviso ni en el Salón. Eran 7 personas en 6 eventos (#355, #411,
    # #486, #629, #686, #724). Los puntos no cambian. ⚠️ No la doble eliminación ni las vidas, que pagan por lugar
    if not (doble or vidas):
        for q, ap in aportes.items():
            d = res.get(q)
            con = [x for x, _c in ap if x in ORDEN_P]
            if d and q not in revividos and q not in drafteados and len(con) > 1:
                d['posicion'] = ETIQUETA.get(max(con, key=ORDEN_P.index), d['posicion'])

    # 🪜 EL PISO DE LOS EQUIPOS. Dlx, 12/10/2026, «5. Me gusta»: en una llave que arranca de a uno y sigue por equipos
    # —la Fecha Rempalago Vol. 64 (#456): cuartos de a 3 y 4, semis y final de a 2, 3 y 4— el subcampeón (5.000) se
    # repartía entre cuatro y Guess, que ganó su cuartos y su semi, cobraba 1.250: menos que los que perdieron en
    # cuartos (2.000). Nadie que llegó a las rondas por equipos cobra menos que los eliminados de la última ronda de a
    # uno. Ver `piso_equipos()`. ⚠️ Sobre los PUNTOS, no sobre los aportes: el chequeo de SUMA de abajo sigue viendo
    # lo que el puesto reparte de verdad. Y nunca al revivido ni al drafteado, que ya cobran con su regla.
    if not (vidas or doble or fase):
        piso, en_equipos = piso_equipos(batallas, tab, esc)
        for m in en_equipos:
            q = resolver(m)
            d = res.get(q)
            if piso and d and q not in revividos and q not in drafteados and d['puntos'] < piso:
                d['puntos'] = piso
                d['notas'] += 'Piso de equipo '

    # 🔴 UN PUESTO NO PUEDE REPARTIR MÁS DE LO QUE VALE. Guía, Parte 2 (§13):
    # en el #339 el equipo campeón cobró 10.000 CADA UNO en vez de dividir,
    # y el chequeo obvio —«¿el valor está en la tabla?»— no lo vio: 10.000
    # está en la tabla. El que sirve es sumar lo que cobró cada integrante
    # por ESE puesto.
    #
    # ⚠️ SOBRE LOS APORTES Y NO SOBRE LOS PUNTOS FINALES: un revivido o un
    # drafteado carga también su eliminación anterior en la misma fila, y
    # la guía lo da como el falso positivo que hay que saber separar. Y
    # sólo los puestos de un solo dueño: en semis y cuartos hay tantos
    # perdedores como batallas, y en las amenazas más.
    for pu in PUESTOS_SUMA:
        # ⚠️ una final sin campeón (R24) le paga a cada finalista el promedio de 1.º y 2.º, anotado como «subcampeon»: lo
        # que se reparte es 1.º + 2.º. Sin esto, cada evento así avisaba «reparte 17500 y vale 7500» en cada corrida
        # (#611, #613 y #616), un falso positivo que tapaba a los de verdad (revisión del 17/11/2026). Ver `vale_el_puesto()`
        base = vale_el_puesto(tab, pu, sin_campeon)
        tot = sum(c for ap in aportes.values() for x, c in ap if x == pu)
        if base and tot > base:
            avisos.append('SUMA: el puesto «%s» reparte %d y vale %d — ¿un '
                          'equipo que no se dividió? (guía, Parte 2 §13)'
                          % (ETIQUETA.get(pu, pu), tot, base))

    # 🔴 LOS MODIFICADORES CAEN SOBRE **LOS DOS LADOS**, Y ESO PARECE UN
    # BUG DEL ORIGINAL. `Code.gs:336` hace
    # `for (const n of [b.ladoA, b.ladoB])`, asi que una nota de
    # `Walk-in 3` en una batalla deja en **cero** a los dos: al que
    # salteo rondas y al que peleo normal.
    #
    # Medido el 21/09/2026 con una final Konan vs Axinu y `Walk-in 3`:
    #
    #     Konan   Campeon      0    Walk-in 3
    #     Axinu   Subcampeon   0    Walk-in 3      <- este no hizo nada
    #
    # Lo mismo con `Revivido`: los dos a la mitad.
    #
    # ⚠️ SE PORTA IGUAL A PROPOSITO. Cambiarlo es una decision de reglas
    # —a quien castiga un walk-in— y no la puede tomar el que escribe el
    # motor. Pero **hay que decidirlo antes de la T1**: con eventos de
    # verdad esto le baja los puntos a gente que peleo bien, y el
    # sintoma seria «me faltan puntos» sin nada en que apoyarse.
    #
    # Si se decide que solo castiga al que salteo, la nota tiene que
    # decir **a quien** —hoy es una nota de la batalla, no de la
    # persona—, asi que tambien cambia el formato de `Entrada`.
    #
    # Anotado en ESTADO.md, en lo que queda para Dlx.
    for b in batallas:
        n = str(b.get('notas') or '').lower()
        if not n:
            continue
        lados = [x for x in equipo(b.get('ladoA')) + equipo(b.get('ladoB'))
                 if not (nadie and _clave_lado(x) in nadie)]
        if 'revivido' in n and not re.search(r'revivido\s*:', n):
            for x in lados:
                d = res.get(resolver(x))
                if d:
                    d['puntos'] = int(d['puntos'] * mods['revivido'])
                    d['notas'] += '(R) '
        # 🔑 `Walk-in N: nombre` CASTIGA SOLO A ESE NOMBRE. La guia de
        # formatos de Dlx (23/09/2026, §4.1) decide lo que el comentario
        # de arriba dejaba abierto: el walk-in cobra menos «porque se
        # salto camino», no su rival. Sin nombre se porta como antes.
        # ⚠️ TODOS los de la nota, no el primero: en la DEM UZBEKISTAN (FFA, 06/10/2026) Provenza y Saz entraron
        # los dos de reemplazo a los mismos cuartos —«Walk-in 1: PROVENZAL; Walk-in 1: saz»— y Saz cobraba entero
        mqs = list(re.finditer(r'walk-in\s+(\d+)\s*:\s*([^;|]+)',
                               str(b.get('notas') or ''), re.I))
        if mqs:
            for mq in mqs:
                rondas = min(int(mq.group(1)), 3)
                pct = mods['walkin'].get(rondas, 0.0)
                # 👥 un equipo en la nota («Walk-in 1: MARK + TOBALSILLO», la #444): a cada integrante
                _wn = mq.group(2).strip()
                for _wm in (equipo(_wn) or [_wn]):
                    d = res.get(resolver(_wm))
                    if d:
                        d['puntos'] = int(d['puntos'] * pct)
                        d['notas'] += 'Walk-in %d ' % rondas
            continue
        m = re.search(r'walk-in\s+(\d+)', n)
        if m:
            rondas = min(int(m.group(1)), 3)
            pct = mods['walkin'].get(rondas, 0.0)
            for x in lados:
                d = res.get(resolver(x))
                if d:
                    d['puntos'] = int(d['puntos'] * pct)
                    d['notas'] += 'Walk-in %d ' % rondas

    # 🔴 LOS NOMBRES DE LOS DUELOS SE RESUELVEN, IGUAL QUE LOS DE LOS
    # RESULTADOS. Esto guardaba el nombre **crudo de la llave** —`MASINO
    # 🇨🇱`— mientras `ev['resultados']` guardaba el resuelto —`Masino`—,
    # asi que la misma persona entraba DOS VECES a todo lo que agrega
    # las dos hojas.
    #
    # ⚠️ EL SINTOMA ERA UN RANKING A MEDIAS, no un error. Medido el
    # 23/09/2026 sobre el primer `Ranking Duelos` con datos: siete de
    # ocho filas salieron **sin servidor y sin rango**, porque esos dos
    # se buscan por el nombre del padron y ahi estaba el de la llave.
    # Nada fallo: la tabla salio, con dos columnas vacias.
    #
    # ⚠️ Y ROMPE `DNA`/`DIN` DE LA CARTA DE PAIS, que cruzan el rival
    # contra el padron para saber su nacionalidad: con el nombre crudo,
    # ese cruce no engancha.
    # ⚠️ POR INTEGRANTE, NO POR LADO. Un lado puede ser un equipo
    # —`Krtman, Trot`— y resolverlo entero lo manda a `Pendientes` como
    # un nombre desconocido que no existe. Se parte, se resuelve cada
    # uno y se vuelve a juntar: el lado sigue leyendose igual y cada
    # integrante queda con el nombre del padron.
    def _r(x):
        n = str(x or '').strip()
        if not n:
            return ''
        # el equipo sin integrantes queda como lo escribió la llave: no
        # es un nombre desconocido (ver `nadie`)
        if nadie and _clave_lado(n) in nadie:
            return n
        ms = equipo(n)
        # ⚠️ UN LADO DE UNO SE RESUELVE POR ESE UNO, no por el texto crudo: desde que `integrantes()` saca lo que no es
        # nadie, «OKAM, <:emoji_5:…>» es UNA persona, y con `resolver(n)` el duelo y el 1v1 se anotaban a un fantasma con
        # el emoji y todo, y salía «Nombre desconocido» (revisión del 17/11/2026)
        if len(ms) == 1:
            return resolver(ms[0])
        if not ms:
            return resolver(n)
        return ', '.join(resolver(m) for m in ms)

    duelos = [{'ronda': b.get('ronda', ''), 'a': _r(b.get('ladoA')),
               'b': _r(b.get('ladoB')), 'ganador': _r(b.get('ganador')),
               'notas': b.get('notas', '')} for b in batallas]

    # ⚠️ LA NOTA `NUEVO` YA EXISTE EN LA HOJA Y SIGNIFICA ESTO.
    # `Entrada` documenta siete notas validas y una es **«NUEVO · rapero no
    # registrado»**: o sea que la convencion para «este nombre no esta en
    # el padron a proposito» **ya estaba acordada** antes de que yo pusiera
    # el freno por nombre desconocido. Honrarla es gratis y evita inventar
    # una segunda forma de decir lo mismo — que es como nacen las dos
    # fuentes que este repo documenta tres veces.
    esperados = set()
    for b in batallas:
        if 'nuevo' in str(b.get('notas') or '').lower():
            esperados |= {x.strip() for x in
                          equipo(b.get('ladoA')) + equipo(b.get('ladoB'))}
    # 🔴 UNA RONDA QUE NO PAGA NADA SE AVISA, NO SE CALLA. Si la llave
    # tiene una ronda que la escala no contempla, sus eliminados cobraban
    # CERO sin que nada lo dijera: octavos en un evento de 8-15, o una
    # CLASIFICATORIA. La guía de Dlx (§2 y §3.6) tiene precedentes que
    # no se reducen a una fórmula —TORNEO DE PLAZAS subió a 16+, URBAN
    # LEAGUE pagó 625, NITRO KINGS pagó cuartos por posición— y su regla
    # para eso es «dejá una nota diciendo qué hiciste». Esto la deja.
    for r in sorted({ronda_de(b.get('ronda')) for b in batallas}):
        if r in ('final', 'tercer puesto', 'semifinal', FUNA_R):
            continue
        if vidas and VIDAS.match(r):
            continue
        if doble and r in (DOBLE_G, DOBLE_P):
            continue
        puesto = dict(CAIDA).get(r)
        # la que Dlx dijo cuánto paga (`paga: N`) ya no es una duda
        if puesto and all(_paga(b) for b in batallas if ronda_de(b.get('ronda')) == r):
            continue
        if not puesto or not (tab.get(puesto) or pago_fuera_de_escala(esc, puesto)):
            avisos.append('ESCALA: la ronda «%s» no tiene valor en la escala '
                          '%s y sus eliminados cobran 0 — revisar (guía §2 '
                          'y §3.6)' % (r, esc))

    # 🔴 LA MISMA PERSONA A LOS DOS LADOS DE UNA BATALLA ES IMPOSIBLE: era el aviso de «el alias peligroso» (guía de
    # Dlx, parte 5). Desde R8 esa batalla se saca al principio y se avisa como `CONSIGO MISMO:` (ver arriba).

    sin = sorted(set(getattr(resolver, 'fallo', ())) - antes - esperados)
    return {'num': num, 'fecha': fecha, 'servidor': servidor, 'escala': esc,
            'participantes': participantes,
            'resultados': sorted((dict(v, notas=v['notas'].strip())
                                  for v in res.values()),
                                 key=lambda r: -r['puntos']),
            'duelos': duelos, 'avisos': avisos, 'sin_resolver': sin}


# ── la llave de prueba ────────────────────────────────────────────────

def _llave16():
    """Una llave de 16 completa: 8 de R16, 4 de cuartos, 2 semis, 3º y final.

    ⚠️ CON UN EQUIPO Y UN WALK-IN A PROPOSITO. Los dos caminos que el
    original trata distinto -dividir y multiplicar- no aparecen en una
    llave limpia, o sea que una prueba sin ellos no prueba lo que importa.
    """
    # 16 CASILLEROS, 17 PERSONAS: uno de los lados es un duo, que es como
    # un equipo entra de verdad —ocupa un casillero, no dos—. Ese duo
    # termina CUARTO, asi que la division cae sobre 4500 y se ve en el
    # resultado; con el duo perdiendo en octavos habria que mirar 1250/2 y
    # el caso interesante no se distinguiria del redondeo.
    n = ['Konan', 'Axinu', 'Bau', 'Rodas', 'Val', 'Bloody', 'MCO', 'Ceko',
         'Vize', 'Tam', 'Jupiter', 'Provenza', 'Krtman, Trot', 'Rayo',
         'Am', 'Olaf']
    b = []
    def bat(ronda, a, c, g, notas=''):
        b.append({'evento': 'Prueba', 'servidor': 'DRA', 'fecha': '20/09',
                  'participantes': 16, 'ronda': ronda, 'ladoA': a,
                  'ladoB': c, 'ganador': g, 'notas': notas})
    for i in range(8):
        bat('Octavos', n[i * 2], n[i * 2 + 1], n[i * 2],
            'Walk-in 1' if i == 7 else '')
    g8 = [n[i * 2] for i in range(8)]
    for i in range(4):
        bat('Cuartos', g8[i * 2], g8[i * 2 + 1], g8[i * 2])
    g4 = [g8[i * 2] for i in range(4)]
    # 🔴 LOS NOMBRES SON LOS QUE ESCRIBE EL LECTOR, NO LOS DE ESTE
    # MODULO. Decían `Semifinal` y `Tercer puesto` —el vocabulario
    # interno— y por eso la prueba pasaba mientras el código no
    # encontraba **ninguna** semifinal de las llaves reales, que llegan
    # como `semifinales`. Un fixture escrito en el idioma del código no
    # puede cazar una discrepancia de idioma: se prueba a sí mismo.
    #
    # ⚠️ Lo que vale es lo que queda en `Entrada`, y eso lo decide
    # `bot/escuchar.py` con su tabla `ALIAS`. Ver `DE_LLAVE`.
    bat('SEMIFINALES', g4[0], g4[1], g4[0])
    bat('SEMIFINALES', g4[2], g4[3], g4[2])
    bat('TERCER LUGAR', g4[1], g4[3], g4[1])
    bat('FINAL', g4[0], g4[2], g4[0])
    return b


def _self_check():
    """Que la llave de 16 siga dando lo que el codigo dice que da.

    🔴 EL FIXTURE YA ESTABA Y NADIE LO AFIRMABA. `--probar` imprime la
    tabla y la lee una persona: si manana un cambio le saca la division al
    equipo, la tabla sale igual de prolija con el numero mal.

    ⚠️ SE COMPRUEBAN RELACIONES, NO VALORES. Los puntos salen de la hoja
    `Config` y se pueden ajustar; afirmar `10000` seria una alarma que
    salta cuando Dlx cambia la tabla, o sea pidiendo el arreglo
    equivocado. Lo que el codigo implementa —y lo que tiene que seguir
    valiendo— es que el equipo divide, que el walk-in castiga y que el
    orden de los puestos se respeta.
    """
    mal = 0
    print('\n══ EL MOTOR, SOBRE LA LLAVE DE 16 ══\n')
    # 🔑 CON EL SHEET SI SE PUEDE, Y SI NO CON LA COPIA. Sin esto el self-check
    # pedía credenciales y por eso no estaba en CI: el motor, que es el que
    # reparte los puntos, era lo único central que ningún push probaba.
    try:
        tab0, mods0 = tablas(), modificadores()
    except Exception as e:                               # noqa: BLE001
        print('   (sin el Sheet: %s — con la copia de `datos/escala.json`)\n'
              % str(e)[:50])
        tab0, mods0 = tablas_guardadas()
    res0, _n0 = _resolvedor()
    try:
        ev = procesar(_llave16(), num=9999, fecha='20/09', servidor='DRA',
                      participantes=16, tab=tab0, mods=mods0, resolver=res0)
    except Exception as e:                               # noqa: BLE001
        print('   🔴 no pudo procesar la llave: %s' % str(e)[:80])
        return 1

    pts = {r['rapero']: r for r in ev['resultados']}
    por_puesto = {}
    for r in ev['resultados']:
        por_puesto.setdefault(r['posicion'], []).append(r)

    def ok(que, cond, detalle=''):
        nonlocal_mal[0] += 0 if cond else 1
        print('   %s %-46s %s' % ('✅' if cond else '🔴', que, detalle))

    nonlocal_mal = [0]

    # 1 · 16 casilleros y 17 personas: el duo ocupa uno y cobran los dos
    ok('17 personas con puntos de 16 casilleros', len(pts) == 17,
       '%d' % len(pts))

    # 2 · EL EQUIPO DIVIDE. Los dos del duo tienen que cobrar exactamente
    #     la mitad de lo que cobra un cuarto puesto solo.
    duo = [r for r in ev['resultados'] if r['rapero'] in ('Krtman', 'Trot')]
    ok('el dúo son dos filas', len(duo) == 2, '%d' % len(duo))
    if len(duo) == 2:
        ok('los dos del dúo cobran lo mismo',
           duo[0]['puntos'] == duo[1]['puntos'],
           '%d y %d' % (duo[0]['puntos'], duo[1]['puntos']))
        solo = next((r['puntos'] for r in ev['resultados']
                     if r['posicion'] == duo[0]['posicion']
                     and r['rapero'] not in ('Krtman', 'Trot')), None)
        if solo is None:
            # nadie mas quedo cuarto: se compara contra la tabla
            t = tab0[ev['escala']]
            solo = int(t.get('cuarto') or 0)
        ok('el dúo cobra la MITAD de un cuarto solo',
           solo and duo[0]['puntos'] * 2 == solo,
           '%d x 2 = %d, solo=%s' % (duo[0]['puntos'],
                                     duo[0]['puntos'] * 2, solo))

    # 3 · EL WALK-IN CASTIGA. Quien lo perdio cobra menos que un octavos
    #     normal, y los dos estan en el mismo puesto.
    olaf = pts.get('Olaf')
    normal = next((r for r in ev['resultados']
                   if r['posicion'] == (olaf or {}).get('posicion')
                   and not (r.get('notas') or '')), None)
    ok('el que pierde por walk-in existe', olaf is not None)
    if olaf and normal:
        ok('y cobra MENOS que el mismo puesto sin walk-in',
           olaf['puntos'] < normal['puntos'],
           '%d < %d' % (olaf['puntos'], normal['puntos']))

    # 4 · EL ORDEN DE LOS PUESTOS. Campeon > subcampeon > tercero.
    cam = next((r['puntos'] for r in ev['resultados']
                if r['posicion'] == 'Campeón'), 0)
    sub = next((r['puntos'] for r in ev['resultados']
                if r['posicion'] == 'Subcampeón'), 0)
    ter = next((r['puntos'] for r in ev['resultados']
                if r['posicion'] == 'Tercero'), 0)
    ok('campeón > subcampeón > tercero', cam > sub > ter > 0,
       '%d > %d > %d' % (cam, sub, ter))

    # 5 · LOS DUELOS. 16 batallas, y cada una deja un ganador y un perdedor.
    ok('16 batallas -> 16 duelos', len(ev.get('duelos') or []) == 16,
       '%d' % len(ev.get('duelos') or []))

    # 🔴 Y LAS 16 NO SON 16 EN `1v1`: LAS DEL DUO NO SON DUELOS. Esto no
    # se probaba en ningun lado, y por eso el filtro pudo pasar meses
    # mirando la coma mientras el dato venia con `+`. `ev['duelos']` son
    # las batallas **crudas**; el filtro vive en `resultados._filas_uno()`
    # y es el que Dlx definio: *«solo vale cuando el formato es 1v1, no
    # 1v3 o 2v2»*. Se prueba aca porque aca esta la llave con un duo.
    try:
        import resultados as _RES
        crudo = dict(ev)
        crudo.update({'num': 0, 'fecha': '', 'servidor': ''})
        filas = _RES._filas_uno(crudo)
        del_duo = [b for b in ev['duelos']
                   if len(equipo(b.get('a'))) > 1 or len(equipo(b.get('b'))) > 1]
        ok('las batallas del dúo NO entran a `1v1`',
           len(filas) == len(ev['duelos']) - len(del_duo),
           '%d de %d (el dúo peleó %d)'
           % (len(filas), len(ev['duelos']), len(del_duo)))
        ok('y el dúo peleó al menos una, o esto no prueba nada',
           len(del_duo) >= 1, '%d' % len(del_duo))
    except Exception as e:                               # noqa: BLE001
        ok('las batallas del dúo NO entran a `1v1`', False, str(e)[:60])
    # sin el padrón (CI no tiene credenciales) todo nombre es desconocido:
    # la pregunta no tiene con qué contestarse, y no es una falla del motor
    if getattr(res0, 'n_padron', 0):
        ok('ningún nombre quedó sin resolver', not ev.get('sin_resolver'),
           '%s' % (ev.get('sin_resolver') or '—'))
    else:
        print('   ·  sin el padrón no se pregunta si los nombres resuelven')

    # 🔴 QUE EL MOTOR ENTIENDA **TODAS** LAS RONDAS QUE EL LECTOR ESCRIBE.
    #
    # Son dos vocabularios que tienen que coincidir y vivían en archivos
    # distintos sin nada que los cruzara: `bot/escuchar.py` normaliza a
    # `SEMIFINALES` y acá se buscaba `semifinal`. Tres de ocho nombres no
    # se encontraban nunca, y el precio fueron **los cuatro perdedores de
    # semifinal de las dos llaves de la T1**, sin una sola fila.
    #
    # ⚠️ Se pregunta contra el lector de verdad, importándolo. Escribir
    # la lista acá sería una tercera copia del mismo vocabulario, que es
    # justo la forma que este repo documenta que se queda vieja.
    try:
        sys.path.insert(0, os.path.join(BASE, 'bot'))
        import escuchar as _E
        # lo que el lector puede dejar escrito: los destinos de su ALIAS
        # más las alternativas literales de su regex de ronda
        vocab = set(_E.ALIAS.values())
        vocab |= {'CLASIFICATORIAS', 'PRELIMINARES', 'DIECISEISAVOS',
                  'OCTAVOS', 'CUARTOS', 'SEMIFINALES', 'TERCER LUGAR',
                  'FINAL'}
        conocidas = ({'final', 'tercer puesto', 'semifinal'}
                     | {r for r, _p in CAIDA}
                     | {'clasificatorias', 'preliminares'})
        raras = sorted(v for v in vocab if ronda_de(v) not in conocidas)
        ok('el motor entiende toda ronda que el lector escribe',
           not raras, '%s' % (raras or '—'))
    except Exception as e:                               # noqa: BLE001
        ok('el motor entiende toda ronda que el lector escribe', False,
           'no pude preguntarle a escuchar.py: %s' % str(e)[:50])

    # 6 · LA PARTE 2 DE LA GUÍA, con su propia tabla para no depender de
    #     `Config`: el pokemon y el drafteado.
    t16 = {'16+': {'campeon': 10000, 'subcampeon': 7500, 'tercero': 6000,
                   'cuarto': 4500, 'semifinal': 5250, 'cuartos': 2500,
                   'octavos': 1250, 'r32': 625}}
    mods = {'revivido': 0.5, 'walkin': {1: 0.5, 2: 0.25, 3: 0.0}}

    def _yo(n):
        return str(n or '').strip()

    def _pp(bs):
        e = procesar(bs, num=1, fecha='24/09', servidor='FFA',
                     participantes=16, tab=t16, mods=mods, resolver=_yo)
        return {r['rapero']: r for r in e['resultados']}, e

    semis = [{'ronda': 'semifinales', 'ladoA': 'Ana', 'ladoB': 'Beto',
              'ganador': 'Ana'},
             {'ronda': 'semifinales', 'ladoA': 'Caro', 'ladoB': 'Dani',
              'ganador': 'Caro'}]
    pk, epk = _pp(semis + [{'ronda': 'final', 'ladoA': 'Ana + Eze + Fer + Beto',
                            'ladoB': 'Caro + Gus',
                            'ganador': 'Ana + Eze + Fer + Beto',
                            'notas': 'Pokemon: Beto'}])
    # 🪜 la guía (§10.4) daba 10.000 ÷ 3 = 3.333 a cada campeón, menos que la semi de a uno (5.250) de los que cayeron
    # antes. Dlx, 12/10/2026 («5. Me gusta»): el piso de los equipos. El pokemon sigue sin dividir: lo dice el SUMA
    ok('equipo campeón de 4 con un pokemon: ÷3 (§10.4), y con el piso no baja de la semi',
       pk.get('Ana', {}).get('puntos') == 5250 and 'Piso de equipo' in pk.get('Ana', {}).get('notas', '')
       and not any(a.startswith('SUMA:') for a in epk['avisos']),
       '%s' % pk.get('Ana', {}).get('puntos'))
    ok('el pokemon conserva su semi ENTERA y nada más (§10.3)',
       pk.get('Beto', {}).get('puntos') == 5250,
       '%s' % pk.get('Beto', {}).get('puntos'))
    ok('y su puesto es la semi, no la medalla (§10.2)',
       pk.get('Beto', {}).get('posicion') == ETIQUETA['semifinal'],
       '%s' % pk.get('Beto', {}).get('posicion'))
    cuartos = [{'ronda': 'cuartos', 'ladoA': 'Ana + Fer', 'ladoB': 'Beto + Gus',
                'ganador': 'Ana + Fer', 'notas': 'Drafteado: Beto'},
               {'ronda': 'cuartos', 'ladoA': 'Caro + Hugo',
                'ladoB': 'Dani + Ivan', 'ganador': 'Caro + Hugo'}]
    dr, edr = _pp(cuartos + [{'ronda': 'final', 'ladoA': 'Ana + Fer + Beto',
                              'ladoB': 'Caro + Hugo',
                              'ganador': 'Ana + Fer + Beto'}])
    ok('el drafteado cobra su eliminación Y su parte (§9.1)',
       dr.get('Beto', {}).get('puntos') == 2500 // 2 + 10000 // 3,
       '%s' % dr.get('Beto', {}).get('puntos'))
    ok('y queda con el puesto más alto',
       dr.get('Beto', {}).get('posicion') == ETIQUETA['campeon'],
       '%s' % dr.get('Beto', {}).get('posicion'))
    # 🔴 UNA SEMI SOLA TAMBIÉN PAGA A SU PERDEDOR (auditoría del 14/10/2026, QCYO #465: «Erian vs francis» resuelta y la
    # otra semi se juntó para la final; francis cobraba 0 por el `len(semis) >= 2`)
    s1, _e1 = _pp([{'ronda': 'semifinales', 'ladoA': 'Ana', 'ladoB': 'Beto', 'ganador': 'Ana'},
                   {'ronda': 'final', 'ladoA': 'Ana', 'ladoB': 'Caro', 'ganador': 'Ana'}])
    ok('una semi sola paga la semifinal a quien la perdió',
       s1.get('Beto', {}).get('puntos') == t16['16+'].get('semifinal', (t16['16+']['tercero'] + t16['16+']['cuarto']) // 2)
       and s1.get('Beto', {}).get('posicion') == ETIQUETA['semifinal'], '%s' % s1.get('Beto'))
    # el que ya entra revivido (la «R» suelta, VOL 18 2VS2): aparece una vez y
    # cobra la mitad de ese puesto (Dlx, 01/10/2026: «C»)
    rr, _ = _pp(semis + [{'ronda': 'final', 'ladoA': 'Ana', 'ladoB': 'Caro', 'ganador': 'Ana',
                          'notas': 'Revivido: Caro'}])
    ok('el que entra revivido y aparece una vez cobra la mitad de su puesto',
       rr.get('Caro', {}).get('puntos') == 7500 // 2 and rr.get('Ana', {}).get('puntos') == 10000,
       '%s · %s' % (rr.get('Caro', {}).get('puntos'), rr.get('Ana', {}).get('puntos')))
    # 🎟️ el cupo cedido con tercer puesto (SNAKE INSIGNIA, #496): Over ganó la semi y siguió Agus, que fue campeón
    _nota = 'cupo cedido: siguió Agus; cobra: Over; Revivido: Agus'
    _sem = [{'ronda': 'semifinales', 'ladoA': 'Over', 'ladoB': 'Agus', 'ganador': 'Over', 'notas': _nota},
            {'ronda': 'semifinales', 'ladoA': 'Mas', 'ladoB': 'Road', 'ganador': 'Mas'},
            {'ronda': 'final', 'ladoA': 'Agus', 'ladoB': 'Mas', 'ganador': 'Agus'}]
    _ter = [{'ronda': 'tercer puesto', 'ladoA': 'Over', 'ladoB': 'Road', 'ganador': 'Over'}]
    ced3, _ = _pp([dict(b) for b in _sem + _ter])
    ced0, _ = _pp([dict(b) for b in _sem])
    ok('cupo cedido: quien perdió la semi y siguió conserva su semi, haya o no tercer puesto en la llave',
       ced3['Agus']['puntos'] == ced0['Agus']['puntos'] == 5250 + 5000 and ced3['Over']['puntos'] == 6000
       and ced0['Over']['puntos'] == 5250 and ced3['Road']['puntos'] == 4500,
       '%s' % {k: v['puntos'] for k, v in ced3.items()})
    # el que ganó su octavo y no siguió —en cuartos peleó otro en su lugar—: con la decisión de Dlx cobra el octavo;
    # sin ella, nada (Geoka en la DOS GENERACIONES VOL 2, 02/10/2026: «B»)
    _oct = [{'ronda': 'octavos', 'ladoA': 'Geo', 'ladoB': 'Rich', 'ganador': 'Geo'},
            {'ronda': 'octavos', 'ladoA': 'Ana', 'ladoB': 'Zig', 'ganador': 'Ana'},
            {'ronda': 'cuartos', 'ladoA': 'Ana', 'ladoB': 'Zig', 'ganador': 'Ana'},
            {'ronda': 'final', 'ladoA': 'Ana', 'ladoB': 'Caro', 'ganador': 'Ana'}]
    sin_c, _ = _pp([dict(b) for b in _oct])
    con_c, _ = _pp([dict(b, notas='cobra: Geo') if b['ganador'] == 'Geo' else dict(b) for b in _oct])
    ok('ganó su octavo y no siguió: sin la decisión, nada',
       'Geo' not in sin_c and sin_c.get('Rich', {}).get('puntos') == 1250, '%s' % sin_c.get('Geo'))
    # 🎟️ y sin decisión, si los que entraron son gente de la Lista: Andy en el #840. Con un nombre sin dueño, no
    def _con_lista(n):
        return str(n or '').strip()
    _con_lista.padron = {x: x for x in ('Geo', 'Rich', 'Ana', 'Zig', 'Caro')}

    def _pl(bs):
        return {r['rapero']: r for r in procesar(bs, num=1, fecha='24/09', servidor='FFA', participantes=16, tab=t16,
                                                 mods=mods, resolver=_con_lista)['resultados']}
    _troll = [dict(b, ladoB='Park-Ji Sung') if b['ronda'] == 'cuartos' else dict(b) for b in _oct]
    _n1, _n2, _n3 = _pl(_oct), _pl(_troll), _pl(_oct[:2])
    ok('ganó su octavo y no siguió, y entró alguien de la Lista: cobra el octavo solo',
       _n1.get('Geo', {}).get('puntos') == 1250 and 'no siguió' in _n1['Geo']['notas'], '%s' % _n1.get('Geo'))
    ok('… si el que entró no tiene dueño, puede ser él con apodo: nada', 'Geo' not in _n2, '%s' % _n2.get('Geo'))
    _n4 = _pl([dict(b) for b in _oct if b['ronda'] != 'cuartos'] + [
        {'ronda': 'octavos', 'ladoA': 'Caro', 'ladoB': 'Rich', 'ganador': 'Caro'},
        {'ronda': 'cuartos', 'ladoA': 'Ana', 'ladoB': 'Caro', 'ganador': 'Ana'}])
    ok('… y si nadie entró en su lugar, su batalla puede estar en pregunta: nada', 'Geo' not in _n4, '%s' % _n4.get('Geo'))
    _con_lista.padron['Geos'] = 'Geos'
    _n5 = _pl([dict(b, ladoB='Geos') if b['ronda'] == 'cuartos' else dict(b) for b in _oct])
    ok('… y si el que entró se llama parecido, es él: nada', 'Geo' not in _n5, '%s' % _n5.get('Geo'))
    ok('… y sin ronda siguiente no se sabe si siguió: nada', 'Geo' not in _n3, '%s' % _n3.get('Geo'))
    # dos reemplazos que se cruzan en la misma batalla: los dos son walk-in (DEM UZBEKISTAN, 07/10/2026)
    _dos_w, _ = _pp([{'ronda': 'cuartos', 'ladoA': 'Pro', 'ladoB': 'Saz', 'ganador': 'Pro',
                      'notas': 'Walk-in 1: Pro; Walk-in 1: Saz'},
                     {'ronda': 'final', 'ladoA': 'Ana', 'ladoB': 'Pro', 'ganador': 'Ana'}])
    _un_w, _ = _pp([{'ronda': 'cuartos', 'ladoA': 'Pro', 'ladoB': 'Saz', 'ganador': 'Pro'},
                    {'ronda': 'final', 'ladoA': 'Ana', 'ladoB': 'Pro', 'ganador': 'Ana'}])
    ok('dos walk-ins en la misma batalla: cobran menos los dos, no sólo el primero',
       all(_dos_w.get(x, {}).get('puntos', 0) < _un_w.get(x, {}).get('puntos', 0) for x in ('Pro', 'Saz')),
       '%s' % {x: (_dos_w.get(x, {}).get('puntos'), _un_w.get(x, {}).get('puntos')) for x in ('Pro', 'Saz')})
    # 👥 en equipos, quien gana y no sigue cobra su parte solo (Dlx, 11/11/2026: «Sí, cobra solo»): la #491
    _eq = [{'ronda': 'cuartos', 'ladoA': 'Maj + Mini', 'ladoB': 'Mco + Math', 'ganador': 'Mco + Math'},
           {'ronda': 'final', 'ladoA': 'Mco + Mak', 'ladoB': 'Ana + Bea', 'ganador': 'Ana + Bea'}]
    con_eq, _ = _pp([dict(b) for b in _eq])
    ok('en equipos, quien ganó y no siguió cobra su parte de la ronda, como el equipo que la perdió; el de la final, lo suyo',
       con_eq.get('Math', {}).get('puntos') == con_eq.get('Mini', {}).get('puntos') > 0
       and con_eq.get('Math', {}).get('posicion') == ETIQUETA['cuartos']
       and con_eq.get('Mco', {}).get('posicion') == ETIQUETA['subcampeon'], '%s' % con_eq)
    ok('… y en el 1 contra 1 sigue sin cobrar (Geoka): ahí se decide por persona', 'Geo' not in sin_c)
    # 🔴 «nadie siguió» en una de equipos paga sólo a quien no siguió (la #491, 11/11/2026: MCO cobraba dos veces)
    _nd, _ = _pp([{'ronda': 'cuartos', 'ladoA': 'Maj + Mini', 'ladoB': 'Mco + Math', 'ganador': '',
                   'notas': 'cobra: Maj + Mini; cobra: Mco + Math; nadie siguió: ✅ Decidir'},
                  {'ronda': 'final', 'ladoA': 'Mco + Mak', 'ladoB': 'Ana + Bea', 'ganador': 'Ana + Bea'}])
    ok('«nadie siguió» en equipos: quien siguió no cobra dos veces ni pierde su puesto; los que no, su parte',
       _nd.get('Mco') == con_eq.get('Mco') and _nd.get('Mak') == con_eq.get('Mak')
       and _nd.get('Math', {}).get('puntos') == _nd.get('Mini', {}).get('puntos') == con_eq.get('Mini', {}).get('puntos'),
       '%s' % _nd)
    # 🏆 y el equipo que pasa SEGUNDO, el de «también pasa:» (20/11/2026). QCYO RAPEEN (#563, FFA, 02/11): el triple de
    #    octavos lo pasan Vandu —el ganador de la fila— y «Six + Pichula», que va en la nota; Six sigue y sale campeón,
    #    Pichula no sigue y no tenía fila. Del otro grupo pasan 3 y el trío de la nota llega a la semi: no cobra dos veces
    _tp = 'triple (5 bandas, pasan 2); también pasa: Six + Pichula'
    _t3 = 'triple (4 bandas, pasan 3); también pasa: Uno + Tnor + Tam / Fami'
    _l563 = [{'ronda': 'octavos', 'ladoA': 'Vandu', 'ladoB': 'Mats', 'ganador': 'Vandu', 'notas': _tp},
             {'ronda': 'octavos', 'ladoA': 'Vandu', 'ladoB': 'Lvel', 'ganador': 'Vandu', 'notas': _tp},
             {'ronda': 'octavos', 'ladoA': 'Ceros', 'ladoB': 'Ikon', 'ganador': 'Ceros', 'notas': _t3},
             {'ronda': 'cuartos', 'ladoA': 'Six', 'ladoB': 'Lrs + Caliz', 'ganador': 'Six'},
             {'ronda': 'cuartos', 'ladoA': 'Prai', 'ladoB': 'Fami + Ceros', 'ganador': 'Prai'},
             {'ronda': 'semifinales', 'ladoA': 'Six', 'ladoB': 'Uno + Tnor + Tam', 'ganador': 'Six'},
             {'ronda': 'semifinales', 'ladoA': 'Prai', 'ladoB': 'Vandu', 'ganador': 'Prai'},
             {'ronda': 'final', 'ladoA': 'Six', 'ladoB': 'Prai', 'ganador': 'Six'}]
    _p563, _ = _pp(_l563)
    ok('#563: el equipo de «también pasa:» que no sigue cobra su parte de la ronda; el que siguió, lo suyo y nada más',
       _p563.get('Pichula', {}).get('puntos') == t16['16+']['octavos'] // 2
       and _p563.get('Pichula', {}).get('posicion') == ETIQUETA['octavos']
       and 'Ganó en equipo y no siguió' in _p563.get('Pichula', {}).get('notas', '')
       and _p563.get('Six', {}).get('puntos') == t16['16+']['campeon']
       and _p563.get('Tnor', {}).get('posicion') == ETIQUETA['semifinal']
       and 'no siguió' not in _p563.get('Tnor', {}).get('notas', '')
       and _p563.get('Tnor', {}).get('puntos') == _p563.get('Uno', {}).get('puntos'), '%s' % _p563.get('Pichula'))
    # QCYO RAPEEN 12 (#593, FFA, 08/11): de la clasificatoria —paga como dieciseisavos— pasan cuatro; «okam + GHV» va en
    # la nota con dos de a uno. okam sigue y GHV no. Y el que pasa SOLO y no sigue no cobra: es el 1 contra 1 de Geoka
    _tc = 'triple (6 bandas, pasan 4); también pasa: Okam + GHV / Mini / Solo'
    _l593 = [{'ronda': 'clasificatorias', 'ladoA': 'Oasis', 'ladoB': 'Romeo', 'ganador': 'Oasis', 'notas': _tc},
             {'ronda': 'clasificatorias', 'ladoA': 'Oasis', 'ladoB': 'Monet', 'ganador': 'Oasis', 'notas': _tc},
             {'ronda': 'octavos', 'ladoA': 'Mco', 'ladoB': 'Okam', 'ganador': 'Mco'},
             {'ronda': 'octavos', 'ladoA': 'Lvel', 'ladoB': 'Mini', 'ganador': 'Lvel'},
             {'ronda': 'final', 'ladoA': 'Oasis', 'ladoB': 'Mco', 'ganador': 'Oasis'}]
    _p593, _ = _pp(_l593)
    ok('#593: GHV, que pasó la clasificatoria con okam y no siguió, cobra la mitad de 625; el que pasa solo, nada',
       _p593.get('GHV', {}).get('puntos') == t16['16+']['r32'] // 2
       and _p593.get('GHV', {}).get('posicion') == ETIQUETA['r32']
       and _p593.get('Okam', {}).get('posicion') == ETIQUETA['octavos'] and 'Solo' not in _p593,
       '%s · %s' % (_p593.get('GHV'), _p593.get('Solo')))
    # ⚠️ y al que pasa solo no se le pregunta al resolvedor: si no está en la Lista, no va a `Pendientes` por esto
    _con593 = {'Oasis', 'Romeo', 'Monet', 'Mco', 'Okam', 'Lvel', 'Mini', 'GHV'}

    def _rf(x):
        x = str(x or '').strip()
        if x and x not in _con593:
            _rf.fallo.add(x)
        return x
    _rf.fallo = set()
    _e593f = procesar([dict(b) for b in _l593], num=593, fecha='08/11', servidor='FFA', participantes=29, tab=t16,
                      mods=mods, resolver=_rf)
    ok('… y el que pasa solo en la nota no queda en `Pendientes` como un nombre desconocido',
       'Solo' not in _e593f['sin_resolver'] and not _e593f['sin_resolver'], '%s' % _e593f['sin_resolver'])
    # y con los mismos filtros que el ganador: el pokemon de ese equipo no cobra ni divide
    _p593k, _ = _pp([dict(b, notas=b['notas'].replace('Okam + GHV', 'Okam + GHV + Poke') + '; Pokemon: Poke')
                     if b.get('notas') else b for b in _l593])
    ok('… y el pokemon del equipo de la nota no cobra ni divide',
       'Poke' not in _p593k and _p593k.get('GHV', {}).get('puntos') == t16['16+']['r32'] // 2,
       '%s · %s' % (_p593k.get('GHV'), _p593k.get('Poke')))
    # ⚠️ y con la ruta del evento pegada al final de cada nota, como la pega el lector cuando la llave es de una cuenta
    #    nueva (`llaves_a_entrada.RUTA_CUENTA_NUEVA`): «…; también pasa: Okam + GHV / Mini / Solo · cuenta nueva, con su
    #    anuncio». Sin cortar en «·» el que pasa solo era «Solo · cuenta nueva» + «con su anuncio», un equipo de dos
    #    fantasmas que cobraba, y Okam y GHV dividían de más
    _ruta = ' · cuenta nueva, con su anuncio'
    _p593r, _ = _pp([dict(b, notas=(b.get('notas') or '') + _ruta) for b in _l593])
    _fant = sorted(k for k in _p593r if '·' in k or 'anuncio' in k or 'cuenta' in k)
    ok('#593 con « · cuenta nueva, con su anuncio» al final de la nota: ningún fantasma, y GHV sigue en la mitad de 625',
       not _fant and _p593r.get('GHV', {}).get('puntos') == t16['16+']['r32'] // 2 and 'Solo' not in _p593r,
       '%s · %s' % (_fant, _p593r.get('GHV')))
    # 👥 la llave que escribe sus equipos con « y » (la DDS del 10/10, #444) y 🚫 «WALKOVER», que no es nadie
    _cy, _ecy = _pp([{'ronda': 'cuartos', 'ladoA': 'Sol Y Sad', 'ladoB': 'WALKOVER', 'ganador': 'Sol Y Sad',
                      'notas': 'Revivido: WALKOVER'},
                     {'ronda': 'cuartos', 'ladoA': 'Kun Y Car', 'ladoB': 'Dio Y Ico', 'ganador': 'Kun Y Car'},
                     {'ronda': 'cuartos', 'ladoA': 'Man Y Ale', 'ladoB': 'Nob Y Nit', 'ganador': 'Man Y Ale'},
                     {'ronda': 'final', 'ladoA': 'Sol Y Sad', 'ladoB': 'Kun Y Car', 'ganador': 'Sol Y Sad',
                      'notas': 'Walk-in 1: Kun Y Car'}])
    ok('la « y » de una llave de equipos parte el equipo, el walk-in cae en cada uno y «WALKOVER» no cobra',
       not any(' Y ' in k or 'WALKOVER' in k.upper() for k in _cy)
       and _cy.get('Sol', {}).get('puntos') == _cy.get('Sad', {}).get('puntos') == t16['16+']['campeon'] // 2
       and _cy.get('Kun', {}).get('puntos') == _cy.get('Car', {}).get('puntos') < t16['16+']['subcampeon'] // 2
       and _cy.get('Dio', {}).get('puntos') == t16['16+']['cuartos'] // 2, '%s' % _cy)
    # 🏆 R24: la final sin campeón, los dos con el promedio de 1.º y 2.º; los de antes, su ronda
    _sc, _esc = _pp([{'ronda': 'semifinales', 'ladoA': 'Ana', 'ladoB': 'Beto', 'ganador': 'Ana'},
                     {'ronda': 'semifinales', 'ladoA': 'Caro', 'ladoB': 'Dani', 'ganador': 'Caro'},
                     {'ronda': 'final', 'ladoA': 'Ana', 'ladoB': 'Caro', 'ganador': '', 'notas': 'sin campeón: ✅ Decidir'}])
    _pr = (t16['16+']['campeon'] + t16['16+']['subcampeon']) // 2
    ok('una final sin campeón paga a los dos finalistas el promedio de 1.º y 2.º, y nadie es campeón',
       _sc.get('Ana', {}).get('puntos') == _sc.get('Caro', {}).get('puntos') == _pr
       and _sc['Ana']['posicion'] == ETIQUETA['subcampeon'] and 'sin campeón' in _sc['Ana']['notas'].lower()
       and _sc.get('Beto', {}).get('puntos') == t16['16+']['semifinal']
       and not any(r.get('posicion') == ETIQUETA['campeon'] for r in _sc.values()), '%s' % _sc)
    # … y no avisa SUMA (#613, RED BULL LKR 18/10: «reparte 17500 y vale 7500» hasta el 17/11), con la misma cuenta que
    # usa `decidir.suma_ya_no()` para cerrar las preguntas que ese aviso abrió (`vale_el_puesto()`)
    ok('… y no avisa SUMA: el subcampeón de una final sin campeón vale 1.º + 2.º (#613, 17.500)',
       not any(a.startswith('SUMA:') for a in _esc['avisos'])
       and vale_el_puesto(t16['16+'], 'subcampeon', True) == t16['16+']['campeon'] + t16['16+']['subcampeon']
       and vale_el_puesto(t16['16+'], 'subcampeon') == t16['16+']['subcampeon']
       and final_sin_campeon('', 'sin campeón: ✅ Decidir') and not final_sin_campeon('Ana', 'sin campeón')
       and not final_sin_campeon('', ''), '%s' % ([a for a in _esc['avisos'] if a.startswith('SUMA:')] or '—'))
    # 🥈 R26: sin final, los de las semis cobran la semifinal con `cobra:` (también el que ganó la suya)
    _sf, _ = _pp([{'ronda': 'semifinales', 'ladoA': 'Ana', 'ladoB': 'Beto', 'ganador': 'Ana',
                   'notas': 'cobra: Ana; sin final: ✅ Decidir'},
                  {'ronda': 'semifinales', 'ladoA': 'Caro', 'ladoB': 'Dani', 'ganador': '',
                   'notas': 'cobra: Caro; cobra: Dani; sin final: ✅ Decidir'},
                  {'ronda': 'clasificatorias', 'ladoA': 'Eze', 'ladoB': 'Fer', 'ganador': 'Eze'}])
    ok('sin final, los cuatro de las semis cobran la semifinal; la clasificatoria paga como dieciseisavos',
       all(_sf.get(x, {}).get('puntos') == t16['16+']['semifinal'] for x in ('Ana', 'Beto', 'Caro', 'Dani'))
       and _sf.get('Fer', {}).get('puntos') == t16['16+']['r32'], '%s' % _sf)
    ok('… y con «cobra: Geo», el octavo, como quien lo perdió',
       con_c.get('Geo', {}).get('puntos') == 1250 and con_c.get('Geo', {}).get('posicion') == ETIQUETA['octavos']
       and con_c.get('Ana', {}).get('puntos') == 10000,
       '%s · %s' % (con_c.get('Geo', {}).get('puntos'), con_c.get('Geo', {}).get('posicion')))
    ok('ninguno de los dos reparte de más (§13)',
       not any(a.startswith('SUMA:') for a in epk['avisos'] + edr['avisos']),
       '%s' % ([a for a in epk['avisos'] + edr['avisos']
                if a.startswith('SUMA:')] or '—'))
    try:
        import resultados as _R
        uno = _R._filas_uno({'num': 1, 'fecha': '24/09', 'servidor': 'FFA',
                             'duelos': [{'ronda': 'cuartos', 'a': 'Ana',
                                         'b': 'Beto', 'ganador': 'Ana',
                                         'notas': 'Pokemon: Beto'}]})
        ok('contra un pokemon no hay duelo', uno == [], '%d fila(s)' % len(uno))
        uno = _R._filas_uno({'num': 1, 'fecha': '28/09', 'servidor': 'FFA',
                             'duelos': [{'ronda': 'cuartos', 'a': 'Ana',
                                         'b': 'TEAM VENECIA', 'ganador': 'Ana',
                                         'notas': 'Sin integrantes: TEAM VENECIA'}]})
        ok('contra un equipo sin integrantes no hay duelo', uno == [], '%d fila(s)' % len(uno))
    except Exception as e:                               # noqa: BLE001
        ok('contra un pokemon no hay duelo', False, str(e)[:50])

    # 🔑 EL EQUIPO SIN INTEGRANTES (TEAM VENECIA, Dlx 29/09/2026): no cobra, no
    #    es un nombre desconocido y no le saca nada a nadie
    def _conocidos(n):
        n = str(n or '').strip()
        if n not in ('Ana', 'Beto', 'Caro', 'Dani', 'Eze', 'Fer'):
            _conocidos.fallo.add(n)
        return n
    _conocidos.fallo = set()
    _tv = 'TEAM VENECIA 🇲🇦 🇻🇪'
    etv = procesar([
        {'ronda': 'cuartos', 'ladoA': 'Ana + Beto', 'ladoB': _tv, 'ganador': _tv,
         'notas': 'Sin integrantes: ' + _tv},
        {'ronda': 'cuartos', 'ladoA': 'Caro + Dani', 'ladoB': 'Eze + Fer', 'ganador': 'Caro + Dani'},
        {'ronda': 'final', 'ladoA': _tv, 'ladoB': 'Caro + Dani', 'ganador': 'Caro + Dani',
         'notas': 'Sin integrantes: ' + _tv}],
        num=1, fecha='28/09', servidor='FFA', participantes=16, tab=t16, mods=mods,
        resolver=_conocidos)
    rtv = {r['rapero']: r for r in etv['resultados']}
    ok('el equipo sin integrantes no cobra ni es un nombre desconocido',
       not any('VENECIA' in k for k in rtv) and not etv['sin_resolver']
       and rtv.get('Ana', {}).get('puntos') == 2500 // 2
       and rtv.get('Caro', {}).get('puntos') == 10000 // 2,
       '%s · %s' % (sorted(rtv), etv['sin_resolver'] or '—'))
    # 🥈 … tampoco en el `cobra:` de una semi sin final (R26): la 2v2 1 (#621, FDS, 25/09) llegaba con «cobra: <el lado>»
    _conocidos.fallo = set()
    _r26 = 'cobra: Ana + Beto; cobra: %s; sin final: ✅ Decidir (la llave llega sólo a las semis)' % _tv
    e26 = procesar([{'ronda': 'semifinales', 'ladoA': 'Ana + Beto', 'ladoB': _tv, 'ganador': '',
                     'notas': _r26 + '; Sin integrantes: ' + _tv}],
                   num=621, fecha='25/09', servidor='FDS', participantes=16, tab=t16, mods=mods, resolver=_conocidos)
    r26 = {r['rapero']: r for r in e26['resultados']}
    ok('… ni en el «cobra:» de una semi sin final (R26, #621)',
       sorted(r26) == ['Ana', 'Beto'] and not e26['sin_resolver']
       and r26['Ana']['puntos'] == t16['16+']['semifinal'] // 2,
       '%s · %s' % (sorted(r26), e26['sin_resolver'] or '—'))
    # 🎟️ «REPECHAJE» es el lugar del que gane el repechaje (`equipos.NADIE`, 19/11/2026): no cobra ni se pregunta, y la
    # batalla del rival se queda. PORNO MASCOTAS (#640, CEU, 29/10) y PORNO GAY (#638, 28/10), con lo que decidió ✅ Decidir
    _conocidos.fallo = set()
    erp = procesar([{'ronda': 'cuartos', 'ladoA': 'Ana', 'ladoB': 'REPECHAJE', 'ganador': 'Ana'},
                    {'ronda': 'cuartos', 'ladoA': 'REPECHAJE', 'ladoB': 'Beto', 'ganador': 'REPECHAJE',
                     'notas': 'ganador: ✅ Decidir'},
                    {'ronda': 'final', 'ladoA': 'Ana', 'ladoB': 'Caro', 'ganador': 'Ana'}],
                   num=640, fecha='29/10', servidor='CEU', participantes=16, tab=t16, mods=mods, resolver=_conocidos)
    rrp = {r['rapero']: r for r in erp['resultados']}
    # (el lado vacío lo pregunta sólo este resolvedor de prueba: el de verdad devuelve '' sin anotarlo)
    ok('«REPECHAJE» no cobra ni es un nombre desconocido, y el que le perdió cobra su ronda (#640, #638)',
       'REPECHAJE' not in rrp and not [x for x in erp['sin_resolver'] if x]
       and rrp.get('Beto', {}).get('puntos') == t16['16+']['cuartos']
       and not any('REPECHAJE' in (d['a'], d['b'], d['ganador']) for d in erp['duelos']),
       '%s · %s' % (sorted(rrp), erp['sin_resolver'] or '—'))

    # 🔑 LA NAVE DE FUNA (Dlx, 29/09/2026): la de Revo del 2/5, 16 en la fase,
    #    13 con ❌, final tam–Guess y multi tercero por el podio. Los 13
    #    empatan en los lugares 4 a 16: (4.500 + 4×2.500 + 8×1.250) / 13
    _fu = [{'ronda': 'final', 'ladoA': 'Tam', 'ladoB': 'Guess', 'ganador': 'Tam'},
           {'ronda': 'tercer lugar', 'ladoA': 'Multi', 'ladoB': '', 'ganador': 'Multi',
            'notas': 'podio: tercer puesto sin batalla en la llave'}]
    _fu += [{'ronda': 'fase de eliminación', 'ladoA': '', 'ladoB': 'C%d' % i, 'ganador': '',
             'notas': 'nave de funa: cayó (16 en la fase, pasan 3)'} for i in range(13)]
    rfu, efu = _pp(_fu)
    ok('nave de funa: los 13 que cayeron se reparten los lugares 4 a 16',
       all(rfu.get('C%d' % i, {}).get('puntos') == 24500 // 13 for i in range(13))
       and rfu.get('Tam', {}).get('puntos') == 10000 and rfu.get('Multi', {}).get('puntos') == 6000,
       '%s' % sorted({r['puntos'] for r in efu['resultados']}))
    ok('y su puesto no es una semifinal (Octavos, el último del empate)',
       rfu.get('C0', {}).get('posicion') == ETIQUETA['octavos'], rfu.get('C0', {}).get('posicion'))
    ok('la fase no reparte de más ni avisa una ronda sin escala',
       not any(a.startswith(('SUMA:', 'ESCALA:')) for a in efu['avisos']), efu['avisos'] or '—')
    try:
        import resultados as _R
        _uno = _R._filas_uno(dict(efu, num=1, fecha='29/09', servidor='FFA'))
        ok('y el único duelo es la final de dos', [(x[4], x[5]) for x in _uno] == [('Tam', 'Guess')],
           '%s' % [(x[4], x[5]) for x in _uno])
    except Exception as e:                               # noqa: BLE001
        ok('y el único duelo es la final de dos', False, str(e)[:50])

    # 7 · LOS FORMATOS DE VIDAS: la SNAKE ARENA VOL. 2 (SR, 27/09/2026),
    #     batalla por batalla, con su tabla de 4-7 escrita acá.
    t47 = {'4-7': {'campeon': 5000, 'subcampeon': 3750, 'tercero': 3000,
                   'cuarto': 2250, 'cuartos': 1250}}
    arena = [('De', 'Fa', 'Fa'), ('Lh', 'Fa', 'Lh'), ('Lh', 'Dt', 'Dt'),
             ('Dt', 'Ji', 'Ji'), ('Ji', 'De', 'De'), ('De', 'Fa', 'De'),
             ('De', 'Lh', 'De'), ('De', 'Dt', 'De'), ('De', 'Ji', 'Ji'),
             ('Ji', 'Fa', 'Fa'), ('Lh', 'Fa', 'Fa'), ('Dt', 'Fa', 'Fa'),
             ('De', 'Fa', 'De'), ('De', 'Ji', 'De'), ('De', 'Lh', 'De'),
             ('De', 'Dt', 'De'), ('De', 'Fa', 'Fa'), ('Fa', 'Ji', 'Ji'),
             ('Lh', 'Ji', 'Lh'), ('Lh', 'Dt', 'Dt'), ('De', 'Dt', 'De'),
             ('De', 'Fa', 'De'), ('De', 'Ji', ''), ('De', 'Ji', 'De')]

    def _vd(bs, n=5):
        e = procesar([{'ronda': '5 vidas', 'ladoA': a, 'ladoB': c,
                       'ganador': g} for a, c, g in bs], num=1,
                     fecha='27/09', servidor='SR', participantes=n,
                     tab=t47, mods=mods, resolver=_yo)
        return {r['rapero']: r for r in e['resultados']}, e

    va, eva = _vd(arena)
    orden = [q for q, _r in sorted(va.items(), key=lambda kv: -kv[1]['puntos'])]
    ok('5 vidas: el lugar es el orden en que cayeron',
       orden == ['De', 'Ji', 'Fa', 'Dt', 'Lh'], '%s' % orden)
    ok('y el 5.º cobra lo de cuartos (la #320)',
       va.get('Lh', {}).get('puntos') == 1250,
       '%s' % va.get('Lh', {}).get('puntos'))
    ok('la réplica sin ganador no quita vidas', not eva['avisos'],
       '%s' % (eva['avisos'] or '—'))
    try:
        import resultados as _R5
        uno = _R5._filas_uno({'num': 1, 'fecha': '27/09', 'servidor': 'SR',
                              'duelos': eva['duelos']})
        ok('las 23 con ganador van a `1v1`; la réplica no',
           len(uno) == 23, '%d de %d' % (len(uno), len(eva['duelos'])))
    except Exception as e:                               # noqa: BLE001
        ok('las 23 con ganador van a `1v1`; la réplica no', False,
           str(e)[:50])
    # el evento se corta con todos en pie: A no perdió, B perdió una y C, D
    # y E dos cada uno. Los tres empatan del 3.º al 5.º, como la #320 (§10.1)
    em, eem = _vd([('A', 'B', 'A'), ('A', 'C', 'A'), ('A', 'C', 'A'),
                   ('A', 'D', 'A'), ('A', 'D', 'A'), ('A', 'E', 'A'),
                   ('A', 'E', 'A')])
    pozo = (3000 + 2250 + 1250) // 3
    ok('los que empatan cobran el POZO (§10.1)',
       [em.get(x, {}).get('puntos') for x in 'CDE'] == [pozo] * 3,
       '%s' % [em.get(x, {}).get('puntos') for x in 'CDE'])
    ok('y el empate se avisa, no se calla',
       any(a.startswith('VIDAS:') for a in eem['avisos']))
    ok('un pozo no dispara el chequeo de SUMA (§13)',
       not any(a.startswith('SUMA:') for a in eem['avisos']),
       '%s' % ([a for a in eem['avisos'] if a.startswith('SUMA:')] or '—'))

    # 8 · LA DOBLE ELIMINACIÓN de 8 (Dlx, 07/10/2026, la plantilla de PLEXKITS), con su tabla de 8-15 escrita acá:
    #     cada uno cae con su segunda derrota y el puesto sale de dónde cae (`puesto_doble()`)
    t815 = {'8-15': {'campeon': 7500, 'subcampeon': 5625, 'tercero': 4125, 'cuarto': 3750,
                     'cuartos': 1875, 'octavos': 937}}
    wb = [('Pe', 'Lu', 'Pe'), ('Em', 'Xa', 'Em'), ('Ki', 'Iv', 'Ki'), ('To', 'So', 'To'),
          ('Pe', 'Em', 'Pe'), ('Ki', 'To', 'Ki'), ('Pe', 'Ki', 'Pe')]
    lb = [('Lu', 'Xa', 'Xa'), ('Iv', 'So', 'So'), ('Em', 'Xa', 'Em'), ('To', 'So', 'To'),
          ('Em', 'To', 'Em'), ('Ki', 'Em', 'Ki')]

    def _db(final):
        bs = ([{'ronda': 'llave de ganadores', 'ladoA': a, 'ladoB': c, 'ganador': g} for a, c, g in wb]
              + [{'ronda': 'llave de perdedores', 'ladoA': a, 'ladoB': c, 'ganador': g} for a, c, g in lb]
              + [{'ronda': 'final', 'ladoA': a, 'ladoB': c, 'ganador': g} for a, c, g in final])
        e = procesar(bs, num=2, fecha='07/10', servidor='FFA', participantes=8, tab=t815, mods=mods, resolver=_yo)
        return {r['rapero']: r['posicion'] for r in e['resultados']}, e

    dp, edp = _db([('Pe', 'Ki', 'Pe')])
    ok('doble eliminación: el puesto es dónde cae cada uno',
       dp == {'Pe': 'Campeón', 'Ki': 'Subcampeón', 'Em': 'Tercero', 'To': 'Cuarto', 'So': 'Cuartos',
              'Xa': 'Cuartos', 'Iv': 'Octavos', 'Lu': 'Octavos'}, '%s' % dp)
    ok('y las 14 batallas son duelos', len(edp['duelos']) == 14 and not edp['avisos'],
       '%d · %s' % (len(edp['duelos']), edp['avisos'] or '—'))
    dr, _edr = _db([('Pe', 'Ki', 'Ki'), ('Pe', 'Ki', 'Ki')])
    ok('con la revancha de la final, gana el que cae con su segunda derrota',
       dr.get('Ki') == 'Campeón' and dr.get('Pe') == 'Subcampeón', '%s' % dr)
    dn, edn = _db([('Pe', 'Ki', '')])
    ok('sin el ganador de la final no se paga, y se avisa',
       not dn and any(a.startswith('DOBLE:') for a in edn['avisos']), '%s · %s' % (dn, edn['avisos']))
    # 🔑 LA GRAN FINAL ESCRITA UNA SOLA VEZ, con el campeón viniendo de perdedores (FFA, 08/10/2026: hubo revancha y
    #    la llave no la escribe): Pe llega con UNA derrota y es el subcampeón igual
    du, edu = _db([('Pe', 'Ki', 'Ki')])
    ok('la final escrita una vez y el campeón de perdedores: el otro es el subcampeón, con una sola derrota',
       du.get('Ki') == 'Campeón' and du.get('Pe') == 'Subcampeón' and not edu['avisos'], '%s · %s' % (du, edu['avisos']))
    # 🔑 QUIEN NO SIGUIÓ EN LA DE PERDEDORES (ALEXIZ, la misma noche): cae con su única derrota, y se paga a todos
    wb2 = wb + [('Pe', 'Zo', 'Pe')]
    bsz = ([{'ronda': 'octavos', 'ladoA': a, 'ladoB': c, 'ganador': g} for a, c, g in wb2[-1:]]
           + [{'ronda': 'llave de ganadores', 'ladoA': a, 'ladoB': c, 'ganador': g} for a, c, g in wb]
           + [{'ronda': 'llave de perdedores', 'ladoA': a, 'ladoB': c, 'ganador': g} for a, c, g in lb]
           + [{'ronda': 'final', 'ladoA': 'Pe', 'ladoB': 'Ki', 'ganador': 'Pe'}])
    ez = procesar(bsz, num=2, fecha='07/10', servidor='FFA', participantes=9, tab=t815, mods=mods, resolver=_yo)
    pz = {r['rapero']: r['posicion'] for r in ez['resultados']}
    ok('quien perdió una vez y no siguió cae ahí, y no deja la llave sin pagar',
       pz.get('Pe') == 'Campeón' and pz.get('Zo') and len(pz) == 9 and not ez['avisos'], '%s · %s' % (pz, ez['avisos']))
    # 🔴 con la de 8-15 de verdad, que termina en Cuartos: el 7.º y el 8.º cobraban CERO
    t815r = {'8-15': {'campeon': 7500, 'subcampeon': 5000, 'tercero': 4000, 'semifinal': 3500, 'cuarto': 3000,
                      'cuartos': 2000}}
    bs8 = ([{'ronda': 'llave de ganadores', 'ladoA': a, 'ladoB': c, 'ganador': g} for a, c, g in wb]
           + [{'ronda': 'llave de perdedores', 'ladoA': a, 'ladoB': c, 'ganador': g} for a, c, g in lb]
           + [{'ronda': 'final', 'ladoA': 'Pe', 'ladoB': 'Ki', 'ganador': 'Pe'}])
    e8 = procesar(bs8, num=2, fecha='07/10', servidor='FFA', participantes=8, tab=t815r, mods=mods, resolver=_yo)
    p8 = {r['rapero']: r['puntos'] for r in e8['resultados']}
    ok('la escala de 8-15 no tiene Octavos: el 7.º y el 8.º cobran la mitad de Cuartos, no cero',
       p8.get('Lu') == 1000 and p8.get('Iv') == 1000 and p8.get('Xa') == 2000, '%s' % p8)

    # 9 · LA DOBLE DE 16: del 9.º al 16.º, Octavos quien ganó alguna batalla y R32 quien perdió las dos que jugó
    #     (Dlx, 08/10/2026: «lo que tú consideres»). Una doble de 16 de verdad, con el de número más bajo ganando
    #     siempre: así se sabe quién cae dónde
    t16 = {'16+': {'campeon': 10000, 'subcampeon': 7500, 'tercero': 6000, 'semifinal': 5250, 'cuarto': 4500,
                   'cuartos': 2500, 'octavos': 1250, 'r32': 625}}
    J = ['J%02d' % i for i in range(16)]
    g16, p16 = [], []

    def _pel(filas, ronda, a, c):
        g = min(a, c)
        filas.append({'ronda': ronda, 'ladoA': a, 'ladoB': c, 'ganador': g})
        return g, max(a, c)

    w1 = [_pel(g16, 'octavos', J[i], J[i + 1]) for i in range(0, 16, 2)]
    l1 = [_pel(p16, 'llave de perdedores', w1[i][1], w1[i + 1][1])[0] for i in range(0, 8, 2)]
    w2 = [_pel(g16, 'cuartos', w1[i][0], w1[i + 1][0]) for i in range(0, 8, 2)]
    l2 = [_pel(p16, 'llave de perdedores', l1[i], w2[i][1])[0] for i in range(4)]
    l3 = [_pel(p16, 'llave de perdedores', l2[i], l2[i + 1])[0] for i in (0, 2)]
    w3 = [_pel(g16, 'semifinal', w2[i][0], w2[i + 1][0]) for i in (0, 2)]
    l4 = [_pel(p16, 'llave de perdedores', l3[i], w3[i][1])[0] for i in range(2)]
    l5 = _pel(p16, 'llave de perdedores', l4[0], l4[1])[0]
    w4 = _pel(g16, 'llave de ganadores', w3[0][0], w3[1][0])
    l6 = _pel(p16, 'llave de perdedores', l5, w4[1])[0]
    _pel(p16, 'final', w4[0], l6)
    e16 = procesar(g16 + p16, num=3, fecha='08/10', servidor='FFA', participantes=16, tab=t16, mods=mods,
                   resolver=_yo)
    d16 = {r['rapero']: (r['posicion'], r['puntos']) for r in e16['resultados']}
    quiere = {'J00': ('Campeón', 10000), 'J01': ('Subcampeón', 7500), 'J08': ('Tercero', 6000),
              'J09': ('Cuarto', 4500), 'J04': ('Cuartos', 2500), 'J12': ('Cuartos', 2500),
              'J05': ('Octavos', 1250), 'J13': ('Octavos', 1250)}
    quiere.update({j: ('Octavos', 1250) for j in ('J02', 'J06', 'J10', 'J14')})
    quiere.update({j: ('R32', 625) for j in ('J03', 'J07', 'J11', 'J15')})
    ok('doble de 16: del 9.º al 12.º ganaron una batalla y cobran Octavos; del 13.º al 16.º, R32',
       d16 == quiere and not e16['avisos'],
       '%s · %s' % ({k: v for k, v in d16.items() if quiere.get(k) != v}, e16['avisos'] or '—'))

    # 👥 los nombres juntos sin «+» (`juntos()`, Dlx, 12/10/2026): con un resolvedor de mentira que sí sabe la Lista
    try:
        from comun.claves import clave as _cl
        _lista = {'guess': 'Guess', 'plink': 'Guess', 'bna': 'BNA', 'six': 'Six', 'jj': 'JJ', 'kun z': 'Kun Z',
                  'snow': 'Snow'}

        def _rl(x):
            return _lista.get(_cl(x), str(x or '').strip())
        _rl.padron = {_cl(k): v for k, v in _lista.items()}
        ok('nombres juntos sin «+», todos de la Lista: un equipo (los alias cuentan)',
           juntos('Plink BNA Six JJ', _rl) == ['Guess', 'BNA', 'Six', 'JJ'])
        ok('si sobra una palabra no se adivina, y uno de la Lista no se parte',
           juntos('Scot yinn guty', _rl) is None and juntos('Kun Z', _rl) is None
           and juntos('Guess + BNA', _rl) is None)
        _jt = procesar([{'ronda': 'final', 'ladoA': 'Snow', 'ladoB': 'Plink BNA Six JJ', 'ganador': 'Snow'}],
                       num=1, fecha='11/10', servidor='FFA', participantes=8, tab={'8-15': dict(t16['16+'])},
                       mods=mods, resolver=_rl)
        _jr = {r['rapero']: r for r in _jt['resultados']}
        ok('y en la carga cobra cada uno su parte, no una persona inventada',
           'Plink BNA Six JJ' not in _jr and _jr.get('Guess', {}).get('puntos') == 7500 // 4
           and any(x.startswith('JUNTOS:') for x in _jt['avisos']), '%s' % sorted(_jr))

        # 🔴 «MAGIC OG» NO ES MAGIC + OG SI OG ES SU RIVAL EN ESA BATALLA (20/11/2026). LA BELLA ARTE DE LA DESGRACIA
        #    VOL5 (#467, FFA, 13/10): OG gana el triple de octavos contra «MAGIC OG» y Xubaru. Magic cobraba la mitad
        _lm = dict(_lista, magic='Magic', og='OG', xubaru='Xubaru', colesito='Colesito', trot='Trot', vandu='Vandu',
                   valen='Valen', paria='Paria', oasis='Oasis', dyzz='Dyzz', caliz='Calíz', mco='MCO')

        def _rm(x):
            return _rm.padron.get(_cl(x), str(x or '').strip())
        _rm.padron = {_cl(k): v for k, v in _lm.items()}
        _l467 = [{'ronda': 'octavos', 'ladoA': 'OG🇻🇪', 'ladoB': 'MAGIC OG', 'ganador': 'OG🇻🇪',
                  'notas': 'triple (3 bandas)'},
                 {'ronda': 'octavos', 'ladoA': 'OG🇻🇪', 'ladoB': 'Xubaru', 'ganador': 'OG🇻🇪',
                  'notas': 'triple (3 bandas)'},
                 {'ronda': 'final', 'ladoA': 'Colesito', 'ladoB': 'OG🇻🇪', 'ganador': 'Colesito'}]
        # … y con lo que la llave le agrega al nombre del rival («OG🇻🇪👻(x)»): se lo busca también sin eso
        _l467a = [dict(_l467[0], ladoA='OG🇻🇪👻(x)', ganador='OG🇻🇪👻(x)')] + _l467[1:]
        ok('#467: «MAGIC OG» no se parte si OG es su rival en esa misma batalla (también escrito «OG🇻🇪👻(x)»)',
           juntos('MAGIC OG', _rm) == ['Magic', 'OG']
           and juntos('MAGIC OG', _rm, _rivales_de('MAGIC OG', _l467, _rm)) is None
           and juntos('MAGIC OG', _rm, _rivales_de('MAGIC OG', _l467a, _rm)) is None,
           '%s' % _rivales_de('MAGIC OG', _l467a, _rm))
        _e467 = procesar(_l467, num=467, fecha='13/10', servidor='FFA', participantes=24, tab=t16, mods=mods,
                         resolver=_rm)
        _p467 = {r['rapero']: (r['posicion'], r['puntos']) for r in _e467['resultados']}
        ok('#467: y en la carga Magic no cobra la mitad de un equipo con OG: «MAGIC OG» queda entero y se avisa',
           'Magic' not in _p467 and _p467.get('MAGIC OG') == ('Octavos', 1250)
           and _p467.get('OG') == ('Subcampeón', 7500)
           and any(a.startswith('JUNTOS NO: «MAGIC OG»') for a in _e467['avisos'])
           and not any(a.startswith('JUNTOS:') for a in _e467['avisos']), '%s · %s' % (_p467, _e467['avisos']))
        # ⚠️ y la MISMA BATALLA, no la ronda: en el draft el drafteado juega solo en una batalla y en un equipo en otra
        #    de la misma ronda, y cobra las dos cosas (guía §9.1). QCYO RAPEEN 12 (#593, FFA, 08/11): Six juega los
        #    octavos de a uno y «Paria + Six» (Drafteado: six) otra batalla de octavos. Escrito sin «+» («Paria Six»)
        #    se tiene que seguir partiendo; mirando la ronda entera no se partía y quedaba un nombre inventado
        _l593 = [{'ronda': 'octavos', 'ladoA': 'Oasis', 'ladoB': 'Six', 'ganador': 'Oasis', 'notas': ''},
                 {'ronda': 'octavos', 'ladoA': 'Paria Six', 'ladoB': 'Dyzz + Calíz', 'ganador': 'Paria Six',
                  'notas': 'Drafteado: six'},
                 {'ronda': 'cuartos', 'ladoA': 'MCO', 'ladoB': 'Paria Six', 'ganador': 'MCO', 'notas': ''}]
        _ronda593 = {_cl(_rm(m)) for b in _l593 if b['ronda'] == 'octavos' for y in (b['ladoA'], b['ladoB'])
                     if y != 'Paria Six' for m in equipo(y)}
        _e593 = procesar(_l593, num=593, fecha='08/11', servidor='FFA', participantes=29, tab=t16, mods=mods,
                         resolver=_rm)
        _p593j = {r['rapero']: (r['posicion'], r['puntos']) for r in _e593['resultados']}
        ok('#593: «Paria Six» drafteado se sigue partiendo aunque Six juegue otra batalla de octavos de a uno',
           juntos('Paria Six', _rm, _rivales_de('Paria Six', _l593, _rm)) == ['Paria', 'Six']
           and juntos('Paria Six', _rm, _ronda593) is None
           and 'Paria Six' not in _p593j and 'Paria' in _p593j and 'Six' in _p593j
           and any(a.startswith('JUNTOS:') for a in _e593['avisos'])
           and not any(a.startswith('JUNTOS NO:') for a in _e593['avisos']), '%s · %s' % (_p593j, _e593['avisos']))
        # 🧍 y el único «equipo» de dos en una llave donde todos van de a uno es una persona (#811, #846 y #853, 31/12/2026)
        _lk = dict(_lm, eric='Eric', karma='Karma')

        def _rk(x):
            return _rk.padron.get(_cl(x), str(x or '').strip())
        _rk.padron = {_cl(k): v for k, v in _lk.items()}
        _l846 = [{'ronda': 'semifinal', 'ladoA': 'Oasis', 'ladoB': 'ERIC KARMA .🇵🇪', 'ganador': 'Oasis'},
                 {'ronda': 'semifinal', 'ladoA': 'Trot', 'ladoB': 'Vandu', 'ganador': 'Trot'},
                 {'ronda': 'final', 'ladoA': 'Oasis', 'ladoB': 'Trot', 'ganador': 'Oasis'}]

        def _p846(bs):
            e = procesar(bs, num=846, fecha='26/12', servidor='FFA', participantes=12, tab={'8-15': dict(t16['16+'])}, mods=mods,
                         resolver=_rk)
            return {r['rapero'] for r in e['resultados']}, [a for a in e['avisos'] if a.startswith('JUNTOS')]
        _u1, _a1 = _p846(_l846)
        ok('#846: «ERIC KARMA» no se parte si en la llave todos compiten solos, y se avisa',
           not {'Eric', 'Karma'} & _u1 and any('ERIC KARMA' in x for x in _u1) and len(_a1) == 1 and _a1[0].startswith('JUNTOS NO:'),
           '%s · %s' % (sorted(_u1), _a1))
        _u2, _a2 = _p846([_l846[0], dict(_l846[1], ladoB='Vandu + Valen')] + _l846[2:])
        _u3, _a3 = _p846(_l846 + [{'ronda': 'cuartos', 'ladoA': 'Karma', 'ladoB': 'Dyzz', 'ganador': 'Karma'}])
        ok('… pero sí si otro lado es un equipo, o si uno de los dos también compite solo en esa llave',
           {'Eric', 'Karma'} <= _u2 and {'Eric', 'Karma'} <= _u3, '%s · %s' % (_a2, _a3))
        # ⚠️ y nunca el evento: la #456 (Dlx, 12/10) juega los cuartos de a uno y la final como equipo
        _l456 = [{'ronda': 'cuartos', 'ladoA': 'Guess', 'ladoB': 'Six', 'ganador': 'Guess'},
                 {'ronda': 'cuartos', 'ladoA': 'Guess', 'ladoB': 'BNA', 'ganador': 'Guess'},
                 {'ronda': 'final', 'ladoA': 'Snow', 'ladoB': 'Plink BNA Six JJ', 'ganador': 'Snow'}]
        _todo456 = {_cl(_rm(y)) for b in _l456 for y in (b['ladoA'], b['ladoB']) if y != 'Plink BNA Six JJ'}
        _e456 = procesar(_l456, num=456, fecha='11/10', servidor='FFA', participantes=14,
                         tab={'8-15': dict(t16['16+'])}, mods=mods, resolver=_rm)
        _g4 = ['Guess', 'BNA', 'Six', 'JJ']
        ok('#456: el equipo de la final se sigue partiendo aunque sus integrantes jugaran los cuartos de a uno',
           juntos('Plink BNA Six JJ', _rm, _rivales_de('Plink BNA Six JJ', _l456, _rm)) == _g4
           and juntos('Plink BNA Six JJ', _rm, _todo456) is None
           and any(a.startswith('JUNTOS:') for a in _e456['avisos'])
           and not any(a.startswith('JUNTOS NO:') for a in _e456['avisos'])
           and 'JJ' in {r['rapero'] for r in _e456['resultados']}, '%s' % _e456['avisos'])
        # y sólo sus filas: lo que juegan los demás en otras batallas de la ronda no es su rival
        _l2v = [{'ronda': 'final', 'ladoA': 'Snow', 'ladoB': 'Plink BNA Six JJ', 'ganador': 'Snow'},
                {'ronda': 'final', 'ladoA': 'Valen', 'ladoB': '[plink bna six jj]🇦🇷', 'ganador': 'Valen'},
                {'ronda': 'final', 'ladoA': 'Trot', 'ladoB': 'Guess + BNA + Six + JJ', 'ganador': 'Trot'}]
        ok('los rivales son los de sus filas, no los de otras batallas de la ronda',
           _rivales_de('Plink BNA Six JJ', _l2v, _rm) == {'snow'}, '%s' % _rivales_de('Plink BNA Six JJ', _l2v, _rm))
        # 🎭 y con el alias de `akas_a_mano.json` («Magic OG» es Magic, 20/11/2026) cobra su octavo entero en #467, y
        #    su filtro entero en ME QUISIERA MORIR PERO NO MULTIVERSE VOL.2 (#489, 19/10), donde OG jugaba OTRO filtro
        #    de esa ronda: ésa es la estructura de un draft, y ahí lo cubre el alias y no la regla de los rivales. El
        #    alias se lee del archivo: si alguien saca el par, esto se pone rojo
        import construir_akas
        _pares_am = construir_akas.a_mano()[0]
        _la = dict(_lm, **{_cl(a): v for a, v in _pares_am if _cl(v) == 'magic'})

        def _ra(x):
            return _ra.padron.get(_cl(x), str(x or '').strip())
        _ra.padron = {_cl(k): v for k, v in _la.items()}
        _pa = {r['rapero']: (r['posicion'], r['puntos'])
               for r in procesar(_l467, num=467, fecha='13/10', servidor='FFA', participantes=24, tab=t16, mods=mods,
                                 resolver=_ra)['resultados']}
        _l489 = [{'ronda': 'filtros', 'ladoA': 'Trot', 'ladoB': 'MAGIC OG', 'ganador': 'Trot'},
                 {'ronda': 'filtros', 'ladoA': 'Vandu', 'ladoB': 'OG🇻🇪', 'ganador': 'Vandu'},
                 {'ronda': 'filtros', 'ladoA': 'Vandu', 'ladoB': 'Valen', 'ganador': 'Vandu'}]
        _pa489 = {r['rapero'] for r in procesar(_l489, num=489, fecha='19/10', servidor='FFA', participantes=16,
                                                tab=t16, mods=mods, resolver=_ra)['resultados']}
        ok('#467 y #489 con el alias «Magic OG» -> Magic de akas_a_mano.json: Magic cobra entero, no la mitad',
           ['Magic OG', 'Magic'] in _pares_am
           and _pa.get('Magic') == ('Octavos', 1250) and 'MAGIC OG' not in _pa
           and 'Magic' in _pa489 and 'MAGIC OG' not in _pa489 and 'OG' in _pa489, '%s · %s' % (_pa, _pa489))
    except ImportError:
        pass

    # 🔑 R19 (Dlx, 13/10/2026): en la 8-15, la ronda que la escala no tiene paga 625 —también «nadie siguió»—; lo que
    #    `Config` paga y un `paga: N` de Dlx mandan. Una llave de 9 con un octavo suelto, como POESÍA CRUDA (#380)
    _l9 = [{'ronda': 'final', 'ladoA': 'Ana', 'ladoB': 'Fer', 'ganador': 'Ana'},
           {'ronda': 'semifinal', 'ladoA': 'Ana', 'ladoB': 'Dan', 'ganador': 'Ana'},
           {'ronda': 'semifinal', 'ladoA': 'Fer', 'ladoB': 'Gus', 'ganador': 'Fer'},
           {'ronda': 'cuartos', 'ladoA': 'Ana', 'ladoB': 'Cid', 'ganador': 'Ana'},
           {'ronda': 'cuartos', 'ladoA': 'Dan', 'ladoB': 'Eva', 'ganador': 'Dan'},
           {'ronda': 'cuartos', 'ladoA': 'Fer', 'ladoB': 'Hal', 'ganador': 'Fer'},
           {'ronda': 'cuartos', 'ladoA': 'Gus', 'ladoB': 'Ivo', 'ganador': 'Gus'},
           {'ronda': 'octavos', 'ladoA': 'Ana', 'ladoB': 'Bea', 'ganador': 'Ana'}]
    _e9 = procesar(_l9, num=1, fecha='01/10', servidor='URBF', participantes=9, tab=t815r, mods=mods, resolver=_yo)
    _p9 = {r['rapero']: r['puntos'] for r in _e9['resultados']}
    ok('R19: en la 8-15, quien cae en una ronda que la escala no tiene cobra 625, y no hay aviso de ESCALA',
       _p9.get('Bea') == 625 and _p9.get('Cid') == 2000
       and not any(a.startswith('ESCALA:') for a in _e9['avisos']), '%s · %s' % (_p9.get('Bea'), _e9['avisos']))
    _e9b = procesar(_l9[:-1] + [dict(_l9[-1], notas='paga: 300')], num=1, fecha='01/10', servidor='URBF',
                    participantes=9, tab=t815r, mods=mods, resolver=_yo)
    _e9c = procesar(_l9[:-1] + [{'ronda': 'octavos', 'ladoA': 'Ana', 'ladoB': 'Bea', 'ganador': '',
                                 'notas': 'cobra: Ana; cobra: Bea; nadie siguió: ✅ Decidir'}],
                    num=1, fecha='01/10', servidor='URBF', participantes=9, tab=t815r, mods=mods, resolver=_yo)
    _e9d = procesar(_l9, num=1, fecha='01/10', servidor='URBF', participantes=9,
                    tab={'8-15': dict(t815r['8-15'], octavos=900)}, mods=mods, resolver=_yo)
    ok('R19: un «paga: N» de Dlx y lo que Config paga mandan; «nadie siguió» en esa ronda también cobra 625',
       {r['rapero']: r['puntos'] for r in _e9b['resultados']}.get('Bea') == 300
       and {r['rapero']: r['puntos'] for r in _e9c['resultados']}.get('Bea') == 625
       and {r['rapero']: r['puntos'] for r in _e9d['resultados']}.get('Bea') == 900
       and pago_fuera_de_escala('16+', 'octavos') == 0 and pago_fuera_de_escala('4-7', 'octavos') == 0)

    # 🔑 R8 (Dlx, 13/10/2026): una batalla de alguien contra sí mismo no existe. FVS UNDER (#461): «Mathias 🇪🇸» y
    #    «mathias 🇻🇪» son Mathhias, y su final traía las dos batallas
    _alias8 = {'mathias 🇪🇸': 'Mathhias', 'mathias 🇻🇪': 'Mathhias', 'rfran 🇪🇸': 'Refran'}

    def _r8(x):
        return _alias8.get(str(x or '').strip().lower(), str(x or '').strip())
    _f8 = [{'ronda': 'final', 'ladoA': 'Mathias 🇪🇸', 'ladoB': 'mathias 🇻🇪', 'ganador': 'Mathias 🇪🇸'},
           {'ronda': 'final', 'ladoA': 'Mathias 🇪🇸', 'ladoB': 'Rfran 🇪🇸', 'ganador': 'Mathias 🇪🇸'},
           {'ronda': 'semifinal', 'ladoA': 'Mathias 🇪🇸', 'ladoB': 'Drexx', 'ganador': 'Mathias 🇪🇸'},
           {'ronda': 'semifinal', 'ladoA': 'Rfran 🇪🇸', 'ladoB': 'Joaco', 'ganador': 'Rfran 🇪🇸'}]
    _e8 = procesar(_f8, num=461, fecha='26/09', servidor='FVS', participantes=8, tab=t815r, mods=mods,
                   resolver=_r8)
    _p8 = {r['rapero']: (r['posicion'], r['puntos']) for r in _e8['resultados']}
    ok('R8: la batalla de Mathhias contra sí mismo no paga ni es duelo: Mathhias campeón, Refran subcampeón',
       _p8.get('Mathhias') == ('Campeón', 7500) and _p8.get('Refran') == ('Subcampeón', 5000)
       and len(_e8['duelos']) == 3 and not any(d.get('a') == d.get('b') for d in _e8['duelos'])
       and any(a.startswith('CONSIGO MISMO:') for a in _e8['avisos'])
       and not any('pelean en la misma batalla' in a for a in _e8['avisos']), '%s · %s' % (_p8, _e8['avisos']))

    # 🏆 el campeón que Dlx eligió en un «Bracket incompleto» (`llaves_a_entrada.con_campeon()`): la final contra «el
    #    otro finalista», que nadie sabe quién fue, paga el campeón y nada más, y no es un nombre desconocido
    _cf = procesar([{'ronda': 'final', 'ladoA': 'Ana', 'ladoB': 'el otro finalista', 'ganador': 'Ana',
                     'notas': 'Sin integrantes: el otro finalista; final: ✅ Decidir'},
                    {'ronda': 'semifinal', 'ladoA': 'Ana', 'ladoB': 'Bea', 'ganador': 'Ana'},
                    {'ronda': 'semifinal', 'ladoA': 'Cid', 'ladoB': 'Dan', 'ganador': '',
                     'notas': 'cobra: Cid; cobra: Dan; nadie siguió: ✅ Decidir'}],
                   num=1, fecha='22/09', servidor='FFA', participantes=9, tab=t815r, mods=mods, resolver=_conocidos)
    _pf = {r['rapero']: (r['posicion'], r['puntos']) for r in _cf['resultados']}
    ok('el campeón elegido contra «el otro finalista»: Ana campeón; Bea, Cid y Dan, semifinal; nadie subcampeón',
       _pf.get('Ana') == ('Campeón', 7500) and _pf.get('Bea', ('', 0))[0] == 'Semifinal'
       and _pf.get('Cid', ('', 0))[0] == 'Semifinal' and not any(p == 'Subcampeón' for p, _x in _pf.values())
       and not any('otro finalista' in k for k in _pf) and 'el otro finalista' not in _cf['sin_resolver'],
       '%s · %s' % (_pf, _cf['sin_resolver']))

    # 🏆 y el equipo que pasa SEGUNDO, el de «también pasa:» (20/11/2026). QCYO RAPEEN (#563, FFA, 02/11): el triple de
    #    octavos lo pasan Vandu —el ganador de la fila— y «Six + Pichula», que va en la nota; Six sigue y sale campeón,
    #    Pichula no sigue y no tenía fila. Del otro grupo pasan 3 y el trío de la nota llega a la semi: no cobra dos veces
    _tp = 'triple (5 bandas, pasan 2); también pasa: Six + Pichula'
    _t3 = 'triple (4 bandas, pasan 3); también pasa: Uno + Tnor + Tam / Fami'
    _l563 = [{'ronda': 'octavos', 'ladoA': 'Vandu', 'ladoB': 'Mats', 'ganador': 'Vandu', 'notas': _tp},
             {'ronda': 'octavos', 'ladoA': 'Vandu', 'ladoB': 'Lvel', 'ganador': 'Vandu', 'notas': _tp},
             {'ronda': 'octavos', 'ladoA': 'Ceros', 'ladoB': 'Ikon', 'ganador': 'Ceros', 'notas': _t3},
             {'ronda': 'cuartos', 'ladoA': 'Six', 'ladoB': 'Lrs + Caliz', 'ganador': 'Six'},
             {'ronda': 'cuartos', 'ladoA': 'Prai', 'ladoB': 'Fami + Ceros', 'ganador': 'Prai'},
             {'ronda': 'semifinales', 'ladoA': 'Six', 'ladoB': 'Uno + Tnor + Tam', 'ganador': 'Six'},
             {'ronda': 'semifinales', 'ladoA': 'Prai', 'ladoB': 'Vandu', 'ganador': 'Prai'},
             {'ronda': 'final', 'ladoA': 'Six', 'ladoB': 'Prai', 'ganador': 'Six'}]
    _p563, _ = _pp(_l563)
    ok('#563: el equipo de «también pasa:» que no sigue cobra su parte de la ronda; el que siguió, lo suyo y nada más',
       _p563.get('Pichula', {}).get('puntos') == t16['16+']['octavos'] // 2
       and _p563.get('Pichula', {}).get('posicion') == ETIQUETA['octavos']
       and 'Ganó en equipo y no siguió' in _p563.get('Pichula', {}).get('notas', '')
       and _p563.get('Six', {}).get('puntos') == t16['16+']['campeon']
       and _p563.get('Tnor', {}).get('posicion') == ETIQUETA['semifinal']
       and 'no siguió' not in _p563.get('Tnor', {}).get('notas', '')
       and _p563.get('Tnor', {}).get('puntos') == _p563.get('Uno', {}).get('puntos'), '%s' % _p563.get('Pichula'))
    # QCYO RAPEEN 12 (#593, FFA, 08/11): de la clasificatoria —paga como dieciseisavos— pasan cuatro; «okam + GHV» va en
    # la nota con dos de a uno. okam sigue y GHV no. Y el que pasa SOLO y no sigue no cobra: es el 1 contra 1 de Geoka
    _tc = 'triple (6 bandas, pasan 4); también pasa: Okam + GHV / Mini / Solo'
    _l593 = [{'ronda': 'clasificatorias', 'ladoA': 'Oasis', 'ladoB': 'Romeo', 'ganador': 'Oasis', 'notas': _tc},
             {'ronda': 'clasificatorias', 'ladoA': 'Oasis', 'ladoB': 'Monet', 'ganador': 'Oasis', 'notas': _tc},
             {'ronda': 'octavos', 'ladoA': 'Mco', 'ladoB': 'Okam', 'ganador': 'Mco'},
             {'ronda': 'octavos', 'ladoA': 'Lvel', 'ladoB': 'Mini', 'ganador': 'Lvel'},
             {'ronda': 'final', 'ladoA': 'Oasis', 'ladoB': 'Mco', 'ganador': 'Oasis'}]
    _p593, _ = _pp(_l593)
    ok('#593: GHV, que pasó la clasificatoria con okam y no siguió, cobra la mitad de 625; el que pasa solo, nada',
       _p593.get('GHV', {}).get('puntos') == t16['16+']['r32'] // 2
       and _p593.get('GHV', {}).get('posicion') == ETIQUETA['r32']
       and _p593.get('Okam', {}).get('posicion') == ETIQUETA['octavos'] and 'Solo' not in _p593,
       '%s · %s' % (_p593.get('GHV'), _p593.get('Solo')))
    # 🚫 PUERTAS TORCIDAS (WOF, #841, 25/12/2026): la pareja entre paréntesis son sus dos integrantes, y un lado sin nombre
    # —«🇨🇱)», «Dupla 4»— no cobra ni es duelo, y se pregunta. Antes: «🇨🇱)» campeón con 7.500 y «Dupla 4», 3.500
    def _e841(*bs):
        return procesar([dict(b, evento='X', servidor='WOF', fecha='25/12', participantes=16) for b in bs], 841, '25/12',
                        'WOF', tab=t16, mods=mods, resolver=lambda x: str(x or '').strip() or None)
    _x841 = _e841({'ronda': 'semifinales', 'ladoA': '(Ana & Bea)', 'ladoB': 'Dupla 4', 'ganador': '(Ana & Bea)'},
                  {'ronda': 'final', 'ladoA': '(Cid & Dan (suplente) 🇨🇱)', 'ladoB': '(Ana & Bea)',
                   'ganador': '(Cid & Dan (suplente) 🇨🇱)'})
    _y841 = _e841({'ronda': 'semifinales', 'ladoA': 'Ana', 'ladoB': 'Bea', 'ganador': 'Ana'},
                  {'ronda': 'final', 'ladoA': '🇨🇱)', 'ladoB': 'Ana', 'ganador': '🇨🇱)'})
    _px = {r['rapero']: r['puntos'] for r in _x841['resultados']}
    ok('#841: la pareja entre paréntesis cobra por persona; «Dupla 4» no cobra y se pregunta',
       _px == {'Cid': 5000, 'Dan  🇨🇱': 5000, 'Ana': 3750, 'Bea': 3750}
       and any(a.startswith('SIN NOMBRE: «Dupla 4»') for a in _x841['avisos']), '%s · %s' % (_px, _x841['avisos']))
    ok('… y un nombre sin letras ni números no cobra ni es duelo',
       {r['rapero'] for r in _y841['resultados']} == {'Ana', 'Bea'}
       and any(a.startswith('SIN NOMBRE: «🇨🇱)»') for a in _y841['avisos']),
       '%s' % [(r['rapero'], r['puntos']) for r in _y841['resultados']])
    # ⚠️ y al que pasa solo no se le pregunta al resolvedor: si no está en la Lista, no va a `Pendientes` por esto
    _con593 = {'Oasis', 'Romeo', 'Monet', 'Mco', 'Okam', 'Lvel', 'Mini', 'GHV'}

    def _rf(x):
        x = str(x or '').strip()
        if x and x not in _con593:
            _rf.fallo.add(x)
        return x
    _rf.fallo = set()
    _e593f = procesar([dict(b) for b in _l593], num=593, fecha='08/11', servidor='FFA', participantes=29, tab=t16,
                      mods=mods, resolver=_rf)
    ok('… y el que pasa solo en la nota no queda en `Pendientes` como un nombre desconocido',
       'Solo' not in _e593f['sin_resolver'] and not _e593f['sin_resolver'], '%s' % _e593f['sin_resolver'])
    # y con los mismos filtros que el ganador: el pokemon de ese equipo no cobra ni divide
    _p593k, _ = _pp([dict(b, notas=b['notas'].replace('Okam + GHV', 'Okam + GHV + Poke') + '; Pokemon: Poke')
                     if b.get('notas') else b for b in _l593])
    ok('… y el pokemon del equipo de la nota no cobra ni divide',
       'Poke' not in _p593k and _p593k.get('GHV', {}).get('puntos') == t16['16+']['r32'] // 2,
       '%s · %s' % (_p593k.get('GHV'), _p593k.get('Poke')))
    # ⚠️ y con la ruta del evento pegada al final de cada nota, como la pega el lector cuando la llave es de una cuenta
    #    nueva (`llaves_a_entrada.RUTA_CUENTA_NUEVA`): «…; también pasa: Okam + GHV / Mini / Solo · cuenta nueva, con su
    #    anuncio». Sin cortar en «·» el que pasa solo era «Solo · cuenta nueva» + «con su anuncio», un equipo de dos
    #    fantasmas que cobraba, y Okam y GHV dividían de más
    _ruta = ' · cuenta nueva, con su anuncio'
    _p593r, _ = _pp([dict(b, notas=(b.get('notas') or '') + _ruta) for b in _l593])
    _fant = sorted(k for k in _p593r if '·' in k or 'anuncio' in k or 'cuenta' in k)
    ok('#593 con « · cuenta nueva, con su anuncio» al final de la nota: ningún fantasma, y GHV sigue en la mitad de 625',
       not _fant and _p593r.get('GHV', {}).get('puntos') == t16['16+']['r32'] // 2 and 'Solo' not in _p593r,
       '%s · %s' % (_fant, _p593r.get('GHV')))

    # 👥 LAS PANDILLAS DE LA T1 (01/12/2026). El `&` es un equipo (#703 DUPLAZO, #717, WOF): el campeón se reparte y no
    #    es un duelo. El que siguió con otra grafía no cobra además «ganó y no siguió» (#701, «MOTOR V8» / «EL MOTOR
    #    V8»). Y la misma persona dos veces en un lado se avisa como un alias que choca (#602, «Vilca, Vilca»)
    _am = procesar([{'ronda': 'cuartos', 'ladoA': 'MOTOR V8 & 🇨🇴, Bloody', 'ladoB': 'Makmah, Mathias',
                     'ganador': 'MOTOR V8 & 🇨🇴, Bloody'},
                    {'ronda': 'cuartos', 'ladoA': 'R-flow & Panchok', 'ladoB': 'Nebu & Kixxy', 'ganador': 'R-flow & Panchok'},
                    {'ronda': 'semifinales', 'ladoA': 'EL MOTOR V8 & 🇨🇴, Bloody', 'ladoB': 'R-flow & Panchok',
                     'ganador': 'EL MOTOR V8 & 🇨🇴, Bloody'},
                    {'ronda': 'final', 'ladoA': 'EL MOTOR V8 & 🇨🇴, Bloody', 'ladoB': 'Vilca + Vilca',
                     'ganador': 'EL MOTOR V8 & 🇨🇴, Bloody'}],
                   num=1, fecha='20/10', servidor='SGR', participantes=16, tab=t16, mods=mods, resolver=_yo)
    _pa = {r['rapero']: (r['posicion'], r['puntos']) for r in _am['resultados']}
    ok('👥 `&` reparte (R-flow y Panchok, la mitad de la semi cada uno) y no es duelo; «MOTOR V8» siguió como «EL '
       'MOTOR V8» y no cobra aparte; «Vilca + Vilca» se avisa',
       _pa.get('R-flow') == ('Semifinal', 2625) and _pa.get('Panchok') == ('Semifinal', 2625)
       and _pa.get('Nebu', ('', 0))[1] == 1250 and _pa.get('EL MOTOR V8') == ('Campeón', 5000)
       and 'MOTOR V8' not in _pa and not any(__import__('equipos').es_duelo(d.get('a'), d.get('b'), d.get('ganador')) for d in _am['duelos'])
       and any(a.startswith('MISMO LADO:') and 'pelean en la misma batalla' in a for a in _am['avisos']),
       '%s · %s' % (_pa, [a for a in _am['avisos'] if 'MISMO' in a]))
    # 🏆 quien perdió la semi con un equipo y ganó la final con otro es campeón (GRAND THEFT AUTO, UFLUC, #686, 19/12/2026)
    _gta = procesar([{'ronda': 'semifinales', 'ladoA': 'Mathias + Molusco', 'ladoB': 'Emi + Cinex', 'ganador': 'Mathias + Molusco'},
                     {'ronda': 'final', 'ladoA': 'Mathias + Molusco + Emi', 'ladoB': 'Glock + Cinex', 'ganador': 'Mathias + Molusco + Emi'}],
                    num=1, fecha='22/11', servidor='UFLUC', participantes=16, tab=t16, mods=mods, resolver=_yo)
    _pg = {r['rapero']: (r['posicion'], r['puntos']) for r in _gta['resultados']}
    ok('el que perdió la semi y ganó la final con otro equipo figura Campeón, y cobra su parte de las dos',
       _pg['Emi'][0] == _pg['Molusco'][0] == 'Campeón' and _pg['Cinex'][0] == 'Subcampeón' and _pg['Emi'][1] > _pg['Molusco'][1], '%s' % _pg)

    mal = nonlocal_mal[0]
    print('')
    if mal:
        print('   🔴 %d relación(es) del motor dejaron de valer\n' % mal)
        return mal
    print('   ✅ el motor hace lo que dice: el dúo divide, el walk-in '
          'castiga,\n      y los puestos se ordenan\n')
    return 0


def main():
    if '--tablas' in sys.argv:
        print('\n══ LAS TABLAS DE `Config` ══\n')
        t = tablas()
        puestos = ['campeon', 'subcampeon', 'tercero', 'cuarto', 'semifinal',
                   'cuartos', 'octavos', 'r32']
        print('   %-12s %8s %8s %8s' % ('', '16+', '8-15', '4-7'))
        for p in puestos:
            print('   %-12s %8s %8s %8s'
                  % (p, t['16+'].get(p, '—'), t['8-15'].get(p, '—'),
                     t['4-7'].get(p, '—')))
        m = modificadores()
        print('\n   walk-in  %s' % '  '.join('%d rondas %.0f%%' % (k, v * 100)
                                             for k, v in sorted(m['walkin'].items())))
        print('   revivido %.0f%%   ·   invitado %.0f%%'
              % (m['revivido'] * 100, m['invitado'] * 100))
        # ⚠️ el chequeo que el original no tiene
        for esc, d in t.items():
            prom = (d.get('tercero', 0) + d.get('cuarto', 0)) // 2
            if 'semifinal' in d and d['semifinal'] != prom:
                print('   ⚠️ %s: Semifinal=%d y el promedio da %d'
                      % (esc, d['semifinal'], prom))
        print('')
        return 0

    if '--auto' in sys.argv:
        sys.exit(1 if _self_check() else 0)

    if '--probar' not in sys.argv:
        print(__doc__)
        return 0

    print('\n══ UNA LLAVE DE 16, DE PUNTA A PUNTA ══\n')
    resolver, cuantos = _resolvedor()
    print('   el padrón resuelve %d nombre(s)\n' % cuantos)
    ev = procesar(_llave16(), num=9999, fecha='20/09', servidor='DRA',
                  resolver=resolver)
    print('   escala %s · %d participante(s) · %d con puntos · %d duelo(s)\n'
          % (ev['escala'], ev['participantes'], len(ev['resultados']),
             len(ev['duelos'])))
    print('   %-16s %-12s %8s  %s' % ('rapero', 'puesto', 'puntos', 'notas'))
    for r in ev['resultados']:
        print('   %-16s %-12s %8d  %s'
              % (r['rapero'][:16], r['posicion'], r['puntos'], r['notas']))
    for a in ev['avisos']:
        print('\n   ⚠️ %s' % a)
    print('\n   (no se escribió nada: esto arma el dict, `resultados.guardar()`'
          ' lo sube)\n')
    return 0


if __name__ == '__main__':
    sys.exit(main())
