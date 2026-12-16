# -*- coding: utf-8 -*-
"""🏷️ LO QUE LA LIGA YA SABE DE CADA UNO, CON SU ROL EN DRA (16/12/2026).

    python bot/roles_liga_dra.py            qué haría, sin tocar nada
    python bot/roles_liga_dra.py --ciclo    lo que corre el ciclo (paso 2b8g2j): como mucho `TOPE` roles por vuelta
    python bot/roles_liga_dra.py --todo     lo mismo, sin tope (la primera vez, a mano)
    python bot/roles_liga_dra.py --auto     el self-check, sin red (CI)

Dlx, 16/12/2026: *«asegúrate de dar los roles correspondientes a cada uno, por ejemplo los representantes, staff web, top 5
competitivo, temporada, etc.»*. Muchos ya se daban solos (el rango, el ELO, la generación, el Pase, la crew, el país, el
Miembro, el top 5, los niveles de jurado); éstos estaban calculados para la página (`bot/roles.py`) y DRA no se enteraba:

| lo que se sabe                                                | rol en DRA         |
|---------------------------------------------------------------|--------------------|
| Admin, Moderador o Asistente de la página (los pone Dlx)      | 「🌐」Staff Web      |
| organizador, jurado o host en un servidor de la Liga          | 「🎯」Organizador · 「💣」Jurado · 「🎤」Host |
| compitió en la temporada (`datos/temporada_pool.json`)        | 「⚔️」Competidor     |

⚠️ SÓLO AGREGA, NUNCA SACA. Esos roles los repartieron también Dlx y el staff a mano (Representante era «Aliados», el
Staff Web sale de las postulaciones), y una lista que se calcula no sabe por qué alguien lo tiene. Sacar es de una persona.
⚠️ «Representante» NO SE DA DESDE ACÁ (Dlx, 16/12/2026: *«los representantes no son necesariamente los dueños de
servidores, sino los que representan su servidor, quizás éste sí lo tenga que dar yo»*). La primera versión lo daba a los
dueños de los socios; los 6 que lo recibieron así se lo sacaron (por el registro de auditoría, con la razón de este paso).
⚠️ «Staff» de un servidor NO da el 「⚙️」Staff de DRA: ése es el staff de la Liga, con permisos.
⚠️ Los IDs no van al log: dice cuántos.
"""
import io
import json
import os
import sys
import time

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet'), os.path.join(BASE, 'comun')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

API = 'https://discord.com/api/v10'
G = '841017460341604382'
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
#: lo que se sabe → el rol de DRA (por ID: los nombres cambian)
ROL = {'web': '1576498304693440562', 'organizador': '1504250873566597303',
       'jurado': '1504250938871906496', 'host': '1504250934195388526', 'competidor': '1562354307121020999'}
NOMBRE = {'web': 'Staff Web', 'organizador': 'Organizador', 'jurado': 'Jurado', 'host': 'Host',
          'competidor': 'Competidor'}
#: los roles de la página que pone Dlx y son el staff de la web
WEB = ('admin', 'moderador', 'asistente')
TOPE = 120
RAZON = 'Roles de DRA desde lo que sabe la Liga (Dlx, 16/12/2026)'


def quienes(dirr, manual):
    """`{tipo: set(discord ids)}`. `dirr`: lo que arma `bot/roles.py` (`[{k, id, a}]`); `manual`: `{clave: [[rol, …]]}` de la
    página (`/avisos/roles`), para el staff web. Pura."""
    out = {t: set() for t in ROL}
    por_k = {}
    for p in dirr or []:
        did = str(p.get('id') or '')
        if not did.isdigit():
            continue
        por_k[p.get('k')] = did
        for t in p.get('a') or {}:
            if t in out and t != 'web':
                out[t].add(did)
    for k, rs in (manual or {}).items():
        if k in por_k and any(r and r[0] in WEB for r in rs):
            out['web'].add(por_k[k])
    return out


