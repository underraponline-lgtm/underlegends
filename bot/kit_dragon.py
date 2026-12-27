# -*- coding: utf-8 -*-
"""🐉 EL AFICHE Y LA LLAVE DEL KIT, EN EL ESTILO DEL DRAGÓN (27/12/2026): lo que contestan /afiche y /llave.

    kit.html_afiche(a, sv, d) y kit.html_llave(titulo, bats, sv, d) llaman a `afiche()` y a `llave()` de acá.
    python bot/kit.py --auto        el self-check (corre también `casos()` de este archivo)

Un cartel de calle: la escena del servidor hecha puntos de imprenta sobre SU color, el dragón que entra por un costado y se sale del
marco, letra ancha con contorno de tinta y papeles pegados. El dragón es el de `dragon_dibujo.py`; la trama, las escenas y las letras
son las de `ig_premios.py`, para no tener dos copias.

📏 TODO SE MIDE ACÁ, SIN NAVEGADOR. `ancho()` sabe cuánto ocupa un texto (los avances de Archivo 900, en `_ANCHOS`), así que la letra se
ajusta y las cajas se acomodan antes de dibujar. Por eso `revisar()` puede decir sin abrir Chromium si dos cajas se pisan, si algo se
sale o si el dragón tapa un texto: el dibujo que Dlx aprobó tenía el hocico encima del nombre del evento, y no puede volver a pasar.

🧾 LOS NOMBRES DE LA LLAVE VAN LETRA POR LETRA (`kit._nombre()`): se ven en mayúsculas por CSS, pero no se cambian.
"""
import datetime as dt
import difflib
import functools
import io
import math
import os
import re
import sys
import unicodedata

SCR = os.path.dirname(os.path.abspath(__file__))
for _p in (os.path.dirname(SCR), SCR):
    if _p not in sys.path:
        sys.path.insert(0, _p)
import dragon_dibujo as DD                               # noqa: E402
import ig_premios as IP                                  # noqa: E402
import kit as K                                          # noqa: E402

TINTA, PAPEL, VERDE, MAGENTA, AMARILLO = DD.TINTA, DD.PAPEL, '#29b298', '#e41373', '#ffd84d'
#: la fila de quien no pasó: el fondo y su letra (contraste 9:1)
PERDIO, LETRA_PERDIO = '#24262d', '#c6c9d3'

