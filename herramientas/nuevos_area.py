# -*- coding: utf-8 -*-
"""🐣 LA CATEGORÍA DEL EQUIPO DE NUEVOS, EN DRA (14/12/2026).

    python herramientas/nuevos_area.py             qué haría, sin tocar nada
    python herramientas/nuevos_area.py --aplicar   lo hace (se puede correr de nuevo: lo que ya está, no se repite)

Dlx, 14/12/2026: *«quizás necesitamos una categoría para cada equipo… así facilitamos todo»* y, sobre los nuevos, *«haz
todo lo que sea necesario»*. Dash se encarga del área (la que era de O.E.P).

QUÉ HACE:
  1. El rol de los recibidores (`ROL_RECIBIDOR` de bot/recibidor.js) pasa a llamarse «🐣﹒Equipo Nuevos»: el mismo rol, el
     mismo ID (el bot ya lo usa para «Lo recibo yo» y para la rueda de los que conducen), y se le suma a Dash.
  2. La categoría «🐣 ╣ EQUIPO NUEVOS», privada: la ven ese rol y la Directiva.
  3. Adentro: el canal de avisos del recibidor que ya existía (se MUEVE, no se crea otro: conserva su historia y el bot lo
     sigue encontrando por el nombre), «📋 tablero-nuevos» (sólo el bot escribe), «💬 chat-nuevos» y la voz «🔊 Reunión nuevos».
  4. Publica el tablero (bot/nuevos.js `tableroMsg()`) y pone al día el panel público con «📅 Próximos».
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
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
G = '841017460341604382'
DIRECTIVA = '858495852610715679'
DASH = 'crisdash30'
ROL_NOMBRE = '🐣﹒Equipo Nuevos'
CATEGORIA = '🐣 ╣ EQUIPO NUEVOS ════════'
TABLERO, CHAT, VOZ = '╏📋╏tablero-nuevos', '╏💬╏chat-nuevos', '🔊 Reunión nuevos'
VER, ESCRIBIR, HISTORIAL, CONECTAR, HABLAR = 1 << 10, 1 << 11, 1 << 16, 1 << 20, 1 << 21
EQUIPO = VER | ESCRIBIR | HISTORIAL | CONECTAR | HABLAR


def _n(s):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower())


def rol_recibidor():
    with io.open(os.path.join(BASE, 'bot', 'recibidor.js'), encoding='utf-8') as f:
        return re.search(r"export const ROL_RECIBIDOR = '(\d+)'", f.read()).group(1)


def _sesion():
    import requests
    import fotos as F
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'Content-Type': 'application/json'})
    return s


def main(argv):
    aplicar = '--aplicar' in argv
    s = _sesion()
    rol = rol_recibidor()
    roles = {r['id']: r for r in s.get('%s/guilds/%s/roles' % (API, G), timeout=30).json()}
    canales = s.get('%s/guilds/%s/channels' % (API, G), timeout=30).json()
    hecho = []

    def paso(que, f):
        print(('  ✅ ' if aplicar else '  · ') + que)
        if aplicar:
            r = f()
            if r is not None and getattr(r, 'status_code', 200) >= 300:
                sys.exit('  🔴 Discord dijo %s: %s' % (r.status_code, r.text[:200]))
            hecho.append(que)
            return r
        return None

    # 1 · el rol
    if roles.get(rol, {}).get('name') != ROL_NOMBRE:
        paso('el rol «%s» pasa a llamarse «%s» (mismo ID)' % (roles.get(rol, {}).get('name'), ROL_NOMBRE),
             lambda: s.patch('%s/guilds/%s/roles/%s' % (API, G, rol), data=json.dumps({'name': ROL_NOMBRE}), timeout=30))
    dash = s.get('%s/guilds/%s/members/search?query=%s&limit=5' % (API, G, DASH), timeout=30).json()
    dash = next((m for m in dash if m['user']['username'] == DASH), None)
    if dash and rol not in dash['roles']:
        paso('Dash (%s) recibe el rol' % DASH, lambda: s.put('%s/guilds/%s/members/%s/roles/%s' % (API, G, dash['user']['id'], rol),
                                                            headers={'X-Audit-Log-Reason': 'Equipo de nuevos (Dlx, 14/12/2026)'}, timeout=30))
    # 2 · la categoría
    priv = [{'id': G, 'type': 0, 'deny': str(VER), 'allow': '0'}, {'id': rol, 'type': 0, 'allow': str(EQUIPO), 'deny': '0'},
            {'id': DIRECTIVA, 'type': 0, 'allow': str(EQUIPO), 'deny': '0'}]
    cat = next((c for c in canales if c['type'] == 4 and 'equiponuevos' in _n(c['name'])), None)
    central = next((c for c in canales if c['type'] == 4 and _n(c['name']).endswith('central')), None)
    if not cat:
        r = paso('la categoría «%s» (privada: el equipo y la Directiva)' % CATEGORIA, lambda: s.post('%s/guilds/%s/channels' % (API, G), data=json.dumps(
            {'name': CATEGORIA, 'type': 4, 'permission_overwrites': priv, 'position': (central or {}).get('position', 0) + 1}), timeout=30))
        cat = r.json() if r is not None else {'id': '(nueva)'}
    # 3 · los canales
    rec = next((c for c in canales if c['type'] == 0 and 'recibidor' in _n(c['name'])), None)
    if rec and rec.get('parent_id') != cat['id']:
        ow = [o for o in rec.get('permission_overwrites', []) if o['id'] != DIRECTIVA] + [{'id': DIRECTIVA, 'type': 0, 'allow': str(EQUIPO), 'deny': '0'}]
        paso('«%s» se muda a la categoría (y la Directiva lo ve)' % rec['name'], lambda: s.patch('%s/channels/%s' % (API, rec['id']),
                                                                                     data=json.dumps({'parent_id': cat['id'], 'permission_overwrites': ow}), timeout=30))
    tablero = None
    for nombre, tipo, solo_bot in ((TABLERO, 0, True), (CHAT, 0, False), (VOZ, 2, False)):
        ya = next((c for c in canales if c['type'] == tipo and _n(c['name']) == _n(nombre)), None)
        if ya:
            tablero = ya if nombre == TABLERO else tablero
            continue
        ow = priv if not solo_bot else priv[:1] + [{'id': x, 'type': 0, 'allow': str(VER | HISTORIAL), 'deny': str(ESCRIBIR)} for x in (rol, DIRECTIVA)]
        r = paso('el canal «%s»%s' % (nombre, ' (sólo el bot escribe)' if solo_bot else ''), lambda n=nombre, t=tipo, o=ow: s.post(
            '%s/guilds/%s/channels' % (API, G), data=json.dumps({'name': n, 'type': t, 'parent_id': cat['id'], 'permission_overwrites': o}), timeout=30))
        if nombre == TABLERO and r is not None:
            tablero = r.json()
    # 4 · el tablero y el panel público
    if aplicar and tablero:
        import requests
        import clave_ciclo as CC
        import fotos as F
        h = {'x-lg-ciclo': CC.clave(F.env('DISCORD_TOKEN')), 'content-type': 'application/json'}
        r = requests.post(WORKER + '/avisos/nuevos-panel', data=json.dumps({'tablero': True, 'canal': tablero['id']}), headers=h, timeout=60)
        print('  📋 tablero: %s' % r.text[:160])
    elif tablero is None and not aplicar:
        print('  · y publica el tablero en «%s»' % TABLERO)
    if not aplicar:
        print('\n(sin --aplicar no toco nada)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
