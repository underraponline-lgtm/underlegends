# -*- coding: utf-8 -*-
"""🐉 EL DRAGÓN DE UNDER LEGENDS, DIBUJADO EN SVG: el mismo trazo de «Quiénes somos», los fijados de Instagram y los mensajes
de DRA (22/12/2026), para que lo use el repo.

    import dragon_dibujo as DD
    d = DD.Dragon([(x, y, grosor), ...])      los puntos van de la cola a la nuca
    d.cuerpo(lado)                            el cuerpo entero (lado=1: el lomo a la izquierda del avance)
    DD.cabeza(x, y, escala, mira)             mira: -1 a la izquierda, 1 a la derecha

    python bot/dragon_dibujo.py --auto        el self-check

Hasta el 26/12/2026 este dibujo sólo existía en una carpeta de la PC de Dlx; las imágenes que se arman solas lo necesitan acá.
Devuelve texto SVG y no guarda estado: cada dragón es su objeto.

⚠️ VIVE EN bot/ Y NO EN comun/: comun/ entra en la huella de las cuatro cartas y agregar un archivo ahí las redibuja todas.
"""
import bisect
import math
import sys

TINTA, VERDE, SOMBRA, MAGENTA, PAPEL = '#0B0A0D', '#29B298', '#12806C', '#E41373', '#F2EEE6'

_MAGENTA = ('M598,237 L580,218 L566,208 L556,203 L535,196 L518,193 L504,193 L503,192 L520,186 L536,184 L562,184 L584,188 '
        'L598,192 L627,203 L626,205 L614,209 L604,217 L600,226 L598,237Z M748,293 L746,292 L737,272 L729,259 L720,252 '
        'L710,245 L708,204 L710,204 L719,217 L737,252 L745,276 L748,287 L748,293Z M858,439 L856,438 L854,429 L850,420 '
        'L839,406 L790,368 L777,357 L776,354 L800,372 L827,387 L869,406 L869,409 L858,439Z')
_OJO_B = ('M698,376 L688,376 L666,371 L654,365 L641,354 L631,338 L626,326 L624,314 L624,302 L626,294 L632,294 L652,302 '
        'L682,320 L706,339 L718,352 L728,364 L727,368 L722,370 L698,376Z')
_OJO = ('M698,369 L688,369 L670,366 L655,359 L646,352 L637,338 L633,327 L631,314 L632,301 L656,311 L682,326 L706,345 '
        'L720,363 L719,364 L714,366 L698,369Z')


