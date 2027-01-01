# -*- coding: utf-8 -*-
"""🎭 LA CARTA CON ESTILOS DE JUEGO, DEL MISMO TAMAÑO QUE LAS DEMÁS en las imágenes que se arman con cartas (22/12/2026).

    python bot/ancha.py        el self-check

Quien tiene estilos lleva las insignias en un costado, y su imagen es más ancha. En una imagen donde las cartas se ajustan
por ancho (el VS: 312 × 456) eso la achicaba entera: Dlx lo mandó arreglar antes de publicar los estilos.

⚠️ LA REGLA VIVE EN `web/src/ancha.js` y acá se LEE: la página y las imágenes tienen que hacer exactamente lo mismo, y dos
copias de una cuenta se separan solas. Acá sólo está lo que Python necesita antes de dibujar: qué imagen es ancha
(`es_ancha()`), su cuerpo recortado para las máscaras de la Tienda (`cuerpo()`) y cómo decirle a un `data:` qué carta es
(`marcar()`).
"""
import base64
import io
import os
import sys
import re

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_JS = os.path.join(BASE, 'web', 'src', 'ancha.js')
_TXT = None


def _js():
    global _TXT
    if _TXT is None:
        with io.open(_JS, encoding='utf-8') as f:
            _TXT = f.read()
    return _TXT


def tabla():
    """`{carta: (proporción sin estilos, izquierda, derecha, la línea de las insignias)}`, leída de `ANCHA`"""
    m = re.search(r'export const ANCHA = \{(.+?)\};', _js())
    out = {}
    for c, vals in re.findall(r'(\w+): \[([^\]]+)\]', m.group(1)):
        n = []
        for v in vals.split(','):
            a, _, b = v.partition('/')
            n.append(float(a) / float(b) if b else float(a))
        out[c] = tuple(n)
    return out


def script():
    """El `<script>` para el HTML de una imagen. ⚠️ Va ANTES de las cartas: escucha las que terminan de cargar"""
    return '<script>(()=>{%s\nvigilar(document);})()</script>' % re.sub(r'(?m)^export ', '', _js())


def marcar(dato, cual):
    """El `data:` de una carta, diciendo cuál es (`data:image/webp;cual=servidor;base64,…`): sin su dirección no hay otra
    forma de saberlo. Lo que no es un `data:` queda igual"""
    cual = 'servidor' if str(cual or '').startswith('sv-') else cual
    if cual not in tabla() or not str(dato or '').startswith('data:') or ';cual=' in dato[:60]:
        return dato
    return dato.replace(';base64,', ';cual=%s;base64,' % cual, 1)


def es_ancha(cual, w, h):
    """`(proporción, izquierda, derecha, línea)` si una imagen de `w`×`h` es una carta con insignias, o None"""
    # 🃏 la de crew mide lo mismo que la Temporada (con los estilos del lado que sea: lo que asoma es igual)
    a = tabla().get('temporada' if cual == 'crew' else cual)
    return a if a and w > 0 and h > 0 and w / float(h) > a[0] * 1.02 else None


def cuerpo(im, cual):
    """El cuerpo de la carta de una imagen de PIL, recortado: la misma imagen si no tiene insignias"""
    a = es_ancha(cual, im.width, im.height)
    if not a:
        return im
    return im.crop((int(round(a[1] * im.width)), 0, int(round((1 - a[2]) * im.width)), im.height))


def cuerpo_sin_insignias(im, cual):
    """El cuerpo (`cuerpo()`) con el hueco de las insignias: la máscara de los efectos de la Tienda, para que no las pinten.
    De la mitad que asoma se saca la otra media. La misma cuenta que `medias()` de web/src/recorte.js"""
    from PIL import ImageDraw
    a = es_ancha(cual, im.width, im.height)
    if not a:
        return im
    w = int(round(im.width * (a[1] or a[2])))
    de, eje = (0 if a[1] else im.width - w), a[3] * im.width
    tira = im.getchannel('A').crop((de, 0, de + w, im.height)).point(lambda v: 255 if v > 200 else 0)
    m = []
    for y in range(im.height):
        c = tira.crop((0, y, w, y + 1)).getbbox()
        m.append(0 if not c else abs(eje - de - (c[0] if a[1] else c[2] - 1)))
    for y in range(1, len(m)):
        m[y] = max(m[y], m[y - 1] - 1)
    for y in range(len(m) - 2, -1, -1):
        m[y] = max(m[y], m[y + 1] - 1)
    out = cuerpo(im, cual).copy()
    d, x0 = ImageDraw.Draw(out), int(round(a[1] * im.width))
    for y, v in enumerate(m):
        if v > 0:
            d.line((eje - x0 - v - 1, y, eje - x0 + v + 1, y), fill=(0, 0, 0, 0))
    return out


def dato_cuerpo(dato, cual):
    """`(data: del cuerpo con el hueco de las insignias, proporción)` de una carta con insignias en `data:`, o `('', 0)` si
    no las tiene"""
    try:
        from PIL import Image
        im = Image.open(io.BytesIO(base64.b64decode(str(dato).split(',', 1)[1]))).convert('RGBA')
    except Exception:                                        # noqa: BLE001
        return '', 0
    a = es_ancha(cual, im.width, im.height)
    if not a:
        return '', 0
    b = io.BytesIO()
    cuerpo_sin_insignias(im, cual).save(b, 'WEBP', quality=90)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode('ascii'), a[0]


