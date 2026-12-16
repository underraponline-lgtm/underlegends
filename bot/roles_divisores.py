# -*- coding: utf-8 -*-
"""➖ LOS SEPARADORES DE DRA, A CADA UNO LOS SUYOS (15/12/2026).

    python bot/roles_divisores.py            qué haría, sin tocar nada
    python bot/roles_divisores.py --ciclo    lo que corre el ciclo (paso 2b8g2h): pone y saca, como mucho `TOPE` cambios
    python bot/roles_divisores.py --todo     lo mismo, sin tope (la primera vez, a mano)
    python bot/roles_divisores.py --auto     el self-check, sin red (CI)

Dlx, 15/12/2026, con el perfil de Prosu: *«todos los miembros deberían tener sus roles respectivos… a Prosu le faltan
roles de separadores como COMUNIDAD, ¿podrías chequear cada rol de cada miembro?»*. El remake (herramientas/roles_remake.py)
repartía sólo los separadores chicos (MANDO, EQUIPO UL, LIGA GLOBAL, OFICIOS), y una sola vez: los grandes los daban Dyno y
compañía, y quien recibía un rol después nunca recibía su separador.

LA REGLA
  · Un separador va a quien tiene AL MENOS UN rol de su bloque, y se saca a quien no tiene ninguno.
  · El bloque se lee del ORDEN REAL de los roles en Discord (`bloques()`): los roles debajo del separador hasta el próximo
    separador. Así un rol nuevo, puesto en su lugar, entra solo; y no hay una lista que se quede vieja.
  · Un rol de un bot (`managed` con `bot_id` o `integration_id`) corta el bloque: los de abajo de AVISOS son de los bots.
    El de Booster es `managed` pero de una persona (`premium_subscriber`), y cuenta.
  · Los separadores se buscan por su ID (`DIVISORES`): el nombre cambia (Dlx los quiere ocupando una fila entera).
"""
import os
import sys
import time

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

API = 'https://discord.com/api/v10'
G = '841017460341604382'
#: los ocho separadores de DRA, de arriba a abajo (los mismos de herramientas/roles_remake.py)
DIVISORES = {'1504200513175027913': 'MANDO', '1098666134842122351': 'EQUIPO UL', '1582227522668462090': 'LIGA GLOBAL',
             '1582227525478780968': 'OFICIOS', '1221986101703741440': 'RANGO', '869304469115002920': 'COMUNIDAD',
             '1114285122573844583': 'QUIÉN ERES', '847499147115757578': 'AVISOS'}
TOPE = 150
RAZON = 'Separadores de DRA: a cada uno los de sus roles (Dlx, 15/12/2026)'


def _de_bot(r):
    """¿Corta el bloque? Los roles que maneja Discord y no son de una persona: el de un bot (`bot_id`) y el de una
    integración que no es una suscripción («Premium Members»). El Booster (`premium_subscriber`) y el Pase T (una
    suscripción: `subscription_listing_id`) son de personas y cuentan. 🔴 La primera versión cortaba en el Pase T y dejaba
    vacío el bloque COMUNIDAD: le iba a sacar el separador a 1.651 personas que tienen «Miembro»."""
    t = r.get('tags') or {}
    if not r.get('managed') or 'premium_subscriber' in t or 'subscription_listing_id' in t:
        return False
    return 'bot_id' in t or 'integration_id' in t


def bloques(roles, divisores=DIVISORES):
    """`{id del separador: set(ids de su bloque)}` desde la lista de roles de Discord (con `position`). Pura."""
    orden = sorted((r for r in roles if r['id'] != G), key=lambda r: -int(r['position']))
    out, actual = {}, None
    for r in orden:
        if r['id'] in divisores:
            actual = r['id']
            out[actual] = set()
            continue
        if actual is None:
            continue
        if _de_bot(r):
            actual = None
            continue
        out[actual].add(r['id'])
    return out


def plan(bloq, roles_de):
    """`[(persona, separador, 'poner'|'sacar')]`, primero lo que se pone (lo que se ve que falta). Pura."""
    out = []
    for q, rs in roles_de.items():
        tiene = set(rs)
        for d, ids in bloq.items():
            quiere = bool(tiene & ids)
            if quiere and d not in tiene:
                out.append((q, d, 'poner'))
            elif not quiere and d in tiene:
                out.append((q, d, 'sacar'))
    return sorted(out, key=lambda x: x[2] != 'poner')


