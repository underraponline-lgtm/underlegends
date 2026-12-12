# -*- coding: utf-8 -*-
"""🎨 LOS BANNERS DEL BUZÓN (09/12/2026): el de arriba de cada hilo cambia según el aviso, el servidor y el día.

    python bot/buzon_banners.py --vista [carpeta]   los dibuja todos en la carpeta, con una hoja para mirarlos
    python bot/buzon_banners.py --publicar          los dibuja, sube a R2 los que faltan y escribe bot/buzon_banners.js
    python bot/buzon_banners.py --auto              el self-check, sin red ni navegador

🔑 Dlx, 09/12/2026: *«sé que este banner te gusta, pero usar siempre el mismo aburre también»*. Hasta ese día todos los
hilos llevaban el mismo: «TU BUZÓN · AVISOS», negro con las líneas magenta y verdes (bot/buzon_img.py, `avisos`).

CÓMO CAMBIA (lo elige `bannerDe()` de bot/buzon_vista.js):
- POR AVISO: si el hilo trae algo fuerte —te piden la revancha, tu cabeza tiene precio, te retaron…— el banner es de eso
  (`TEMAS`), con varias versiones.
- POR SERVIDOR: si no, el de la escena del servidor donde está el hilo (`GENERALES`): el de FFA no es el de Snake Rap.
- POR DÍA Y POR PERSONA: entre las versiones, una distinta cada día: nadie ve la misma dos veces seguidas.

LAS ESCENAS SON NUESTRAS: las de los avisos de evento (`bot/eventos_fondos/`) y las de los VS (`bot/vs_fondos/`). Las cinco
diagramaciones (`cine`, `eco`, `corte`, `sello`, `muro`) llevan el UL BLANCO, siempre.

⚠️ SE DIBUJAN UNA VEZ, NO POR MENSAJE, y van a R2 con su huella en el nombre (Discord guarda lo que bajó de una URL).
⚠️ `bot/buzon_banners.js` LO ESCRIBE `--publicar`, DESPUÉS DE SUBIR: nunca se nombra una imagen que no está.
"""
import hashlib
import html
import io
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (BASE, SCR):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

