# -*- coding: utf-8 -*-
"""MOST WANTED, SOLO: quién es buscado, quién lo cazó y quién sobrevivió.

    python bot/most_wanted.py            el período de ahora, sin escribir nada
    python bot/most_wanted.py --aplicar  escribe datos/mw.json (lo hace el ciclo, paso 2b)
    python bot/most_wanted.py --auto     el self-check, sin red ni archivos

Dlx, 27/09/2026, sobre la pre-temporada: *«seleccionar a varias personas…
para que sean cazadas y que cualquiera pueda cazarlas. Esto en cualquier
evento de cualquier servidor que es parte de la Liga Global… es muy
importante que las llaves lo detecten»*. Y para probarlo ya: *«podríamos
empezar ahora para ver, pero sería a diario porque no tenemos mucho tiempo
en esta fase de prueba»*. Y la prueba termina el 4 de octubre: *«the period
ends in october 4… like the periodo de prueba»*. Por eso el período es de
**un día** hasta el arranque de la temporada y de **una semana** desde ahí,
solo: ver `tipo_de()`, que lee la fecha de `comun/temporada.py`.

LO QUE DECIDIÓ DLX (ver la memoria `most-wanted-diseno`)
---------------------------------------------------------
- De 10 a 15 buscados por período, **cada uno con una categoría**, y
  gente distinta cada vez: nadie repite el período siguiente.
- **Nada de inactivos.**
- La recompensa **sube mientras juega sin que lo cacen**, y **vence**.
- **Sobrevivir pide jugar**; si no, «se escondió» y no gana nada.
- **Paga más al cazador que viene de abajo.**
- En triples y por equipos, **se reparte entre los cazadores**.
- **MW suma a la Temporada, nunca al Competitivo.**
- ❌ ni «el cazador queda buscado» ni pagar doble en DRA.
- **Los fuera de concurso no son buscados** (cazar, sí): ver `elegir()`.

⚠️ LOS NÚMEROS SON DE PRUEBA Y VIVEN TODOS ACÁ ARRIBA. Dlx va a recalcular y
balancear los puntos de todo al final: cambiar uno es cambiar una línea.

⚠️ SE RECALCULA ENTERO EN CADA CORRIDA, desde las llaves procesadas. Lo
único que se guarda es QUIÉNES son los buscados del período (se eligen una
vez, al arrancar) y la foto de los puestos para «El Sigiloso». Así una llave
que se procesa tarde, o se corrige, cambia la caza sin dejar nada viejo.
"""
import datetime as dt
import hashlib
import io
import json
import os
import random
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
from siglas import sigla  # noqa: E402  la sigla que se lee (SNK, URB)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

SALIDA = os.path.join(BASE, 'datos', 'mw.json')

# ── los números, todos acá ───────────────────────────────────────────────
#: el tipo de período no se escribe acá: 'dia' en la fase de prueba y
#: 'semana' desde el arranque de la temporada. Ver `tipo_de()`.
#: el período arranca a esta hora del este: la primera corrida después de
#: la madrugada (de 3 a 11 AM ET no corre el ciclo)
ARRANCA_H = 11
#: cuántos buscados por período. Dlx, 27/09/2026: *«de momento, como es
#: diario, que sean 3… y que cuando sea por semana que sean 9»*
#: 🔑 12 POR SEMANA (Dlx, 08/10/2026: *«pon 12 personas como most wanted cada semana»*). Eran 9
#: 🔑 15 POR SEMANA desde la semana del 19/10/2026 (Dlx: *«en vez que sean 12 buscados sean 15»*). La Guía lo lee de
#: acá (`subir_web._guia()`, `mw`): no se escribe en ningún texto
#: 🔑 16 POR SEMANA desde la semana del lunes 07/12/2026 (Dlx, 06/12: «en el próximo lunes agrega un MW más»). El de
#: más va al nivel C, el del medio-bajo: es donde hay más categorías
CUANTOS = {'dia': 3, 'semana': 16}
#: cómo se reparten entre los niveles de categoría. ⚠️ Sin esto, con tres
#: lugares salían SIEMPRE El Rey, El Imparable y El Verdugo —las tres
#: primeras de la lista—: el Rey es casi imposible de cazar y los demás
#: nunca aparecían. Uno de cada nivel: un pez gordo, uno del medio y uno al
#: alcance de cualquiera. Dentro de cada nivel la categoría sale sorteada.
#: Con 12, la misma proporción que con 9 (2-3-3-1): más peces gordos y más al alcance de cualquiera.
#: Con 15 (3-5-4-3), los tres de más van al medio y abajo: arriba hay sólo dos categorías (El Rey y El Imparable), y
#: lo que un nivel no llena lo completa El Comodín igual
CUPOS = {'dia': (('A', 1), ('B', 1), ('CD', 1)),
         'semana': (('A', 3), ('B', 5), ('C', 5), ('D', 3))}
#: 🔑 DESDE CUÁNDO ES SEMANAL, en una temporada sin corte (`comun/temporada.SIN_CORTE`). Dlx, 08/10/2026: la T1
#: arranca el 22/09 sin reset, y el Most Wanted pasa a ser de 12 por semana. Las semanas van de lunes a lunes a las
#: 11 AM ET: la primera entera es la del lunes 12/10, y hasta ahí siguen los diarios. El último día termina justo
#: donde empieza la semana, así que no hay hueco ni se pisan
SEMANAL_DESDE = '2026-10-12T15:00:00+00:00'
#: la recompensa base de cada nivel de categoría. La pre-temporada pagaba
#: de 5.000 a 20.000 (Dlx, 27/09/2026)
BASE_NIVEL = {'A': 8000, 'B': 6000, 'C': 5000, 'D': 4000}
#: por el puesto del buscado (por mérito, `o`): (hasta, multiplicador)
POR_NIVEL = ((10, 1.5), (30, 1.2))
#: cuánto sube por cada evento que juega sin que lo cacen, y el tope
SUBE, TOPE_SUBE = 0.20, 2.0
#: cuánto más cobra el cazador por cada puesto que está debajo, y el tope
POR_PUESTO, TOPE_PUESTO = 0.02, 2.0
#: la recompensa queda entre estos dos
RANGO = (5000, 20000)
#: redondeo de lo que se cobra
REDONDEO = 250
#: para sobrevivir: eventos jugados y hasta qué fase llegó en alguno
SOBREVIVIR = {'dia': 1, 'semana': 3}
FASE_MINIMA = 'Cuartos'
FASE_MINIMA_REY = 'Semifinal'
#: lo que se lleva el que sobrevive, sobre su recompensa final
PAGA_SOBREVIVIR = 0.5
#: lo que además se cobra en Puntos de Tienda, sobre lo cobrado (cazando o
#: sobreviviendo). Dlx, 28/09/2026: *«b»* —12.000 de Temporada y 1.200 de
#: Tienda—, porque todos arrancan con 5.000 y una caza entera los pasaría
#: del doble. Lo manda a la billetera `bot/precios.py` (paso 2b4)
TIENDA = 0.10
#: para poder ser buscado: eventos en los últimos días
ACTIVO = {'dia': (2, 7), 'semana': (2, 14)}
#: un evento con menos gente no cuenta para cazar
MIN_PARTICIPANTES = 8
#: El Muro: al menos 8 duelos y esta parte ganada. Sin piso, el primer día
#: salió un Muro con 4 de 8 — la mitad no es una pared
MURO_MIN = 0.6
#: 🌙 cuánto después del cierre de la temporada se siguen leyendo las llaves de la última noche. Ver `correr()`
TARDE = dt.timedelta(days=3)
#: cuántos períodos viejos se guardan (el perfil y los títulos salen de acá)
HISTORIAL = 400

#: 🎲 MÁS AL AZAR (Dlx, 06/12/2026: «asegúrate que sea más aleatorio»). Hasta ese día cada categoría ponía SIEMPRE al
#: primero de su lista —el de más racha, el de más podios, el de más eventos— y salían los mismos de siempre. Ahora se
#: sortea entre los `TOP_AZAR` primeros que estén libres. El motivo sigue siendo verdad (el cuarto de más podios también
#: tiene sus podios). El Rey y El Dueño de Casa no: son «el #1» y «el mejor de su servidor» por definición
TOP_AZAR = 4
AZAR = ('imparable', 'verdugo', 'coleccionista', 'muro', 'oscuro', 'sigiloso', 'fantasma', 'viajero', 'veterano', 'novato')

#: 🎯 LAS CONDICIONES (Dlx, 06/12/2026: «quizás algunos con condiciones para que cuenten también… hagámoslo más
#: interactivo y divertido»). Algunos buscados sólo caen si se cumple algo: si pierde sin que se cumpla, se salva y su
#: cabeza sigue subiendo. Como cuesta más, vale más (`mult`). `(id, cuándo cuenta, mult, qué necesita del buscado)`
CONDICIONES = [
    ('final', 'sólo cae en una final o una semifinal', 1.5, ''),
    ('uno', 'sólo cae en un 1 contra 1', 1.2, ''),
    ('fuera', 'sólo cae fuera de su servidor', 1.3, 'sv'),
    ('casa', 'sólo cae en su propio servidor', 1.3, 'sv'),
    ('extranjero', 'sólo lo caza alguien de otro país', 1.2, 'cc'),
    ('paisano', 'sólo lo caza alguien de su país', 1.3, 'cc'),
    ('abajo', 'sólo lo caza alguien fuera del top 30', 1.5, ''),
]
COND = {c[0]: c for c in CONDICIONES}
#: cuántos buscados llevan condición en cada período: uno de cada tres, más o menos
CON_CONDICION = {'dia': 1, 'semana': 5}
#: «fuera del top 30» de la condición `abajo`
TOP_ABAJO = 30

#: el orden de las fases, de mejor a peor, como las escribe `tabla`
FASES = ['Campeón', 'Subcampeón', 'Tercero', 'Cuarto', 'Semifinal', 'Cuartos',
         'Octavos', 'Dieciseisavos', 'R32', 'R64']
PODIO = ('Campeón', 'Subcampeón', 'Tercero')

#: las categorías: (id, nombre, nivel). El orden es la prioridad al elegir.
CATEGORIAS = [
    ('rey', 'El Rey', 'A'),
    ('imparable', 'El Imparable', 'A'),
    ('verdugo', 'El Verdugo', 'B'),
    ('coleccionista', 'El Coleccionista', 'B'),
    ('muro', 'El Muro', 'B'),
    ('dueno', 'El Dueño de Casa', 'B'),
    ('oscuro', 'El Oscuro', 'C'),
    ('sigiloso', 'El Sigiloso', 'C'),
    ('fantasma', 'El Fantasma', 'C'),
    ('viajero', 'El Viajero', 'C'),
    ('veterano', 'El Veterano', 'C'),
    ('novato', 'El Novato', 'D'),
    ('comodin', 'El Comodín', 'D'),
    # 🔑 LO VOTA LA GENTE en la página (bot/encuestas.py). No entra en el
    # sorteo de categorías: si hay ganador va primero y ocupa un lugar de
    # su nivel, así los buscados siguen siendo 3 por día y 9 por semana
    ('elegido', 'El Elegido', 'B'),
]
NOMBRE = {c: n for c, n, _t in CATEGORIAS}
NIVEL = {c: t for c, _n, t in CATEGORIAS}

