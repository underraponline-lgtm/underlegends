# -*- coding: utf-8 -*-
"""🎀 LA DECORACIÓN DE DRA, PARA LO QUE ARMA PYTHON (28/11/2026): los foros de DRA (bot/foros_dra.py) y el de eventos
grabados (bot/grabados_foro.py).

NO TIENE CATÁLOGO PROPIO: lee el de `bot/deco.js` (el bloque `DECO`, JSON puro), así los emojis, las frases en
cuadraditos y los de la aplicación viven en un solo lugar. Las reglas son las mismas —ver el encabezado de bot/deco.js—:
el emoji de DRA sólo en DRA, el de la aplicación en todos lados, y si no, el unicode.

    python bot/deco.py      el self-check (lee el catálogo y prueba que cada función diga lo mismo que la de JS)
"""
import io
import json
import os
import re

AQUI = os.path.dirname(os.path.abspath(__file__))
JS = os.path.join(AQUI, 'deco.js')
DRA = '841017460341604382'
FICHAS_MAX = 9
LETRAS_MAX = 4000
_CAT = {}


def catalogo(ruta=JS):
    """El `CATALOGO` de bot/deco.js (una vez por corrida)."""
    if ruta in _CAT:
        return _CAT[ruta]
    s = io.open(ruta, encoding='utf-8', newline='').read().replace('\r\n', '\n')
    m = re.search(r'// DECO:inicio[^\n]*\nexport const CATALOGO = (\{.*?\});\n// DECO:fin', s, re.S)
    if not m:
        raise SystemExit('no encuentro el bloque DECO en %s' % ruta)
    _CAT[ruta] = json.loads(m.group(1))
    return _CAT[ruta]


def en_dra(g):
    return str(g or '') == DRA


def e(clave, g='', cat=None):
    cat = cat or catalogo()
    if (cat.get('app') or {}).get(clave):
        return cat['app'][clave]
    if en_dra(g) and (cat.get('dra') or {}).get(clave):
        return cat['dra'][clave]
    return (cat.get('uni') or {}).get(clave, '')


def fuerte(x):
    return '**__%s__**' % x if str(x or '') else ''


def suave(x):
    return '*__%s__*' % x if str(x or '') else ''


def saludo(x):
    return '__***%s***__' % x if str(x or '') else ''


def clave_titulo(t):
    return re.sub(r'\s+', ' ', str(t or '').upper()).strip()


def titulo(texto, g='', emoji=None, nivel=2, cat=None):
    """La frase en cuadraditos si sus fichas están subidas; si no, `## <emoji> __Texto__`."""
    cat = cat or catalogo()
    t = str(texto or '').strip()
    if not t:
        return ''
    fs = (cat.get('fichas') or {}).get(clave_titulo(t))
    if isinstance(fs, list) and fs and all(isinstance(l, list) and 0 < len(l) <= FICHAS_MAX for l in fs):
        return '\n'.join(''.join(l) for l in fs)
    n = max(1, min(3, int(nivel or 2)))
    lead = e('ul', g, cat) if emoji is None else str(emoji or '')
    return '#' * n + ' ' + (lead + ' ' if lead else '') + '__' + t + '__'


def linea(g='', n=6, cat=None):
    cat = cat or catalogo()
    medio = e('ul', g, cat) if (en_dra(g) or (cat.get('app') or {}).get('ul')) else '✦'
    return '▬' * n + ' ' + medio + ' ' + '▬' * n


def punto(texto, g='', emoji='', marca=None, cat=None):
    cat = cat or catalogo()
    ls = str('' if texto is None else texto).split('\n')
    m = e('punto', g, cat) if marca is None else str(marca or '')
    pre = ' '.join(x for x in (m, emoji or '') if x)
    return '\n'.join('> ' + ((pre + ' ') if i == 0 and pre else '') + l for i, l in enumerate(ls))


def puntos(xs, g='', emoji='', cat=None):
    return '\n'.join(punto(x, g, emoji, cat=cat) for x in (xs or []) if x is not None and str(x) != '')


_CUSTOM = re.compile(r'<a?:([A-Za-z0-9_~]{2,32}):(\d{15,22})>')


def unicode_de(nombre, cat=None):
    cat = cat or catalogo()
    for fuente in ('dra', 'app'):
        for k, v in (cat.get(fuente) or {}).items():
            if str(v).split(':')[1] == nombre:
                return (cat.get('uni') or {}).get(k, '')
    return ''


def sin_propios(txt, cat=None):
    return _CUSTOM.sub(lambda m: unicode_de(m.group(1), cat), str(txt or ''))


def cabe(txt, maximo=LETRAS_MAX, cat=None):
    s = '' if txt is None else str(txt)
    if len(s) <= maximo:
        return s
    u = sin_propios(s, cat)
    return u if len(u) <= maximo else u[:max(0, maximo - 1)] + '…'


def _auto():
    cat = catalogo()
    mal = []

    def ok(c, que):
        print(('  ✓ ' if c else '  ✗ ') + que)
        if not c:
            mal.append(que)

    ok(set(cat['dra']) <= set(cat['uni']), 'cada emoji de DRA tiene su unicode (el de afuera de DRA)')
    ok(all(_CUSTOM.fullmatch(v) for v in cat['dra'].values()), 'los de DRA son <:nombre:id> o <a:nombre:id>')
    ok(e('punto', DRA) == cat['dra']['punto'] and e('punto', '1') == cat['uni']['punto'] and e('punto') == cat['uni']['punto'],
       'el punto blanco: el de DRA sólo en DRA; en otro servidor (o sin saber), el unicode')
    sin = dict(cat, fichas={}, app={})
    ok(titulo('Tu buzón', DRA, cat=sin) == '## %s __Tu buzón__' % cat['dra']['ul'] and titulo('Tu buzón', '9', cat=sin) == '## 🐉 __Tu buzón__',
       'sin fichas, el título es `## <emoji> __Texto__`')
    con = dict(cat, fichas={'TU BUZÓN': [['<:t_a_1:111111111111111111>', '<:t_a_2:111111111111111112>']]})
    ok(titulo('tu  buzón', '9', cat=con) == '<:t_a_1:111111111111111111><:t_a_2:111111111111111112>',
       'con fichas, la frase en cuadraditos (en cualquier servidor: son de la aplicación)')
    ok(punto('a\nb', DRA) == '> %s a\n> b' % cat['dra']['punto'], 'un punto de varias líneas sigue en la misma cita')
    ok(linea('9') == '▬▬▬▬▬▬ ✦ ▬▬▬▬▬▬', 'la línea, afuera de DRA')
    largo = (cat['dra']['punto'] + ' ') * 200
    ok(len(cabe(largo, 1000)) <= 1000 and '<:' not in cabe(largo, 1000), 'lo que no entra pierde los emojis propios antes que el texto')
    ok(fuerte('x') == '**__x__**' and suave('x') == '*__x__*' and saludo('¡Hola!') == '__***¡Hola!***__', 'el énfasis de DRA')
    print('\ntodo bien' if not mal else '\n%d mal' % len(mal))
    return not mal


if __name__ == '__main__':
    import sys
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:                                     # noqa: BLE001
        pass
    sys.exit(0 if _auto() else 1)
