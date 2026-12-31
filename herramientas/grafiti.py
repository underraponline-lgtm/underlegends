"""🎨 EL GRAFITI DEL LOBBY, POR CAPAS (30/12/2026). Dlx: «Temporada 2 en febrero no sigue el estilo de mi tema» y «tu posición en la
temporada, así en grande, grafitero». Pinta cada pieza con letras nuestras (OFL, `web/src/nueva/letras/`), nada generado con IA, y la
guarda en `bot/paginas/graf/<pieza>.webp`: UN archivo con sus capas una debajo de otra, para que la página ponga el color.

    fila 0  el contorno corrido y el rocío     -> color del tema (`--m`)
    fila 1  la letra blanca con su borde negro -> tal cual
    fila 2  lo que va relleno de color         -> `--g2`
    fila 3  la raya de brocha                  -> `--v`

    python -X utf8 herramientas/grafiti.py            # todas (o sólo las que se nombran: `grafiti.py en-t2`)
    python -X utf8 herramientas/grafiti.py --medidas  # y dice las medidas que usa web/src/nueva/grafiti.jsx

⚠️ Las medidas (`MEDIDAS` de grafiti.jsx) salen de acá: si se cambia una pieza, se copian de nuevo.
"""
import base64
import io
import math
import os
import random
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
LETRAS = os.path.join(AQUI, '..', 'web', 'src', 'nueva', 'letras')
SALE = os.path.join(AQUI, '..', 'bot', 'paginas', 'graf')
CELDA, ALTO = 250, 380        # cada cifra en su celda, centrada
CIFRAS = '0123456789#'


def _letra(n):
    with open(os.path.join(LETRAS, n), 'rb') as f:
        return base64.b64encode(f.read()).decode()


def rocio(n, cx, cy, rx, ry, a):
    o = ''
    for _ in range(n):
        t, r = random.random() * 6.283, random.random() ** .6
        o += '<circle cx="%.1f" cy="%.1f" r="%.1f" opacity="%.2f"/>' % (cx + math.cos(t) * rx * r, cy + math.sin(t) * ry * r,
                                                                      random.random() ** 3 * 3.2 + .5, a * random.uniform(.35, 1))
    return o


def gotas(xs):
    return ''.join('<path d="M%s %s v%s" stroke-width="%s" stroke-linecap="round"/><circle class="go" cx="%s" cy="%s" r="%.1f"/>'
                   % (x, y, l, w, x, y + l, w * .72) for x, y, l, w in xs)