def plan(deberia, roles_de):
    """`[(id, rol)]` a poner: sólo a quien está en DRA y no lo tiene. Nunca saca. Pura."""
    out = []
    for t, ids in deberia.items():
        for q in sorted(ids):
            if q in roles_de and ROL[t] not in roles_de[q]:
                out.append((q, ROL[t]))
    return out


def _json(*p):
    try:
        with io.open(os.path.join(BASE, *p), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def correr(aplicar, tope=TOPE):
    import requests
    import fotos as F
    import roles as RO
    import subir_web as SW
    import verificados as V
    dr = _json('datos', 'roles_discord.json') or {}
    dirr = RO.armar(_json('datos', 'padron.json') or [], _json('datos', 'temporada_pool.json') or [], dr, SW._clave, V.DUENO)
    try:
        manual = requests.get(WORKER + '/avisos/roles', timeout=30).json().get('r') or {}
    except Exception:                                    # noqa: BLE001
        manual = {}
        print('   ⚠️ roles de la Liga en DRA: la página no contestó (el Staff Web espera a la vuelta siguiente)')
    deberia = quienes(dirr, manual)
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'X-Audit-Log-Reason': RAZON})
    roles_de, after = {}, '0'
    while True:
        r = s.get('%s/guilds/%s/members' % (API, G), params={'limit': 1000, 'after': after}, timeout=60)
        if r.status_code == 429:
            time.sleep(float(r.json().get('retry_after', 1)) + 0.5)
            continue
        if not r.ok:
            print('   ⚠️ roles de la Liga en DRA: la lista de miembros dio %s' % r.status_code)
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
    p = plan(deberia, roles_de)
    inv = {v: k for k, v in ROL.items()}
    from collections import Counter
    c = Counter(NOMBRE[inv[r]] for _, r in p)
    print('   🏷️ roles de la Liga en DRA: %s' % (' · '.join('+%d %s' % (n, k) for k, n in c.most_common()) or 'todos al día'))
    if not aplicar:
        return 0
    hechos = 0
    for q, rid in (p if tope is None else p[:tope]):
        for _ in range(5):
            rr = s.put('%s/guilds/%s/members/%s/roles/%s' % (API, G, q, rid), timeout=30)
            if rr.status_code != 429:
                break
            time.sleep(float(rr.json().get('retry_after', 1)) + 0.3)
        hechos += rr.ok
        time.sleep(0.25)
    print('   🏷️ roles de la Liga en DRA: %d puestos%s' % (hechos, '' if tope is None or len(p) <= tope else
                                                            ' · %d quedan para la vuelta siguiente' % (len(p) - tope)))
    return 0


def _self_check():
    mal = []
    ok = lambda c, t: None if c else mal.append(t)
    dirr = [{'k': 'ana', 'id': '1', 'a': {'socio': ['FFA'], 'competidor': []}}, {'k': 'beto', 'id': '2', 'a': {'staff': ['X'], 'jurado': ['Y']}},
            {'k': 'caro', 'id': '', 'a': {'competidor': []}}]
    d = quienes(dirr, {'beto': [['moderador']], 'ana': [['competidor']], 'nadie': [['admin']]})
    ok('socio' not in d and d['competidor'] == {'1'} and d['jurado'] == {'2'} and d['web'] == {'2'} and not d['host'],
       'quienes(): socio, competidor, jurado y el staff de la web; «staff» de un servidor no da nada; sin ID, nada: %s' % d)
    p = plan(d, {'1': [], '2': []})
    ok(sorted(p) == sorted([('1', ROL['competidor']), ('2', ROL['jurado']), ('2', ROL['web'])]),
       'plan(): sólo lo que falta, sólo a quien está en DRA, nunca saca: %s' % p)
    ok('staff' not in ROL and '1483943208882016398' not in ROL.values(), 'el Staff y el Representante de DRA no se dan desde acá')
    if mal:
        print('  🔴 roles de la Liga en DRA: ' + ', '.join(mal))
        return 1
    print('  ✅ roles de la Liga en DRA: todo bien')
    return 0


def main(argv):
    if '--auto' in argv:
        return _self_check()
    if '--todo' in argv:
        return correr(True, None)
    return correr('--ciclo' in argv or '--aplicar' in argv)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