ET = None


def _et():
    global ET
    if ET is None:
        try:
            import zoneinfo
            ET = zoneinfo.ZoneInfo('America/New_York')
        except Exception:                                # noqa: BLE001
            ET = dt.timezone(dt.timedelta(hours=-4))
    return ET


def _iso(t):
    return t.astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def _de_iso(s):
    return dt.datetime.fromisoformat(str(s).replace('Z', '+00:00'))


def _arranque():
    """Cuándo arranca la temporada —las 00:00 ET de su primer día—, en UTC, o
    `None` si no tiene fecha. Sale de `comun/temporada.py`: un solo lugar.

    🔑 ES CUANDO TERMINA LA PRUEBA, y el Most Wanted diario con ella. Dlx,
    27/09/2026: *«the period ends in october 4… like the periodo de
    prueba»*.

    ⚠️ Y NO A LAS 11 AM DEL 5: a las 00:00 el paso 0 del ciclo archiva las
    llaves de la prueba. Un día de Most Wanted que siguiera abierto después
    se recalcularía sin ellas y cerraría con todos «escondidos».
    """
    from comun.temporada import arranque
    a = arranque()
    return dt.datetime.fromisoformat(a) if a else None


def _primera_semana():
    """Cuándo sale el primer Most Wanted de la temporada: el lunes a las 11 AM
    ET después de su primera semana entera. Para la T1, el lunes 12/10.

    🔑 Dlx, 27/09/2026, a «arranca el lunes 12/10, con la primera semana de
    la T1»: *«sí»*. Con todo en cero no hay a quién buscar —pide dos
    eventos—: la primera semana es la que dice quiénes son.
    """
    a = _arranque()
    if not a:
        return None
    d = a.astimezone(_et()).date() + dt.timedelta(days=7)
    d += dt.timedelta(days=(7 - d.weekday()) % 7)              # el lunes
    return dt.datetime(d.year, d.month, d.day, ARRANCA_H, tzinfo=_et()).astimezone(dt.timezone.utc)


def _espera(ahora=None):
    """Entre el arranque y el primer Most Wanted: cuándo sale. Si no, `None`."""
    a, p = _arranque(), _primera_semana()
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    return p if a and a <= ahora < p else None


def tipo_de(ahora=None):
    """`'dia'` en la fase de prueba, `'semana'` desde el arranque de la temporada (o desde `SEMANAL_DESDE`, si la
    temporada no corta)."""
    a = _arranque()
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    if not a:
        return 'semana' if ahora >= dt.datetime.fromisoformat(SEMANAL_DESDE) else 'dia'
    return 'semana' if ahora >= a else 'dia'


def temporada_de(ahora=None):
    """De qué temporada es un período: `'prueba'` o la temporada (`'t1'`).

    🔴 LO DE LA PRUEBA NO CUENTA EN LA TEMPORADA. Dlx, 25/09/2026: lo jugado
    en la fase de prueba *«se borra»*. Los períodos quedan en el historial,
    pero la tabla de cazadores y el perfil cuentan sólo los de la temporada
    del período de ahora.
    """
    from comun.temporada import ACTUAL
    a = _arranque()
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    return ACTUAL if a and ahora >= a else 'prueba'


def _descanso(ahora=None):
    """🌙 ¿Es pretemporada? Entonces no hay buscados, ni lista nueva, ni voto de El Elegido (Dlx, 25/12/2026). Sale de
    `comun/temporada.descanso()`: vuelve solo con la temporada que sigue."""
    from comun.temporada import descanso
    return descanso(_iso(ahora or dt.datetime.now(dt.timezone.utc)))


def _cierre():
    """🏁 El cierre de la temporada, en UTC, o `None`: ver `comun/temporada.fin()`."""
    from comun.temporada import fin
    f = fin()
    return dt.datetime.fromisoformat(f) if f else None


def periodo(ahora=None, tipo=None):
    """`(id, inicio, fin)` del período que contiene a `ahora`, en UTC.

    Un día va de las 11 AM ET a las 11 AM ET del día siguiente; una semana,
    de lunes a lunes a la misma hora. La hora del este de verdad, con el
    cambio de horario: 11 AM es 11 AM en octubre y en diciembre. Y el último
    día de prueba termina con la prueba: ver `_arranque()`.

    🏁 Y LA ÚLTIMA SEMANA TERMINA CON LA TEMPORADA (Dlx, 25/12/2026: «va a cerrar temprano el Most Wanted»): la del
    28/12/2026 cierra el 31 a medianoche, no el lunes 4/1. Así quien sobrevive cobra adentro de la T1.
    """
    tipo = tipo or tipo_de(ahora)
    ahora = (ahora or dt.datetime.now(dt.timezone.utc)).astimezone(_et())
    ini = ahora.replace(hour=ARRANCA_H, minute=0, second=0, microsecond=0)
    if ahora < ini:
        ini -= dt.timedelta(days=1)
    # ⚠️ la suma es de reloj de pared (así funciona `zoneinfo`): cruzando el
    # cambio de horario, el fin sigue siendo a las 11 AM ET
    if tipo == 'semana':
        ini -= dt.timedelta(days=ini.weekday())
        fin = ini + dt.timedelta(days=7)
    else:
        fin = ini + dt.timedelta(days=1)
    ini_u, fin_u = ini.astimezone(dt.timezone.utc), fin.astimezone(dt.timezone.utc)
    a = _arranque()
    if a and ini_u < a < fin_u:
        fin_u = a
    c = _cierre()
    if c and ini_u < c < fin_u:
        fin_u = c
    return ini.strftime('%Y-%m-%d'), ini_u, fin_u


def siguiente(ahora=None):
    """El período cuyo Elegido se vota ahora: `(id, inicio, fin, tipo)`, o `None`.

    Es el que sigue al de ahora; en la espera de la primera semana de la
    temporada, esa primera semana. ⚠️ EL ÚLTIMO DÍA DE LA PRUEBA NO SE VOTA:
    lo que sigue es de la temporada, y lo de la prueba no pasa (Dlx,
    25/09/2026: *«se borra»*). Se vota desde el arranque. 🏁 Y en la última
    semana de la temporada tampoco: después no hay lista hasta la que sigue.
    """
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    if _descanso(ahora):
        return None
    esp = _espera(ahora)
    if esp:
        pid, ini, fin = periodo(esp, 'semana')
        return pid, ini, fin, 'semana'
    _pid, _ini, fin = periodo(ahora)
    c = _cierre()
    if c and fin >= c:
        return None
    a = _arranque()
    if a and ahora < a <= fin:
        return None
    tipo = tipo_de(fin)
    pid, ini, fin2 = periodo(fin, tipo)
    return pid, ini, fin2, tipo


def candidatos(ahora=None, datos=None, actual=None):
    """`(siguiente(), [rapero])`: a quién se puede votar para El Elegido, o `None`.

    Con lo jugado hasta ahora, la misma regla que la elección
    (`_activos()`), y sin los buscados de ahora: nadie repite el período
    siguiente. En orden de puesto. `datos` es `cargar_todo()` y `actual` el
    período de `datos/mw.json`, para no leerlos dos veces.
    """
    sig = siguiente(ahora)
    if not sig:
        return None
    _pid, ini, _fin, tipo = sig
    pool, evs, R = datos or cargar_todo()
    st = _stats(pool, evs, R, ini, 7 if tipo == 'semana' else 1)
    act = (leer().get('actual') or {}) if actual is None else actual
    excluir = [b['n'] for b in act.get('buscados') or []] \
        if act.get('temporada', 'prueba') == temporada_de(ini) else []
    acts = _activos(st, ini, tipo, excluir)
    return sig, sorted(acts, key=lambda r: (st[r]['p'].get('o') or st[r]['p'].get('pos') or 9999, r))


def _redondear(x):
    return int(round(x / REDONDEO) * REDONDEO)


def _fase(p):
    return FASES.index(p) if p in FASES else len(FASES)


# ── quién es quién en una llave ──────────────────────────────────────────
class Resolver:
    """Un nombre de llave -> la fila del pool, con los alias y las banderas.

    ⚠️ LA MISMA REGLA QUE EL PERFIL (`subir_web._perfiles().de()`): la
    normalización del padrón, los alias de `datos/akas.json` y, si el nombre
    es de dos personas (Volk 🇲🇽 y volk 🇨🇴), decide la bandera.
    """

    def __init__(self, pool, alias=None):
        import construir_padron as _PAD
        self.norm = _PAD.norm
        self.alias = {self.norm(a): r for a, r in (alias or {}).items()}
        self.por = {}
        for p in pool:
            if p.get('raw'):
                self.por.setdefault(self.norm(p['raw']), []).append(p)

    @staticmethod
    def _banderas(s):
        out, par = [], ''
        for ch in str(s or ''):
            c = ord(ch)
            if 0x1F1E6 <= c <= 0x1F1FF:
                par += chr(c - 0x1F1E6 + 97)
                if len(par) == 2:
                    out.append(par)
                    par = ''
        return out

    def quien(self, nombre):
        n = self.norm(nombre or '')
        if not n:
            return None
        if n in self.alias:
            n = self.norm(self.alias[n])
        c = self.por.get(n) or []
        if len(c) == 1:
            return c[0]
        ccs = self._banderas(nombre)
        m = [p for p in c if (p.get('cc') or '').lower() in ccs]
        return m[0] if len(m) == 1 else None

    def lado(self, texto):
        """Las personas de un lado de una batalla (un equipo va con comas)."""
        out = []
        for m in str(texto or '').split(','):
            p = self.quien(m.strip())
            if p:
                out.append(p['raw'])
        return out


# ── los eventos, ya masticados ───────────────────────────────────────────
def eventos(regs, inst, R):
    """Los eventos procesados en orden, con quién jugó, cómo le fue y cada batalla.

    `[{n, t, nombre, sv, part, fase:{raw: puesto}, rondas:[[(lados, ganadores, nota)]]}]`
    """
    out = []
    for n, r in regs.items():
        if not str(n).isdigit():
            continue
        ms = inst.get(int(n))
        if not ms:
            continue
        fase = {}
        for t in r.get('tabla') or []:
            if t and t[0]:
                p = R.quien(t[0])
                if p:
                    fase[p['raw']] = t[1]
        rondas = []
        for Rr in r.get('rondas') or []:
            if Rr.get('r') == 'Tercer puesto':
                continue
            bs = []
            for b in Rr.get('b') or []:
                lados = [R.lado(s) for s in (b[0] if b else [])]
                gan = set(R.lado(b[1])) if len(b) > 1 and b[1] else set()
                bs.append((lados, gan, (b[2] if len(b) > 2 else '') or ''))
            rondas.append(bs)
        out.append({'n': int(n), 't': dt.datetime.fromtimestamp(ms / 1000, dt.timezone.utc),
                    'nombre': (r.get('nombre') or '').strip('_*~ '), 'sv': r.get('sv') or '',
                    'part': int(r.get('participantes') or 0), 'fase': fase, 'rondas': rondas})
    out.sort(key=lambda e: (e['t'], e['n']))
    return out


