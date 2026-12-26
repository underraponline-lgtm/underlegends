# -*- coding: utf-8 -*-
"""📦 LA COPIA DE LOS DOS POOLS AL CERRAR LA TEMPORADA (22/12/2026).

    python sheet/cerrar_pools.py             dice qué haría hoy
    python sheet/cerrar_pools.py --aplicar   lo que corre el ciclo, después de armar los pools (paso 2 de bot/pipeline.py)
    python sheet/cerrar_pools.py --rehacer   la vuelve a sacar aunque ya haya cerrado, a mano
    python sheet/cerrar_pools.py --auto      el self-check, sin red

`datos/temporada_pool.json` y `datos/competitivo_pool.json` son los números finales de cada carta —OVR, Score, las cinco
dimensiones, los puestos— y son los únicos que se REESCRIBEN: los resultados y las vitrinas ya quedan en `datos/<temp>_*.json`.
Sin esta copia, la Histórica y la Prime no tienen de dónde sacar la T1. Quedan en `datos/<temp>_temporada_pool.json` y
`datos/<temp>_competitivo_pool.json`.

🔑 LA VENTANA: se rehace en cada corrida desde el último día de la temporada hasta las 3 AM ET del día siguiente, que es
cuando el ciclo para por la madrugada. Así entra lo que se compite la última noche y termina después de la medianoche. Si en
esa ventana no corrió ninguna vez, la saca la primera corrida de después, y lo dice: tarde es mejor que nunca.

🏁 Y DESPUÉS, MIENTRAS LA TEMPORADA SIGA SIENDO LA DE AHORA, SIGUE AL POOL (25/12/2026). Desde el cierre lo de enero ya no
entra al pool (`comun/temporada.fin()`), así que si cambia es porque se corrigió una llave de diciembre o el nombre de
alguien, y eso es de esta temporada. Al pasar a la siguiente (`ACTUAL`), queda fija.

⚠️ NUNCA GUARDA UN POOL VACÍO NI ACHICA LA COPIA A MENOS DE LA MITAD: un pool roto esa noche se llevaría la temporada.
"""
import datetime as dt
import io
import json
import os
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BASE)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

POOLS = ('temporada_pool.json', 'competitivo_pool.json')
#: cuántas horas después de la medianoche del cierre se sigue rehaciendo
GRACIA_H = 3


def ventana(temp, fechas=None):
    """`(desde, hasta)` en UTC, o `None` si la temporada no tiene fechas."""
    from comun import temporada as T
    f = (T.FECHAS if fechas is None else fechas).get(temp)
    if not f:
        return None
    sigue = (dt.date.fromisoformat(f[1]) + dt.timedelta(days=1)).isoformat()
    return T._medianoche_et(f[1]), T._medianoche_et(sigue) + dt.timedelta(hours=GRACIA_H)


def _leer(ruta):
    try:
        with io.open(ruta, encoding='utf-8') as f:
            return json.load(f) or []
    except (OSError, ValueError):
        return []


def toca(ahora, v, hay_copia):
    """`'ventana'` · `'tarde'` (cerró sin copia) · `''`. Pura."""
    if not v or ahora < v[0]:
        return ''
    if ahora < v[1]:
        return 'ventana'
    return '' if hay_copia else 'tarde'


def cerrar(temp=None, ahora=None, base=BASE, aplicar=False, rehacer=False, fechas=None):
    """`[(archivo, qué)]`. Escribe sólo con `aplicar`."""
    from comun import temporada as T
    temp = temp or T.ACTUAL
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    v = ventana(temp, fechas)
    out = []
    for n in POOLS:
        src, dst = os.path.join(base, 'datos', n), os.path.join(base, 'datos', '%s_%s' % (temp, n))
        copia = _leer(dst)
        por = 'a mano' if rehacer and v and ahora >= v[0] else toca(ahora, v, bool(copia))
        pool = _leer(src)
        if not por and v and ahora >= v[1] and pool != copia:
            por = 'corregida'
        if not por:
            continue
        if not pool or len(pool) * 2 < len(copia):
            out.append((os.path.basename(dst), '⚠️ no la toco: el pool trae %d y la copia tiene %d' % (len(pool), len(copia))))
            continue
        if aplicar:
            with io.open(src, encoding='utf-8', newline='') as f:
                texto = f.read()
            with io.open(dst, 'w', encoding='utf-8', newline='') as f:
                f.write(texto)
        out.append((os.path.basename(dst), '%s%d raperos' % ('⚠️ cerró sin copia, la saco tarde: ' if por == 'tarde' else
                                                             'cambió algo de la temporada cerrada, la copia lo sigue: ' if por == 'corregida'
                                                             else '', len(pool))))
    return out


