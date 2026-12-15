# -*- coding: utf-8 -*-
"""🔁 LA CATEGORÍA DEL EQUIPO DE REGRESO, EN DRA (14/12/2026).

    python herramientas/regreso_area.py                         qué haría, sin tocar nada
    python herramientas/regreso_area.py --aplicar               lo hace (se puede correr de nuevo: lo que ya está, no se repite)
    python herramientas/regreso_area.py --aplicar <cuenta> ...  y le suma el rol a esas cuentas (por nombre de usuario)

Dlx, 14/12/2026: un equipo que le escribe a los inactivos para que vuelvan, repartido entre varios (*«que no lo haga uno
solo»*), con un tablero y «Copiar textos» (bot/regreso_equipo.js).

QUÉ HACE:
  1. El rol «🔁﹒Equipo Regreso» (si no está), y se lo da a `EQUIPO` y a las cuentas que se pasen.
  2. La categoría «🔁 ╣ EQUIPO REGRESO», privada: la ven ese rol y la Directiva.
  3. Adentro: «📋 tablero-regreso» (sólo el bot escribe: el panel), «💬 chat-regreso» y la voz «🔊 Reunión regreso».
  4. Publica el tablero (`tableroMsg()` de bot/regreso_equipo.js, armado con node) y anota el ID del rol en `EQUIPO` de
     bot/regreso_equipo.js (después hay que desplegar el Worker).
⚠️ No borra nada ni le saca un rol a nadie.
"""
import io
import json
import os
import re
import subprocess
import sys
import unicodedata

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, os.path.join(BASE, 'bot'))
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

API = 'https://discord.com/api/v10'
G = '841017460341604382'
DIRECTIVA = '858495852610715679'
#: Dlx, 14/12/2026: quiénes, todavía no; arranca con Dlx y se suman por argumento
EQUIPO = ['itsdlx']
ROL_NOMBRE = '「🔁」Equipo Regreso'  # desde el remake de roles (14/12/2026)
CATEGORIA = '🔁 ╣ EQUIPO REGRESO ════════'
TABLERO, CHAT, VOZ = '╏📋╏tablero-regreso', '╏💬╏chat-regreso', '🔊 Reunión regreso'
VER, ESCRIBIR, HISTORIAL, CONECTAR, HABLAR = 1 << 10, 1 << 11, 1 << 16, 1 << 20, 1 << 21
TODO = VER | ESCRIBIR | HISTORIAL | CONECTAR | HABLAR
MODULO = os.path.join(BASE, 'bot', 'regreso_equipo.js')


def _n(s):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower())


def _sesion():
    import requests
    import fotos as F
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'Content-Type': 'application/json'})
    return s


def anotar_rol(rol):
    """El rol a `EQUIPO` de bot/regreso_equipo.js. Devuelve si cambió."""
    with io.open(MODULO, encoding='utf-8') as f:
        t = f.read()
    m = re.search(r"export const EQUIPO = \[([^\]]*)\];", t)
    if not rol or "'%s'" % rol in m.group(1):
        return False
    with io.open(MODULO, 'w', encoding='utf-8') as f:
        f.write(t.replace(m.group(0), "export const EQUIPO = [%s, '%s'];" % (m.group(1), rol)))
    return True


def tablero_msg():
    js = "import('./bot/regreso_equipo.js').then((R) => process.stdout.write(JSON.stringify(R.tableroMsg())))"
    return json.loads(subprocess.run(['node', '-e', js], cwd=BASE, capture_output=True, text=True, encoding='utf-8', check=True).stdout)


