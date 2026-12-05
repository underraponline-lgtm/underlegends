# -*- coding: utf-8 -*-
"""🗺️ El dibujo del mapa de «Plazas cerca de ti» (web/src/plazas.jsx): América y, en un recuadro, España.

    python herramientas/plazas_mapa.py <countries-50m.json>     -> web/src/plazas_mapa.json

Dlx, 04/12/2026, «agreguemos esta página a la website»: las plazas de tu país y tu ciudad sobre UN MAPA. Sin teselas de
terceros (nada que se pida a otro servidor al abrir la página): las formas de los países salen de `world-atlas` (Natural
Earth, dominio público; el paquete de npm `world-atlas@2`, archivo `countries-50m.json`), se proyectan UNA vez acá
(Mercator) y la página dibuja los `path` ya hechos. La página proyecta cada punto con la MISMA cuenta (`proy` de cada
cuadro), así que si se cambia un número de acá, se vuelve a correr y listo: el navegador no sabe nada de geografía.

Dos cuadros: `am` (América, de 125° O a 33° O y de 46° N a 56° S) y `es` (la península, de 10° O a 4,5° E). Cada país
trae su `cc` si es uno de los que pueden tener plazas, y su caja (`b`) en las coordenadas de su cuadro, para acercarse.
Los polígonos se recortan por cuadro: Francia lleva la Guayana, y sin eso aparecía entera en el de América.
"""
import json
import math
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALIDA = os.path.join(RAIZ, 'web', 'src', 'plazas_mapa.json')

# ISO 3166 numérico (el `id` de world-atlas) -> la sigla de la página (`PAIS` de web/src/liga.js)
CC = {'032': 'ar', '068': 'bo', '076': 'br', '152': 'cl', '170': 'co', '188': 'cr', '192': 'cu', '214': 'do', '218': 'ec',
      '222': 'sv', '320': 'gt', '340': 'hn', '484': 'mx', '558': 'ni', '591': 'pa', '600': 'py', '604': 'pe', '630': 'pr',
      '858': 'uy', '862': 've', '840': 'us', '724': 'es', '124': 'ca', '620': 'pt', '250': 'fr', '504': 'ma', '012': 'dz',
      '084': 'bz', '328': 'gy', '740': 'sr', '388': 'jm', '332': 'ht', '780': 'tt', '044': 'bs', '020': 'ad'}

CUADROS = {
    # nombre: (lng0, lng1, lat0 (sur), lat1 (norte), ancho en px)
    'am': (-125.0, -33.0, -56.0, 46.0, 1000),
    'es': (-10.0, 4.5, 35.6, 44.0, 300),
}
# px del cuadro: un punto más cerca que esto del anterior se cae (la costa de 50m es más fina que la pantalla). Fino en los
# países que pueden tener plazas (se acercan), grueso en los de contexto; y la isla más chica que `MIN_ISLA`, afuera
PASO, PASO_CONTEXTO, MIN_ISLA = 1.4, 3.0, 2.0


def merc(lat):
    lat = max(-85.0, min(85.0, lat))
    return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


def proyector(c):
    lng0, lng1, lat0, lat1, ancho = c
    k = ancho / math.radians(lng1 - lng0)
    ytop = merc(lat1)
    alto = (ytop - merc(lat0)) * k

    def p(lng, lat):
        return (math.radians(lng - lng0) * k, (ytop - merc(lat)) * k)
    return p, {'lng0': lng0, 'k': round(k, 4), 'ytop': round(ytop, 6), 'w': ancho, 'h': round(alto, 1)}


def arcos(topo):
    """Los arcos decodificados (delta + transform) en grados."""
    sx, sy = topo['transform']['scale']
    tx, ty = topo['transform']['translate']
    out = []
    for a in topo['arcs']:
        x = y = 0
        pts = []
        for dx, dy in a:
            x += dx
            y += dy
            pts.append((x * sx + tx, y * sy + ty))
        out.append(pts)
    return out


def anillo(idx, A):
    pts = []
    for i in idx:
        seg = A[i] if i >= 0 else list(reversed(A[~i]))
        pts.extend(seg if not pts else seg[1:])
    return pts


def poligonos(g, A):
    if g['type'] == 'Polygon':
        return [[anillo(r, A) for r in g['arcs']]]
    if g['type'] == 'MultiPolygon':
        return [[anillo(r, A) for r in poly] for poly in g['arcs']]
    return []