def _self_check():
    import tempfile
    mal = 0

    def ok(cond, que):
        nonlocal mal
        mal += not cond
        print('   %s %s' % ('ok' if cond else '🔴', que))

    F = {'t9': ('2026-09-22', '2026-12-31')}
    u = lambda *a: dt.datetime(*a, tzinfo=dt.timezone.utc)  # noqa: E731
    v = ventana('t9', F)
    ok(v == (u(2026, 12, 31, 5), u(2027, 1, 1, 8)), 'la ventana va del 31/12 a las 00:00 al 01/01 a las 3 AM, hora del este')
    ok(toca(u(2026, 12, 31, 4, 59), v, False) == '' and toca(u(2027, 1, 1, 7, 59), v, True) == 'ventana'
       and toca(u(2027, 1, 1, 8), v, True) == '' and toca(u(2027, 1, 1, 16), v, False) == 'tarde' and toca(u(2027, 1, 1), None, False) == '',
       'antes no, en la ventana siempre, después sólo si falta')
    with tempfile.TemporaryDirectory() as tmp:
        os.makedirs(os.path.join(tmp, 'datos'))

        def pone(n, x):
            with io.open(os.path.join(tmp, 'datos', n), 'w', encoding='utf-8') as f:
                json.dump(x, f)
        lee = lambda n: _leer(os.path.join(tmp, 'datos', n))  # noqa: E731
        for n in POOLS:
            pone(n, [{'raw': 'Ñandú', 'ev': i} for i in range(10)])
        cerrar('t9', u(2027, 1, 1, 1), tmp, True, fechas=F)
        ok(all(len(lee('t9_' + n)) == 10 for n in POOLS), 'la última noche quedan las dos copias')
        ok(cerrar('t9', u(2027, 1, 1, 17), tmp, True, fechas=F) == [], 'al día siguiente, si el pool no cambió, no hace nada')
        for n in POOLS:
            pone(n, [{'raw': 'Otro'}] * 12)
        cerrar('t9', u(2027, 1, 9, 17), tmp, True, fechas=F)
        ok(all(len(lee('t9_' + n)) == 12 for n in POOLS), '🏁 una llave de diciembre corregida en enero llega a la copia')
        ok(len(cerrar('t9', u(2027, 1, 9, 17), tmp, True, rehacer=True, fechas=F)) == 2, 'y con --rehacer, siempre')
        for n in POOLS:
            pone(n, [{'raw': 'Uno'}] * 5)
        cerrar('t9', u(2027, 1, 9, 17), tmp, True, fechas=F)
        ok(all(len(lee('t9_' + n)) == 12 for n in POOLS), 'un pool a menos de la mitad no la achica')
        for n in POOLS:
            pone(n, [])
        cerrar('t9', u(2026, 12, 31, 20), tmp, True, fechas=F)
        ok(all(len(lee('t9_' + n)) == 12 for n in POOLS), 'un pool vacío no se lleva la copia')
    from comun.temporada import ACTUAL
    with io.open(os.path.join(BASE, 'bot', 'ci', 'guardar.sh'), encoding='utf-8') as f:
        g = f.read()
    ok(all('datos/%s_%s' % (ACTUAL, n) in g for n in POOLS), 'guardar.sh commitea las dos copias de la %s' % ACTUAL.upper())
    return mal


if __name__ == '__main__':
    if '--auto' in sys.argv:
        sys.exit(1 if _self_check() else 0)
    _ap = '--aplicar' in sys.argv or '--rehacer' in sys.argv
    _r = cerrar(aplicar=_ap, rehacer='--rehacer' in sys.argv)
    for _n, _q in _r:
        print('   📦 %s: %s%s' % (_n, _q, '' if _ap else '  (sin --aplicar: no escribí)'))
    if not _r:
        print('   📦 la copia de los pools: hoy no toca')
