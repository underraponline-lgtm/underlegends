# -*- coding: utf-8 -*-
"""🐣🔁🎟️⚠️ LOS CHECKS DE LA SITUACIÓN: NUEVO, REGRESA, SUPLENTE Y OJO (26/12/2026).

    python herramientas/emojis_marcas.py --auto          el self-check, sin red ni navegador
    python herramientas/emojis_marcas.py --dibujar       rehace los cuatro en `arte_check/`
    python herramientas/emojis_marcas.py --hoja <png>    los siete juntos, a tamaño real, en un Discord simulado

Dlx, 26/12/2026: «es un check… esto es algo psicológico… que todos sean checks, pero necesitan tener otras formas también, para
no confundir». Van AL LADO del sello de verificado (`emojis_check.py`), que sigue diciendo quién eres. Éstos dicen en qué situación te anotas.

🔑 LA SILUETA DICE CUÁL ES, NO EL COLOR: estrella (nuevo), flecha que da la vuelta (regresa), entrada (suplente: tu cupo en espera) y
triángulo (ojo). A 16 px y para quien no distingue el rojo del verde, el color solo no alcanza.
🔑 SE MUEVE LO QUE SE CELEBRA: nuevo y regresa brillan; suplente y ojo están quietos. Nadie quiere el quieto, y ése es el punto.
"""
import io
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import emojis_check as E  # noqa: E402

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

N = E.LADO * E.X
C = N / 2
NEGRO = [(58, 62, 76), (24, 26, 36), (8, 9, 16)]
BLANCO = (255, 255, 255)
MARCAS = {
    'nuevo': {'claro': (206, 178, 255), 'medio': (157, 108, 255), 'hondo': (104, 56, 214), 'centro': NEGRO, 'tilde': BLANCO, 'anima': True},
    'regresa': {'claro': (255, 190, 120), 'medio': (255, 132, 44), 'hondo': (214, 84, 12), 'centro': NEGRO, 'tilde': BLANCO, 'anima': True},
    'suplente': {'claro': (255, 232, 130), 'medio': (255, 205, 40), 'hondo': (224, 160, 0), 'centro': None, 'tilde': (28, 22, 8), 'anima': False},
    'ojo': {'claro': (255, 130, 120), 'medio': (236, 52, 48), 'hondo': (168, 18, 24), 'centro': None, 'tilde': BLANCO, 'anima': False},
}


def ruta(k):
    return os.path.join(E.SALE, 'ul_%s.%s' % (k, 'gif' if MARCAS[k]['anima'] else 'png'))


def _pt(r, a):
    return (C + r * E.X * math.cos(a), C + r * E.X * math.sin(a))


def _figura(k, t):
    """La máscara de la silueta, sin el contorno."""
    from PIL import Image, ImageDraw
    X = E.X
    m = Image.new('L', (N, N), 0)
    d = ImageDraw.Draw(m)

    def redondo(p, w):
        d.polygon(p, fill=255)
        d.line(p + [p[0], p[1]], fill=255, width=int(w * X), joint='curve')
        for x, y in p:
            d.ellipse((x - w * X / 2, y - w * X / 2, x + w * X / 2, y + w * X / 2), fill=255)
    if k == 'nuevo':
        g = -math.pi / 2 + .10 * math.sin(2 * math.pi * t)          # se mece, no gira: girando a 22 px se vuelve un círculo
        redondo([_pt(51 if i % 2 == 0 else 33, g + i * math.pi / 5) for i in range(10)], 9)
    elif k == 'regresa':
        g = 2 * math.pi * t
        r, w = 41, 15
        a0, a1 = g - .15 * math.pi, g + 1.42 * math.pi
        pts = [_pt(r, a0 + (a1 - a0) * i / 120) for i in range(121)]
        an = [a0 + (a1 - a0) * i / 120 for i in range(121)]          # un polígono: con `line` quedaban grietas entre tramos
        d.polygon([_pt(r + w / 2, a) for a in an] + [_pt(r - w / 2, a) for a in reversed(an)], fill=255)
        x, y = pts[0]
        d.ellipse((x - w * X / 2, y - w * X / 2, x + w * X / 2, y + w * X / 2), fill=255)
        redondo([_pt(r - 17, a1 - .03), _pt(r + 17, a1 - .03), _pt(r + 1, a1 + .62)], 3)
    elif k == 'suplente':
        d.rounded_rectangle((9 * X, 29 * X, 119 * X, 99 * X), radius=11 * X, fill=255)
        for x in (9, 119):                                          # las dos muescas de una entrada
            d.ellipse(((x - 11) * X, 53 * X, (x + 11) * X, 75 * X), fill=0)
    else:
        redondo([(64 * X, 18 * X), (112 * X, 106 * X), (16 * X, 106 * X)], 17)
    return m