def recortar(pts, x0, y0, x1, y1):
    """Sutherland-Hodgman contra el rectángulo: lo que cae afuera del cuadro no viaja (Canadá entero pesaba 33 KB)."""
    def corta(pts, dentro, cruce):
        out = []
        for i, q in enumerate(pts):
            a = pts[i - 1]
            if dentro(q):
                if not dentro(a):
                    out.append(cruce(a, q))
                out.append(q)
            elif dentro(a):
                out.append(cruce(a, q))
        return out

    def en_x(xc):
        return lambda a, b: (xc, a[1] + (b[1] - a[1]) * (xc - a[0]) / (b[0] - a[0]))

    def en_y(yc):
        return lambda a, b: (a[0] + (b[0] - a[0]) * (yc - a[1]) / (b[1] - a[1]), yc)
    for dentro, cruce in ((lambda q: q[0] >= x0, en_x(x0)), (lambda q: q[0] <= x1, en_x(x1)),
                          (lambda q: q[1] >= y0, en_y(y0)), (lambda q: q[1] <= y1, en_y(y1))):
        if not pts:
            break
        pts = corta(pts, dentro, cruce)
    return pts


def main(argv):
    if not argv or not os.path.exists(argv[0]):
        sys.exit('uso: python herramientas/plazas_mapa.py <countries-50m.json de world-atlas@2>')
    topo = json.load(open(argv[0], encoding='utf-8'))
    A = arcos(topo)
    geos = topo['objects']['countries']['geometries']
    out = {'fuente': 'world-atlas@2 countries-50m (Natural Earth)', 'cuadros': {}}
    for nom, c in CUADROS.items():
        lng0, lng1, lat0, lat1, _ = c
        p, prm = proyector(c)
        paises = []
        for g in geos:
            d, caja = [], [1e9, 1e9, -1e9, -1e9]
            gid = str(g.get('id', '')).zfill(3)
            paso = PASO if CC.get(gid) else PASO_CONTEXTO
            for poly in poligonos(g, A):
                ext = poly[0]
                xs = [q[0] for q in ext]
                ys = [q[1] for q in ext]
                # el polígono tiene que tocar el cuadro (con margen); si no, es de otro lado del mundo
                if (max(xs) < lng0 - 3 or min(xs) > lng1 + 3 or max(ys) < lat0 - 3 or min(ys) > lat1 + 3
                        or max(xs) - min(xs) > 180):          # Rusia cruza el antimeridiano: su caja es el mundo entero
                    continue
                for r in poly:
                    pr, ult = [], None
                    for x, y in recortar([p(lng, lat) for lng, lat in r], -12, -12, prm['w'] + 12, prm['h'] + 12):
                        if ult is None or math.hypot(x - ult[0], y - ult[1]) >= paso:
                            pr.append((x, y))
                            ult = (x, y)
                    if len(pr) < 3 or (max(q[0] for q in pr) - min(q[0] for q in pr) < MIN_ISLA
                                       and max(q[1] for q in pr) - min(q[1] for q in pr) < MIN_ISLA):
                        continue
                    d.append('M' + 'L'.join('%.1f,%.1f' % q for q in pr) + 'Z')
                    if r is ext:
                        caja = [min(caja[0], min(q[0] for q in pr)), min(caja[1], min(q[1] for q in pr)),
                                max(caja[2], max(q[0] for q in pr)), max(caja[3], max(q[1] for q in pr))]
            if not d:
                continue
            x = {'cc': CC.get(gid, ''), 'd': ''.join(d).replace('.0,', ',').replace('.0L', 'L').replace('.0Z', 'Z')}
            if x['cc']:
                x['b'] = [round(v, 1) for v in caja]
            paises.append(x)
        paises.sort(key=lambda x: (x['cc'] == '', x['cc']))
        out['cuadros'][nom] = {'proy': prm, 'paises': paises}
    txt = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
    open(SALIDA, 'w', encoding='utf-8').write(txt)
    print('mapa: %s · %d KB · %s' % (os.path.relpath(SALIDA, RAIZ), len(txt) // 1024,
                                     ' · '.join('%s %d países (%s px)' % (k, len(v['paises']), v['proy']['h'])
                                                for k, v in out['cuadros'].items())))


if __name__ == '__main__':
    main(sys.argv[1:])