# ── cuánto ocupa un texto ────────────────────────────────────────────────────────────────────────────────────────────
#: los avances de Archivo 900 en centésimas de em, medidos en `paginas/inicio/f/archivo-latin-wdth-normal.woff2` a 62, 100 y 125 de ancho
_LETRAS = ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`{|}~ÁÉÍÓÚÑÜÇÃÕÂÊÔÀÈÌÒÙÄËÏÖÅØÆ¿¡°ªº·•–—’“”…«»'
_ANCHOS = {
    62: '11 27 40 50 40 74 57 21 39 39 37 53 22 24 22 28 44 37 43 44 44 44 44 40 43 44 22 22 53 53 53 42 69 53 50 51 51 46 40 54 51 26 45 '
        '51 43 70 52 55 48 55 51 47 48 50 49 73 50 48 48 39 28 39 53 38 20 39 20 39 53 53 46 26 55 50 52 50 51 53 55 53 46 55 53 46 26 55 '
        '50 53 46 26 55 53 55 74 42 27 40 31 30 21 50 31 62 20 37 37 67 48 48',
    100: '18 33 50 66 61 100 89 28 39 39 41 66 33 33 33 31 67 67 67 67 67 67 67 67 67 67 33 33 66 66 66 61 101 78 78 78 78 72 67 83 83 37 67 '
         '83 67 97 83 83 72 83 78 72 72 83 78 100 78 78 72 39 31 39 66 56 30 39 28 39 66 78 72 37 83 83 83 83 78 78 83 78 72 83 78 72 37 83 '
         '83 78 72 37 83 78 83 102 61 33 40 40 40 33 50 50 100 28 51 51 100 60 60',
    125: '29 39 60 77 75 117 106 32 39 39 43 75 38 42 38 31 81 73 81 81 82 81 82 76 83 82 37 38 75 75 75 74 124 95 93 94 93 86 81 101 101 40 '
         '76 99 79 118 101 101 86 101 94 88 88 99 94 123 96 97 88 39 31 39 75 68 36 39 29 39 75 95 86 40 101 99 101 99 94 95 101 95 86 101 '
         '95 86 40 101 99 95 86 40 101 95 101 125 74 39 40 54 52 42 50 62 125 32 61 61 114 64 64'}
_ANCHOS = {k: dict(zip(_LETRAS, (int(x) for x in v.split()))) for k, v in _ANCHOS.items()}


@functools.lru_cache(None)
def ancho(t, fs, st=125, aire=0.0):
    """Los píxeles de `t` en mayúsculas a `fs`, con la letra a `st` de ancho (62 a 125) y `aire` em entre letras. Pura."""
    a, b = (62, 100) if st <= 100 else (100, 125)
    f, s, n = (st - a) / float(b - a), 0.0, 0
    for c in str(t or '').upper().replace('\u00a0', ' '):
        if unicodedata.category(c) in ('Mn', 'Me', 'Cf'):
            continue
        n += 1
        x = _ANCHOS[a].get(c)
        if x is not None:
            s += x * (1 - f) + _ANCHOS[b][c] * f
            continue
        base = unicodedata.normalize('NFD', c)[0]        # «Ī» mide lo que la I; un emoji o un ideograma, un cuadrado
        s += _ANCHOS[a][base] * (1 - f) + _ANCHOS[b][base] * f if base in _ANCHOS[a] else 122 if ord(c) > 0x2E80 else 90
    return s / 100.0 * fs + n * aire * fs


def partir(t, n):
    """Las formas de partir las palabras de `t` en `n` renglones, sin cambiar el orden y sin dejar un número solo («FECHA 4» va junto). Pura."""
    p = re.sub(r'(?<=\S) (?=\d{1,3}\b|[-–)])', '\u00a0', ' '.join(str(t).split())).split(' ')

    def corta(i, faltan):
        if faltan == 1:
            return [[' '.join(p[i:])]]
        return [[' '.join(p[i:j])] + r for j in range(i + 1, len(p) - faltan + 2) for r in corta(j, faltan - 1)]
    return corta(0, n) if 0 < n <= len(p) else []


def ajustar(t, w, h, tope, lineas=4, alto=.92, st=125, aire=-.03, piso=78):
    """`(renglones, tamaño, ancho de letra)`: lo más grande que entra en `w` × `h`. Sólo si queda chico se angosta la letra. Pura."""
    mejor = ([str(t)], 1.0, st)
    for s in [x for x in (st, 110, 95, piso) if x <= st]:
        for n in range(1, lineas + 1):
            for r in partir(t, n):
                an = max(ancho(x, 100, s, aire) for x in r) + 9          # + 9: el contorno, que va por fuera
                fs = min(tope, w / an * 100, h / (.74 + (n - 1) * alto + .10))
                if fs > mejor[1] * (1.10 if s != mejor[2] else 1.04 if n > len(mejor[0]) else 1):
                    mejor = (r, fs, s)
        if mejor[1] >= tope * .62:
            break
    return mejor


# ── las piezas ───────────────────────────────────────────────────────────────────────────────────────────────────────
def color_de(d):
    """🎨 El color del servidor para llenar el fondo: el suyo, ni tan oscuro que no se vea (FFA) ni tan claro que se coma lo de encima
    (Salgado). El que se parece al verde del dragón se apaga, para que el dragón se vea. Sale de `kit._sv_datos()`."""
    import colorsys
    h, l, s = colorsys.rgb_to_hls(*[x / 255.0 for x in K._rgb(d.get('color') or '#26045B')])
    c = '#%02x%02x%02x' % tuple(int(round(x * 255)) for x in colorsys.hls_to_rgb(h, min(.60, max(.40, l)), min(s, .92)))
    cerca = IP._dist(c, VERDE)
    return IP._mezcla(c, TINTA, .45 if cerca < 60 else .2) if cerca < 95 else c


def _svg_letra(renglones, x, y, fs, st=125, color='#fff', sombra=MAGENTA, alto=.92, aire=-.03, anc='start'):
    """Los renglones con contorno de tinta y su sombra de color; `y` es la base del primero."""
    out, est = [], "font:900 %.1fpx Cartel,LigaEmoji,sans-serif;font-stretch:%s%%;letter-spacing:%sem" % (fs, st, aire)
    for i, t in enumerate(renglones):
        yy, t = y + i * fs * alto, K._e(str(t).upper())
        out.append('<text x="%.1f" y="%.1f" text-anchor="%s" style="%s" fill="%s" stroke="%s" stroke-width="%.1f" stroke-linejoin="round">%s</text>'
                   % (x + fs * .055, yy + fs * .055, anc, est, sombra, sombra, fs * .05, t))
        out.append('<text x="%.1f" y="%.1f" text-anchor="%s" style="%s" fill="%s" stroke="%s" stroke-width="%.1f" stroke-linejoin="round" '
                   'paint-order="stroke">%s</text>' % (x, yy, anc, est, color, TINTA, fs * .10, t))
    return ''.join(out)


def papel(t, x, y, fs, fondo='#fff', giro=0, tope=900, st=118, color=TINTA, anc='start', borde=5):
    """`(svg, caja)`: un papel pegado con texto, centrado en vertical en `y`. Mide lo que mide el texto; si pasa de `tope`, se angosta
    la letra y después se achica."""
    t = str(t).upper()
    for st in (st, 100, 86):
        an = ancho(t, fs, st)
        if an + fs * .8 <= tope:
            break
    else:
        fs *= tope / (an + fs * .8)
        an = ancho(t, fs, st)
    w, h = an + fs * .8, fs * 1.52
    x0 = x if anc == 'start' else x - w if anc == 'end' else x - w / 2
    s = ('<g transform="rotate(%s %.1f %.1f)"><rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s"/><rect x="%.1f" y="%.1f" width="%.1f" '
         'height="%.1f" fill="%s" stroke="%s" stroke-width="%s"/><text x="%.1f" y="%.1f" text-anchor="middle" style="font:900 %.1fpx '
         'Cartel,LigaEmoji,sans-serif;font-stretch:%s%%" fill="%s">%s</text></g>'
         % (giro, x0 + w / 2, y, x0 + 6, y - h / 2 + 6, w, h, TINTA, x0, y - h / 2, w, h, fondo, TINTA, borde, x0 + w / 2, y + fs * .35, fs, st,
            color, K._e(t)))
    return s, (x0, y - h / 2, w, h)


def dragon(puntos, mira, z=None):
    """`(svg, caja de la cabeza)`. El cuello sigue por dentro de la cabeza, así nunca se ve dónde termina."""
    x, y, r = puntos[-1]
    z = z or r * .0155
    p = list(puntos) + [(x + mira * z * 38, y + z * 16, r), (x + mira * z * 84, y + z * 44, r * .96)]
    s = DD.Dragon(p, trazo=10).cuerpo(1 if puntos[-1][0] > puntos[0][0] else -1) + DD.cabeza(x, y, z, mira)
    return s, (x - 20 * z if mira > 0 else x - 292 * z, y - 178 * z, 312 * z, 352 * z)


def _sello(d, sv, x, y, r):
    """El logo del servidor en su redondel; sin logo, su sigla sobre su color."""
    if d.get('logo'):
        i = '<image href="%s" x="%s" y="%s" width="%s" height="%s" preserveAspectRatio="xMidYMid slice"/>' % (d['logo'], -r, -r, 2 * r, 2 * r)
    else:
        fs = min(r * .8, r * 1.6 / max(1, ancho(sv, 1, 100)))
        i = _svg_letra([sv], 0, fs * .35, fs, 100, anc='middle', aire=0)
    return ('<g transform="translate(%s %s)"><circle cx="8" cy="8" r="%s" fill="%s"/><clipPath id="sello"><circle r="%s"/></clipPath>'
            '<circle r="%s" fill="%s"/><g clip-path="url(#sello)">%s</g><circle r="%s" fill="none" stroke="#fff" stroke-width="8"/>'
            '<circle r="%s" fill="none" stroke="%s" stroke-width="6"/></g>' % (x, y, r + 8, TINTA, r, r, TINTA, i, r + 2, r + 8, TINTA))


def _micros(x, y, z=1.0):
    """🎤 Los dos micrófonos cruzados."""
    p = 'stroke="%s" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"' % TINTA
    m = ('<path d="M-26,-4 H26 L16,130 Q0,140 -16,130Z" fill="%s" %s/><circle cy="-48" r="54" fill="%s" %s/><path d="M-44,-74 L26,-4 M-24,-94 '
         'L44,-20 M44,-74 L-26,-4 M24,-94 L-44,-20" stroke="%s" stroke-width="6"/><rect x="-37" y="-14" width="74" height="21" rx="8" fill="%s" %s/>'
         % (VERDE, p, PAPEL, p, TINTA, MAGENTA, p))
    return ('<g transform="translate(%s %s) scale(%s)">' % (x, y, z)
            + ''.join('<g transform="translate(%d 0) rotate(%d) scale(.95)">%s</g>' % (s * 26, s * 34, m) for s in (1, -1)) + '</g>')


def _escena(sv, w, h):
    """La escena del servidor hecha puntos de tinta. Uno que no tiene la suya no lleva la de otro: una luz y su textura."""
    p = IP.escena(sv)
    if p and os.path.basename(p) == str(sv).lower() + '.jpg':
        return IP.puntos(p, w // 2, h // 2, celda=11, gama=.40)
    from PIL import Image, ImageChops
    f = Image.radial_gradient('L').resize((900, 900)).crop((120, 0, 900, 780))
    f = ImageChops.invert(ImageChops.blend(f, Image.linear_gradient('L').resize(f.size), .45))
    b = io.BytesIO()
    f.save(b, 'PNG')
    b.name = 'luz'
    k = ('luz', w, h)
    if k not in _CACHE:
        _CACHE[k] = IP.puntos(b, w // 2, h // 2, celda=11, gama=.55)
    return _CACHE[k]


_CACHE = {}


def _marco(sv, d, w, h, y0, oscuro=.80):
    """El cartel: el color del servidor, su escena en trama, la sombra de abajo y el borde de tinta. Esquinas rectas."""
    return ('<rect x="5" y="%d" width="%d" height="%d" fill="%s"/><image href="%s" x="5" y="%d" width="%d" height="%d" preserveAspectRatio="none"/>'
            '<linearGradient id="os" x1="0" y1="0" x2="0" y2="1"><stop offset=".2" stop-color="%s" stop-opacity="0"/><stop offset="1" stop-color="%s" '
            'stop-opacity="%s"/></linearGradient><rect x="5" y="%d" width="%d" height="%d" fill="url(#os)" stroke="%s" stroke-width="10"/>'
            % (y0, w - 10, h - y0 - 5, color_de(d), _escena(sv, w, h - y0), y0, w - 10, h - y0 - 5, TINTA, TINTA, oscuro, y0, w - 10, h - y0 - 5, TINTA))


def _hoja(w, h, svg, encima='', css=''):
    return ('<!doctype html><html><head><meta charset="utf-8"><style>%s%s*{box-sizing:border-box;margin:0}body{background:transparent}'
            '#c{position:relative;width:%dpx;height:%dpx;overflow:hidden}#c>svg{display:block;position:absolute;inset:0}%s</style></head><body>'
            '<div id="c"><svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">%s</svg>%s</div></body></html>'
            % (K._fuentes(), IP._fuentes(), w, h, css, w, h, w, h, svg, encima))


# ── el afiche ────────────────────────────────────────────────────────────────────────────────────────────────────────
_DIAS = ('LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO', 'DOMINGO')
_CON_HORA = re.compile(r'\d{1,2}\s*(?::\d{2})?\s*(?:am|pm|hs|h\b)|\d{1,2}:\d{2}', re.I)
_ES_FECHA = re.compile(r'\b(hoy|ma[ñn]ana|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|enero|febrero|marzo|abril|mayo|junio|julio'
                       r'|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\b|\b\d{1,2}/\d{1,2}\b', re.I)


_NEXOS = frozenset('a al ante antes cada con cuando de del desde donde después despues e el en hasta la las lo los luego o para por que se si sin un una y'.split())


def limpio(t, tope=30):
    """Un campo del anuncio para un papel: sin adornos ni emojis, y cortado en una palabra entera. Pura."""
    s = unicodedata.normalize('NFKC', str(t or '')).replace('🆚', ' VS ')
    s = ''.join(c for c in s if unicodedata.category(c) not in ('So', 'Sk', 'Cf', 'Cn', 'Co', 'Mn', 'Me', 'Cc') and ord(c) < 0x1F000)
    s = re.sub(r'\s+', ' ', re.sub(r'[*_~`|#>"“”]+', ' ', s)).strip(' -–—.,:;')
    s = s[1:-1].strip() if re.match(r'^\([^()]*\)$', s) else s
    if len(s) > tope:                                    # donde se corta no puede quedar colgando un «antes de las»
        p = s[:tope + 1].split(' ')[:-1] if ' ' in s[:tope + 1] else [s[:tope]]
        k = max([i for i, x in enumerate(p) if i and x.lower().strip('.,') in _NEXOS] or [0])
        p = p[:k] if k and len(p) - k <= 2 else p
        while len(p) > 1 and p[-1].lower().strip('.,') in _NEXOS:
            p.pop()
        s = ' '.join(p).strip(' -–—.,:;(')
    return s