def _engorda(m, px):
    """La silueta con `px` más por lado: la misma, corrida en círculo."""
    from PIL import ImageChops
    out = m
    for i in range(24):
        a = 2 * math.pi * i / 24
        out = ImageChops.lighter(out, ImageChops.offset(m, round(px * E.X * math.cos(a)), round(px * E.X * math.sin(a))))
    return out


def _tilde(d, k, esc, color, corre=0, ancho=13):
    X = E.X
    cy, z = {'nuevo': (66, .80), 'regresa': (64, .80), 'suplente': (64, .92), 'ojo': (81, .82)}[k]
    z *= esc
    p = [(C + (x - 64 - (3 if k == 'ojo' else 0)) * X * z, cy * X + (y - 64) * X * z + corre * X) for x, y in ((41, 66), (57, 82), (88, 47))]
    w = ancho * X * z

    def tramo(a, b):
        d.line([a, b], fill=color, width=int(w))
        for x, y in (a, b):
            d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=color)
    tramo(p[0], p[1])
    if k == 'ojo':                                                  # el check partido: la segunda mitad no llega
        a, b = p[1], p[2]
        dx, dy = (b[0] - a[0]), (b[1] - a[1])
        tramo((a[0] + dx * .56, a[1] + dy * .56 - 3 * X), (a[0] + dx * 1.04, a[1] + dy * 1.04 - 3 * X))
    else:
        tramo(p[1], p[2])


CHISPAS = {'nuevo': [(.19, .20, .13, .00, BLANCO), (.83, .22, .09, .36, (226, 208, 255)), (.84, .81, .11, .62, BLANCO), (.15, .78, .08, .48, (226, 208, 255))],
           'regresa': [(.12, .14, .12, .10, BLANCO), (.88, .13, .10, .45, (255, 224, 178)), (.89, .87, .12, .72, BLANCO)]}


def _adentro(m, px):
    """La silueta con `px` menos por lado."""
    from PIL import ImageChops
    return ImageChops.invert(_engorda(ImageChops.invert(m), px))


def _pinta(im, color, m, fuerza=1.0):
    im.paste(color + (255,), (0, 0), m if fuerza == 1 else m.point(lambda v: int(v * fuerza)))


def _relieve(im, fig, claro, hondo):
    """El borde de adentro, con luz arriba y sombra abajo, y el brillo de vidrio en la mitad de arriba."""
    from PIL import Image, ImageChops, ImageDraw
    X = E.X
    den = _adentro(fig, 2.6)
    aro = ImageChops.subtract(fig, den)
    baja = Image.linear_gradient('L').resize((N, N))
    _pinta(im, claro, ImageChops.multiply(aro, ImageChops.invert(baja)))
    _pinta(im, hondo, ImageChops.multiply(aro, baja))
    brillo = Image.new('L', (N, N), 0)
    ImageDraw.Draw(brillo).ellipse((-10 * X, -58 * X, 138 * X, 54 * X), fill=255)
    _pinta(im, BLANCO, ImageChops.multiply(brillo, _adentro(fig, 5)), .20)


def _centro(im, r, cy, aro):
    """El botón negro del medio, con un hilo de luz alrededor."""
    from PIL import Image, ImageDraw
    X = E.X
    ImageDraw.Draw(im).ellipse((C - (r + 2) * X, (cy - r - 2) * X, C + (r + 2) * X, (cy + r + 2) * X), fill=aro + (255,))
    den = Image.new('L', (N, N), 0)
    ImageDraw.Draw(den).ellipse((C - r * X, (cy - r) * X, C + r * X, (cy + r) * X), fill=255)
    im.paste(E._degrade(NEGRO, N), (0, 0), den)


