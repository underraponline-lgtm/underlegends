# -*- coding: utf-8 -*-
"""🛡️ EL LOGO DE LA CREW DE CADA UNO, PARA LAS CARTAS (Dlx, 24/11/2026, a la carta de Temporada: «debajo del servidor
ahora estará el logo de la crew»).

    from comun import logo_crew as LC
    LC.de('makmah')        -> 'https://…r2.dev/logos-crews/….webp'   (la imagen que subió su crew)
    LC.de('oasis')         -> 'data:image/svg+xml;base64,…'           (su escudo armado)
    LC.de('nadie')         -> ''                                      (sin crew no hay pieza)
    python comun/logo_crew.py         el self-check

DE DÓNDE SALE, en el orden en que se pregunta (el mismo de la página, `escudoDe()` de web/src/escudo.jsx):
  1. la crew de la persona: `datos/crews_vivas.json` (las crews de la gente, `bot/crews_vivas.py`), por su clave;
  2. su `logo` si es una imagen (R2);
  3. si es un escudo armado (`esc:forma.simbolo.a.b[.division.borde.c][.SIGLA]`), dibujado acá en SVG;
  4. sin logo: el PNG oficial de `comun/logos_crew/<id>.png` si la crew es de las de antes (Follombia, KS);
  5. y si tampoco, el escudo que sale de su nombre (`delNombre()`), siempre el mismo — como en la página.

⚠️ LAS PIEZAS NO ESTÁN ACÁ (26/12/2026): se leen de bot/escudo_piezas.js, que es el único catálogo. Lo que sí está dos
veces es el DIBUJO —la carta sale de Python y la página de JavaScript—: el de antes, en `svg()` y en `Escudo` de
web/src/escudo.jsx, y el de los extras, en `_nuevo()` y en `dibujoNuevo()`, atados por bot/escudo_casos.json. Y el hash de
`delNombre()`, que tiene que dar igual o la misma crew lleva un escudo en la página y otro en su carta.
"""
import base64
import json
import os
import re
import sys
import unicodedata

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
VIVAS = os.path.join(BASE, 'datos', 'crews_vivas.json')
OFICIALES = os.path.join(SCR, 'logos_crew')
PIEZAS = os.path.join(BASE, 'bot', 'escudo_piezas.js')
CASOS = os.path.join(BASE, 'bot', 'escudo_casos.json')



def _catalogo():
    """Los catálogos de `bot/escudo_piezas.js`, leídos del archivo (26/12/2026: hasta ese día estaban copiados acá). Sin
    ejecutarlo: cada pieza va en su renglón, `clave: 'trazado',`."""
    t = open(PIEZAS, encoding='utf-8').read()

    def dic(n):
        b = t.split('export const %s = {\n' % n, 1)[1].split('\n};', 1)[0]
        return dict(re.findall(r"^\s*(\w+): '([^']*)',", b + ',', re.M))

    def lista(n):
        return re.findall(r"'([^']*)'", re.search(r'const %s = (?:new Set\()?\[(.*?)\]' % n, t, re.S).group(1))
    lugar = dict(re.findall(r"^\s*(\w+): '([^']*)',", t.split('const LUGAR_AD = {\n', 1)[1].split('\n};', 1)[0], re.M))
    return dic, lista, lugar


_dic, _lista, LUGAR_AD = _catalogo()
FORMAS, SIMBOLOS, DIVISIONES = _dic('FORMAS'), _dic('SIMBOLOS'), _dic('DIVISIONES')
TEXTURAS, TEXTURA_TAM, ADORNOS = _dic('TEXTURAS'), _dic('TEXTURA_TAM'), _dic('ADORNOS')
TRAZO, HUECOS, DETRAS = set(_lista('TRAZO')), set(_lista('HUECOS')), set(_lista('DETRAS'))
COLORES, BORDES = _lista('COLORES'), _lista('BORDES')
BORDES_ANTES = ['fino', 'grueso', 'doble']
FORMAS_ANTES = ['escudo', 'circulo', 'hexagono', 'rombo']
SIMBOLOS_ANTES = ['corona', 'micro', 'llama', 'rayo', 'estrella', 'calavera', 'diamante', 'ojo', 'puno', 'alas']
COLORES_ANTES = COLORES[:10]
LUGARES = {'arriba': (50, 20), 'abajo': (50, 80), 'izquierda': (23, 40), 'derecha': (77, 40)}


def _ent(a, b, paso):
    def f(v):
        if not re.match(r'^-?\d{1,3}$', v) or str(int(v)) != v:
            return None
        n = int(v)
        return n if a <= n <= b and n % paso == 0 else None
    return f


