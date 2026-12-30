# -*- coding: utf-8 -*-
"""🧯 EL MODO AHORRO: si el día se acerca al tope gratis de Cloudflare, el bot y la página bajan el ritmo solos (30/12/2026).

    python bot/ahorro.py            # mide y dice en qué nivel está
    python bot/ahorro.py --aplicar  # y se lo cuenta al Worker (lo corre cada vuelta del ciclo, desde alertar.py)
    python bot/ahorro.py --auto

Dlx, 30/12/2026: «que el sistema se mantenga por sí solo, ese es el objetivo… en caso de una emergencia». Medido ese día: el 27/12 se
escribieron 97.103 filas de 100.000, y el 28/12 se leyeron 5,34 millones de 5: 4.388 pedidos fallaron hasta las 7 PM ET. Hasta hoy eso
sólo le llegaba a Dlx por mensaje (`alertar.py`), y frenarlo era a mano.

Los topes son de TODA la cuenta y por día de Cloudflare (UTC, o sea 7 PM ET en invierno):
  pedidos    página + bot      100.000
  leidas     filas del objeto  5.000.000
  escritas   filas del objeto  100.000
  objeto     pedidos al objeto 100.000

Nivel 1 (70 %): se deja de contar lo que sólo sirve para mirar números —los pasos, los toques, qué sección se abre— y la página pregunta
más espaciado. Nivel 2 (88 %): además, más espaciado todavía y un mensaje a Dlx. ⚠️ Lo que alguien HACE —votar, cobrar, anotarse, rendir
el examen— no se frena nunca: el ahorro existe para que eso siga andando.
"""
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)

WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
UNO, DOS = 70, 88
NOMBRE = {'pedidos': 'los pedidos del día', 'leidas': 'las lecturas de la base', 'escritas': 'lo que se escribe en la base',
          'objeto': 'los pedidos a la base'}


def topes():
    from cuotas import LIM
    return {'pedidos': LIM['worker_peticiones_dia'], 'leidas': LIM['do_filas_leidas_dia'], 'escritas': LIM['do_filas_escritas_dia'],
            'objeto': LIM['do_pedidos_dia']}


def nivel(uso, tope):
    """`(nivel, lo que manda, su porcentaje)`. Lo que no se pudo medir no cuenta. Pura"""
    p = [(100.0 * uso[k] / tope[k], k) for k in tope if isinstance((uso or {}).get(k), (int, float))]
    if not p:
        return 0, '', 0
    a, k = max(p)
    return (2 if a >= DOS else 1 if a >= UNO else 0), k, round(a)


def medir(s):
    """Lo gastado hoy (UTC) en toda la cuenta, o `None` si Cloudflare no contesta"""
    import datetime
    import requests
    from cuotas import CUENTA
    hoy = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d')
    f = 'filter:{date_geq:"%s"}' % hoy
    q = ('{ viewer { accounts(filter:{accountTag:"%s"}) { w: workersInvocationsAdaptive(limit:100, %s) { sum { requests } }'
         ' g: pagesFunctionsInvocationsAdaptiveGroups(limit:100, %s) { sum { requests } }'
         ' d: durableObjectsPeriodicGroups(limit:20, %s) { sum { rowsRead rowsWritten } }'
         ' o: durableObjectsInvocationsAdaptiveGroups(limit:20, %s) { sum { requests } } } } }' % (CUENTA, f, f, f, f))
    try:
        r = requests.post('https://api.cloudflare.com/client/v4/graphql', headers=dict(s.headers), json={'query': q}, timeout=40).json()
        a = r['data']['viewer']['accounts'][0]
        suma = lambda k, c: sum(x['sum'][c] for x in a[k])                            # noqa: E731
        return {'dia': hoy, 'pedidos': suma('w', 'requests') + suma('g', 'requests'), 'leidas': suma('d', 'rowsRead'),
                'escritas': suma('d', 'rowsWritten'), 'objeto': suma('o', 'requests')}
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude medir el gasto del día (%s)' % str(e)[:100])
        return None


def aplicar(uso, n, que, pct):
    """El nivel, al objeto y a la señal de la página (`/avisos/ahorro-ciclo`). Devuelve si llegó"""
    import requests
    import clave_ciclo as CC
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        return False
    r = requests.post(WORKER + '/avisos/ahorro-ciclo', headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'},
                      json={'dia': uso['dia'], 'n': n, 'que': que, 'pct': pct}, timeout=30)
    return r.status_code == 200


def correr(aplica=True, avisar=None, resuelto=None):
    from subir_cartas import sesion
    uso = medir(sesion())
    if not uso:
        return None
    n, que, pct = nivel(uso, topes())
    print('   🧯 gasto de hoy: %s · nivel %d' % (' · '.join('%s %d %%' % (k, 100 * uso[k] / t) for k, t in topes().items()), n))
    if aplica and not aplicar(uso, n, que, pct):
        print('   ⚠️ el Worker no recibió el nivel de ahorro')
    # las lecturas ya tienen su propio mensaje, con su ritmo (`alertar.py`)
    if n == 2 and que != 'leidas' and avisar:
        avisar('cupo', 'Hoy ya se gastó el %d %% de %s que Cloudflare da gratis. La página y el bot bajaron el ritmo solos para llegar a '
               'las 7 PM (hora del este), cuando se renueva. No hay que hacer nada.' % (pct, NOMBRE[que]))
    elif n < 2 and resuelto:
        resuelto('cupo', 'El gasto del día volvió a tener margen.')
    return n


def _auto():
    t = topes()
    assert t == {'pedidos': 100000, 'leidas': 5000000, 'escritas': 100000, 'objeto': 100000}, t
    assert nivel({'pedidos': 1000, 'leidas': 10, 'escritas': 5, 'objeto': 7}, t) == (0, 'pedidos', 1)
    assert nivel({'pedidos': 45000, 'leidas': 2.2e6, 'escritas': 97103, 'objeto': 7}, t) == (2, 'escritas', 97)      # el 27/12/2026
    assert nivel({'pedidos': 76000, 'leidas': 2.9e6, 'escritas': 60000, 'objeto': 7}, t) == (1, 'pedidos', 76)
    assert nivel({'leidas': 5.34e6}, t)[0] == 2 and nivel({}, t) == (0, '', 0) and nivel(None, t) == (0, '', 0)
    print('✅ ahorro: el nivel sale de lo que más cerca está de su tope')


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:                                    # noqa: BLE001
        pass
    if '--auto' in sys.argv:
        _auto()
    else:
        correr(aplica='--aplicar' in sys.argv)