def _jugo(ev, raw):
    return raw in ev['fase'] or any(raw in sum(l, []) for bs in ev['rondas'] for l, _g, _n in bs)


def derrota(ev, raw):
    """Como `primera_derrota()`, con dónde fue: `{'caz': [cazadores], 'ronda': i, 'rondas': n, 'lados': k,
    'por_lado': m}`, o `None`. Para las condiciones (`cumple()`)."""
    caz = primera_derrota(ev, raw)
    if caz is None:
        return None
    rs = ev['rondas']
    # la ronda donde cayó es la última en la que aparece (después de perder, no vuelve a salir)
    ultimo = (0, 2, 1)
    for i, bs in enumerate(rs):
        for lados, _g, _n in bs:
            if any(raw in lado for lado in lados):
                ultimo = (i, len(lados), max([len(l) for l in lados] or [1]))
    i, k, m = ultimo
    return {'caz': caz, 'ronda': i, 'rondas': len(rs), 'lados': k, 'por_lado': m}


def primera_derrota(ev, raw):
    """La primera batalla que `raw` perdió en el evento: `[cazadores]`, o `None`.

    `[]` quiere decir que quedó afuera sin que nadie le ganara (una triple
    donde no pasa nadie): perdió, pero no hay a quién pagarle.

    🔑 QUIÉN LO CAZÓ (Dlx, 27/09/2026: «el punto se reparte entre los
    cazadores, o sea el equipo»): en un uno contra uno, el que ganó; por
    equipos, los del equipo que ganó; en una triple, los que pasaron a la
    ronda siguiente —la llave anota un solo ganador aunque pasen dos, así
    que el segundo se reconoce porque aparece después—.
    """
    rs = ev['rondas']
    for i, bs in enumerate(rs):
        despues = set()
        if i + 1 < len(rs):
            for l2, _g2, _n2 in rs[i + 1]:
                for lado in l2:
                    despues.update(lado)
        for lados, gan, _nota in bs:
            mio = [lado for lado in lados if raw in lado]
            if not mio:
                continue
            if raw in gan or (raw in despues):
                break          # ganó esta: pasa a la ronda siguiente
            if 'pasan 0' in _nota:
                return []      # no pasó nadie: cayó, pero no hay a quién pagarle
            if not gan and not despues:
                break          # sin resultado anotado (una final a medias): no se sabe
            otros = [lado for lado in lados if raw not in lado]
            if len(lados) == 2:
                caz = [p for lado in otros for p in lado if (p in gan or not gan)]
            else:
                caz = [p for lado in otros for p in lado
                       if (p in despues if despues else p in gan)]
            return sorted(set(caz))
    return None


# ── el período: elegir, cazar y cerrar ───────────────────────────────────
def _nivel(o):
    for hasta, m in POR_NIVEL:
        if o and o <= hasta:
            return m
    return 1.0


def valor(b, sin_caer):
    """La recompensa de un buscado después de `sin_caer` eventos sin que lo cacen."""
    v = b['base'] * min(1 + SUBE * sin_caer, TOPE_SUBE)
    return _redondear(max(RANGO[0], min(RANGO[1], v)))


def cobro(valor_, n_cazadores, o_cazador, o_buscado):
    """Lo que cobra UN cazador: su parte, por lo de abajo que venía."""
    dif = (o_cazador or 0) - (o_buscado or 0) if o_cazador and o_buscado else 0
    m = min(1 + POR_PUESTO * max(dif, 0), TOPE_PUESTO)
    return _redondear(min(RANGO[1], valor_ / max(1, n_cazadores) * m))


def cazar(buscados, evs, inicio, fin, pool_o, pool_cc=None):
    """Recorre los eventos del período y deja a cada buscado con su estado. 🎯 Con condición (`cond`), una derrota que
    no la cumple no lo caza: se salva (`salvo`, cuántas veces) y su cabeza sigue subiendo."""
    for b in buscados:
        b.update({'estado': 'suelto', 'ev': 0, 'fase': '', 'valor': valor(b, 0)})
        b.pop('caza', None)
        b.pop('paga', None)
        b.pop('salvo', None)
        sin_caer = 0
        for ev in evs:
            if not (inicio <= ev['t'] < fin) or ev['part'] < MIN_PARTICIPANTES:
                continue
            if not _jugo(ev, b['n']):
                continue
            b['ev'] += 1
            f = ev['fase'].get(b['n'], '')
            if f and (not b['fase'] or _fase(f) < _fase(b['fase'])):
                b['fase'] = f
            d = derrota(ev, b['n']) if b.get('cond') else None
            caz = primera_derrota(ev, b['n'])
            if caz and b.get('cond'):
                caz = cumple(b, ev, d, caz, pool_o, pool_cc)
                if not caz:
                    b['salvo'] = (b.get('salvo') or 0) + 1      # perdió, pero la condición lo salvó
            if caz:
                v = valor(b, sin_caer)
                b['valor'] = v
                b['estado'] = 'cazado'
                b['caza'] = {'n': ev['n'], 'evento': ev['nombre'], 'sv': ev['sv'], 't': _iso(ev['t']),
                             'por': [{'n': c, 'cobra': cobro(v, len(caz), pool_o.get(c), b.get('o'))}
                                     for c in caz]}
                break
            sin_caer += 1
            b['valor'] = valor(b, sin_caer)
    return buscados


def cerrar(buscados, tipo=None):
    """El domingo (o a las 11 del día siguiente): cazado, sobrevivió o se escondió."""
    tipo = tipo or tipo_de()
    pide = SOBREVIVIR.get(tipo, 1)
    for b in buscados:
        if b['estado'] == 'cazado':
            continue
        fase_min = FASE_MINIMA_REY if b['cat'] == 'rey' else FASE_MINIMA
        if b['ev'] >= pide and b['fase'] and _fase(b['fase']) <= _fase(fase_min):
            b['estado'] = 'sobrevivio'
            b['paga'] = _redondear(b['valor'] * PAGA_SOBREVIVIR)
        else:
            b['estado'] = 'escondio'
    return buscados


def cerrar_periodo(act, evs, pool_o, temp, pool_cc=None):
    """El período, cerrado y listo para el historial.

    Se vuelve a cazar entero, por si entró una llave tarde — salvo que el
    período sea de OTRA temporada. ⚠️ Al arrancar la T1 el paso 0 del ciclo
    archiva las llaves de la prueba, y recalcular sin ellas dejaría a todos
    «escondidos»: ahí vale lo último que se calculó.
    """
    bs = act.get('buscados') or []
    if act.get('temporada', 'prueba') == temp:
        bs = cazar(bs, evs, _de_iso(act.get('desde') or act['inicio']), _de_iso(act['fin']), pool_o, pool_cc)
    return dict(act, buscados=cerrar(bs, act.get('tipo')))


def _stats(pool, evs, R, hasta, ventana_dias):
    """Lo que las categorías necesitan de cada uno, con lo que pasó hasta `hasta`."""
    desde = hasta - dt.timedelta(days=ventana_dias)
    st = {p['raw']: {'p': p, 'ev_t': [], 'gano_v': 0, 'fases_v': [], 'racha': 0, 'duelos': [0, 0],
                     'campeon_v': False} for p in pool if p.get('raw')}
    for ev in evs:
        if ev['t'] >= hasta:
            continue
        en_v = ev['t'] >= desde
        for raw in ev['fase']:
            if raw in st:
                st[raw]['ev_t'].append(ev['t'])
                if en_v:
                    st[raw]['fases_v'].append(ev['fase'][raw])
                    if ev['fase'][raw] == 'Campeón':
                        st[raw]['campeon_v'] = True
        for bs in ev['rondas']:
            for lados, gan, nota in bs:
                # la racha de duelos: sólo el uno contra uno de una persona por lado
                duelo = len(lados) == 2 and all(len(l) == 1 for l in lados) and 'triple' not in nota
                for lado in lados:
                    for raw in lado:
                        if raw not in st:
                            continue
                        g = raw in gan
                        if en_v and g:
                            st[raw]['gano_v'] += 1
                        if duelo:
                            st[raw]['duelos'][1] += 1
                            if g:
                                st[raw]['duelos'][0] += 1
                                st[raw]['racha'] += 1
                            else:
                                st[raw]['racha'] = 0
    return st


def _activos(st, inicio, tipo, excluir=()):
    """Quiénes pueden ser buscados en un período que arranca en `inicio`.

    ⚠️ UN SOLO LUGAR PARA LA REGLA: la usan la elección (`elegir()`) y la
    encuesta de El Elegido (`candidatos()`). Si cada una la escribiera por su
    lado, un día se podría votar a alguien que después no puede salir.
    """
    n_act, dias_act = ACTIVO.get(tipo, (2, 7))
    corte = inicio - dt.timedelta(days=dias_act)
    # ⚠️ FUERA DE CONCURSO NO ES BUSCADO. Ser buscado es un destacado, y los
    # destacados son de los miembros (Dlx, 27/09/2026: el número, el podio y
    # los líderes). Cazar sí puede: sus puntos cuentan igual.
    return {raw for raw, s in st.items()
            if sum(1 for t in s['ev_t'] if t >= corte) >= n_act and raw not in set(excluir)
            and not s['p'].get('fc')}


