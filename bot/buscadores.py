# -*- coding: utf-8 -*-
"""🔎 AVISARLE A BING QUÉ PÁGINAS TENEMOS (IndexNow). Dlx, 31/12/2026: «sí dale, mándalo a Bing».

    python bot/buscadores.py --ver       cuántas direcciones irían, y si la página ya sirve la clave. No manda nada
    python bot/buscadores.py --mandar    las manda, de una vez
    python bot/buscadores.py --auto      el self-check, sin red

IndexNow no pide cuenta: el sitio demuestra que es suyo sirviendo un `.txt` con una clave, y con esa clave se manda la lista
de direcciones. Bing la comparte con los demás buscadores que lo usan. Reglas: https://www.indexnow.org/documentation

🔒 LA CLAVE NO SE ESCRIBE NI SE IMPRIME: el protocolo pide que sólo la sepan el sitio y los buscadores, y este repo es público.
Sale del token de Cloudflare (`clave()`), que ya está donde se publica la página, así que no hay un secreto nuevo que
guardar ni que rotar: si el token cambia, la próxima subida sirve la clave nueva.

⚠️ SÓLO VA LO QUE YA ESTÁ EN `sitemap.xml`, que es lo público, y sólo de nuestro sitio.
"""
import hashlib
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCR)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

HOST = 'underlegends.pages.dev'
WEB = 'https://' + HOST
DESTINO = 'https://www.bing.com/indexnow'
#: lo más que acepta un aviso
TOPE = 10000
PREFIJO = 'lg-indexnow:'
#: qué quiere decir cada respuesta (documentación de IndexNow)
DICE = {200: 'recibidas', 202: 'recibidas; falta que el buscador lea la clave de la página', 400: 'el pedido está mal armado',
        403: 'todavía no validó la clave: si la página ya la sirve, probar de nuevo en medio minuto (la primera vez, 31/12/2026, fue así)', 422: 'hay direcciones que no son de este sitio, o la clave no tiene su forma',
        429: 'demasiados avisos: esperar'}


def clave(token):
    """La clave de este sitio, siempre la misma con el mismo token. Sin token no hay clave. Pura."""
    return hashlib.sha256((PREFIJO + token).encode('utf-8')).hexdigest()[:32] if token else ''


def archivo(token):
    """`(ruta, contenido)` del `.txt` que demuestra que el sitio es nuestro, o `None`. Lo suma `paginas_subir.py`. Pura."""
    k = clave(token)
    return (k + '.txt', k.encode('ascii')) if k else None


def direcciones(xml):
    """Las del mapa del sitio, sin repetir y sólo las nuestras. Pura."""
    out = []
    for u in re.findall(r'<loc>\s*(.*?)\s*</loc>', xml or ''):
        u = u.replace('&amp;', '&')
        if u.startswith(WEB + '/') and u not in out:
            out.append(u)
    return out[:TOPE]


def aviso(token, urls):
    """Lo que se manda. Pura."""
    k = clave(token)
    return {'host': HOST, 'key': k, 'keyLocation': '%s/%s.txt' % (WEB, k), 'urlList': urls}


def _auto():
    mal = 0

    def ok(c, que):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('✅' if c else '🔴', que))

    k = clave('x')
    ok(re.match(r'^[0-9a-f]{32}$', k) and k == clave('x') != clave('y'), 'la clave tiene la forma que pide IndexNow y depende sólo del token')
    ok(clave('') == '' and archivo(None) is None, 'sin token no hay clave ni archivo')
    ok(archivo('x') == (k + '.txt', k.encode()), 'el archivo se llama como la clave y la trae adentro')
    xml = '<urlset><url><loc>%s/a</loc></url><url><loc> %s/b?x=1&amp;y=2 </loc></url><url><loc>%s/a</loc></url><url><loc>https://otro.com/c</loc></url></urlset>' % (WEB, WEB, WEB)
    ok(direcciones(xml) == [WEB + '/a', WEB + '/b?x=1&y=2'], 'sólo las nuestras, sin repetir y con el & de verdad')
    a = aviso('x', [WEB + '/a'])
    ok(a['host'] == HOST and a['keyLocation'] == '%s/%s.txt' % (WEB, k) and a['urlList'] == [WEB + '/a'], 'el aviso dice dónde está la clave')
    print('\n%s\n' % ('🔴 %d mal' % mal if mal else '✅ todo bien'))
    return 1 if mal else 0


def main():
    if '--auto' in sys.argv:
        return _auto()
    import requests
    from paginas_subir import env
    tok = env().get('CLOUDFLARE_API_TOKEN')
    if not tok:
        sys.exit('falta CLOUDFLARE_API_TOKEN en .env')
    a = aviso(tok, direcciones(requests.get(WEB + '/sitemap.xml', timeout=60).text))
    r = requests.get(a['keyLocation'], timeout=30)
    # ⚠️ la página contesta 200 a cualquier ruta (el index.html): se mira lo que dice, no el número
    sirve = r.status_code == 200 and r.text.strip() == a['key']
    print('   %d direcciones · la página %s la clave' % (len(a['urlList']), 'ya sirve' if sirve else 'todavía NO sirve'))
    if '--mandar' not in sys.argv:
        print('   (no mandé nada: con --mandar)')
        return 0
    if not sirve or not a['urlList']:
        print('   🔴 no mando: %s' % ('sin direcciones' if sirve else 'primero hay que publicar la página'))
        return 1
    r = requests.post(DESTINO, json=a, headers={'Content-Type': 'application/json; charset=utf-8'}, timeout=60)
    print('   %s %d: %s' % ('✅' if r.status_code in (200, 202) else '🔴', r.status_code, DICE.get(r.status_code, 'respuesta desconocida')))
    if r.status_code not in (200, 202):   # lo que explica el buscador, sin la clave por si la repite
        print('      %s' % re.sub(r'\s+', ' ', r.text).replace(a['key'], '(clave)')[:300])
    return 0 if r.status_code in (200, 202) else 1


if __name__ == '__main__':
    raise SystemExit(main())
