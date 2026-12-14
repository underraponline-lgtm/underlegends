# -*- coding: utf-8 -*-
"""🎨 LOS SIETE BANNERS DE LA DINÁMICA DEL DÍA, UNO DISTINTO PARA CADA UNA (14/12/2026).

    python bot/dinamicas_banners.py --vista [carpeta]   los dibuja en la carpeta, con una hoja para mirarlos juntos
    python bot/dinamicas_banners.py --publicar          los dibuja, los sube a R2 y escribe bot/dinamicas_banners.js
    python bot/dinamicas_banners.py --auto              el self-check, sin red ni navegador

🔑 Dlx, 14/12/2026: *«mira todos los banners de la liga… creo que necesitamos variedad, ejemplo los de las dinámicas
necesitan ser muy especiales y diferentes entre uno y el otro»*. Hasta ese día las siete eran LA MISMA plantilla del buzón
(bot/buzon_img.py, `din-*`): negro, letras verdes con eco magenta y las líneas de los costados; sólo cambiaba la palabra.

CADA UNA TIENE SU IDEA, SUS COLORES Y SU DIAGRAMACIÓN (y ninguna repite la de otra):
    lun  Pluma y Versos     EL CUADERNO     papel con renglones y margen rojo, tinta, la escena por un papel rasgado
    mar  Rima con…          LA DIANA        anillos de tiro y la mira, rojo sobre negro
    mié  Completa la barra  EL HUECO        amarillo, trama, la barra cortada con su línea en blanco
    jue  Tema del día       EL ESCENARIO    el foco desde arriba sobre la tarima vacía, ámbar
    vie  Punchline          EL GOLPE        cómic: estallido, líneas de acción y trama, rojo y amarillo
    sáb  Contéstale         CARA A CARA     la pantalla partida en diagonal, dos globos que chocan, VS
    dom  Doble sentido      EL ESPEJO       la palabra y su reflejo invertido, violeta y lima
Las escenas son nuestras (bot/vs_fondos/, bot/eventos_fondos/) y todas llevan el UL BLANCO ([[logo-ul-blanco]]).

⚠️ SE DIBUJAN UNA VEZ, NO POR MENSAJE, y van a R2 con su huella en el nombre (Discord guarda lo que bajó de una URL).
⚠️ `bot/dinamicas_banners.js` LO ESCRIBE `--publicar`, DESPUÉS DE SUBIR. `dinamicaMsg()` (bot/dinamicas.js) lo prefiere
   a la franja vieja del buzón, que queda de respaldo.
"""
import hashlib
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

import buzon_banners as BB  # noqa: E402  (las fuentes, el logo y el b64: un solo lugar)

JS = os.path.join(SCR, 'dinamicas_banners.js')
ANCHO, ALTO = 1500, 500
#: k (el de bot/dinamicas.js `DIAS`) → (día, título, bajada)
DINAMICAS = {
    'pluma': ('Lunes', 'Pluma y Versos', 'Cuatro palabras, una rima'),
    'rima': ('Martes', 'Rima con', 'Una palabra, tu barra'),
    'completa': ('Miércoles', 'Completa la barra', 'La mitad es tuya'),
    'tema': ('Jueves', 'Tema del día', 'Cuatro barras'),
    'punch': ('Viernes', 'Punchline', 'Remata con la palabra'),
    'contesta': ('Sábado', 'Contéstale', 'Como en una batalla'),
    'doble': ('Domingo', 'Doble sentido', 'Una palabra, dos lecturas'),
}


def _esc(ruta):
    return BB._b64(os.path.join(SCR, ruta), 'image/jpeg')


def _base_css():
    return """*{box-sizing:border-box;margin:0;padding:0}body{background:#000}
#c{position:relative;width:%dpx;height:%dpx;overflow:hidden;color:#fff;text-transform:uppercase}
#c>*{position:absolute}.logo{height:92px;z-index:20;filter:drop-shadow(0 4px 14px rgba(0,0,0,.7))}
.din{font:800 22px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.16em;z-index:20}
.grano{inset:0;z-index:19;pointer-events:none;opacity:.16;mix-blend-mode:overlay;background:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='300' height='300' filter='url(%%23n)'/></svg>")}
""" % (ANCHO, ALTO)


