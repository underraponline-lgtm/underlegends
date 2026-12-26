# -*- coding: utf-8 -*-
"""✅ LOS DOS SELLOS DE LAS INSCRIPCIONES: EL QUE BRILLA Y EL QUIETO (25/12/2026).

    python herramientas/emojis_check.py --auto             el self-check, sin red ni navegador
    python herramientas/emojis_check.py --dibujar          rehace `arte_check/ul_verificado.gif` y `ul_anotado.png`
    python herramientas/emojis_check.py --hoja <png>       los dos a tamaño real y grandes, en un Discord simulado
    python herramientas/emojis_check.py --aplicar          los sube como emojis de la APLICACIÓN (si faltan) e imprime los dos
                                                           `nombre:id` que van en `datos/check_insc.json`

Dlx, 25/12/2026: «que reacciones con un emoji GIF de un check… y si no está verificada, con un emoji simple de un check…
entonces la gente va a decir "quiero el check con GIF bonito"».

🔑 ES UN SELLO CON BORDE DE ONDAS, NO UN ✅. Medido el 25/12/2026: en 10 de los 14 servidores con inscripciones a la vista, un
organizador o un bot ya pone ✅ (o un «check» verde propio) para decir «tienes cupo». El nuestro es magenta con la tilde
amarilla, y el quieto el mismo dibujo en gris: así nadie lee «la Liga te leyó» como «estás adentro».

🔑 EL PRIMER CUADRO DEL GIF YA ES EL SELLO ENTERO Y A COLOR: quien tiene apagados los emojis animados en Discord ve ese cuadro
quieto, y se sigue distinguiendo del gris.

⚠️ Discord: 128×128 y hasta 256 KiB por emoji. Los de la aplicación no ocupan lugar en ningún servidor y no piden «Usar emojis
externos». La reacción pide «Añadir reacciones» y «Leer el historial».
⚠️ EL GIF TIENE TRANSPARENCIA DE SÍ O NO: por eso el contorno oscuro, que tapa el borde dentado en los dos temas.
"""
import base64
import io
import json
import math
import os
import re
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:                                         # noqa: BLE001
    pass

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALE = os.path.join(BASE, 'herramientas', 'arte_check')
GIF, PNG = os.path.join(SALE, 'ul_verificado.gif'), os.path.join(SALE, 'ul_anotado.png')
API = 'https://discord.com/api/v10'
LADO, X = 128, 4                    # se dibuja a 512 y se achica
CUADROS, MS = 30, 60                # 1,8 s por vuelta
ONDAS = 10
OSCURO = (18, 10, 20)
COLOR = {'claro': (255, 84, 158), 'medio': (228, 19, 115), 'hondo': (150, 8, 76), 'aro': (255, 178, 212), 'tilde': (255, 216, 77), 'sombra': (92, 2, 44)}
GRIS = {'claro': (150, 154, 164), 'medio': (112, 116, 127), 'hondo': (74, 77, 87), 'aro': (196, 199, 207), 'tilde': (246, 247, 250), 'sombra': (48, 50, 58)}
CHISPAS = [(0.13, 0.20, 0.125, 0.00, (255, 255, 255)), (0.88, 0.16, 0.10, 0.36, (77, 226, 196)), (0.90, 0.80, 0.13, 0.68, (255, 216, 77)), (0.12, 0.82, 0.09, 0.50, (77, 226, 196))]


def _onda(r, giro, alto):
    """El contorno del sello: un círculo de `ONDAS` ondas."""
    c = LADO * X / 2
    return [(c + (r + alto * math.cos(ONDAS * (a - giro))) * math.cos(a), c + (r + alto * math.cos(ONDAS * (a - giro))) * math.sin(a))
            for a in (2 * math.pi * k / 720 for k in range(720))]


def _tilde(d, esc, corre, ancho, color):
    c = LADO * X / 2
    p = [(c + (x - 64) * X * esc, c + (y - 64) * X * esc + corre * X) for x, y in ((41, 66), (57, 82), (88, 47))]
    w = int(ancho * X * esc)
    d.line(p, fill=color, width=w, joint='curve')
    for x, y in p:
        d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=color)


