# -*- coding: utf-8 -*-
"""LAS DIVISIONES: una tabla por semana, de a 30, como las ligas de Duolingo.

    python bot/divisiones.py           cómo va la semana, con el último cálculo del ciclo
    python bot/divisiones.py --auto    el self-check, sin red ni archivos

Dlx, 29/09/2026, a la idea 7 del research (divisiones semanales de ~30): *«como otro tipo de eventos semanales»*,
*«A»*. Y el 04/10/2026, a las preguntas: *«1. A»* —se sube por los puntos de Temporada de esa semana— y *«2. C,
subir a una división mejor y más competitiva supongo?»* —el que sube gana Puntos de Tienda y una insignia—.

LAS REGLAS (los números, acá arriba)
------------------------------------
- **Seis divisiones**, de Sexta a Primera (`NOMBRES`). Quien juega por primera vez entra en Sexta.
- **Estás en la tabla de una semana si jugaste un evento esa semana** (de lunes a lunes a las 11 AM ET, la de los
  multiplicadores: `multiplicadores.periodo()`). Quien no juega no está en la tabla y se queda en su división.
- **Cada división se parte en grupos de hasta `TAM`**, en el orden en que cada uno jugó su primer evento de la
  semana: el que llega después no le cambia el grupo a nadie.
- **Cuentan los puntos de Temporada de esa semana**: los de cada evento con su multiplicador y los bonos de la
  semana (Pasaporte y Asistencia). El Most Wanted y el precio por cabeza no: no son de una semana.
- **Al cerrar la semana, en cada grupo suben los `ZONA` primeros y bajan los `ZONA` últimos** (en un grupo chico,
  un tercio). Desempate: más eventos, y después quien jugó primero.
- **Subir paga `PREMIO` Puntos de Tienda** (por `precios:resolucion`, como el Most Wanted) **y da insignia**: la de
  «Ascenso» la primera vez y la de «Primera División» al llegar (`bot/insignias.py`).

⚠️ SE RECALCULA ENTERO EN CADA CORRIDA, semana por semana desde el arranque, con las filas de `Resultados`: una llave
que se procesa tarde o se corrige cambia la tabla, y nada se arrastra. Lo calcula el paso 1c
(`sheet/rankings.py --escribir`), que ya tiene esas filas, y lo deja en `datos/divisiones.json` para la página, la
Tienda y las insignias.

⚠️ ARRANCAN EN CERO CON LA TEMPORADA: las filas de antes del arranque no cuentan.

📈 DESDE LA SEMANA DEL 02/11/2026 SON EL RANKING ELO (Dlx, 26/10/2026: *«divisiones ahora serían Ranking ELO»*, y a
cómo, *«por tramos de ELO»*). Lo de arriba vale para las semanas de ANTES de `CORTE_ELO`, que se siguen calculando
igual —ahí se cobraron subidas e insignias, y como todo se recalcula entero, cambiarles la regla se las borraría—.
Desde `CORTE_ELO`:

- **Tu división es el tramo de tu ELO** (`bot/elo.py`) al cierre de cada semana: `TRAMOS`, de Primera a Quinta; abajo
  de todo, Sexta. Se mira el lunes a las 11 AM, como antes: en el medio la tabla muestra tu ELO en vivo y si subirías.
- **Con menos de `elo.PROVISIONAL` batallas tu ELO es provisional y no te mueve**: te quedas donde estabas (o en
  Sexta si entras nuevo). Un número con dos batallas no es un nivel.
- **Subir paga `PREMIO` y la insignia, pero sólo la PRIMERA VEZ que llegas a cada división en la temporada** (`mejor`).
  Con tramos fijos, alguien parado justo en un corte podía bajar y subir cada semana y cobrar 500 cada dos; con los
  grupos de 30 eso pedía terminar entre los cinco primeros.
- **La tabla de cada división es una sola**, todos los que están en ella ordenados por ELO: ya no hay grupos de 30.
- 💎 **Como Brawl Stars Ranked** (Dlx, 26/10/2026: subniveles, +/− por batalla, premio de fin de temporada y nombres
  «de piedras»): las seis se llaman `PIEDRAS` (Hierro a Mítico) y cada una tiene tres subniveles I · II · III
  (`subnivel()`). Cada escalón nuevo paga una vez: una piedra nueva `PREMIO`, un subnivel `PREMIO_SUB`. La primera
  colocación de cada uno —la reubicación del corte, o salir de provisional— no paga. `mejor` guarda el escalón más
  alto de la temporada: es lo que va a pagar el premio de fin de temporada (Puntos de Tienda + insignia, ⏳ al 31/12).
"""
import datetime as dt
import io
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE):
    if _p not in sys.path:
        sys.path.insert(0, _p)

#: de arriba para abajo; se entra por la última
NOMBRES = ('Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta')
ENTRADA = len(NOMBRES) - 1
#: personas por grupo
TAM = 30
#: los que suben y los que bajan en cada grupo
ZONA = 5
#: Puntos de Tienda por subir
PREMIO = 500
#: 📈 la primera semana que se arma por ELO (el id de `multiplicadores.periodo()`): las de antes, con la regla vieja
CORTE_ELO = '2026-11-02'
#: el ELO mínimo de Primera, Segunda, Tercera, Cuarta y Quinta; menos que el último, Sexta. Medidos el 26/10/2026 sobre
#: los 131 con 5 batallas o más: 6 · 7 · 24 · 33 · 46, y 15 en Sexta
TRAMOS = (1150, 1100, 1050, 1000, 950)
#: 💎 con el ELO las seis se llaman como piedras, de arriba abajo (Dlx, 26/10/2026, a «como Brawl Stars Ranked»: «de
#: piedras»). Oro, Plata y Bronce no: son los niveles de las ligas de Competencias. El color es el de su insignia
PIEDRAS = ('Mítico', 'Diamante', 'Rubí', 'Zafiro', 'Jade', 'Hierro')
COLOR_PIEDRA = ('#B07CFF', '#56C8F0', '#D7263D', '#2F6FDB', '#2FAE7A', '#8A8F98')
#: cada piedra en tres subniveles, I · II · III de abajo arriba como en Brawl: tercios del tramo de 50
SUBS = ('I', 'II', 'III')
#: llegar por primera vez a un subnivel (Jade I → Jade II) paga esto; a una piedra nueva, `PREMIO` (Dlx: «sí, un poco»)
PREMIO_SUB = 150
#: 💎 EL PREMIO DE FIN DE TEMPORADA (Dlx, 27/10/2026: «Escalonado»): según la piedra MÁS ALTA a la que llegaste en la
#: temporada (`mejor`, no donde terminaste: como el Ranked de Brawl), de Hierro a Mítico. Se paga una vez, cuando la
#: temporada termina (`comun/temporada.py`), y trae la insignia de esa piedra (`bot/insignias.py`)
PREMIO_FIN = (0, 300, 600, 1000, 2000, 3500)