def html_de(k):
    """El HTML de un banner. Cada `k` es su propio diseño."""
    dia, titulo, bajada = DINAMICAS[k]
    fuentes, logo = BB._fuentes()
    css, cuerpo = _base_css(), ''
    e = BB._e
    if k == 'pluma':
        css += """#c{background:#F1E9D8}
.esc{right:0;top:0;bottom:0;width:560px;background:url(%(bg)s) center/cover;filter:grayscale(.35) contrast(1.1) brightness(.7) sepia(.35)}
.rasgo{right:470px;top:0;bottom:0;width:150px;background:#F1E9D8;clip-path:polygon(0 0,62%% 0,70%% 6%%,58%% 13%%,74%% 21%%,60%% 30%%,78%% 38%%,62%% 47%%,80%% 55%%,63%% 63%%,77%% 72%%,59%% 80%%,72%% 89%%,60%% 100%%,0 100%%);filter:drop-shadow(8px 0 10px rgba(0,0,0,.45))}
.reng{left:0;top:0;width:1000px;bottom:0;background:repeating-linear-gradient(0deg,transparent 0 47px,rgba(46,96,170,.28) 47px 49px);background-position:0 20px}
.margen{left:118px;top:0;bottom:0;width:3px;background:#D9363E;box-shadow:8px 0 0 rgba(217,54,62,.45)}
.agujeros{left:34px;top:0;bottom:0;width:30px;background:radial-gradient(circle,#C9BFAE 0 11px,transparent 12px) 0 40px/30px 140px repeat-y}
.mancha{border-radius:50%%;background:#13203A}
.m1{left:860px;top:330px;width:70px;height:58px;border-radius:52%% 48%% 60%% 40%%;opacity:.9}.m2{left:935px;top:385px;width:16px;height:16px}.m3{left:822px;top:300px;width:9px;height:9px}
.dia{left:160px;top:44px;font:700 40px/1 Barlow,sans-serif;letter-spacing:.2em;color:#D9363E}
.t{left:152px;top:96px;font:400 150px/.98 Anton,sans-serif;color:#13203A;transform:rotate(-2deg);transform-origin:left;width:760px}
.t span{display:block}.t span+span{color:#2A4C8C;margin-left:60px}
.baj{left:164px;bottom:40px;font:800 30px/1 Cartel,sans-serif;font-stretch:115%%;color:#13203A;letter-spacing:.06em;text-transform:none;font-style:italic}
.baj:before{content:'✎ ';color:#D9363E}
.logo{right:44px;top:36px}.din{right:46px;bottom:40px;color:#F1E9D8;text-shadow:0 2px 10px #000}
""" % {'bg': _esc('vs_fondos/dra.jpg')}
        t1, _, t2 = titulo.partition(' y ')
        cuerpo = ('<div class="esc"></div><div class="reng"></div><div class="agujeros"></div><div class="margen"></div><div class="rasgo"></div>'
                  '<i class="mancha m1"></i><i class="mancha m2"></i><i class="mancha m3"></i>'
                  '<div class="dia">%s</div><div class="t"><span>%s</span><span>y %s</span></div><div class="baj">%s</div>'
                  % (e(dia), e(t1), e(t2), e(bajada.lower().capitalize())))
    elif k == 'rima':
        css += """#c{background:#07070A}
.esc{inset:0;background:url(%(bg)s) center/cover;filter:grayscale(1) contrast(1.3) brightness(.38)}
.tinte{inset:0;background:radial-gradient(circle at 1110px 250px,rgba(255,40,40,.35),transparent 55%%),linear-gradient(90deg,#07070A 30%%,rgba(7,7,10,.2))}
.diana{left:780px;top:20px;width:460px;height:460px}
.t{left:80px;top:100px;font:400 160px/.95 Anton,sans-serif;letter-spacing:.01em}
.t b{display:block;font-weight:400;color:#FF3B30;text-shadow:0 0 40px rgba(255,59,48,.55)}
.dia{left:86px;top:52px;font:700 36px/1 Barlow,sans-serif;letter-spacing:.24em;color:#fff;display:flex;gap:16px;align-items:center}
.dia:before{content:'';width:16px;height:16px;border-radius:50%%;background:#FF3B30;box-shadow:0 0 14px #FF3B30}
.baj{left:86px;bottom:38px;font:800 26px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.14em;color:#FF8A82}
.logo{right:52px;top:40px}.din{right:56px;bottom:40px;color:#fff}
""" % {'bg': _esc('vs_fondos/sr.jpg')}
        an = ''.join('<circle cx="250" cy="250" r="%d" fill="none" stroke="%s" stroke-width="%d" opacity="%.2f"/>'
                     % (r, '#FF3B30' if i % 2 == 0 else '#fff', 10 if i % 2 == 0 else 3, 1 - i * .11) for i, r in enumerate(range(230, 20, -34)))
        diana = ('<svg class="diana" viewBox="0 0 500 500">%s<circle cx="250" cy="250" r="22" fill="#FF3B30"/>'
                 '<path d="M250 0V200M250 300V500M0 250H200M300 250H500" stroke="#fff" stroke-width="3" opacity=".85"/>'
                 '<circle cx="250" cy="250" r="8" fill="#fff"/></svg>' % an)
        cuerpo = ('<div class="esc"></div><div class="tinte"></div>%s<div class="dia">%s</div>'
                  '<div class="t">Rima<b>con…</b></div><div class="baj">%s</div>' % (diana, e(dia), e(bajada)))
    elif k == 'completa':
        css += """#c{background:#FFD21F;color:#0B0B0E}
.trama{inset:0;background:radial-gradient(circle,rgba(0,0,0,.16) 0 3px,transparent 3.6px) 0 0/16px 16px;-webkit-mask:linear-gradient(110deg,#000,transparent 60%%);mask:linear-gradient(110deg,#000,transparent 60%%)}
.pieza{right:190px;top:50px;width:400px;height:400px;background:url(%(bg)s) center/cover;filter:contrast(1.1) saturate(1.2);
 -webkit-mask:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><path d='M10 20h22c-4-14 26-14 22 0h26v22c14-4 14 26 0 22v26H54c4 14-26 14-22 0H10V64c-14 4-14-26 0-22z' fill='black'/></svg>") center/contain no-repeat;
 mask:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><path d='M10 20h22c-4-14 26-14 22 0h26v22c14-4 14 26 0 22v26H54c4 14-26 14-22 0H10V64c-14 4-14-26 0-22z' fill='black'/></svg>") center/contain no-repeat}
.borde{right:190px;top:50px;width:400px;height:400px}
.dia{left:80px;top:48px;font:700 36px/1 Barlow,sans-serif;letter-spacing:.24em;background:#0B0B0E;color:#FFD21F;padding:8px 16px 6px}
.t{left:74px;top:108px;font:400 170px/.95 Anton,sans-serif}
.barra{left:80px;top:290px;display:flex;align-items:flex-end;gap:18px;font:800 46px/1 Cartel,sans-serif;font-stretch:110%%;text-transform:none}
.barra i{display:block;width:240px;height:7px;background:#0B0B0E;margin-bottom:8px;animation:none}
.barra b{font-weight:800;color:#E4146E}
.baj{left:80px;bottom:40px;font:800 26px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.14em}
.logo{right:40px;top:36px;height:84px;filter:drop-shadow(0 3px 8px rgba(0,0,0,.6))}.din{right:40px;bottom:44px;color:#0B0B0E;writing-mode:vertical-rl;transform:rotate(180deg);letter-spacing:.12em}
""" % {'bg': _esc('vs_fondos/frz.jpg')}
        borde = ('<svg class="borde" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet"><path d="M10 20h22c-4-14 26-14 22 0h26v22c14-4 14 26 0 22v26H54c4 14-26 14-22 0H10V64c-14 4-14-26 0-22z" '
                 'fill="none" stroke="#0B0B0E" stroke-width="1.6"/></svg>')
        cuerpo = ('<div class="trama"></div><div class="pieza"></div>%s<div class="dia">%s</div><div class="t">Completa</div>'
                  '<div class="barra"><b>«La barra a medias…</b><i></i><b>»</b></div><div class="baj">%s</div>' % (borde, e(dia), e(bajada)))
    elif k == 'tema':
        css += """#c{background:#0A0611}
.esc{inset:0;background:url(%(bg)s) center 30%%/cover;filter:grayscale(.6) brightness(.35) contrast(1.2)}
.foco{left:420px;top:-40px;width:660px;height:620px;background:conic-gradient(from 160deg at 50%% 0%%,transparent 0deg,rgba(255,196,92,.0) 2deg,rgba(255,190,90,.55) 20deg,rgba(255,190,90,.55) 20deg,rgba(255,210,120,.0) 40deg,transparent 360deg);filter:blur(6px);mix-blend-mode:screen}
.piso{left:470px;bottom:-70px;width:560px;height:150px;border-radius:50%%;background:radial-gradient(ellipse,rgba(255,200,110,.75),rgba(255,170,60,.15) 55%%,transparent 70%%)}
.mic{left:720px;bottom:58px;width:60px;height:300px}
.t{left:0;right:0;top:46px;text-align:center;font:400 120px/1 Anton,sans-serif;letter-spacing:.04em;color:#FFC45C;text-shadow:0 0 26px rgba(255,170,60,.8),0 0 80px rgba(255,120,30,.5)}
.dia{left:64px;bottom:44px;font:700 38px/1 Barlow,sans-serif;letter-spacing:.24em;color:#FFC45C}
.baj{right:70px;bottom:46px;font:800 26px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.14em;color:#fff}
.bombi{left:0;right:0;top:20px;height:8px;background:radial-gradient(circle,#FFE2A0 0 3px,transparent 4px) 0 0/34px 8px repeat-x;opacity:.8}
.logo{left:60px;top:40px;height:84px}.din{right:70px;top:46px;color:#FFC45C}
""" % {'bg': _esc('vs_fondos/ch.jpg')}
        mic = ('<svg class="mic" viewBox="0 0 60 300"><rect x="18" y="0" width="24" height="44" rx="12" fill="#1a1a1f" stroke="#FFC45C" stroke-width="2"/>'
               '<rect x="28" y="44" width="4" height="230" fill="#1a1a1f"/><path d="M4 300L30 266L56 300" stroke="#1a1a1f" stroke-width="5" fill="none"/></svg>')
        cuerpo = ('<div class="esc"></div><div class="foco"></div><div class="piso"></div>%s<div class="bombi"></div>'
                  '<div class="t">%s</div><div class="dia">%s</div><div class="baj">%s</div>' % (mic, e(titulo), e(dia), e(bajada)))
    elif k == 'punch':
        css += """#c{background:#E8202A}
.rayos{inset:-200px;background:repeating-conic-gradient(from 0deg at 72%% 50%%,#FFD21F 0 6deg,#E8202A 6deg 14deg)}
.trama{inset:0;background:radial-gradient(circle,rgba(0,0,0,.28) 0 4px,transparent 4.8px) 0 0/18px 18px;-webkit-mask:radial-gradient(circle at 72%% 50%%,transparent 30%%,#000 70%%);mask:radial-gradient(circle at 72%% 50%%,transparent 30%%,#000 70%%)}
.bum{left:820px;top:40px;width:560px;height:420px}
.pow{left:900px;top:150px;width:400px;text-align:center;font:400 150px/1 Anton,sans-serif;color:#E8202A;transform:rotate(-8deg);-webkit-text-stroke:5px #0B0B0E;text-shadow:8px 8px 0 #0B0B0E}
.t{left:60px;top:92px;font:400 182px/1 Anton,sans-serif;color:#fff;transform:skewX(-8deg);-webkit-text-stroke:6px #0B0B0E;text-shadow:12px 12px 0 #0B0B0E}
.dia{left:70px;top:40px;font:700 36px/1 Barlow,sans-serif;letter-spacing:.2em;background:#0B0B0E;color:#FFD21F;padding:8px 16px 6px;transform:rotate(-3deg)}
.baj{left:76px;bottom:46px;font:800 28px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.1em;background:#fff;color:#0B0B0E;padding:10px 18px;border:4px solid #0B0B0E;box-shadow:6px 6px 0 #0B0B0E}
.logo{right:40px;top:30px;height:84px}.din{left:300px;top:46px;color:#0B0B0E;background:#FFD21F;padding:8px 12px;border:3px solid #0B0B0E;transform:rotate(-3deg)}
"""
        pts = []
        import math
        for i in range(24):
            r = 210 if i % 2 == 0 else 128
            a = i * math.pi / 12
            pts.append('%.0f,%.0f' % (280 + r * math.cos(a) * 1.25, 210 + r * math.sin(a)))
        bum = '<svg class="bum" viewBox="0 0 560 420"><polygon points="%s" fill="#FFD21F" stroke="#0B0B0E" stroke-width="7"/></svg>' % ' '.join(pts)
        cuerpo = ('<div class="rayos"></div><div class="trama"></div>%s<div class="pow">¡Pum!</div>'
                  '<div class="dia">%s</div><div class="t">%s</div><div class="baj">%s</div>' % (bum, e(dia), e(titulo), e(bajada)))
    elif k == 'contesta':
        css += """#c{background:#000}
.a{inset:0;background:url(%(a)s) center/cover;filter:grayscale(1) brightness(.55);clip-path:polygon(0 0,58%% 0,42%% 100%%,0 100%%)}
.a:after{content:'';position:absolute;inset:0;background:#18D3B8;mix-blend-mode:multiply}
.b{inset:0;background:url(%(b)s) center/cover;filter:grayscale(1) brightness(.55);clip-path:polygon(58%% 0,100%% 0,100%% 100%%,42%% 100%%)}
.b:after{content:'';position:absolute;inset:0;background:#F01C8A;mix-blend-mode:multiply}
.corte{left:0;top:0;width:100%%;height:100%%}
.g1,.g2{font:400 92px/1 Anton,sans-serif;padding:18px 34px 22px;border-radius:26px;color:#0B0B0E;box-shadow:0 12px 30px rgba(0,0,0,.6)}
.g1{left:70px;top:120px;background:#fff;transform:rotate(-4deg)}.g1:after{content:'';position:absolute;left:60px;bottom:-30px;border:18px solid transparent;border-top:24px solid #fff;border-left:24px solid #fff}
.g2{right:90px;top:200px;background:#0B0B0E;color:#fff;border:4px solid #fff;transform:rotate(3deg)}.g2:after{content:'';position:absolute;right:60px;bottom:-32px;border:18px solid transparent;border-top:26px solid #0B0B0E;border-right:24px solid #0B0B0E}
.vs{left:640px;top:150px;width:220px;text-align:center;font:400 170px/1 Anton,sans-serif;color:#FFD21F;-webkit-text-stroke:5px #0B0B0E;text-shadow:0 0 40px rgba(255,210,31,.6),8px 8px 0 #0B0B0E;transform:rotate(-6deg);z-index:6}
.dia{left:72px;top:40px;font:700 36px/1 Barlow,sans-serif;letter-spacing:.24em}
.baj{left:72px;bottom:42px;font:800 26px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.14em}
.logo{right:54px;top:34px;height:84px}.din{right:56px;bottom:42px}
""" % {'a': _esc('vs_fondos/frz.jpg'), 'b': _esc('vs_fondos/dds.jpg')}
        cuerpo = ('<div class="a"></div><div class="b"></div>'
                  '<svg class="corte" viewBox="0 0 1500 500" preserveAspectRatio="none"><path d="M870 0L630 500" stroke="#fff" stroke-width="10"/></svg>'
                  '<div class="g1">Contéstale</div><div class="g2">…si puedes</div><div class="vs">VS</div>'
                  '<div class="dia">%s</div><div class="baj">%s</div>' % (e(dia), e(bajada)))
    elif k == 'doble':
        css += """#c{background:#120A24}
.esc{inset:0;background:url(%(bg)s) center/cover;filter:grayscale(1) brightness(.4) contrast(1.2)}
.tinte{inset:0;background:linear-gradient(180deg,rgba(142,91,255,.75) 0%%,rgba(18,10,36,.55) 49%%,rgba(196,255,101,.35) 51%%,rgba(18,10,36,.85) 100%%);mix-blend-mode:hard-light}
.eje{left:0;right:0;top:249px;height:3px;background:linear-gradient(90deg,transparent,#fff 15%%,#fff 85%%,transparent)}
.t,.r{left:0;right:0;text-align:center;font:400 168px/1 Anton,sans-serif;letter-spacing:.03em}
.t{top:70px;color:#fff;text-shadow:0 0 30px rgba(142,91,255,.9)}
.r{top:252px;color:transparent;-webkit-text-stroke:2px #C4FF65;transform:scaleY(-1);opacity:.85;-webkit-mask:linear-gradient(0deg,#000 10%%,transparent 85%%);mask:linear-gradient(0deg,#000 10%%,transparent 85%%)}
.dia{left:64px;top:36px;font:700 34px/1 Barlow,sans-serif;letter-spacing:.24em;color:#C4FF65}
.baj{right:64px;top:42px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.14em;color:#fff}
.logo{left:60px;bottom:30px;height:80px}.din{right:64px;bottom:40px;color:#C4FF65}
""" % {'bg': _esc('vs_fondos/ffs.jpg')}
        cuerpo = ('<div class="esc"></div><div class="tinte"></div><div class="t">%s</div><div class="r">%s</div><div class="eje"></div>'
                  '<div class="dia">%s</div><div class="baj">%s</div>' % (e(titulo), e(titulo), e(dia), e(bajada)))
    else:
        raise ValueError(k)
    cuerpo += '<img class="logo" src="%s" alt=""><div class="din">Dinámica del día</div><div class="grano"></div>' % logo
    return '<!doctype html><html><head><meta charset="utf-8"><style>%s%s</style></head><body><div id="c">%s</div></body></html>' % (fuentes, css, cuerpo)


