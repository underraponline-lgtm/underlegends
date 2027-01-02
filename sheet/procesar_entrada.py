# -*- coding: utf-8 -*-
"""DE `Entrada` A `Resultados`, `1v1` Y `Eventos Procesados`. El ciclo cerrado.

    python sheet/procesar_entrada.py            que haria, NO escribe
    python sheet/procesar_entrada.py --aplicar  lo escribe
    python sheet/procesar_entrada.py --aplicar --limpiar   y vacia `Entrada`


Es el reemplazo del menu `🎯 Procesar evento` del Apps Script, del lado de
Python: se pegan las batallas en `Entrada!C:K` y esto hace el resto.

    Entrada  ──leer──>  motor.procesar  ──>  resultados.guardar
                                        └──>  Eventos Procesados
                                        └──>  Config!B27/B28

🔴 POR QUE EXISTE, SI EL MENU YA LO HACIA.

Porque **nunca lo hizo**. El `Log` del Operativo dice `Total entradas 0` y
`logAccion` se llama en cinco puntos de ese flujo, asi que los 348 eventos
de `Eventos Procesados` entraron por otro camino y `Resultados` y `1v1`
—las dos hojas que alimentan `duel_t`, `duel_v`, `DNA` y `DIN`— estan
vacias. Dlx, 20/09: *«todo es automatico, lo del sheet es viejo»*.

⚠️ **TODO ES IDEMPOTENTE, Y NO POR PROLIJIDAD.** Esto escribe en tres
hojas; si se corta en el medio, lo que hay que poder hacer es **volver a
correrlo**. `resultados.guardar()` ya borra las filas viejas de ese numero
antes de poner las nuevas, y aca se hace lo mismo con `Eventos
Procesados` — que es un `append` y duplicaria en el segundo intento.

🔴 **Y ESO NO ALCANZABA, PORQUE EL NUMERO CAMBIABA.** La primera version
sacaba el numero de `Config!B27 + 1`, asi que volver a correr la misma
llave daba **#349 y despues #350**: el mismo evento dos veces, con las
dos hojas «idempotentes» haciendo exactamente lo que se les pidio. Se
encontro corriendolo, no leyendolo. Un evento se identifica por lo mismo
que lo agrupa —**nombre, servidor y fecha**—, y si ya esta en `Eventos
Procesados` se reusa su numero. El contador solo sube con eventos nuevos.

⚠️ **EL ORDEN IMPORTA Y ES AL REVES DE LO QUE PARECE.** Primero las dos
hojas de datos, despues el registro, y **el contador al final**. Al reves,
una corrida cortada deja `Config!B27` diciendo que el evento se proceso
cuando sus filas no estan, y el siguiente arranca en un numero que ya se
uso — que es el unico error de esta cadena que no se arregla volviendo a
correr.

⚠️ **`--limpiar` VA APARTE Y DESPUES DE VERIFICAR.** `limpiarEntrada()`
del original borra la hoja al terminar, y por eso *«el pasado no se
recupera»*: las batallas crudas de los 348 eventos no existen en ningun
lado. Aca la hoja se vacia solo si se pide, solo si la escritura se
verifico leyendo, y **la copia queda impresa** en la corrida.
"""
import io
import json
import os
import re
import sys
from datetime import date

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, SCR)
sys.path.insert(0, BASE)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

import requests                                          # noqa: E402

from escribir import Hoja, token, API, id_operativo      # noqa: E402
import motor                                             # noqa: E402
import resultados as RES                                 # noqa: E402

# ⚠️ LAS BATALLAS EMPIEZAN EN LA COLUMNA C. `Entrada` tiene las
# instrucciones en A y B —«1. Procesa brackets…»— y por eso `Hoja.filas()`
# devuelve 15 filas de texto de ayuda que no son datos. Es `ENT_START_COL`
# de `Code.gs`, que vale 3.
COL_A, COL_Z = 'C', 'K'
CAMPOS = ['evento', 'servidor', 'fecha', 'participantes', 'ronda',
          'ladoA', 'ladoB', 'ganador', 'notas']

CELDA_ULTIMO, CELDA_PROXIMO = 'Config!B27', 'Config!B28'

