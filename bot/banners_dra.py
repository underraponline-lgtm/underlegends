# -*- coding: utf-8 -*-
"""🎨 LOS SIETE BANNERS DE LA DINÁMICA DEL DÍA, UNO DISTINTO PARA CADA UNA (14/12/2026).

    python bot/banners_dra.py --vista [carpeta]   los dibuja en la carpeta, con una hoja para mirarlos juntos
    python bot/banners_dra.py --publicar          los dibuja, los sube a R2 y escribe bot/banners_dra.js
    python bot/banners_dra.py --auto              el self-check, sin red ni navegador

🔑 Dlx, 14/12/2026: *«mira todos los banners de la liga… creo que necesitamos variedad, ejemplo los de las dinámicas
necesitan ser muy especiales y diferentes entre uno y el otro»*. Hasta ese día las siete eran LA MISMA plantilla del buzón
(bot/buzon_img.py, `din-*`): negro, letras verdes con eco magenta y las líneas de los costados; sólo cambiaba la palabra.

CADA UNA TIENE SU IDEA, SUS COLORES Y SU DIAGRAMACIÓN (y ninguna repite la de otra):
    lun  Lápiz y Flow       EL CUADERNO     papel con renglones y margen rojo, tinta, la escena por un papel rasgado
    mar  Rima con…          LA DIANA        anillos de tiro y la mira, rojo sobre negro
    mié  Completa la barra  EL HUECO        amarillo, trama, la barra cortada con su línea en blanco
    jue  Tema del día       EL ESCENARIO    el foco desde arriba sobre la tarima vacía, ámbar
    vie  Punchline          EL GOLPE        cómic: estallido, líneas de acción y trama, rojo y amarillo
    sáb  Contéstale         CARA A CARA     la pantalla partida en diagonal, dos globos que chocan, VS
    dom  Doble sentido      EL ESPEJO       la palabra y su reflejo invertido, violeta y lima
Las escenas son nuestras (bot/vs_fondos/, bot/eventos_fondos/) y todas llevan el UL BLANCO ([[logo-ul-blanco]]).

⚠️ SE DIBUJAN UNA VEZ, NO POR MENSAJE, y van a R2 con su huella en el nombre (Discord guarda lo que bajó de una URL).
⚠️ `bot/banners_dra.js` LO ESCRIBE `--publicar`, DESPUÉS DE SUBIR. `dinamicaMsg()` (bot/dinamicas.js) lo prefiere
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

JS = os.path.join(SCR, 'banners_dra.js')
ANCHO, ALTO = 1500, 500
#: los que van más altos (Dlx, 14/12/2026, del panel de nuevos: «hazlo un poco más grande de altura porque no se aprecia mucho;
#: tampoco gigantesco»)
ALTOS = {'tablero-nuevos': 760, 'tablero-regreso': 760, 'tablero-directiva': 760}
#: k (el de bot/dinamicas.js `DIAS`) → (día, título, bajada)
#: k → (lo de arriba, título, bajada). Las siete dinámicas usan la `k` de bot/dinamicas.js `DIAS`; su segunda versión es
#: `<k>-2` (se alternan por semana: `bannerDinamica()` de bot/dinamicas.js)
DINAMICAS = {
    'pluma': ('Lunes', 'Lápiz y Flow', 'Cuatro palabras, una rima'),
    'rima': ('Martes', 'Rima con', 'Una palabra, tu barra'),
    'completa': ('Miércoles', 'Completa la barra', 'La mitad es tuya'),
    'tema': ('Jueves', 'Tema del día', 'Cuatro barras'),
    'punch': ('Viernes', 'Punchline', 'Remata con la palabra'),
    'contesta': ('Sábado', 'Contéstale', 'Como en una batalla'),
    'doble': ('Domingo', 'Doble sentido', 'Una palabra, dos lecturas'),
}
DATOS = dict(DINAMICAS)
DATOS.update({k + '-2': v for k, v in DINAMICAS.items()})
DATOS.update({
    # 🎮 los juegos de ULAYA (bot/juegos_ulaya.js `AGENDA`): `jul-<k>`
    'jul-kahoot': ('Martes · 9 PM ET', 'Kahoot de la Liga', 'Ocho preguntas, una por minuto'),
    'jul-adivina': ('Miércoles · 9 PM ET', 'Adivina el freestyler', 'Una pista por minuto'),
    'jul-recuerdas': ('Sábado · 8 PM ET', '¿Recuerdas cuando…?', 'La historia de la Liga'),
    # 🐉 el Drop del día y 🛍️ la vitrina de la Tienda en Discord (las franjas `drop` y `vitrina` de antes)
    'drop': ('El drop del día', 'Dragón Drop', 'Ábrelo y mira qué te toca'),
    'vitrina': ('La Tienda', 'La vitrina', 'Cambia todos los días'),
    # 🐣 «Para los nuevos» (14/12/2026, Dlx: «tiene que haber una imagen bonita ahí abajo… todo tiene que ser visualizado,
    # bonito»): el del panel público y uno por actividad para el anuncio de cada evento agendado (bot/nuevos.js)
    'nuevos': ('Sólo para los que empiezan', 'Para los nuevos', 'Anótate y te avisamos el día'),
    'nuevos-comp': ('Evento de nuevos', 'Competencia', 'Tu primera llave'),
    'nuevos-cypher': ('Evento de nuevos', 'Cypher', 'Rapear en ronda, sin presión'),
    'nuevos-din': ('Evento de nuevos', 'Dinámica', 'Juegos de rima para soltarte'),
    'nuevos-entr': ('Evento de nuevos', 'Entrenamiento', 'Aprende de los que ya compiten'),
    # 📋 el tablero del equipo (privado): una «sala de control»
    'tablero-nuevos': ('Equipo de nuevos · en línea', 'Panel de nuevos', 'Agendar · avisar · recordar'),
    # 🔁 el tablero del equipo de regreso (bot/regreso_equipo.js)
    'tablero-regreso': ('Equipo de regreso · los que extrañamos', 'Panel de regreso', 'Dame 3 · textos · volvió'),
    # 🔔 el panel de avisos de DRA (bot/pings.js)
    'elegir-avisos': ('Tú decides qué te suena', 'Elige tus avisos', ''),
    # 📋 el tablero de la Directiva (bot/directiva.js)
    'tablero-directiva': ('La semana de cada uno', 'Tablero de la Directiva', ''),
    # 🎤 la sala de cypher: el panel de cada canal de voz (bot/salas.js)
    'sala-cypher': ('Turnos · límite · votos', 'Sala de cypher', 'Rapea tranquilo: la sala se cuida sola'),
})


def _esc(ruta):
    return BB._b64(os.path.join(SCR, ruta), 'image/jpeg')


def _base_css(alto=ALTO):
    return """*{box-sizing:border-box;margin:0;padding:0}body{background:#000}
#c{position:relative;width:%dpx;height:%dpx;overflow:hidden;color:#fff;text-transform:uppercase}
#c>*{position:absolute}.logo{height:92px;z-index:20;filter:drop-shadow(0 4px 14px rgba(0,0,0,.7))}
.din{font:800 22px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.16em;z-index:20}
.grano{inset:0;z-index:19;pointer-events:none;opacity:.16;mix-blend-mode:overlay;background:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='300' height='300' filter='url(%%23n)'/></svg>")}
""" % (ANCHO, alto)


def html_de(k):
    """El HTML de un banner. Cada `k` es su propio diseño."""
    dia, titulo, bajada = DATOS[k]
    fuentes, logo = BB._fuentes()
    css, cuerpo = _base_css(ALTOS.get(k, ALTO)), ''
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
.t{left:152px;top:112px;font:400 140px/.98 Anton,sans-serif;color:#13203A;transform:rotate(-2deg);transform-origin:left;width:760px}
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
    elif k == 'pluma-2':
        css += """#c{background:#B88A55}
.fibra{inset:0;background:repeating-linear-gradient(87deg,rgba(0,0,0,.05) 0 2px,transparent 2px 7px),repeating-linear-gradient(-3deg,rgba(255,255,255,.06) 0 1px,transparent 1px 9px)}
.card{width:200px;height:150px;background:#FBF8F0;box-shadow:0 10px 24px rgba(0,0,0,.35);padding:20px 18px;color:#13203A}
.card:before{content:'';position:absolute;left:0;right:0;top:38px;height:2px;background:#D9363E}
.card:after{content:'';position:absolute;left:0;right:0;top:44px;bottom:14px;background:repeating-linear-gradient(0deg,transparent 0 22px,rgba(46,96,170,.3) 22px 23px)}
.card b{position:relative;z-index:2;display:block;font:400 76px/1 Anton,sans-serif;color:#13203A;margin-top:28px;text-align:center}
.cinta{position:absolute;left:70px;top:-14px;width:70px;height:26px;background:rgba(255,240,180,.75);transform:rotate(-6deg);z-index:3}
.c1{left:720px;top:46px;transform:rotate(-6deg)}.c2{left:950px;top:70px;transform:rotate(4deg)}.c3{left:760px;top:270px;transform:rotate(3deg)}.c4{left:990px;top:290px;transform:rotate(-4deg)}
.t{left:70px;top:118px;font:400 140px/.95 Anton,sans-serif;color:#1A1208;width:620px}
.dia{left:74px;top:44px;font:700 36px/1 Barlow,sans-serif;letter-spacing:.24em;color:#FBF8F0;background:#1A1208;padding:8px 16px 6px}
.baj{left:76px;bottom:42px;font:800 26px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.12em;color:#1A1208}
.logo{right:50px;bottom:36px;height:84px}.din{right:56px;top:40px;color:#1A1208}
"""
        cartas = ''.join('<div class="card c%d"><i class="cinta"></i><b>%d</b></div>' % (i, i) for i in range(1, 5))
        cuerpo = ('<div class="fibra"></div>%s<div class="dia">%s</div><div class="t">%s</div><div class="baj">%s</div>'
                  % (cartas, e(dia), e(titulo), e(bajada)))
    elif k == 'rima-2':
        css += """#c{background:linear-gradient(180deg,#12002B 0%%,#3B0764 55%%,#12002B 56%%)}
.sol{left:880px;top:40px;width:300px;height:300px;border-radius:50%%;background:linear-gradient(180deg,#FFE66D,#FF2E88 70%%);-webkit-mask:repeating-linear-gradient(180deg,#000 0 22px,transparent 22px 30px);mask:repeating-linear-gradient(180deg,#000 0 22px,transparent 22px 30px)}
.piso{left:-200px;right:-200px;bottom:-60px;height:300px;transform:perspective(300px) rotateX(62deg);background:linear-gradient(90deg,rgba(0,240,255,.8) 2px,transparent 2px) 0 0/70px 70px,linear-gradient(0deg,rgba(0,240,255,.8) 2px,transparent 2px) 0 0/70px 70px}
.eq{left:640px;bottom:60px;display:flex;gap:10px;align-items:flex-end;height:240px}
.eq i{display:block;width:20px;background:linear-gradient(0deg,#00F0FF,#FF2E88);box-shadow:0 0 12px rgba(0,240,255,.6)}
.t{left:70px;top:90px;font:400 170px/.95 Anton,sans-serif;color:transparent;-webkit-text-stroke:3px #00F0FF;text-shadow:0 0 24px rgba(0,240,255,.7)}
.t b{display:block;font-weight:400;color:#FF2E88;-webkit-text-stroke:0;text-shadow:0 0 30px rgba(255,46,136,.8)}
.dia{left:74px;top:40px;font:700 34px/1 Barlow,sans-serif;letter-spacing:.3em;color:#FFE66D}
.baj{left:76px;bottom:36px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.14em;color:#fff}
.logo{right:50px;top:36px;height:84px}.din{right:56px;bottom:40px;color:#00F0FF}
"""
        alturas = (60, 120, 200, 150, 230, 90, 180, 130, 210, 70, 160, 110)
        eq = '<div class="eq">%s</div>' % ''.join('<i style="height:%dpx"></i>' % a for a in alturas)
        cuerpo = ('<div class="sol"></div><div class="piso"></div>%s<div class="dia">%s</div><div class="t">Rima<b>con…</b></div>'
                  '<div class="baj">%s</div>' % (eq, e(dia), e(bajada)))
    elif k == 'completa-2':
        css += """#c{background:#F4F1EA;color:#111}
.lineas{inset:0;background:repeating-linear-gradient(0deg,transparent 0 39px,rgba(0,0,0,.05) 39px 40px)}
.dia{left:80px;top:46px;font:700 30px/1 Barlow,sans-serif;letter-spacing:.3em;color:#777}
.t{left:76px;top:94px;font:400 150px/1 Anton,sans-serif}
.tachado{left:80px;top:270px;display:flex;gap:16px;align-items:center;font:400 96px/1 Anton,sans-serif}
.tachado i{display:block;height:78px;background:#111}
.sello{right:120px;top:110px;width:330px;height:330px;border-radius:50%%;border:10px solid #D7263D;color:#D7263D;display:flex;align-items:center;justify-content:center;text-align:center;font:400 72px/1 Anton,sans-serif;transform:rotate(-14deg);opacity:.9;filter:url(#rug)}
.sello:before{content:'';position:absolute;inset:14px;border-radius:50%%;border:4px solid #D7263D}
.baj{left:80px;bottom:40px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.14em}
.logo{right:44px;bottom:30px;height:76px;filter:drop-shadow(0 2px 6px rgba(0,0,0,.7)) invert(1)}.din{right:46px;top:44px;color:#111}
"""
        cuerpo = ('<svg width="0" height="0" style="position:absolute"><filter id="rug"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="3" seed="7"/>'
                  '<feDisplacementMap in="SourceGraphic" scale="9"/></filter></svg><div class="lineas"></div><div class="dia">%s</div>'
                  '<div class="t">Completa la</div><div class="tachado"><i style="width:220px"></i><i style="width:310px"></i><span>…</span></div>'
                  '<div class="sello">Tu<br>turno</div><div class="baj">%s</div>' % (e(dia), e(bajada)))
    elif k == 'tema-2':
        css += """#c{background:#5B3A1E}
.pizarra{left:26px;top:22px;right:26px;bottom:22px;background:radial-gradient(ellipse at 40%% 40%%,#2F5A46,#1D3A2C 70%%);box-shadow:inset 0 0 60px rgba(0,0,0,.6)}
.polvo{left:26px;top:22px;right:26px;bottom:22px;background:radial-gradient(circle,rgba(255,255,255,.08) 0 1px,transparent 1.5px) 0 0/7px 9px;opacity:.7}
.tiza{color:#F3F1E8;filter:url(#tiza)}
.t{left:90px;top:96px;font:400 160px/1 Anton,sans-serif;transform:rotate(-2deg)}
.dia{left:96px;top:52px;font:700 34px/1 Barlow,sans-serif;letter-spacing:.2em;color:#FFE08A}
.baj{left:98px;bottom:62px;font:800 26px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.1em}
.garabato{right:90px;top:70px;width:420px;height:360px}
.logo{right:60px;bottom:50px;height:76px}.din{right:80px;top:54px;color:#FFE08A}
"""
        garabato = ('<svg class="garabato tiza" viewBox="0 0 420 360" fill="none" stroke="#F3F1E8" stroke-width="5" stroke-linecap="round">'
                    '<path d="M60 300C120 220 180 260 230 180S340 90 380 40"/><path d="M380 40l-40 6M380 40l-6 40"/>'
                    '<circle cx="110" cy="90" r="46"/><path d="M90 80l10 12 26-30"/>'
                    '<path d="M250 270l12 26 28 4-20 20 5 28-25-14-25 14 5-28-20-20 28-4z"/></svg>')
        cuerpo = ('<svg width="0" height="0" style="position:absolute"><filter id="tiza"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="3"/>'
                  '<feDisplacementMap in="SourceGraphic" scale="4"/></filter></svg><div class="pizarra"></div><div class="polvo"></div>%s'
                  '<div class="dia tiza">%s</div><div class="t tiza">%s</div><div class="baj tiza">%s</div>' % (garabato, e(dia), e(titulo), e(bajada)))
    elif k == 'punch-2':
        css += """#c{background:#EFE3C8;color:#1A1410}
.bloque{left:0;top:0;bottom:0;width:560px;background:url(%(bg)s) center/cover;filter:grayscale(1) contrast(1.4) brightness(.9)}
.bloque2{left:0;top:0;bottom:0;width:560px;background:#B3121B;mix-blend-mode:multiply}
.trama{left:0;top:0;bottom:0;width:560px;background:radial-gradient(circle,rgba(0,0,0,.35) 0 3px,transparent 3.6px) 0 0/12px 12px}
.esta{left:600px;top:40px;font:700 34px/1 Barlow,sans-serif;letter-spacing:.3em;color:#B3121B}
.t{left:596px;top:84px;font:400 168px/1 Anton,sans-serif;letter-spacing:.01em}
.reglas{left:600px;top:282px;width:840px;border-top:5px solid #1A1410;border-bottom:2px solid #1A1410;padding:12px 0 10px;font:800 24px/1 Cartel,sans-serif;font-stretch:115%%;letter-spacing:.12em;display:flex;justify-content:space-between;white-space:nowrap}
.reglas span{color:#B3121B}
.baj{left:600px;bottom:44px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.14em}
.estrellas{left:600px;top:352px;font:400 34px/1 Anton,sans-serif;color:#B3121B;letter-spacing:.5em}
.logo{left:40px;top:34px;height:92px}.din{right:56px;bottom:44px;color:#1A1410}
""" % {'bg': _esc('vs_fondos/urbf.jpg')}
        cuerpo = ('<div class="bloque"></div><div class="bloque2"></div><div class="trama"></div><div class="esta">%s · esta noche</div>'
                  '<div class="t">%s</div><div class="reglas"><b>Una palabra</b><span>✶</span><b>Un remate</b><span>✶</span><b>Sin piedad</b></div>'
                  '<div class="estrellas">★ ★ ★ ★ ★</div><div class="baj">%s</div>' % (e(dia), e(titulo), e(bajada)))
    elif k == 'contesta-2':
        css += """#c{background:#0E1015}
.barra{left:0;right:0;top:0;height:86px;background:#16181F;border-bottom:1px solid #2A2D36;display:flex;align-items:center;padding-left:40px;gap:18px;font:800 26px/1 Cartel,sans-serif;font-stretch:115%%;text-transform:none;color:#C9CCD6}
.barra i{display:block;width:48px;height:48px;border-radius:50%%;background:linear-gradient(135deg,#F01C8A,#18D3B8)}
.m{max-width:640px;padding:22px 30px;border-radius:26px;font:800 36px/1.25 Cartel,sans-serif;font-stretch:105%%;text-transform:none}
.m1{left:50px;top:130px;background:#2A2D36;color:#E8E9EE;border-bottom-left-radius:6px}
.m2{right:60px;top:250px;background:linear-gradient(135deg,#F01C8A,#B5126A);color:#fff;border-bottom-right-radius:6px;font:400 74px/1 Anton,sans-serif;text-transform:uppercase}
.escribe{left:50px;bottom:40px;display:flex;gap:10px;background:#2A2D36;border-radius:22px;padding:18px 24px}
.escribe i{display:block;width:14px;height:14px;border-radius:50%%;background:#8D90A0}
.escribe i:nth-child(2){opacity:.7}.escribe i:nth-child(3){opacity:.4}
.dia{right:60px;top:30px;font:700 30px/1 Barlow,sans-serif;letter-spacing:.24em;color:#18D3B8}
.baj{right:62px;bottom:46px;font:800 22px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.14em;color:#8D90A0}
.logo{left:640px;bottom:30px;height:74px;opacity:.9}.din{left:200px;bottom:58px;color:#F01C8A}
"""
        cuerpo = ('<div class="barra"><i></i>#dinámicas-y-retos</div><div class="m m1">Tu flow es tan viejo que todavía rima con casete.</div>'
                  '<div class="m m2">Contéstale</div><div class="escribe"><i></i><i></i><i></i></div><div class="dia">%s</div><div class="baj">%s</div>'
                  % (e(dia), e(bajada)))
    elif k == 'doble-2':
        css += """#c{background:#fff}
.mitad{left:750px;top:0;right:0;bottom:0;background:#0B0B0E}
.t,.t2{left:0;width:1500px;top:118px;text-align:center;font:400 190px/1 Anton,sans-serif;letter-spacing:.02em}
.t{color:#0B0B0E;clip-path:inset(0 750px 0 0)}.t2{color:#fff;clip-path:inset(0 0 0 750px)}
.moneda{left:690px;top:340px;width:120px;height:120px;border-radius:50%%;background:linear-gradient(90deg,#0B0B0E 50%%,#fff 50%%);border:6px solid #F2C14E;box-shadow:0 0 0 4px #0B0B0E}
.dia{left:70px;top:44px;font:700 34px/1 Barlow,sans-serif;letter-spacing:.3em;color:#0B0B0E}
.baj{right:70px;bottom:44px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.14em;color:#fff}
.uno{left:70px;bottom:44px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.14em;color:#0B0B0E}
.logo{right:50px;top:34px;height:84px}.din{left:70px;top:90px;color:#0B0B0E;font-size:18px}
"""
        cuerpo = ('<div class="mitad"></div><div class="t">%s</div><div class="t2">%s</div><div class="moneda"></div>'
                  '<div class="dia">%s</div><div class="uno">Una palabra</div><div class="baj">Dos lecturas</div>' % (e(titulo), e(titulo), e(dia)))
    elif k == 'jul-kahoot':
        css += """#c{background:#2B0F4C}
.confeti{inset:0;background:radial-gradient(circle,#FFD21F 0 4px,transparent 5px) 30px 40px/180px 140px,radial-gradient(circle,#18D3B8 0 3px,transparent 4px) 100px 90px/220px 160px,radial-gradient(circle,#F01C8A 0 4px,transparent 5px) 160px 20px/200px 120px;opacity:.55}
.grid{left:840px;top:130px;width:600px;height:330px;display:grid;grid-template-columns:1fr 1fr;gap:16px}
.op{border-radius:14px;display:flex;align-items:center;gap:20px;padding:0 26px;font:400 64px/1 Anton,sans-serif;box-shadow:0 8px 0 rgba(0,0,0,.35)}
.op svg{width:64px;height:64px}
.o1{background:#E2364A}.o2{background:#1F6FE0}.o3{background:#E8A800}.o4{background:#1E9E4A}
.t{left:70px;top:110px;font:400 150px/.95 Anton,sans-serif;width:720px}
.t b{display:block;font-weight:400;color:#FFD21F}
.dia{left:74px;top:44px;font:700 34px/1 Barlow,sans-serif;letter-spacing:.24em;color:#fff;background:#E2364A;padding:8px 16px 6px}
.baj{left:76px;bottom:40px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.12em;color:#D9C8FF}
.logo{right:50px;top:30px;height:78px}.din{right:260px;top:56px;color:#FFD21F}
"""
        fig = ['<polygon points="32,6 60,56 4,56" fill="#fff"/>', '<polygon points="32,4 60,32 32,60 4,32" fill="#fff"/>',
               '<circle cx="32" cy="32" r="27" fill="#fff"/>', '<rect x="7" y="7" width="50" height="50" fill="#fff"/>']
        grid = '<div class="grid">%s</div>' % ''.join('<div class="op o%d"><svg viewBox="0 0 64 64">%s</svg>%s</div>' % (i + 1, f, 'ABCD'[i])
                                                    for i, f in enumerate(fig))
        cuerpo = ('<div class="confeti"></div>%s<div class="dia">%s</div><div class="t">Kahoot<b>de la Liga</b></div><div class="baj">%s</div>'
                  % (grid, e(dia), e(bajada)))
    elif k == 'jul-adivina':
        css += """#c{background:#05070C}
.foco{left:820px;top:-60px;width:620px;height:620px;background:radial-gradient(circle at 50%% 45%%,rgba(160,190,255,.32),transparent 60%%)}
.cabeza{left:930px;top:70px;width:400px;height:430px}
.q{left:1062px;top:120px;font:400 230px/1 Anton,sans-serif;color:#FFD21F;text-shadow:0 0 40px rgba(255,210,31,.6)}
.cinta{left:-40px;right:-40px;top:400px;height:56px;background:repeating-linear-gradient(-45deg,#FFD21F 0 40px,#0B0B0E 40px 80px);transform:rotate(-3deg);display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px rgba(0,0,0,.6)}
.cinta span{background:#FFD21F;color:#0B0B0E;padding:6px 20px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.2em}
.caso{left:74px;top:44px;font:700 32px/1 Barlow,sans-serif;letter-spacing:.3em;color:#9DB4FF}
.t{left:70px;top:94px;font:400 140px/.95 Anton,sans-serif;width:780px}
.t b{display:block;font-weight:400;color:#9DB4FF}
.logo{right:50px;top:30px;height:80px}.din{display:none}
"""
        cuerpo = ('<div class="foco"></div><svg class="cabeza" viewBox="0 0 400 430"><path d="M200 20c80 0 130 60 130 140 0 50-20 85-46 108v52c60 18 116 50 116 110H0c0-60 56-92 116-110v-52C90 245 70 210 70 160 70 80 120 20 200 20z" fill="#0F1524" stroke="#2C3A5C" stroke-width="4"/></svg>'
                  '<div class="q">?</div><div class="caso">%s · caso abierto</div><div class="t">Adivina<b>el freestyler</b></div>'
                  '<div class="cinta"><span>%s</span></div>' % (e(dia), e(bajada)))
    elif k == 'jul-recuerdas':
        css += """#c{background:#14101F}
.franjas{left:0;right:0;bottom:0;height:120px;background:linear-gradient(180deg,#FF5E7E 0 25%%,#FFB347 25%% 50%%,#5BE3C4 50%% 75%%,#6C7BFF 75%%)}
.scan{inset:0;background:repeating-linear-gradient(0deg,rgba(255,255,255,.05) 0 2px,transparent 2px 5px);z-index:15}
.play{left:60px;top:40px;font:400 54px/1 Anton,sans-serif;color:#fff;letter-spacing:.06em;text-shadow:3px 0 #FF2E88,-3px 0 #00F0FF}
.rec{right:330px;top:46px;font:400 44px/1 Anton,sans-serif;color:#fff;display:flex;gap:14px;align-items:center}.rec:before{content:'';width:24px;height:24px;border-radius:50%%;background:#FF2E2E}
.etiqueta{left:60px;top:130px;width:880px;height:166px;background:#FBF8F0;border:6px solid #14101F;box-shadow:0 0 0 6px #FBF8F0;transform:rotate(-1.5deg)}
.etiqueta:before{content:'';position:absolute;left:0;right:0;top:0;height:28px;background:linear-gradient(90deg,#FF5E7E,#FFB347,#5BE3C4,#6C7BFF)}
.t{left:90px;top:176px;font:400 96px/1 Anton,sans-serif;color:#14101F;transform:rotate(-1.5deg);text-shadow:4px 0 rgba(255,46,136,.45),-4px 0 rgba(0,240,255,.45)}
.hora{left:60px;bottom:146px;font:400 40px/1 Anton,sans-serif;color:#fff;letter-spacing:.1em;text-shadow:3px 0 #FF2E88,-3px 0 #00F0FF}
.cinta{left:1030px;top:110px;width:330px;height:205px}
.logo{right:50px;top:30px;height:80px}.din{right:56px;bottom:146px;color:#fff}
"""
        cinta = ('<svg class="cinta" viewBox="0 0 420 260"><rect x="4" y="4" width="412" height="252" rx="18" fill="#221A33" stroke="#fff" stroke-width="6"/>'
                 '<rect x="40" y="40" width="340" height="110" rx="10" fill="#FBF8F0"/><circle cx="130" cy="95" r="38" fill="#221A33"/><circle cx="290" cy="95" r="38" fill="#221A33"/>'
                 '<circle cx="130" cy="95" r="12" fill="#FBF8F0"/><circle cx="290" cy="95" r="12" fill="#FBF8F0"/><rect x="90" y="190" width="240" height="40" rx="8" fill="#3A2E55"/></svg>')
        cuerpo = ('<div class="franjas"></div><div class="play">▶ Play</div><div class="rec">Rec</div><div class="etiqueta"></div>'
                  '<div class="t">¿Recuerdas cuando…?</div>%s<div class="hora">%s</div><div class="scan"></div>' % (cinta, e(dia)))
    elif k == 'drop':
        css += """#c{background:#04120E}
.rayos{inset:-300px;background:repeating-conic-gradient(from 0deg at 75%% 50%%,rgba(46,230,160,.16) 0 5deg,transparent 5deg 15deg)}
.halo{left:900px;top:-80px;width:660px;height:660px;border-radius:50%%;background:radial-gradient(circle,rgba(255,215,90,.75),rgba(46,230,160,.25) 40%%,transparent 70%%)}
.huevo{left:1030px;top:60px;width:300px;height:380px;border-radius:50%% 50%% 46%% 46%% / 58%% 58%% 42%% 42%%;background:radial-gradient(circle at 35%% 30%%,#FFF3B8,#F2B636 40%%,#8A5A00 85%%);box-shadow:0 0 70px rgba(255,200,60,.7),inset -20px -30px 50px rgba(0,0,0,.35)}
.grieta{left:1030px;top:60px;width:300px;height:380px}
.brillo{border-radius:50%%;background:#fff;box-shadow:0 0 20px 6px #FFE58A}
.b1{left:960px;top:90px;width:8px;height:8px}.b2{left:1380px;top:160px;width:10px;height:10px}.b3{left:990px;top:380px;width:6px;height:6px}.b4{left:1350px;top:420px;width:7px;height:7px}
.t{left:70px;top:110px;font:400 170px/.95 Anton,sans-serif;color:#fff}
.t b{display:block;font-weight:400;color:#F2C14E;text-shadow:0 0 30px rgba(242,193,78,.6)}
.dia{left:74px;top:46px;font:700 32px/1 Barlow,sans-serif;letter-spacing:.3em;color:#2EE6A0}
.baj{left:76px;bottom:40px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.12em;color:#BFF5DF}
.logo{left:1112px;top:190px;height:110px;opacity:.95;filter:drop-shadow(0 4px 10px rgba(0,0,0,.6))}.din{display:none}
"""
        cuerpo = ('<div class="rayos"></div><div class="halo"></div><div class="huevo"></div>'
                  '<svg class="grieta" viewBox="0 0 300 380"><path d="M40 170l40-24 30 30 36-38 34 34 40-30 40 26" fill="none" stroke="#5A3A00" stroke-width="6" stroke-linejoin="round"/></svg>'
                  '<i class="brillo b1"></i><i class="brillo b2"></i><i class="brillo b3"></i><i class="brillo b4"></i>'
                  '<div class="dia">%s</div><div class="t">Dragón<b>Drop</b></div><div class="baj">%s</div>' % (e(dia), e(bajada)))
    elif k == 'vitrina':
        css += """#c{background:#1A0F0A}
.pared{inset:0;background:linear-gradient(180deg,#2A1810,#140A06);}
.estante{left:0;right:0;top:330px;height:30px;background:linear-gradient(180deg,#8A5A35,#4A2C16);box-shadow:0 14px 26px rgba(0,0,0,.6)}
.disco{width:230px;height:230px;border-radius:50%%;background:repeating-radial-gradient(circle,#111 0 3px,#1c1c1c 3px 5px);box-shadow:0 10px 24px rgba(0,0,0,.6)}
.disco:after{content:'';position:absolute;left:50%%;top:50%%;width:76px;height:76px;margin:-38px;border-radius:50%%;background:var(--c);box-shadow:inset 0 0 0 30px var(--c),inset 0 0 0 33px #111}
.d1{left:760px;top:100px;--c:#F01C8A}.d2{left:930px;top:110px;--c:#FFD21F}.d3{left:1100px;top:100px;--c:#18D3B8}.d4{left:1270px;top:110px;--c:#9B7BFF}
.neon{left:70px;top:90px;font:400 150px/1 Anton,sans-serif;color:#FFE3F1;text-shadow:0 0 8px #fff,0 0 22px #FF2E88,0 0 48px #FF2E88,0 0 90px #FF2E88}
.sub{left:76px;top:262px;font:800 30px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.18em;color:#18D3B8;text-shadow:0 0 14px rgba(24,211,184,.7)}
.dia{left:76px;top:42px;font:700 30px/1 Barlow,sans-serif;letter-spacing:.3em;color:#F2C14E}
.baj{left:76px;bottom:40px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.12em;color:#E8D5C4}
.logo{right:50px;bottom:36px;height:84px}.din{display:none}
"""
        cuerpo = ('<div class="pared"></div><div class="estante"></div><i class="disco d1"></i><i class="disco d2"></i><i class="disco d3"></i><i class="disco d4"></i>'
                  '<div class="dia">%s</div><div class="neon">La vitrina</div><div class="sub">de hoy</div><div class="baj">%s</div>' % (e(dia), e(bajada)))
    elif k == 'nuevos':
        css += """#c{background:linear-gradient(180deg,#0B1B2B 0%%,#123A4A 45%%,#F2A65A 100%%)}
.sol{left:980px;top:250px;width:420px;height:420px;border-radius:50%%;background:radial-gradient(circle,#FFE3A3 0%%,#F2A65A 55%%,transparent 72%%);opacity:.9}
.estrellas{inset:0;background:radial-gradient(circle,#fff 0 1.2px,transparent 2px) 0 0/90px 70px,radial-gradient(circle,rgba(255,255,255,.7) 0 1px,transparent 1.6px) 40px 30px/130px 90px;-webkit-mask:linear-gradient(180deg,#000,transparent 55%%);mask:linear-gradient(180deg,#000,transparent 55%%)}
.esc{display:flex;align-items:flex-end;gap:0;left:830px;bottom:0}
.esc div{width:150px;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:18px;font:400 58px/1 Anton,sans-serif;color:#0B1B2B;box-shadow:inset 0 6px 0 rgba(255,255,255,.35)}
.esc div span{font:800 17px/1 Cartel,sans-serif;font-stretch:115%%;letter-spacing:.1em;margin-top:10px}
.s1{height:110px;background:#18D3B8}.s2{height:180px;background:#FFD21F}.s3{height:250px;background:#F01C8A;color:#fff!important}.s4{height:320px;background:#9B7BFF;color:#fff!important}
.brote{left:1285px;top:92px;width:90px;height:90px}
.t{left:70px;top:110px;font:400 150px/.95 Anton,sans-serif;color:#fff;text-shadow:0 6px 30px rgba(0,0,0,.45)}
.t b{display:block;font-weight:400;color:#FFD21F}
.dia{left:74px;top:46px;font:700 32px/1 Barlow,sans-serif;letter-spacing:.24em;color:#9BF2E4}
.baj{left:76px;bottom:44px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.1em;color:#0B1B2B;background:rgba(255,255,255,.85);padding:10px 16px}
.logo{right:44px;top:30px;height:84px}.din{display:none}
"""
        cuerpo = ('<div class="sol"></div><div class="estrellas"></div>'
                  '<div class="esc"><div class="s1">1<span>ENTRENA</span></div><div class="s2">2<span>DINÁMICA</span></div>'
                  '<div class="s3">3<span>CYPHER</span></div><div class="s4">4<span>COMPITE</span></div></div>'
                  '<svg class="brote" viewBox="0 0 90 90"><path d="M45 88V40" stroke="#1E9E4A" stroke-width="7" stroke-linecap="round"/>'
                  '<path d="M45 52C20 50 12 30 14 14c22 0 32 16 31 38z" fill="#2EE67A"/><path d="M45 44c4-22 22-32 38-30 0 22-16 32-38 30z" fill="#1EC266"/></svg>'
                  '<div class="dia">%s</div><div class="t">Para los<b>nuevos</b></div><div class="baj">%s</div>' % (e(dia), e(bajada)))
    elif k == 'nuevos-comp':
        css += """#c{background:#0C0A05}
.oro{inset:0;background:radial-gradient(circle at 78%% 50%%,rgba(242,193,78,.35),transparent 55%%)}
.llave{left:760px;top:40px;width:700px;height:420px}
.copa{left:1270px;top:170px;width:150px;height:170px}
.t{left:70px;top:100px;font:400 140px/.95 Anton,sans-serif;color:#fff}
.t b{display:block;font-weight:400;color:#F2C14E}
.dia{left:74px;top:44px;font:700 32px/1 Barlow,sans-serif;letter-spacing:.24em;color:#F2C14E}
.baj{left:76px;bottom:44px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.12em;color:#E8D9B0}
.logo{right:44px;top:30px;height:76px}.din{display:none}
"""
        ys = [40, 120, 200, 280, 360, 440]
        lineas = ''.join('<path d="M0 %d H120 V%d H240" />' % (a, (a + b) // 2) + '<path d="M0 %d H120" />' % b for a, b in ((60, 140), (220, 300)))
        lineas += '<path d="M240 100 H330 V180 H420"/><path d="M240 260 H330 V180"/>'
        nombres = ''.join('<rect x="0" y="%d" width="110" height="34" rx="4" fill="#1C1708" stroke="#F2C14E" stroke-width="2"/>' % (y - 17) for y in (60, 140, 220, 300))
        llave = ('<svg class="llave" viewBox="0 0 520 360" fill="none" stroke="#F2C14E" stroke-width="4">%s%s'
                 '<rect x="420" y="160" width="90" height="40" rx="6" fill="#F2C14E"/></svg>' % (nombres, lineas))
        copa = ('<svg class="copa" viewBox="0 0 150 170"><path d="M30 10h90v40c0 35-20 55-45 55S30 85 30 50z" fill="#F2C14E"/>'
                '<path d="M30 25H8c0 30 14 40 26 42M120 25h22c0 30-14 40-26 42" stroke="#F2C14E" stroke-width="8" fill="none"/>'
                '<rect x="62" y="105" width="26" height="30" fill="#C89A2E"/><rect x="38" y="135" width="74" height="22" rx="4" fill="#F2C14E"/></svg>')
        cuerpo = '<div class="oro"></div>%s%s<div class="dia">%s</div><div class="t">Competencia<b>para nuevos</b></div><div class="baj">%s</div>' % (
            llave, copa, e(dia), e(bajada))
    elif k == 'nuevos-cypher':
        css += """#c{background:radial-gradient(circle at 75%% 50%%,#3A1366,#12061F 65%%)}
.ronda{left:870px;top:30px;width:440px;height:440px}
.t{left:70px;top:110px;font:400 150px/.95 Anton,sans-serif;color:#fff}
.t b{display:block;font-weight:400;color:#C9A7FF}
.dia{left:74px;top:46px;font:700 32px/1 Barlow,sans-serif;letter-spacing:.24em;color:#C9A7FF}
.baj{left:76px;bottom:44px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.12em;color:#fff}
.logo{right:44px;top:30px;height:76px}.din{display:none}
"""
        import math
        gente = ''
        for i in range(8):
            a = i * math.pi / 4
            x, y = 220 + 170 * math.cos(a), 220 + 170 * math.sin(a)
            gente += '<circle cx="%.0f" cy="%.0f" r="26" fill="#9B7BFF"/><path d="M%.0f %.0f q30 -36 60 0" fill="#9B7BFF"/>' % (x, y - 18, x - 30, y + 30)
        ronda = ('<svg class="ronda" viewBox="0 0 440 440"><circle cx="220" cy="220" r="120" fill="none" stroke="#C9A7FF" stroke-width="3" stroke-dasharray="6 10"/>%s'
                 '<rect x="204" y="160" width="32" height="70" rx="16" fill="#fff"/><rect x="217" y="230" width="6" height="60" fill="#fff"/>'
                 '<path d="M190 205c0 26 60 26 60 0" stroke="#fff" stroke-width="5" fill="none"/></svg>' % gente)
        cuerpo = '%s<div class="dia">%s</div><div class="t">Cypher<b>para nuevos</b></div><div class="baj">%s</div>' % (ronda, e(dia), e(bajada))
    elif k == 'nuevos-din':
        css += """#c{background:#062B1C}
.puntos{inset:0;background:radial-gradient(circle,rgba(46,230,122,.25) 0 3px,transparent 4px) 0 0/34px 34px}
.dado{width:170px;height:170px;border-radius:26px;background:#fff;box-shadow:0 18px 40px rgba(0,0,0,.5)}
.dado i{position:absolute;width:30px;height:30px;border-radius:50%%;background:#0B0B0E}
.d1{left:930px;top:80px;transform:rotate(-14deg)}.d2{left:1150px;top:220px;transform:rotate(12deg);background:#2EE67A}
.carta{left:1210px;top:40px;width:150px;height:200px;border-radius:14px;background:#FFD21F;transform:rotate(16deg);box-shadow:0 14px 30px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font:400 90px/1 Anton,sans-serif;color:#0B0B0E}
.t{left:70px;top:110px;font:400 150px/.95 Anton,sans-serif;color:#fff}
.t b{display:block;font-weight:400;color:#2EE67A}
.dia{left:74px;top:46px;font:700 32px/1 Barlow,sans-serif;letter-spacing:.24em;color:#2EE67A}
.baj{left:76px;bottom:44px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.12em;color:#D6FBE6}
.logo{right:44px;bottom:30px;height:76px}.din{display:none}
"""
        cara = lambda ps: ''.join('<i style="left:%dpx;top:%dpx"></i>' % p for p in ps)  # noqa: E731
        cuerpo = ('<div class="puntos"></div><div class="dado d1">%s</div><div class="dado d2">%s</div><div class="carta">?</div>'
                  '<div class="dia">%s</div><div class="t">Dinámica<b>para nuevos</b></div><div class="baj">%s</div>'
                  % (cara([(30, 30), (110, 30), (70, 70), (30, 110), (110, 110)]), cara([(30, 30), (110, 110), (70, 70)]), e(dia), e(bajada)))
    elif k == 'nuevos-entr':
        css += """#c{background:#EAF2FF;color:#0B1E3A}
.cuad{inset:0;background:linear-gradient(rgba(31,111,224,.12) 1px,transparent 1px) 0 0/40px 40px,linear-gradient(90deg,rgba(31,111,224,.12) 1px,transparent 1px) 0 0/40px 40px}
.pizarra{left:820px;top:50px;width:600px;height:380px;background:#fff;border:6px solid #0B1E3A;border-radius:10px;box-shadow:10px 10px 0 #1F6FE0}
.pasos{left:860px;top:90px;width:520px;font:800 30px/1.7 Cartel,sans-serif;font-stretch:110%%;text-transform:none;color:#0B1E3A}
.pasos b{color:#1F6FE0}
.check{color:#1E9E4A}
.t{left:70px;top:110px;font:400 140px/.95 Anton,sans-serif;color:#0B1E3A}
.t b{display:block;font-weight:400;color:#1F6FE0}
.dia{left:74px;top:46px;font:700 32px/1 Barlow,sans-serif;letter-spacing:.24em;color:#1F6FE0}
.baj{left:76px;bottom:44px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.12em;color:#0B1E3A}
.logo{right:24px;top:10px;height:60px;filter:invert(1) drop-shadow(0 2px 4px rgba(0,0,0,.3))}.din{display:none}
"""
        cuerpo = ('<div class="cuad"></div><div class="pizarra"></div><div class="pasos"><span class="check">✔</span> <b>1.</b> Escucha el beat<br>'
                  '<span class="check">✔</span> <b>2.</b> Encuentra la rima<br><span class="check">✔</span> <b>3.</b> Cuenta una historia<br>'
                  '<span class="check">✔</span> <b>4.</b> Remata fuerte</div><div class="dia">%s</div><div class="t">Entrena<b>con nosotros</b></div><div class="baj">%s</div>'
                  % (e(dia), e(bajada)))
    elif k == 'tablero-nuevos':
        css += """#c{background:#0A0F14}
.red{inset:0;background:linear-gradient(rgba(24,211,184,.07) 1px,transparent 1px) 0 0/30px 30px,linear-gradient(90deg,rgba(24,211,184,.07) 1px,transparent 1px) 0 0/30px 30px}
.pantallas{left:760px;top:110px;display:grid;grid-template-columns:repeat(2,330px);gap:22px}
.p{height:250px;border-radius:14px;background:#111A22;border:2px solid #1E3442;padding:18px 20px;box-shadow:0 10px 30px rgba(0,0,0,.5);text-transform:none}
.p b{display:block;font:800 18px/1 Cartel,sans-serif;font-stretch:120%%;letter-spacing:.12em;text-transform:uppercase;color:#7FA6B8}
.p span{display:block;font:400 96px/1.2 'Segoe UI Emoji','Noto Color Emoji',sans-serif;margin-top:16px}
.p i{display:block;height:8px;border-radius:4px;background:#1E3442;margin-top:10px;overflow:hidden}
.p i:after{content:'';display:block;height:100%%;width:var(--w);background:var(--c)}
.t{left:70px;top:190px;font:400 158px/.95 Anton,sans-serif;color:#fff}
.t b{display:block;font-weight:400;color:#18D3B8}
.dia{left:74px;top:110px;font:700 32px/1 Barlow,sans-serif;letter-spacing:.26em;color:#18D3B8;display:flex;align-items:center;gap:14px}
.dia:before{content:'';width:14px;height:14px;border-radius:50%%;background:#2EE67A;box-shadow:0 0 12px #2EE67A}
.baj{left:76px;bottom:110px;font:800 26px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.12em;color:#9FB6C2}
.logo{right:40px;top:24px;height:72px}.din{display:none}
"""
        # ⚠️ íconos y no números: la imagen es fija, y un número inventado se leería como un dato de hoy
        datos_p = (('Anotados', '👥', '#18D3B8', '80%'), ('Con grupo', '✅', '#FFD21F', '60%'), ('Agendados', '📅', '#F01C8A', '40%'), ('Hechos', '🏁', '#9B7BFF', '70%'))
        pant = ''.join('<div class="p"><b>%s</b><span style="color:%s">%s</span><i style="--w:%s;--c:%s"></i></div>' % (a, c, n, w, c) for a, n, c, w in datos_p)
        cuerpo = ('<div class="red"></div><div class="pantallas">%s</div><div class="dia">%s</div><div class="t">Panel<b>de nuevos</b></div>'
                  '<div class="baj">%s</div>' % (pant, e(dia), e(bajada)))
    elif k == 'sala-cypher':
        css += """#c{background:linear-gradient(120deg,#1A0610 0%%,#3A0B26 55%%,#0D0D14 100%%)}
.ondas{inset:0;background:repeating-radial-gradient(circle at 82%% 50%%,rgba(240,28,138,.10) 0 2px,transparent 2px 26px)}
.fila{left:760px;top:150px;display:flex;gap:18px;align-items:center}
.ficha{width:130px;height:170px;border-radius:18px;background:#14141C;border:3px solid #2A2A38;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#8A8AA0}
.ficha b{font:400 72px/1 Anton,sans-serif;color:#fff}
.ficha span{font:800 16px/1 Cartel,sans-serif;font-stretch:120%%;letter-spacing:.14em}
.ficha.ya{background:#F01C8A;border-color:#FF7BC0;box-shadow:0 0 40px rgba(240,28,138,.6);transform:translateY(-14px)}
.ficha.ya b,.ficha.ya span{color:#fff}
.flecha{left:826px;top:350px;font:400 46px/1 Anton,sans-serif;color:#FF7BC0}
.t{left:70px;top:120px;font:400 150px/.95 Anton,sans-serif;color:#fff}
.t b{display:block;font-weight:400;color:#FF7BC0}
.dia{left:74px;top:56px;font:700 30px/1 Barlow,sans-serif;letter-spacing:.26em;color:#FF7BC0}
.baj{left:76px;bottom:44px;font:800 24px/1 Cartel,sans-serif;font-stretch:125%%;letter-spacing:.12em;color:#E8C6D8}
.logo{right:40px;top:28px;height:76px}.din{display:none}
"""
        fichas = ''.join('<div class="ficha%s"><b>%d</b><span>%s</span></div>' % (' ya' if i == 1 else '', i, 'TE TOCA' if i == 1 else 'ESPERA')
                         for i in range(1, 5))
        cuerpo = ('<div class="ondas"></div><div class="fila">%s</div><div class="flecha">▲ 👑 líder</div><div class="dia">%s</div>'
                  '<div class="t">Sala de<b>cypher</b></div><div class="baj">%s</div>' % (fichas, e(dia), e(bajada)))
    elif k == 'tablero-regreso':
        css += """#c{background:linear-gradient(160deg,#07131A 0%%,#0B2A33 50%%,#130A1C 100%%)}
.arco{right:-160px;top:-60px;width:900px;height:900px;border-radius:50%%;border:46px solid rgba(53,214,196,.10)}
.arco2{right:40px;top:150px;width:500px;height:500px;border-radius:50%%;border:22px solid rgba(240,28,138,.16)}
.flecha{right:150px;top:270px;font:400 230px/1 Anton,sans-serif;color:#35D6C4;transform:rotate(-20deg)}
.t{left:80px;top:190px;font:400 168px/.92 Anton,sans-serif;color:#fff}
.t b{display:block;font-weight:400;color:#35D6C4}
.dia{left:84px;top:110px;font:700 32px/1 Barlow,sans-serif;letter-spacing:.26em;color:#35D6C4}
.pasos{left:84px;bottom:90px;display:flex;gap:16px}
.pasos div{padding:16px 26px;border-radius:14px;background:rgba(255,255,255,.06);border:2px solid rgba(53,214,196,.35);
 font:800 26px/1 Cartel,sans-serif;font-stretch:120%%;letter-spacing:.08em;color:#E6FBF8}
.logo{right:44px;top:36px;height:84px}.din,.baj{display:none}
"""
        pasos = ''.join('<div>%s</div>' % e(x) for x in ('🎯 DAME 3', '📋 TEXTOS', '✅ LE ESCRIBÍ', '🔁 VOLVIÓ'))
        cuerpo = ('<div class="arco"></div><div class="arco2"></div><div class="flecha">↺</div><div class="dia">%s</div>'
                  '<div class="t">Panel de<b>regreso</b></div><div class="pasos">%s</div>' % (e(dia), pasos))
    elif k == 'elegir-avisos':
        css += """#c{background:linear-gradient(135deg,#120A1E 0%%,#2A0F3A 55%%,#0B0B12 100%%)}
.camp{right:120px;top:70px;font:400 300px/1 Anton,sans-serif;color:#F01C8A;opacity:.95;text-shadow:0 0 60px rgba(240,28,138,.55)}
.ondas{inset:0;background:radial-gradient(circle at 80%% 45%%,rgba(240,28,138,.18) 0 120px,transparent 121px),radial-gradient(circle at 80%% 45%%,transparent 0 190px,rgba(240,28,138,.10) 191px 196px,transparent 197px),radial-gradient(circle at 80%% 45%%,transparent 0 270px,rgba(240,28,138,.07) 271px 276px,transparent 277px)}
.t{left:76px;top:110px;font:400 118px/.92 Anton,sans-serif;color:#fff}
.t b{display:block;font-weight:400;color:#FF7BC0}
.dia{left:80px;top:56px;font:700 28px/1 Barlow,sans-serif;letter-spacing:.26em;color:#FF7BC0}
.chips{left:80px;bottom:38px;display:flex;gap:10px;flex-wrap:wrap;width:860px}
.chips div{padding:8px 15px;border-radius:999px;background:rgba(255,255,255,.07);border:2px solid rgba(255,123,192,.35);font:800 17px/1 Cartel,sans-serif;font-stretch:115%%;letter-spacing:.06em;color:#FFE3F1}
.logo{right:40px;top:28px;height:76px}.din,.baj{display:none}
"""
        chips = ''.join('<div>%s</div>' % e(x) for x in ('📢 ANUNCIOS', '⚔️ EVENTOS', '🎯 DINÁMICAS', '🎙️ CYPHERS', '🎮 JUEGOS', '✍️ ESCRITAS', '🎁 DROPS', '🗳️ ENCUESTAS'))
        cuerpo = ('<div class="ondas"></div><div class="camp">🔔</div><div class="dia">%s</div>'
                  '<div class="t">Elige tus<b>avisos</b></div><div class="chips">%s</div>' % (e(dia), chips))
    elif k == 'tablero-directiva':
        css += """#c{background:linear-gradient(150deg,#1A1405 0%%,#2B2108 45%%,#0E0D0B 100%%)}
.rejilla{inset:0;background:linear-gradient(rgba(245,197,66,.06) 1px,transparent 1px) 0 0/60px 60px,linear-gradient(90deg,rgba(245,197,66,.06) 1px,transparent 1px) 0 0/60px 60px}
.corona{right:170px;top:150px;font:400 270px/1 Anton,sans-serif;color:#F5C542;text-shadow:0 0 70px rgba(245,197,66,.45)}
.t{left:80px;top:200px;font:400 160px/.92 Anton,sans-serif;color:#fff}
.t b{display:block;font-weight:400;color:#F5C542}
.dia{left:84px;top:120px;font:700 32px/1 Barlow,sans-serif;letter-spacing:.26em;color:#F5C542}
.pasos{left:84px;bottom:90px;display:flex;gap:16px}
.pasos div{padding:16px 26px;border-radius:14px;background:rgba(245,197,66,.08);border:2px solid rgba(245,197,66,.4);font:800 26px/1 Cartel,sans-serif;font-stretch:120%%;letter-spacing:.08em;color:#FFF3CF}
.logo{right:44px;top:36px;height:84px}.din,.baj{display:none}
"""
        pasos = ''.join('<div>%s</div>' % e(x) for x in ('📝 TAREAS', '📊 LA SEMANA', '🏆 RANKING'))
        cuerpo = ('<div class="rejilla"></div><div class="corona">♛</div><div class="dia">%s</div>'
                  '<div class="t">Tablero de la<b>Directiva</b></div><div class="pasos">%s</div>' % (e(dia), pasos))
    else:
        raise ValueError(k)
    etiqueta = 'Lo hostea ULAYA' if k.startswith('jul-') else 'Dinámica del día'
    cuerpo += '<img class="logo" src="%s" alt=""><div class="din">%s</div><div class="grano"></div>' % (logo, etiqueta)
    # ⚠️ los diseños sin `% {...}` dejaban «50%%» literal y un círculo salía cuadrado: acá ya no queda ninguno a propósito
    css = css.replace('%%', '%')
    return '<!doctype html><html><head><meta charset="utf-8"><style>%s%s</style></head><body><div id="c">%s</div></body></html>' % (fuentes, css, cuerpo)


def dibujar(carpeta, solo=None):
    """Dibuja los banners (PNG) en `carpeta`. `{k: ruta}`."""
    from playwright.sync_api import sync_playwright
    os.makedirs(carpeta, exist_ok=True)
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': ANCHO, 'height': max([ALTO] + list(ALTOS.values()))})
        from comun import candado as CANDADO   # la página que dibuja no abre nada más (comun/candado.py)
        CANDADO.pon(pg)
        for k in DATOS:
            if solo and k not in solo:
                continue
            pg.set_content(html_de(k))
            pg.evaluate('document.fonts.ready')
            pg.wait_for_timeout(250)
            ruta = os.path.join(carpeta, '%s.png' % k)
            pg.locator('#c').screenshot(path=ruta)
            out[k] = ruta
        b.close()
    return out


def hoja(rutas, destino):
    from PIL import Image
    ims = [Image.open(r).convert('RGB') for r in rutas.values()]
    c = Image.new('RGB', (ANCHO, sum(im.height + 16 for im in ims)), (20, 20, 24))
    y = 0
    for im in ims:
        c.paste(im, (0, y))
        y += im.height + 16
    c.thumbnail((1500, 4000))
    c.save(destino, quality=88)
    return destino


def escribir_js(urls, ruta=JS):
    with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// 🎨 LO ESCRIBE `python bot/banners_dra.py --publicar` (no se edita a mano): el banner de cada dinámica\n'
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
        u = FD.subir_r2('paneles/b-%s-%s.png' % (k, h), datos, 'image/png')
        if not u:
            sys.exit('🔴 no pude subir %s: no escribo el .js' % k)
        urls[k] = u
        print('   ✅ %s → %s' % (k, u))
    escribir_js(urls)
    print('   ✍️ bot/banners_dra.js con %d' % len(urls))


def _self_check():
    malos = []
    import re
    with io.open(os.path.join(SCR, 'dinamicas.js'), encoding='utf-8') as f:
        ks = set(re.findall(r"\{ k: '([a-z]+)', t:", f.read()))
    if ks != set(DINAMICAS):
        malos.append('las siete de bot/dinamicas.js (%s) contra las de acá (%s)' % (sorted(ks), sorted(DINAMICAS)))
    vistos = set()
    for k in DATOS:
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
    print('  %s banners_dra: %s' % ('❌' if malos else '✅', 'hay %d mal' % len(malos) if malos else '%d banners, cada uno distinto y con el UL' % len(DATOS)))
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
