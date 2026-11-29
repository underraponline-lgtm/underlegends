# -*- coding: utf-8 -*-
"""🎫 LOS TICKETS DE SOPORTE DE DRA, DEL LADO DEL CICLO (29/11/2026). Lo que se ve y se toca vive en bot/tickets.js.

    python bot/tickets.py --imagenes     la franja del panel, a R2 (y su dirección a tickets.js)
    python bot/tickets.py --panel        publica o edita el panel en 🎟️˚┊ticket-soporte
    python bot/tickets.py --estado       lo que hay
"""
import hashlib
import io
import json
import os
import re
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
JS = os.path.join(AQUI, 'tickets.js')
#: la franja, con el estilo de los carteles de DRA (bot/buzon_img.py), como la de «Necesito ayuda» de antes
FRANJA = ('¿Necesitas', 'Ayuda?', 'Abre un ticket')


def imagenes():
    import tempfile
    import requests
    import buzon_img as BI
    import subir_cartas as SC
    s = SC.sesion()
    with tempfile.TemporaryDirectory() as tmp:
        ruta = BI.foto(BI.html_franja(*FRANJA), os.path.join(tmp, 'f.png'))
        with open(ruta, 'rb') as f:
            png = f.read()
    clave = 'paneles/ticket-franja-%s.png' % hashlib.sha256(png).hexdigest()[:10]
    url = '%s/%s' % (SC.PUBLICA, clave)
    if requests.head(url, timeout=20).status_code != 200:
        r = s.put('%s/objects/%s' % (SC.API, clave), data=png, headers={'Content-Type': 'image/png'}, timeout=60)
        if SC._ok(r, clave) is None:
            raise SystemExit('🔴 no subió a R2: %s' % clave)
    js = io.open(JS, encoding='utf-8').read()
    nuevo = re.sub(r"export const IMG = \{[^\n]*\};", "export const IMG = { franja: '%s' };" % url, js, count=1)
    with io.open(JS, 'w', encoding='utf-8', newline='\n') as f:
        f.write(nuevo)
    print('   🖼️ la franja en R2; IMG de tickets.js %s' % ('al día' if nuevo != js else 'igual'))
    return 0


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
    if '--imagenes' in a:
        return imagenes()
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