def _check():
    from PIL import Image
    t = tabla()
    s = script()
    ok = []

    def di(b, q):
        ok.append(bool(b))
        print('  %s %s' % ('ok ' if b else '🔴 ', q))
    di(sorted(t) == ['competitivo', 'crewiz', 'pais', 'servidor', 'temporada'], 'las cuatro cartas, y la de crew con los estilos a la izquierda, están en la tabla de ancha.js')
    # 🃏 la de crew: el cuerpo y lo que sale son los de la Temporada, del otro lado
    di(t['crewiz'][0] == t['temporada'][0] and abs(t['crewiz'][1] - t['temporada'][2]) < 1e-9 and t['crewiz'][2] == 0
       and abs(t['crewiz'][3] - (1 - t['temporada'][3])) < 1e-6, 'la de crew con los estilos a la izquierda es el espejo de la Temporada')
    import sys
    sys.path.insert(0, BASE)
    from comun import estilos_juego as E
    # ⚠️ LOS DOS LADOS, y la línea de las insignias: hasta el 25/12/2026 sólo se miraba la izquierda, y al pasar las de la
    # Temporada a la derecha esto daba verde con la tabla diciendo cualquier cosa del otro lado
    di(all(abs(t[c][i + 1] - E.SALE[c][i] / (300.0 + sum(E.SALE[c]))) < 1e-6 for c in ('temporada', 'servidor') for i in (0, 1)),
       'lo que sale en la Temporada y la Servidor, por cada lado, es lo de comun/estilos_juego.py')
    di(all(abs(t[c][3] - (E.SALE[c][0] + E.CARTAS[c]['x']) / (300.0 + sum(E.SALE[c]))) < 1e-6 for c in ('temporada', 'servidor')),
       'y la línea de sus insignias pasa por donde las dibuja')
    di('export ' not in s and 'import ' not in re.sub(r'(?m)//.*$', '', s) and s.count('</script>') == 1, 'el script va solo, sin módulos')
    di(es_ancha('temporada', 990, 1314) and not es_ancha('temporada', 900, 1314) and es_ancha('servidor', 1308, 1839)
       and not es_ancha('servidor', 1200, 1839) and es_ancha('pais', 1005, 1230) and not es_ancha('pais', 924, 1230)
       and es_ancha('competitivo', 1008, 1479) and not es_ancha('competitivo', 957, 1479) and not es_ancha('', 990, 1314),
       'reconoce la carta con insignias y no la que no las tiene')
    di([cuerpo(Image.new('RGBA', x), c).width for c, x in (('temporada', (990, 1314)), ('servidor', (1308, 1839)), ('pais', (1005, 1230)),
                                                           ('competitivo', (1008, 1479)))] == [900, 1200, 924, 957],
       'el cuerpo recortado mide lo mismo que la carta sin estilos')
    # la Temporada las lleva a la DERECHA desde el 25/12/2026: el cuerpo va de 0 a 900 y la línea pasa por x=897
    prueba = Image.new('RGBA', (990, 1314))
    prueba.paste((9, 9, 9, 255), (0, 0, 900, 1314))
    prueba.paste((200, 0, 0, 255), (833, 500, 960, 620))             # una insignia, a los dos lados del borde
    h = cuerpo_sin_insignias(prueba, 'temporada')
    di(h.getpixel((897, 560))[3] == 0 and h.getpixel((839, 560))[3] == 0 and h.getpixel((824, 560))[3] == 255
       and h.getpixel((897, 300))[3] == 255 and h.width == 900, 'la máscara de un efecto deja el hueco de las insignias y nada más')
    # y la que las lleva a la IZQUIERDA (la Servidor: 27 px, la línea en x=4,5 → 126 de 1308)
    prueba = Image.new('RGBA', (1308, 1839))
    prueba.paste((9, 9, 9, 255), (108, 0, 1308, 1839))
    prueba.paste((200, 0, 0, 255), (63, 500, 190, 620))
    h = cuerpo_sin_insignias(prueba, 'servidor')
    di(h.getpixel((2, 560))[3] == 0 and h.getpixel((60, 560))[3] == 0 and h.getpixel((90, 560))[3] == 255 and h.getpixel((2, 300))[3] == 255
       and h.width == 1200, 'y lo mismo con las insignias a la izquierda')
    di(all(0 < v[3] < 1 for v in t.values()), 'todas dicen por dónde pasa la línea de las insignias')
    di(marcar('data:image/webp;base64,AA', 'sv-dra') == 'data:image/webp;cual=servidor;base64,AA'
       and marcar('https://x/a.webp', 'pais') == 'https://x/a.webp' and marcar('data:x;base64,A', 'liga-x') == 'data:x;base64,A',
       'a un `data:` se le dice qué carta es')
    print('%d de %d' % (sum(ok), len(ok)))
    return 0 if all(ok) else 1


if __name__ == '__main__':
    raise SystemExit(_check())