def _mezcla(a, b, z):
    return tuple(round(a[i] + (b[i] - a[i]) * z) for i in range(3))


def cuadro(k, t=None):
    from PIL import Image, ImageChops, ImageDraw
    col, q, X = MARCAS[k], t is None, E.X
    t = 0 if q else t
    fig = _figura(k, t)
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    todo = fig.copy()
    if k == 'regresa':
        ImageDraw.Draw(todo).ellipse((C - 36 * X, C - 36 * X, C + 36 * X, C + 36 * X), fill=255)
    im.paste(E.OSCURO + (255,), (0, 0), _engorda(todo, 4.5))
    im.paste(E._degrade([col['claro'], col['medio'], col['hondo']], N), (0, 0), fig)
    if k == 'nuevo':                                                # facetas, como una piedra: media punta con luz y media con sombra
        g = -math.pi / 2 + .10 * math.sin(2 * math.pi * t)
        luz, som = Image.new('L', (N, N), 0), Image.new('L', (N, N), 0)
        for i in range(5):
            a = g + 2 * i * math.pi / 5
            ImageDraw.Draw(som).polygon([_pt(0, 0), _pt(62, a), _pt(38, a + math.pi / 5)], fill=255)
            ImageDraw.Draw(luz).polygon([_pt(0, 0), _pt(62, a), _pt(38, a - math.pi / 5)], fill=255)
        _pinta(im, (230, 212, 255), ImageChops.multiply(luz, fig), .30)
        _pinta(im, (74, 30, 170), ImageChops.multiply(som, fig), .34)
    elif k == 'regresa':                                            # de cola clara a punta encendida: se lee para dónde va aunque esté quieta
        g = 2 * math.pi * t
        capa = Image.new('RGB', (N, N), col['medio'])
        d = ImageDraw.Draw(capa)
        a0, a1 = g - .15 * math.pi - .4, g + 1.42 * math.pi + .7
        for i in range(90):
            z = i / 89
            c = _mezcla((255, 226, 150), (255, 150, 52), z * 2) if z < .5 else _mezcla((255, 150, 52), (240, 72, 16), z * 2 - 1)
            a, b = a0 + (a1 - a0) * i / 90, a0 + (a1 - a0) * (i + 1.4) / 90
            d.polygon([_pt(0, 0), _pt(74, a), _pt(74, b)], fill=c)
        im.paste(capa, (0, 0), fig)
    _relieve(im, fig, _mezcla(col['claro'], BLANCO, .55), _mezcla(col['hondo'], (0, 0, 0), .25))
    if k == 'regresa':
        dentro = Image.new('L', (N, N), 0)
        ImageDraw.Draw(dentro).ellipse((C - 32.5 * X, C - 32.5 * X, C + 32.5 * X, C + 32.5 * X), fill=255)
        im.paste(E._degrade(NEGRO, N), (0, 0), ImageChops.subtract(dentro, _engorda(fig, 1.6)))
    elif k == 'nuevo':
        _centro(im, 28, 65, (226, 208, 255))
    d = ImageDraw.Draw(im)
    if k == 'suplente':                                             # la línea de cortar
        for x in (28, 100):
            for y in range(34, 95, 11):
                d.rounded_rectangle(((x - 1.7) * X, y * X, (x + 1.7) * X, (y + 6) * X), radius=2 * X, fill=(168, 112, 0, 255))
    elif k == 'ojo':                                                # la grieta que parte el check
        g = [(73, 20), (66, 38), (76, 52), (67, 66), (75, 82), (66, 101)]
        d.line([(x * X, y * X) for x, y in g], fill=(104, 6, 14, 255), width=int(5.5 * X), joint='curve')
        d.line([((x + 2.6) * X, y * X) for x, y in g], fill=(255, 158, 146, 255), width=int(1.8 * X), joint='curve')
    if not q and t < .5:                                            # el destello que cruza
        z = t / .5
        luz = Image.new('L', (N, N), 0)
        x = -.5 * N + 1.75 * N * z
        ImageDraw.Draw(luz).polygon([(x, 0), (x + .17 * N, 0), (x - .13 * N, N), (x - .30 * N, N)], fill=165)
        borde = fig.copy()
        if k == 'nuevo':
            ImageDraw.Draw(borde).ellipse((C - 30 * X, 35 * X, C + 30 * X, 95 * X), fill=0)
        im.paste(Image.new('RGB', (N, N), BLANCO), (0, 0), ImageChops.multiply(luz, borde))
        d = ImageDraw.Draw(im)
    esc = 1 if q else 1 + .12 * max(0.0, math.sin(2 * math.pi * t)) ** 3
    if k == 'suplente':
        _tilde(d, k, esc, (255, 244, 186, 255), 2.4, 15)
    else:
        _tilde(d, k, esc, (0, 0, 0, 255), 3, 14.5)
    _tilde(d, k, esc, col['tilde'] + (255,), 0, 15 if k == 'suplente' else 13.5)
    if k == 'suplente':
        im = im.rotate(9, Image.BICUBIC)
    for fx, fy, tam, fase, cc in ([] if q else CHISPAS[k]):
        z = max(0.0, math.sin(2 * math.pi * (t + fase))) * tam * N
        if z < 3 * X:
            continue
        for w, c in ((z + 2.2 * X, E.OSCURO), (z, cc)):
            ImageDraw.Draw(im).polygon([(fx * N + (w if i % 2 == 0 else w * .28) * math.cos(i * math.pi / 4), fy * N + (w if i % 2 == 0 else w * .28) * math.sin(i * math.pi / 4))
                                        for i in range(8)], fill=c + (255,))
    return im.resize((E.LADO, E.LADO), Image.LANCZOS)