def _una(xs):
    return lambda v: v if v in xs else None


def _color(v):
    return v if re.match(r'^[0-9a-f]{6}$', v) else None


# los mismos `EXTRAS` de bot/escudo_piezas.js: la clave corta, el campo, lo de siempre (no se escribe) y cómo se lee
EXTRAS = [
    ('t', 'tex', '', _una(TEXTURAS)), ('f', 'texf', 2, _ent(1, 3, 1)),
    ('z', 'tam', 100, _ent(60, 130, 5)), ('g', 'giro', 0, _ent(-45, 45, 5)), ('v', 'sube', 0, _ent(-15, 15, 5)),
    ('m', 'espejo', 0, _ent(1, 1, 1)), ('n', 'contorno', 0, _ent(1, 1, 1)),
    ('s', 'simb2', '', _una([k for k in SIMBOLOS if k != 'sigla'])), ('l', 'lugar2', 'abajo', _una(LUGARES)), ('k', 'c2', '', _color),
    ('r', 'cborde', '030304', _color), ('o', 'adorno', '', _una(['cinta'] + list(ADORNOS))), ('q', 'cadorno', '', _color),
]
_ESC = re.compile(r'^esc:([a-z]+)\.([a-z]+)\.([0-9a-f]{6})\.([0-9a-f]{6})(?:\.([a-z]+)\.([a-z]+)\.([0-9a-f]{6}))?'
                  r'(?:\.([^\W_a-z]{2,4}))?$')

def leer(logo):
    """`{forma, simb, a, b, div, borde, c, sigla}` de un `esc:…`, o None (`leerEscudo()` de escudo.jsx)."""
    cod, tiene_ex, ex = unicodedata.normalize('NFC', str(logo or '')).partition('~')
    m = _ESC.match(cod)
    if not m or m.group(1) not in FORMAS or m.group(2) not in SIMBOLOS:
        return None
    sigla = m.group(8) or ''
    if sigla and (sigla.lower() == sigla):          # la sigla va en mayúsculas o números, como en el .jsx (\p{Lu}\p{Lo}\p{N})
        if not all(ch.isdigit() or unicodedata.category(ch) == 'Lo' for ch in sigla):
            return None
    e = {'forma': m.group(1), 'simb': m.group(2), 'a': m.group(3), 'b': m.group(4), 'div': 'liso', 'borde': 'fino',
         'c': m.group(4), 'sigla': sigla}
    if m.group(5) is not None:
        if m.group(5) not in DIVISIONES or m.group(6) not in BORDES:
            return None
        e.update(div=m.group(5), borde=m.group(6), c=m.group(7))
    if not tiene_ex:
        return e
    # 🧩 los extras (26/12/2026), en el orden de `EXTRAS` y sin repetir, como `leerPiezas()`
    i = 0
    for par in ex.split(','):
        x = re.match(r'^([a-z])-(-?[a-z0-9]+)$', par)
        while x and i < len(EXTRAS) and EXTRAS[i][0] != x.group(1):
            i += 1
        if not x or i >= len(EXTRAS):
            return None
        v = EXTRAS[i][3](x.group(2))
        if v is None or v == EXTRAS[i][2]:
            return None
        e[EXTRAS[i][1]] = v
        i += 1
    return e


def es_nuevo(e):
    """¿Se dibuja por el camino nuevo (`esNuevo()` de bot/escudo_piezas.js)? Uno de antes, por el de siempre."""
    return e.get('borde', 'fino') not in BORDES_ANTES or any(e.get(x[1], x[2]) not in (x[2], '', None) for x in EXTRAS)


def _luz(h):
    n = int(h, 16)

    def c(v):
        x = v / 255
        return x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4
    return 0.2126 * c(n >> 16) + 0.7152 * c((n >> 8) & 255) + 0.0722 * c(n & 255)


def _simb(simb, col, ancho):
    return '<path d="%s" fill="%s"%s stroke="#%s" stroke-width="%d" stroke-linejoin="round" stroke-linecap="round"/>' % (
        SIMBOLOS[simb], 'none' if simb in TRAZO else '#' + col, ' fill-rule="evenodd"' if simb in HUECOS else '', col,
        (6 if simb in TRAZO else 2) + ancho)