def _curva(p, t):
    """El punto `t` de la curva que pasa por todos los puntos de `p` (Catmull-Rom)."""
    i = min(int(t), len(p) - 2)
    u = t - i
    a, b, c, d = [p[max(0, min(len(p) - 1, i + k))] for k in (-1, 0, 1, 2)]
    return [.5 * ((2 * b[k]) + (-a[k] + c[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u
                  + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * u ** 3) for k in range(3)]


def _lin(q):
    return ' '.join('%.1f,%.1f' % (x, y) for x, y in q)


class Dragon:
    def __init__(self, puntos, trazo=11, paso=40):
        self.trazo = trazo
        self.P = [_curva(puntos, i / paso) for i in range((len(puntos) - 1) * paso + 1)]
        self.L = [0.0]
        for a, b in zip(self.P, self.P[1:]):
            self.L.append(self.L[-1] + math.dist(a[:2], b[:2]))
        self.largo = self.L[-1]

    def en(self, s):
        """`(x, y, grosor, dx, dy)` a `s` unidades de la cola."""
        P, L = self.P, self.L
        s = max(0, min(self.largo - .01, s))
        i = bisect.bisect_right(L, s) - 1
        u = (s - L[i]) / ((L[i + 1] - L[i]) or 1)
        p = [P[i][k] * (1 - u) + P[i + 1][k] * u for k in range(3)]
        j, k = max(0, i - 5), min(len(P) - 1, i + 6)
        dx, dy = P[k][0] - P[j][0], P[k][1] - P[j][1]
        n = math.hypot(dx, dy) or 1
        return p[0], p[1], max(1.0, p[2]), dx / n, dy / n

    def _pt(self, s, v, lado):
        x, y, r, dx, dy = self.en(s)
        v *= lado
        return x + dy * v * r, y - dx * v * r

    def faja(self, desde, ancho=2.2):
        """Los puntos de un polígono que tapa el tramo más bajo del cuerpo (donde pasa de la altura `desde`), con sus púas: para
        recortar con él lo que va por DELANTE de algo que el dragón enrosca. '' si no llega a esa altura."""
        N = [q * self.largo / 200 for q in range(201)]
        N = [q for q in N if self.en(q)[1] >= desde]
        return _lin([self._pt(q, ancho, 1) for q in N] + [self._pt(q, -ancho, 1) for q in N[::-1]])

    def cuerpo(self, lado=1):
        """El cuerpo: las púas del lomo, las escamas y la panza. `lado` dice de qué costado va el lomo."""
        a1, w = self.largo, self.trazo
        pt = lambda s, v: self._pt(s, v, lado)                                    # noqa: E731
        N = [a1 * i / 500 for i in range(501)]
        o, s = [], 22.0
        while s < a1 - 14:
            r = self.en(s)[2]
            a, b = r * .50, r * .95
            o.append('<polygon points="%s" fill="%s" stroke="%s" stroke-width="%.1f" stroke-linejoin="round"/>'
                     % (_lin([pt(s - a, .92), pt(s - a * 1.5, 1 + b / r), pt(s + a, .92)]), MAGENTA, TINTA, w * .4))
            s += max(3, a * 2.1)
        borde = [pt(q, 1) for q in N] + [pt(q, -1) for q in N[::-1]]
        o.append('<polygon points="%s" fill="%s" stroke="%s" stroke-width="%s" stroke-linejoin="round"/>' % (_lin(borde), VERDE, TINTA, w))
        for v0, v1, c in ((-.05, -.42, SOMBRA), (-.42, -1, PAPEL)):
            o.append('<polygon points="%s" fill="%s"/>' % (_lin([pt(q, v0) for q in N] + [pt(q, v1) for q in N[::-1]]), c))
        s, f = 10.0, 0
        while s < a1:
            r = self.en(s)[2]
            p = r * .52
            for v in ((.72, .24) if f % 2 else (.95, .48, .02)):
                q = [pt(s - p * .95 * math.sin(t * math.pi / 10), v + .25 * math.cos(t * math.pi / 10)) for t in range(11)]
                o.append('<polyline points="%s" fill="none" stroke="%s" stroke-width="%.1f" stroke-linecap="round" opacity=".85"/>'
                         % (_lin(q), TINTA, max(1.2, r * .055)))
            s += max(3, p * .62)
            f += 1
        s = 10.0
        while s < a1:
            r = self.en(s)[2]
            o.append('<polyline points="%s" fill="none" stroke="%s" stroke-width="%.1f"/>'
                     % (_lin([pt(s, -.44), pt(s + r * .12, -.72), pt(s, -.98)]), TINTA, max(1.2, r * .07)))
            s += max(3, r * .55)
        return ''.join(o)


def _suave(*p):
    d = 'M%s,%s' % p[0]
    for i in range(1, len(p) - 1, 2):
        d += ' Q%s,%s %s,%s' % (p[i] + p[i + 1])
    return d + 'Z'


_CAB = _suave((477, 197), (560, 165), (630, 198), (668, 220), (697, 249), (703, 225), (703, 188), (750, 240), (757, 300), (758, 322),
              (764, 331), (815, 376), (880, 404), (862, 455), (845, 507), (780, 492), (719, 474), (690, 462), (664, 470), (625, 462),
              (604, 428), (585, 380), (582, 330), (582, 285), (596, 254), (565, 200), (477, 197))
_MARCAS = ((640, 250), (662, 268), (640, 284), (616, 268), (684, 290), (706, 308), (728, 330), (616, 300), (700, 276), (722, 298),
           (740, 352), (764, 372), (612, 332), (612, 364), (632, 388), (656, 404))


def cabeza(x, y, e, mira=-1, giro=0):
    """La cabeza, con la nuca en (x, y). A escala 1 mide unas 290 unidades de la nuca al hocico."""
    marcas = ''.join('<path d="M%d,%d q-11,9 0,18"/>' % m for m in _MARCAS)
    return ('<g transform="translate(%.1f %.1f) rotate(%s) scale(%.3f %.3f) rotate(-6) translate(-596 -342)">'
            '<path d="%s" fill="%s" stroke="%s" stroke-width="16" stroke-linejoin="round"/><path d="%s" fill="%s"/>'
            '<path d="M600,428 Q625,462 664,470 L690,462 L719,474 L845,507 L852,486 Q760,470 716,440 Q660,440 600,396Z" fill="%s"/>'
            '<path d="M848,478 Q770,462 722,424" fill="none" stroke="%s" stroke-width="6" stroke-linecap="round"/>'
            '<path d="%s" fill="%s" stroke="%s" stroke-width="2"/><path d="%s" fill="#fff" stroke="%s" stroke-width="5"/>'
            '<path d="%s" fill="%s"/><g fill="none" stroke="%s" stroke-width="3" opacity=".8">%s</g></g>'
            % (x, y, giro, mira * e, e, _CAB, TINTA, TINTA, _CAB, VERDE, SOMBRA, TINTA, _MAGENTA, MAGENTA, TINTA, _OJO_B, TINTA,
               _OJO, MAGENTA, TINTA, marcas))


def copa(x, y, giro=0, z=1.0):
    """🏆 La copa de los premios: la misma de la destacada «Ganadores de la T1»."""
    q = 'M-62,-96 H62 V-40 Q62,34 14,46 V72 H44 V102 H-44 V72 H-14 V46 Q-62,34 -62,-40Z'
    a = 'M-62,-76 H-104 Q-108,0 -48,8 M62,-76 H104 Q108,0 48,8'
    t = 'stroke="%s" stroke-width="11" stroke-linejoin="round" stroke-linecap="round"' % TINTA
    return ('<g transform="translate(%.1f %.1f) rotate(%s) scale(%.3f)"><g transform="translate(10 10)">'
            '<path d="%s" fill="none" stroke="%s" stroke-width="32"/><path d="%s" fill="%s" %s/></g>'
            '<path d="%s" fill="none" stroke="%s" stroke-width="32"/><path d="%s" fill="none" stroke="#E7B622" stroke-width="12"/>'
            '<path d="%s" fill="#E7B622" %s/><path d="M-36,-78 V-40 Q-36,0 -20,16" fill="none" stroke="#fff" stroke-width="11" '
            'stroke-linecap="round"/><path d="M0,-66 L10,-42 L36,-40 L16,-23 L22,3 L0,-11 L-22,3 L-16,-23 L-36,-40 L-10,-42Z" '
            'fill="%s" stroke="%s" stroke-width="6" stroke-linejoin="round" transform="translate(6 6)"/></g>'
            % (x, y, giro, z, a, TINTA, q, TINTA, t, a, TINTA, a, q, t, MAGENTA, TINTA))


def _self_check():
    import xml.etree.ElementTree as ET
    mal = 0

    def ok(c, que):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('✅' if c else '❌', que))
    d = Dragon([(0, 0, 4), (100, 40, 20), (220, 0, 30), (320, 60, 32)])
    for lado in (1, -1):
        s = d.cuerpo(lado)
        ET.fromstring('<svg xmlns="http://www.w3.org/2000/svg">%s</svg>' % s)
        ok('nan' not in s and s.count('<polygon') > 6, 'el cuerpo se dibuja con el lomo de los dos lados (%d)' % lado)
    ok(abs(d.en(0)[0]) < 1 and abs(d.en(d.largo)[0] - 320) < 1, 'va de la cola a la nuca')
    ok(d.faja(30) and not d.faja(500), 'el tramo que va por delante')
    for m in (1, -1):
        ET.fromstring('<svg xmlns="http://www.w3.org/2000/svg">%s%s</svg>' % (cabeza(50, 50, .5, m), copa(1, 2)))
    ok(True, 'la cabeza mira a los dos lados y la copa se dibuja')
    print('   %s' % ('todo bien' if not mal else '%d mal' % mal))
    return 1 if mal else 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except AttributeError:
        pass
    sys.exit(_self_check())