SALIDA = os.path.join(BASE, 'datos', 'divisiones.json')
#: 🧪 la prueba en sombra del ELO de temporada (`correr_prueba()`): aparte, para que nada de lo que paga la lea
SALIDA_PRUEBA = os.path.join(BASE, 'datos', 'divisiones_prueba.json')
#: 🧪 el día de arranque de la prueba en sombra MIENTRAS corre `correr_prueba()`; fuera de ahí `None`, y nada cambia
_PRUEBA = None


def zona(n):
    """Cuántos suben y cuántos bajan en un grupo de `n`: `ZONA`, o un tercio si el grupo es chico."""
    return min(ZONA, n // 3)


def puntos_por_dia(filas, factor, ini, fin):
    """📅 `{rapero: [7 enteros]}`: los puntos de la semana `[ini, fin)` de cada uno, partidos en 7 tramos de 24 h desde el
    arranque de la semana (lunes 11 AM ET). Con el mismo multiplicador de cada fila que `puntos_por_semana()`; los bonos de
    la semana no van, porque no son de ningún día. Para «Por día» de la página de cada crew (17/11/2026, Dlx: «Sí, suma
    Estrellas de la semana y Por día»). Sólo quien jugó."""
    out = {}
    for f in filas or []:
        ev, sv, t, quien, pts = f[0], f[1], f[2], f[3], f[4]
        if not t or not quien or t < ini or t >= fin:
            continue
        d = min(6, max(0, int((t - ini).total_seconds() // 86400)))
        x = out.setdefault(quien, [0.0] * 7)
        x[d] += (pts or 0) * (factor(sv, t, ev, quien) if factor else 1)
    return {q: [int(round(v)) for v in xs] for q, xs in sorted(out.items())}


def eventos_por_semana(filas, ini, fin):
    """🎁 `{rapero: [eventos]}`: en qué eventos de la semana `[ini, fin)` jugó cada uno, sin repetir y en orden. Para la
    misión de dúo (dos eventos cada uno) y el tren de la crew (varios de la crew en el mismo evento) de
    `bot/crews_tiers.py`: las tandas 2 y 3 del remake de las crews (29/10/2026, Dlx: «Me gusta todo»). Sólo quien jugó."""
    out = {}
    for f in filas or []:
        ev, t, quien = f[0], f[2], f[3]
        if not t or not quien or ev in (None, '') or t < ini or t >= fin:
            continue
        out.setdefault(quien, set()).add(ev)
    return {q: sorted(xs, key=lambda e: (str(type(e)), e)) for q, xs in sorted(out.items())}


def puntos_por_semana(filas, factor=None, bonos=None, periodo=None, desde=None):
    """`{semana: {rapero: [puntos, eventos, primer instante]}}` con las filas de `rankings.agregar.filas`.

    Cada fila es `(evento, servidor, instante, rapero, puntos crudos)`. `factor(sv, instante, evento, rapero)` es el
    multiplicador (`multiplicadores.factor_de()`); `bonos` lo de `multiplicadores.bonos()`; `periodo(instante)` da
    `(semana, inicio, fin)`.
    """
    if periodo is None:
        import multiplicadores as MU
        periodo = MU.periodo
    out = {}
    evs = {}
    for f in filas or []:
        ev, sv, t, quien, pts = f[0], f[1], f[2], f[3], f[4]
        if not t or not quien or (desde and t < desde):
            continue
        sem = periodo(t)[0]
        x = out.setdefault(sem, {}).setdefault(quien, [0.0, 0, t])
        x[0] += (pts or 0) * (factor(sv, t, ev, quien) if factor else 1)
        if (sem, quien, ev) not in evs:
            evs[(sem, quien, ev)] = 1
            x[1] += 1
        if t < x[2]:
            x[2] = t
    for quien, b in (bonos or {}).items():
        for sem, _regla, pts in b.get('por') or []:
            if sem in out and quien in out[sem]:
                out[sem][quien][0] += pts
    return out


def _grupos(gente, nivel):
    """`{división: [[rapero, …], …]}`: los de esa semana, por división, en grupos de `TAM` por orden de llegada.

    ⚠️ UN ÚLTIMO GRUPO DE MENOS DE `TAM // 3` SE SUMA AL ANTERIOR: medido con la semana del 28/09, Sexta quedaba
    30·30·30·30·30·3, y en un grupo de tres sube uno con casi nada.
    """
    por = {}
    for quien, (_p, _e, t) in sorted(gente.items(), key=lambda x: (x[1][2], x[0])):
        por.setdefault(nivel.get(quien, ENTRADA), []).append(quien)
    out = {}
    for d, xs in por.items():
        gs = [xs[i:i + TAM] for i in range(0, len(xs), TAM)]
        if len(gs) > 1 and len(gs[-1]) < TAM // 3:
            # ⚠️ el pop ANTES: `gs[-2] = gs[-2] + gs.pop()` asigna al índice de después del pop y duplica un grupo
            ultimo = gs.pop()
            gs[-1] = gs[-1] + ultimo
        out[d] = gs
    return out


def _orden(grupo, gente):
    return sorted(grupo, key=lambda q: (-round(gente[q][0], 2), -gente[q][1], gente[q][2], q))


def _temporada():
    """🪨 ¿Las piedras salen del ELO DE TEMPORADA (`bot/elo_temporada.py`)? Desde la T2; la T1 sigue con `bot/elo.py`, que
    es con lo que se cobraron sus subidas. 🧪 Y mientras corre la prueba en sombra (`correr_prueba()`)."""
    if _PRUEBA is not None:
        return True
    import elo_temporada as ET
    return ET.prendido()


def _escalera():
    """`(tramos, anchos, provisional)`: los pisos de Primera a Quinta, lo que mide cada división de arriba abajo (Sexta
    incluida) y desde cuántas batallas el número deja de ser provisional. En la T1, los del ELO de hoy: tramos de 50
    sobre el de 1000. Desde la T2, los del ELO de temporada: piedras de 65 a 85 desde 0 (Dlx, 20/11/2026: «Sí, la
    suave») y sin provisional, porque el número arranca en 0 o en lo que dejó el reinicio: no hay nada que adivinar."""
    if _temporada():
        import elo_temporada as ET
        u = ET.UMBRALES
        return tuple(reversed(u[1:])), tuple(ET.ancho(s) for s in range(len(u) - 1, -1, -1)), 0
    import elo as EL
    return TRAMOS, (50,) * len(NOMBRES), EL.PROVISIONAL


def _corte():
    """La primera semana de las divisiones por ELO: `CORTE_ELO` en la T1; desde la T2, la semana de su arranque (las de
    antes son de la temporada anterior). 🧪 En la prueba en sombra, la semana del día en que arrancó."""
    if not _temporada():
        return CORTE_ELO
    import elo_temporada as ET
    import multiplicadores as MU
    ini = _PRUEBA if _PRUEBA is not None else ET.inicio()
    if ini is None:
        return CORTE_ELO
    return MU.periodo(dt.datetime(ini.year, ini.month, ini.day, 17, tzinfo=dt.timezone.utc))[0]


def tramo(elo):
    """La división de un ELO: 0 es Primera, `ENTRADA` es Sexta."""
    for i, c in enumerate(_escalera()[0]):
        if elo >= c:
            return i
    return ENTRADA


def subnivel(elo, d=None):
    """0, 1 o 2 (I, II, III): en qué tercio de su división está un ELO. Sexta, que no tiene piso, se mide desde un ancho
    abajo de Quinta; Primera, que no tiene techo, sigue de a tercios y se queda en III."""
    tramos, anchos, _pv = _escalera()
    d = tramo(elo) if d is None else d
    piso = tramos[d] if d < len(tramos) else tramos[-1] - anchos[-1]
    return max(0, min(2, int((elo - piso) // (anchos[min(d, len(anchos) - 1)] / 3.0))))


def escalon(d, s=0):
    """El escalón de la escalera entera, de 0 (Hierro I) a 17 (Mítico III): para saber qué es «llegar por primera vez»."""
    return (ENTRADA - d) * 3 + s


def calcular(semanas, actual, elo_al=None, raw_de=None):
    """Recorre las semanas cerradas en orden y arma la de ahora.

    `semanas` es lo de `puntos_por_semana()`; `actual`, el id de la semana en curso. Devuelve
    `{nivel, divs, ult, subidas}`: la división de cada uno para esta semana, las tablas de esta semana
    (`[división][grupo] = [[rapero, puntos, eventos], …]`), cómo cerró la última y cada subida
    (`[semana, rapero, división nueva]`).

    📈 Desde `CORTE_ELO`, `elo_al(semana)` da el ELO al CIERRE de esa semana (`{norm: {'elo', 'n'}}`; `None` = ahora,
    para la tabla en vivo) y `raw_de` pasa de esa clave al nombre de las filas. Ver `_semana_elo()`.
    """
    nivel, subidas, ult, mejor, subs = {}, [], None, {}, []
    cerradas = sorted(s for s in semanas if s < actual)
    if elo_al is not None:
        cerradas = sorted(set(cerradas) | {s for s in _lunes_desde(_corte(), actual)})
    for sem in cerradas:
        if elo_al is not None and sem >= _corte():
            ult = _semana_elo(sem, elo_al(sem), raw_de or {}, nivel, mejor, subidas, subs, pagar=sem != _corte())
            continue
        gente = semanas.get(sem) or {}
        mov = {}
        sube, baja = [], []
        for d, gs in _grupos(gente, nivel).items():
            for g in gs:
                o = _orden(g, gente)
                z = zona(len(o))
                if not z:
                    continue
                if d > 0:
                    for q in o[:z]:
                        mov[q] = d - 1
                        sube.append(q)
                if d < ENTRADA:
                    for q in o[-z:]:
                        mov[q] = d + 1
                        baja.append(q)
        for q in gente:
            nivel.setdefault(q, ENTRADA)
        for q, d in mov.items():
            nivel[q] = d
            if q in sube:
                subidas.append([sem, q, d])
        for q, d in nivel.items():
            mejor[q] = max(escalon(d), mejor.get(q, 0))
        ult = {'sem': sem, 'sube': sorted(sube), 'baja': sorted(baja)}
    if elo_al is not None and actual >= _corte():
        return {'nivel': nivel, 'divs': _tablas_elo(elo_al(None), raw_de or {}, nivel), 'ult': ult, 'subidas': subidas,
                'subs': subs, 'mejor': mejor}
    gente = semanas.get(actual) or {}
    divs = [[] for _ in NOMBRES]
    for d, gs in sorted(_grupos(gente, nivel).items()):
        for g in gs:
            divs[d].append([[q, round(gente[q][0]), gente[q][1]] for q in _orden(g, gente)])
    return {'nivel': nivel, 'divs': divs, 'ult': ult, 'subidas': subidas}


def _lunes_desde(desde, hasta):
    """Los ids de semana (lunes, `AAAA-MM-DD`) desde `desde` hasta antes de `hasta`: con el ELO, una semana sin
    ningún evento también cierra (el ELO no se movió, pero quien estaba provisional puede haber dejado de estarlo)."""
    try:
        d, h = dt.date.fromisoformat(desde), dt.date.fromisoformat(hasta)
    except (TypeError, ValueError):
        return []
    out = []
    while d < h:
        out.append(d.isoformat())
        d += dt.timedelta(days=7)
    return out


def _semana_elo(sem, elos, raw_de, nivel, mejor, subidas, subs, pagar=True):
    """📈 Cierra una semana por ELO: cada uno al tramo de su ELO —salvo los provisionales, que se quedan—, y anota
    como subida (que paga) sólo la primera vez que alguien llega a una división en la temporada.

    ⚠️ LA PRIMERA SEMANA POR ELO NO PAGA (`pagar=False`): es una reubicación, no una subida. Medido el 26/10/2026, con
    el ELO de ese día, cobrarían 75 personas a la vez —37.500 Puntos de Tienda— sólo por cambiar la regla. Cuenta igual
    para `mejor`: quien quedó en Tercera cobra recién al llegar a Segunda.

    💎 `mejor` es el ESCALÓN más alto (`escalon()`, de Hierro I a Mítico III). Cada escalón nuevo paga una vez: si es
    el I de una piedra va a `subidas` (`PREMIO`, y la insignia de ascenso); si es II o III, a `subs` (`PREMIO_SUB`).
    Saltar varios de una paga todos los del medio, como subir de a uno; la primera colocación no paga."""
    import elo as EL
    sube, baja = [], []
    for k, e in sorted(elos.items()):
        q = raw_de.get(k)
        if not q or e['n'] < _escalera()[2]:
            continue
        antes = nivel.get(q, ENTRADA)
        d = tramo(e['elo'])
        nuevo = escalon(d, subnivel(e['elo'], d))
        nivel[q] = d
        if d < antes:
            sube.append(q)
        elif d > antes:
            baja.append(q)
        # la primera vez que alguien queda ubicado (sale de provisional, o entra) es una COLOCACIÓN y no paga, igual que
        # la reubicación: si no, quien entra fuerte cobraría de golpe todos los escalones desde Hierro I
        if pagar and q in mejor:
            for x in range(mejor.get(q, 0) + 1, nuevo + 1):
                xd, xs = ENTRADA - x // 3, x % 3
                (subidas if xs == 0 else subs).append([sem, q, xd] if xs == 0 else [sem, q, xd, xs])
        mejor[q] = max(nuevo, mejor.get(q, 0))
    return {'sem': sem, 'sube': sorted(sube), 'baja': sorted(baja)}


def _tablas_elo(elos, raw_de, nivel):
    """📈 Las tablas de ahora: una por división, con todos los que están en ella por ELO en vivo. Cada fila es
    `[rapero, elo, batallas, división si cerrara ahora, subnivel, últimas]`: la división de si cerrara es para
    «subirías» / «bajarías» (un provisional no se mueve), y `últimas` son sus `elo.ULTIMAS` batallas con su +/−
    (`[cuánto, rival]`, la más nueva primero)."""
    import elo as EL
    divs = [[] for _ in NOMBRES]
    filas = {}
    for k, e in elos.items():
        q = raw_de.get(k)
        if not q:
            continue
        d = nivel.get(q, ENTRADA)
        a = tramo(e['elo']) if e['n'] >= _escalera()[2] else d
        h = [[x[0], raw_de.get(x[1], x[1])] for x in e.get('h') or []]
        filas.setdefault(d, []).append([q, e['elo'], e['n'], a, subnivel(e['elo'], a), h])
    for d, xs in filas.items():
        divs[d] = [sorted(xs, key=lambda f: (-f[1], -f[2], f[0]))]
    return divs


def correr(filas, ahora=None, aplicar=False):
    """Lo de esta semana desde las filas del paso 1c; con `aplicar`, a `datos/divisiones.json`."""
    import multiplicadores as MU
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    # ⚠️ EL ARRANQUE CORTA SÓLO CUANDO YA PASÓ: `MU._arranque()` lo da aunque sea del futuro, y en la prueba eso dejaba
    # afuera todas las filas (lo mismo que `precios._arranque()`)
    desde = MU._arranque()
    if desde and desde > ahora:
        desde = None
    if _PRUEBA is not None:
        # 🧪 la prueba en sombra arranca su día: las semanas de antes son de la T1 de siempre, no de la prueba (si no,
        # las cerraría con la regla vieja de los puntos y la tabla de ahora saldría con las divisiones de entonces)
        from comun import temporada as T
        pi = T._medianoche_et(_PRUEBA.isoformat())
        desde = max(desde, pi) if desde else pi
    sem, ini, fin = MU.periodo(ahora)
    fac = MU.factor_de(filas=filas)
    semanas = puntos_por_semana(filas, fac, MU.bonos(filas), MU.periodo, desde)
    elo_al = raw_de = None
    if sem >= _corte():
        elo_al, raw_de = (_elo_temporada_de if _temporada() else _elo_de)(filas, ahora)
    c = calcular(semanas, sem, elo_al, raw_de)
    out = {'_leeme': 'Las divisiones de la semana: las arma bot/divisiones.py en el paso 1c, enteras en cada corrida. '
                     'Las reglas y los números viven en ese archivo.',
           'sem': sem, 'fin': fin.astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
           'nombres': list(NOMBRES), 'zona': ZONA, 'premio': PREMIO,
           'divs': c['divs'], 'ult': c['ult'], 'subidas': c['subidas'], 'nivel': c['nivel']}
    # 🏆 LOS PUNTOS DE TEMPORADA DE LA SEMANA DE CADA UNO, aparte de las tablas (17/11/2026). Los tiers de las crews
    # (bot/crews_tiers.py) sumaban el número de cada fila de `divs`, y desde `CORTE_ELO` ese número es el ELO: cada
    # persona aportaba ~1.000 jugara o no (Follombia 8.532 con 8; Oro pide 30.000), y las semanas del 02/11 y el 09/11
    # cerraron con eso. Dlx: «Yes, fix it». Sólo quien jugó la semana, con los mismos puntos de siempre
    out['pts_sem'] = {q: int(round(v[0])) for q, v in sorted((semanas.get(sem) or {}).items()) if v and v[1]}
    # 📅 y por día, para «Por día» de la página de cada crew (bot/crews_tiers.py los suma por crew)
    out['pts_dia'] = puntos_por_dia(filas, fac, max(ini, desde) if desde else ini, fin)
    # 🎁 y en qué eventos jugó cada uno, para el dúo y el tren de las crews (bot/crews_tiers.py)
    out['ev_sem'] = eventos_por_semana(filas, max(ini, desde) if desde else ini, fin)
    if elo_al is not None:
        tr, an, pv = _escalera()
        out.update(modo='elo', tramos=list(tr), prov=pv, nombres=list(PIEDRAS), colores=list(COLOR_PIEDRA),
                   premio_sub=PREMIO_SUB, subs=c.get('subs') or [], mejor=c.get('mejor') or {})
        if _temporada():
            # 🪨 sólo desde la T2: lo que mide cada piedra (ya no son todas de 50), de qué ELO salen y el histórico
            out.update(anchos=list(an), escalera='temporada', historico=getattr(elo_al, 'historico', None) or {})
        cierre = mejor_al_cierre(filas, semanas, ahora) if _PRUEBA is None else None
        if cierre is not None:
            out['mejor_fin'] = cierre
    if aplicar:
        with io.open(SALIDA, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(out, f, ensure_ascii=False, indent=1, sort_keys=True)
            f.write('\n')
    return out


def mejor_al_cierre(filas, semanas, ahora, elos=None):
    """🏁 El escalón más alto de cada uno HASTA EL CIERRE de la temporada, o `None` si todavía no cerró.

    El premio de fin de temporada (`piedra_fin()`) sale de acá y no de `mejor`: el Ranking ELO sigue moviéndose en enero, y
    el que llega a Mítico el 10/01 no lo hizo en la T1. La última semana, que cierra el lunes de enero, cuenta con el ELO
    de la medianoche del 31. `elos`: la fábrica de `elo_al` (el self-check)."""
    from comun import temporada as T
    import multiplicadores as MU
    if not T.cerro(ahora):
        return None
    fin_t = fin_temporada()
    ult = MU.periodo(fin_t - dt.timedelta(seconds=1))[0]
    elo_al, raw_de = (elos or (_elo_temporada_de if _temporada() else _elo_de))(filas, fin_t)
    sig = (dt.date.fromisoformat(ult) + dt.timedelta(days=7)).isoformat()
    c = calcular({s: v for s, v in semanas.items() if s <= ult}, sig,
                 lambda s: elo_al(None if s is None or s >= ult else s), raw_de)
    return c.get('mejor') or {}


def _elo_de(filas, ahora):
    """`(elo_al, raw_de)` para `calcular()`: el ELO al cierre de cada semana (con las llaves de `datos/llaves_t1.json`) y
    de la clave del ELO al nombre que traen las filas."""
    import competencias as CO
    import elo as EL
    import multiplicadores as MU
    try:
        with io.open(os.path.join(BASE, 'datos', 'llaves_t1.json'), encoding='utf-8') as f:
            llaves = json.load(f) or {}
    except (OSError, ValueError):
        llaves = {}
    raw_de = {}
    for f in filas or []:
        if f[3]:
            raw_de.setdefault(CO.norm(f[3]), f[3])
    cache = {}

    def elo_al(sem):
        if sem not in cache:
            hasta = ahora if sem is None else MU.periodo(dt.datetime.fromisoformat(sem).replace(hour=17, tzinfo=dt.timezone.utc))[2]
            cache[sem] = EL.calcular(llaves, hasta)
        return cache[sem]
    return elo_al, raw_de


def _elo_temporada_de(filas, ahora):
    """🪨 Desde la T2: `(elo_al, raw_de)` con el ELO DE TEMPORADA (`bot/elo_temporada.py`), en UNA pasada con un corte al
    cierre de cada semana —el lunes siguiente: los eventos son de noche, después de las 11 AM—. `elo_al(None)` es el de
    ahora. Las llaves son las de todas las temporadas: el histórico, que da el nivel de cada evento, no se reinicia."""
    import competencias as CO
    import elo_temporada as ET
    import multiplicadores as MU
    raw_de = {}
    for f in filas or []:
        if f[3]:
            raw_de.setdefault(CO.norm(f[3]), f[3])
    lunes = _lunes_desde(_corte(), MU.periodo(ahora)[0])
    # 🏁 al calcular el cierre (`mejor_al_cierre()`), «ahora» es la medianoche en que terminó: nada de lo de después
    from comun import temporada as T
    hasta = dt.date.fromisoformat(T.FECHAS[T.ACTUAL][1]) + dt.timedelta(days=1) if ahora == fin_temporada() else None
    # 🧪 la prueba en sombra: desde su día y todos en 0 (Dlx: «todos inician de 0 ahora»), sin el arranque de nadie
    desde, arr = (_PRUEBA, {}) if _PRUEBA is not None else (ET.inicio(), ET.arranque())
    r = ET.calcular(ET.todas_las_llaves(), desde=desde, arranque=arr, hasta=hasta,
                    cortes=[dt.date.fromisoformat(s) + dt.timedelta(days=7) for s in lunes])
    ya = {k: {'elo': int(round(v['pts'])), 'n': v['n'], 'h': v['h']} for k, v in r['temp'].items()}

    def elo_al(sem):
        if sem is None:
            return ya
        return r['cortes'].get(dt.date.fromisoformat(sem) + dt.timedelta(days=7), ya)
    # 🪨 el histórico de cada uno que jugó la temporada, para su perfil (va con sus últimas batallas: `batallas_web()`)
    elo_al.historico = {raw_de[k]: v['elo'] for k, v in r['hist'].items() if k in raw_de}
    return elo_al, raw_de


def correr_prueba(filas, ahora=None, aplicar=False):
    """🧪 LA PRUEBA EN SOMBRA DEL ELO DE TEMPORADA (`elo_temporada.PRUEBA`; Dlx, 20/11/2026: «todos inician de 0 ahora, y
    vemos cómo funciona estos días», y que la vea «sólo yo»). Las divisiones como serán desde la T2 —las piedras de 65
    a 85, el área, la semana—, pero desde el día de la prueba y con todos en 0. Con `aplicar`, a
    `datos/divisiones_prueba.json`; `None` si la prueba no corre.

    ⚠️ NADIE LA LEE PARA PAGAR NI PARA DAR NADA: `tienda()`, las insignias, los apodos, los tiers de las crews y las
    copas leen `divisiones.json`. Sólo la página, con `?prev=elo` (`subir_web.py` → `web:divisiones` → `prueba`). Y
    por las dudas no lleva subidas: lo que habría pagado queda en `pagaria`, para medirlo."""
    global _PRUEBA
    import elo_temporada as ET
    ini = ET.en_prueba()
    if ini is None:
        return None
    _PRUEBA = ini
    try:
        out = correr(filas, ahora)
    finally:
        _PRUEBA = None
    out['_leeme'] = ('🧪 La prueba en sombra del ELO de temporada, desde el %s y con todos en 0: la arma '
                     'bot/divisiones.py (correr_prueba) en cada corrida y la ve sólo la página con ?prev=elo. No paga '
                     'nada: lo que habría pagado está en `pagaria`.' % ini.isoformat())
    out['prueba'] = ini.isoformat()
    out['pagaria'] = {'subidas': out.get('subidas') or [], 'subs': out.get('subs') or []}
    out['subidas'], out['subs'] = [], []
    if aplicar:
        with io.open(SALIDA_PRUEBA, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(out, f, ensure_ascii=False, indent=1, sort_keys=True)
            f.write('\n')
    return out


def leer(ruta=None):
    """`datos/divisiones.json`, o `{}`."""
    try:
        with io.open(ruta or SALIDA, encoding='utf-8') as f:
            return json.load(f) or {}
    except (OSError, ValueError):
        return {}


def fin_temporada(cual=None):
    """El instante en que termina la temporada (la medianoche ET del día después del último), o `None` si no se sabe."""
    from comun import temporada as T
    return T.instante(T.fin(cual))                       # 🏁 un solo lugar: `comun/temporada.fin()`


def piedra_fin(d, ahora=None):
    """`{quien: piedra}` (0 Hierro … 5 Mítico, de abajo arriba) de la temporada que TERMINÓ; `{}` antes de que termine.
    Sale de `mejor_fin`, el escalón más alto hasta el cierre (`mejor_al_cierre()`): el que llegó a Mítico y cayó a
    Diamante cobra Mítico, y lo que alguien suba en enero no cambia lo que cobra. Sin él todavía, de `mejor`."""
    fin = fin_temporada()
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    if fin is None or ahora < fin:
        return {}
    d = d or {}
    return {q: min(len(PIEDRAS) - 1, int(e) // 3)
            for q, e in ((d['mejor_fin'] if 'mejor_fin' in d else d.get('mejor')) or {}).items()}


def tienda(d, dids, ahora=None):
    """`{id: [discord_id, puntos, ms]}`: lo que paga cada subida, para el objeto (como `precios.tienda_mw()`).

    Se manda entero en cada corrida y el objeto lo reemplaza entero: una llave corregida cambia quién subió.
    """
    import multiplicadores as MU
    out = {}
    for sem, quien, div in (d or {}).get('subidas') or []:
        did = dids.get(quien)
        if not did or not PREMIO:
            continue
        try:
            # ⚠️ 17 UTC Y NO 12 (revisión del 05/10/2026): la semana cambia el lunes a las 11 AM ET, que son las 15 UTC
            # en verano y las 16 en invierno; las 12 caían en la semana ANTERIOR y el pago quedaba fechado una antes
            ini = dt.datetime.fromisoformat(sem).replace(hour=17, tzinfo=dt.timezone.utc)
        except ValueError:
            continue
        fin = MU.periodo(ini)[2]
        out['%s:%s' % (sem, quien)] = [did, PREMIO, int(fin.timestamp() * 1000)]
    # 💎 los subniveles (II y III de cada piedra), cada uno una vez
    for sem, quien, div, s in (d or {}).get('subs') or []:
        did = dids.get(quien)
        if not did or not PREMIO_SUB:
            continue
        try:
            ini = dt.datetime.fromisoformat(sem).replace(hour=17, tzinfo=dt.timezone.utc)
        except ValueError:
            continue
        fin = MU.periodo(ini)[2]
        out['%s:%s:%d%d' % (sem, quien, div, s)] = [did, PREMIO_SUB, int(fin.timestamp() * 1000)]
    # 💎 el premio de fin de temporada, según la piedra más alta (`PREMIO_FIN`), una vez y recién al terminar
    from comun.temporada import ACTUAL
    ft = fin_temporada()
    for quien, p in piedra_fin(d, ahora).items():
        did, monto = dids.get(quien), PREMIO_FIN[p]
        if did and monto and ft:
            out['fin:%s:%s' % (ACTUAL, quien)] = [did, monto, int(ft.timestamp() * 1000)]
    return out


def para_web(d):
    """Lo que viaja en el lobby: la semana, cuándo cierra, las tablas de ahora, cómo cerró la anterior y en qué
    división está cada uno (`v`).

    🔴 UNA SEMANA RECIÉN EMPEZADA NO ES «NO HAY DIVISIONES». Devolvía `None` si nadie había jugado todavía, así que
    cada lunes a las 11 AM las divisiones desaparecían de la página —la pestaña del Ranking y la previa del Inicio—
    hasta que se procesara el primer evento (05/10/2026, la primera semana nueva). Ahora viajan igual, vacías, con cómo
    cerró la anterior y la división de cada uno; `None` sólo si nunca hubo nada."""
    if not d or not (any(d.get('divs') or []) or d.get('ult') or d.get('nivel')):
        return None
    out = {'sem': d.get('sem'), 'fin': d.get('fin'), 'n': d.get('nombres') or list(NOMBRES), 'z': d.get('zona', ZONA),
           'p': d.get('premio', PREMIO), 'd': d.get('divs'), 'u': d.get('ult'), 'v': d.get('nivel') or {}}
    if d.get('modo') == 'elo':
        out.update(m='elo', t=d.get('tramos') or list(TRAMOS), pv=d.get('prov'), c=d.get('colores') or list(COLOR_PIEDRA),
                   ps=d.get('premio_sub', PREMIO_SUB))
        if d.get('escalera') == 'temporada':
            # 🪨 desde la T2 (sólo entonces, así el lobby de la T1 no cambia ni un byte): el ancho de cada piedra, de
            # arriba abajo, para los subniveles de la página, y que el número es el ELO de temporada
            out.update(a=d.get('anchos'), et=1)
        # 📦 EN MODO ELO EL LOBBY VA SIN `v` NI LAS ÚLTIMAS BATALLAS (09/11/2026). El lobby se pasó de su tope (51,0 KB
        # contra 52.000 bytes) y lo que creció fue esto: +6,2 KB en una semana, porque el ELO es de toda la temporada y
        # cada fila suma a alguien. `v` (la división de 629 personas, 2,9 KB) sólo lo leen las pantallas de la semana
        # por puntos (`SemanaNueva`, `TuSemana` de web/src/divisiones.jsx), que con `m: 'elo'` no se dibujan. Y las
        # últimas batallas de cada fila (`f[5]`, 3,7 KB) se ven sólo las TUYAS, en Ranking → Divisiones: van a
        # `batallas_web()` → `web:divisiones` (`/api/divisiones`), que esa pestaña pide al abrirse. La previa del
        # Inicio, la escalera y las tablas siguen con lo de acá: las cinco primeras columnas de cada fila
        out.pop('v', None)
        out['d'] = [[[f[:5] for f in g] for g in gs or []] for gs in out['d'] or []]
    return out


def batallas_web(d):
    """⚔️ Las últimas batallas de cada uno en el Ranking ELO, `{rapero: [[cuánto, rival], …]}` (la más nueva primero),
    o `None` fuera del modo ELO. Es la columna `f[5]` que `para_web()` le saca al lobby: va a `web:divisiones`
    (`bot/subir_web.py`, `CLAVE_DIVISIONES`) y la pide Ranking → Divisiones para «Tus últimas batallas»."""
    if not d or d.get('modo') != 'elo':
        return None
    out = {f[0]: f[5] for gs in d.get('divs') or [] for g in gs or [] for f in g
           if len(f) > 5 and f[5]}
    if d.get('escalera') == 'temporada':
        # 🪨 desde la T2, el HISTÓRICO de cada uno, para su perfil: en el lobby no entra (está en su tope), y esto se pide
        # sólo al abrirse. `_hist` no es el nombre de nadie, así que la pestaña de Divisiones no lo ve
        out['_hist'] = d.get('historico') or {}
    return out


# ── self-check ───────────────────────────────────────────────────────────
def _self_check():
    fallas = []

    def ok(c, que):
        print('  %s %s' % ('✅' if c else '❌', que))
        if not c:
            fallas.append(que)

    utc = dt.timezone.utc
    l0 = dt.datetime(2026, 10, 5, 15, 0, tzinfo=utc)          # lunes 11 AM ET

    def periodo(t):
        k = int((t - l0).total_seconds() // (7 * 86400))
        ini = l0 + dt.timedelta(days=7 * k)
        return ini.strftime('%Y-%m-%d'), ini, ini + dt.timedelta(days=7)

    # semana 1: 40 personas → Sexta en dos grupos (30 y 10)
    filas = []
    for i in range(40):
        t = l0 + dt.timedelta(hours=1 + i)
        filas.append((100 + i, 'FFA', t, 'p%02d' % i, 1000 - i * 10))
    s = puntos_por_semana(filas, periodo=periodo)
    c = calcular(s, periodo(l0 + dt.timedelta(days=8))[0])
    ok(c['nivel']['p00'] == ENTRADA - 1 and c['nivel']['p04'] == ENTRADA - 1 and c['nivel']['p05'] == ENTRADA,
       'en el grupo de 30 suben los 5 primeros')
    ok(c['nivel']['p30'] == ENTRADA - 1 and c['nivel']['p32'] == ENTRADA - 1 and c['nivel']['p33'] == ENTRADA,
       'en el de 10 suben 3 (un tercio), y en Sexta nadie baja')
    ok(len(c['subidas']) == 8 and c['ult']['baja'] == [], 'las ocho subidas, para la Tienda y las insignias')
    # semana 2: los que subieron juegan en Quinta; uno de Quinta saca 0 y otro no juega
    l1 = l0 + dt.timedelta(days=7)
    filas2 = filas + [(200 + i, 'FFA', l1 + dt.timedelta(hours=1 + i), q, 500 + i) for i, q in
                      enumerate(['p00', 'p01', 'p02', 'p03', 'p04', 'p30', 'p31', 'p10'])]
    s2 = puntos_por_semana(filas2, periodo=periodo)
    act = periodo(l1 + dt.timedelta(days=1))[0]
    c2 = calcular(s2, act)
    quinta = c2['divs'][ENTRADA - 1]
    ok(len(quinta) == 1 and [x[0] for x in quinta[0]][:2] == ['p31', 'p30'] and len(quinta[0]) == 7,
       'esta semana: Quinta con los siete que jugaron, ordenados por puntos')
    ok([x[0] for x in c2['divs'][ENTRADA][0]] == ['p10'], 'y el de Sexta que jugó, solo en su grupo')
    ok(c2['nivel'].get('p32') == ENTRADA - 1, 'quien no jugó esta semana se queda en su división')
    # el multiplicador y los bonos cuentan
    s3 = puntos_por_semana([(1, 'FFA', l0 + dt.timedelta(hours=1), 'a', 100)], factor=lambda *a: 2,
                           bonos={'a': {'pts': 50, 'por': [[periodo(l0)[0], 'pasaporte', 50]]}}, periodo=periodo)
    ok(s3[periodo(l0)[0]]['a'][0] == 250, 'el multiplicador y los bonos de la semana suman')
    ok(zona(30) == 5 and zona(10) == 3 and zona(2) == 0, 'cuántos suben y bajan según el tamaño del grupo')
    # 153 en Sexta: 30·30·30·30·30·3 -> el de tres se suma al último, y nadie queda dos veces
    g153 = {'q%03d' % i: [1, 1, l0 + dt.timedelta(minutes=i)] for i in range(153)}
    gs = _grupos(g153, {})[ENTRADA]
    ok([len(g) for g in gs] == [30, 30, 30, 30, 33] and len({q for g in gs for q in g}) == 153,
       'un último grupo chico se suma al anterior, sin repetir a nadie')
    t = tienda({'subidas': [['2026-10-05', 'p00', 4], ['2026-10-05', 'nadie', 4]]}, {'p00': '111'})
    ok(list(t) == ['2026-10-05:p00'] and t['2026-10-05:p00'][:2] == ['111', PREMIO], 'subir paga, a quien tiene Discord')
    # 💎 el premio de fin de temporada: por la piedra más alta, y recién cuando termina
    fin_t = fin_temporada()
    dm = {'mejor': {'m': 16, 'h': 1, 'z': 7}}
    ok(not piedra_fin(dm, fin_t - dt.timedelta(minutes=1)), 'antes de que termine la temporada, no paga nada')
    ok(piedra_fin(dict(dm, mejor_fin={'m': 13}), fin_t) == {'m': 4} and piedra_fin({'mejor': {'m': 16}, 'mejor_fin': {}}, fin_t) == {},
       '🏁 al terminar manda `mejor_fin`, lo de antes del cierre: subir en enero no cambia lo que se cobra')
    # 🏁 el cierre: Ana está en 1040 al empezar la última semana, en 1101 a la medianoche del 31 y en 1160 en enero
    _pide = []

    def _fab(_filas, _hasta):
        _pide.append(_hasta)
        return (lambda s: {'ana': {'elo': 1101 if s is None else 1160 if s > '2026-12-28' else 1040, 'n': 20}}), {'ana': 'Ana'}
    ok(mejor_al_cierre([], {}, fin_t - dt.timedelta(seconds=1), _fab) is None and not _pide, 'antes del cierre no se calcula nada')
    ok(mejor_al_cierre([], {}, fin_t + dt.timedelta(days=9), _fab) == {'Ana': escalon(1, subnivel(1101, 1))} and _pide == [fin_t],
       'después, el escalón más alto hasta la medianoche del 31, con el ELO de ese instante y nunca el de enero')
    tf = tienda(dm, {'m': '1', 'h': '2', 'z': '3'}, fin_t + dt.timedelta(minutes=1))
    ok(tf.get('fin:t1:m', [0, 0])[1] == PREMIO_FIN[5] and tf.get('fin:t1:z', [0, 0])[1] == PREMIO_FIN[2]
       and 'fin:t1:h' not in tf, 'al terminar: Mítico 3.500, Zafiro 600, Hierro nada (paga 0)')
    # 📈 por ELO: dos semanas cerradas y la de ahora
    ok(tramo(1200) == 0 and tramo(1150) == 0 and tramo(1149) == 1 and tramo(999) == 4 and tramo(800) == ENTRADA,
       'el tramo: 1150 es Primera, 1149 Segunda, 999 Quinta, menos de 950 Sexta')
    ELOS = {'2026-11-02': {'a': {'elo': 1160, 'n': 9}, 'b': {'elo': 1040, 'n': 9}, 'c': {'elo': 1200, 'n': 2}},
            '2026-11-09': {'a': {'elo': 1090, 'n': 12}, 'b': {'elo': 1101, 'n': 12}, 'c': {'elo': 1200, 'n': 6}},
            '2026-11-16': {'a': {'elo': 1155, 'n': 14}, 'b': {'elo': 1101, 'n': 12}, 'c': {'elo': 1190, 'n': 7}},
            None: {'a': {'elo': 1155, 'n': 14}, 'b': {'elo': 1101, 'n': 12}, 'c': {'elo': 1190, 'n': 7}}}
    raw = {'a': 'A', 'b': 'B', 'c': 'C'}
    ce = calcular({'2026-10-26': {}}, '2026-11-23', ELOS.get, raw)
    ok(ce['nivel'] == {'A': 0, 'B': 1, 'C': 0}, 'cada uno en el tramo de su ELO al último cierre')
    pagas = [(x[0], x[1], x[2]) for x in ce['subidas']]
    ok(subnivel(1000) == 0 and subnivel(1016) == 0 and subnivel(1017) == 1 and subnivel(1049) == 2 and subnivel(1300) == 2
       and subnivel(900) == 0 and subnivel(940) == 2, 'los subniveles: tercios del tramo; Mítico se queda en III, Hierro arranca en I')
    ok(escalon(ENTRADA, 0) == 0 and escalon(0, 2) == 17, 'la escalera entera: de Hierro I (0) a Mítico III (17)')
    ok(not any(x[0] == CORTE_ELO for x in ce['subidas'] + ce['subs']) and ce['nivel']['A'] == 0,
       'la primera semana por ELO reubica y no paga (A queda en Primera sin cobrar)')
    ok(('2026-11-09', 'B', 1) in pagas and ('2026-11-16', 'A', 0) not in pagas,
       'subir paga la primera vez que llegas (B a Segunda); volver a una a la que ya llegaste, no (A)')
    ok(ce['nivel']['C'] == 0 and not any(x[1] == 'C' for x in ce['subidas'] + ce['subs']),
       'con 2 batallas es provisional y no se mueve; con 6 queda en Mítico, y esa primera colocación no paga')
    sb = [tuple(x) for x in ce['subs']]
    ok(('2026-11-09', 'B', 2) in pagas and ('2026-11-09', 'B', 2, 1) in sb and ('2026-11-09', 'B', 2, 2) in sb,
       'saltar varios escalones paga los del medio: B de Zafiro III a Diamante I cobra Rubí I, II, III y Diamante I')
    t2 = tienda({'subs': [['2026-11-09', 'p00', 1, 2]]}, {'p00': '111'})
    ok(list(t2.values())[0][:2] == ['111', PREMIO_SUB], 'un subnivel paga %d' % PREMIO_SUB)
    ok(ce['ult']['sem'] == '2026-11-16' and ce['ult']['sube'] == ['A'], 'cómo cerró la última semana')
    ok([f[0] for f in ce['divs'][0][0]] == ['C', 'A'] and ce['divs'][1][0][0][:5] == ['B', 1101, 12, 1, 0],
       'la tabla de ahora: una por división, por ELO')
    # 📦 lo que viaja en el lobby en modo ELO: sin `v` y sin las últimas batallas, que van aparte (09/11/2026)
    de = dict(ce, modo='elo', divs=[[[f[:5] + [[[12, 'X']]] for f in g] for g in gs] for gs in ce['divs']])
    we, be = para_web(de), batallas_web(de)
    ok(we['m'] == 'elo' and 'v' not in we and all(len(f) == 5 for gs in we['d'] for g in gs for f in g)
       and [f[:5] for f in we['d'][1][0]] == [f[:5] for f in de['divs'][1][0]],
       'el lobby del ELO va sin `v` y con las cinco primeras columnas de cada fila')
    ok(be == {f[0]: [[12, 'X']] for gs in de['divs'] for g in gs for f in g} and batallas_web(c) is None
       and 'v' in (para_web(c) or {}), 'las últimas batallas van aparte; fuera del ELO, `v` se queda y no hay aparte')
    # 🪨 DESDE LA T2: la escalera del ELO de temporada (`bot/elo_temporada.py`), con la T2 simulada
    import elo_temporada as ET
    ok(_escalera() == (TRAMOS, (50,) * len(NOMBRES), __import__('elo').PROVISIONAL) and _corte() == CORTE_ELO,
       'en la T1, la escalera de siempre: tramos de 50 sobre el ELO de hoy, desde el 02/11')
    antes = (globals()['_temporada'], ET.inicio)
    globals()['_temporada'] = lambda: True
    ET.inicio = lambda temp=None: dt.date(2027, 1, 1)
    try:
        ok(_escalera() == ((375, 290, 210, 135, 65), (85, 85, 80, 75, 70, 65), 0),
           'desde la T2: las piedras del ELO de temporada (65 a 85 desde 0) y sin provisional')
        ok(all(tramo(x) == ENTRADA - ET.piedra(x) and subnivel(x) == ET.subnivel(x) for x in range(0, 600)),
           'la división y el subnivel de cada número son los mismos que da bot/elo_temporada.py')
        ok(_corte() == '2026-12-28', 'las semanas arrancan con la de la temporada (la del 01/01, que empieza el 28/12)')
        dt2 = dict(de, tramos=list(_escalera()[0]), anchos=list(_escalera()[1]), prov=0, escalera='temporada')
        w2 = para_web(dt2)
        ok(w2['t'] == [375, 290, 210, 135, 65] and w2['a'] == [85, 85, 80, 75, 70, 65] and w2['pv'] == 0 and w2['et'] == 1
           and 'a' not in we and 'et' not in we, 'el lobby lleva el ancho de cada piedra sólo desde la T2')
        bh = batallas_web(dict(dt2, historico={'Oasis': 1339}))
        ok(bh['_hist'] == {'Oasis': 1339} and '_hist' not in (batallas_web(de) or {}),
           'el histórico viaja con las últimas batallas (para el perfil), sólo desde la T2')
    finally:
        globals()['_temporada'], ET.inicio = antes
    # 🧪 LA PRUEBA EN SOMBRA (`correr_prueba()`): la escalera de la T2 desde el día de la prueba, todos en 0, aparte
    viejo_l, viejo_p = ET.todas_las_llaves, ET.en_prueba
    try:
        ET.todas_las_llaves = lambda base=None: {'1': ET._ev('2026-11-21', [('Final', [(('A', 'B'), 'A')])],
                                                              [('A', 'Campeón'), ('B', 'Subcampeón')])}
        ET.en_prueba = lambda temp=None: None
        ok(correr_prueba([], l0) is None, 'sin prueba en sombra, no hay nada aparte')
        ET.en_prueba = lambda temp=None: dt.date(2026, 11, 20)
        t21 = dt.datetime(2026, 11, 22, 2, 0, tzinfo=utc)           # el sábado 21 a las 9 PM ET
        pr = correr_prueba([(1, 'FFA', t21, 'A', 100), (1, 'FFA', t21, 'B', 50),
                            (0, 'FFA', t21 - dt.timedelta(days=30), 'B', 900)], t21 + dt.timedelta(hours=1))
        fp = {f[0]: f for gs in pr['divs'] for g in gs for f in g}
        ok(pr['prueba'] == '2026-11-20' and pr['escalera'] == 'temporada' and pr['tramos'] == [375, 290, 210, 135, 65]
           and fp['A'][1] > 0 and fp['B'][1] == 0 and pr['ult'] is None and pr['nivel'] == {},
           'la prueba: el ELO de temporada desde su día y todos en 0 (A ganó, B quedó en 0, y la semana de antes no '
           'se cierra con la regla vieja)')
        ok(_PRUEBA is None and _escalera()[0] == TRAMOS and _corte() == CORTE_ELO,
           'al terminar la prueba, todo vuelve a la T1')
        ok(pr['subidas'] == [] and pr['subs'] == [] and 'pagaria' in pr,
           'la prueba nunca paga: lo que habría pagado queda en `pagaria`')
    finally:
        ET.todas_las_llaves, ET.en_prueba = viejo_l, viejo_p
    # 🎁 los eventos de la semana de cada uno (el dúo y el tren de las crews): sin repetir, sólo los de esa semana
    ev = eventos_por_semana([(7, 'FFA', l0 + dt.timedelta(hours=2), 'ana', 10), (7, 'FFA', l0 + dt.timedelta(hours=3), 'ana', 5),
                             (9, 'FFA', l0 + dt.timedelta(days=2), 'ana', 1), (8, 'FFA', l0 + dt.timedelta(days=8), 'ana', 1),
                             (9, 'DRA', l0 + dt.timedelta(days=2), 'bea', 0)], l0, l0 + dt.timedelta(days=7))
    ok(ev == {'ana': [7, 9], 'bea': [9]}, 'los eventos de la semana: sin repetir y sin los de otra semana')
    print('\n  %s' % ('todo ok' if not fallas else '%d fallaron' % len(fallas)))
    return not fallas


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        print('\n══ LAS DIVISIONES ══')
        return 0 if _self_check() else 1
    d = leer()
    if not d:
        print('   todavía no hay divisiones: las arma el paso 1c del ciclo (sheet/rankings.py --escribir)')
        return 0
    print('   semana del %s · cierra %s' % (d.get('sem'), d.get('fin')))
    for i, gs in enumerate(d.get('divs') or []):
        if gs:
            print('   %-8s %d grupo(s) · %d jugando' % (NOMBRES[i], len(gs), sum(len(g) for g in gs)))
    if d.get('ult'):
        print('   la semana del %s: subieron %d y bajaron %d' % (d['ult']['sem'], len(d['ult']['sube']),
                                                              len(d['ult']['baja'])))
    return 0


if __name__ == '__main__':
    sys.exit(main())