JS = os.path.join(SCR, 'buzon_banners.js')
ANCHO, ALTO = 1500, 600
#: la escena: el archivo (de `bot/`) y el acento que se lee encima de ella
ESCENAS = {
    'acad': ('eventos_fondos/acad.jpg', '#F2B84B'), 'ceu': ('eventos_fondos/ceu.jpg', '#4FA8FF'),
    'ch': ('eventos_fondos/ch.jpg', '#FFB000'), 'chz': ('eventos_fondos/chz.jpg', '#A6E22E'),
    'ddf': ('eventos_fondos/ddf.jpg', '#9B7BFF'), 'dds': ('eventos_fondos/dds.jpg', '#FF2E7E'),
    'dra': ('eventos_fondos/dra.jpg', '#5B8CFF'), 'dw': ('eventos_fondos/dw.jpg', '#3DDC55'),
    'fds': ('eventos_fondos/fds.jpg', '#B266FF'), 'ffa': ('eventos_fondos/ffa.jpg', '#E04BFF'),
    'ffs': ('eventos_fondos/ffs.jpg', '#8E9BFF'), 'frz': ('eventos_fondos/frz.jpg', '#2FE6CF'),
    'fvs': ('eventos_fondos/fvs.jpg', '#E6ECF2'), 'lkr': ('eventos_fondos/lkr.jpg', '#2F9BFF'),
    'sgr': ('eventos_fondos/sgr.jpg', '#C4FF65'), 'sr': ('eventos_fondos/sr.jpg', '#FF7A1A'),
    'ufluc': ('eventos_fondos/ufluc.jpg', '#FF2FA0'), 'urbf': ('eventos_fondos/urbf.jpg', '#FFA53A'),
    'wof': ('eventos_fondos/wof.jpg', '#FF3B30'),
    'vs-acad': ('vs_fondos/acad.jpg', '#FFC933'), 'vs-ch': ('vs_fondos/ch.jpg', '#FFD24A'),
    'vs-ddf': ('vs_fondos/ddf.jpg', '#A98BFF'), 'vs-dds': ('vs_fondos/dds.jpg', '#FF2E7E'),
    'vs-dra': ('vs_fondos/dra.jpg', '#4C86FF'), 'vs-fds': ('vs_fondos/fds.jpg', '#B98BFF'),
    'vs-ffa': ('vs_fondos/ffa.jpg', '#F04BE0'), 'vs-ffs': ('vs_fondos/ffs.jpg', '#A6ABFF'),
    'vs-frz': ('vs_fondos/frz.jpg', '#1FE5C0'), 'vs-lkr': ('vs_fondos/lkr.jpg', '#3C9BFF'),
    'vs-sr': ('vs_fondos/sr.jpg', '#FF6A1A'), 'vs-urbf': ('vs_fondos/urbf.jpg', '#FF7A2E'),
    'li-sol': ('vs_fondos/ligas/fmh-albiceleste.jpg', '#8FD0FF'), 'li-andes': ('vs_fondos/ligas/fmh-andes.jpg', '#5AA0FF'),
    'li-selva': ('vs_fondos/ligas/fmh-carimex.jpg', '#2FE08A'), 'li-arena': ('vs_fondos/ligas/fmh-espana.jpg', '#FF4B3A'),
    'li-plaza': ('vs_fondos/ligas/fmh-tricolor.jpg', '#FFC24A'), 'li-under': ('vs_fondos/ligas/fmh-under.jpg', '#FF6A1A'),
}
#: 🎯 los de un aviso fuerte: `tema: [(diagramación, escena, línea chica, 'arriba|abajo'), …]`, una por versión
TEMAS = {
    'revancha': [('cine', 'vs-ffa', 'Alguien quiere otra', 'Te piden la|revancha'),
                 ('sello', 'vs-ch', 'Hay una cuenta pendiente', 'Quieren|la revancha'),
                 ('corte', 'vs-dds', 'Esto no se terminó', 'Ronda|dos')],
    'crew': [('cine', 'ffa', 'Tu gente te espera', 'Tu crew|te reclama'),
             ('muro', 'vs-urbf', 'Falta uno en la esquina', 'Haces falta')],
    'cabeza': [('sello', 'wof', 'Hay Puntos por ganarte', 'Tu cabeza|tiene precio'),
               ('cine', 'vs-sr', 'Te andan buscando', 'Cuidado|contigo'),
               ('corte', 'urbf', 'Hay recompensa por ti', 'Te quieren|cazar')],
    'caza': [('cine', 'li-arena', 'La recompensa es tuya', 'Cabeza|cobrada'),
             ('corte', 'vs-acad', 'Cobraste lo prometido', 'Cazador|de la Liga')],
    'libre': [('corte', 'vs-dra', 'Alguien te quiere enfrente', 'Te|retaron'),
              ('sello', 'li-under', 'Responde cuando quieras', 'Te buscan|en la tarima')],
    'busco': [('cine', 'vs-fds', 'La tarima está lista', 'Rival|encontrado')],
    'nostalgia': [('cine', 'vs-ffs', 'Una batalla tuya de antes', '¿Te|acuerdas?'),
                  ('muro', 'sgr', 'Del archivo de la Liga', 'Dale play')],
    'tuvideo': [('corte', 'ffs', 'Tu batalla ya está subida', 'Dale|play'),
                ('cine', 'sgr', 'Ya se puede ver', 'Sales|en video')],
    'drops': [('cine', 'li-selva', 'Tienes algo sin abrir', 'Ábrelo|ya'),
              ('sello', 'vs-lkr', 'Te está esperando', 'Drop|sin abrir')],
    'pase': [('cine', 'vs-acad', 'Tu Pase de rapero', 'Sigue|subiendo'),
             ('corte', 'li-plaza', 'Hay premio en tu Pase', 'Nivel|nuevo')],
    'carta': [('cine', 'fvs', 'Novedades de tu carta', 'Mírate|ahora'),
              ('corte', 'vs-frz', 'Algo cambió en tu perfil', 'Tu carta|se mueve')],
    'nota': [('cine', 'dds', 'Tu voto cuenta', '¿Qué tal|estuvo?')],
    'plaza': [('cine', 'ch', 'Una plaza que sigues', 'Hay fecha|en la plaza')],
    'mision': [('sello', 'chz', 'Esta semana tienes una presa', 'Sal a|cazar')],
    # 🏁 tu resultado de cada evento, 📊 tu semana en la Liga y 🎤 mañana hay un evento a tu hora (12/12/2026)
    'resultado': [('cine', 'vs-frz', 'Ya está la llave', 'Así te|fue'),
                  ('corte', 'li-arena', 'Lo que hiciste en la tarima', 'Tu|resultado')],
    'semana': [('cine', 'li-sol', 'Lo que hiciste estos días', 'Tu|semana'),
               ('sello', 'vs-urbf', 'Resumen de la Liga', 'Tu semana|en la Liga')],
    'tuhora': [('cine', 'vs-dra', 'Mañana, a tu hora', 'Hay evento|mañana'),
               ('corte', 'ffa', 'La tarima te espera', '¿Vuelves|a competir?')],
}
#: 🌎 los de siempre, uno o más por servidor (la escena es la suya): `sv: [(diagramación, línea chica, 'arriba|abajo'[, escena])]`
GENERALES = {
    'dra': [('cine', 'Tu buzón de la Liga', 'Novedades|para ti'), ('corte', 'Sólo lo ves tú', 'Esto es|tuyo', 'vs-dra'),
            ('muro', 'Tu buzón de la Liga', 'Míralo', 'li-andes'), ('sello', 'Llegó algo nuevo', 'Tienes|novedades', 'li-sol')],
    'ffa': [('cine', 'Tu buzón de la Liga', 'Mira lo que|te espera'), ('corte', 'Sólo lo ves tú', 'Llegó|algo', 'vs-ffa'),
            ('muro', 'Tu buzón de la Liga', 'Es para ti'), ('sello', 'Llegó algo nuevo', 'Novedades|para ti', 'vs-fds')],
    'acad': [('cine', 'Tu buzón de la Liga', 'Toma|nota')],
    'ceu': [('cine', 'Tu buzón de la Liga', 'Llegó|a puerto')],
    'ch': [('corte', 'Tu buzón de la Liga', 'Suena|tu nombre')],
    'chz': [('cine', 'Tu buzón de la Liga', 'Te toca|mover')],
    'ddf': [('muro', 'Tu buzón de la Liga', 'Es para ti')],
    'dds': [('corte', 'Tu buzón de la Liga', 'Pasa|adelante')],
    'dw': [('sello', 'Tu buzón de la Liga', 'Sólo|para ti')],
    'fds': [('cine', 'Tu buzón de la Liga', 'Detrás|de escena')],
    'ffs': [('cine', 'Tu buzón de la Liga', 'Al|aire')],
    'frz': [('corte', 'Tu buzón de la Liga', 'Recién|salido')],
    'fvs': [('cine', 'Tu buzón de la Liga', 'Esto es|tuyo')],
    'lkr': [('cine', 'Tu buzón de la Liga', 'Algo|te llama')],
    'sgr': [('cine', 'Tu buzón de la Liga', 'Novedades|en el estudio')],
    'sr': [('sello', 'Tu buzón de la Liga', 'Te llegó|algo')],
    'ufluc': [('corte', 'Tu buzón de la Liga', 'Es para|ti')],
    'urbf': [('cine', 'Tu buzón de la Liga', 'Directo|de la calle')],
    'wof': [('cine', 'Tu buzón de la Liga', 'Mensaje|para ti')],
}
DIAGRAMAS = ('cine', 'eco', 'corte', 'sello', 'muro')