#: 📬 EL BUZÓN (etapa 3a de sacar el Sheet, 11/11/2026). Las batallas que el lector de llaves —o el recálculo— deja
#: para procesar. Era la hoja `Entrada` del Operativo, compartida por todos, y por eso el 11/11 la #471 y el ciclo de
#: las 6:52 PM se pisaron: el ciclo procesó las filas que había dejado el recálculo hecho en una PC. Y del 07 al 09/11
#: la hoja llegó a 1.233.156 filas y frenó la carga. Un archivo es de la máquina que lo escribe: no se cruzan.
#: ⚠️ `entrada_*.json`: `guardar.sh` no lo commitea y está en `.gitignore` (es lo de esta corrida, no estado).
BUZON = os.path.join(BASE, 'datos', 'entrada_buzon.json')


def clave_batalla(f):
    """La misma batalla dos veces es una: evento, ronda y los dos lados (el ganador puede corregirse en una repostada,
    y esa corrección tiene que poder entrar). En un 5 vidas la misma pareja pelea varias veces: ahí va también la nota,
    que trae el número de batalla (`llaves_a_entrada.filas_vidas()`). Es la clave que usaba la hoja `Entrada`."""
    k = (str(f.get('evento', '')).strip(), str(f.get('ronda', '')).strip().lower(),
         str(f.get('ladoA', '')).strip(), str(f.get('ladoB', '')).strip())
    return k + ((str(f.get('notas', '')).strip(),) if re.match(r'^\d+\s*vidas?$', k[1]) else ())


def _leer_buzon(ruta=None):
    try:
        with io.open(ruta or BUZON, encoding='utf-8') as f:
            d = json.load(f)
        return [x for x in d if isinstance(x, dict)] if isinstance(d, list) else []
    except (OSError, ValueError):
        return []


def dejar_en_buzon(filas, ruta=None):
    """📬 Agrega batallas al buzón, sin repetir las que ya están (`clave_batalla()`). Devuelve cuántas entraron.
    ⚠️ Es la red contra los duelos duplicados que tenía la hoja `Entrada` (el #350 pasó de 7 a 14 duelos el
    23/09/2026): si una corrida no llegó a vaciarlo, la siguiente no vuelve a sumar lo mismo."""
    ruta = ruta or BUZON
    hay = _leer_buzon(ruta)
    ya = {clave_batalla(f) for f in hay}
    nuevas = []
    for f in filas:
        d = {c: f.get(c, '') for c in CAMPOS}
        k = clave_batalla(d)
        if k in ya:
            continue
        ya.add(k)
        nuevas.append(d)
    if nuevas:
        os.makedirs(os.path.dirname(ruta), exist_ok=True)
        with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(hay + nuevas, ensure_ascii=False, indent=1) + '\n')
    return len(nuevas)


def vaciar_buzon(ruta=None):
    """Lo borra y comprueba que no quedó nada. `True` si quedó vacío."""
    ruta = ruta or BUZON
    try:
        os.remove(ruta)
    except FileNotFoundError:
        pass
    return not _leer_buzon(ruta)


def _get(rng):
    """🗄️ Por `escribir._pedir()`, como el `_put()` de abajo (12/11/2026): `Config` vive en datos/ desde la etapa 6b
    de sacar el Sheet, y `_pedir()` la contesta del archivo. Esto pedía `Config!B27` directo a la API —el único
    pedido al Sheet que le quedaba al ciclo (`📡 pedidos al Sheet: 1` en el paso 1)— y comparaba el contador con una
    celda congelada. `_pedir()` también reintenta el 429 (el agujero del 24/09/2026, ver `sheet/reintentar.py`)."""
    from escribir import _pedir
    return _pedir('GET', '/values/%s' % requests.utils.quote(rng)).get('values', [])


def _put(rng, filas):
    """Escribe un rango. Por `_pedir()`: reintenta el 429 en vez de morir."""
    from escribir import _pedir
    _pedir('PUT', '/values/%s?valueInputOption=RAW'
           % requests.utils.quote(rng), json={'values': filas})


def leer_entrada(ruta=None):
    """Las batallas del buzón (`BUZON`), normalizadas como las leía la hoja `Entrada`. `(batallas, ruta)`."""
    out = []
    for f in _leer_buzon(ruta):
        d = {c: ('' if f.get(c) is None else str(f.get(c))).strip() for c in CAMPOS}
        # sin evento no es una batalla: es una fila en blanco o una nota
        if not d['evento'] or not d['ronda']:
            continue
        try:
            d['participantes'] = int(float(d['participantes'] or 0))
        except ValueError:
            d['participantes'] = 0
        out.append(d)
    return out, (ruta or BUZON)


