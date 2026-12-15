# -*- coding: utf-8 -*-
"""🎤 LA CATEGORÍA DEL EQUIPO DE CYPHERS, EN DRA (14/12/2026).

    python herramientas/cyphers_area.py                       qué haría, sin tocar nada
    python herramientas/cyphers_area.py --aplicar             lo hace (se puede correr de nuevo: lo que ya está, no se repite)
    python herramientas/cyphers_area.py --aplicar valentin.ks3   y le suma el rol a esa cuenta (o varias)

Dlx, 14/12/2026: Valen va a llevar el equipo de cyphers (*«parece que ya va a manejar el equipo… en ese equipo va a estar
Draco, yo, Valen, Dash, ZKN»*), el que cuida las salas de cypher de DRA (bot/salas.js) para que la gente rapee tranquila.

QUÉ HACE:
  1. El rol «🎤﹒Equipo Cyphers» (si no está), y se lo da a `EQUIPO` y a las cuentas que se pasen.
  2. La categoría «🎤 ╣ EQUIPO CYPHERS», privada: la ven ese rol y la Directiva.
  3. Adentro: «🆘 ayuda-salas» (sólo el bot escribe: «Pedir ayuda» de las salas y los que salen por votos), «💬 chat-cyphers»
     y la voz «🔊 Reunión cyphers».
  4. Escribe en bot/salas.js el ID del rol (en `STAFF`: puede todo en las salas y no sale por votos) y el de ayuda-salas (`AYUDA`).
     Después hay que desplegar el Worker.
⚠️ No borra nada ni le saca un rol a nadie.
"""
import io
import json
import os
import re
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
#: Dlx, 14/12/2026: Dlx, Lil Drako, Dash y ZKN (Valen, cuando se confirme su cuenta, por argumento)
EQUIPO = ['itsdlx', 'lil_drakito', 'crisdash30', 'zkn.0']
ROL_NOMBRE = '「🎧」Equipo Cyphers'  # desde el remake de roles (14/12/2026)
CATEGORIA = '🎤 ╣ EQUIPO CYPHERS ════════'
AYUDA, CHAT, VOZ = '╏🆘╏ayuda-salas', '╏💬╏chat-cyphers', '🔊 Reunión cyphers'
VER, ESCRIBIR, HISTORIAL, CONECTAR, HABLAR = 1 << 10, 1 << 11, 1 << 16, 1 << 20, 1 << 21
TODO = VER | ESCRIBIR | HISTORIAL | CONECTAR | HABLAR
SALAS = os.path.join(BASE, 'bot', 'salas.js')


def _n(s):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower())


def _sesion():
    import requests
    import fotos as F
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'Content-Type': 'application/json'})
    return s


def anotar_en_salas(rol, ayuda):
    """El rol a `STAFF` y el canal a `AYUDA` de bot/salas.js. Devuelve si cambió algo."""
    with io.open(SALAS, encoding='utf-8') as f:
        t = f.read()
    n = t
    m = re.search(r"export const STAFF = \[([^\]]*)\];", n)
    if rol and "'%s'" % rol not in m.group(1):
        n = n.replace(m.group(0), "export const STAFF = [%s, '%s'];" % (m.group(1), rol))
    if ayuda:
        n = re.sub(r"export const AYUDA = '\d+';", "export const AYUDA = '%s';" % ayuda, n)
    if n != t:
        with io.open(SALAS, 'w', encoding='utf-8') as f:
            f.write(n)
    return n != t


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

    # 1 · el rol y la gente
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
                                                      headers={'X-Audit-Log-Reason': 'Equipo de cyphers (Dlx, 14/12/2026)'}, timeout=30))
    # 2 · la categoría
    priv = [{'id': G, 'type': 0, 'deny': str(VER), 'allow': '0'}, {'id': rol.get('id') or '0', 'type': 0, 'allow': str(TODO), 'deny': '0'},
            {'id': DIRECTIVA, 'type': 0, 'allow': str(TODO), 'deny': '0'}]
    cat = next((c for c in canales if c['type'] == 4 and 'equipocyphers' in _n(c['name'])), None)
    nuevos = next((c for c in canales if c['type'] == 4 and 'equiponuevos' in _n(c['name'])), None)
    if not cat:
        r = paso('la categoría «%s» (privada: el equipo y la Directiva)' % CATEGORIA, lambda: s.post('%s/guilds/%s/channels' % (API, G), data=json.dumps(
            {'name': CATEGORIA, 'type': 4, 'permission_overwrites': priv, 'position': (nuevos or {}).get('position', 0) + 1}), timeout=30))
        cat = r.json() if r is not None else {'id': '(nueva)'}
    # 3 · los canales
    ayuda = None
    for nombre, tipo, solo_bot in ((AYUDA, 0, True), (CHAT, 0, False), (VOZ, 2, False)):
        ya = next((c for c in canales if c['type'] == tipo and _n(c['name']) == _n(nombre)), None)
        if ya:
            ayuda = ya if nombre == AYUDA else ayuda
            continue
        ow = priv if not solo_bot else priv[:1] + [{'id': x, 'type': 0, 'allow': str(VER | HISTORIAL), 'deny': str(ESCRIBIR)}
                                                   for x in (rol.get('id') or '0', DIRECTIVA)]
        r = paso('el canal «%s»%s' % (nombre, ' (sólo el bot escribe)' if solo_bot else ''), lambda n=nombre, t=tipo, o=ow: s.post(
            '%s/guilds/%s/channels' % (API, G), data=json.dumps({'name': n, 'type': t, 'parent_id': cat['id'], 'permission_overwrites': o}), timeout=30))
        if nombre == AYUDA and r is not None:
            ayuda = r.json()
    # 4 · bot/salas.js
    if aplicar:
        cambio = anotar_en_salas(rol.get('id'), (ayuda or {}).get('id'))
        print('  ✍️ bot/salas.js: %s' % ('rol en STAFF y AYUDA → ayuda-salas (falta desplegar)' if cambio else 'ya estaba'))
    else:
        print('  · y anota el rol y ayuda-salas en bot/salas.js\n\n(sin --aplicar no toco nada)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