def todos():
    """`{clave: (diagramación, escena, chica, titular)}`: `t-<tema>-<n>` y `g-<sv>-<n>`."""
    out = {}
    for t, xs in TEMAS.items():
        for i, x in enumerate(xs):
            out['t-%s-%d' % (t, i)] = x
    for sv, xs in GENERALES.items():
        for i, x in enumerate(xs):
            out['g-%s-%d' % (sv, i)] = (x[0], x[3] if len(x) > 3 else sv, x[1], x[2])
    return out


def _e(s):
    return html.escape(str(s or ''), quote=True)


def _b64(ruta, tipo):
    import base64
    with open(ruta, 'rb') as f:
        return 'data:%s;base64,%s' % (tipo, base64.b64encode(f.read()).decode())


_CACHE = {}


def _fuentes():
    if 'f' not in _CACHE:
        car = os.path.join(BASE, 'bot', 'paginas', 'inicio', 'f')
        _CACHE['f'] = ''.join(
            "@font-face{font-family:'%s';font-weight:%s;%ssrc:url(%s) format('woff2')}" % (n, w, ex, _b64(os.path.join(car, a), 'font/woff2'))
            for n, w, ex, a in (('Cartel', '100 900', 'font-stretch:62% 125%;', 'archivo-latin-wdth-normal.woff2'),
                                ('Anton', '400', '', 'anton-latin-400-normal.woff2'),
                                ('Barlow', '700', '', 'barlow-condensed-latin-700-normal.woff2')))
        _CACHE['logo'] = _b64(os.path.join(BASE, 'bot', 'paginas', 'ul-blanco.png'), 'image/png')
    return _CACHE['f'], _CACHE['logo']


