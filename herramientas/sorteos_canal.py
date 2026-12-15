# -*- coding: utf-8 -*-
"""🗳️ EL CANAL DE ENCUESTAS DE DRA (15/12/2026; hasta ese mismo día, «sorteos-y-encuestas»).

    python herramientas/sorteos_canal.py             qué haría, sin tocar nada
    python herramientas/sorteos_canal.py --aplicar   crea ╏🎟️╏sorteos-y-encuestas en el LOBBY (si no está) y publica o pone
                                                     al día el panel (bot/sorteos_dc.js)

Público: lo ven todos, sólo escribe el bot. Dlx, 14/12/2026: el sorteo y las encuestas, los mismos de la página.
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
NOMBRE = '•「🗳️」encuestas'  # el estilo del LOBBY; sólo encuestas: el sorteo sale de sorpresa en dinámicas (Dlx, 15/12/2026)
ESCRIBIR, REACCION, HILOS = 1 << 11, 1 << 6, (1 << 35) | (1 << 36)


def _n(s):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower())


def main(argv):
    import requests
    import fotos as F
    aplicar = '--aplicar' in argv
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'Content-Type': 'application/json',
                      'X-Audit-Log-Reason': 'Canal de sorteos y encuestas (Dlx, 14/12/2026)'})
    chs = s.get('%s/guilds/%s/channels' % (API, G), timeout=30).json()
    canal = next((c for c in chs if c['type'] == 0 and (_n(c['name']) == _n(NOMBRE) or _n(c['name']) == _n('sorteos-y-encuestas'))), None)
    if canal and canal['name'] != NOMBRE and aplicar:
        s.patch('%s/channels/%s' % (API, canal['id']), data=json.dumps({'name': NOMBRE, 'topic': 'Las encuestas de Under Legends: las mismas de la página.'}), timeout=30)
        print('  ✏️ el canal ahora se llama «%s»' % NOMBRE)
    recib = next((c for c in chs if c['type'] == 0 and 'recibidor' in _n(c['name'])), None)
    if not canal:
        print(('  ✅ ' if aplicar else '  · ') + 'el canal «%s» en el LOBBY (lo ven todos, escribe el bot)' % NOMBRE)
        if not aplicar:
            return 0
        ow = [{'id': G, 'type': 0, 'allow': '0', 'deny': str(ESCRIBIR | REACCION | HILOS)}]
        r = s.post('%s/guilds/%s/channels' % (API, G), timeout=30, data=json.dumps(
            {'name': NOMBRE, 'type': 0, 'parent_id': (recib or {}).get('parent_id'), 'permission_overwrites': ow,
             'topic': 'Los sorteos y las encuestas de Under Legends: los mismos de la página.'}))
        if not r.ok:
            sys.exit('  🔴 Discord dijo %s: %s' % (r.status_code, r.text[:200]))
        canal = r.json()
    if not aplicar:
        return 0
    js = "import('./bot/sorteos_dc.js').then((S) => process.stdout.write(JSON.stringify(S.panelMsg())))"
    msg = json.loads(subprocess.run(['node', '-e', js], cwd=BASE, capture_output=True, text=True, encoding='utf-8', check=True).stdout)
    previos = [m for m in s.get('%s/channels/%s/messages' % (API, canal['id']), params={'limit': 20}, timeout=30).json()
               if isinstance(m, dict) and m.get('author', {}).get('bot') and any(('st:entrar' in json.dumps(c) or 'enc:ver' in json.dumps(c)) for c in m.get('components', []))]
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