def main(argv):
    aplicar = '--aplicar' in argv
    gente = EQUIPO + [a for a in argv if not a.startswith('--')]
    s = _sesion()
    roles = s.get('%s/guilds/%s/roles' % (API, G), timeout=30).json()
    canales = s.get('%s/guilds/%s/channels' % (API, G), timeout=30).json()

    def paso(que, f):
        print(('  ✅ ' if aplicar else '  · ') + que)
        if aplicar:
            r = f()
            if r is not None and getattr(r, 'status_code', 200) >= 300:
                sys.exit('  🔴 Discord dijo %s: %s' % (r.status_code, r.text[:200]))
            return r
        return None

    rol = next((r for r in roles if _n(r['name']) == _n(ROL_NOMBRE)), None)
    if not rol:
        r = paso('el rol «%s»' % ROL_NOMBRE, lambda: s.post('%s/guilds/%s/roles' % (API, G), data=json.dumps(
            {'name': ROL_NOMBRE, 'mentionable': True, 'permissions': '0'}), timeout=30))
        rol = r.json() if r is not None else {'id': None}
    for u in gente:
        ms = s.get('%s/guilds/%s/members/search' % (API, G), params={'query': u, 'limit': 5}, timeout=30).json()
        m = next((x for x in ms if x['user']['username'] == u), None)
        if not m:
            print('  ⚠️ no encontré a «%s» en DRA' % u)
            continue
        if rol.get('id') and rol['id'] in m['roles']:
            continue
        paso('%s recibe el rol' % u, lambda m=m: s.put('%s/guilds/%s/members/%s/roles/%s' % (API, G, m['user']['id'], rol['id']),
                                                      headers={'X-Audit-Log-Reason': 'Equipo de regreso (Dlx, 14/12/2026)'}, timeout=30))
    priv = [{'id': G, 'type': 0, 'deny': str(VER), 'allow': '0'}, {'id': rol.get('id') or '0', 'type': 0, 'allow': str(TODO), 'deny': '0'},
            {'id': DIRECTIVA, 'type': 0, 'allow': str(TODO), 'deny': '0'}]
    cat = next((c for c in canales if c['type'] == 4 and 'equiporegreso' in _n(c['name'])), None)
    junto = next((c for c in canales if c['type'] == 4 and 'equipocyphers' in _n(c['name'])), None)
    if not cat:
        r = paso('la categoría «%s» (privada: el equipo y la Directiva)' % CATEGORIA, lambda: s.post('%s/guilds/%s/channels' % (API, G), data=json.dumps(
            {'name': CATEGORIA, 'type': 4, 'permission_overwrites': priv, 'position': (junto or {}).get('position', 0) + 1}), timeout=30))
        cat = r.json() if r is not None else {'id': '(nueva)'}
    tablero, nuevo = None, False
    for nombre, tipo, solo_bot in ((TABLERO, 0, True), (CHAT, 0, False), (VOZ, 2, False)):
        ya = next((c for c in canales if c['type'] == tipo and _n(c['name']) == _n(nombre)), None)
        if ya:
            tablero = ya if nombre == TABLERO else tablero
            continue
        ow = priv if not solo_bot else priv[:1] + [{'id': x, 'type': 0, 'allow': str(VER | HISTORIAL), 'deny': str(ESCRIBIR)}
                                                   for x in (rol.get('id') or '0', DIRECTIVA)]
        r = paso('el canal «%s»%s' % (nombre, ' (sólo el bot escribe)' if solo_bot else ''), lambda n=nombre, t=tipo, o=ow: s.post(
            '%s/guilds/%s/channels' % (API, G), data=json.dumps({'name': n, 'type': t, 'parent_id': cat['id'], 'permission_overwrites': o}), timeout=30))
        if nombre == TABLERO and r is not None:
            tablero, nuevo = r.json(), True
    if aplicar:
        print('  ✍️ bot/regreso_equipo.js: %s' % ('rol en EQUIPO (falta desplegar)' if anotar_rol(rol.get('id')) else 'ya estaba'))
        if tablero and nuevo:
            r = s.post('%s/channels/%s/messages' % (API, tablero['id']), data=json.dumps(tablero_msg()), timeout=30)
            print('  📋 tablero: %s' % ('publicado' if r.ok else 'Discord dijo %s: %s' % (r.status_code, r.text[:160])))
    else:
        print('  · publica el tablero y anota el rol en bot/regreso_equipo.js\n\n(sin --aplicar no toco nada)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