def elegir(pool, evs, R, inicio, excluir=(), snap=None, tipo=None, semilla='', votos=None):
    """Los buscados del período, con su categoría, el motivo y la recompensa base.

    `votos` es `{rapero: votos}` de la encuesta de El Elegido de este período
    (`bot/encuestas.py`): el más votado que pueda ser buscado entra primero.
    """
    tipo = tipo or tipo_de(inicio)
    dias_v = 7 if tipo == 'semana' else 1
    st = _stats(pool, evs, R, inicio, dias_v)
    activo = _activos(st, inicio, tipo, excluir)
    elegidos, usados = [], set()

    def poner(cat, raw, motivo, extra=None):
        cat = cat.split(':')[0]          # `dueno:FFA` es El Dueño de Casa de FFA
        if raw in usados or raw not in activo or len(elegidos) >= total:
            return False
        p = st[raw]['p']
        base = BASE_NIVEL[NIVEL[cat]] * _nivel(p.get('o') or p.get('pos'))
        elegidos.append(dict({'n': raw, 'cat': cat, 'cn': NOMBRE[cat], 'motivo': motivo,
                              'nivel': NIVEL[cat], 'base': _redondear(base),
                              'o': p.get('o') or p.get('pos'), 'sv': p.get('sv') or '', 'cc': p.get('cc') or ''},
                             **(extra or {})))
        usados.add(raw)
        return True

    total = CUANTOS.get(tipo, 3)
    # 🔑 EL ELEGIDO, PRIMERO: lo votó la gente. Dlx, 27/09/2026: *«eso de que
    # los buscados lo elige la gente es peak»*. Ocupa un lugar de su nivel —
    # ver el reparto de abajo—, no uno de más.
    puso_elegido = False
    if votos:
        import encuestas as _ENC
        g = _ENC.ganador(votos, validas=activo, semilla='mw:' + str(semilla))
        if g:
            puso_elegido = poner('elegido', g[0], 'lo votó la gente: %d de %d votos' % (g[1], g[2]),
                                 {'votos': g[1], 'de': g[2]})
    cands = {}

    def primero(cat, lista):
        # ⚠️ ACÁ SÓLO SE ANOTAN: quién entra lo decide el reparto por nivel
        cands[cat] = lista

    por_o = sorted((s for s in st.values()), key=lambda s: s['p'].get('o') or s['p'].get('pos') or 9999)
    # El Rey: el #1 oficial (si ya fue buscado, el siguiente)
    primero('rey', [(s['p']['raw'], '#%s de la temporada' % s['p'].get('pos'))
                    for s in por_o if not s['p'].get('fc')])
    primero('imparable', [(s['p']['raw'], '%d duelos ganados seguidos' % s['racha'])
                          for s in sorted(st.values(), key=lambda s: -s['racha']) if s['racha'] >= 3])
    ayer = 'la semana pasada' if tipo == 'semana' else 'ayer'
    primero('verdugo', [(s['p']['raw'], 'ganó %d batallas %s' % (s['gano_v'], ayer))
                        for s in sorted(st.values(), key=lambda s: -s['gano_v']) if s['gano_v'] >= 3])
    primero('coleccionista', [(s['p']['raw'], '%d podios en la temporada' % (s['p'].get('pod') or 0))
                              for s in sorted(st.values(), key=lambda s: -(s['p'].get('pod') or 0))
                              if (s['p'].get('pod') or 0) >= 2])
    muro = [s for s in st.values() if s['duelos'][1] >= 8 and s['duelos'][0] / s['duelos'][1] >= MURO_MIN]
    primero('muro', [(s['p']['raw'], '%d de %d duelos ganados' % tuple(s['duelos']))
                     for s in sorted(muro, key=lambda s: -s['duelos'][0] / s['duelos'][1])])
    # El Dueño de Casa: el mejor de cada servidor que tenga al menos tres
    svs = {}
    for s in por_o:
        sv = s['p'].get('sv') or ''
        if sv:
            svs.setdefault(sv, []).append(s)
    for sv, gente in sorted(svs.items(), key=lambda kv: -len(kv[1])):
        if len(gente) >= 3:
            primero('dueno:' + sv, [(s['p']['raw'], 'el mejor de %s' % sigla(sv)) for s in gente])
    # el `#` que se lee es el oficial (`pos`), no el orden por mérito
    primero('oscuro', [(s['p']['raw'], '#%s y podio %s' % (s['p'].get('pos'), ayer))
                       for s in sorted(st.values(), key=lambda s: min([_fase(f) for f in s['fases_v']] or [99]))
                       if (s['p'].get('pos') or 0) > 30 and any(f in PODIO for f in s['fases_v'])])
    if snap:
        subio = []
        for s in st.values():
            antes, ahora = snap.get(s['p']['raw']), s['p'].get('o')
            if antes and ahora and antes - ahora >= 3 and not s['campeon_v']:
                subio.append((antes - ahora, s))
        primero('sigiloso', [(s['p']['raw'], 'subió %d puestos sin ganar un evento' % d)
                             for d, s in sorted(subio, key=lambda x: -x[0])])
    fant = []
    for s in st.values():
        ts = sorted(s['ev_t'])
        vuelta = [t for t in ts if t >= inicio - dt.timedelta(days=dias_v)]
        if vuelta and any(_fase(f) <= _fase('Cuartos') for f in s['fases_v']):
            previos = [t for t in ts if t < vuelta[0]]
            if previos and (vuelta[0] - previos[-1]).days >= 21:
                fant.append(((vuelta[0] - previos[-1]).days, s))
    primero('fantasma', [(s['p']['raw'], 'volvió después de %d días' % d)
                         for d, s in sorted(fant, key=lambda x: -x[0])])
    primero('viajero', [(s['p']['raw'], 'compitió en %d servidores' % (s['p'].get('srv') or 0))
                        for s in sorted(st.values(), key=lambda s: -(s['p'].get('srv') or 0))
                        if (s['p'].get('srv') or 0) >= 3])
    primero('veterano', [(s['p']['raw'], '%d eventos en la temporada' % (s['p'].get('ev') or 0))
                         for s in sorted(st.values(), key=lambda s: -(s['p'].get('ev') or 0))])
    nov = []
    for s in st.values():
        ts = sorted(s['ev_t'])
        if ts and ts[0] >= inicio - dt.timedelta(days=14) and len(ts) <= 4:
            fs = [_fase(f) for f in s['fases_v']] or [99]
            nov.append((sum(fs) / len(fs), s))
    primero('novato', [(s['p']['raw'], 'debutó hace %d días' % max(1, (inicio - min(s['ev_t'])).days))
                       for _f, s in sorted(nov, key=lambda x: x[0])])
    rnd = random.Random(hashlib.sha256(('mw' + semilla).encode()).hexdigest())
    # El Comodín: un sorteo entre los activos; compite en su nivel como las demás
    resto = sorted(activo)
    rnd.shuffle(resto)
    primero('comodin', [(raw, 'salió en el sorteo') for raw in resto])
    # 🔑 EL REPARTO: cada nivel, sus lugares; dentro del nivel, la categoría
    # sorteada, y de cada una el primero de su lista que esté libre
    for niveles, n in CUPOS.get(tipo, CUPOS['dia']):
        # el lugar que ya ocupa El Elegido se descuenta de su nivel
        if puso_elegido and NIVEL['elegido'] in niveles:
            n -= 1
        cats = sorted(c for c in cands if NIVEL[c.split(':')[0]] in niveles)
        rnd.shuffle(cats)
        puestos = 0
        for c in cats:
            if puestos >= n:
                break
            lista = list(cands[c])
            if c.split(':')[0] in AZAR:
                libres = [x for x in lista if x[0] not in usados and x[0] in activo]
                cabeza = libres[:TOP_AZAR]
                rnd.shuffle(cabeza)
                lista = cabeza + [x for x in lista if x not in cabeza]
            if any(poner(c, raw, motivo) for raw, motivo in lista):
                puestos += 1
    # lo que un nivel no llenó (nadie cumplía), lo completa el sorteo
    for raw, motivo in cands['comodin']:
        poner('comodin', raw, motivo)
    return condiciones(elegidos, rnd, tipo)


def condiciones(elegidos, rnd, tipo):
    """🎯 A `CON_CONDICION` de los buscados, una condición sorteada (distinta para cada uno mientras alcancen), y su
    recompensa por `mult`. Sólo condiciones que se pueden cumplir: `fuera` y `casa` piden saber su servidor; `extranjero`
    y `paisano`, su país. Lo cambia en el lugar y lo devuelve."""
    n = min(CON_CONDICION.get(tipo, 0), len(elegidos))
    quienes = rnd.sample(range(len(elegidos)), n) if n else []
    usadas = []
    for i in quienes:
        b = elegidos[i]
        validas = [c for c in CONDICIONES if not c[3] or b.get(c[3])]
        nuevas = [c for c in validas if c[0] not in usadas] or validas
        if not nuevas:
            continue
        c = rnd.choice(nuevas)
        usadas.append(c[0])
        b['cond'] = c[0]
        b['cond_t'] = c[1]
        b['mult'] = c[2]
        b['base'] = _redondear(min(RANGO[1], b['base'] * c[2]))
    return elegidos


def cumple(b, ev, d, cazadores, pool_o=None, pool_cc=None):
    """¿Esta derrota cuenta para cazar a `b`? `d` es lo de `derrota()`. Devuelve los cazadores que cobran (todos, o sólo
    los que cumplen la condición), o `[]` si no cuenta. Pura."""
    c = b.get('cond')
    if not c:
        return cazadores
    if c == 'final':
        return cazadores if d and d['ronda'] >= d['rondas'] - 2 else []
    if c == 'uno':
        return cazadores if d and d['lados'] == 2 and d['por_lado'] == 1 else []
    if c == 'fuera':
        return cazadores if ev.get('sv') and b.get('sv') and ev['sv'] != b['sv'] else []
    if c == 'casa':
        return cazadores if ev.get('sv') and ev['sv'] == b.get('sv') else []
    if c in ('extranjero', 'paisano'):
        cc = (pool_cc or {})
        ok = [x for x in cazadores if cc.get(x) and b.get('cc')
              and ((cc[x] != b['cc']) if c == 'extranjero' else (cc[x] == b['cc']))]
        return ok
    if c == 'abajo':
        o = pool_o or {}
        return [x for x in cazadores if (o.get(x) or 9999) > TOP_ABAJO]
    return cazadores


def con_la_lista(pool, lista, ahora=None):
    """🌙 En la pretemporada, el pool y detrás los de la Lista que no están en él; el resto del año, el pool tal cual.

    El pool sale de la tabla de la temporada, que al cerrar queda congelada: quien debuta en enero no entraría hasta
    competir en la T2, y se quedaría sin racha, sin XP, sin el reto del debut y sin lo que le toca a quien lo invitó, que
    en enero siguen (Dlx, 25/12/2026). Van con `solo_lista` y sin números de temporada: `precios.cabezas()` los salta.
    ⚠️ Quien ya está en el pool con otro nombre (el mismo Discord) no entra dos veces."""
    if not _descanso(ahora):
        return pool
    from padron_t1 import PAIS_ISO
    estan = {p.get('raw') for p in pool}
    dids = {str(p.get('discord_id') or '') for p in pool} - {''}
    fuera = [x for x in lista or [] if x.get('raw') and x['raw'] not in estan and str(x.get('discord_id') or '') not in dids]
    return list(pool) + [{'raw': x['raw'], 'full': x.get('full') or x['raw'], 'cc': PAIS_ISO.get(x.get('pais') or '', ''),
                          'sv': x.get('sv') or '', 'discord_id': x.get('discord_id') or '', 'solo_lista': True} for x in fuera]


