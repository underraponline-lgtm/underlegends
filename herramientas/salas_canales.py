# -*- coding: utf-8 -*-
"""🎤 LOS CANALES DE VOZ DE CYPHER DE DRA: SÓLO EL PANEL EN SU CHAT (14/12/2026).

    python herramientas/salas_canales.py             qué haría, sin tocar nada
    python herramientas/salas_canales.py --aplicar   lo hace (se puede correr de nuevo)

Dlx, 14/12/2026: *«no veo los paneles de los canales de voz de cyphers… la idea es que no escriba nadie, que solamente se vea
el panel»*. Para cada sala (las de `esSala()` de grabador/salas.js: voz de DRA con «cypher» o «24/7» en el nombre, sin la reunión):
  1. @everyone NO puede escribir en el chat del canal de voz (ver, conectarse y hablar, igual que antes).
  2. El panel de la sala (bot/salas.js) se publica ya, aunque esté vacía: por el Worker (`/sala` con `panel`), así el objeto
     sabe cuál es y no publica otro cuando entre el primero.
⚠️ No toca ningún otro canal ni ningún otro permiso.
"""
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
ESCRIBIR = 1 << 11


def es_sala(c):
    n = unicodedata.normalize('NFKD', c.get('name') or '')
    return c.get('type') in (2, 13) and re.search(r'cypher|24\s*/\s*7', n, re.I) and not re.search('reuni', n, re.I)


def main(argv):
    import requests
    import fotos as F
    import clave_ciclo as CC
    aplicar = '--aplicar' in argv
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'Content-Type': 'application/json'})
    salas = [c for c in s.get('%s/guilds/%s/channels' % (API, G), timeout=30).json() if es_sala(c)]
    for c in salas:
        ow = next((o for o in c.get('permission_overwrites', []) if o['id'] == G), {'allow': '0', 'deny': '0'})
        a, d = int(ow['allow']), int(ow['deny'])
        if not d & ESCRIBIR:
            print(('  ✅ ' if aplicar else '  · ') + '%s: @everyone ya no escribe en el chat' % c['name'])
            if aplicar:
                r = s.put('%s/channels/%s/permissions/%s' % (API, c['id'], G), data=json.dumps(
                    {'type': 0, 'allow': str(a & ~ESCRIBIR), 'deny': str(d | ESCRIBIR)}),
                    headers={'X-Audit-Log-Reason': 'Salas de cypher: sólo el panel (Dlx, 14/12/2026)'}, timeout=30)
                if not r.ok:
                    sys.exit('  🔴 Discord dijo %s: %s' % (r.status_code, r.text[:200]))
        print(('  ✅ ' if aplicar else '  · ') + '%s: el panel' % c['name'])
        if aplicar:
            r = requests.post(WORKER + '/sala', data=json.dumps({'c': c['id'], 'n': c['name'], 'gente': [], 'panel': True}),
                              headers={'x-lg-ciclo': CC.clave(F.env('DISCORD_TOKEN')), 'content-type': 'application/json'}, timeout=60)
            print('     %s' % r.text[:160])
    if not aplicar:
        print('\n(sin --aplicar no toco nada)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