def agrupar(batallas):
    """Por (evento, servidor, fecha), igual que `agruparPorEvento`."""
    evs = {}
    for b in batallas:
        k = (b['evento'], b['servidor'], b['fecha'])
        evs.setdefault(k, []).append(b)
    return evs


def ultimo_numero():
    """El último número de evento usado: el mayor entre `Config!B27` y `datos/t1_contador.json` (etapa 3d: un número
    nunca se reusa, así que manda el que más subió). Ver `espejo_t1.contador()`."""
    v = _get(CELDA_ULTIMO)
    s = str(v[0][0]) if v and v[0] else ''
    d = ''.join(c for c in s if c.isdigit())
    import espejo_t1 as _EJ
    return max(int(d) if d else 0, _EJ.contador())


def numeros_por_evento(h):
    """{(nombre, servidor, fecha): numero} desde `Eventos Procesados`.

    🔴 LA IDENTIDAD DE UN EVENTO NO ES EL CONTADOR. La primera version
    sacaba el numero de `Config!B27` y le sumaba uno, y el docstring de
    arriba prometia que volver a correr era seguro. **No lo era**: medido
    el 20/09/2026, procesar la misma llave dos veces daba #349 y despues
    #350, o sea el mismo evento dos veces con dos numeros. La
    idempotencia de `resultados.guardar()` no alcanzaba porque protege
    contra repetir *un numero*, y el numero cambiaba.

    Lo que identifica un evento es lo mismo que lo agrupa —nombre,
    servidor y fecha, igual que `agruparPorEvento`—, asi que si ya esta
    registrado se **reusa su numero** y todo lo de abajo lo reemplaza.
    """
    out = {}
    for f in h.filas():
        f = list(f) + [''] * 4
        n = str(f[0]).strip()
        if not n.isdigit():
            continue
        out[(str(f[1]).strip(), str(f[2]).strip(), str(f[3]).strip())] = int(n)
    return out


def _no_cuentan():
    """¿Hay algún evento que Dlx marcó «no cuenta» en ✅ Decidir? Se mira en
    el archivo, sin leer el Sheet: casi nunca hay, y la cuota es por minuto."""
    try:
        import decidir as DEC
        return any((v or {}).get('decision') == 'no cuenta'
                   for v in (DEC._decisiones().get('eventos') or {}).values())
    except Exception:                                    # noqa: BLE001
        return False


def sacar_descartados(hproc, ya, aplicar):
    """Los eventos YA CARGADOS que Dlx dijo que no cuentan, fuera de las tres
    hojas y de la llave del hub. `[(num, nombre, sv, fecha)]`.

    🔴 «NO CUENTA» NO SACABA NADA. El lector lo respetaba —no volvía a
    escribir el evento—, pero lo que ya estaba en `Resultados` se quedaba ahí
    para siempre. Daba igual mientras sólo se preguntaba ANTES de cargar; con
    los 5 vidas de #veredictos, que se cargan solos y se confirman después
    (Dlx, 28/09/2026: «A y b»), «No cuenta» tiene que poder deshacer.

    ⚠️ SE BORRAN LAS FILAS, NO LA LLAVE DE DISCORD: si Dlx cambia de idea, con
    sacar la decisión de `datos/decisiones.json` vuelve a entrar sola.
    """
    import decidir as DEC
    fuera = [(n, nom, sv, fe) for (nom, sv, fe), n in sorted(ya.items(), key=lambda x: x[1])
             if DEC.decision_evento(nom, sv, fe) == 'no cuenta']
    # 👯 Y LO QUE DLX DIJO QUE ES OTRO EVENTO CONTADO DOS VECES, POR NÚMERO (`decidir.duplicados_corrida()`): por nombre
    # se llevaría también al bueno si se llaman casi igual (#419 y #421, 07/10/2026)
    por_num = DEC.numeros_a_sacar()
    fuera += [(n, nom, sv, fe) for (nom, sv, fe), n in sorted(ya.items(), key=lambda x: x[1])
              if n in por_num and all(n != f[0] for f in fuera)]
    for n, nom, sv, fe in fuera:
        print('   🗑️ #%d  %s · %s · %s: Dlx dijo que no cuenta%s'
              % (n, nom, sv, fe, '' if aplicar else ' (se sacaría)'))
    if not fuera or not aplicar:
        return fuera
    nums = [n for n, *_r in fuera]
    # ✋ con sus ajustes a mano (`sheet/ajustes_mano.py`): puntos debidos de un evento que no cuenta no se deben
    RES.reescribir(__import__('espejo_t1').hoja('Resultados'), nums, [], sacar_ajustes=True)
    RES.reescribir(__import__('espejo_t1').hoja('1v1'), nums, [])
    RES.reescribir(hproc, nums, [])
    try:
        p = os.path.join(BASE, 'datos', 'llaves_t1.json')
        with io.open(p, encoding='utf-8') as f:
            ll = json.load(f)
        if any(str(n) in ll for n in nums):
            # 🚫 quién estaba en esos eventos: quien jugó sólo ahí se va de la vitrina, y es a propósito. Ver
            # `rankings.salen_por_no_cuenta()`
            DEC.anotar_sacados({f[0]: n for n in nums for f in (ll.get(str(n)) or {}).get('tabla') or [] if f and f[0]})
            for n in nums:
                ll.pop(str(n), None)
            with io.open(p, 'w', encoding='utf-8', newline='\n') as f:
                json.dump(ll, f, ensure_ascii=False, indent=1)
                f.write('\n')
    except (OSError, ValueError) as e:
        print('   ⚠️ no pude sacar la llave del hub (%s)' % str(e)[:60])
    print('   ✅ %d evento(s) fuera de `Resultados`, `1v1` y `Eventos Procesados`' % len(fuera))
    return fuera