def hacer(k):
    if not MARCAS[k]['anima']:
        b = io.BytesIO()
        cuadro(k).save(b, 'PNG', optimize=True)
        return b.getvalue()
    return E.hacer_gif(lambda t: cuadro(k, t))


def dibujar():
    for k in MARCAS:
        x = hacer(k)
        with io.open(ruta(k), 'wb') as f:
            f.write(x)
        print('   ✏️ %s · %.0f KB' % (os.path.basename(ruta(k)), len(x) / 1024))


def hoja(sale):
    """Los siete en un Discord simulado, claro y oscuro: grandes, a tamaño real (22 y 16 px) y en gris."""
    from playwright.sync_api import sync_playwright
    u = {k: E._uri(ruta(k)) for k in MARCAS}
    u.update(ver=E._uri(E.GIF), prem=E._uri(E.PREM), gris=E._uri(E.PNG))
    im = lambda k, z='': '<img src="%s"%s>' % (u[k], z)   # noqa: E731

    def msj(quien, color, txt, ks, tic=False):
        rs = ('<span class="r"><em>✅</em><u>1</u></span>' if tic else '') + ''.join('<span class="r yo">%s<u>1</u></span>' % im(k) for k in ks)
        return '<div class="m"><i style="background:%s">%s</i><div><b style="color:%s">%s</b><p>%s</p><div class="rs">%s</div></div></div>' % (color, quien[0], color, quien, txt, rs)

    def tema(c):
        return '<section class="%s"><h2># inscripciones</h2>%s</section>' % (c, ''.join((
            msj('Rayana', '#e0569a', 'Rayana 🇦🇷', ['ver'], True), msj('Betov', '#22a892', 'Betov 🇲🇽', ['prem'], True),
            msj('Zorrillo', '#8a5cf0', 'Zorrillo 🇵🇪', ['gris', 'nuevo']), msj('Karontte', '#e07a1c', 'Karontte 🇨🇱', ['ver', 'regresa']),
            msj('Mirlo', '#b98d00', 'Mirlo 🇨🇴', ['ver', 'suplente']))))
    grande = ''.join('<div><span>%s</span><b>%s</b><p>%s</p><em>%s%s%s</em></div>' % (im(k), a, b, im(k, ' width="22"'), im(k, ' width="16"'), im(k, ' width="22" class="g"')) for k, a, b in (
        ('nuevo', 'Nuevo', 'Se anota por primera vez'), ('regresa', 'Regresa', 'Vuelve tras 45 días o más'),
        ('suplente', 'Suplente', 'Los cupos ya se llenaron'), ('ojo', 'Ojo', 'Se anota y no va')))
    css = """*{margin:0;box-sizing:border-box}body{width:1100px;font:16px/1.35 'Segoe UI',sans-serif;background:#1b1c20;color:#eceef2}
.t{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:26px 26px 22px}.t div{text-align:center}.t span img{width:150px;height:150px}.t b{font-size:22px;display:block}.t p{opacity:.72;font-size:15px}
.t em{display:flex;justify-content:center;align-items:center;gap:14px;margin-top:10px;height:24px}.g{filter:grayscale(1)}.d{display:grid;grid-template-columns:1fr 1fr}
section{padding:22px 26px 8px}.o{background:#313338;color:#dbdee1}.c{background:#fff;color:#313338}h2{font-size:15px;opacity:.7;margin-bottom:14px}
.m{display:flex;gap:14px;margin-bottom:18px}.m>i{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font:700 18px 'Segoe UI';color:#1e1f22;flex:none}
.rs{display:flex;gap:4px;margin-top:5px}.r{display:flex;align-items:center;gap:6px;height:30px;padding:0 8px;border-radius:8px;background:#2b2d31;border:1px solid transparent}
.c .r{background:#f2f3f5}.r.yo{background:#3b3d5c;border-color:#5865f2}.c .r.yo{background:#e6e8fd}.r img{width:22px;height:22px}.r em{font-style:normal;font-size:18px}u{text-decoration:none;font-size:14px;font-weight:600}"""
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        pag = b.new_page(viewport={'width': 1100, 'height': 700}, device_scale_factor=2)
        pag.set_content('<!doctype html><meta charset="utf-8"><style>%s</style><div class="t">%s</div><div class="d">%s%s</div>' % (css, grande, tema('o'), tema('c')), wait_until='load')
        pag.locator('body').screenshot(path=sale)
        b.close()
    print('   🖼️ %s' % sale)