def cargar_todo(todos=False, ahora=None):
    """El pool, las llaves con su instante y los alias. Sin red. `todos`: en la pretemporada, también los de la Lista que
    no están en la tabla (`con_la_lista()`); el Most Wanted no lo pide, porque sale de la tabla."""
    import llaves_web as LW

    def _j(*p):
        try:
            with io.open(os.path.join(BASE, *p), encoding='utf-8') as f:
                return json.load(f)
        except (OSError, ValueError):
            return None
    pool = _j('datos', 'temporada_pool.json') or []
    if todos:
        pool = con_la_lista(pool, _j('datos', 'padron.json'), ahora)
    alias = (_j('datos', 'akas.json') or {}).get('alias') or {}
    regs = LW.leer()
    R = Resolver(pool, alias)
    return pool, eventos(regs, LW.instantes(regs), R), R


def _votos_de(pid, votos=None):
    """`{rapero: votos}` de El Elegido de este período, o `None`.

    `votos` es todo lo de `/avisos/encuestas` (para el self-check); sin eso
    se lee. ⚠️ SI NO SE PUEDE LEER, SE ELIGE SIN ÉL y se dice: el Most
    Wanted del día no se queda vacío por una encuesta.
    """
    try:
        import encuestas as ENC
        v = ENC.leer_votos() if votos is None else votos
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ los votos de El Elegido: %s' % str(e)[:80])
        v = None
    if v is None:
        print('   ⚠️ no pude leer los votos de El Elegido: se elige sin él')
        return None
    return v.get('mw:' + pid) or None


def correr(ahora=None, aplicar=False, votos=None):
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    tipo, temp, espera = tipo_de(ahora), temporada_de(ahora), _espera(ahora)
    descanso = _descanso(ahora)
    pid, ini, fin = periodo(ahora, tipo)
    try:
        with io.open(SALIDA, encoding='utf-8') as f:
            viejo = json.load(f)
    except (OSError, ValueError):
        viejo = {}
    pool, evs, R = cargar_todo()
    pool_o = {p['raw']: p.get('o') or p.get('pos') for p in pool if p.get('raw')}
    pool_cc = {p['raw']: p.get('cc') or '' for p in pool if p.get('raw')}
    hist = viejo.get('historial') or []
    act = viejo.get('actual') or {}
    # 🏁 la última semana termina con la temporada aunque se haya elegido con el fin de siempre
    _c = _cierre()
    if _c and act.get('id') and _de_iso(act['inicio']) < _c < _de_iso(act['fin']):
        act['fin'] = _iso(_c)
    # 🔑 SE CAMBIÓ DE PERÍODO, o arrancó la temporada: el anterior se cierra
    # con lo que ya se jugó y va al historial. Ver `cerrar_periodo()`.
    if act.get('id') and (espera or descanso or act['id'] != pid):
        hist = [h for h in hist if h.get('id') != act['id']]
        hist.append(cerrar_periodo(act, evs, pool_o, temp, pool_cc))
        hist = hist[-HISTORIAL:]
        act = {}
    if not act.get('id'):
        act = {}
    # 🔑 SI BAJÓ EL CUPO Y TODAVÍA NO CAZARON A NADIE, se vuelve a elegir: el
    # 27/09/2026 el día arrancó con 10 y Dlx pidió 3 a media mañana
    if len(act.get('buscados') or []) > CUANTOS.get(act.get('tipo'), 99) \
            and not any(b.get('caza') for b in act['buscados']):
        act['buscados'] = []
    # 🔑 LA PRIMERA SEMANA DE LA TEMPORADA NO HAY BUSCADOS: queda escrito
    # cuándo salen, y la página lo dice. Ver `_primera_semana()`.
    if descanso:
        # 🌙 PRETEMPORADA: sin buscados hasta la temporada que sigue. ⚠️ La última semana cierra a la medianoche, no a las
        # 11 AM: las llaves de esa noche se leen después, así que `TARDE` la vuelve a cerrar con ellas (sólo las de antes
        # del cierre: `cazar()` mira la hora de cada una)
        act = {'temporada': temp, 'descanso': True}
        # 🔴 Sin ninguna llave leída no se toca: volver a cerrar con la lista vacía borraba las cazas y dejaba a todos en «se escondió»
        if hist and evs and hist[-1].get('fin') and dt.timedelta(0) <= ahora - _de_iso(hist[-1]['fin']) < TARDE:
            hist = hist[:-1] + [cerrar_periodo(hist[-1], evs, pool_o, temp, pool_cc)]
    elif espera:
        act = {'temporada': temp, 'proximo': _iso(espera)}
    # 🔑 SIN BUSCADOS SE VUELVE A ELEGIR EN CADA CORRIDA: si un período arranca
    # sin nadie activo, no se queda vacío hasta el siguiente.
    elif not act.get('buscados'):
        prev = hist[-1] if hist else {}
        # el anterior es de otra temporada (la prueba): ni su gente se excluye
        # ni sus puestos sirven para «El Sigiloso» — la tabla arrancó de cero
        misma = prev.get('temporada', 'prueba') == temp
        excluir = [b['n'] for b in prev.get('buscados') or []] if misma else []
        snap = (prev.get('snap') if misma else None) or {}
        # ⚠️ ELEGIDOS A MITAD DE PERÍODO, LA CAZA CUENTA DESDE AHÍ: un evento de
        # antes no puede cazar a quien todavía no era buscado
        desde = ini if ahora - ini < dt.timedelta(hours=2) else ahora
        # 🔑 Y EL ELEGIDO: la encuesta de este período cerró cuando arrancó
        buscados = elegir(pool, evs, R, desde, excluir=excluir, snap=snap, tipo=tipo, semilla=pid,
                          votos=_votos_de(pid, votos))
        act = {'id': pid, 'tipo': tipo, 'temporada': temp, 'inicio': _iso(ini), 'fin': _iso(fin),
               'desde': _iso(desde), 'elegido': _iso(ahora), 'buscados': buscados,
               'snap': {p['raw']: p.get('o') or p.get('pos') for p in pool if p.get('raw')}}
    if act.get('id'):
        act['buscados'] = cazar(act['buscados'], evs, _de_iso(act.get('desde') or act['inicio']), fin, pool_o, pool_cc)
    out = {'_leeme': 'Most Wanted: lo arma bot/most_wanted.py en el ciclo (paso 2b). '
                     'Los números viven en ese archivo.',
           'config': {'periodo': tipo, 'cuantos': CUANTOS.get(tipo), 'rango': list(RANGO),
                      'sube': SUBE, 'tope_sube': TOPE_SUBE,
                      'por_puesto': POR_PUESTO, 'tope_puesto': TOPE_PUESTO,
                      'sobrevivir': SOBREVIVIR.get(tipo, 1), 'fase': FASE_MINIMA,
                      'paga': PAGA_SOBREVIVIR},
           'actual': act, 'historial': hist}
    if aplicar:
        with io.open(SALIDA, 'w', encoding='utf-8') as f:
            json.dump(out, f, ensure_ascii=False, indent=1)
    return out


# ── lo que se lee de afuera: la web y las vitrinas del Sheet ─────────────
def leer(ruta=None):
    """`datos/mw.json`, o `{}`."""
    try:
        with io.open(ruta or SALIDA, encoding='utf-8') as f:
            return json.load(f) or {}
    except (OSError, ValueError):
        return {}


def periodos(d):
    """Los períodos que cuentan: los de la temporada del período de ahora.

    🔴 LO DE LA FASE DE PRUEBA SE BORRA (Dlx, 25/09/2026), y el Most Wanted
    también: con la temporada, los cazadores y los puntos arrancan de cero.
    Los períodos viejos quedan en `datos/mw.json`, sin contar.
    """
    act = d.get('actual') or {}
    temp = act.get('temporada', 'prueba')
    return [p for p in (d.get('historial') or []) + ([act] if act.get('id') else [])
            if p.get('temporada', 'prueba') == temp]


def suma(d=None, todo=False):
    """Lo de cada uno en la temporada: `({nombre: {pts, caz, czd, sob}}, {evento: cazas})`.

    `pts` es lo que cobró: cazando, y la mitad de su recompensa cada vez que
    sobrevivió. `cazas` son `[buscado, categoría, [cazadores]]`.

    ⚠️ UNA SOLA CUENTA PARA TODOS: la tabla de cazadores de la página, las
    columnas Cazó · Cazado · Sobrevivió, y lo que el MW suma a la Temporada
    en las vitrinas (`rankings.sumar_mw()`). Si cada uno contara por su
    lado, un día dirían números distintos.

    🏁 HASTA EL CIERRE (`comun/temporada.cuenta()`): una caza cuenta si la llave en que pasó es de antes, y sobrevivir,
    si el período terminó con ella o antes. La última semana termina justo en el cierre (`periodo()`), así que sobrevivirla
    suma. Los Puntos de Tienda los paga aparte `precios.tienda_mw()`, que no se corta. `todo=True` no corta nada: es para las insignias, que no son de la temporada. Las cazas por evento van
    siempre todas, porque es lo que muestra cada llave.
    """
    from comun import temporada as T
    va = (lambda t: True) if todo else T.cuenta
    # ⚠️ un período que termina EXACTO en el cierre es de la temporada: `cuenta()` mira si algo pasó antes, y el final no
    # es algo que pasó en ese instante
    hasta = lambda t: va(t) or T.es_cierre(t)            # noqa: E731
    d = leer() if d is None else d
    caz, ce = {}, {}
    nuevo = lambda: {'pts': 0, 'caz': 0, 'czd': 0, 'sob': 0}
    real = _real()
    for per in periodos(d):
        for b in per.get('buscados') or []:
            bn = real(b['n'])
            if b.get('caza'):
                c = b['caza']
                ce.setdefault(str(c.get('n')), []).append(
                    [bn, b.get('cn') or '', [real(y['n']) for y in c.get('por') or []]])
                if not va(c.get('t') or per.get('inicio')):
                    continue
                for y in c.get('por') or []:
                    z = caz.setdefault(real(y['n']), nuevo())
                    z['pts'] += y.get('cobra') or 0
                    z['caz'] += 1
                caz.setdefault(bn, nuevo())['czd'] += 1
            elif b.get('estado') == 'sobrevivio' and hasta(per.get('fin')):
                z = caz.setdefault(bn, nuevo())
                z['sob'] += 1
                z['pts'] += b.get('paga') or 0
    return caz, ce


def _real():
    """`f(nombre) -> el nombre de esa persona HOY`, como lo escribe el MW (sin banderas ni `❓`).

    🔴 EL MW GUARDA EL NOMBRE DEL DÍA DE LA CAZA, y la persona puede cambiar de nombre después (17/11/2026: «Mr
    Still Ballin» pasó a ser Over). `suma()` juntaba por ese texto, así que al renombrarlo sus 3 cazas y sus 20.000
    puntos quedaban colgados del nombre viejo: la Temporada se los sacaba (`rankings.sumar_mw()` busca por el nombre
    nuevo), y lo mismo la tabla de cazadores de la página y las insignias. Se pasa por `rankings.canon()`, el mismo
    mapa de alias que junta los resultados, y se le saca la bandera como al pool (`rankings._como_pool()`).

    ⚠️ SIN EL MAPA, EL NOMBRE TAL CUAL: es lo que hacía antes, y no poder leer un json no puede apagar el MW.
    """
    try:
        _s = os.path.join(BASE, 'sheet')
        if _s not in sys.path:
            sys.path.insert(0, _s)
        import rankings as _RK
        return lambda n: _RK._como_pool(_RK.canon(str(n or '').strip())) or n
    except Exception:                                    # noqa: BLE001
        return lambda n: n


