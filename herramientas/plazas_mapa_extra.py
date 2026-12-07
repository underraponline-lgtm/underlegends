# -*- coding: utf-8 -*-
"""🗺️ Lo que el mapa de Plazas suma ENCIMA de las formas de los países (07/12/2026, Dlx: «hacer que los países se vean
también, pon las divisiones, lagos, etc… es muy apagado»).

    python herramientas/plazas_mapa_extra.py                       -> el punto de la etiqueta de cada país, en plazas_mapa.json
    python herramientas/plazas_mapa_extra.py --detalle <admin1> <lagos>
                                                                   -> web/src/plazas_mapa_detalle.json (provincias y lagos)

1) ETIQUETAS. El nombre de cada país va en su «polo de inaccesibilidad» (el punto de adentro más lejos de la costa: lo
   que hace `polylabel` de Mapbox), no en el centro de su caja: el centro de la caja de Chile cae en Argentina. Sale de
   las MISMAS formas que dibuja la página (los `d` de plazas_mapa.json), así que no hace falta el archivo original.

2) DETALLE. Las divisiones (provincias, estados, departamentos) y los lagos grandes, de Natural Earth (dominio público):
   `ne_10m_admin_1_states_provinces_lines` y `ne_10m_lakes`, en GeoJSON. Se proyectan con la MISMA cuenta de cada cuadro
   (`proy`), se recortan al cuadro y se adelgazan para la pantalla. Va en un archivo APARTE, que la página baja recién al
   acercarse a un país: el que mira el continente entero no lo paga.
"""
import io
import json
import math
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPA = os.path.join(RAIZ, 'web', 'src', 'plazas_mapa.json')
DETALLE = os.path.join(RAIZ, 'web', 'src', 'plazas_mapa_detalle.json')


def anillos(d):
    """Los anillos de un `d` hecho de M/L/Z en números absolutos."""
    out = []
    for parte in re.findall(r'M[^M]*', d):
        pts = [(float(x), float(y)) for x, y in re.findall(r'(-?[\d.]+),(-?[\d.]+)', parte)]
        if len(pts) >= 3:
            out.append(pts)
    return out


def area(r):
    return 0.5 * sum(r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1] for i in range(len(r)))


