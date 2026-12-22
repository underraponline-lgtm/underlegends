# -*- coding: utf-8 -*-
"""🎫 LOS TICKETS DE SOPORTE DE DRA, DEL LADO DEL CICLO (29/11/2026). Lo que se ve y se toca vive en bot/tickets.js.

    python bot/tickets.py --panel        publica o edita el panel en 🎟️˚┊ticket-soporte
    python bot/tickets.py --estado       lo que hay

🐉 Las imágenes del panel son del dragón: las sube bot/carteles_dragon.py.
"""
import json
import os
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'


def _pedir(cuerpo):
    import requests
    import clave_ciclo as CC
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    r = requests.post(WORKER + '/tickets', data=json.dumps(cuerpo).encode('utf-8'),
                      headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'}, timeout=60)
    try:
        return r.status_code, r.json()
    except ValueError:
        return r.status_code, {'error': r.content.decode('utf-8', 'replace')[:120]}


def main():
    a = sys.argv[1:]
    for k in ('panel', 'estado'):
        if '--' + k in a:
            st, r = _pedir({'accion': k})
            print('   %s %s %s' % ('✅' if st == 200 and r.get('ok') else '🔴', st,
                                   json.dumps({x: r.get(x) for x in ('msg', 'nuevo', 'error', 'estado') if r.get(x) is not None}, ensure_ascii=False)))
            return 0 if st == 200 else 1
    print(__doc__)
    return 0


if __name__ == '__main__':
    sys.exit(main())
