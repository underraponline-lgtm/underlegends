# -*- coding: utf-8 -*-
"""🗄️ GUARDAR UN ROL DE DRA ANTES DE BORRARLO, PARA PODER DEVOLVERLO (14/12/2026).

    python herramientas/roles_archivar.py <id> [<id> ...]            sólo guarda (nombre, color, ícono, posición, permisos y
                                                                       los Discord ID de quienes lo tienen)
    python herramientas/roles_archivar.py --borrar <id> [<id> ...]   guarda y después lo borra de DRA
    python herramientas/roles_archivar.py --devolver <id viejo>      lo crea de nuevo con lo guardado y se lo da a los mismos

Dlx, 14/12/2026, en el remake de roles: *«esos logros campeones, roles borrados, sin embargo guardados en la data, en alguna
parte, porque sé que me lo van a pedir una vez que lo borre»*.

Lo guardado vive en `docs/respaldo_dra/roles_archivados.json` (uno por rol, por su ID viejo; se suma, no se pisa) y el ícono
en `docs/respaldo_dra/iconos/<id>.png`. ⚠️ Sólo Discord ID, sin nombres: lo mismo que el resto del repo.
⚠️ Al devolverlo, el rol tiene OTRO ID: si algún código lo usaba, hay que cambiarlo ahí.
"""
import datetime as dt
import io
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, os.path.join(BASE, 'bot'))
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

API = 'https://discord.com/api/v10'
G = '841017460341604382'
DIR = os.path.join(BASE, 'docs', 'respaldo_dra')
ARCHIVO = os.path.join(DIR, 'roles_archivados.json')
RAZON = 'Remake de roles de DRA (Dlx, 14/12/2026): guardado en docs/respaldo_dra/roles_archivados.json'


def _sesion():
    import requests
    import fotos as F
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'Content-Type': 'application/json',
                      'X-Audit-Log-Reason': RAZON})
    return s


def _leer():
    try:
        with io.open(ARCHIVO, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def _guardar(d):
    os.makedirs(DIR, exist_ok=True)
    with io.open(ARCHIVO, 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, indent=1, sort_keys=True)


def miembros_por_rol(s):
    out, after = {}, '0'
    while True:
        ms = s.get('%s/guilds/%s/members' % (API, G), params={'limit': 1000, 'after': after}, timeout=60).json()
        if not ms:
            break
        for m in ms:
            for r in m['roles']:
                out.setdefault(r, []).append(m['user']['id'])
        after = ms[-1]['user']['id']
        if len(ms) < 1000:
            break
    return out


def archivar(s, ids, borrar=False):
    roles = {r['id']: r for r in s.get('%s/guilds/%s/roles' % (API, G), timeout=30).json()}
    gente = miembros_por_rol(s)
    todo = _leer()
    hoy = dt.date.today().isoformat()
    for rid in ids:
        r = roles.get(rid)
        if not r:
            print('  ⚠️ %s: no existe en DRA' % rid)
            continue
        if r.get('managed'):
            print('  🔴 %s: lo maneja una integración, no se toca' % r['name'])
            continue
        icono = ''
        if r.get('icon'):
            img = s.get('https://cdn.discordapp.com/role-icons/%s/%s.png?size=256' % (rid, r['icon']), timeout=30)
            if img.ok:
                os.makedirs(os.path.join(DIR, 'iconos'), exist_ok=True)
                icono = 'iconos/%s.png' % rid
                with open(os.path.join(DIR, icono), 'wb') as f:
                    f.write(img.content)
        todo[rid] = {'nombre': r['name'], 'color': r['color'], 'emoji': r.get('unicode_emoji') or '', 'icono': icono,
                     'posicion': r['position'], 'permisos': r['permissions'], 'mencionable': r['mentionable'],
                     'separado': r['hoist'], 'gente': sorted(gente.get(rid, []), key=int), 'archivado': hoy}
        _guardar(todo)
        print('  🗄️ %s · %d personas guardadas%s' % (r['name'], len(todo[rid]['gente']), ' · con ícono' if icono else ''))
        if borrar:
            for _ in range(5):  # 429: Discord frena si se borran muchos seguidos; se espera lo que pide
                rr = s.delete('%s/guilds/%s/roles/%s' % (API, G, rid), timeout=30)
                if rr.status_code != 429:
                    break
                import time
                time.sleep(float(rr.json().get('retry_after', 1)) + 0.3)
            print('     %s' % ('borrado' if rr.status_code == 204 else 'Discord dijo %s: %s' % (rr.status_code, rr.text[:120])))


def devolver(s, rid):
    import base64
    x = _leer().get(rid)
    if not x:
        sys.exit('  🔴 %s no está guardado' % rid)
    cuerpo = {'name': x['nombre'], 'color': x['color'], 'permissions': x['permisos'], 'mentionable': x['mencionable'],
              'hoist': x['separado']}
    if x.get('icono'):
        with open(os.path.join(DIR, x['icono']), 'rb') as f:
            cuerpo['icon'] = 'data:image/png;base64,' + base64.b64encode(f.read()).decode()
    elif x.get('emoji'):
        cuerpo['unicode_emoji'] = x['emoji']
    r = s.post('%s/guilds/%s/roles' % (API, G), data=json.dumps(cuerpo), timeout=30)
    if not r.ok:
        sys.exit('  🔴 Discord dijo %s: %s' % (r.status_code, r.text[:160]))
    nuevo = r.json()['id']
    for q in x['gente']:
        s.put('%s/guilds/%s/members/%s/roles/%s' % (API, G, q, nuevo), timeout=30)
    print('  ✅ «%s» de vuelta (ID nuevo %s), con %d personas' % (x['nombre'], nuevo, len(x['gente'])))


def main(argv):
    s = _sesion()
    if '--devolver' in argv:
        return devolver(s, [a for a in argv if a.isdigit()][0]) or 0
    archivar(s, [a for a in argv if a.isdigit()], borrar='--borrar' in argv)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