def piezas():
    """`{pieza: (ancho, alto, textos, rocío del contorno, rocío del relleno, gotas blancas, gotas del relleno, cuánto se corre, engorda)}`"""
    random.seed(7)
    P = {}
    P['t2'] = (840, 600, '<g transform="rotate(-7 410 280)"><text x="34" y="232" class="t">Temporada</text><text x="500" y="486" class="d">2</text>'
               '<text x="92" y="432" class="e">en febrero</text><path d="M92 468 C190 450 300 460 430 442 C340 466 260 466 180 486" class="u"/></g>',
               rocio(320, 370, 220, 380, 170, .55), rocio(120, 560, 380, 170, 150, .4),
               gotas([(150, 232, 96, 8), (330, 214, 60, 7), (612, 176, 84, 8)]), gotas([(566, 446, 84, 9)]))
    P['t2-tira'] = (1370, 372, '<g transform="rotate(-3 685 165)"><text x="34" y="196" class="t">Temporada</text><text x="786" y="262" class="d">2</text>'
                    '<text x="985" y="196" class="e">en febrero</text><path d="M985 226 C1090 210 1200 222 1310 206 C1230 226 1160 226 1070 242" class="u"/></g>',
                    rocio(260, 380, 170, 390, 130, .55), rocio(90, 860, 170, 130, 130, .4), gotas([(136, 196, 72, 7), (556, 186, 78, 7)]), '')
    P['puesto'] = (860, 330, '<g transform="rotate(4 430 165)"><text x="430" y="196" text-anchor="middle" class="t">Tu puesto</text></g>',
                   rocio(200, 430, 150, 380, 110, .5), '', '', '')
    tx = ''.join('<text x="%d" y="292" text-anchor="middle" class="d">%s</text>' % (i * CELDA + CELDA // 2, c) for i, c in enumerate(CIFRAS))
    P['cifras'] = (CELDA * len(CIFRAS), ALTO, tx, ''.join(rocio(34, i * CELDA + CELDA // 2, 190, 104, 130, .5) for i in range(len(CIFRAS))), '', '', '')
    # 🌎 las tres que llevan palabras, para la página en inglés (`Graf` elige sola). Al final: el rocío sale del mismo azar, y así las de arriba no cambian
    P['en-t2'] = (840, 600, '<g transform="rotate(-7 410 280)"><text x="30" y="240" class="t" style="font-size:226px">Season</text><text x="500" y="486" class="d">2</text>'
                  '<text x="82" y="432" class="e">in February</text><path d="M92 468 C190 450 300 460 430 442 C340 466 260 466 180 486" class="u"/></g>',
                  rocio(320, 370, 220, 380, 170, .55), rocio(120, 560, 380, 170, 150, .4),
                  gotas([(150, 238, 90, 8), (330, 232, 56, 7), (560, 190, 70, 8)]), gotas([(566, 446, 84, 9)]))
    P['en-t2-tira'] = (1370, 372, '<g transform="rotate(-3 685 165)"><text x="44" y="206" class="t" style="font-size:226px">Season</text><text x="760" y="262" class="d">2</text>'
                       '<text x="955" y="196" class="e">in February</text><path d="M955 226 C1060 210 1180 222 1300 206 C1220 226 1150 226 1050 242" class="u"/></g>',
                       rocio(260, 380, 170, 390, 130, .55), rocio(90, 830, 170, 130, 130, .4), gotas([(136, 206, 72, 7), (556, 190, 74, 7)]), '')
    P['en-puesto'] = (860, 330, '<g transform="rotate(4 430 165)"><text x="430" y="196" text-anchor="middle" class="t">Your place</text></g>',
                      rocio(200, 430, 150, 380, 110, .5), '', '', '')
    return P


def svg(w, h, T, rm, ra, gb, ga, capa):
    """Una sola capa, con las otras apagadas. El borde rugoso sale de un ruido fijo al dibujo: da igual en las cuatro."""
    halo = '<g filter="url(#b)" opacity=".5" class="f1">%s</g><g fill="#e41373">%s</g>' % (T, rm)
    dentro = {0: halo + '<g filter="url(#r)"><g class="f1" transform="translate(5 7)">%s</g></g>' % T,
              1: '<g filter="url(#r)"><g class="f2">%s</g><g class="bl">%s</g><g class="f3 so-b">%s</g></g>' % (T, gb, T),
              2: '<g fill="#ffd84d">%s</g><g filter="url(#r)"><g class="am">%s</g><g class="f3 so-a">%s</g></g>' % (ra, ga, T),
              3: '<g filter="url(#r)"><g class="f3 so-v">%s</g></g>' % T}[capa]
    return '''<svg width="%d" height="%d" viewBox="0 0 %d %d" fill="none"><defs><filter id="r" filterUnits="userSpaceOnUse" x="0" y="0" width="%d" height="%d">
<feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="7"/></filter>
<filter id="b" x="-20%%" y="-20%%" width="140%%" height="140%%"><feGaussianBlur stdDeviation="16"/></filter></defs>%s</svg>''' % (w, h, w, h, w, h, dentro)


CSS = '''body{margin:0;background:transparent}svg{display:block}.t{font:178px S}.d{font:270px R}.e{font:78px S}
.f1 text,.f1 path{fill:#e41373;stroke:#e41373;stroke-width:26;stroke-linejoin:round}.f1 .u{fill:none;stroke-width:22}
.f2 text{fill:#0b0b0c;stroke:#0b0b0c;stroke-width:14;stroke-linejoin:round}.f2 .u{stroke:#0b0b0c;stroke-width:12}
.bl path{stroke:#f6f6f6}.bl .go{fill:#f6f6f6}.am path{stroke:#ffd84d}.am .go{fill:#ffd84d}
.f3 .t,.f3 .e{fill:#f6f6f6}.f3 .d{fill:#ffd84d}.f3 .u{stroke:#29b298;stroke-width:9;stroke-linecap:round}
.so-b .d,.so-b .u,.so-a .t,.so-a .e,.so-a .u,.so-v .t,.so-v .e,.so-v .d{display:none}'''


def main():
    from PIL import Image
    from playwright.sync_api import sync_playwright
    os.makedirs(SALE, exist_ok=True)
    cab = ('<style>@font-face{font-family:S;src:url(data:font/woff2;base64,%s)}@font-face{font-family:R;src:url(data:font/woff2;base64,%s)}%s</style>'
           % (_letra('sedgwick-ave-display.woff2'), _letra('rubik-wet-paint.woff2'), CSS))
    # a cuántos píxeles de ancho se guarda cada una: el doble de lo más grande que se ve
    guarda = {'t2': 620, 't2-tira': 1040, 'puesto': 520, 'en-t2': 620, 'en-t2-tira': 1040, 'en-puesto': 520, 'cifras': int(CELDA * len(CIFRAS) * .62)}
    med = {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        solo = [x for x in sys.argv[1:] if not x.startswith('-')]
        for n, (w, h, T, rm, ra, gb, ga) in piezas().items():
            if solo and n not in solo:
                continue
            g = b.new_page(viewport={'width': w, 'height': h})
            fs = []
            for c in range(4):
                g.set_content(cab + svg(w, h, T, rm, ra, gb, ga, c))
                g.evaluate('document.fonts.ready')
                g.wait_for_timeout(200)
                fs.append(Image.open(io.BytesIO(g.screenshot(omit_background=True))).convert('RGBA'))
            if n == 'cifras':
                med['ancho'] = g.evaluate('''(cs)=>{const x=document.createElement('canvas').getContext('2d');x.font='270px R';return [...cs].map((c)=>Math.round(x.measureText(c).width))}''', CIFRAS)
            g.close()
            # las cuatro se cortan igual: la caja es la de todas juntas
            caja = [w, h, 0, 0]
            for i in fs:
                q = i.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
                if q:
                    caja = [min(caja[0], q[0]), min(caja[1], q[1]), max(caja[2], q[2]), max(caja[3], q[3])]
            if n == 'cifras':
                caja[0], caja[2] = 0, w
            filas = 3 if n == 'cifras' else 4
            cw, ch = caja[2] - caja[0], caja[3] - caja[1]
            W = min(guarda[n], cw)
            H = round(ch * W / cw)
            t = Image.new('RGBA', (W, (H + 4) * filas), (255, 255, 255, 0))
            for k, i in enumerate(fs[:filas]):
                x = i.crop(caja).resize((W, H), Image.LANCZOS)
                if k != 1:
                    # es una máscara: el color lo pone la página, así que acá va liso (pesa la mitad)
                    liso = Image.new('RGBA', x.size, (255, 255, 255, 0))
                    liso.putalpha(x.getchannel('A'))
                    x = liso
                t.paste(x, (0, k * (H + 4)))
            f = os.path.join(SALE, n + '.webp')
            t.save(f, quality=80, alpha_quality=72, method=6)
            med[n] = [W, H + 4, filas]
            print('%-8s %4d x %4d, %d capas, %d KB' % (n, W, H, filas, os.path.getsize(f) // 1024))
        b.close()
    if '--medidas' in sys.argv:
        print(med)


if __name__ == '__main__':
    main()