def cuadro(col, t=None):
    """Un cuadro de 128×128. `t` de 0 a 1 (el animado); `None`, el quieto: sin destello, sin chispas y sin giro."""
    from PIL import Image, ImageChops, ImageDraw
    n = LADO * X
    q = t is None
    giro = 0 if q else t * 2 * math.pi / ONDAS             # una onda por vuelta: el final empalma con el principio
    late = 0 if q else max(0.0, math.sin(2 * math.pi * t)) ** 3
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.polygon(_onda(54.5 * X, giro, 4.2 * X), fill=OSCURO + (255,))
    mas = Image.new('L', (n, n), 0)
    ImageDraw.Draw(mas).polygon(_onda(50 * X, giro, 4.2 * X), fill=255)
    # el cuerpo, de claro arriba a hondo abajo
    grad = Image.new('RGB', (1, 256))
    for y in range(256):
        k = y / 255
        a, b, m = (col['claro'], col['medio'], k * 2) if k < .5 else (col['medio'], col['hondo'], k * 2 - 1)
        grad.putpixel((0, y), tuple(round(a[i] + (b[i] - a[i]) * m) for i in range(3)))
    im.paste(grad.resize((n, n)), (0, 0), mas)
    c = n / 2
    r = 40.5 * X
    d.ellipse((c - r, c - r, c + r, c + r), outline=col['aro'] + (255,), width=int(2.6 * X))
    if not q and t < .55:                                  # el destello que cruza
        k = t / .55
        luz = Image.new('L', (n, n), 0)
        x = -0.5 * n + 1.75 * n * k
        ImageDraw.Draw(luz).polygon([(x, 0), (x + .17 * n, 0), (x - .13 * n, n), (x - .30 * n, n)], fill=165)
        ImageDraw.Draw(luz).polygon([(x + .22 * n, 0), (x + .27 * n, 0), (x - .03 * n, n), (x - .08 * n, n)], fill=110)
        im.paste(Image.new('RGB', (n, n), (255, 255, 255)), (0, 0), ImageChops.multiply(luz, mas))
    esc = 1 + .13 * late
    _tilde(d, esc, 3.2, 14.5, col['sombra'] + (255,))
    _tilde(d, esc, 0, 13, col['tilde'] + (255,))
    if not q:
        for fx, fy, tam, fase, cc in CHISPAS:
            s = max(0.0, math.sin(2 * math.pi * (t + fase))) * tam * n
            if s < 3 * X:
                continue
            for z, k in ((s + 2.2 * X, OSCURO), (s, cc)):
                d.polygon([(fx * n + (z if i % 2 == 0 else z * .3) * math.cos(math.pi * i / 4), fy * n + (z if i % 2 == 0 else z * .3) * math.sin(math.pi * i / 4))
                           for i in range(8)], fill=k + (255,))
    return im.resize((LADO, LADO), Image.LANCZOS)