def correr(aplicar, tope=TOPE):
    import requests
    import fotos as F
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'X-Audit-Log-Reason': RAZON})
    roles = s.get('%s/guilds/%s/roles' % (API, G), timeout=30).json()
    bloq = bloques(roles)
    if len(bloq) != len(DIVISORES):
        print('   ⚠️ separadores: faltan %d en DRA' % (len(DIVISORES) - len(bloq)))
        return 1
    roles_de, after = {}, '0'
    while True:
        r = s.get('%s/guilds/%s/members' % (API, G), params={'limit': 1000, 'after': after}, timeout=60)
        if r.status_code == 429:
            time.sleep(float(r.json().get('retry_after', 1)) + 0.5)
            continue
        if not r.ok:
            print('   ⚠️ separadores: la lista de miembros dio %s' % r.status_code)
            return 1
        ms = r.json()
        if not ms:
            break
        for m in ms:
            if not m['user'].get('bot'):
                roles_de[m['user']['id']] = m['roles']
        after = ms[-1]['user']['id']
        if len(ms) < 1000:
            break
    p = plan(bloq, roles_de)
    por = {}
    for _, d, que in p:
        por[(DIVISORES[d], que)] = por.get((DIVISORES[d], que), 0) + 1
    print('   ➖ separadores: %d miembros · %d cambios%s' % (len(roles_de), len(p), (' (' + ', '.join(
        '%s %s %d' % ('+' if q == 'poner' else '−', n, c) for (n, q), c in sorted(por.items())) + ')') if p else ''))
    if not aplicar:
        return 0
    hechos = 0
    for q, rid, que in (p if tope is None else p[:tope]):
        for _ in range(5):
            rr = s.request('PUT' if que == 'poner' else 'DELETE', '%s/guilds/%s/members/%s/roles/%s' % (API, G, q, rid), timeout=30)
            if rr.status_code != 429:
                break
            time.sleep(float(rr.json().get('retry_after', 1)) + 0.3)
        hechos += rr.ok
        time.sleep(0.25)
    print('   ➖ separadores: %d hechos%s' % (hechos, '' if tope is None or len(p) <= tope else
                                            ' · %d quedan para la vuelta siguiente' % (len(p) - tope)))
    return 0


def _self_check():
    mal = []
    ok = lambda c, t: None if c else mal.append(t)
    D = {'d1': 'UNO', 'd2': 'DOS'}
    roles = [{'id': G, 'position': 0}, {'id': 'arriba', 'position': 9}, {'id': 'd1', 'position': 8}, {'id': 'a', 'position': 7},
             {'id': 'boost', 'position': 6, 'managed': True, 'tags': {'premium_subscriber': None}},
             {'id': 'd2', 'position': 5}, {'id': 'pase', 'position': 4.5, 'managed': True,
                                              'tags': {'integration_id': '9', 'subscription_listing_id': '8'}}, {'id': 'b', 'position': 4},
             {'id': 'bot', 'position': 3, 'managed': True, 'tags': {'bot_id': '1'}}, {'id': 'suelto', 'position': 2}]
    b = bloques(roles, D)
    ok(b == {'d1': {'a', 'boost'}, 'd2': {'pase', 'b'}}, 'bloques(): hasta el próximo separador, el Booster y una suscripción cuentan, un bot corta: %s' % b)
    p = plan({'d1': {'a', 'boost'}, 'd2': {'b'}}, {'x': ['a'], 'y': ['d1', 'd2', 'b'], 'z': ['suelto', 'arriba'], 'w': ['boost', 'd1']})
    ok(p == [('x', 'd1', 'poner'), ('y', 'd1', 'sacar')], 'plan(): pone el que falta, saca el que sobra, no toca lo demás: %s' % p)
    ok(len(DIVISORES) == 8 and all(k.isdigit() for k in DIVISORES), 'los ocho separadores por ID')
    if mal:
        print('  🔴 separadores: ' + ', '.join(mal))
        return 1
    print('  ✅ separadores: todo bien')
    return 0


def main(argv):
    if '--auto' in argv:
        return _self_check()
    if '--todo' in argv:
        return correr(True, None)
    return correr('--ciclo' in argv or '--aplicar' in argv)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
