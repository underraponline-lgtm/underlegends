"""Los dos colores de cada bandera, para la página de Plazas (`web/src/colores_pais.json`).

🎨 Dlx, 06/12/2026: «La C pero tampoco exageres con el color». En «Plazas cerca de ti» lo TUYO (tu ciudad, las cintas
del título) lleva los colores de tu país, y una plaza cuyo logo es gris toma el de su bandera. Esos colores NO se
escriben a mano: salen de las banderas que ya están en el repo (`04_Pais/banderas/`, las oficiales 3:2), así que un
país nuevo entra solo cuando entra su bandera.

Cómo: los dos tonos con más superficie de la bandera, sin los grises, el negro ni el blanco, llevados a una luz que se
lee sobre negro (HLS: luz .45–.60, saturación ≥ .60).

    python herramientas/colores_pais.py          # escribe web/src/colores_pais.json
    python herramientas/colores_pais.py --auto   # el self-check, sin escribir
"""
import colorsys
import json
import os
import sys

from PIL import Image

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANDERAS = os.path.join(BASE, '04_Pais', 'banderas')
SALIDA = os.path.join(BASE, 'web', 'src', 'colores_pais.json')


def colores(ruta):
    """Los (hasta) dos colores principales de una bandera, en `#RRGGBB`."""
    im = Image.open(ruta).convert('RGB').resize((60, 40))
    cubos = {}
    for r, g, b in im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata():
        h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
        if s < .3 or l < .12 or l > .9:
            continue
        c = cubos.setdefault(int(h * 12) % 12, [0, 0, 0, 0])
        c[0] += 1
        c[1] += r
        c[2] += g
        c[3] += b
    out = []
    for c in sorted(cubos.values(), key=lambda c: -c[0])[:2]:
        h, l, s = colorsys.rgb_to_hls(c[1] / c[0] / 255, c[2] / c[0] / 255, c[3] / c[0] / 255)
        r, g, b = colorsys.hls_to_rgb(h, min(max(l, .45), .6), max(s, .6))
        out.append('#%02X%02X%02X' % (round(r * 255), round(g * 255), round(b * 255)))
    return out


def todos():
    return {f[:2]: colores(os.path.join(BANDERAS, f)) for f in sorted(os.listdir(BANDERAS)) if f.endswith('.png')}


def _auto():
    d = todos()
    mal = 0
    def ok(c, txt):
        nonlocal mal
        print('  %s %s' % ('✅' if c else '🔴', txt))
        mal += 0 if c else 1
    ok(len(d) >= 16, 'una entrada por bandera del repo (%d)' % len(d))
    ok(all(1 <= len(v) <= 2 and all(len(x) == 7 and x[0] == '#' for x in v) for v in d.values()), 'uno o dos colores por país, en #RRGGBB')
    ok(d.get('cl', [''])[0][1:3] > 'B0', 'Chile empieza por su rojo (el que más superficie tiene)')
    if os.path.exists(SALIDA):
        ok(json.load(open(SALIDA, encoding='utf-8')) == d, 'web/src/colores_pais.json está al día con las banderas')
    print('\n  %s\n' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return 1 if mal else 0


if __name__ == '__main__':
    if '--auto' in sys.argv:
        sys.exit(_auto())
    d = todos()
    with open(SALIDA, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('%d países → %s' % (len(d), os.path.relpath(SALIDA, BASE)))