# ── self-check ───────────────────────────────────────────────────────────
def _self_check_lista(ok):
    """🌙 `con_la_lista()`: en la pretemporada entra la gente de la Lista; el resto del año, el pool tal cual."""
    u = dt.timezone.utc
    pool = [{'raw': 'Ana', 'cc': 'ar', 'discord_id': '1', 'pts': 9}]
    lista = [{'raw': 'Ana', 'discord_id': '1'}, {'raw': 'Anita', 'discord_id': '1'},
             {'raw': 'Nuevo', 'discord_id': '2', 'pais': 'México'}, {'raw': 'Sin cuenta', 'pais': 'Marte'}, {'raw': ''}]
    en = con_la_lista(pool, lista, dt.datetime(2027, 1, 8, 20, tzinfo=u))
    ok(con_la_lista(pool, lista, dt.datetime(2026, 12, 31, tzinfo=u)) is pool and [p['raw'] for p in en] == ['Ana', 'Nuevo', 'Sin cuenta']
       and en[1]['cc'] == 'mx' and en[1]['solo_lista'] and en[2]['cc'] == '' and len(pool) == 1,
       'en la pretemporada el que debuta entra por la Lista; el mismo Discord con otro nombre no entra dos veces')


def _self_check_cierre(ok):
    """🏁🌙 La última semana y la pretemporada, con el reloj puesto (Dlx, 25/12/2026). Corre `correr()` de verdad sobre un
    archivo aparte. Las cuentas las lleva `ok`: devuelve 0."""
    global SALIDA, cargar_todo
    import tempfile
    from comun import temporada as T
    if T.ACTUAL != 't1':
        return 0
    et = _et()
    en = lambda a, m, d, h=0, mi=0: dt.datetime(a, m, d, h, mi, tzinfo=et)  # noqa: E731
    p = periodo(en(2026, 12, 28, 11, 22))
    ok(p[0] == '2026-12-28' and _iso(p[1]) == '2026-12-28T16:00:00Z' and _iso(p[2]) == '2027-01-04T05:00:00Z',
       '🏁 la semana del 28/12 termina el domingo 3/1 a medianoche (hora del este)  %s' % _iso(p[2]))
    ok(_iso(periodo(en(2026, 12, 25, 21))[2]) == '2026-12-28T16:00:00Z', '🏁 y la de antes sigue de lunes a lunes')
    ok(siguiente(en(2026, 12, 27, 12))[0] == '2026-12-28' and siguiente(en(2026, 12, 28, 12)) is None
       and siguiente(en(2027, 1, 10, 12)) is None and candidatos(en(2027, 1, 10, 12)) is None,
       '🏁 El Elegido se vota hasta el lunes 28: después no hay lista que votar')

    class _R:
        def lado(self, s):
            return [s]
    # P01 a P40, todos con eventos antes del 28; el 30 cae P02 y el domingo 3 a las 11:30 PM (leída tarde) cae P03
    pool = [{'raw': 'P%02d' % i, 'pos': i, 'o': i, 'sv': 'FFA', 'ev': 5, 'pod': 1, 'cc': 'ar'} for i in range(1, 41)]
    todos = {'P%02d' % i: 'Cuartos' for i in range(1, 41)}
    ev = lambda n, t, pares: {'n': n, 't': t.astimezone(dt.timezone.utc), 'nombre': 'E%d' % n, 'sv': 'FFA', 'part': 40,  # noqa: E731
                              'fase': dict(todos), 'rondas': [[([[a], [b]], {a}, '') for a, b in pares]]}
    base = [ev(1, en(2026, 12, 20, 20), []), ev(2, en(2026, 12, 22, 20), []), ev(3, en(2026, 12, 26, 20), [])]
    en_sem = [ev(4, en(2026, 12, 28, 20), []), ev(5, en(2026, 12, 29, 20), []), ev(6, en(2026, 12, 30, 20), [])]
    antes, antes_c = SALIDA, cargar_todo
    SALIDA = os.path.join(tempfile.mkdtemp(), 'mw.json')
    evs = []
    cargar_todo = lambda: (pool, evs, _R())              # noqa: E731
    try:
        evs[:] = base
        d = correr(en(2026, 12, 28, 11, 22), aplicar=True, votos={})
        a = d['actual']
        ok(a['id'] == '2026-12-28' and a['fin'] == '2027-01-04T05:00:00Z' and len(a['buscados']) == CUANTOS['semana'],
           '🏁 lunes 28/12, 11:22 AM: sale la última lista, con el fin en el domingo 3')
        # como si la hubiera elegido el código de antes, con el fin del lunes 4/1
        a['fin'] = '2027-01-04T16:00:00Z'
        with io.open(SALIDA, 'w', encoding='utf-8') as f:
            json.dump(d, f)
        for b in a['buscados']:
            b.pop('cond', None)
        caen = [b['n'] for b in a['buscados'] if not b.get('cond')][:2]
        evs[:] = base + en_sem
        d = correr(en(2027, 1, 3, 23, 59), aplicar=True)
        ok(d['actual'].get('id') == '2026-12-28' and d['actual']['fin'] == '2027-01-04T05:00:00Z' and not d['historial'],
           '🏁 3/1, 11:59 PM: sigue abierta (y un fin viejo en el lunes 4 a las 11 AM se corrige solo)')
        with io.open(SALIDA, encoding='utf-8') as f:
            g = json.load(f)
        for b in g['actual']['buscados']:
            b.pop('cond', None)
        with io.open(SALIDA, 'w', encoding='utf-8') as f:
            json.dump(g, f)
        d = correr(en(2027, 1, 4, 0, 0), aplicar=True)
        h = d['historial'][-1]
        sob = [b for b in h['buscados'] if b['estado'] == 'sobrevivio']
        ok(d['actual'] == {'temporada': 'prueba', 'descanso': True} and h['id'] == '2026-12-28' and len(sob) >= 14,
           '🌙 4/1, 12:00 AM: cerrada, sin lista, y %d sobrevivieron' % len(sob))
        sm = suma(d)[0]
        ok(all(sm[b['n']]['pts'] == b['paga'] and sm[b['n']]['sob'] == 1 for b in sob),
           '🏁 y lo que cobraron por sobrevivir está en la T1')
        # la llave del domingo 3 a la noche se lee a las 12:52 AM; una del 4/1 no caza a nadie
        evs[:] = base + en_sem + [ev(7, en(2027, 1, 3, 23, 30), [('P40', caen[0])]),
                                  ev(8, en(2027, 1, 4, 0, 10), [('P40', caen[1])])]
        d = correr(en(2027, 1, 4, 0, 52), aplicar=True)
        e = {b['n']: b['estado'] for b in d['historial'][-1]['buscados']}
        ok(e[caen[0]] == 'cazado' and e[caen[1]] == 'sobrevivio' and len(d['historial']) == 1,
           '🌙 una llave del domingo 3 a la noche leída después todavía cuenta; una del 4/1 no')
        ya = json.dumps(d['historial'], sort_keys=True)
        d = correr(en(2027, 1, 4, 11, 22), aplicar=True)
        ok(json.dumps(d['historial'], sort_keys=True) == ya, '🌙 lunes 4/1, con las mismas llaves: lo cerrado queda igual')
        evs[:] = []                                      # no se pudo leer ninguna llave
        d = correr(en(2027, 1, 4, 11, 52), aplicar=True)
        ok(d['actual'] == {'temporada': 'prueba', 'descanso': True} and json.dumps(d['historial'], sort_keys=True) == ya,
           '🌙 lunes 4/1: ni lista nueva ni nada que cambie en lo cerrado')
        # la T2 inventada: su primera semana espera, y el lunes siguiente sale la lista
        evs[:] = [ev(9, en(2027, 2, 9, 20), []), ev(10, en(2027, 2, 13, 20), [])]
        r = T._con_t2('t2', '2027-02-08', lambda: [correr(x, aplicar=True, votos={})['actual'] for x in (
            en(2027, 2, 7, 20), en(2027, 2, 8, 0, 22), en(2027, 2, 15, 11, 22))])
        ok(r[0].get('descanso') and r[1] == {'temporada': 't2', 'proximo': '2027-02-15T16:00:00Z'}
           and r[2].get('id') == '2027-02-15' and r[2]['temporada'] == 't2' and len(r[2]['buscados']) == CUANTOS['semana'],
           '🌙 con una T2 el 8/2: descanso hasta el 7, su primera semana espera y el 15/2 sale la lista')
        ok(T._con_t2('t2', '2027-02-08', lambda: siguiente(en(2027, 2, 9, 12)))[0] == '2027-02-15',
           '🌙 y El Elegido vuelve a votarse')
    finally:
        SALIDA, cargar_todo = antes, antes_c
    return 0


