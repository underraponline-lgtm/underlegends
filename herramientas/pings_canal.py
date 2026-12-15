# -*- coding: utf-8 -*-
"""🔔 EL CANAL DE ELEGIR AVISOS DE DRA (15/12/2026).

    python herramientas/pings_canal.py             qué haría, sin tocar nada
    python herramientas/pings_canal.py --aplicar   crea el canal (si no está) y publica el panel (bot/pings.js)

Dlx, 14/12/2026: un canal que sólo ve quien tiene el rol temporal (`ROL_ELEGIR`, lo reparte Dlx con Dyno), con el panel
para elegir los avisos; «✅ Listo» saca el rol y el canal desaparece para esa persona. Va arriba de todo en el LOBBY, sólo
el bot escribe, y la Directiva lo ve siempre.
"""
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
ROL_ELEGIR = '1582279602288726116'
NOMBRE = '•「🔔」elige-tus-avisos'  # el estilo del LOBBY (Dlx, 15/12/2026)
VER, ESCRIBIR, HISTORIA, REACCION = 1 << 10, 1 << 11, 1 << 16, 1 << 6


def _n(s):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower())


def main(argv):
    import requests
    import fotos as F
    aplicar = '--aplicar' in argv
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'Content-Type': 'application/json',
                      'X-Audit-Log-Reason': 'Canal de elegir avisos (Dlx, 14/12/2026)'})
    chs = s.get('%s/guilds/%s/channels' % (API, G), timeout=30).json()
    ya = next((c for c in chs if c['type'] == 0 and _n(c['name']) == _n(NOMBRE)), None)
    recib = next((c for c in chs if c['type'] == 0 and 'recibidor' in _n(c['name'])), None)
    if ya:
        print('  · el canal ya está: %s' % ya['id'])
        canal = ya
    else:
        print(('  ✅ ' if aplicar else '  · ') + 'el canal «%s», arriba del LOBBY (lo ve sólo el rol temporal y la Directiva)' % NOMBRE)
        if not aplicar:
            print('  · y publica el panel\n\n(sin --aplicar no toco nada)')
            return 0
        ow = [{'id': G, 'type': 0, 'allow': '0', 'deny': str(VER | ESCRIBIR)},
              {'id': ROL_ELEGIR, 'type': 0, 'allow': str(VER | HISTORIA), 'deny': str(ESCRIBIR | REACCION)},
              {'id': DIRECTIVA, 'type': 0, 'allow': str(VER | HISTORIA), 'deny': '0'}]
        r = s.post('%s/guilds/%s/channels' % (API, G), timeout=30, data=json.dumps({
            'name': NOMBRE, 'type': 0, 'parent_id': (recib or {}).get('parent_id'), 'permission_overwrites': ow,
            'topic': 'Marca de qué quieres enterarte en DRA y toca ✅ Listo.'}))
        if not r.ok:
            sys.exit('  🔴 Discord dijo %s: %s' % (r.status_code, r.text[:200]))
        canal = r.json()
        if recib:
            s.patch('%s/guilds/%s/channels' % (API, G), timeout=30,
                    data=json.dumps([{'id': canal['id'], 'position': max(0, recib['position'] - 1)}]))
    if not aplicar:
        return 0
    js = "import('./bot/pings.js').then((P) => process.stdout.write(JSON.stringify(P.panelMsg())))"
    msg = json.loads(subprocess.run(['node', '-e', js], cwd=BASE, capture_output=True, text=True, encoding='utf-8', check=True).stdout)
    previos = [m for m in s.get('%s/channels/%s/messages' % (API, canal['id']), params={'limit': 10}, timeout=30).json()
               if isinstance(m, dict) and m.get('author', {}).get('bot')]
    if previos:
        r = s.patch('%s/channels/%s/messages/%s' % (API, canal['id'], previos[-1]['id']), data=json.dumps(msg), timeout=30)
        print('  ✏️ panel: %s' % ('al día' if r.ok else r.text[:160]))
    else:
        r = s.post('%s/channels/%s/messages' % (API, canal['id']), data=json.dumps(msg), timeout=30)
        print('  📌 panel: %s' % ('publicado' if r.ok else r.text[:160]))
    print('  canal: %s' % canal['id'])
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