def _hora_utc(a):
    """«16:30 (UTC-5)» en UTC: la hora con su desfase escrito, el día en que se publicó o el siguiente. `None` si no dice las dos. Pura."""
    m = re.search(r'(\d{1,2})[:.](\d{2})\s*(am|pm)?\s*\(?\s*(?:UTC|GMT)\s*([+-]\d{1,2})', str(a.get('horario') or '').replace('−', '-'), re.I)
    if not m:
        return None
    try:
        p = dt.datetime.fromisoformat(str(a.get('cuando') or '').replace('Z', '+00:00')).replace(tzinfo=None)
        h = int(m.group(1)) % 12 + (12 if m.group(3).lower() == 'pm' else 0) if m.group(3) else int(m.group(1))
        off = dt.timedelta(hours=int(m.group(4)))
        t = (p + off).replace(hour=h, minute=int(m.group(2)), second=0, microsecond=0) - off
    except ValueError:
        return None
    return t if t >= p - dt.timedelta(hours=1) else t + dt.timedelta(days=1)


def datos_afiche(a, d, ahora=None):
    """`{nombre, dia, hora, modalidad, cupos}` de un anuncio, como van en el afiche; lo que no se sabe queda en ''.

    🕐 LA HORA VA EN HORA DEL ESTE Y LO DICE («4:56 PM ET»). «EN 1 HORA» es la hora relativa del momento del anuncio: el afiche se pide
    después y ya no es cierta, así que se calcula. Una hora escrita de la que no se sabe la zona («9 PM») va como se escribió, sin ET."""
    try:
        import cuando as C
        t = C.momento(a)
        t = dt.datetime.fromisoformat(t.replace('Z', '+00:00')) if t else _hora_utc(a)
    except Exception:                                    # noqa: BLE001
        t = None
    crudo = limpio(re.sub(r'<t:\d+(?::\w)?>', ' ', str(a.get('horario') or '')), 34)
    if t:
        e = K._et(t)
        dia, hora = '%s %d' % (_DIAS[e.weekday()], e.day), e.strftime('%I:%M %p').lstrip('0') + ' ET'
    else:
        f = re.sub(r'<t:\d+(?::\w)?>', ' ', str(a.get('fecha') or ''))
        dia = limpio(f, 22) if _ES_FECHA.search(f) else ''
        n = re.match(r'\s*(\d{1,2})/(\d{1,2})/(?:20)?(\d{2})\s*$', f)
        if n:                                            # «29/11/26» se lee mejor como «DOMINGO 29»
            try:
                e = dt.date(2000 + int(n.group(3)), int(n.group(2)), int(n.group(1)))
                dia = '%s %d' % (_DIAS[e.weekday()], e.day)
            except ValueError:
                pass
        if not dia:                                      # sin fecha escrita: es para hoy si se publicó hoy, y si no, no se dice
            try:
                p = dt.datetime.fromisoformat(str(a.get('cuando') or '').replace('Z', '+00:00'))
                dia = 'HOY' if K._et(p).date() == K._et(ahora or dt.datetime.now(dt.timezone.utc)).date() else ''
            except ValueError:
                pass
        # «cuando se llenen los cupos» dice algo; «D' one» o «en 4», no
        hora = '' if re.match(r'horario', crudo, re.I) else crudo if _CON_HORA.search(crudo) or len(re.findall(r'[^\W\d_]{3,}', crudo)) >= 2 else ''
    cupos = str(a.get('cupo_total') or '') or limpio(a.get('cupos_texto'), 40)
    m = re.search(r'\d{1,3}(?:\s*/\s*\d{1,3})*', cupos)
    cupos = 'CUPOS ILIMITADOS' if re.search('ilimitad', cupos, re.I) else re.sub(r'^0/', '', re.sub(r'\s', '', m.group(0))) + ' CUPOS' if m else ''
    nombre = IP.evento_visible(re.sub(r'[_*~`#>]+', ' ', a.get('nombre') or ''), '')
    nombre = re.sub(r'\s*\(([^()]*)\)\s*$', lambda m: '' if _ES_FECHA.search(m.group(1)) else m.group(0), nombre)     # el día va en su tira
    return {'nombre': nombre or 'Evento de %s' % d['nombre'], 'dia': dia.upper(), 'hora': hora.upper(),
            'modalidad': limpio(a.get('modalidad'), 26).upper(), 'cupos': cupos}


GRATIS = 'GRATIS, DESDE TU CELULAR O PC'


