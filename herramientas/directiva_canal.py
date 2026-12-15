# -*- coding: utf-8 -*-
"""📋 EL CANAL DEL TABLERO DE LA DIRECTIVA (15/12/2026).

    python herramientas/directiva_canal.py             qué haría, sin tocar nada
    python herramientas/directiva_canal.py --aplicar   crea ╏📋╏tablero-directiva en CENTRAL (si no está), lo anota en
                                                       bot/directiva.js (`CANAL`) y publica o pone al día el tablero

Privado: lo ve sólo la Directiva, y sólo escribe el bot. Después hay que desplegar el Worker (por `CANAL`, para el
resumen del lunes).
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
NOMBRE = '╏📋╏tablero-directiva'
VER, ESCRIBIR, HISTORIA = 1 << 10, 1 << 11, 1 << 16
MODULO = os.path.join(BASE, 'bot', 'directiva.js')


def _n(s):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower())


def main(argv):
    import requests
    import fotos as F
    aplicar = '--aplicar' in argv
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'Content-Type': 'application/json',
                      'X-Audit-Log-Reason': 'Tablero de la Directiva (Dlx, 14/12/2026)'})
    chs = s.get('%s/guilds/%s/channels' % (API, G), timeout=30).json()
    canal = next((c for c in chs if c['type'] == 0 and _n(c['name']) == _n(NOMBRE)), None)
    central = next((c for c in chs if c['type'] == 4 and _n(c['name']).startswith('central')), None)
    if not canal:
        print(('  ✅ ' if aplicar else '  · ') + 'el canal «%s» en CENTRAL (lo ve la Directiva, escribe el bot)' % NOMBRE)
        if not aplicar:
            return 0
        ow = [{'id': G, 'type': 0, 'allow': '0', 'deny': str(VER)},
              {'id': DIRECTIVA, 'type': 0, 'allow': str(VER | HISTORIA), 'deny': str(ESCRIBIR)}]
        r = s.post('%s/guilds/%s/channels' % (API, G), timeout=30, data=json.dumps(
            {'name': NOMBRE, 'type': 0, 'parent_id': (central or {}).get('id'), 'permission_overwrites': ow}))
        if not r.ok:
            sys.exit('  🔴 Discord dijo %s: %s' % (r.status_code, r.text[:200]))
        canal = r.json()
    with io.open(MODULO, encoding='utf-8') as f:
        t = f.read()
    n = re.sub(r"export const CANAL = '\d*';", "export const CANAL = '%s';" % canal['id'], t)
    if n != t and aplicar:
        with io.open(MODULO, 'w', encoding='utf-8') as f:
            f.write(n)
        print('  ✍️ bot/directiva.js: CANAL = %s (falta desplegar)' % canal['id'])
    if not aplicar:
        return 0
    js = "import('./bot/directiva.js').then((D) => process.stdout.write(JSON.stringify(D.tableroMsg())))"
    msg = json.loads(subprocess.run(['node', '-e', js], cwd=BASE, capture_output=True, text=True, encoding='utf-8', check=True).stdout)
    previos = [m for m in s.get('%s/channels/%s/messages' % (API, canal['id']), params={'limit': 20}, timeout=30).json()
               if isinstance(m, dict) and m.get('author', {}).get('bot') and any('dr:mias' in json.dumps(c) for c in m.get('components', []))]
    if previos:
        r = s.patch('%s/channels/%s/messages/%s' % (API, canal['id'], previos[-1]['id']), data=json.dumps(msg), timeout=30)
        print('  ✏️ tablero: %s' % ('al día' if r.ok else r.text[:160]))
    else:
        r = s.post('%s/channels/%s/messages' % (API, canal['id']), data=json.dumps(msg), timeout=30)
        print('  📌 tablero: %s' % ('publicado' if r.ok else r.text[:160]))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
