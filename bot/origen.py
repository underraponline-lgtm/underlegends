# -*- coding: utf-8 -*-
"""👣 DE QUÉ MENSAJE LLEGA CADA UNO: la marca `?de=dc-<mensaje>-<botón>` de los enlaces que publica Python (25/12/2026).

    from origen import marcar
    return marcar({...el mensaje...}, 'evento')     # sus botones y el título del embed que van a la página

Dlx, 25/12/2026: «Falta marcar los enlaces de los avisos automáticos. Ok, pues haz eso». Lo que arma el Worker ya sale
marcado (`conOrigen()` de bot/vista.js); lo que mandan los guiones de acá iba pelado, y quien tocaba «La llave» en el aviso
de un evento contaba como «llega directo». La página lee la marca (`canalDe()` de web/src/App.jsx) y la saca de la dirección.

⚠️ SE MARCA AL ARMAR EL MENSAJE, no al mandarlo: varios guiones comparan lo que armaron con lo que ya está en Discord para
saber si lo editan, y marcado sólo al salir serían distintos en cada vuelta.
⚠️ Las mismas reglas que `conOrigen()`: ni archivos, ni `/api/`, ni lo que ya trae `de` o `utm_source`.

    python bot/origen.py --auto
"""
import re
import sys
import unicodedata

PAGINA = 'https://underlegends.pages.dev'
#: lo que admite `canalDe()`: 30 letras en total, con el `dc-`
MAX = 30


def _letras(s):
    s = unicodedata.normalize('NFD', str(s or ''))
    s = ''.join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def con(url, mensaje, boton=''):
    """La dirección con su marca, si va a una página nuestra; si no, igual. Pura"""
    u = str(url or '')
    if not re.match(r'https://underlegends\.pages\.dev([/?#]|$)', u) or re.search(r'[?&](de|utm_source)=', u):
        return url
    if u.startswith(PAGINA + '/api/') or re.search(r'\.\w{2,5}([?#]|$)', u[len(PAGINA):]):
        return url
    q = ('dc-' + '-'.join(x for x in (_letras(mensaje), _letras(boton)) if x))[:MAX].rstrip('-')
    base, almohadilla, h = u.partition('#')
    r = base + ('/' if base == PAGINA else '') + ('&' if '?' in base else '?') + 'de=' + q + almohadilla + h
    return r if len(r) <= 512 else url


def sin(url):
    """La dirección sin su marca, para compararla. Pura"""
    return re.sub(r'([?&])de=dc-[a-z0-9-]*(&|#|$)', lambda m: m.group(1) if m.group(2) == '&' else m.group(2), str(url or ''))


def marcar(x, mensaje):
    """Marca, en el lugar, los botones con enlace y el título de los embeds de un mensaje (dict o lista). Devuelve `x`.

    Las imágenes (`media`, `image`, `thumbnail`, `icon_url`) no: no son un `url` de botón ni de embed."""
    if isinstance(x, list):
        for y in x:
            marcar(y, mensaje)
    elif isinstance(x, dict):
        if isinstance(x.get('url'), str) and ((x.get('type') == 2 and x.get('style') == 5) or 'description' in x and 'title' in x):
            x['url'] = con(x['url'], mensaje, x.get('label') or '')
        for k in ('components', 'embeds', 'accessory'):
            if isinstance(x.get(k), (list, dict)):
                marcar(x[k], mensaje)
    return x


def _auto():
    mal = []

    def ok(c, q):
        print('  %s %s' % ('✅' if c else '🔴', q))
        if not c:
            mal.append(q)
    L = PAGINA + '/freestyle-rap/llave/12'
    ok(con(L, 'evento') == L + '?de=dc-evento', 'el título del aviso de un evento')
    ok(con(L, 'ganadores', 'Próximos eventos') == L + '?de=dc-ganadores-proximos-eventos' and len(con(L, 'x' * 40)) == len(L) + 34, 'sin tildes, y corta a las 30 letras')
    ok(con(PAGINA, 'lunes') == PAGINA + '/?de=dc-lunes' and con(PAGINA + '/?a=1#x', 'z') == PAGINA + '/?a=1&de=dc-z#x', 'la raíz, y con otra cosa en la dirección')
    ok(all(con(u, 'x') == u for u in (L + '?de=ig', PAGINA + '/ul.png?v=1', PAGINA + '/api/lobby', 'https://discord.com/channels/1', '')) and con(None, 'x') is None,
       'lo que ya trae marca, los archivos, /api/ y lo de otro sitio, igual')
    ok(all(sin(con(u, 'x', 'y')) == u for u in (L, PAGINA + '/a?b=1', PAGINA + '/a?b=1#c', PAGINA + '/a#c')), '`sin()` la deshace')
    m = {'embeds': [{'title': 'A', 'description': 'b', 'url': L, 'image': {'url': PAGINA + '/x'}}],
         'components': [{'type': 17, 'components': [{'type': 9, 'accessory': {'type': 2, 'style': 5, 'label': 'Ver', 'url': L}},
                                                    {'type': 12, 'items': [{'media': {'url': PAGINA + '/foto'}}]}]}]}
    marcar(m, 'evento')
    ok(m['embeds'][0]['url'].endswith('?de=dc-evento') and m['embeds'][0]['image']['url'] == PAGINA + '/x'
       and m['components'][0]['components'][0]['accessory']['url'].endswith('?de=dc-evento-ver')
       and m['components'][0]['components'][1]['items'][0]['media']['url'] == PAGINA + '/foto', 'un mensaje entero: botones y título sí, imágenes no')
    import json
    antes = json.dumps(m, sort_keys=True)
    ok(json.dumps(marcar(m, 'otro'), sort_keys=True) == antes, 'marcarlo dos veces no lo cambia')
    print('\n%s origen: %d mal' % ('🔴' if mal else '✅', len(mal)))
    return 1 if mal else 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    sys.exit(_auto())