#: 🧭 una llave que entra con más días que esto desde que se jugó entra «tarde»
TARDE_DIAS = 3


def rutas_raras(ev, nombre, sv, fecha, batallas, hoy=None, decisiones=None):
    """🧭 Por qué un evento NUEVO entró por un camino poco común, o `[]`. Dlx, 12/10/2026, «3. Dale».

    Los dos errores de ese día fueron eventos que entraron por una vía nueva: DENME MODERADOR LPM, una llave de broma del
    27/09 que entró dos semanas tarde por la respuesta del organizador, y la Fecha Rempalago Vol. 64, de una cuenta
    nueva respaldada por su anuncio, con un formato que el lector no lee. Ninguno falló: se vieron cuando alguien se
    quejó. Esto lo dice el mismo día, en Logs. Pura: la prueba el self-check."""
    import datetime as dt
    out = []
    hoy = hoy or (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=4)).date()
    try:
        d, m = (int(x) for x in str(fecha).split('/')[:2])
        f = dt.date(hoy.year, m, d)
        if f > hoy + dt.timedelta(days=1):
            f = dt.date(hoy.year - 1, m, d)
        if (hoy - f).days > TARDE_DIAS:
            out.append('entró %d días después de jugarse' % (hoy - f).days)
    except ValueError:
        pass
    notas = ' '.join(str(b.get('notas') or '') for b in batallas)
    if 'cuenta nueva, con su anuncio' in notas:
        out.append('la llave es de una cuenta nueva y la respaldó su anuncio')
    if decisiones is None:
        try:
            import decidir as DEC
            decisiones = DEC._decisiones().get('batallas') or {}
            pre = DEC.clave_batalla(DEC.detalle_batalla(nombre, sv, fecha, 'x', ['a', 'b'])).split('|')[:3]
        except Exception:                                # noqa: BLE001
            decisiones, pre = {}, None
    else:
        pre = [nombre, sv, fecha]
    if pre and any(k.split('|')[:3] == pre and 'organizador' in str((v or {}).get('por') or '')
                   for k, v in decisiones.items()):
        out.append('el organizador contestó quién ganó una batalla')
    juntos = [a.split('«')[1].split('»')[0] for a in ev.get('avisos') or [] if a.startswith('JUNTOS:')]
    if juntos:
        out.append('nombres juntos que se separaron: %s' % ', '.join('«%s»' % x for x in juntos[:4]))
    return out


def avisar_rutas(raros):
    """Un mensaje a Logs con los eventos nuevos que entraron por un camino poco común."""
    if not raros:
        return
    lineas = ['🧭 **Entró por un camino poco común — revísalo**:']
    for n, nombre, sv, fecha, por in raros:
        lineas.append('• **#%s %s** (%s, %s): %s' % (n, nombre[:60], sv, fecha, '; '.join(por)))
    lineas.append('Si alguno no tiene que contar, decímelo y sale.')
    try:
        sys.path.insert(0, os.path.join(BASE, 'bot'))
        import alertar
        alertar.normal('\n'.join(lineas)[:1900])
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude avisar en Logs (%s)' % str(e)[:60])