def dibujar(carpeta, solo=None):
    """Dibuja los banners (PNG) en `carpeta`. `{k: ruta}`."""
    from playwright.sync_api import sync_playwright
    os.makedirs(carpeta, exist_ok=True)
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': ANCHO, 'height': ALTO})
        for k in DINAMICAS:
            if solo and k not in solo:
                continue
            pg.set_content(html_de(k))
            pg.evaluate('document.fonts.ready')
            pg.wait_for_timeout(250)
            ruta = os.path.join(carpeta, 'din-%s.png' % k)
            pg.locator('#c').screenshot(path=ruta)
            out[k] = ruta
        b.close()
    return out


def hoja(rutas, destino):
    from PIL import Image
    ims = [Image.open(r).convert('RGB') for r in rutas.values()]
    c = Image.new('RGB', (ANCHO, (ALTO + 16) * len(ims)), (20, 20, 24))
    for i, im in enumerate(ims):
        c.paste(im, (0, i * (ALTO + 16)))
    c.thumbnail((1500, 4000))
    c.save(destino, quality=88)
    return destino


def escribir_js(urls, ruta=JS):
    with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// 🎨 LO ESCRIBE `python bot/dinamicas_banners.py --publicar` (no se edita a mano): el banner de cada dinámica\n'
                '// del día, uno distinto para cada una. Lo usa `dinamicaMsg()` de bot/dinamicas.js\n')
        f.write('export const BANNERS = %s;\n' % json.dumps(urls, ensure_ascii=False, indent=1, sort_keys=True))