def armar_afiche(a, sv, d, ahora=None):
    """Lo que lleva el afiche y dónde: `(D, piezas)`. Sin dibujar, para que `revisar()` lo mida."""
    D = datos_afiche(a, d, ahora)
    P = []                                               # (qué es, svg, caja)
    y = 1022                                             # se arma de abajo hacia arriba: al nombre le queda todo lo demás
    P.append(('gratis', _svg_letra([GRATIS], 56, y, 37, 125, sombra=TINTA), (56, y - 27, ancho(GRATIS, 37, 125, -.03), 27)))
    y -= 72
    chicos = [x for x in (D['modalidad'], D['cupos']) if x]
    if chicos:
        x = 58
        for i, t in enumerate(chicos):
            s, c = papel(t, x, y, 31, fondo=VERDE, tope=1016 - x if i else 600, borde=5)
            P.append(('chico', s, c))
            x = c[0] + c[2] + 22
        y -= 86
    else:
        y -= 14
    tiras = [x for x in ((D['dia'], AMARILLO, -1), (D['hora'], '#fff', 1)) if x[0]]
    x = 58
    for i, (t, f, g) in enumerate(tiras):
        resto = 1016 - x if i == len(tiras) - 1 else 500
        s, c = papel(t, x, y, 50, fondo=f, giro=g, tope=resto, borde=6)
        P.append(('tira', s, c))
        x = c[0] + c[2] + 34
    abajo = y - 74 if tiras else y + 30
    arriba = 408
    solo = ajustar(D['nombre'], 968, abajo - arriba, 178, 5)
    con = ajustar(D['nombre'], 764, abajo - arriba, 178, 5)
    micros = con[1] * con[2] >= solo[1] * solo[2] * .88 and abajo - arriba > 300
    r, fs, st = con if micros else solo
    alto = fs * (.70 + (len(r) - 1) * .92)
    y0 = abajo - alto                                    # apoyado sobre las tiras
    if y0 - arriba > 70:
        y0 -= (y0 - arriba) * .42
    P.append(('nombre', _svg_letra(r, 56, y0 + fs * .70, fs, st, sombra=IP.color_sombra(color_de(d))),
              (56, y0, max(ancho(x, fs, st, -.03) for x in r) + fs * .1, alto + fs * .06)))
    if micros:
        P.append(('micros', _micros(950, max(566, min(y0 + alto / 2, abajo - 120)), .94), None))
    return D, P


def afiche(a, sv, d, ahora=None):
    """El afiche cuadrado (1080) de un anuncio."""
    _D, P = armar_afiche(a, sv, d, ahora)
    dr, _c = dragon(_DRAGON_AFICHE, 1)
    ul = '<image href="%s" x="930" y="970" width="92" height="75"/>' % IP._C['ul'] if IP._fuentes() else ''
    return _hoja(1080, 1080, _marco(sv, d, 1080, 1080, 86) + dr + _sello(d, sv, 890, 268, 112) + ''.join(p[1] for p in P) + ul)


_DRAGON_AFICHE = [(-80, 590, 52), (-22, 424, 55), (70, 268, 57), (204, 180, 57), (340, 178, 57)]


# ── la llave: qué batalla lleva a cuál ───────────────────────────────────────────────────────────────────────────────
def _clave(n):
    s = unicodedata.normalize('NFKD', str(n or '')).casefold()
    return ''.join(c for c in s if c.isalnum())


def es_final(r):
    return str(r or '').upper().replace(' ', '') in ('FINAL', 'GRANFINAL')


def es_tercero(r):
    return bool(re.search(r'\b(TERCER|3ER|3RO|BRONCE)\b|3°|3º', str(r or '').upper()))


def rondas_de(bats):
    """`([(ronda, [(lados, ganador)])], tercer puesto o None, campeón o None)`, en el orden en que aparecen. Pura."""
    orden, por = [], {}
    for r, comps, gan in bats:
        if r not in por:
            orden.append(r)
            por[r] = []
        por[r].append((list(comps or []), gan))
    ter = next((r for r in orden if es_tercero(r)), None) if any(es_final(r) for r in orden) else None
    camp = next((por[r][-1][1] for r in reversed(orden) if es_final(r) and por[r][-1][1]), None)
    return [(r, por[r]) for r in orden if r != ter], (ter, por[ter]) if ter else None, camp


def separar(R):
    """Dos rondas escritas con el mismo nombre, en dos columnas: si quienes ganan en una ronda se cruzan otra vez adentro de esa misma
    ronda, ahí hay dos (HADES, 27/12/2026: los octavos venían como «Cuartos» y las líneas salían de la batalla de antes). La última se
    queda con el nombre y la de antes es la «Primera ronda». Un todos contra todos no se toca: ahí vuelven también los que perdieron. Pura."""
    out = []
    for r, bats in R:
        antes = []
        while not es_final(r):
            corte = next((i for i, (lados, _g) in enumerate(bats) if i and lados
                          and {_clave(x) for x in lados} <= {_clave(g) for _l, g in bats[:i] if g}), 0)
            gan = [_clave(g) for _l, g in bats[:corte] if g]
            van = [_clave(x) for lados, _g in bats[corte:] for x in lados]
            if not corte or len(set(van)) < len(van) or not set(van) <= set(gan) or len(van) < .75 * len(gan):
                break
            antes.append(bats[:corte])
            bats = bats[corte:]
        out += [(('Primera ronda' if not out and not i else r), b) for i, b in enumerate(antes)] + [(r, bats)]
    return out


def enlaces(cur, sig):
    """`{i: (j, lado)}`: a qué batalla de la ronda siguiente llega quien ganó la `i`, buscándolo por su nombre.

    ⚠️ NO POR EL LUGAR: medido en las llaves de la T1, en 3 de cada 10 batallas el que pasó no está en la que tocaba por orden, y la línea
    uniría a dos que no se cruzaron. Un nombre escrito distinto en la otra ronda («Shisui» y «SHUSUI») vale si es casi igual; si queda
    uno solo sin encontrar y un solo lugar libre, es ése. Si no se sabe, no hay línea. Pura."""
    lugar = {}
    for j, (lados, _g) in enumerate(sig):
        for k, x in enumerate(lados):
            lugar.setdefault(_clave(x) or str(x), (j, k))
    libres, out, falta = dict(lugar), {}, []
    for i, (_l, g) in enumerate(cur):
        c = _clave(g) or str(g or '')
        if g and c in libres:
            out[i] = libres.pop(c)
        else:
            falta.append((i, c if g else ''))
    resto = []
    for i, c in falta:
        parecido = difflib.get_close_matches(c, libres, 1, .72) if len(c) > 3 else []
        if parecido:
            out[i] = libres.pop(parecido[0])
        else:
            resto.append(i)
    if len(resto) == 1 and len(libres) == 1:
        out[resto[0]] = list(libres.values())[0]
    return out


