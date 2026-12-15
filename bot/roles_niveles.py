# -*- coding: utf-8 -*-
"""✦ LOS NIVELES DE OFICIO DE DRA: NOVATO · INTERMEDIO · PRO (15/12/2026).

    python bot/roles_niveles.py            qué haría, sin tocar nada
    python bot/roles_niveles.py --ciclo    lo que corre el ciclo (paso 2b8g2e): pone y saca, como mucho `TOPE` cambios
    python bot/roles_niveles.py --auto     el self-check, sin red (CI)

Dlx, 14/12/2026, sobre la idea de Lil Drako: *«jurado nuevo, intermedio, experto… tres insignias de lo mismo»*, con los
nombres *«novato, intermedio, pro»*. Los pone ULAYA con lo que mide, nunca a dedo.

HOY: SÓLO JURADO, que es el que tiene un dato limpio: las batallas que cada uno juzgó en #veredictos
(`datos/jurados.json`, por Discord ID). Cortes en `CORTES` (al 15/12: el que más tiene, 108; seis pasan de 40).
Organizador y Host esperan su contador (quién organizó y quién condujo cada evento, por cuenta): sin eso, el nivel sería
inventado.

LA REGLA: cada uno lleva SÓLO el nivel que le toca; subir es cambiar uno por otro. Sólo en DRA, y sólo esos roles (se
buscan por nombre normalizado: «Jurado Novato», «Jurado Intermedio», «Jurado Pro»).
"""
import io
import json
import os
import sys
import time
import unicodedata

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
if SCR not in sys.path:
    sys.path.insert(0, SCR)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

API = 'https://discord.com/api/v10'
G = '841017460341604382'
#: desde cuántas batallas juzgadas es cada nivel
CORTES = (('Novato', 1), ('Intermedio', 10), ('Pro', 40))
TOPE = 60
RAZON = 'Niveles de oficio de DRA (Dlx, 14/12/2026)'


def nivel(n):
    """El nivel de alguien con `n` batallas juzgadas, o None. Pura."""
    out = None
    for nom, corte in CORTES:
        if n >= corte:
            out = nom
    return out


def juzgadas(votos):
    """`{discord_id: batallas que juzgó}` de `datos/jurados.json` → `votos`. Pura."""
    out = {}
    for x in (votos or {}).values():
        for j in ((x or {}).get('v') or {}):
            out[str(j)] = out.get(str(j), 0) + 1
    return out


def _n(s):
    return ''.join(c for c in unicodedata.normalize('NFKD', str(s or '')).upper() if c.isalnum())


def plan(deberia, roles_de, ids_nivel):
    """Como `roles_elo.plan()`: `[(id, rol, 'poner'|'sacar')]`, primero lo que se saca. Pura."""
    todos = set(ids_nivel.values())
    out = []
    for q, rs in roles_de.items():
        quiero = ids_nivel.get(deberia.get(q))
        out += [(q, r, 'sacar') for r in rs if r in todos and r != quiero]
        if quiero and quiero not in rs:
            out.append((q, quiero, 'poner'))
    return sorted(out, key=lambda x: x[2] != 'sacar')


def correr(aplicar):
    import requests
    import fotos as F
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'X-Audit-Log-Reason': RAZON})
    ids_nivel = {}
    for r in s.get('%s/guilds/%s/roles' % (API, G), timeout=30).json():
        for nom, _c in CORTES:
            if _n(r['name']) == _n('Jurado ' + nom):
                ids_nivel[nom] = r['id']
    if len(ids_nivel) != len(CORTES):
        print('   ⚠️ niveles de Jurado: faltan roles en DRA (ver herramientas/roles_remake.py)')
        return 1
    with io.open(os.path.join(BASE, 'datos', 'jurados.json'), encoding='utf-8') as f:
        deberia = {q: nivel(n) for q, n in juzgadas(json.load(f).get('votos')).items() if nivel(n)}
    roles_de, after = {}, '0'
    while True:
        r = s.get('%s/guilds/%s/members' % (API, G), params={'limit': 1000, 'after': after}, timeout=60)
        if r.status_code == 429:
            time.sleep(float(r.json().get('retry_after', 1)) + 0.5)
            continue
        if not r.ok:
            print('   ⚠️ niveles de Jurado: la lista de miembros dio %s' % r.status_code)
            return 1
        ms = r.json()
        if not ms:
            break
        roles_de.update({m['user']['id']: m['roles'] for m in ms if not m['user'].get('bot')})
        after = ms[-1]['user']['id']
        if len(ms) < 1000:
            break
    p = plan(deberia, roles_de, ids_nivel)
    print('   ✦ niveles de Jurado: %d en DRA con nivel · %d cambios' % (sum(1 for q in deberia if q in roles_de), len(p)))
    if not aplicar:
        return 0
    for q, rid, que in p[:TOPE]:
        for _ in range(4):
            rr = s.request('DELETE' if que == 'sacar' else 'PUT', '%s/guilds/%s/members/%s/roles/%s' % (API, G, q, rid), timeout=30)
            if rr.status_code != 429:
                break
            time.sleep(float(rr.json().get('retry_after', 1)) + 0.3)
        time.sleep(0.3)
    return 0


def _self_check():
    mal = []
    ok = lambda c, t: None if c else mal.append(t)
    ok(nivel(0) is None and nivel(1) == 'Novato' and nivel(10) == 'Intermedio' and nivel(108) == 'Pro', 'nivel()')
    ok(juzgadas({'b1': {'v': {'7': 'a', '8': 'b'}}, 'b2': {'v': {'7': 'b'}}}) == {'7': 2, '8': 1}, 'juzgadas()')
    p = plan({'a': 'Pro'}, {'a': ['rN'], 'b': ['rI']}, {'Novato': 'rN', 'Intermedio': 'rI', 'Pro': 'rP'})
    ok(p == [('a', 'rN', 'sacar'), ('b', 'rI', 'sacar'), ('a', 'rP', 'poner')], 'plan(): %s' % p)
    if mal:
        print('  🔴 niveles de oficio: ' + ', '.join(mal))
        return 1
    print('  ✅ niveles de oficio: todo bien')
    return 0


def main(argv):
    if '--auto' in argv:
        return _self_check()
    return correr('--ciclo' in argv or '--aplicar' in argv)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
