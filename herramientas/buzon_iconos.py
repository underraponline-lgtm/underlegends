# -*- coding: utf-8 -*-
"""🔣 LOS ÍCONOS DE LOS AVISOS DEL BUZÓN QUE NO TIENEN UNA IMAGEN PROPIA (28/11/2026).

    python herramientas/buzon_iconos.py           dibuja los que falten en bot/paginas/discord/buzon/ (los sirve Pages)
    python herramientas/buzon_iconos.py --todos   los vuelve a dibujar todos (si cambia uno, subir `ICONO_V` en
                                                  bot/buzon_vista.js: Discord guarda las imágenes por dirección)
    python herramientas/buzon_iconos.py --auto    el self-check: que cada clase del buzón tenga su ícono en la carpeta

Dlx, 28/11/2026, sobre la imagen al costado de cada aviso del hilo: primero *«que sean relacionadas a lo que sea la
notificación, no que sea un fondo con palabras… es muy repetitivo»* (los cuadritos «TIENDA», «NOTA»… de bot/buzon_img.py
se fueron) y después *«si es que algo no tiene un ícono, que sí aparezca eso»*: cuando un aviso no tiene una imagen de
verdad (tu carta, el afiche, la portada del video, la pieza…), va el ÍCONO de su clase —una corona para el rango, un
ticket para el cupo, una estrella para calificar, play para el video, la llave del cuadro, la llama de la racha, un
escudo para la crew, un sobre para un pedido—.

🎨 EN EL ESTILO DE LOS ÍCONOS DEL STAFF DE DRA (`herramientas/dra_staff_foros.py`: el cuadrado negro, el degradé magenta
y turquesa con brillo), y los que ya existen ahí se reusan tal cual (`DE_STAFF`). Los nuevos son trazados de Material
Icons (Apache 2.0), dibujados con el mismo `_html_icono()`. Van a 160 px: en Discord una miniatura se ve de ~80.
"""
import io
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, SCR)
import dra_staff_foros as ST  # noqa: E402

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:                                         # noqa: BLE001
    pass

SALIDA = os.path.join(BASE, 'bot', 'paginas', 'discord', 'buzon')
LADO = 160
#: los que ya están dibujados en los íconos del staff de DRA: `clave del buzón: ícono del staff`
DE_STAFF = {'calificar': 'estrella', 'cupo': 'tickets', 'crew': 'moderacion', 'pedido': 'transcripciones', 'fondo': 'arte'}
#: los nuevos (trazados de Material Icons, viewBox 24)
SVG = {
    'rango': 'M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z',
    'tarjeta': ('M12 12.25c1.24 0 2.25-1.01 2.25-2.25S13.24 7.75 12 7.75 9.75 8.76 9.75 10s1.01 2.25 2.25 2.25zm4.5 4c0-1.5-3-2.25-4.5'
                '-2.25s-4.5.75-4.5 2.25V17h9v-.75zM19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5'
                'V5h14v14z'),
    'video': 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z',
    'llave': 'M22 11V3h-7v3H9V3H2v8h7V8h2v10h4v3h7v-8h-7v3h-2V8h2v3z',
    'racha': ('M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 '
              '3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 '
              '1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8z'),
    'regalo': ('M20 6h-2.18c.11-.31.18-.65.18-1 0-1.66-1.34-3-3-3-1.05 0-1.96.54-2.5 1.35l-.5.67-.5-.68C10.96 2.54 10.05 2 9 2 7.34 2 '
               '6 3.34 6 5c0 .35.07.69.18 1H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm'
               '-5-2c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zM9 4c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm11 15H4v-2h'
               '16v2zm0-5H4V8h5.08L7 10.83 8.62 12 11 8.76l1-1.36 1 1.36L15.38 12 17 10.83 14.92 8H20v6z'),
    'tienda': ('M18 6h-2c0-2.21-1.79-4-4-4S8 3.79 8 6H6c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-6-2c1.1 0 '
               '2 .9 2 2h-4c0-1.1.9-2 2-2zm6 16H6V8h2v2c0 .55.45 1 1 1s1-.45 1-1V8h4v2c0 .55.45 1 1 1s1-.45 1-1V8h2v12z'),
    'libre': 'M7 2v11h3v9l7-12h-4l4-8z',
    'pase': ('M17 10.43V2H7v8.43c0 .35.18.68.49.86l4.18 2.51-.99 2.34-3.41.29 2.59 2.24L9.07 22 12 20.23 14.93 22l-.78-3.33 2.59-2.24'
             '-3.41-.29-.99-2.34 4.18-2.51c.3-.18.48-.5.48-.86zm-4 1.8l-1 .6-1-.6V3h2v9.23z'),
}
TODOS = sorted(set(DE_STAFF) | set(SVG))


def _chico(png):
    from PIL import Image
    im = Image.open(io.BytesIO(png)).convert('RGBA').resize((LADO, LADO), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, 'PNG', optimize=True)
    return b.getvalue()


def dibujar(todos=False):
    os.makedirs(SALIDA, exist_ok=True)
    faltan = [k for k in TODOS if todos or not os.path.exists(os.path.join(SALIDA, k + '.png'))]
    for k in [k for k in faltan if k in DE_STAFF]:
        io.open(os.path.join(SALIDA, k + '.png'), 'wb').write(_chico(io.open(os.path.join(ST.ICONOS_DIR, DE_STAFF[k] + '.png'), 'rb').read()))
    nuevos = [k for k in faltan if k in SVG]
    if nuevos:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            b = p.chromium.launch()
            pg = b.new_page(viewport={'width': 340, 'height': 340})
            for k in nuevos:
                pg.set_content(ST._html_icono(SVG[k]))
                io.open(os.path.join(SALIDA, k + '.png'), 'wb').write(_chico(pg.locator('#i').screenshot(omit_background=True)))
            b.close()
    print('íconos del buzón: %d dibujados en %s' % (len(faltan), os.path.relpath(SALIDA, BASE)))


def _auto():
    import re
    js = io.open(os.path.join(BASE, 'bot', 'buzon_vista.js'), encoding='utf-8').read()
    m = re.search(r'export const ICONOS = \{(.*?)\};', js, re.S)
    usados = set(re.findall(r"'([a-z]+)'", m.group(1))) if m else set()
    mal = []

    def ok(c, que):
        print(('  ✓ ' if c else '  ✗ ') + que)
        if not c:
            mal.append(que)

    ok(bool(usados) and usados <= set(TODOS), 'cada ícono que nombra bot/buzon_vista.js (`ICONOS`) se sabe dibujar', )
    ok(all(os.path.exists(os.path.join(SALIDA, k + '.png')) for k in usados), 'y está en bot/paginas/discord/buzon/ (lo sirve Pages)')
    ok(all(os.path.exists(os.path.join(ST.ICONOS_DIR, v + '.png')) for v in DE_STAFF.values()), 'los que se reusan del staff de DRA existen')
    ok(not set(DE_STAFF) & set(SVG), 'ninguno está en los dos lados')
    print('\ntodo bien' if not mal else '\n%d mal' % len(mal))
    return not mal


if __name__ == '__main__':
    if '--auto' in sys.argv:
        sys.exit(0 if _auto() else 1)
    dibujar('--todos' in sys.argv)