def ordenar(R):
    """Las rondas con sus batallas en el orden del cuadro (las dos que alimentan a una van juntas), y los enlaces de cada una. Pura."""
    R = [(r, list(b)) for r, b in R]
    for c in range(len(R) - 2, -1, -1):
        cur, sig = R[c][1], R[c + 1][1]
        en = enlaces(cur, sig)
        orden = sorted(range(len(cur)), key=lambda i: (en[i][0], en[i][1]) if i in en else (i * len(sig) // max(1, len(cur)), 9))
        R[c] = (R[c][0], [cur[i] for i in orden])
    return R, [enlaces(R[c][1], R[c + 1][1]) for c in range(len(R) - 1)]


# ── la llave: las cajas ──────────────────────────────────────────────────────────────────────────────────────────────
_BANDERA = re.compile('[\U0001F1E6-\U0001F1FF]{2}')
_JUNTA = re.compile(r'(\s*,\s*|\s+[&+/]\s+)')


def fila(lado, w, fs, tope=112):
    """Un lado en su fila: `{'r': [renglones], 'fs', 'st', 'h'}`. De un equipo, cada uno con su bandera; si no entra en un renglón se
    angosta la letra, después baja un poco y después se parte. Pura."""
    partes = [p for p in _JUNTA.split(re.sub(r'\s+', ' ', str(lado or '')).strip()) if p]
    solo = len(partes) == 1
    # cada pieza es una palabra que no se parte: (html, texto para medir, lleva bandera)
    piezas = []
    for i in range(0, len(partes), 2):
        sep = partes[i + 1].strip() if i + 1 < len(partes) else ''
        n = partes[i]
        con = bool(_BANDERA.search(n))
        t = re.sub(r'\s+', ' ', _BANDERA.sub(' ', n)).strip()
        ht = K._nombre(n)
        img = ht[ht.index(' <img'):] if ' <img class="fl"' in ht else ''
        ps = t.split(' ') if t else ['']
        coma = sep if sep == ',' else ''
        for k, p in enumerate(ps):
            ult = k == len(ps) - 1
            piezas.append((K._e(p) + (img if ult else '') + (coma if ult else ''), p + (coma if ult else ''), con and ult and bool(img)))
        if sep and sep != ',':
            piezas.append((K._e(sep), sep, False))
    util = w - 2 * fs * .46

    def medir(ps, f, st):
        return ancho(' '.join(p[1] for p in ps), f, st, -.01) + sum(1.42 * f for p in ps if p[2])

    def envolver(f, st, n):
        out = [[]]
        for p in piezas:
            if out[-1] and medir(out[-1] + [p], f, st) > util:
                out.append([])
            out[-1].append(p)
        return out if len(out) <= n and all(medir(r, f, st) <= util for r in out) else None
    planes = [(1, 1), (.9, 1), (.8, 1), (.8, 2), (.7, 1), (.7, 3), (.6, 3), (.56, 6)] if solo else \
        [(1, 1), (.88, 1), (.84, 2), (.76, 3), (.68, 4), (.6, 7)]
    for z, n in planes:
        for st in (tope, 100, 90, 80, 72):
            if st <= tope:
                r = envolver(fs * z, st, n)
                if r:
                    break
        if r:
            break
    else:                                                # ni así: un renglón que se corta con puntos
        z, st, r = .56, 62, [piezas]
    f = fs * z
    return {'r': [' '.join(p[0] for p in x) for x in r], 'fs': f, 'st': st, 'h': fs * 1.5 if len(r) == 1 else len(r) * f * 1.14 + fs * .46}


def _pisan(a, b, m=0):
    return a[0] < b[0] + b[2] + m and b[0] < a[0] + a[2] + m and a[1] < b[1] + b[3] + m and b[1] < a[1] + a[3] + m


AIRE, ROT = 44, 24                                       # entre columnas, y el tamaño del rótulo de cada ronda
ALTO_ROT = ROT * 1.5 + 8


def _tamanos(R, w, fs):
    """Las filas de cada batalla: `[[(filas, alto)]]`."""
    n = sum(len(b) for _r, b in R)
    out = []
    for c, (r, bs) in enumerate(R):
        f = fs * (1.12 if es_final(r) and c == len(R) - 1 and n > 1 else 1)
        out.append([(lambda fl: (fl, sum(x['h'] for x in fl)))([fila(x, w, f) for x in lados] or [fila('Por definirse', w, f)]) for lados, _g in bs])
    return out


def _alturas(R, en, T, gap):
    """La altura de cada caja: la ronda con más batallas manda, y las demás van al medio de las que las alimentan.
    `gap` es el aire mínimo entre las de cada ronda. `[[y]]`."""
    m = max(range(len(R)), key=lambda c: (len(R[c][1]), -c))
    Y = [None] * len(R)

    def poner(c, centros):
        ys, y = [], -1e9
        for (_f, h), ce in zip(T[c], centros):
            y = max(y, ce - h / 2)
            ys.append(y)
            y += h + gap[c]
        Y[c] = ys
    total = sum(h for _f, h in T[m]) + gap[m] * (len(T[m]) - 1)
    g = gap[m] + max(0, 520 - total) / float(max(1, len(T[m]) - 1))
    y, ce = 0.0, []
    for _f, h in T[m]:
        ce.append(y + h / 2)
        y += h + g
    poner(m, ce)
    centro = lambda c, i: Y[c][i] + T[c][i][1] / 2       # noqa: E731
    for c in range(m + 1, len(R)):
        ce = []
        for j in range(len(R[c][1])):
            de = [centro(c - 1, i) for i, (jj, _k) in en[c - 1].items() if jj == j]
            a = len(R[c - 1][1])
            pr = [centro(c - 1, min(a - 1, int((j + q) * a / len(R[c][1])))) for q in (0, .999)]
            ce.append(sum(de) / len(de) if de else sum(pr) / 2)
        poner(c, ce)
    for c in range(m - 1, -1, -1):
        ce = []
        for i in range(len(R[c][1])):
            j = en[c][i][0] if i in en[c] else min(len(R[c + 1][1]) - 1, i * len(R[c + 1][1]) // len(R[c][1]))
            ce.append(centro(c + 1, j))
        poner(c, ce)
    return Y


def acomodar(R, en, W, camp=None):
    """Dónde va cada caja: `{'cajas': [{c, i, x, y, w, h, filas}], 'rot': [(texto, x, y)], 'w', 'fs', 'alto', 'x': [...]}`.

    📱 LAS RONDAS DE ADELANTE SE METEN EN EL HUECO DE LAS ANTERIORES: con cuatro rondas en fila, cada columna mide 250 px y en un celular
    los nombres no se leen. Desde la tercera, entre dos batallas de la ronda anterior queda lugar para la siguiente, así que la columna
    corre sólo media caja y todas quedan un 40 % más anchas. Si no hay hueco, primero se separan un poco las batallas, y si ni así, la
    columna va aparte, como siempre."""
    n = len(R)
    corre, mas = [0] + [1 if c < 2 or n < 4 else .5 for c in range(1, n)], [0] * n
    for _vuelta in range(2 * n):
        w = (W - 80 - AIRE * corre.count(1)) / float(1 + sum(corre))
        w = min(w, 560)
        fs = max(25.0, min(44.0, w / 9.4))
        X = [40.0]
        for c in range(1, n):
            X.append(X[-1] + (w + AIRE if corre[c] == 1 else w * corre[c]))
        T = _tamanos(R, w, fs)
        Y = _alturas(R, en, T, [max(20, fs * .62, m) for m in mas])
        # el rótulo de una ronda va encima de su primera caja; y todo empieza en 0
        cajas = [{'c': c, 'i': i, 'x': X[c], 'y': Y[c][i], 'w': w, 'h': T[c][i][1], 'filas': T[c][i][0]} for c in range(n) for i in range(len(R[c][1]))]
        z = min(b['y'] for b in cajas) - ALTO_ROT
        for b in cajas:
            b['y'] -= z
        rot = [(R[c][0], X[c], min(b['y'] for b in cajas if b['c'] == c) - ALTO_ROT) for c in range(n)]
        choca = None
        for c in range(2, n):
            if corre[c] == 1:
                continue
            mios = [(b['x'], b['y'], b['w'], b['h']) for b in cajas if b['c'] == c] + [(X[c], rot[c][2], w, ALTO_ROT)]
            if c == n - 1 and es_final(R[c][0]):
                mios.append(_papel_campeon([b for b in cajas if b['c'] == c][-1], camp)[1])
            if any(_pisan(a, (b['x'], b['y'], b['w'], b['h']), 9) for a in mios for b in cajas if b['c'] < c):
                choca = c
                break
        if choca is None:
            break
        if not mas[choca - 1] and len(R[choca][1]) < len(R[choca - 1][1]) <= 8:
            mas[choca - 1] = max(h for _f, h in T[choca]) + ALTO_ROT + 26 + (88 if choca == n - 1 else 0)
        else:
            corre[choca], mas[choca - 1] = 1, 0
    return {'cajas': cajas, 'rot': rot, 'w': w, 'fs': fs, 'x': X, 'corre': corre, 'alto': max(b['y'] + b['h'] for b in cajas)}


def _grilla(R, W, k=0):
    """Una sola ronda (o las previas, de a tres): las batallas en columnas, sin líneas."""
    bs = R[0][1]
    k = k or (1 if len(bs) < 2 else 2 if len(bs) < 17 else 3)
    w = min(620, (W - 80 - AIRE * (k - 1)) / float(k))
    fs = max(25.0, min(46.0, w / 9.4))
    T, por = _tamanos(R, w, fs)[0], -(-len(bs) // k)
    cajas, x0, alto = [], 40 if k > 1 else (W - w) / 2, 0
    for col in range(k):
        y = ALTO_ROT
        for i in range(col * por, min(len(bs), (col + 1) * por)):
            cajas.append({'c': 0, 'i': i, 'x': x0 + col * (w + AIRE), 'y': y, 'w': w, 'h': T[i][1], 'filas': T[i][0]})
            y += T[i][1] + 26
        alto = max(alto, y - 26)
    return {'cajas': cajas, 'rot': [(R[0][0], x0, 0)], 'w': w, 'fs': fs, 'x': [x0], 'corre': [0], 'alto': alto}


def _papel_campeon(fin, camp):
    """El papel de debajo de la final, `(svg, caja)`: alineado a la derecha de su caja, donde no hay otra ronda."""
    varios = camp and _JUNTA.search(str(camp))
    return papel(('Campeones' if varios else 'Campeón') if camp else 'Falta la final', fin['x'] + fin['w'], fin['y'] + fin['h'] + 44,
                 min(38, fin['w'] / 9.0) if camp else min(30, fin['w'] / 11.5), fondo=AMARILLO if camp else '#fff', giro=-2, anc='end', borde=6)


def armar_llave(titulo, bats, sv, d):
    """Todo lo de la llave con su lugar, sin dibujar: lo que lee `llave()` y lo que mide `revisar()`."""
    R, ter, camp = rondas_de(bats)
    R = separar([(r, b) for r, b in R if b]) or [('Por definirse', [([], None)])]
    # 🚪 los filtros: menos batallas que la ronda que sigue, así que no arman cuadro. Van arriba, a lo ancho, y el cuadro queda más grande
    previas = []
    while len(R) > 2 and len(R[0][1]) < len(R[1][1]):
        previas.append(R.pop(0))
    R, en = ordenar(R)
    n = len(R)
    W = 1200 if n < 6 else 1200 + 170 * (n - 5)
    A = acomodar(R, en, W, camp) if n > 1 else _grilla(R, W)
    t = limpio(titulo, 60)
    if not t or re.match(r'\(?sin t[ií]tulo', t, re.I):
        t = d['nombre']
    tl = ajustar(t, W - 92, 150, 92, 2)
    y_tit = 322
    arriba = y_tit + tl[1] * (.70 + (len(tl[0]) - 1) * .92) + 34          # donde empieza el cuadro
    pr = []
    for q in previas:
        g = _grilla([q], W, 3)
        for b in g['cajas']:
            b['y'] += arriba
            b['lados'], b['g'] = q[1][b['i']]
        pr.append({'rot': (q[0], g['x'][0], arriba), 'cajas': g['cajas']})
        arriba += g['alto'] + 40
    M = {'W': W, 'R': R, 'en': en, 'A': A, 'titulo': tl, 'y_tit': y_tit, 'camp': camp, 'extra': [], 'copa': None, 'campeon': None, 'ter': None, 'previas': pr}
    fin = next((b for b in A['cajas'] if b['c'] == n - 1), None) if es_final(R[-1][0]) else None
    if fin:
        # la última batalla de la final (si hay ida y vuelta) es la que tiene al campeón
        fin = [b for b in A['cajas'] if b['c'] == n - 1][-1]
        z = min(.95, fin['w'] * .5 / 230 if A['corre'][-1] == .5 else .95, (fin['w'] - 118) / 222.0)       # al lado del rótulo
        M['copa'] = [fin['x'] + fin['w'] - 118 * z, fin['y'] - 114 * z, z]
        cx, cy, _z = M['copa']
        techo = cy - 100 * z
        if any(_pisan((cx - 104 * z, cy - 98 * z, 208 * z, 196 * z), (b['x'], b['y'], b['w'], b['h'])) for b in A['cajas']):
            M['copa'] = None                             # varias finales, una debajo de la otra: la copa taparía a la de arriba
        elif techo < 0:                                    # la copa no entra entre el título y la final: baja todo el cuadro
            for b in A['cajas']:
                b['y'] -= techo
            A['rot'] = [(r, x, y - techo) for r, x, y in A['rot']]
            A['alto'] -= techo
            M['copa'][1] -= techo
        M['fin'] = fin
        M['campeon'] = True
    if ter:
        f = max(24.0, A['fs'] * .9)
        fl = [[fila(x, A['w'], f) for x in lados] for lados, _g in ter[1]]
        hs = [sum(q['h'] for q in x) for x in fl]
        tapan = [(b['x'], b['y'], b['w'], b['h']) for b in A['cajas']]
        x, y = A['x'][-1], fin['y'] + fin['h'] + 84 + ALTO_ROT
        # debajo de la final, en el primer hueco donde entra entero
        while any(_pisan((x, y - ALTO_ROT, A['w'], sum(hs) + ALTO_ROT + 20 * (len(hs) - 1)), q, 16) for q in tapan):
            y += 8
        M['ter'] = {'rot': (ter[0], x, y - ALTO_ROT), 'cajas': []}
        for (lados, g), q, h in zip(ter[1], fl, hs):
            M['ter']['cajas'].append({'x': x, 'y': y, 'w': A['w'], 'h': h, 'filas': q, 'lados': lados, 'g': g})
            y += h + 20
        A['alto'] = max(A['alto'], y - 20)
    if fin:
        A['alto'] = max(A['alto'], fin['y'] + fin['h'] + 78)
    # a su lugar en la hoja
    for b in A['cajas'] + (M['ter']['cajas'] if M['ter'] else []):
        b['y'] += arriba
    A['rot'] = [(r, x, y + arriba) for r, x, y in A['rot']]
    if M['ter']:
        r, x, y = M['ter']['rot']
        M['ter']['rot'] = (r, x, y + arriba)
    if M['copa']:
        M['copa'][1] += arriba
    if fin:
        M['campeon'] = _papel_campeon(fin, camp)
    M['H'] = int(math.ceil(arriba + A['alto'] + 128))
    return M


def _todas(M):
    """Todas las cajas: las del cuadro, las del tercer puesto y las previas."""
    return M['A']['cajas'] + [b for t in ([M['ter']] if M['ter'] else []) + M['previas'] for b in t['cajas']]


def pasaron(lados, gan):
    """Qué lados pasaron: el ganador; y si de un grupo pasaron dos o más («Presagio, Agustín51k»), cada uno. Pura."""
    if not gan:
        return set()
    g = {i for i, x in enumerate(lados) if str(x) == str(gan)}
    if g:
        return g
    de = {_clave(x) or str(x) for x in [str(gan)] + _JUNTA.split(str(gan))[::2]}
    return {i for i, x in enumerate(lados) if (_clave(x) or str(x)) in de}


def _caja_html(b, lados, gan, campeon=False):
    """Una batalla: las tiras, la de quien pasó en blanco (la del campeón, en amarillo). Si todavía no se sabe quién pasó, nadie va apagado."""
    out, pasan = [], pasaron(lados, gan)
    for i, f in enumerate(b['filas']):
        g = i in pasan
        out.append('<div class="l%s%s%s" style="height:%.1fpx;font-size:%.1fpx;font-stretch:%s%%;padding:0 %.1fpx">%s</div>'
                   % (' g' if g else '', ' camp' if g and campeon else '', '' if pasan else ' falta', f['h'], f['fs'], f['st'], b['w'] / 9.4 * .4,
                      ''.join('<span>%s</span>' % r for r in f['r'])))
    return '<div class="bat" style="left:%.1fpx;top:%.1fpx;width:%.1fpx">%s</div>' % (b['x'], b['y'], b['w'], ''.join(out))


_CSS_LLAVE = """
.bat{position:absolute;outline:5px solid %s;box-shadow:9px 9px 0 3px %s}
.l{font-family:Cartel,LigaEmoji,sans-serif;font-weight:900;letter-spacing:-.01em;text-transform:uppercase;line-height:1.14;background:%s;color:%s;
display:flex;flex-direction:column;justify-content:center;overflow:hidden}
.l+.l{border-top:4px solid %s}
.l span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-top:.04em}
.l.falta{color:#fff}.l.g{background:#fff;color:%s}.l.camp{background:%s}
.fl{height:.78em;width:auto;vertical-align:-.03em;margin-left:.16em;outline:2px solid %s}
""" % (TINTA, TINTA, PERDIO, LETRA_PERDIO, TINTA, TINTA, AMARILLO, TINTA)


def _lineas(M):
    """Las líneas de cada ganador a su batalla siguiente: blancas, con borde de tinta para que se lean sobre cualquier color."""
    A, ds = M['A'], []
    por = {(b['c'], b['i']): b for b in A['cajas']}
    for c, en in enumerate(M['en']):
        for i, (j, _k) in sorted(en.items()):
            a, b = por[(c, i)], por[(c + 1, j)]
            ya, yb = a['y'] + a['h'] / 2, b['y'] + b['h'] / 2
            if A['corre'][c + 1] == 1:
                xm = b['x'] - AIRE / 2
                ds.append('M%.1f,%.1f H%.1f V%.1f H%.1f' % (a['x'] + a['w'], ya, xm, yb, b['x']))
            else:                                        # la siguiente está metida en el hueco: baja (o sube) derecho
                x = a['x'] + a['w'] - 24
                ds.append('M%.1f,%.1f V%.1f' % (x, a['y'] + a['h'] if ya < yb else a['y'], b['y'] if ya < yb else b['y'] + b['h']))
    p = ' '.join(ds)
    return ''.join('<path d="%s" fill="none" stroke="%s" stroke-width="%d" stroke-linejoin="miter"/>' % (p, col, g)
                   for col, g in ((TINTA, 17), ('#fff', 8))) if ds else ''


def _dragon_llave(W):
    return [(x + W - 1200, y, r) for x, y, r in ((1300, 300, 44), (1236, 196, 50), (1150, 140, 54), (1054, 130, 55), (972, 160, 55))]


def llave(titulo, bats, sv, d):
    """La llave como cuadro. `bats` = `[(ronda, [lados], ganador)]`, una por batalla (lo que da `escuchar.resolver()`)."""
    M = armar_llave(titulo, bats, sv, d)
    W, H, A, R, n = M['W'], M['H'], M['A'], M['R'], len(M['R'])
    s = [_marco(sv, d, W, H, 86), _lineas(M), dragon(_dragon_llave(W), -1)[0], _sello(d, sv, 112, 196, 62)]
    s.append(papel(d['nombre'], 206, 172, 33, giro=-1, tope=W - 700)[0])
    s.append(papel('La llave', 206, 232, 27, fondo=AMARILLO, giro=1)[0])
    r, fs, st = M['titulo']
    s.append(_svg_letra(r, 42, M['y_tit'] + fs * .70, fs, st, sombra=IP.color_sombra(color_de(d))))
    rot = [papel(limpio(t, 34) or str(t), x, y + ROT * .75, ROT, fondo=PAPEL, tope=A['w'] if 0 < i < n else 520, borde=4)[0]
           for i, (t, x, y) in enumerate(A['rot'] + ([M['ter']['rot']] if M['ter'] else []) + [q['rot'] for q in M['previas']])]
    ht = [_caja_html(b, R[b['c']][1][b['i']][0], R[b['c']][1][b['i']][1], bool(M.get('fin') is b and M['camp'])) for b in A['cajas']]
    ht += [_caja_html(b, b['lados'], b['g']) for b in _todas(M) if 'lados' in b]
    enc = ''.join(rot)
    if M['copa']:
        enc += DD.copa(M['copa'][0], M['copa'][1], 0, M['copa'][2])
    if M['campeon']:
        enc += M['campeon'][0]
    ul = '<image href="%s" x="40" y="%d" width="76" height="62"/>' % (IP._C['ul'], H - 88) if IP._fuentes() else ''
    s.append(ul + _svg_letra(['underlegends.pages.dev'], 136, H - 46, 27, 112, sombra=TINTA, aire=0))
    encima = ''.join(ht) + '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">%s</svg>' % (W, H, W, H, enc)
    return _hoja(W, H, ''.join(s), encima, _CSS_LLAVE)


# ── lo que no puede pasar ────────────────────────────────────────────────────────────────────────────────────────────
def revisar_llave(M):
    """Lo que está mal en una llave armada: dos cajas que se pisan, algo afuera, el dragón o la copa sobre un texto, una letra que no se
    lee en el celular. Pura."""
    A, mal = M['A'], []
    cs = [(b['x'], b['y'], b['w'], b['h']) for b in _todas(M)]
    for i, a in enumerate(cs):
        if a[0] < 20 or a[0] + a[2] > M['W'] - 20 or a[1] + a[3] > M['H'] - 90:
            mal.append('una caja se sale')
        mal += ['dos cajas se pisan' for b in cs[i + 1:] if _pisan(a, b)]
    r, fs, st = M['titulo']
    tit = (42, M['y_tit'], max(ancho(x, fs, st, -.03) for x in r), fs * (.7 + (len(r) - 1) * .92))
    if tit[0] + tit[2] > M['W'] - 30:
        mal.append('el título se sale')
    cab = dragon(_dragon_llave(M['W']), -1)[1]
    if _pisan(cab, tit) or any(_pisan(cab, c) for c in cs):
        mal.append('el dragón tapa un texto')
    if any(_pisan(tit, c) for c in cs):
        mal.append('el título pisa el cuadro')
    if M['copa']:
        x, y, z = M['copa']
        copa = (x - 104 * z, y - 98 * z, 208 * z, 196 * z)
        if any(_pisan(copa, c) for c in cs) or _pisan(copa, tit):
            mal.append('la copa tapa algo')
    if M['campeon'] and any(_pisan(M['campeon'][1], c) for c in cs):
        mal.append('el papel del campeón tapa algo')
    return mal


def revisar_afiche(P):
    """Lo que está mal en un afiche armado: dos textos que se pisan, algo afuera o el dragón encima de un texto. Pura."""
    cs, mal = [(q, c) for q, _s, c in P if c], []
    cab = dragon(_DRAGON_AFICHE, 1)[1]
    for i, (q, a) in enumerate(cs):
        if a[0] < 20 or a[0] + a[2] > 1062 or a[1] + a[3] > 1062:
            mal.append('se sale: ' + q)
        if _pisan(a, cab) or _pisan(a, (770, 148, 240, 240)):
            mal.append('el dragón o el logo tapan: ' + q)
        mal += ['se pisan: %s y %s' % (q, x) for x, b in cs[i + 1:] if _pisan(a, b)]
    return mal


def casos():
    """Los casos del self-check de `bot/kit.py`: `[(qué, está bien)]`. Sin navegador ni red."""
    import json
    d = {'nombre': 'Freestyle For All', 'guild': '1', 'color': '#26045B', 'logo': ''}

    def cuadro(n, por=2, ganador=True, nom='Rapero %d'):
        rs, vivos, bats = {16: 'Dieciseisavos', 8: 'Octavos', 4: 'Cuartos', 2: 'Semifinales', 1: 'Final'}, [nom % i for i in range(n)], []
        q = por
        while len(vivos) > 1:
            gr = [vivos[i:i + q] for i in range(0, len(vivos), q)]
            bats += [(rs.get(len(gr), 'Ronda de %d' % len(vivos)), g, g[0] if ganador or len(gr) > 1 else None) for g in gr]
            vivos, q = [g[0] for g in gr], 2
        return bats
    largo = 'LA GRAN COPA INTERNACIONAL DE LAS PLAZAS MÁS DURAS DEL MUNDO'
    raros = [('🔥 5 VIDAS 🔥', ['A%d' % i for i in range(12)], 'A3'), ('Llave de perdedores', ['B', 'C'], None)]
    armadas = {'4': cuadro(4), '8': cuadro(8), '16': cuadro(16), '32': cuadro(32), 'triples': cuadro(24, 3), 'sin ganador': cuadro(8, 2, False),
               'nombres de 20': cuadro(32, 2, True, 'WWWWWWWWWWWWWWWWWM%02d'), '2 contra 2': cuadro(16, 2, True, 'Ana %d 🇦🇷 & Beto 🇨🇱'),
               'equipos de 5': cuadro(8, 2, True, 'Corvo, Panchok, Masino 🇲🇽, Lord Viruzz, Liberia %d'), 'rondas raras': raros,
               'una ronda': [('Clasificatorias', ['A%d' % i, 'B%d' % i], None) for i in range(23)], 'una batalla': [('Final', ['Ana', 'Beto'], 'Ana')],
               'vacía': []}
    mal = {k: revisar_llave(armar_llave(largo, b, 'FFA', d)) for k, b in armadas.items()}
    try:
        with io.open(os.path.join(os.path.dirname(SCR), 'datos', 'llaves_t1.json'), encoding='utf-8') as f:
            reales = [x for x in json.load(f).values() if isinstance(x, dict) and x.get('rondas')]
    except (OSError, ValueError):
        reales = []
    malas = []
    for x in reales:
        b = [(r.get('r') or '', list(q[0] or []), q[1] or None) for r in x['rondas'] for q in r.get('b') or [] if q and q[0]]
        if revisar_llave(armar_llave(x.get('nombre'), b, x.get('sv') or 'FFA', d)):
            malas.append(x.get('n'))
    a = {'nombre': largo + ' EDICIÓN VERANO', 'horario': 'AL MOMENTO QUÉ HAYA INSCRIPCIONES SUFICIENTES', 'modalidad': 'DUPLAS RANDOM', 'cupo_total': 16,
         'fecha': '25 de diciembre', 'cuando': '2026-12-25T21:21:54'}
    afi = [a, dict(a, nombre='Huzz', modalidad='', cupo_total=None, horario='', fecha=''), dict(a, nombre='SUPERCALIFRAGILISTICOESPIALIDOSO'),
           dict(a, nombre='', horario='en 30')]
    x = enlaces([(['Ana', 'Beto'], 'Ana'), (['Shisui', 'Leo'], 'Shisui'), (['Zoe', 'Max'], None)], [(['SHUSUI', 'Pepe'], None), (['ana 🇨🇱', 'Zoe'], None)])
    return [
        ('🐉 la llave: con 4, 8, 16 y 32 raperos, triples, 2 contra 2, equipos, sin ganador, rondas raras, una sola ronda, un título de 60 y nombres '
         'de 20, nada se pisa ni se sale y el dragón no tapa ningún texto %s' % {k: v for k, v in mal.items() if v}, not any(mal.values())),
        ('🐉 y las %d llaves de la temporada, igual %s' % (len(reales), malas[:8] or ''), not malas),
        ('🐉 las líneas unen a quien pasó con su batalla de verdad (por el nombre, aunque lo hayan escrito distinto), no por el orden',
         x == {0: (1, 0), 1: (0, 0)}),
        ('🐉 dos rondas con el mismo nombre van en dos columnas, y un todos contra todos se queda en una',
         [(r, len(b)) for r, b in separar([('Cuartos', [(['A', 'B'], 'A'), (['C', 'D'], 'C'), (['A', 'C'], 'A')]), ('Final', [(['A', 'Z'], 'A')])])]
         == [('Primera ronda', 2), ('Cuartos', 1), ('Final', 1)]
         and len(separar([('Grupo', [(['A', 'B'], 'A'), (['C', 'D'], 'C'), (['A', 'C'], 'A'), (['B', 'D'], 'B')])])) == 1),
        ('🐉 en blanco va quien pasó: uno, o los dos que pasaron de un grupo; sin ganador, nadie',
         pasaron(['Ana', 'Beto', 'Caro'], 'Beto') == {1} and pasaron(['Ana 🇨🇱', 'Beto', 'Caro'], 'Ana, Caro') == {0, 2}
         and pasaron(['Ana, Beto', 'Caro, Dani'], 'Ana, Beto') == {0} and pasaron(['Ana', 'Beto'], None) == set()),
        ('🐉 el tercer puesto no es una columna del cuadro, y el campeón es el de la final',
         (lambda r: r[2] == 'Ana' and r[1][0] == 'Tercer puesto' and [q[0] for q in r[0]] == ['Semifinales', 'Final'])(rondas_de(
             [('Semifinales', ['Ana', 'B'], 'Ana'), ('Tercer puesto', ['B', 'C'], 'C'), ('Final', ['Ana', 'D'], 'Ana')]))),
        ('🐉 el afiche: con un nombre larguísimo, uno de una palabra, uno de 32 letras o ninguno, y con o sin día, hora, modalidad y cupos, nada se pisa',
         not any(revisar_afiche(armar_afiche(q, 'FFA', d)[1]) for q in afi)),
        ('🐉 el texto del cuadro se lee: 4,5 o más de contraste en cada tira y cada papel',
         K._contraste(LETRA_PERDIO, PERDIO) >= 4.5 and all(K._contraste(TINTA, c) >= 4.5 for c in ('#ffffff', AMARILLO, VERDE, PAPEL))),
    ]