def probar():
    """Self-check: cada archivo sirve de emoji, y la silueta de cada uno se distingue de las otras a 22 px."""
    from PIL import Image, ImageChops
    malos, sil = [], {}
    for k in MARCAS:
        x = io.open(ruta(k), 'rb').read() if os.path.exists(ruta(k)) else b''
        if not x or len(x) > 256 * 1024:
            malos.append('%s: %s' % (k, 'no está' if not x else 'pasa los 256 KB'))
            continue
        im = Image.open(io.BytesIO(x))
        if im.size != (E.LADO, E.LADO) or (getattr(im, 'n_frames', 1) > 1) != MARCAS[k]['anima']:
            malos.append('%s: tamaño o animación' % k)
        a = im.convert('RGBA').getchannel('A')
        borde = [a.getpixel((i, j)) for i in range(E.LADO) for j in (0, E.LADO - 1)] + [a.getpixel((j, i)) for i in range(E.LADO) for j in (0, E.LADO - 1)]
        if max(borde) > 200:
            malos.append('%s: toca el borde' % k)
        sil[k] = a.resize((22, 22)).point(lambda v: 255 if v > 127 else 0)
    ks = list(sil)
    for i, a in enumerate(ks):
        for b in ks[i + 1:]:
            n = ImageChops.difference(sil[a], sil[b]).histogram()[255]
            if n < 60:
                malos.append('%s y %s se parecen: %d de 484 puntos' % (a, b, n))
    for m in malos:
        print('   ❌ %s' % m)
    print('✅ las marcas: %d dibujos' % len(ks) if not malos else '🔴 %d fallo(s)' % len(malos))
    return 1 if malos else 0


if __name__ == '__main__':
    if '--dibujar' in sys.argv:
        dibujar()
    if '--hoja' in sys.argv:
        hoja(sys.argv[sys.argv.index('--hoja') + 1])
    if '--aplicar' in sys.argv:
        # la roja no se sube hasta que se conecte: necesita dos ausencias probadas de la misma persona
        E.CAMPOS = tuple((k, ruta(k)) for k in MARCAS if k != 'ojo')
        E.aplicar()
    if '--auto' in sys.argv:
        sys.exit(probar())