def html_banner(dia, escena, chica, titular):
    """El HTML de un banner (1500×600). `titular`: `'arriba|abajo'` (o uno solo)."""
    arch, ac = ESCENAS[escena]
    fuentes, logo = _fuentes()
    fondo = _b64(os.path.join(SCR, arch), 'image/jpeg')
    a, _, b = titular.partition('|')
    lineas = [x for x in (a, b) if x]
    css = """*{box-sizing:border-box;margin:0;padding:0}body{background:#050507}
#c{position:relative;width:%(w)dpx;height:%(h)dpx;overflow:hidden;background:#050507;color:#fff;text-transform:uppercase}
.esc{position:absolute;inset:0;background:url(%(bg)s) center/cover no-repeat}
.velo{position:absolute;inset:0}
.logo{position:absolute;height:96px;width:auto;z-index:6;filter:drop-shadow(0 4px 14px rgba(0,0,0,.8))}
.marca{position:absolute;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.1em;z-index:6;text-shadow:0 2px 12px #000}
.ch{font:700 44px/1 Barlow,sans-serif;letter-spacing:.13em;white-space:nowrap}
.l{display:block;width:max-content;white-space:nowrap}
[data-fit]{white-space:nowrap}
""" % {'w': ANCHO, 'h': ALTO, 'bg': fondo}
    li = lambda cls='': ''.join('<span class="l l%d">%s</span>' % (i, _e(x)) for i, x in enumerate(lineas))  # noqa: E731
    img = '<img class="logo" src="%s" alt="">' % logo
    if dia == 'cine':
        css += """.velo{background:linear-gradient(90deg,rgba(4,4,8,.92) 0%%,rgba(4,4,8,.66) 32%%,rgba(4,4,8,0) 66%%,rgba(4,4,8,.2) 100%%),linear-gradient(0deg,rgba(4,4,8,.45),transparent 40%%)}
.ch{position:absolute;left:84px;top:48px;color:%(c)s;display:flex;align-items:center;gap:24px}.ch:before{content:'';width:76px;height:9px;background:%(c)s}
.h{position:absolute;left:78px;bottom:34px;font:400 182px/1.2 Anton,sans-serif;text-shadow:0 6px 34px rgba(0,0,0,.75)}
.l1{color:%(c)s}.logo{right:66px;top:56px;height:116px}.marca{right:66px;bottom:58px}
""" % {'c': ac}
        cuerpo = ('<div class="esc"></div><div class="velo"></div><div class="ch">%s</div><div class="h" data-fit="1000">%s</div>%s'
                  '<div class="marca">Under Legends</div>') % (_e(chica), li(), img)
    elif dia == 'corte':
        css += """.esc{left:560px}.velo{left:560px;background:linear-gradient(90deg,rgba(4,4,8,.35),rgba(4,4,8,.05) 60%%,rgba(4,4,8,.5))}
.raya{position:absolute;top:0;bottom:0;left:0;clip-path:polygon(0 0,100%% 0,calc(100%% - 200px) 100%%,0 100%%)}
.r1{width:1060px;background:#050507}.r2{width:1032px;background:#fff}.r3{width:1004px;background:%(c)s}
.r3:after{content:'';position:absolute;inset:0;background:radial-gradient(circle,rgba(0,0,0,.2) 0 5px,transparent 5.6px) 0 0/24px 24px;-webkit-mask:linear-gradient(105deg,transparent 45%%,#000);mask:linear-gradient(105deg,transparent 45%%,#000)}
.ch{position:absolute;left:76px;top:50px;color:#050507;z-index:5;background:none}
.h{position:absolute;left:70px;bottom:30px;font:400 186px/1.2 Anton,sans-serif;color:#050507;z-index:5}
.l1{margin-left:0}.logo{right:60px;bottom:52px;height:128px}.marca{right:60px;top:60px}
""" % {'c': ac}
        cuerpo = ('<div class="esc"></div><div class="velo"></div><i class="raya r1"></i><i class="raya r2"></i><i class="raya r3"></i>'
                  '<div class="ch">%s</div><div class="h" data-fit="715">%s</div>%s<div class="marca">Under Legends</div>') % (_e(chica), li(), img)
    elif dia == 'sello':
        cinta = ' ✶ '.join(['Under Legends', 'Liga Global'] * 9)
        css += """.velo{background:radial-gradient(ellipse at center,rgba(4,4,8,.1),rgba(4,4,8,.5))}
.cinta{position:absolute;left:-60px;width:1640px;padding:13px 0;font:800 26px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.08em;white-space:nowrap;background:%(c)s;color:#050507;z-index:2;box-shadow:0 8px 30px rgba(0,0,0,.6)}
.c1{top:34px;transform:rotate(-3deg)}.c2{bottom:30px;transform:rotate(-3deg);background:#fff}
.sello{position:absolute;left:46%%;top:50%%;transform:translate(-50%%,-50%%) rotate(-5deg);border:11px solid %(c)s;outline:4px solid %(c)s;outline-offset:9px;padding:20px 70px 14px;min-width:760px;text-align:center;background:rgba(4,4,8,.9);z-index:4;filter:url(#rug)}
.h{font:400 172px/1.17 Anton,sans-serif;color:%(c)s}.h .l{margin:0 auto}.l1{color:#fff}
.ch{color:#fff;font-size:34px;text-align:center;margin-bottom:4px}
.logo{right:54px;top:50%%;transform:translateY(-50%%);height:150px}
""" % {'c': ac}
        cuerpo = ('<svg width="0" height="0" style="position:absolute"><filter id="rug"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="4"/>'
                  '<feDisplacementMap in="SourceGraphic" scale="7"/></filter></svg><div class="esc"></div><div class="velo"></div>'
                  '<div class="cinta c1">%s</div><div class="cinta c2">%s</div><div class="sello"><div class="ch">%s</div><div class="h" data-fit="840">%s</div></div>%s'
                  % (_e(cinta), _e(cinta), _e(chica), li(), img))
    elif dia == 'muro':
        palabra = ' '.join(lineas)
        css += """.velo{background:rgba(4,4,8,.38)}
.filas{position:absolute;left:-160px;top:-70px;width:1900px;transform:rotate(-5deg)}
.f{font:900 146px/1.1 Cartel,sans-serif;font-stretch:125%%;white-space:nowrap;color:transparent;-webkit-text-stroke:2px %(c)s;opacity:.5}
.f:nth-child(even){margin-left:-210px}.f b{font-weight:900}
.f.on{opacity:1;margin-left:0!important;padding-left:250px}.f.on b{color:%(c)s;-webkit-text-stroke:0;text-shadow:0 0 50px rgba(0,0,0,.9)}
.ch{position:absolute;left:64px;bottom:54px;background:#fff;color:#050507;padding:14px 26px 16px;font-size:38px;z-index:5}
.logo{right:60px;bottom:44px;height:118px}
""" % {'c': ac}
        rep = (_e(palabra) + ' · ') * 5
        fila = lambda on: '<div class="f%s">%s%s</div>' % (' on' if on else '', ('<b>%s</b> · ' % _e(palabra)) if on else '', rep)  # noqa: E731
        cuerpo = ('<div class="esc"></div><div class="velo"></div><div class="filas">%s</div><div class="ch">%s</div>%s'
                  % (''.join(fila(i == 2) for i in range(6)), _e(chica), img))
    else:
        raise ValueError(dia)
    return '<!doctype html><html><head><meta charset="utf-8"><style>%s%s</style></head><body><div id="c">%s</div></body></html>' % (fuentes, css, cuerpo)