def hacer_gif():
    from PIL import Image
    fs = [cuadro(COLOR, ((k / CUADROS) + .30) % 1) for k in range(CUADROS)]
    # una sola paleta para todos los cuadros: sin eso los colores tiemblan
    tira = Image.new('RGB', (LADO * 6, LADO * 5), OSCURO)
    planos = []
    for i, f in enumerate(fs):
        p = Image.new('RGB', f.size, OSCURO)
        p.paste(f, (0, 0), f)
        planos.append(p)
        tira.paste(p, ((i % 6) * LADO, (i // 6) * LADO))
    pal = tira.quantize(127, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = []
    for f, p in zip(fs, planos):
        x = p.quantize(palette=pal, dither=Image.Dither.NONE)
        x.paste(127, (0, 0), f.getchannel('A').point(lambda a: 255 if a < 110 else 0))
        out.append(x)
    b = io.BytesIO()
    out[0].save(b, 'GIF', save_all=True, append_images=out[1:], duration=MS, loop=0, transparency=127, disposal=2, optimize=False)
    return b.getvalue()


def hacer_png():
    b = io.BytesIO()
    cuadro(GRIS).save(b, 'PNG', optimize=True)
    return b.getvalue()


def dibujar():
    os.makedirs(SALE, exist_ok=True)
    for ruta, x in ((GIF, hacer_gif()), (PNG, hacer_png())):
        with io.open(ruta, 'wb') as f:
            f.write(x)
        print('   ✏️ %s · %.0f KB' % (os.path.relpath(ruta, BASE), len(x) / 1024))


def _uri(ruta):
    return 'data:image/%s;base64,%s' % ('gif' if ruta.endswith('gif') else 'png', base64.b64encode(io.open(ruta, 'rb').read()).decode())


def _tema(clase, g, p, tira):
    def msj(quien, color, txt, reac):
        return ('<div class="m"><i style="background:%s">%s</i><div><b style="color:%s">%s</b> <small>hoy a las 20:14</small><p>%s</p><div class="rs">%s</div></div></div>'
                % (color, quien[0], color, quien, txt, ''.join('<span class="r%s">%s<u>%s</u></span>' % (c, e, n) for e, n, c in reac)))
    img = lambda s: '<img src="%s">' % s   # noqa: E731
    return ('<section class="%s"><h2># inscripciones</h2>%s%s%s<div class="g"><img src="%s"><img src="%s"><div class="t">%s</div></div></section>' % (
        clase, msj('Rayana', '#ff6fb1', 'Rayana 🇦🇷', [(img(g), 1, ' yo')]), msj('Betov', '#4de2c4', 'Betov 🇲🇽', [(img(p), 1, ' yo')]),
        msj('Karontte', '#ffd84d', 'Karontte 🇨🇱 + Rayana 🇦🇷', [('<em>✅</em>', 1, ''), (img(g), 1, ' yo')]), g, p, tira))


def hoja(sale):
    """La hoja para mirar: el mensaje de un Discord simulado, a tamaño real (la reacción mide 16 px, y 22 en el celular) y en grande."""
    from PIL import Image
    from playwright.sync_api import sync_playwright
    g, p = _uri(GIF), _uri(PNG)
    im, tira = Image.open(GIF), ''
    for k in range(0, im.n_frames, 5):
        im.seek(k)
        b = io.BytesIO()
        im.convert('RGBA').save(b, 'PNG')
        tira += '<img src="data:image/png;base64,%s">' % base64.b64encode(b.getvalue()).decode()
    css = """*{margin:0;box-sizing:border-box}body{width:1180px;font:16px/1.35 'Segoe UI',sans-serif;display:grid;grid-template-columns:1fr 1fr}
section{padding:22px 24px}.o{background:#313338;color:#dbdee1}.c{background:#fff;color:#313338}h2{font-size:15px;opacity:.7;margin-bottom:14px}
.m{display:flex;gap:14px;margin-bottom:18px}.m>i{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font:700 18px 'Segoe UI';color:#1e1f22;flex:none}
small{opacity:.55;font-size:12px}.rs{display:flex;gap:4px;margin-top:5px}.r{display:flex;align-items:center;gap:6px;height:30px;padding:0 8px;border-radius:8px;background:#2b2d31;border:1px solid transparent}
.c .r{background:#f2f3f5}.r.yo{background:#3b3d5c;border-color:#5865f2}.c .r.yo{background:#e6e8fd}.r img{width:22px;height:22px}.r em{font-style:normal;font-size:18px}u{text-decoration:none;font-size:14px;font-weight:600}
.g{border-top:1px solid #8884;padding-top:18px;display:flex;flex-wrap:wrap;gap:22px;align-items:center}.g>img{width:200px;height:200px}.t img{width:64px;height:64px;margin-right:6px}"""
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        pag = b.new_page(viewport={'width': 1180, 'height': 700}, device_scale_factor=2)
        pag.set_content('<!doctype html><meta charset="utf-8"><style>%s</style>%s%s' % (css, _tema('o', g, p, tira), _tema('c', g, p, tira)), wait_until='load')
        pag.locator('body').screenshot(path=sale)
        b.close()
    print('   🖼️ %s' % sale)


def _token():
    if os.environ.get('DISCORD_TOKEN'):
        return os.environ['DISCORD_TOKEN']
    ruta = os.path.join(BASE, '.env')
    for l in io.open(ruta, encoding='utf-8') if os.path.exists(ruta) else []:
        m = re.match(r'\s*DISCORD_TOKEN\s*=\s*(.*?)\s*$', l)
        if m:
            return m.group(1).strip('"\'')
    raise SystemExit('falta DISCORD_TOKEN (.env)')


def aplicar():
    import requests
    h = {'Authorization': 'Bot ' + _token()}
    app = requests.get(API + '/applications/@me', headers=h, timeout=30).json()['id']
    url = API + '/applications/%s/emojis' % app
    ya = {x['name']: x['id'] for x in requests.get(url, headers=h, timeout=30).json().get('items', [])}
    out = {}
    for campo, ruta in (('verificado', GIF), ('anotado', PNG)):
        n = os.path.splitext(os.path.basename(ruta))[0]
        if n not in ya:
            r = requests.post(url, headers=h, json={'name': n, 'image': _uri(ruta)}, timeout=60)
            if r.status_code >= 300:
                raise SystemExit('Discord no dejó subir %s: %s %s' % (n, r.status_code, r.text[:200]))
            ya[n] = r.json()['id']
            print('   ⬆️ %s' % n)
        out[campo] = '%s:%s' % (n, ya[n])
    print('   para datos/check_insc.json →  "emojis": %s' % json.dumps(out))


def auto():
    from PIL import Image
    mal = []

    def ok(c, que):
        print(('  ✅ ' if c else '  🔴 ') + que)
        if not c:
            mal.append(que)
    g, p = Image.open(GIF), Image.open(PNG)
    ok(g.size == (128, 128) == p.size and max(os.path.getsize(GIF), os.path.getsize(PNG)) < 256 * 1024, 'los dos: 128×128 y menos de 256 KB')
    ok(g.n_frames == CUADROS and g.info.get('loop') == 0 and getattr(p, 'n_frames', 1) == 1, 'el de verificado se mueve sin parar; el otro no se mueve')
    a, b = g.convert('RGBA'), p.convert('RGBA')
    ok(a.getpixel((0, 0))[3] == 0 and b.getpixel((0, 0))[3] == 0 and a.getpixel((64, 100))[3] == 255, 'con el fondo transparente')

    def croma(im):
        px = [q for q in im.resize((22, 22)).get_flattened_data() if q[3] > 200] if hasattr(im, 'get_flattened_data') else [q for q in im.resize((22, 22)).getdata() if q[3] > 200]
        return sum(max(q[:3]) - min(q[:3]) for q in px) / max(1, len(px))
    ok(croma(a) > 90 and croma(b) < 20, 'a 22 px se distinguen por el color, aun con los emojis animados apagados (primer cuadro)')
    J = json.load(io.open(os.path.join(BASE, 'datos', 'check_insc.json'), encoding='utf-8'))
    e = J.get('emojis') or {}
    ok(all(v == '' or re.fullmatch(r'\w{2,32}:\d{15,22}', v) for v in (e.get('verificado', '?'), e.get('anotado', '?'))), 'los emojis de datos/check_insc.json: vacíos o `nombre:id`')
    ok(isinstance(J.get('prendida'), bool) and (not J['prendida'] or (e['verificado'] and e['anotado'] and J['servidores'])), 'prendido, sólo con los dos emojis y algún servidor')
    ok(all(re.fullmatch(r'\d{15,22}', x) for x in list(J['servidores']) + list(J['canales'])), 'servidores y canales, por ID')
    print('  todo bien' if not mal else '  %d fallo(s)' % len(mal))
    return 1 if mal else 0


if __name__ == '__main__':
    a = sys.argv[1:]
    if '--auto' in a:
        sys.exit(auto())
    if '--dibujar' in a:
        dibujar()
    elif '--hoja' in a:
        hoja(a[a.index('--hoja') + 1])
    elif '--aplicar' in a:
        aplicar()
    else:
        print(__doc__)