def _self_check():
    print('\n══ MOST WANTED ══\n')
    mal = 0

    def ok(c, que):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('✅' if c else '🔴', que))

    et = _et()
    # los períodos, en la hora del este de verdad
    t = dt.datetime(2026, 9, 27, 10, 30, tzinfo=et)
    pid, ini, fin = periodo(t, 'dia')
    ok(pid == '2026-09-26' and ini.astimezone(et).hour == 11,
       'a las 10:30 AM el día todavía es el de ayer (arranca 11 AM)  %s' % pid)
    pid, ini, fin = periodo(t.replace(hour=11, minute=22), 'dia')
    ok(pid == '2026-09-27' and (fin - ini).total_seconds() == 86400, 'a las 11:22 ya es el de hoy, 24 h')
    pid, ini, fin = periodo(dt.datetime(2026, 10, 14, 15, 0, tzinfo=et), 'semana')
    ok(pid == '2026-10-12' and ini.astimezone(et).weekday() == 0, 'la semana va de lunes a lunes  %s' % pid)
    pid, ini, fin = periodo(dt.datetime(2026, 11, 3, 12, 0, tzinfo=et), 'semana')
    ok(fin.astimezone(et).hour == 11, 'y cruzando el cambio de horario sigue terminando a las 11 AM ET')
    # el borde de la temporada: la prueba termina a las 00:00 del arranque, la
    # primera semana no hay buscados y el lunes siguiente arranca el semanal
    from comun.temporada import ACTUAL, FECHAS, arranque as _arr
    if _arr():
        arr = dt.date.fromisoformat(FECHAS[ACTUAL][0])
        en = lambda d, h, m=0: dt.datetime(arr.year, arr.month, arr.day, h, m, tzinfo=et) + dt.timedelta(days=d)
        pid, ini, fin = periodo(en(-1, 20))
        ok(tipo_de(en(-1, 20)) == 'dia' and temporada_de(en(-1, 20)) == 'prueba'
           and pid == (arr - dt.timedelta(days=1)).isoformat() and fin == en(0, 0),
           'el último día de prueba (%s) termina con la prueba, a las 00:00 del arranque' % pid)
        ps = _primera_semana()
        ok(temporada_de(en(0, 0, 22)) == ACTUAL and _espera(en(0, 0, 22)) == ps and _espera(en(3, 15)) == ps,
           'desde el arranque es la %s y la primera semana no hay buscados' % ACTUAL.upper())
        pe = ps.astimezone(et)
        ok(pe.weekday() == 0 and pe.hour == 11 and (pe.date() - arr).days >= 7,
           'el primer Most Wanted sale el lunes %s a las 11 AM, con una semana jugada' % pe.date())
        pid, ini, fin = periodo(ps + dt.timedelta(minutes=22))
        ok(_espera(ps + dt.timedelta(minutes=22)) is None and tipo_de(ps) == 'semana'
           and pid == pe.date().isoformat() and (fin - ini).days == 7, 'y es semanal: %s, 7 días' % pid)
    else:
        # 🔑 SIN CORTE (la T1, Dlx 08/10/2026): ni un día que termina con la prueba ni una semana de espera. El diario
        # sigue hasta `SEMANAL_DESDE` y ahí arranca el semanal, sin hueco y con la misma temporada
        sd = dt.datetime.fromisoformat(SEMANAL_DESDE)
        pid, ini, fin = periodo(sd - dt.timedelta(hours=3))
        ok(tipo_de(sd - dt.timedelta(minutes=1)) == 'dia' and fin == sd and _espera(sd) is None
           and temporada_de(sd + dt.timedelta(days=30)) == temporada_de(sd - dt.timedelta(days=10)),
           'sin corte: el último diario (%s) termina justo cuando arranca el semanal, y la temporada es la misma' % pid)
        pid, ini, fin = periodo(sd + dt.timedelta(minutes=22))
        ok(tipo_de(sd) == 'semana' and ini == sd and (fin - ini).days == 7 and ini.astimezone(et).weekday() == 0,
           'y es semanal, de lunes a lunes: %s, %d buscados' % (pid, CUANTOS['semana']))

    # quién lo cazó: 1 contra 1, equipos, triples y una triple sin nadie
    class _R:  # sin padrón: cada nombre es él mismo
        def lado(self, s):
            return [m.strip() for m in str(s).split(',') if m.strip()]

    def ev_de(rondas, fase=None, part=16, t=None):
        R = _R()
        return {'n': 1, 't': t or dt.datetime(2026, 9, 27, 20, tzinfo=dt.timezone.utc), 'nombre': 'X',
                'sv': 'FFA', 'part': part, 'fase': fase or {},
                'rondas': [[([R.lado(s) for s in b[0]], set(R.lado(b[1])), b[2] if len(b) > 2 else '')
                            for b in bs] for bs in rondas]}
    e = ev_de([[[['Ana', 'Bea'], 'Bea']]])
    ok(primera_derrota(e, 'Ana') == ['Bea'], 'uno contra uno: cobra el que ganó')
    e = ev_de([[[['Ana, Cid', 'Bea, Dan'], 'Bea, Dan']]])
    ok(primera_derrota(e, 'Cid') == ['Bea', 'Dan'], 'por equipos: se reparte entre el equipo que ganó')
    e = ev_de([[[['Ana', 'Bea', 'Cid'], 'Bea', 'triple (3 bandas, pasan 2)']],
               [[['Bea', 'Eli'], 'Eli'], [['Cid', 'Fer'], 'Cid']]])
    ok(primera_derrota(e, 'Ana') == ['Bea', 'Cid'],
       'en una triple donde pasan dos, cobran los dos (el segundo, porque aparece después)')
    e = ev_de([[[['Ana', 'Bea', 'Cid'], '', 'triple (3 bandas, pasan 0)']]])
    ok(primera_derrota(e, 'Ana') == [], 'si no pasa nadie, perdió pero no hay a quién pagarle')
    e = ev_de([[[['Ana', 'Bea'], 'Ana']], [[['Ana', 'Cid'], 'Cid']]])
    ok(primera_derrota(e, 'Ana') == ['Cid'], 'cuenta la primera batalla que pierde, no la primera que juega')

    # la plata: sube por evento sin caer, vence, tope y el de abajo cobra más
    b = {'base': 8000}
    ok(valor(b, 0) == 8000 and valor(b, 1) == 9500 and valor(b, 2) == 11250,
       'la recompensa sube un 20 %% por evento sin caer  %s' % [valor(b, i) for i in range(3)])
    ok(valor({'base': 12000}, 10) == 20000, 'y nunca pasa de 20.000')
    ok(cobro(10000, 1, 40, 5) == 17000 and cobro(10000, 1, 3, 5) == 10000,
       'el que viene 35 puestos abajo cobra un 70 % más; el de arriba, lo normal')
    ok(cobro(10000, 2, 5, 5) == 5000, 'entre dos, mitad y mitad')

    # un período entero: cazado, sobrevivió y se escondió
    t0 = dt.datetime(2026, 9, 27, 15, tzinfo=dt.timezone.utc)
    bs = [{'n': 'Ana', 'cat': 'rey', 'base': 8000, 'o': 1},
          {'n': 'Bea', 'cat': 'veterano', 'base': 5000, 'o': 9},
          {'n': 'Cid', 'cat': 'novato', 'base': 4000, 'o': 30}]
    evs = [ev_de([[[['Ana', 'Dan'], 'Ana']], [[['Ana', 'Bea'], 'Ana']]],
                 {'Ana': 'Campeón', 'Bea': 'Subcampeón', 'Dan': 'Cuartos'}, t=t0 + dt.timedelta(hours=2)),
           ev_de([[[['Ana', 'Eli'], 'Eli']]], {'Ana': 'Cuartos', 'Eli': 'Campeón'},
                 t=t0 + dt.timedelta(hours=5))]
    for i, x in enumerate(evs):
        x['n'] = i + 1
    cazar(bs, evs, t0, t0 + dt.timedelta(days=1), {'Eli': 50, 'Dan': 60})
    cerrar(bs, 'dia')
    a, bea, c = bs
    ok(a['estado'] == 'cazado' and a['caza']['por'][0]['n'] == 'Eli' and a['valor'] == 9500,
       'El Rey sobrevivió un evento y cayó en el segundo: vale 9.500 y lo cobra Eli')
    ok(a['caza']['por'][0]['cobra'] == 18750,
       'Eli venía 49 puestos abajo: 9.500 × 1,98, redondeado, cobra %s' % a['caza']['por'][0]['cobra'])
    ok(bea['estado'] == 'cazado' and bea['caza']['por'][0]['n'] == 'Ana',
       'Bea perdió la final con Ana: la cazó Ana')
    ok(c['estado'] == 'escondio' and not c.get('paga'), 'Cid no jugó: se escondió y no se lleva nada')
    bs2 = [{'n': 'Dan', 'cat': 'oscuro', 'base': 5000, 'o': 60}]
    evs2 = [ev_de([[[['Dan', 'Eli'], 'Dan']], [[['Dan', 'Fer'], 'Dan']]], {'Dan': 'Campeón'},
                  t=t0 + dt.timedelta(hours=1))]
    cerrar(cazar(bs2, evs2, t0, t0 + dt.timedelta(days=1), {}), 'dia')
    ok(bs2[0]['estado'] == 'sobrevivio' and bs2[0]['paga'] == 3000,
       'Dan jugó, ganó y nadie lo cazó: sobrevivió y se lleva la mitad (%s)' % bs2[0].get('paga'))
    ok(cazar([{'n': 'Dan', 'cat': 'x', 'base': 5000, 'o': 60}],
             [ev_de([[[['Dan', 'Eli'], 'Eli']]], part=4, t=t0 + dt.timedelta(hours=1))],
             t0, t0 + dt.timedelta(days=1), {})[0]['estado'] == 'suelto',
       'un evento de menos de 8 no cuenta para cazar')
    # al arrancar la temporada, el último día de prueba se cierra con lo que tenía
    per = {'id': 'X', 'tipo': 'dia', 'temporada': 'prueba', 'inicio': _iso(t0),
           'fin': _iso(t0 + dt.timedelta(days=1)), 'buscados': [a]}
    ok(cerrar_periodo(json.loads(json.dumps(per)), [], {}, ACTUAL)['buscados'][0]['estado'] == 'cazado',
       'al arrancar la temporada, el último día de prueba guarda sus cazas (sus llaves se archivaron)')
    ok(cerrar_periodo(json.loads(json.dumps(per)), [], {}, 'prueba')['buscados'][0]['estado'] == 'escondio',
       'y dentro de la misma temporada, al cerrar se vuelve a cazar entero')

    # quién puede ser buscado: activo y miembro
    pool = [{'raw': 'Ana', 'pos': 1, 'o': 1, 'sv': 'FFA'},
            {'raw': 'Bea', 'pos': 3, 'o': 2, 'sv': 'FFA', 'fc': True},
            {'raw': 'Cid', 'pos': 2, 'o': 3, 'sv': 'FFA'}]
    evs3 = [ev_de([[[['Ana', 'Bea'], 'Bea'], [['Cid', 'Dan'], 'Cid']]],
                  {'Ana': 'Cuartos', 'Bea': 'Campeón', 'Cid': 'Semifinal'}, t=t0 - dt.timedelta(days=d))
            for d in (1, 2)]
    el = {b['n']: b['cat'] for b in elegir(pool, evs3, None, t0, tipo='dia')}
    ok('Bea' not in el and el.get('Ana') == 'rey',
       'un fuera de concurso no es buscado aunque haya ganado; el Rey es el #1 oficial  %s' % el)
    # el cupo y el reparto: 3 por día, uno de cada nivel; `CUANTOS['semana']` por semana. ⚠️ Con más gente activa que
    # lugares (20 juegan): con 14 activos, 15 buscados no se podían llenar y la prueba lo daba por error del reparto
    pool9 = [{'raw': 'P%02d' % i, 'pos': i, 'o': i, 'sv': 'FFA', 'ev': 25 - i, 'pod': 12 - i}
             for i in range(1, 22)]
    # ⚠️ con su fase: la actividad de cada uno sale de ahí (ver `_stats()`)
    evs9 = [ev_de([[[['P%02d' % i, 'P%02d' % (i + 1)], 'P%02d' % i] for i in range(1, 21, 2)]],
                  {'P%02d' % i: 'Cuartos' if i % 2 else 'Octavos' for i in range(1, 21)},
                  t=t0 - dt.timedelta(hours=h)) for h in (5, 30, 60)]
    d3 = elegir(pool9, evs9, None, t0, tipo='dia', semilla='x')
    ok(len(d3) == CUANTOS['dia'] and len({NIVEL[b['cat']] in 'CD' and 'CD' or NIVEL[b['cat']] for b in d3}) == 3,
       'por día, %d buscados, uno de cada nivel  %s' % (len(d3), [(b['n'], b['cat']) for b in d3]))
    s9 = elegir(pool9, evs9, None, t0, tipo='semana', semilla='x')
    ok(len(s9) == CUANTOS['semana'], 'por semana, %d buscados' % len(s9))
    ok(elegir(pool9, evs9, None, t0, tipo='dia', semilla='x') == d3, 'y con la misma semilla, los mismos')
    # 🔑 EL ELEGIDO: el más votado entra primero y ocupa un lugar de su nivel
    e3 = elegir(pool9, evs9, None, t0, tipo='dia', semilla='x', votos={'P09': 3, 'P02': 1})
    el = [b for b in e3 if b['cat'] == 'elegido']
    ok(len(e3) == CUANTOS['dia'] and len(el) == 1 and el[0]['n'] == 'P09' and el[0]['votos'] == 3
       and el[0]['de'] == 4 and e3[0] is el[0],
       'El Elegido va primero y los buscados siguen siendo %d  %s' % (CUANTOS['dia'], [(b['n'], b['cat'])
                                                                           for b in e3]))
    ok(not [b for b in e3 if b['cat'] != 'elegido' and NIVEL[b['cat']] == 'B'],
       'y ocupa el lugar del nivel del medio: ese día no sale otro de ese nivel')
    ok(elegir(pool9, evs9, None, t0, tipo='dia', semilla='x', votos={'P09': 2}) == d3,
       'con menos de 3 votos no hay Elegido: sale lo mismo que sin encuesta')
    ok([b['n'] for b in elegir(pool, evs3, None, t0, tipo='dia', votos={'Bea': 5, 'Cid': 3})
        if b['cat'] == 'elegido'] == ['Cid'],
       'al fuera de concurso no se lo puede elegir aunque lo voten: entra el siguiente')
    s9e = elegir(pool9, evs9, None, t0, tipo='semana', semilla='x', votos={'P12': 7})
    nb = dict(CUPOS['semana'])['B']
    # (el nivel del medio NO pasa de su cupo con El Elegido adentro; que lo llene depende de cuántas categorías cumplen:
    # con estos datos, cuatro —no hay Muro—, y lo que falta lo pone El Comodín)
    nb_hay = 1 + len({b['cat'] for b in s9 if NIVEL[b['cat']] == 'B'})
    ok(len(s9e) == CUANTOS['semana'] and sum(1 for b in s9e if NIVEL[b['cat']] == 'B') == min(nb, nb_hay)
       and s9e[0]['cat'] == 'elegido',
       'por semana también: %d buscados, El Elegido y %d más del medio  %s' % (
           len(s9e), nb - 1, [(b['n'], b['cat']) for b in s9e]))
    # la cuenta que leen la web y las vitrinas: sólo la temporada de ahora
    per = lambda temp, bs: {'id': temp, 'temporada': temp, 'buscados': bs}
    caza = lambda quien, por, cobra: {'n': quien, 'cn': 'El Rey', 'estado': 'cazado',
                                      'caza': {'n': 7, 'por': [{'n': por, 'cobra': cobra}]}}
    dd = {'historial': [per('prueba', [caza('Ana', 'Eli', 9000)])],
          'actual': per('t1', [caza('Bea', 'Eli', 5000),
                               {'n': 'Cid', 'estado': 'sobrevivio', 'paga': 2500}])}
    sm, ce = suma(dd)
    ok(sm.get('Eli') == {'pts': 5000, 'caz': 1, 'czd': 0, 'sob': 0} and 'Ana' not in sm
       and sm['Cid']['pts'] == 2500 and list(ce) == ['7'],
       'la cuenta de la temporada: lo de la prueba no entra, y sobrevivir también paga')
    # 🏁 el cierre: un período que siguiera hasta el 04/01 (no los hay más: `periodo()` lo corta) no paga sobrevivir
    _cz = lambda n, por, t: {'n': n, 'cn': 'El Rey', 'estado': 'cazado',  # noqa: E731
                             'caza': {'n': 7, 't': t, 'por': [{'n': por, 'cobra': 1000}]}}
    dc = {'actual': dict(per('t1', [_cz('Ana', 'Eli', '2027-01-04T04:59:59Z'), _cz('Bea', 'Fer', '2027-01-04T05:00:00Z'),
                                    {'n': 'Cid', 'estado': 'sobrevivio', 'paga': 2500}]),
                         inicio='2026-12-28T16:00:00Z', fin='2027-01-04T16:00:00Z')}
    sc, cc_ = suma(dc)
    st = suma(dc, todo=True)[0]
    ok(sc == {'Eli': {'pts': 1000, 'caz': 1, 'czd': 0, 'sob': 0}, 'Ana': {'pts': 0, 'caz': 0, 'czd': 1, 'sob': 0}}
       and len(cc_['7']) == 2 and st['Fer']['caz'] == 1 and st['Cid']['sob'] == 1,
       '🏁 cazar el 03/01 a las 23:59 ET suma, el 04/01 a las 00:00 ya no; las insignias (`todo`) siguen')
    dc['actual']['fin'] = '2027-01-04T05:00:00Z'
    ok(suma(dc)[0].get('Cid') == {'pts': 2500, 'caz': 0, 'czd': 0, 'sob': 1},
       '🏁 y sobrevivir la semana que termina con la temporada suma a la temporada')
    # ⚠️ sin `mal +=`: Python lee `mal` ANTES de llamar, y lo que `ok()` contaba adentro se perdía (31/12/2026: una en rojo
    # y al final «todo bien»)
    _self_check_cierre(ok)
    _self_check_lista(ok)
    # 🎯 las condiciones (06/12/2026)
    evc = {'sv': 'FFA', 'rondas': [[([['A'], ['B']], {'A'}, ''), ([['C'], ['D']], {'C'}, '')],
                                   [([['A'], ['C']], {'C'}, '')]]}
    dA = derrota(evc, 'A')
    ok(dA and dA['caz'] == ['C'] and dA['ronda'] == 1 and dA['rondas'] == 2 and dA['lados'] == 2 and dA['por_lado'] == 1,
       'la derrota sabe en qué ronda fue y de qué forma (A cae en la final, 1 contra 1)')
    dB = derrota(evc, 'B')
    ok(cumple({'cond': 'final'}, evc, dA, ['C']) == ['C'] and cumple({'cond': 'final'}, evc, dB, ['A']) == ['A'],
       'final o semifinal: con dos rondas, las dos cuentan')
    ev3 = dict(evc, rondas=[[([['A'], ['B']], {'B'}, '')]] * 1 + [[([['X'], ['Y']], {'X'}, '')]] * 3)
    ok(cumple({'cond': 'final'}, ev3, derrota(ev3, 'A'), ['B']) == [], 'final: perder en la primera de cuatro rondas no cuenta')
    ok(cumple({'cond': 'casa', 'sv': 'FFA'}, evc, dA, ['C']) == ['C'] and cumple({'cond': 'fuera', 'sv': 'FFA'}, evc, dA, ['C']) == [],
       'en su casa cuenta; fuera de su servidor, no')
    ok(cumple({'cond': 'extranjero', 'cc': 'ar'}, evc, dA, ['C', 'D'], pool_cc={'C': 'cl', 'D': 'ar'}) == ['C']
       and cumple({'cond': 'paisano', 'cc': 'ar'}, evc, dA, ['C', 'D'], pool_cc={'C': 'cl', 'D': 'ar'}) == ['D'],
       'el país: cobra sólo el cazador que cumple')
    ok(cumple({'cond': 'abajo'}, evc, dA, ['C', 'D'], pool_o={'C': 12, 'D': 44}) == ['D'], 'fuera del top 30: sólo el de abajo')
    ok(cumple({}, evc, None, ['C']) == ['C'], 'sin condición, cuenta como siempre')
    evu = dict(evc, rondas=[[([['A'], ['B'], ['E']], {'B'}, '')]])
    ok(cumple({'cond': 'uno'}, evu, derrota(evu, 'A'), ['B']) == [], 'una triple no es un 1 contra 1')
    bc = [{'n': 'A', 'cat': 'x', 'base': 5000, 'o': 3, 'cond': 'fuera', 'sv': 'FFA'}]
    cazar(bc, [dict(evc, n=1, nombre='E', t=t0 + dt.timedelta(hours=1), part=8, fase={})], t0, t0 + dt.timedelta(days=1), {})
    ok(bc[0]['estado'] == 'suelto' and bc[0].get('salvo') == 1, 'pierde sin cumplir la condición: se salva y sigue suelto')
    import random as _r
    els = [{'n': str(i), 'base': 5000, 'sv': 'FFA' if i % 2 else '', 'cc': 'ar'} for i in range(16)]
    condiciones(els, _r.Random(1), 'semana')
    cs = [e for e in els if e.get('cond')]
    ok(len(cs) == CON_CONDICION['semana'] and len({e['cond'] for e in cs}) == len(cs)
       and all(e['base'] == _redondear(min(RANGO[1], 5000 * e['mult'])) for e in cs)
       and not any(e['cond'] in ('fuera', 'casa') and not e['sv'] for e in cs),
       'condiciones: %d por semana, distintas, pagan más y sólo las que se pueden cumplir' % CON_CONDICION['semana'])
    ok(CUANTOS['semana'] == sum(n for _c, n in CUPOS['semana']) == 16, '16 por semana desde el 07/12 (Dlx), y los cupos suman 16')
    print('\n   %s\n' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return mal


def main():
    a = sys.argv[1:]
    if '--auto' in a:
        return 1 if _self_check() else 0
    out = correr(aplicar='--aplicar' in a)
    act = out['actual']
    if not act.get('id'):
        # la primera semana de la temporada: sin buscados, con cuándo salen; o la pretemporada
        if act.get('descanso'):
            from comun import temporada as T
            print('\n══ MOST WANTED · en descanso: vuelve con %s ══\n' % T.vuelve())
            return 0
        print('\n══ MOST WANTED · sin buscados hasta %s ══\n' % act.get('proximo'))
        return 0
    print('\n══ MOST WANTED · %s %s ══\n' % ('día' if act['tipo'] == 'dia' else 'semana', act['id']))
    for b in act['buscados']:
        print('   %-17s %-22s %-8s %6s  %s' % (b['cn'], b['n'][:22], b['estado'], b['valor'],
                                               b.get('motivo', '')))
        if b.get('caza'):
            print('      🎯 %s · %s' % (b['caza']['evento'][:30],
                                      ', '.join('%s %s' % (x['n'], x['cobra']) for x in b['caza']['por'])))
    print('\n   %d buscados · %d períodos en el historial' % (len(act['buscados']), len(out['historial'])))
    if '--aplicar' not in a:
        print('   (simulacro: no escribí nada — `--aplicar`)')
    print('')
    return 0


if __name__ == '__main__':
    raise SystemExit(main() or 0)