def dentro(x, y, r):
    c = False
    j = len(r) - 1
    for i in range(len(r)):
        xi, yi = r[i]
        xj, yj = r[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi:
            c = not c
        j = i
    return c


def dist_borde(x, y, r):
    best = 1e18
    for i in range(len(r)):
        ax, ay = r[i - 1]
        bx, by = r[i]
        dx, dy = bx - ax, by - ay
        t = 0 if dx == dy == 0 else max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
        px, py = ax + t * dx, ay + t * dy
        best = min(best, (x - px) ** 2 + (y - py) ** 2)
    return math.sqrt(best)


def polo(r):
    """El punto de adentro más lejos del borde, buscando en grilla y afinando alrededor del mejor (polylabel, simple)."""
    xs = [p[0] for p in r]
    ys = [p[1] for p in r]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    paso = max(x1 - x0, y1 - y0) / 24
    mejor = (-1, (x0 + x1) / 2, (y0 + y1) / 2)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    w, h = (x1 - x0) / 2, (y1 - y0) / 2
    for _ in range(4):
        n = 24
        for i in range(n + 1):
            for j in range(n + 1):
                x = cx - w + 2 * w * i / n
                y = cy - h + 2 * h * j / n
                if dentro(x, y, r):
                    d = dist_borde(x, y, r)
                    if d > mejor[0]:
                        mejor = (d, x, y)
        cx, cy = mejor[1], mejor[2]
        w, h = w / 4, h / 4
    return round(mejor[1], 1), round(mejor[2], 1), round(mejor[0], 1)


def etiquetas():
    m = json.load(io.open(MAPA, encoding='utf-8'))
    for nom, q in m['cuadros'].items():
        for p in q['paises']:
            if not p.get('cc'):
                continue
            rs = sorted(anillos(p['d']), key=lambda r: -abs(area(r)))
            if not rs:
                continue
            x, y, rad = polo(rs[0])
            p['l'] = [x, y, rad]          # el punto y cuánto espacio hay ahí (para no rotular un país que no entra)
    io.open(MAPA, 'w', encoding='utf-8', newline='\n').write(json.dumps(m, ensure_ascii=False, separators=(',', ':')))
    print('etiquetas: listas en', os.path.relpath(MAPA, RAIZ))


# ── el detalle ──────────────────────────────────────────────────────────────────────────────────────────────────────
def merc(lat):
    lat = max(-85.0, min(85.0, lat))
    return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


def proyector(prm):
    k, lng0, ytop = prm['k'], prm['lng0'], prm['ytop']
    return lambda lng, lat: (math.radians(lng - lng0) * k, (ytop - merc(lat)) * k)


def lineas_de(geom):
    t = geom['type']
    if t == 'LineString':
        return [geom['coordinates']]
    if t == 'MultiLineString':
        return geom['coordinates']
    if t == 'Polygon':
        return geom['coordinates']
    if t == 'MultiPolygon':
        return [r for poly in geom['coordinates'] for r in poly]
    return []


def adelgazar(pts, paso):
    out = []
    for q in pts:
        if not out or math.hypot(q[0] - out[-1][0], q[1] - out[-1][1]) >= paso:
            out.append(q)
    if len(out) > 1 and out[-1] != pts[-1]:
        out.append(pts[-1])
    return out


def trozos(pts, w, h, m=8):
    """Parte una línea en los tramos que caen adentro del cuadro (con margen)."""
    out, cur = [], []
    for x, y in pts:
        if -m <= x <= w + m and -m <= y <= h + m:
            cur.append((x, y))
        else:
            if len(cur) > 1:
                out.append(cur)
            cur = []
    if len(cur) > 1:
        out.append(cur)
    return out


def d_de(lineas, cerrar=False):
    s = []
    for L in lineas:
        s.append('M' + 'L'.join('%s,%s' % (round(x, 1), round(y, 1)) for x, y in L) + ('Z' if cerrar else ''))
    return ''.join(s)


# las divisiones sólo de los países que pueden tener plazas (las de Canadá o Brasil no le dicen nada a nadie acá)
ADM_PAISES = {'ARG', 'BOL', 'CHL', 'COL', 'CRI', 'CUB', 'DOM', 'ECU', 'SLV', 'GTM', 'HND', 'MEX', 'NIC', 'PAN', 'PRY', 'PER',
              'PRI', 'URY', 'VEN', 'USA', 'ESP'}


def detalle(adm_path, lagos_path):
    m = json.load(io.open(MAPA, encoding='utf-8'))
    adm = json.load(io.open(adm_path, encoding='utf-8'))
    lag = json.load(io.open(lagos_path, encoding='utf-8'))
    out = {'fuente': 'Natural Earth 10m (dominio público): admin_1 lines y lakes', 'cuadros': {}}
    for nom, q in m['cuadros'].items():
        prm = q['proy']
        p = proyector(prm)
        w, h = prm['w'], prm['h']
        # en el cuadro de España todo se ve más chico (0,9) y se acerca menos: el mismo paso en pantalla
        paso = 0.5 if nom == 'am' else 0.3
        div = []
        for f in adm['features']:
            pr = f.get('properties') or {}
            a3 = pr.get('adm0_a3') or pr.get('ADM0_A3') or pr.get('adm0_a3_l') or ''
            if a3 and a3 not in ADM_PAISES:
                continue
            for L in lineas_de(f['geometry'] or {}):
                pts = adelgazar([p(lng, lat) for lng, lat, *_ in L], paso)
                div.extend(trozos(pts, w, h))
        lagos = []
        for f in lag['features']:
            pr = f.get('properties') or {}
            if (pr.get('scalerank') or pr.get('min_zoom') or 0) > 6:
                continue
            for r in lineas_de(f['geometry'] or {}):
                pts = adelgazar([p(lng, lat) for lng, lat, *_ in r], paso)
                xs = [x for x, _ in pts]
                ys = [y for _, y in pts]
                if len(pts) < 4 or max(xs) < 0 or min(xs) > w or max(ys) < 0 or min(ys) > h:
                    continue
                if (max(xs) - min(xs)) * (max(ys) - min(ys)) < (2.0 if nom == 'am' else 1.0):
                    continue                     # un lago más chico que un par de px de cuadro no se ve ni a ×60
                lagos.append(pts)
        out['cuadros'][nom] = {'div': d_de(div), 'lagos': d_de(lagos, True)}
        print('%s: %d tramos de división, %d lagos, %d KB' % (nom, len(div), len(lagos),
                                                               (len(out['cuadros'][nom]['div']) + len(out['cuadros'][nom]['lagos'])) // 1024))
    io.open(DETALLE, 'w', encoding='utf-8', newline='\n').write(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
    print('detalle:', os.path.getsize(DETALLE) // 1024, 'KB en', os.path.relpath(DETALLE, RAIZ))


if __name__ == '__main__':
    if '--detalle' in sys.argv:
        i = sys.argv.index('--detalle')
        detalle(sys.argv[i + 1], sys.argv[i + 2])
    else:
        etiquetas()