def main():
    aplicar = '--aplicar' in sys.argv
    limpiar = '--limpiar' in sys.argv
    # 🖊️ un solo escritor (etapa 3c): con --aplicar, sólo en GitHub. Ver `espejo_t1.un_escritor()`
    if aplicar:
        import espejo_t1 as _EJ
        _EJ.un_escritor('procesar_entrada.py --aplicar')
    print('\n══ `Entrada` → `Resultados` · `1v1` · `Eventos Procesados` ══\n')

    # 🔴 PRIMERO LO QUE NO CUENTA, aunque `Entrada` esté vacía: un evento que
    # Dlx sacó en ✅ Decidir no vuelve a entrar, así que nada lo va a
    # reprocesar — si no se saca acá, no se saca nunca.
    if _no_cuentan():
        _hp = __import__('espejo_t1').hoja('Eventos Procesados')
        sacar_descartados(_hp, numeros_por_evento(_hp), aplicar)

    batallas, buzon = leer_entrada()
    if not batallas:
        print('   el buzón (%s) no tiene batallas. No hay nada que procesar.\n' % os.path.relpath(buzon, BASE))
        return 0

    evs = agrupar(batallas)
    print('   %d batalla(s) en %d evento(s)\n' % (len(batallas), len(evs)))

    num = ultimo_numero()
    print('   `Config!B27` dice #%d, así que el próximo es #%d\n'
          % (num, num + 1))

    tab, mods = motor.tablas(), motor.modificadores()
    resolver, cuantos = motor._resolvedor()
    print('   el padrón resuelve %d nombre(s)\n' % cuantos)

    hproc = __import__('espejo_t1').hoja('Eventos Procesados')
    ya = numeros_por_evento(hproc)
    planes, tope, sin_resolver, alias_mal, raros = [], num, [], [], []
    # 🔴 EN EL ORDEN EN QUE SE JUGARON, NO EN ORDEN ALFABÉTICO. Era
    # `sorted(evs.items())`: el #354 (CARABOBO, 10:25 PM del 23/09) quedó
    # después del #353 (ELRAP FECHA 6, 2:18 AM del 24/09) porque «E» va
    # antes que «_». Manda el instante de la llave —el ID del mensaje lo
    # trae—, y sin link, el mediodía de su fecha. Ver `llaves_web.orden()`.
    try:
        import llaves_web as LW
        _links = LW.leer(LW.LINKS)
        _cuando = lambda k: LW.orden(LW._primero(_links.get('|'.join(k))),
                                     k[2], k)
    except Exception:                                    # noqa: BLE001
        _cuando = lambda k: (0, k)
    for (nombre, sv, fecha), bs in sorted(evs.items(),
                                          key=lambda kv: _cuando(kv[0])):
        repetido = ya.get((nombre, sv, fecha))
        if repetido is None:
            tope += 1
            n = tope
        else:
            n = repetido
        try:
            ev = motor.procesar(bs, num=n, fecha=fecha, servidor=sv,
                                tab=tab, mods=mods, resolver=resolver)
        except ValueError as e:
            print('   🔴 #%d  %s · %s: %s' % (n, nombre, sv, e))
            if repetido is None:
                tope -= 1
            continue
        ev['nombre'] = nombre
        planes.append(ev)
        # 🧭 lo NUEVO que entró por un camino poco común, a Logs (`rutas_raras()`): una vez por evento, porque un número
        # nuevo se da una sola vez
        if repetido is None:
            _por = rutas_raras(ev, nombre, sv, fecha, bs)
            if _por:
                raros.append((n, nombre, sv, fecha, _por))
                print('          🧭 %s' % '; '.join(_por))
        print('   #%-4d %-28s %-6s %-7s %s  ·  %d con puntos, %d duelo(s)%s'
              % (n, nombre[:28], sv, fecha, ev['escala'],
                 len(ev['resultados']), len(ev['duelos']),
                 '   ← ya estaba, se reemplaza' if repetido else ''))
        for a in ev['avisos']:
            print('          ⚠️ %s' % a)
        # 🔴 EL CHEQUEO DE ANTES NO CHEQUEABA NADA. Hacia
        # `resolver(r['rapero']) != r['rapero']` sobre el nombre **ya
        # resuelto**, o sea que comparaba algo consigo mismo y daba False
        # siempre. Probado: escribir «Konnan» en la final daba un Konnan
        # campeon con 10.000 puntos y cero avisos. Ahora el que avisa es
        # el resolvedor, que es el unico que sabe si encontro o no.
        for n in ev['sin_resolver']:
            cerca = motor.parecidos(n, resolver)
            print('          🔴 «%s» no está en el padrón%s'
                  % (n, '  ¿será %s?' % ', '.join(cerca) if cerca else ''))
        sin_resolver += [(ev['num'], n) for n in ev['sin_resolver']]
        # 🔴 UN ALIAS QUE CHOCA NO PUEDE QUEDAR SÓLO EN UN MENSAJE. Los
        # avisos del motor salían por consola y por `#registros`, y un
        # aviso que se lee una vez y se va es un aviso que se pierde. El de
        # dos lados que son la misma persona pide que alguien decida sobre
        # un alias, así que va a `Pendientes`, como los nombres desconocidos.
        alias_mal += [(ev['num'], a) for a in ev['avisos']
                      if 'pelean en la misma batalla' in a
                      or a.startswith('ESCALA:') or a.startswith('SUMA:') or a.startswith('SIN NOMBRE:')
                      or a.startswith('VIDAS:') or a.startswith('DOBLE:')]

    if alias_mal and aplicar:
        try:
            from pendientes import anotar_varios
            anotar_varios([('Evento dudoso', 'evento #%s' % n, a, '')
                           for n, a in alias_mal])
        except Exception as e:                           # noqa: BLE001
            # como con los desconocidos: la cola no puede tumbar la carga
            print('   ⚠️ no pude anotar el alias en conflicto (%s)' % str(e)[:60])

    if not planes:
        print('\n   nada que escribir.\n')
        return 1

    # 🔴 UN NOMBRE QUE NO ESTA EN EL PADRON NO SE ESCRIBE, SE FRENA.
    #
    # Las llaves las carga una persona a mano —Dlx, 20/09/2026: «mayormente
    # los usuarios pondrán las llaves y anunciarán los eventos
    # manualmente»—, asi que el typo no es un caso raro: **es EL caso**.
    #
    # Y lo que deja no es una fila invalida que alguien vaya a notar: deja
    # un **rapero nuevo** con sus puntos. Probado, escribiendo «Konnan» en
    # la final de una llave de 16: sale un Konnan campeon con 10.000
    # puntos, y de ahi se propaga al ranking, a la tarjeta y al padron. Se
    # descubre cuando alguien pregunta quien es Konnan.
    #
    # ⚠️ Escribir igual se puede, pero hay que **pedirlo** con `--igual`:
    # un nombre nuevo de verdad —alguien que todavia no esta en el
    # padron— existe y tiene que poder entrar. Lo que no puede es pasar
    # de largo.
    # 🔴 UN NOMBRE DESCONOCIDO NO FRENA: VA A `Pendientes` Y LA CORRIDA SIGUE.
    #
    # La version anterior de esto **cortaba** la corrida. Frenar es lo
    # correcto cuando hay alguien mirando la consola, y es exactamente lo
    # que no sirve cuando el que corre es un job: un evento entero se
    # queda sin cargar por una letra, y el error vive en un log que nadie
    # lee.
    #
    # Dlx, 20/09/2026: *«todo deberia ser automatico… lo pendiente esa
    # hoja seria lo unico semi automatico, pero ahi son casos extremos
    # donde requieres que un usuario chequee»*. La hoja `Pendientes` ya
    # existia con la forma exacta —y su lista de tipos **ya tenia**
    # `Nombre desconocido`—, asi que la convencion estaba acordada antes
    # de que yo escribiera nada.
    #
    # ⚠️ La diferencia es entre «el evento no se cargo» y «el evento se
    # cargo y hay un nombre para confirmar».
    if sin_resolver:
        print('\n   ⚠️ %d nombre(s) no están en el padrón. Van a `Pendientes`'
              % len(sin_resolver))
        print('      y el evento se carga igual:')
        lote = []
        for n, nom in sin_resolver:
            cerca = motor.parecidos(nom, resolver)
            print('      #%s  %-16s %s'
                  % (n, nom, '¿será %s?' % ', '.join(cerca) if cerca else ''))
            lote.append(('Nombre desconocido', 'evento #%s' % n, nom,
                         ', '.join(cerca)))
        # 🔴 DE UNA VEZ Y NO UNA POR NOMBRE: 33 nombres eran 66 lecturas y
        # agotaban la cuota. Ver `pendientes.anotar_varios()`.
        if aplicar and lote:
            try:
                from pendientes import anotar_varios
                # ♻️ los que no cobran nada en su evento no llegan a `Resultados`: por ellos no se reabre una cerrada
                cobran = {(str(ev['num']), r['rapero']) for ev in planes for r in ev['resultados']}
                k = anotar_varios(lote, sin_fila={(str(n), nom) for n, nom in sin_resolver} - cobran)
                print('      ✅ %d nueva(s) en `Pendientes` (%d ya estaban)'
                      % (k, len(lote) - k))
            except Exception as e:                       # noqa: BLE001
                # ⚠️ Ni siquiera esto puede tumbar la carga del evento:
                # la cola existe para que el pipeline no se frene.
                print('         ⚠️ no pude anotarlos (%s)' % str(e)[:60])

    # ⚠️ LA COPIA SE IMPRIME SIEMPRE, no solo con --limpiar. Es lo unico
    # que separa esto de `limpiarEntrada()`, que borro el pasado de 348
    # eventos sin dejar rastro.
    cop = os.path.join(BASE, 'datos', 'entrada_%s.json'
                       % date.today().strftime('%Y%m%d'))
    with io.open(cop, 'w', encoding='utf-8') as f:
        f.write(json.dumps(batallas, ensure_ascii=False, indent=1))
    print('\n   las batallas crudas quedaron en %s'
          % os.path.relpath(cop, BASE))

    if not aplicar:
        print('\n   (simulacro: no escribí nada — corré con --aplicar)\n')
        return 0

    # 🔴 TODOS LOS EVENTOS DE UNA VEZ: una lectura y una escritura por
    # hoja. Ver `resultados.reescribir()` — de a uno eran ~8 lecturas por
    # evento y el ciclo murió con un 429 a la mitad del #355.
    cuentas = RES.guardar_varios(planes, dry=False)
    RES.reescribir(hproc, [ev['num'] for ev in planes],
                   [[ev['num'], ev['nombre'], ev['servidor'], ev['fecha'],
                     ev['participantes'], ev['escala'], '✅', '', '', '', '']
                    for ev in planes])
    # 🧭 DESPUÉS DE ESCRIBIR: lo que entró por un camino poco común, a Logs (`rutas_raras()`)
    avisar_rutas(raros)
    for ev in planes:
        n1, n2 = cuentas[ev['num']]
        print('   ✅ #%d  %d en Resultados, %d en 1v1, 1 en Eventos Procesados'
              % (ev['num'], n1, n2))
        # 🔴 Y SE AVISA EN DISCORD. Dlx, 22/09/2026: *«¿como se que el bot
        # escaneo algo? Puedes agregar un mensaje diciendo q detecto el
        # evento de X servidor?»* — preguntado justo cuando el evento
        # **si** se habia cargado y lo unico que lo decia era el log de un
        # job de GitHub. Desde afuera, un lector roto y uno que anda dan
        # la misma pantalla.
        #
        # ⚠️ DESPUES DE ESCRIBIR Y ENVUELTO: el evento ya esta en el
        # Sheet, asi que si Discord no contesta lo unico que se pierde es
        # el aviso. `avisar.mandar()` no levanta, pero el import si puede.
        #
        # ⚠️ Y SOLO CON `--aplicar`, que es donde estamos: un simulacro no
        # puede mandar un mensaje diciendo que cargo algo.
        try:
            sys.path.insert(0, os.path.join(BASE, 'bot'))
            import avisar as AV
            from equipos import es_equipo
            lados = set()
            for b in ev.get('duelos') or ():
                for x in (b.get('a'), b.get('b')):
                    if x and es_equipo(x):
                        lados.add(str(x))
            dudas = ['«%s» no está en el padrón' % n
                     for n in ev.get('sin_resolver') or ()]
            dudas += list(ev.get('avisos') or ())
            AV.evento(ev, n1, n2, dudas, len(lados))
        except Exception as e:                           # noqa: BLE001
            print('      (no pude avisar en Discord: %s)' % str(e)[:60])

    # ⚠️ EL CONTADOR AL FINAL, Y SOLO SI SUBIO. Reprocesar un evento que ya
    # estaba no inventa un numero nuevo, asi que tampoco mueve el contador.
    if tope > num:
        _put(CELDA_ULTIMO, [['#%d' % tope]])
        _put(CELDA_PROXIMO, [['#%d' % (tope + 1)]])
        # 🔢 y en datos/ (etapa 3d): ver `espejo_t1.contador()`
        import espejo_t1 as _EJ
        _EJ.guardar_contador(tope)
        print('   ✅ `Config` y datos/t1_contador.json: último #%d · próximo #%d' % (tope, tope + 1))
    else:
        print('   (el contador no se mueve: no hubo eventos nuevos)')

    # 🔑 Y LA LLAVE QUEDA GUARDADA PARA EL HUB —«Ver llaves» de «Lo que
    # pasó»—, recién ahora que las tres hojas y el contador quedaron.
    # Ver `sheet/llaves_web.py`. Como el aviso de Discord, no puede
    # tumbar la carga: si falla, lo único que se pierde es el botón.
    try:
        import llaves_web
        k = llaves_web.guardar(planes)
        print('   ✅ `datos/llaves_t1.json`: %d llave(s) nueva(s) o cambiada(s)'
              % k)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude guardar las llaves para el hub (%s)' % str(e)[:60])

    if not limpiar:
        print('\n   (el buzón queda como está — `--limpiar` lo vacía)\n')
        return 0

    # 🔴 SE COMPRUEBA ANTES DE BORRAR EL ÚNICO ORIGINAL: que `Resultados` tenga cada evento de esta tanda. Lo dice
    # `datos/t1_resultados.json`, que `resultados.reescribir()` acaba de dejar junto con el Sheet (`espejo_t1`): no
    # hace falta otra lectura. (Era «la hoja tiene alguna fila», que daba bien aunque faltara justo lo de ahora.)
    # ⚠️ Vaciar es seguro por lo mismo de siempre: la copia cruda queda en `datos/entrada_<fecha>.json` y la fuente de
    # verdad es el mensaje de Discord, que se vuelve a leer cada vuelta.
    import espejo_t1 as _EJ
    _nums = {str(ev['num']) for ev in planes}
    puestas = {_EJ.visible(f[0]) for f in _EJ.crudas('Resultados') if f} & _nums
    if puestas != _nums:
        print('\n   🔴 `Resultados` no tiene %s: NO vacío el buzón.\n'
              % ', '.join('#' + n for n in sorted(_nums - puestas)))
        return 1
    if not vaciar_buzon():
        print('   🔴 el buzón NO quedó vacío. La copia está en %s\n' % os.path.relpath(cop, BASE))
        return 1
    print('   ✅ el buzón quedó vacío (la copia está en %s)\n' % os.path.relpath(cop, BASE))
    return 0