def publicar():
    import tempfile
    import foros_dra as FD
    rutas = dibujar(tempfile.mkdtemp(prefix='din_'))
    urls = {}
    for k, r in rutas.items():
        with open(r, 'rb') as f:
            datos = f.read()
        h = hashlib.sha256(datos).hexdigest()[:10]
        u = FD.subir_r2('paneles/din-%s-%s.png' % (k, h), datos, 'image/png')
        if not u:
            sys.exit('🔴 no pude subir %s: no escribo el .js' % k)
        urls[k] = u
        print('   ✅ %s → %s' % (k, u))
    escribir_js(urls)
    print('   ✍️ bot/dinamicas_banners.js con %d' % len(urls))


def _self_check():
    malos = []
    import re
    with io.open(os.path.join(SCR, 'dinamicas.js'), encoding='utf-8') as f:
        ks = set(re.findall(r"\{ k: '([a-z]+)', t:", f.read()))
    if ks != set(DINAMICAS):
        malos.append('las siete de bot/dinamicas.js (%s) contra las de acá (%s)' % (sorted(ks), sorted(DINAMICAS)))
    vistos = set()
    for k in DINAMICAS:
        h = html_de(k)
        if 'class="logo"' not in h:
            malos.append('%s: sin el UL blanco' % k)
        # cada una su propia composición: el CSS (sin el fondo ni las fuentes) no se repite
        firma = hashlib.md5(re.sub(r'url\(data:[^)]+\)', '', h.split('</style>')[0]).encode()).hexdigest()
        if firma in vistos:
            malos.append('%s repite el diseño de otra' % k)
        vistos.add(firma)
        if re.search(r'\b(jug(ar|á|amos)|juega)\b', h, re.I) or '—' in h:
            malos.append('%s: el texto (competir, no jugar; sin rayas)' % k)
    for m in malos:
        print('  ❌ ' + m)
    print('  %s dinamicas_banners: %s' % ('❌' if malos else '✅', 'hay %d mal' % len(malos) if malos else 'las siete, cada una distinta y con el UL'))
    return malos


def main(argv):
    if '--auto' in argv:
        return 1 if _self_check() else 0
    if '--vista' in argv:
        i = argv.index('--vista')
        carpeta = argv[i + 1] if len(argv) > i + 1 and not argv[i + 1].startswith('--') else os.path.join(BASE, 'salida', 'din_banners')
        rutas = dibujar(carpeta)
        print('   🖼️ %s' % hoja(rutas, os.path.join(carpeta, 'hoja.jpg')))
        return 0
    if '--publicar' in argv:
        return publicar() or 0
    print(__doc__)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
