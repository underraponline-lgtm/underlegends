# -*- coding: utf-8 -*-
"""🎁 LOS PREMIOS QUE PROMETE LA LIGA y no salen de una llave: los de La Apertura de DRA (21/12/2026) fueron los primeros.

    python bot/premios_especiales.py          qué manda hoy, sin mandar nada
    python bot/premios_especiales.py --auto   self-check

Se escriben en `datos/premios_especiales.json` (a quiénes, cuántos Puntos de Tienda, qué drop y el aviso de la campana) y
van dentro del paquete del Pase (`pase.armar()`, clave `dados`). Los paga `paseCiclo()` del objeto.

🔑 CADA UNO SE PAGA UNA VEZ: la llave es `o` + la persona, así que mandarlo en cada vuelta es seguro. Por eso `o` no se
cambia nunca después de pagado, y para dar algo más se agrega otro premio con otra `o`.
Se manda durante `DIAS` desde su fecha: después ya se pagó y el paquete no crece.
"""
import datetime as dt
import io
import json
import os
import re
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARCHIVO = os.path.join(BASE, 'datos', 'premios_especiales.json')
#: el tope por persona y premio (el objeto tiene el mismo: `DADOS_MAX` de bot/avisos.js)
MAX = 10000
DIAS = 14
#: los drops que se pueden dar (`MERITO_TIPOS` de bot/avisos.js)
TIPOS = {'drop', 'star', 'nido', 'cofre:0', 'cofre:1', 'cofre:2', 'cofre:3', 'cofre:4'}


def armar(d, hoy):
    """`[{q, o, p, k, ti, tx}]` de los premios vigentes. Lo que está mal escrito se salta y se avisa. Pura."""
    out, vistos = [], set()
    for x in (d or {}).get('premios') or []:
        o, p, k = str(x.get('o') or ''), x.get('pdt') or 0, x.get('k') or ''
        try:
            dia = dt.date.fromisoformat(str(x.get('d')))
        except ValueError:
            dia = None
        if (not re.fullmatch(r'[a-z0-9-]{5,50}', o) or dia is None or type(p) is not int or not 0 <= p <= MAX
                or (k and k not in TIPOS) or not (p or k) or not x.get('titulo')):
            print('   ⚠️ premio especial mal escrito, no sale: %s' % (o or '?'))
            continue
        if not dia <= hoy <= dia + dt.timedelta(days=DIAS):
            continue
        for q in x.get('a') or []:
            q = str(q)
            if re.fullmatch(r'[0-9]{5,25}', q) and (q, o) not in vistos:
                vistos.add((q, o))
                out.append({'q': q, 'o': o, 'p': p, 'k': k, 'ti': str(x['titulo'])[:120], 'tx': str(x.get('texto') or '')[:240]})
    return out


def premios():
    """Los de hoy (hora del este). Nunca frena el Pase: si falla, la vuelta siguiente los manda."""
    import zoneinfo
    try:
        with io.open(ARCHIVO, encoding='utf-8') as f:
            return armar(json.load(f), dt.datetime.now(zoneinfo.ZoneInfo('America/New_York')).date())
    except (OSError, ValueError, TypeError, AttributeError) as e:
        print('   ⚠️ los premios especiales no salen en esta vuelta: %s' % str(e)[:120])
        return []


def _self_check():
    mal = 0

    def ok(c, q):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('✅' if c else '🔴', q))
    h = dt.date(2026, 12, 22)
    b = {'o': 'prueba-1', 'd': '2026-12-22', 'a': ['111111', '111111', 'x'], 'pdt': 300, 'titulo': 'T'}
    ok([(x['q'], x['p']) for x in armar({'premios': [b]}, h)] == [('111111', 300)], 'una vez por persona, y sólo cuentas válidas')
    ok(not armar({'premios': [b]}, h - dt.timedelta(days=1)) and not armar({'premios': [b]}, h + dt.timedelta(days=DIAS + 1))
       and armar({'premios': [b]}, h + dt.timedelta(days=DIAS)), 'ni antes de su día ni después de %d días' % DIAS)
    malos = [dict(b, pdt=MAX + 1), dict(b, pdt=-5), dict(b, pdt=True), dict(b, k='oro'), dict(b, pdt=0), dict(b, d='ayer'), dict(b, o='A b')]
    ok(not armar({'premios': malos}, h), 'lo mal escrito no sale')
    with io.open(ARCHIVO, encoding='utf-8') as f:
        real = json.load(f)
    os_ = [x['o'] for x in real['premios']]
    ok(len(os_) == len(set(os_)) and all(armar({'premios': [x]}, dt.date.fromisoformat(x['d'])) for x in real['premios']),
       'los %d premios del archivo están bien escritos y ninguno repite su llave' % len(os_))
    return mal


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    if '--auto' in sys.argv:
        sys.exit(1 if _self_check() else 0)
    for x in premios():
        print(x['o'], x['q'], x['p'], x['k'] or '-', '|', x['ti'])