def dibujar(carpeta, solo=None):
    """Los JPEG en `carpeta`. `{clave: ruta}`."""
    import buzon_img as BI
    import navegador
    navegador.hace_falta()
    from PIL import Image
    from playwright.sync_api import sync_playwright
    os.makedirs(carpeta, exist_ok=True)
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        try:
            for k, x in todos().items():
                if solo and k not in solo:
                    continue
                tmp = BI.foto(html_banner(*x), os.path.join(carpeta, k + '.png'), b)
                ruta = os.path.join(carpeta, k + '.jpg')
                Image.open(tmp).convert('RGB').save(ruta, quality=86, optimize=True, progressive=True)
                os.remove(tmp)
                out[k] = ruta
        finally:
            b.close()
    return out


def hoja(rutas, destino, cols=3):
    from PIL import Image, ImageDraw
    w, h = 620, 248
    ks = sorted(rutas)
    im = Image.new('RGB', (cols * (w + 10), ((len(ks) + cols - 1) // cols) * (h + 26)), '#1b1b20')
    d = ImageDraw.Draw(im)
    for i, k in enumerate(ks):
        x, y = (i % cols) * (w + 10), (i // cols) * (h + 26)
        im.paste(Image.open(rutas[k]).resize((w, h)), (x, y))
        d.text((x + 4, y + h + 5), k, fill='#bbb')
    im.save(destino, quality=84)
    return destino


def escribir_js(urls, ruta=JS):
    temas, gen = {}, {}
    for k in sorted(urls, key=lambda x: (x.rsplit('-', 1)[0], int(x.rsplit('-', 1)[1]))):
        tipo, nom, _n = k.split('-')
        (temas if tipo == 't' else gen).setdefault(nom, []).append(urls[k])
    with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// 🎨 GENERADO por `python bot/buzon_banners.py --publicar` (no se edita a mano): los banners del buzón que YA están en R2.\n'
                '// `TEMAS`, los de un aviso fuerte; `GENERALES`, los de cada servidor. Los elige `bannerDe()` de bot/buzon_vista.js.\n'
                'export const TEMAS = %s;\nexport const GENERALES = %s;\n'
                % (json.dumps(temas, indent=1, sort_keys=True), json.dumps(gen, indent=1, sort_keys=True)))
    return ruta


def publicar():
    import tempfile
    import requests
    import subir_cartas as SC
    s = SC.sesion()
    urls, nuevos = {}, 0
    with tempfile.TemporaryDirectory() as tmp:
        for k, ruta in sorted(dibujar(tmp).items()):
            with open(ruta, 'rb') as f:
                jpg = f.read()
            clave = 'paneles/buzon-ban-%s-%s.jpg' % (k, hashlib.sha1(jpg).hexdigest()[:10])
            url = '%s/%s' % (SC.PUBLICA, clave)
            if requests.head(url, timeout=20).status_code != 200:
                r = s.put('%s/objects/%s' % (SC.API, clave), data=jpg, headers={'Content-Type': 'image/jpeg'}, timeout=60)
                if SC._ok(r, clave) is None:
                    raise SystemExit('🔴 no subió a R2: %s' % clave)
                nuevos += 1
            urls[k] = url
    print('   🎨 %d banners en R2 (%d nuevos) · %s' % (len(urls), nuevos, os.path.basename(escribir_js(urls))))
    print('   ⚠️ falta desplegar el Worker para que los use')
    return 0


def _self_check():
    mal = []
    ts = todos()
    for k, (dia, esc, chica, tit) in ts.items():
        if dia not in DIAGRAMAS or esc not in ESCENAS or not chica or not tit:
            mal.append('%s: diagramación, escena o texto' % k)
        elif not os.path.exists(os.path.join(SCR, ESCENAS[esc][0])):
            mal.append('%s: falta la escena %s' % (k, ESCENAS[esc][0]))
        if any(p in (chica + ' ' + tit).lower().split() for p in ('vos', 'jugar', 'juega', 'jugó')) or '—' in chica + tit:
            mal.append('%s: el texto (de tú, competir y sin rayas)' % k)
    for nom, xs in list(TEMAS.items()) + list(GENERALES.items()):
        if '-' in nom or len({x[:3] for x in xs}) != len(xs):
            mal.append('%s: el nombre lleva guion, o hay dos versiones iguales' % nom)
    print('\n  buzon_banners.py: %d banners, %d temas y %d servidores' % (len(ts), len(TEMAS), len(GENERALES)))
    for x in mal:
        print('   🔴 ' + x)
    print('  %s\n' % ('🔴 %d mal' % len(mal) if mal else 'todo bien'))
    return len(mal)


def main():
    if '--auto' in sys.argv:
        return 1 if _self_check() else 0
    if '--vista' in sys.argv:
        i = sys.argv.index('--vista')
        carpeta = sys.argv[i + 1] if i + 1 < len(sys.argv) and not sys.argv[i + 1].startswith('--') else os.path.join(BASE, '.cache', 'banners')
        solo = set(sys.argv[sys.argv.index('--solo') + 1].split(',')) if '--solo' in sys.argv else None
        rutas = dibujar(carpeta, solo)
        print('   %d banners · %s' % (len(rutas), hoja(rutas, os.path.join(carpeta, '_hoja.jpg'))))
        return 0
    if '--publicar' in sys.argv:
        return publicar()
    print(__doc__)
    return 0


if __name__ == '__main__':
    sys.exit(main())
