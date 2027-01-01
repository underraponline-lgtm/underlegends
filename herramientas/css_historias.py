# -*- coding: utf-8 -*-
"""El CSS de la ventana de historias, recortado para la página nueva.

La ventana (`Visor` de abajo.jsx) y lo de adentro (`gruposHistorias` de arriba.jsx) son los de la página de hoy, pero su CSS
vive repartido en estilo.css y vivo.css (775 KB) y la página nueva no los carga. Esto deja en `web/src/nueva/historias.css`
sólo las reglas cuyas clases aparecen en los archivos que la dibujan, con `.hsv` adelante y las animaciones renombradas.

    python herramientas/css_historias.py             escribe
    python herramientas/css_historias.py --comprobar dice si quedó viejo
"""
import io
import os
import re
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

SRC = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'web', 'src')
SALE = os.path.join(SRC, 'nueva', 'historias.css')
PREFIJOS = ('hv-', 'st-', 'hx-', 'h-', 'cfl-', 'mk-')
# las que sólo cambian a una de las de arriba (`li.p1` del podio, `.st-tag.oro`, la corona del campeón, «menos animaciones»). Solas no
# entran: `.oro` o `.vivo` sueltas son de otras páginas. ⚠️ Sin `cfl-hist` los comentarios flotantes ocupaban lugar en vez de flotar: el
# cuerpo se achicaba, el visor los sacaba, volvía a crecer y los ponía de nuevo, y la historia temblaba (Dlx, 30/12/2026)
CAMBIAN = {'p1', 'oro', 'vivo', 'lejos', 'tuyo', 'armando', 'calma', 'es-corona', 'ct-host', 'con-bandera', 'mono',
           'chica', 'mini', 'a', 'b', 'c', 'd', 'd0', 'd1', 'd2', 'tapado'}   # los marcos de las tarjetas (marcos.jsx)
SUELTAS = {'mk', 'st', 'h', 'mas', 'bandera', 'con-esc', 'crew', 'gente', 'orbe', 'largo', 'grande', 'ini', 'on', 'ahora', 'sube', 'baja', 'hecho', 'carga', 'dos', 'izq', 'der', 'app', 'noche'}
# lo que dibujan las piezas de adentro: caras, tarjetas, botones, comentarios, el voto y la ventana de video
PIEZAS = ('piezas.jsx', 'escudo.jsx', 'video.jsx', 'quiengana.jsx', 'flotantes.jsx', 'medio.jsx', 'fondo_propio.jsx')


def lee(n):
    with io.open(os.path.join(SRC, n), encoding='utf-8') as f:
        return f.read()


def clases():
    cl = set(SUELTAS)
    for n in PIEZAS:
        for m in re.finditer(r'(?:className|cls)=(?:"([^"]+)"|\{([^}]+)\})', lee(n)):
            t = m.group(1) or ' '.join(re.findall(r"'([^']*)'", m.group(2)))
            cl.update(re.findall(r'[a-zA-Z][\w-]*', t))
    return cl


def bloques(t):
    """(cabeza, cuerpo) de cada regla de primer nivel"""
    i, n = 0, len(t)
    while i < n:
        a = t.find('{', i)
        if a < 0:
            return
        k, j = 1, a + 1
        while j < n and k:
            k += {'{': 1, '}': -1}.get(t[j], 0)
            j += 1
        yield t[i:a].split(';')[-1].strip(), t[a + 1:j - 1].strip()
        i = j


def parte(sel):
    r, k, a = [], 0, ''
    for c in sel:
        k += {'(': 1, ')': -1}.get(c, 0)
        if c == ',' and not k:
            r.append(a.strip())
            a = ''
        else:
            a += c
    return r + [a.strip()]