def _texto(txt, y, tam, col, orilla):
    return ('<text x="50" y="%d" dy="0.35em" text-anchor="middle" font-size="%d" font-weight="900" fill="#%s" stroke="#030304" '
            'stroke-width="%d" paint-order="stroke" style="font-family:Archivo,sans-serif;letter-spacing:-0.02em">%s</text>'
            % (y, tam, col, orilla, txt.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')))


def _nuevo(e, sigla='', uid='k'):
    """EL ESCUDO CON EXTRAS: escribe EXACTAMENTE lo mismo que `dibujoNuevo()` de bot/escudo_piezas.js. Los ata
    `bot/escudo_casos.json`: si se toca uno, se toca el otro."""
    forma, div, borde = FORMAS[e['forma']], DIVISIONES[e.get('div') or 'liso'], e.get('borde') or 'fino'
    c, orilla, txt = e.get('c') or e['b'], e.get('cborde') or '030304', str(e.get('sigla') or sigla or '?')[:4]
    p = ['<defs><clipPath id="%s"><path d="%s"/></clipPath>' % (uid, forma)]
    if e.get('tex'):
        w, h = TEXTURA_TAM[e['tex']].split(' ')
        p.append('<pattern id="%st" width="%s" height="%s" patternUnits="userSpaceOnUse"><path d="%s" fill="#%s" fill-rule="evenodd"/></pattern>'
                 % (uid, w, h, TEXTURAS[e['tex']], '030304' if _luz(e['a']) > 0.4 else 'f6f6f6'))
    p.append('</defs>')
    ad = e.get('adorno') or ''
    adorno = ('<path d="%s" fill="#%s" stroke="#030304" stroke-width="2" stroke-linejoin="round"/>'
              % (ADORNOS[ad], e.get('cadorno') or c)) if ad and ad != 'cinta' else ''
    if ad in DETRAS:
        p.append(adorno)
    if ad:
        p.append('<g transform="translate(%s)">' % LUGAR_AD[ad])
    p.append('<path d="%s" fill="#%s"/>' % (forma, e['a']))
    if div:
        p.append('<path d="%s" fill="#%s" clip-path="url(#%s)"/>' % (div, c, uid))
    if e.get('tex'):
        p.append('<rect width="100" height="100" fill="url(#%st)" fill-opacity="0.%d" clip-path="url(#%s)"/>'
                 % (uid, (0, 12, 22, 36)[e.get('texf') or 2], uid))
    if borde != 'ninguno':
        p.append('<path d="%s" fill="none" stroke="#%s" stroke-width="%d" stroke-linejoin="round"/>' % (forma, orilla, 8 if borde == 'grueso' else 4))
        if borde in ('doble', 'punteado'):
            p.append('<path d="%s" fill="none" stroke="#%s" stroke-width="3" stroke-linejoin="round"%s '
                     'transform="translate(50 50) scale(0.84) translate(-50 -50)"/>'
                     % (forma, c, ' stroke-dasharray="1 7" stroke-linecap="round"' if borde == 'punteado' else ''))
    tam = e.get('tam') or 100
    ee = ('0.%02d' % tam) if tam < 100 else ('1.%02d' % (tam - 100))
    p.append('<g transform="translate(50 %d) rotate(%d) scale(%s%s %s) translate(-50 -50)">'
             % (50 - (e.get('sube') or 0), e.get('giro') or 0, '-' if e.get('espejo') and e['simb'] != 'sigla' else '', ee, ee))
    if e['simb'] == 'sigla':
        p.append(_texto(txt, 50, 36 if len(txt) <= 2 else 29 if len(txt) == 3 else 23, e['b'], 6 if e.get('contorno') else 2))
    else:
        p.append((_simb(e['simb'], '030304', 7) if e.get('contorno') else '') + _simb(e['simb'], e['b'], 0))
    p.append('</g>')
    if e.get('simb2'):
        x, y = LUGARES[e.get('lugar2') or 'abajo']
        p.append('<g transform="translate(%d %d) scale(0.32) translate(-50 -50)">%s%s</g>'
                 % (x, y, _simb(e['simb2'], '030304', 9), _simb(e['simb2'], e.get('c2') or e['b'], 0)))
    if ad:
        p.append('</g>')
    if ad == 'cinta':
        cc = e.get('cadorno') or c
        p.append('<path d="M2 74 H14 V92 H2 L7 83 Z M98 74 H86 V92 H98 L93 83 Z" fill="#%s" stroke="#030304" stroke-width="2" stroke-linejoin="round"/>'
                 '<path d="M10 70 H90 V89 H10 Z" fill="#%s" stroke="#030304" stroke-width="2" stroke-linejoin="round"/>' % (cc, cc))
        p.append(_texto(txt, 80, 16, '030304' if _luz(cc) > 0.4 else 'f6f6f6', 0))
    elif adorno and ad not in DETRAS:
        p.append(adorno)
    return ''.join(p)


def _hash(s):
    """FNV-1a de 32 bits sobre los puntos de código, como `hash()` de escudo.jsx (`Math.imul` y `>>> 0`)."""
    h = 2166136261
    for ch in str(s):
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def del_nombre(nombre):
    """El escudo de una crew sin logo, sacado de su nombre: siempre el mismo (`delNombre()` de escudo.jsx)."""
    h = _hash(str(nombre or '').lower().strip())
    e = {'forma': FORMAS_ANTES[h % len(FORMAS_ANTES)], 'simb': SIMBOLOS_ANTES[(h >> 3) % len(SIMBOLOS_ANTES)],
         'a': COLORES_ANTES[(h >> 7) % len(COLORES_ANTES)], 'b': COLORES_ANTES[(h >> 11) % len(COLORES_ANTES)],
         'div': 'liso', 'borde': 'fino', 'sigla': ''}
    if e['b'] == e['a']:
        e['b'] = '0e0e10' if e['a'] == 'f6f6f6' else 'f6f6f6'
    e['c'] = e['b']
    return e


def svg(e, sigla=''):
    """El escudo en SVG, 100 × 100 (`Escudo` de escudo.jsx)."""
    if es_nuevo(e):
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' + _nuevo(e, sigla) + '</svg>'
    trazo = e['simb'] in TRAZO
    div = DIVISIONES.get(e.get('div') or 'liso', '')
    c = '#' + (e.get('c') or e['b'])
    borde = e.get('borde') or 'fino'
    p = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">']
    if div:
        p.append('<defs><clipPath id="k"><path d="%s"/></clipPath></defs>' % FORMAS[e['forma']])
    p.append('<path d="%s" fill="#%s"/>' % (FORMAS[e['forma']], e['a']))
    if div:
        p.append('<path d="%s" fill="%s" clip-path="url(#k)"/>' % (div, c))
    p.append('<path d="%s" fill="none" stroke="#030304" stroke-width="%d" stroke-linejoin="round"/>'
             % (FORMAS[e['forma']], 8 if borde == 'grueso' else 4))
    if borde == 'doble':
        p.append('<path d="%s" fill="none" stroke="%s" stroke-width="3" stroke-linejoin="round" '
                 'transform="translate(50 50) scale(0.84) translate(-50 -50)"/>' % (FORMAS[e['forma']], c))
    if e['simb'] == 'sigla':
        txt = (e.get('sigla') or sigla or '?')[:4]
        tam = 36 if len(txt) <= 2 else 29 if len(txt) == 3 else 23
        txt = txt.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
        p.append('<text x="50" y="50" dy="0.35em" text-anchor="middle" font-size="%d" font-weight="900" fill="#%s" '
                 'stroke="#030304" stroke-width="2" paint-order="stroke" '
                 'style="font-family:Archivo,sans-serif;letter-spacing:-0.02em">%s</text>' % (tam, e['b'], txt))
    else:
        p.append('<path d="%s" fill="%s"%s stroke="#%s" stroke-width="%d" stroke-linejoin="round" stroke-linecap="round"/>'
                 % (SIMBOLOS[e['simb']], 'none' if trazo else '#' + e['b'],
                    ' fill-rule="evenodd"' if e['simb'] in HUECOS else '', e['b'], 6 if trazo else 2))
    p.append('</svg>')
    return ''.join(p)


def _data_svg(s):
    return 'data:image/svg+xml;base64,' + base64.b64encode(s.encode('utf-8')).decode('ascii')


_CACHE = {}


def _crews():
    if 'crews' not in _CACHE:
        try:
            _CACHE['crews'] = (json.load(open(VIVAS, encoding='utf-8')) or {}).get('crews') or []
        except (OSError, ValueError):
            _CACHE['crews'] = []
    return _CACHE['crews']


def crew_de(clave):
    """La crew (la fila de crews_vivas.json) de esa clave de perfil, o None."""
    k = str(clave or '').strip().lower()
    if not k:
        return None
    for c in _crews():
        if any(g and str(g[0]).lower() == k for g in c.get('gente') or []):
            return c
    return None


def src(c):
    """El `src` del logo de una crew (su fila de crews_vivas.json): la imagen, el escudo armado, el oficial o el de su
    nombre. Vacío sólo si no hay crew."""
    if not c:
        return ''
    logo = str(c.get('logo') or '')
    if re.match(r'^https://[^\s"\'<>]+$', logo):
        return logo
    e = leer(logo) if logo.startswith('esc:') else None
    if e:
        return _data_svg(svg(e, c.get('sigla') or ''))
    for ext in ('png', 'webp', 'jpg'):
        f = os.path.join(OFICIALES, '%s.%s' % (c.get('id') or '', ext))
        if not logo and os.path.exists(f):
            tipo = {'png': 'image/png', 'webp': 'image/webp', 'jpg': 'image/jpeg'}[ext]
            return 'data:%s;base64,%s' % (tipo, base64.b64encode(open(f, 'rb').read()).decode('ascii'))
    return _data_svg(svg(del_nombre(c.get('nombre') or c.get('id') or '')))


def de(clave):
    """El `src` del logo de la crew de esa persona, o vacío si no tiene crew."""
    return src(crew_de(clave))


def _self_check():
    mal = []

    def ok(cond, que):
        print('   %s %s' % ('✅' if cond else '🔴', que))
        if not cond:
            mal.append(que)

    ok(len(FORMAS) >= 16 and len(SIMBOLOS) >= 36 and len(DIVISIONES) >= 13 and len(COLORES) == 16 and set(TEXTURAS) == set(TEXTURA_TAM)
       and TRAZO <= set(SIMBOLOS) and HUECOS <= set(SIMBOLOS) and DETRAS <= set(ADORNOS) and BORDES[:3] == BORDES_ANTES,
       'las piezas se leen de bot/escudo_piezas.js (%d formas, %d símbolos, %d texturas)' % (len(FORMAS), len(SIMBOLOS), len(TEXTURAS)))
    # 🔗 el mismo dibujo que la página y el bot: los casos los escribe `node bot/escudo_prueba.mjs --escribir`
    casos = json.load(open(CASOS, encoding='utf-8'))
    distintos = [c['cod'] for c in casos if c['svg'] is None and leer(c['cod']) is not None
                 or c['svg'] is not None and (leer(c['cod']) is None or not es_nuevo(leer(c['cod'])) or _nuevo(leer(c['cod']), 'ABC') != c['svg'])]
    ok(not distintos, 'los %d casos del escudo con extras se dibujan igual acá y en JavaScript%s' % (len(casos), ': ' + ', '.join(distintos[:3]) if distintos else ''))
    # el hash de delNombre(): el mismo que el de JS (medido con node sobre «follombia» y «KS»)
    ok(_hash('follombia') == 2207283666 and _hash('ñ') == 1946908892, 'el hash del nombre es el FNV-1a de la página')
    e = leer('esc:rombo.micro.29b298.9b5cff')
    ok(e and e['div'] == 'liso' and e['c'] == '9b5cff', 'el código corto: liso, fino y el símbolo como tercer color')
    e2 = leer('esc:escudo.sigla.e41373.f6f6f6.banda.doble.f2b705.MTR')
    ok(e2 and e2['sigla'] == 'MTR' and e2['div'] == 'banda' and 'MTR' in svg(e2), 'el código largo, con su sigla')
    ok(leer('esc:escudo.nada.e41373.f6f6f6') is None and leer('esc:escudo.micro.12345g.f6f6f6') is None
       and leer('esc:escudo.micro.123456.f6f6f6~t-nada') is None and leer('esc:escudo.micro.123456.f6f6f6~') is None,
       'una pieza que no está en el catálogo no vale')
    d = del_nombre('Follombia')
    ok(d['forma'] in FORMAS_ANTES and d['b'] != d['a'], 'sin logo, el escudo del nombre (sólo con las piezas de antes)')
    ok(src(None) == '' and de('') == '', 'sin crew no hay pieza')
    ok(src({'id': 'X', 'nombre': 'X', 'logo': 'https://pub-x.r2.dev/logos-crews/a.webp'}) == 'https://pub-x.r2.dev/logos-crews/a.webp'
       and src({'id': 'X', 'nombre': 'X', 'logo': 'esc:circulo.estrella.e5484d.29b298'}).startswith('data:image/svg+xml'),
       'la imagen subida va tal cual; el escudo armado, dibujado')
    if os.path.exists(os.path.join(OFICIALES, 'Follombia.png')):
        ok(src({'id': 'Follombia', 'nombre': 'Follombia', 'logo': ''}).startswith('data:image/png'), 'Follombia, con su PNG oficial')
    print('\n%s' % ('🔴 %d mal' % len(mal) if mal else '✅ el logo de la crew sale igual que en la página'))
    return not mal


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass
    sys.exit(0 if _self_check() else 1)