def _self_check():
    """`rutas_raras()`, con los dos casos del 12/10/2026 y uno normal."""
    import datetime as dt
    hoy, mal = dt.date(2026, 10, 12), 0
    ev = {'avisos': ['JUNTOS: «Plink BNA Six JJ» son Guess + BNA + Six + JJ (un equipo escrito sin «+»)']}
    dec = {'x|URBF|27/09|final|a|b': {'por': 'el organizador, con el menú (<@1>)'}}
    casos = [
        ('una llave de hace dos semanas, con la respuesta del organizador (DENME MODERADOR LPM)',
         rutas_raras({}, 'x', 'URBF', '27/09', [], hoy, dec)
         == ['entró 15 días después de jugarse', 'el organizador contestó quién ganó una batalla']),
        ('la cuenta nueva con su anuncio, y los nombres juntos (Fecha Rempalago Vol. 64)',
         len(rutas_raras(ev, 'y', 'FFA', '11/10', [{'notas': 'batalla 3 · cuenta nueva, con su anuncio'}], hoy, {}))
         == 2),
        ('un evento de ayer, de una cuenta conocida: nada', rutas_raras({}, 'z', 'FFA', '11/10', [], hoy, {}) == []),
        ('el 31/12 visto el 02/01 es de hace dos días, no del año que viene',
         rutas_raras({}, 'z', 'FFA', '31/12', [], dt.date(2027, 1, 2), {}) == []),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    print('\n  %s\n' % ('todo ok' if not mal else '🔴 %d problema(s)' % mal))
    return 1 if mal else 0


if __name__ == '__main__':
    if '--auto' in sys.argv:
        sys.exit(_self_check())
    sys.exit(main())