def armar():
    cl = clases()

    def sirve(s):
        c = re.findall(r'\.([a-zA-Z][\w-]*)', re.sub(r':(?:not|has|is|where)\([^()]*\)', '', s))
        # las que no nombran clases (`*`, `img`, `button`) son la base de la página: van también, sin peso
        if not c:
            return bool(re.match(r'(\*|[a-z][\w]*)(?![\w-]*\()', s)) and not s.startswith(('html', 'body', 'from', 'to'))
        return all(x in cl or x.startswith(PREFIJOS) or (x in CAMBIAN and any(y.startswith(PREFIJOS) for y in c)) for x in c)

    def pone(s):
        # `.app`, `.noche` y `.calma` son la caja misma
        if '.' not in s:
            return ':where(.hsv) ' + s
        return '.hsv' + s if re.match(r'\.(app|noche|calma)\b', s) else '.hsv ' + s

    def reglas(t, mouse=False):
        sale = []
        for cab, cu in bloques(t):
            if cab.startswith(('@media', '@supports', '@container')):
                # dentro de un «reduced-motion» no hace falta: ahí el :hover sólo quita
                d = reglas(cu, mouse or 'hover' in cab or 'reduced-motion' in cab)
                if d:
                    sale.append(cab + '{' + ''.join(d) + '}')
            elif cab.startswith('@'):
                continue
            else:
                s = [pone(x) for x in parte(cab) if sirve(x)]
                cu = '{' + re.sub(r'\s+', ' ', cu) + '}'
                # en el celular el :hover se queda pegado después de tocar: suelto, sólo para quien tiene mouse
                h = [] if mouse else [x for x in s if ':hover' in x]
                s = [x for x in s if x not in h]
                if h:
                    sale.append('@media (hover: hover) and (pointer: fine){' + ','.join(h) + cu + '}')
                if s:
                    sale.append(','.join(s) + cu)
        return sale

    t = re.sub(r'/\*.*?\*/', '', lee('estilo.css') + '\n' + lee('vivo.css'), flags=re.S)
    r = reglas(t)
    todo = '\n'.join(r)
    kf = {}
    for cab, cu in bloques(t):
        m = re.match(r'@keyframes\s+([\w-]+)', cab)
        if m and re.search(r'animation[^;}]*\b' + re.escape(m.group(1)) + r'\b', todo):
            kf[m.group(1)] = re.sub(r'\s+', ' ', cu)
    for k in sorted(kf, key=len, reverse=True):
        todo = re.sub(r'(animation(?:-name)?:[^;}]*?)(?<![\w-])' + re.escape(k) + r'(?![\w-])', lambda m, k=k: m.group(1) + 'hsv-' + k, todo)
    todo += '\n' + '\n'.join('@keyframes hsv-%s{%s}' % (k, v) for k, v in kf.items())
    # cinco clases: `.hsv.app:not(.solo-og):not(.solo-marco)` tiene cuatro y dejaba una pantalla vacía bajo el pie
    todo += '\n.hsv.hsv.hsv.hsv.app{display:contents}'
    # el aumento de las pantallas anchas (1,1 · 1,2 · 1,35) también mira el alto: con 880 px a 1,2 quedaban 733 y la del campeón se cortaba
    for ancho, tramos in ((1440, ((860, 1),)), (1680, ((940, 1.1), (860, 1))), (2200, ((1056, 1.2), (940, 1.1), (860, 1)))):
        for alto, z in tramos:
            todo += '\n@media (min-width: %dpx) and (max-height: %.2fpx){.hsv.app{zoom:%s}}' % (ancho, alto - .02, z)
    # en el celular se pasa tocando los costados, como en la maqueta
    todo += '\n@media (max-width: 599px){.hsv.hsv .hv-fl{display:none}}'
    return '/* sale de herramientas/css_historias.py: no se edita a mano */\n' + todo + '\n'


if __name__ == '__main__':
    x = armar()
    if '--comprobar' in sys.argv:
        with io.open(SALE, encoding='utf-8') as f:
            ok = f.read().replace('\r\n', '\n') == x
        print('✅ historias.css está al día' if ok else '❌ historias.css quedó viejo: corre herramientas/css_historias.py')
        sys.exit(0 if ok else 1)
    with io.open(SALE, 'w', encoding='utf-8', newline='\n') as f:
        f.write(x)
    print(len(x), 'letras,', x.count('{'), 'reglas')
