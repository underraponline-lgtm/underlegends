# -*- coding: utf-8 -*-
"""INDEX.HTML, ENTERO: la cáscara donde se monta la página (React, `web/`).

    python web/montar.py            rehace bot/paginas/index.html desde acá (sus metas se conservan)
    python web/montar.py --script   rehace SÓLO el script del principio (lo mismo, de a una parte)

Nació el 29/09/2026 para ENCHUFAR el Inicio nuevo a la página de hoy (`app.js`): agregaba el CSS que apagaba el marco
viejo, `#inicio-nuevo` y un script que decidía, antes de dibujar, si la ruta era del Inicio nuevo o de la vieja. El
27/10/2026 se fue `app.js` (la tanda 4 del remake; Dlx: «Borra la tanda 4 entonces»), y con él las vistas viejas:
desde entonces esto arma la página ENTERA, que es poco:

1. El `<head>` de siempre (título, metas para Discord, manifiesto): se toma del index.html que hay, tal cual.
2. Las fuentes (`/inicio/inicio.css`), el CSS de la cáscara (`CSS`: el fondo, la pantalla de carga y el aviso de
   «no pude cargar») y el script del principio (`script()`): las rutas de verdad, el permiso de Discord fuera de la
   dirección y el plan B.
3. En el `<body>`: la pantalla de carga, `#inicio-nuevo` (ahí se monta la app, en un shadow root: web/src/main.jsx),
   el aviso de «No pude cargar los datos» y los scripts — la cañería que la app escucha (comun, cuenta, tienda,
   social, datos y nucleo.js, que es lo que quedó de app.js) y después la app.

⚠️ SIN DATOS NO HAY PÁGINA EN BLANCO: si `/api/lobby` no contesta, si la app no se monta en 8 s o se rompe entera,
sale «No pude cargar los datos» con «Reintentar» (`__sinPagina()`). Antes eso lo hacía el Inicio viejo, que quedaba
escondido de respaldo; es lo que mira `herramientas/web_en_borde.py`.
"""
import hashlib
import io
import json
import os
import re
import sys

WEB = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(WEB)
PAG = os.path.join(BASE, 'bot', 'paginas')
MARCA = 'inicio-nuevo'

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

#: el CSS de la cáscara: lo que hay fuera de la app. La base del documento es la que ponía estilo.css (que se fue con
#: app.js): lo que hereda la app adentro de su shadow root —el color y la letra— tiene que seguir siendo lo mismo
CSS = '''*{margin:0;padding:0;box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth;scroll-padding-top:0}
html.calma{scroll-behavior:auto}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
body{background:#030304;color:#EDEDF2;overflow-x:hidden;font:17px/1.55 Archivo,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
#inicio-nuevo{display:block;position:relative;z-index:4}
html.sin-pagina #inicio-nuevo,html.sin-pagina #lg-carga{display:none!important}
#sin-pagina{display:none}
html.sin-pagina #sin-pagina{display:grid;min-height:100vh;min-height:100dvh;place-content:center;justify-items:center;gap:14px;padding:24px;text-align:center}
#sin-pagina img{width:72px;height:72px}
#sin-pagina .tit{max-width:none;font:900 24px/1.15 Archivo,system-ui,sans-serif;font-stretch:118%;color:#F6F6F6;text-wrap:balance}
#sin-pagina p{max-width:34em;color:#9CAAA7;font-size:16px}
#sin-pagina button{margin-top:4px;padding:12px 22px;border:0;background:#E41373;color:#F6F6F6;font:800 15px/1 Archivo,system-ui,sans-serif;
  letter-spacing:.04em;text-transform:uppercase;cursor:pointer}
#sin-pagina button:focus-visible{outline:3px solid #29B298;outline-offset:3px}
#lg-carga{display:none}
html.ini-nuevo #lg-carga{display:block;position:fixed;inset:0;z-index:1000;overflow:hidden;background:#030304;color:#F6F6F6;
  transition:opacity .35s ease,visibility 0s linear .35s}
html.ini-nuevo.lg-listo:not(.lg-carga-js) #lg-carga{opacity:0;visibility:hidden}
html.ini-nuevo.lg-fuera #lg-carga{display:none}
#lg-carga .lg-c{position:absolute;inset:0;z-index:3}
/* 🏷️ arriba a la izquierda, la marca de la bienvenida: el UL y la temporada en blanco */
#lg-carga .lg-marca{position:absolute;top:22px;left:max(56px,calc((100% - 1320px) / 2));display:flex;align-items:center;gap:10px;
  filter:drop-shadow(0 1px 6px rgba(3,3,4,.8))}
#lg-carga .lg-marca img{display:block;width:auto;height:42px}
#lg-carga .lg-marca i{width:2px;height:28px;background:rgba(246,246,246,.5)}
#lg-carga .lg-marca b{font:900 28px/1 Archivo,system-ui,sans-serif;font-stretch:125%}
/* 🎬 el título de la bienvenida, SIEMPRE EN EL MISMO LUGAR (Dlx: «como Brawl Stars, que siempre tiene su estilo pero
   diferentes fondos»): el sello, «LIGA GLOBAL» en blanco y «DE FREESTYLE» en magenta.
   ⚪ BLANCO LISO, NO RELLENO CON LA FOTO (Dlx, 13/11/2026: «los fondos de carga no deberían tener el texto de textura
   esa… simplemente color blanco»). Hasta la 4.95 iba relleno con el fondo que tocó, como el de la bienvenida; ESE de la
   bienvenida (`.bv-t-rel`, con el video) no se toca: es otra pieza */
#lg-carga .lg-logo{position:absolute;left:50%;top:max(24px,5.2vw);translate:-50% 0;display:grid;justify-items:center;gap:max(10px,.9vw);text-align:center}
#lg-carga .lg-logo::before{content:'';position:absolute;left:50%;top:50%;width:150%;height:210%;translate:-50% -50%;z-index:-1;
  background:radial-gradient(ellipse at center,rgba(3,3,4,.82) 0,rgba(3,3,4,.55) 45%,transparent 72%)}
#lg-carga .lg-sello{display:inline-block;padding:7px 12px 6px;background:#E41373;color:#fff;border-radius:2px;
  font:700 clamp(12px,1vw,17px)/1 "Barlow Condensed",system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;transform:rotate(-3deg);
  box-shadow:4px 4px 0 #29B298}
#lg-carga .lg-t{display:grid;gap:2px;font:900 clamp(30px,3.9vw,76px)/.9 Archivo,system-ui,sans-serif;font-stretch:125%;letter-spacing:.01em;
  word-spacing:.08em;white-space:nowrap;filter:drop-shadow(0 4px 16px rgba(0,0,0,.65))}
#lg-carga .lg-t1{color:#F6F6F6}
#lg-carga .lg-t2{color:#E41373;text-shadow:0 0 3px rgba(3,3,4,.85),0 0 14px rgba(3,3,4,.75)}
/* 🔦 el magenta, con su sombra (13/11/2026, Dlx: «fíjate… el contraste»). Medido letra contra lo que la rodea: «DE FREESTYLE»
   quedaba bajo 3:1 (lo mínimo para texto grande) en 11 de 78 casos, con la gente iluminada de dos batallas detrás. El
   magenta tiene poca luz propia (contra negro puro da 4,8:1), así que no alcanza con el velo del título: va su sombra */
/* ⏳ abajo al centro, la barrita celeste de la bienvenida: el consejo, el porcentaje y la barra */
#lg-carga .lg-pie{position:absolute;left:50%;bottom:max(20px,3.2vw);translate:-50% 0;width:min(560px,34vw);display:grid;gap:12px}
#lg-carga .lg-fila{display:flex;justify-content:space-between;align-items:baseline;gap:12px;text-shadow:0 1px 8px rgba(3,3,4,.9)}
/* 🔦 la marca y el consejo, con sombra (13/11/2026): con el teléfono acostado, sobre los afiches y el 3D bajaban de 4,5:1 */
/* 🎞️ LOS CONSEJOS, EL PORCENTAJE Y LA BARRA LOS MUEVE EL COMPOSITOR, no el JS (13/11/2026, Dlx: «asegúrate que esto sea
   smooth»). Mientras está la pantalla, la app se arma atrás y en un celular modesto eso traba el hilo principal 1,5–2 s
   seguidos: lo que se movía con JS se congelaba. Los consejos van en una animación de CSS (uno cada 1,3 s), la barra con
   `animate()` y el número es una TIRA con 0 %…100 % que sube a saltos (`steps`), con la misma curva que la barra */
#lg-carga .lg-tip{display:grid;min-width:0;font:700 clamp(12px,1.1vw,17px)/1.2 "Barlow Condensed",system-ui,sans-serif;letter-spacing:.16em;
  text-transform:uppercase;color:#C9C9C4}
#lg-carga .lg-tip>span{grid-area:1/1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:0}
#lg-carga .lg-tip>span:first-child{opacity:1}
#lg-carga .lg-tip>span:not(.lg-ya){animation:lg-tip 5.2s linear infinite both}
#lg-carga .lg-tip>span:nth-child(2){animation-delay:1.3s}
#lg-carga .lg-tip>span:nth-child(3){animation-delay:2.6s}
#lg-carga .lg-tip>span:nth-child(4){animation-delay:3.9s}
#lg-carga.lleno .lg-tip>span{animation:none;opacity:0}
#lg-carga.lleno .lg-tip>.lg-ya{opacity:1}
#lg-carga .lg-pct{display:block;flex:none;height:1.15em;overflow:hidden;font:900 clamp(14px,1.3vw,22px)/1.15 Archivo,system-ui,sans-serif;
  font-stretch:125%;font-variant-numeric:tabular-nums;text-align:right}
#lg-carga .lg-cifras{display:block;will-change:transform}
#lg-carga .lg-barra{position:relative;height:4px;background:rgba(246,246,246,.2);border-radius:2px;overflow:hidden}
#lg-carga .lg-barra i{position:absolute;inset:0;background:#29B298;border-radius:2px;transform-origin:0 50%;transform:scaleX(0);
  will-change:transform;transition:background-color .3s ease}
#lg-carga.lleno .lg-barra i{background:#F6F6F6}
/* 📱 el teléfono PARADO (13/11/2026): acostado (844×390) usaba estos tamaños y el título le tapaba media pantalla y la
   barra. Acostado va como la compu, que se mide por el ancho */
@media (max-width:899.98px) and (orientation:portrait){
  /* 📏 con tope por el ALTO (13/11/2026): medido por el ancho, en una tablet parada (3:4) el título bajaba hasta el 28 %
     de la pantalla y tapaba el fondo. En un teléfono (≈ 9:19,5) el ancho y el alto dan lo mismo, y queda igual */
  #lg-carga .lg-marca{top:max(16px,min(6vw,2.8vh));left:5.5vw;gap:2.4vw}
  #lg-carga .lg-marca img{height:max(24px,min(7.4vw,3.4vh))}
  #lg-carga .lg-marca i{height:max(16px,min(5vw,2.3vh))}
  #lg-carga .lg-marca b{font-size:max(18px,min(5vw,2.3vh))}
  #lg-carga .lg-logo{top:min(16vw,7.4vh);gap:min(2.4vw,1.1vh)}
  #lg-carga .lg-sello{font-size:max(11px,min(3.2vw,1.5vh))}
  #lg-carga .lg-t{font-size:min(9.4vw,4.3vh)}
  #lg-carga .lg-pie{width:82vw;bottom:calc(min(11vw,5vh) + env(safe-area-inset-bottom,0px))}
  #lg-carga .lg-tip{font-size:max(12px,min(3.6vw,1.7vh))}
  #lg-carga .lg-pct{font-size:max(14px,min(4.2vw,1.95vh))}
}
/* ✂️ el corte de salida (18/10/2026): tres capas —negra, magenta, verde— se van en diagonal; el fondo vive en la negra */
#lg-carga .lg-capa{display:none}
html.lg-carga-js #lg-carga{background:none}
html.lg-carga-js #lg-carga .lg-capa{display:block;position:absolute;left:50%;top:50%;width:130vmax;height:130vmax;margin:-65vmax 0 0 -65vmax;will-change:transform;
  transform:rotate(30deg) translateY(-5vmax)}
#lg-carga .lg-capa.n{z-index:2;background:#030304}
#lg-carga .lg-capa.m{z-index:1;background:#E41373}
#lg-carga .lg-capa.v{z-index:0;background:#29B298}
html.lg-sale #lg-carga{pointer-events:none}
html.lg-sale #lg-carga .lg-c{animation:lg-fuera .35s ease-in forwards}
html.lg-sale #lg-carga .lg-capa{will-change:transform;animation:lg-corte 1s .25s cubic-bezier(.65,0,.35,1) forwards}
html.lg-sale #lg-carga .lg-capa.m{animation-delay:.4s}
html.lg-sale #lg-carga .lg-capa.v{animation-delay:.55s}
/* 🎬 CINCO SALIDAS, UNA AL AZAR (17/11/2026, Dlx: «crea diferentes efectos de transición, ahora tenemos una sola, ¿no?»).
   Como los fondos: cada una con la misma chance (`tr-…` en #lg-carga, la elige el script de abajo). El corte de arriba
   es una; las otras cuatro van con las capas DERECHAS y del tamaño de la pantalla (`tr-plano`), y todas se mueven sólo
   con transform y opacity, como el corte, así no se traban aunque la app se esté armando atrás:
   · barrido  las tres capas se van a la izquierda, una detrás de otra (negra, magenta, verde)
   · caída    se caen para abajo, igual de escalonadas
   · telón    la foto se abre al medio como un telón, y detrás se abren la magenta (izquierda) y la verde (derecha).
              La mitad derecha es una copia de la capa con la foto (`.n.d`), recortada con un clip-path QUIETO
   · flash    el flash de una foto: un destello blanco y la foto que se acerca al MC (`--fo`, donde está su cara) y se
              va. Un solo destello, corto y no al blanco entero (.7): no es un parpadeo
   Con «Menos animaciones» o «reducir movimiento», todas son el fundido de siempre (abajo) */
html.lg-carga-js #lg-carga.tr-plano .lg-capa{left:0;top:0;width:100%;height:100%;margin:0;transform:none}
html.lg-carga-js #lg-carga.tr-plano .lg-foto{transform:none}
html.lg-sale #lg-carga.tr-barrido .lg-capa{animation:lg-barre .85s .2s cubic-bezier(.65,0,.35,1) forwards}
html.lg-sale #lg-carga.tr-caida .lg-capa{animation:lg-cae .85s .2s cubic-bezier(.6,0,.4,1) forwards}
html.lg-sale #lg-carga.tr-barrido .lg-capa.m,html.lg-sale #lg-carga.tr-caida .lg-capa.m{animation-delay:.32s}
html.lg-sale #lg-carga.tr-barrido .lg-capa.v,html.lg-sale #lg-carga.tr-caida .lg-capa.v{animation-delay:.44s}
#lg-carga.tr-telon .lg-capa.n.i,#lg-carga.tr-telon .lg-capa.m{clip-path:inset(0 50% 0 0)}
#lg-carga.tr-telon .lg-capa.n.d,#lg-carga.tr-telon .lg-capa.v{clip-path:inset(0 0 0 calc(50% - 1px))}
html.lg-sale #lg-carga.tr-telon .lg-capa.n.i,html.lg-sale #lg-carga.tr-telon .lg-capa.m{animation:lg-abre-i .9s .2s cubic-bezier(.7,0,.3,1) forwards}
html.lg-sale #lg-carga.tr-telon .lg-capa.n.d,html.lg-sale #lg-carga.tr-telon .lg-capa.v{animation:lg-abre-d .9s .2s cubic-bezier(.7,0,.3,1) forwards}
html.lg-sale #lg-carga.tr-telon .lg-capa.m,html.lg-sale #lg-carga.tr-telon .lg-capa.v{animation-delay:.34s}
#lg-carga .lg-flash{display:none}
#lg-carga.tr-flash .lg-flash{display:block;position:absolute;inset:0;z-index:4;background:#F6F6F6;opacity:0;pointer-events:none}
#lg-carga.tr-flash .lg-capa.m,#lg-carga.tr-flash .lg-capa.v{display:none}
html.lg-carga-js #lg-carga.tr-flash .lg-capa.n{transform-origin:var(--fo,50% 45%)}
html.lg-sale #lg-carga.tr-flash .lg-flash{animation:lg-flash .75s .12s ease-out forwards}
html.lg-sale #lg-carga.tr-flash .lg-capa.n{animation:lg-acerca .8s .12s cubic-bezier(.5,0,.75,0) forwards}
/* 🌅 QUE EMPIECE DE A POCO (Dlx, 12/11/2026: «se lagea un poquito cuando la página de carga empieza… que empiece poco a
   poco»). Tironeaba por tres cosas a la vez: el título salía con la letra del sistema y saltaba a la nuestra al llegar,
   todo entraba en el mismo instante en que la página baja su código, y el relleno del título se movía (repintarlo en
   cada cuadro). Ahora nada aparece hasta que están las letras (`va`: document.fonts.ready, o 0,7 s), y entra en
   escalera: la marca, el título, el sello y la barra; la foto, con un fundido largo, recién decodificada.
   🔴 Y ESO SOLO NO ALCANZÓ (13/11/2026): medido con un trace (CPU ×4), la app se arma en UNA tarea de 1,7 s que
   arrancaba a los 1,36 s, justo después de `va`: la escalera no llegaba a empezar y la pantalla quedaba en negro hasta
   los ~3 s. Ahora la app ESPERA a que la pantalla entre (`__lgApp`, ver SCRIPTS) y todo lo que se mueve después lo
   anima el compositor, que sigue andando aunque el hilo principal esté trabado */
#lg-carga .lg-marca,#lg-carga .lg-sello,#lg-carga .lg-t,#lg-carga .lg-pie{opacity:0}
#lg-carga.va .lg-marca{animation:lg-sube .8s ease-out .05s both}
#lg-carga.va .lg-t{animation:lg-sube 1s cubic-bezier(.2,.7,.2,1) .2s both}
#lg-carga.va .lg-sello{animation:lg-sello .8s cubic-bezier(.2,.7,.3,1) .7s both}
#lg-carga.va .lg-pie{animation:lg-sube .8s ease-out .9s both}
#lg-carga.va.quieto .lg-marca,#lg-carga.va.quieto .lg-sello,#lg-carga.va.quieto .lg-t,#lg-carga.va.quieto .lg-pie{opacity:1}
@keyframes lg-sube{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes lg-sello{from{opacity:0;transform:rotate(-3deg) scale(1.25)}to{opacity:1;transform:rotate(-3deg)}}
@keyframes lg-tip{0%{opacity:0;transform:translateY(.4em)}5%,22%{opacity:1;transform:none}27%,100%{opacity:0;transform:translateY(-.4em)}}
@keyframes lg-fuera{to{transform:scale(1.14);opacity:0}}
@keyframes lg-corte{to{transform:rotate(30deg) translateY(-125vmax)}}
@keyframes lg-barre{to{transform:translateX(-101%)}}
@keyframes lg-cae{to{transform:translateY(101%)}}
@keyframes lg-abre-i{to{transform:translateX(-51%)}}
@keyframes lg-abre-d{to{transform:translateX(51%)}}
@keyframes lg-flash{0%{opacity:0}14%{opacity:.7}100%{opacity:0}}
@keyframes lg-acerca{to{transform:scale(1.3);opacity:0}}
@keyframes lg-grano{0%,100%{transform:none}20%{transform:translate3d(-3%,2%,0)}40%{transform:translate3d(2%,-3%,0)}60%{transform:translate3d(-2%,-1%,0)}80%{transform:translate3d(3%,3%,0)}}
@media (prefers-reduced-motion: reduce){
  #lg-carga *{animation:none!important}
  html.lg-sale #lg-carga{opacity:0;transition:opacity .25s ease}
}
html.calma #lg-carga *{animation:none!important}
html.calma.lg-sale #lg-carga{opacity:0;transition:opacity .25s ease}'''


#: 🔤 las dos letras de la pantalla de carga (el título, la marca y el número en Archivo; el sello y los consejos en
#: Barlow Condensed 700). Se piden en el <head>, antes que nada: si llegan tarde, el título sale con la letra del sistema
#: y salta. Tienen que ser las MISMAS direcciones que pide /inicio/inicio.css, o se bajarían dos veces
FUENTES_CARGA = ('archivo-latin-wdth-normal.woff2', 'barlow-condensed-latin-700-normal.woff2')


def conf_carga():
    """Lo que la pantalla de carga sabe de los fondos: de dónde salen (R2), la temporada, cuáles hay y qué precargar.
    Los fondos los arma herramientas/fondos_carga.py y viven en R2; cuáles hay lo dice web/carga.json."""
    import json
    conf = json.load(io.open(os.path.join(WEB, 'carga.json'), encoding='utf-8'))
    sw = io.open(os.path.join(BASE, 'bot', 'subir_web.py'), encoding='utf-8').read()
    r2 = re.search(r"^R2 = '([^']+)'", sw, re.M)
    if not r2:
        raise SystemExit('🔴 no encontré R2 en bot/subir_web.py: la pantalla de carga no sabe de dónde sacar los fondos')
    # 📦 qué páginas se precargan ya no va acá: lo sabe la app (`window.__lgPrecargar`, App.jsx). Cada pedazo lleva su
    # huella en el nombre desde el 16/11/2026 (web/src/version.js), y una lista escrita en index.html quedaba vieja en
    # cuanto alguien construía sin volver a correr este archivo
    # 🎯 dónde está la cara del MC en cada batalla, en la imagen de cada formato (comun/foco_carga.py, 17/11/2026): la
    # página encuadra con eso en vez de centrar (ver `encuadre()`)
    if BASE not in sys.path:
        sys.path.insert(0, BASE)
    from comun import foco_carga
    fo = {b['id']: {f: foco_carga.caja(b, f) for f in foco_carga.ASPECTO} for b in conf['batallas'] if b.get('cara')}
    # 🎬 los momentos, agrupados por video (Dlx, 12/11/2026: «en la batalla cada video tenga su porcentaje»): la página
    # elige el video y después uno de sus momentos, así un video con tres no sale más que uno con dos
    bv = {}
    for b in conf['batallas']:
        bv.setdefault(b['video'], []).append(b['id'])
    # 🧱 y la tarjeta del #1 de la pared de tarjetas (el fondo 3), que se encuadra igual que una cara
    p3 = {f: foco_carga.caja_pared(conf, f) for f in ('pc', 'cel')} if conf.get('pared') else {}
    return json.dumps({'r2': r2.group(1), 't': conf['temporada'], 'v': conf.get('v', 1), 'f': conf['fondos'], 'bv': list(bv.values()),
                       'fo': fo, 'p3': p3}, ensure_ascii=False, separators=(',', ':')), conf['temporada'].upper()


def dueno():
    """El Discord ID de Dlx, de su lugar en la página (`DUENO` de web/src/liga.js, el mismo de bot/avisos.js)."""
    m = re.search(r"export const DUENO = '(\d+)'", io.open(os.path.join(WEB, 'src', 'liga.js'), encoding='utf-8').read())
    if not m:
        raise SystemExit('🔴 no encuentro DUENO en web/src/liga.js: las visitas de Dlx volverían a contarse')
    return m.group(1)


#: 🚪 `True` la abre para todo el mundo, con o sin cuenta; `False`, sólo a quien el Dashboard le dio la puerta (`lg:nueva`)
NUEVA_PARA_TODOS = True


def listas_nueva():
    """🚪 Qué rutas abre la página nueva: `bot/paginas/nueva/listas.json`, que escribe su build (web/vite.nueva.config.js).
    Sin ese archivo no hay página nueva: el selector contesta siempre «inicio»."""
    p = os.path.join(PAG, 'nueva', 'listas.json')
    if not os.path.isfile(p) or not os.path.isfile(os.path.join(PAG, 'nueva', 'nueva.js')):
        return {'listas': [], 'alias': {}, 'hoy': []}
    d = json.load(io.open(p, encoding='utf-8'))
    t = json.load(io.open(os.path.join(WEB, 'src', 'nueva', 'rutas.json'), encoding='utf-8'))
    # las que siguen siendo de la página de hoy: las que la nueva no lleva (el kit de los socios, las imágenes para
    # compartir) y cualquiera de la tabla cuya página no esté. Una que no existe va al Lobby de la nueva
    hoy = t['de_hoy'] + sorted(p for p in t['paginas'] if p not in d.get('listas', []))
    pz = os.path.join(PAG, 'nueva', 'pedazos.json')
    return {'pz': json.load(io.open(pz, encoding='utf-8')) if os.path.isfile(pz) else None, 'todos': int(NUEVA_PARA_TODOS), 'hoy': hoy, 'quietas': t['quietas'], 'cuenta': t['cuenta_con_todo'], 'listas': [str(x) for x in d.get('listas', [])], 'alias': {str(k): str(v) for k, v in d.get('alias', {}).items()}}


#: 🚪 QUÉ APP BAJA ESTA VISITA: la de hoy (`inicio`) o la nueva (`nueva`). Síncrono y sin red, lo primero de la página.
#: La marca `lg:nueva` la guarda la app cuando `/api/avisos/racha` dice `nueva: 1` (web/src/racha.js y
#: web/src/nueva/App.jsx), para ESA cuenta y por 7 días. `?nueva=0` vuelve a la de hoy lo que dure la pestaña.
#: ⚠️ La vuelta de entrar (`#access_token=…`) abre la de hoy mientras la nueva esté escondida (todavía no se sabe quién es);
#: abierta para todos, la nueva: la cañería que la atiende es la misma (cuenta.js). Con ese pedido en curso no se recarga
#: (`__lgEntrando`, bot/paginas/cuenta.js): el permiso se gasta una vez.
SELECTOR = """(function () {
  var N = @NUEVA@;
  function tramo() {
    var r = /^#\\//.test(location.hash) ? location.hash.slice(2)
      : location.pathname.replace(/^\\/freestyle-rap/i, '').replace(/^\\/+/, '');
    var p = r.split('?')[0].split('/'), dos = p.slice(0, 2).join('/');
    if (p.length > 1 && N.alias[dos]) return N.alias[dos].split('/')[0];
    if (N.alias[p[0]]) return N.alias[p[0]].split('/')[0];
    return p[0] || '';
  }
  function cual() {
    try {
      if (!N.listas.length) return 'inicio';
      var vuelve = /^#(access_token|error)=/.test(location.hash) || !!window.__vueltaDC;
      if (vuelve && !N.todos) return 'inicio';
      // ✏️ `&mods=lapices` (el lápiz de la página nueva, web/src/nueva/moderar.jsx): la de hoy arranca con eso prendido. Es lo que se ve; lo que
      // cada uno puede lo decide el Worker
      var md = /[?&]mods=(lapices|prueba|dinero|pase)(&|$)/.exec(location.search);
      if (/[?&]nueva=0/.test(location.search)) {
        sessionStorage.setItem('lg:nueva-no', '1');
        if (md) {
          var mo = JSON.parse(sessionStorage.getItem('lg:mods') || '{}') || {};
          mo[md[1]] = true;
          sessionStorage.setItem('lg:mods', JSON.stringify(mo));
          history.replaceState(history.state, '', location.pathname + location.hash);
        }
      }
      if (sessionStorage.getItem('lg:nueva-no')) return 'inicio';
      var m = JSON.parse(localStorage.getItem('lg:nueva') || 'null');
      var dc = JSON.parse(localStorage.getItem('lg:dc') || 'null');
      if (N.todos) return vuelve || N.hoy.indexOf(tramo()) < 0 ? 'nueva' : 'inicio';
      if (!m || !dc || String(m.id) !== String(dc.id) || Date.now() - m.t > 7 * 864e5) return 'inicio';
      return N.hoy.indexOf(tramo()) < 0 ? 'nueva' : 'inicio';
    } catch (e) { return 'inicio'; }
  }
  var C = window.__lgCual = cual();
  window.__lgToca = cual;   // cuál toca ahora: lo pregunta cuenta.js al terminar de entrar
  // 🚪 quien llega por primera vez, por la portada y sin nada guardado, empieza en la Entrada (como en la maqueta). Va en el
  // mismo lugar del historial: «atrás» no rebota. Con un link a otra cosa, va directo a eso
  try {
    if (C === 'nueva' && N.todos && tramo() === '' && !location.hash && !/[?&]h(istoria)?=/.test(location.search) && !localStorage.getItem('lg:tuto') &&
      !['lg:visita', 'lg:dc', 'lg:yo', 'lg:historias2', 'lg:historias', 'lg:cambios', 'lg:sigo', 'lg:ajustes'].some(function (k) { return localStorage.getItem(k) != null; }))
      { window.__lgDeInicio = 1; history.replaceState(history.state, '', '/freestyle-rap/entrada' + location.search); }   // `recordarQuien()` de cuenta.js
  } catch (e) {}
  // 🤫 las páginas quietas no llevan pantalla de carga (`quietas` de web/src/nueva/rutas.json; ver `esQuieta()` en rutas.js)
  // 🚪 menos la Entrada la primerísima vez: ahí sale la pantalla con «¿Estás listo?», que es lo que le da sonido al iPhone (Dlx,
  // 01/01/2027: «es simplemente la primera persona que entra en la portada… nunca más se debería mostrar»). A un buscador, a un
  // programa y a quien apagó los sonidos o ahorra datos no se le pregunta: entran directo
  window.__lgPuerta = false;
  try {
    window.__lgPuerta = C === 'nueva' && tramo() === 'entrada' && localStorage.getItem('lg:listo') !== '1' && !/^#(access_token|error)=/.test(location.hash) &&
      navigator.webdriver !== true && !/bot|crawl|spider|slurp|facebookexternalhit|preview|lighthouse/i.test(navigator.userAgent) &&
      !(navigator.connection && navigator.connection.saveData) && !(JSON.parse(localStorage.getItem('lg:ajx') || 'null') || {}).callado;
  } catch (e) {}
  window.__lgQuieta = C === 'nueva' && !window.__lgPuerta && (function () {
    var t = tramo();
    if (t !== 'cuenta') return (N.quietas || []).indexOf(t) >= 0;
    var r = /^#\\//.test(location.hash) ? location.hash.slice(2) : location.pathname.replace(/^\\/freestyle-rap/i, '').replace(/^\\/+/, '');
    return (N.cuenta || []).indexOf((r.split('?')[0].split('/')[1] || '')) < 0;
  })();
  // con la página abierta para todos, la línea de «página de prueba» no va (web/src/nueva/probando.jsx)
  window.__lgTodos = N.todos ? 1 : 0;
  // el código de la app elegida se baja ya; corre cuando la pantalla de carga entró (ver SCRIPTS)
  try {
    // ⏳ PERO ANTES, LA PANTALLA DE CARGA (31/12/2026): es lo primero que se ve y pesa 13 KB. Se pedía detrás de las treinta y pico
    // piezas de la página, y con internet de celular la pantalla quedaba en negro hasta los 3,4 s
    if (C === 'nueva' && !window.__lgQuieta) [['script', 'js'], ['style', 'css']].forEach(function (x) {
      var k = document.createElement('link');
      k.rel = 'preload'; k.as = x[0]; k.href = '/nueva/carga.' + x[1] + '?v=@CGV@'; k.setAttribute('fetchpriority', 'high');
      document.head.appendChild(k);
    });
    var l = document.createElement('link');
    l.rel = 'modulepreload'; l.href = C === 'nueva' ? '/nueva/nueva.js' : '/inicio/inicio.js';
    document.head.appendChild(l);
    // 🚀 y las piezas de la página que se está abriendo, junto con él (`pedazos.json`, web/vite.nueva.config.js)
    if (C === 'nueva' && N.pz) (N.pz.p[N.pz.s[tramo()] || 'lobby'] || []).forEach(function (i) {
      var x = document.createElement('link');
      x.rel = 'modulepreload'; x.href = '/nueva/nueva-' + N.pz.n[i] + '.js';
      document.head.appendChild(x);
    });
    // 🚪 la Entrada empieza con una foto a todo el ancho, y el navegador no la pedía hasta tener el código entero: va junto con él
    // (31/12/2026: en un teléfono de gama media la portada tardaba 12,5 s en verse completa)
    if (C === 'nueva' && tramo() === 'entrada') ['mano-corte', 'mano-fondo'].forEach(function (n, i) {
      var f = document.createElement('link');
      f.rel = 'preload'; f.as = 'image'; // en el celular, la copia chica: la misma dirección que arma `fotoWeb()` (web/src/cel.js), o se baja dos veces
      f.href = (window.matchMedia && matchMedia('(max-width:700px)').matches ? '/escenas/cel/' : 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/web/') + n + '.webp';
      if (!i) f.setAttribute('fetchpriority', 'high');
      document.head.appendChild(f);
    });
  } catch (e) {}
  // 🔀 una página que la otra app tiene: se recarga y abre la correcta. La dirección ya cambió cuando sale `lg:dir`, así
  // que «atrás» también funciona. Registrado antes que nucleo.js y que la app: corta el aviso para que nadie enrute
  window.addEventListener('lg:dir', function (e) {
    if (window.__lgEntrando) return;
    if (cual() !== C) { e.stopImmediatePropagation(); location.reload(); }
  });
})();
"""

#: 📊 LAS VISITAS QUE NO SON GENTE NO SE LE MANDAN A CLOUDFLARE (25/11/2026, Dlx: «all of them», el #5). Medido en Web
#: Analytics, 7 días: ~15.100 visitas de «ChromeHeadless» (los chequeos de GitHub en Linux y las pruebas de la PC en
#: Windows) contra un puñado de gente de verdad, que además se muestrea más grueso cuanto más tráfico hay. El contador lo
#: pega Cloudflare solo en cada página, así que no se puede sacar: lo que no sale es lo que manda. Con un navegador
#: manejado por un programa (`navigator.webdriver`, lo mismo que errores.js y App.jsx) o con la cuenta de Dlx (`lg:dc`),
#: lo que va a Cloudflare (`cdn-cgi/rum`, por sendBeacon, XHR o fetch) se contesta acá sin salir; lo demás pasa igual
SIN_RUM = """(function () {
  var dlx = false;
  try { var dc = JSON.parse(localStorage.getItem('lg:dc') || 'null'); dlx = !!dc && String(dc.id) === '@DUENO@'; } catch (e) { /* sin almacenamiento */ }
  if (navigator.webdriver !== true && !dlx) return;
  var rum = /cloudflareinsights|cdn-cgi.rum/;
  window.__sinRum = true;
  try {
    var sb = navigator.sendBeacon && navigator.sendBeacon.bind(navigator);
    if (sb) navigator.sendBeacon = function (u, d) { return rum.test(String(u)) ? true : sb(u, d); };
  } catch (e) { /* sigue */ }
  try {
    var op = XMLHttpRequest.prototype.open, se = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (m, u) { this.__sinRum = rum.test(String(u)); return op.apply(this, arguments); };
    XMLHttpRequest.prototype.send = function () { if (this.__sinRum) return; return se.apply(this, arguments); };
  } catch (e) { /* sigue */ }
  try {
    var f = window.fetch;
    if (f) window.fetch = function (u) { return rum.test(String((u && u.url) || u)) ? Promise.resolve(new Response(null, { status: 204 })) : f.apply(this, arguments); };
  } catch (e) { /* sigue */ }
})();
"""


def carga_nueva():
    """🎬 La pantalla de carga de la página nueva (web/src/nueva/carga): `(js, css, huella)`. Va en dos archivos aparte, que
    sólo pide quien abre la nueva: la de hoy no pesa ni cambia un byte por esto."""
    d = os.path.join(WEB, 'src', 'nueva', 'carga')
    lee = lambda n: io.open(os.path.join(d, n), encoding='utf-8').read()
    molde = lee('molde.html').strip().replace('\\', '\\\\').replace("'", "\\'").replace('\n', '')
    js = lee('carga.js')
    if js.count('@MOLDE@') != 1:
        raise SystemExit('🔴 carga.js tiene que traer @MOLDE@ una vez')
    js, css = js.replace('@MOLDE@', molde).replace('@FIN1@', fin_ms('T1')), lee('carga.css')
    return js, css, hashlib.sha256((js + css).encode('utf-8')).hexdigest()[:8]


def cabeza_carga():
    """🚀 LO PRIMERO DE LA PANTALLA DE CARGA, EN EL <head> Y ANTES DE LA HOJA DE ESTILOS (13/11/2026). Un <script> que
    viene después de una hoja de estilos espera a que baje; acá no espera nada, así que el fondo sale a pedirse a los
    ~0,2 s en vez de a los ~0,6 (medido con un trace, CPU ×4). Lo mismo las dos letras y el código de la app, que se
    baja ya pero NO corre hasta que la pantalla entró (ver SCRIPTS)."""
    css = io.open(os.path.join(PAG, 'inicio', 'inicio.css'), encoding='utf-8').read()
    for f in FUENTES_CARGA:
        if not os.path.isfile(os.path.join(PAG, 'inicio', 'f', f)) or ('/inicio/f/' + f) not in css:
            raise SystemExit('🔴 la letra %s no está en /inicio/f/ o inicio.css no la pide así: la pantalla de carga la '
                             'precargaría de balde' % f)
    c, _ = conf_carga()
    letras = ''.join('<link rel="preload" href="/inicio/f/%s" as="font" type="font/woff2" crossorigin>\n' % f
                     for f in FUENTES_CARGA)
    return (letras + '<script>\n' + SELECTOR.replace('@NUEVA@', json.dumps(listas_nueva(), ensure_ascii=False)).replace('@CGV@', carga_nueva()[2]) +
            SIN_RUM.replace('@DUENO@', dueno()) + """(function () {
  // 🎲 EL FONDO, ELEGIDO YA: cada uno con la misma chance; en «La batalla», cada video con la suya (Dlx, 12/11/2026)
  var C = window.__lgC = @CONF@;
  // 🎬 LA RECARGA DE UNA VERSIÓN NUEVA (`lg:estreno`, web/src/novedad.jsx, 20/11/2026): se lee y se borra ACÁ, lo primero
  // de todo, y su dirección (`?_v=7.18`, que la hace otra dirección para el navegador) vuelve a ser la de siempre antes
  // de que nadie la lea. El fondo es el mismo del aviso (`f`): la foto que crecía hasta llenar la pantalla sigue ahí
  var E = null;
  try { var es = sessionStorage.getItem('lg:estreno'); if (es) { sessionStorage.removeItem('lg:estreno'); E = window.__lgEstreno = JSON.parse(es) || {}; } } catch (e) {}
  try {
    if (/[?&]_v=/.test(location.search)) {
      history.replaceState(history.state, '', location.pathname + location.search.replace(/[?&]_v=[^&#]*/, '').replace(/^&/, '?') + location.hash);
    }
  } catch (e) {}
  if (window.__lgCual === 'nueva') {
    // 🎬 LA CARGA DE LA NUEVA (web/src/nueva/carga): ocho fondos, de un mazo barajado que no repite hasta que pasaron todos
    var mazo = window.__lgMazo = function (k, L) {
      var m = [], u = '', i, j, x;
      try { u = localStorage.getItem(k + ':u') || ''; m = JSON.parse(localStorage.getItem(k) || '[]').filter(function (y) { return L.indexOf(y) >= 0; }); } catch (e) { m = []; }
      if (!m.length) {
        m = L.slice();
        for (i = m.length; i > 1;) { j = Math.floor(Math.random() * i--); x = m[i]; m[i] = m[j]; m[j] = x; }
        if (m[0] === u) m.push(m.shift());
      }
      x = m.shift();
      try { localStorage.setItem(k, JSON.stringify(m)); localStorage.setItem(k + ':u', x); } catch (e) {}
      return x;
    };
    if (window.__lgQuieta) return;
    var cg = window.__lgCgForzar || mazo('lg:mazo-f', ['afiches', 'competitivo', 'pared', 'batalla', 'llave', 'disco', 'crews', 'calle']);
    var fo = innerWidth / Math.max(1, innerHeight) < 0.8 ? 'cel' : 'pc';
    window.__lgCg = { n: cg, r2: C.r2, src: C.r2 + '/web/cg-' + cg + '-' + fo + '.webp?v=@CGV@' };
    // (su código y su estilo los pidió el SELECTOR, antes que las piezas de la página)
    var lf = document.createElement('link'); lf.rel = 'preload'; lf.as = 'image'; lf.href = window.__lgCg.src; lf.setAttribute('fetchpriority', 'high'); document.head.appendChild(lf);
    return;
  }
  try {
    var n = C.f[Math.floor(Math.random() * C.f.length)];
    var vid = n === 2 && C.bv ? C.bv[Math.floor(Math.random() * C.bv.length)] : null;
    var bat = vid ? vid[Math.floor(Math.random() * vid.length)] : '';
    var ef = E && typeof E.f === 'string' ? E.f : '';
    if (/^\\d$/.test(ef) && C.f.indexOf(+ef) >= 0) { n = +ef; bat = ''; }
    else if (/^2-[\\w-]+$/.test(ef) && C.f.indexOf(2) >= 0 && [].concat.apply([], C.bv || []).indexOf(ef.slice(2)) >= 0) { n = 2; bat = ef.slice(2); }
    var nom = n === 2 ? '2-' + bat : String(n);
    var asp = innerWidth / Math.max(1, innerHeight), fmt = asp < 0.8 ? 'cel' : 'pc';
    // 📐 la batalla trae además la de la tablet parada (de 0,6 a 0,8: antes se estiraba la del teléfono) y la de las
    // pantallas de más de 2900 px reales, como una Mac de 1440×900 (comun/foco_carga.py). Los otros fondos, dos
    if (bat) {
      if (asp >= 0.6 && asp < 0.8) fmt = 'tab';
      else if (fmt === 'pc' && Math.max(innerWidth, innerHeight * 16 / 9) * (window.devicePixelRatio || 1) > 2900) fmt = 'hd';
    }
    // 🎯 la cara del MC en esta imagen, para encuadrarla (ver `encuadre()` en la pantalla de carga)
    window.__lgCara = (bat && C.fo && C.fo[bat] && C.fo[bat][fmt]) || (n === 3 && C.p3 && C.p3[fmt]) || null;
    var d = new Date(), dia = d.getUTCFullYear() * 1e4 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
    var src = window.__lgFondo = C.r2 + '/carga/' + C.t + '/' + nom + '-' + fmt + '.webp?d=' + dia + '-' + (C.v || 1);
    var l = document.createElement('link');
    l.rel = 'preload'; l.as = 'image'; l.href = src;
    l.setAttribute('fetchpriority', 'high');
    document.head.appendChild(l);
  } catch (e) { /* sin fondo: la pantalla sale en negro, con el título y la barra */ }
})();
</script>
""".replace('@CONF@', c).replace('@CGV@', carga_nueva()[2]))


def fin_ms(cual):
    """El cierre de esa temporada (`comun/temporada.fin()`) en milisegundos, para el navegador. «0» si no tiene fecha."""
    if BASE not in sys.path:
        sys.path.insert(0, BASE)
    from comun import temporada
    f = temporada.instante(temporada.fin(cual.lower()))
    return str(int(f.timestamp() * 1000)) if f else '0'


#: ⏳ LA PANTALLA DE CARGA (Dlx, 17/10/2026: «¿y si hacemos una pestaña de carga?»): lo primero del <body>. Desde el
#: 12/11/2026, con los fondos de la temporada (Dlx: «como lo hace Brawl Stars pero con nuestros integrantes»)
def html_carga():
    """La pantalla de carga: el HTML y su script. El fondo ya lo eligió `cabeza_carga()` (`__lgFondo`)."""
    _, temp = conf_carga()
    tips = ''.join('<span>%s</span>' % t for t in
                   ('Cargando el ranking', 'Preparando las llaves', 'Contando los puntos', 'Buscando tus tarjetas'))
    return ("""<body>
<!-- ⏳ LA PANTALLA DE CARGA (Dlx, 17/10/2026: «¿y si hacemos una pestaña de carga?»). Va en el HTML y no en la app: se ve
     al instante, también con 3G lento. Se va cuando la app tiene los datos (`lg-listo`, App.jsx) y terminó de
     acomodarse, o cuando sale el aviso de «no pude cargar» (`sin-pagina`). La pone web/montar.py.
     🎲 LOS FONDOS (Dlx, 12/11/2026): cinco por temporada, cada uno con la misma chance, y en «La batalla» cada video con
     su parte. Los arma herramientas/fondos_carga.py y viven en R2 (carga/<temporada>/); cuáles hay, web/carga.json.
     El título, la marca y la barra son los de la bienvenida y van SIEMPRE en el mismo lugar: cambia el fondo, no el estilo.
     ⏳ 4 SEGUNDOS LA PRIMERA VEZ (Dlx: «que la página se demore un poco más… para que se contemple»), mientras se
     precarga todo; si vuelve en los siguientes 30 minutos (`lg:carga`), lo que tarde en cargar.
     🎞️ SUAVE (Dlx, 13/11/2026: «asegúrate que esto sea smooth»): la app espera a que la pantalla entre, y lo que se
     mueve después lo anima el compositor, que no se traba cuando la app se arma atrás.
     ✂️ Y SE VA CON UNA DE CINCO SALIDAS (17/11/2026; hasta ahí, sólo el corte del 18/10): el corte en diagonal, el
     barrido, la caída, el telón y el flash, al azar. Tres capas —negra, magenta, verde—; el fondo vive en la negra. -->
<div id="lg-carga" aria-hidden="true"><i class="lg-capa v"></i><i class="lg-capa m"></i><i class="lg-capa n"><b class="lg-foto"><b class="lg-img"></b><b class="lg-velo"></b><svg class="lg-grano"><filter id="lg-gr"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#lg-gr)"/></svg></b></i><i class="lg-flash"></i><div class="lg-c"><span class="lg-marca"><img src="/ul-blanco.png" alt="" width="160" height="130"><i></i><b>@TEMP@</b></span><div class="lg-logo"><span class="lg-sello">Temporada @NUM@ · en juego</span><span class="lg-t"><span class="lg-t1">LIGA GLOBAL</span><span class="lg-t2">DE FREESTYLE</span></span></div><div class="lg-pie"><div class="lg-fila"><span class="lg-tip">@TIPS@<span class="lg-ya">Listo</span></span><b class="lg-pct"><span class="lg-cifras">0%</span></b></div><span class="lg-barra"><i></i></span></div></div></div>
<script>
(function () {
  var h = document.documentElement, el = document.getElementById('lg-carga');
  // 🚦 LA APP ESPERA A QUE LA PANTALLA ENTRE (ver `__lgApp`, al final de la página): `entro()` la suelta. Si algo de
  // acá falla, la suelta igual: una pantalla de carga rota no puede dejar a nadie sin página
  var entro = function () {
    if (window.__lgEntro) return;
    window.__lgEntro = true;
    if (window.__lgApp) window.__lgApp();
  };
  // 🇬🇧 la de antes no tiene carga en inglés: sus consejos están en castellano (la nueva sí: web/src/nueva/carga)
  var sinCarga = h.classList.contains('lg-en') && window.__lgCual !== 'nueva';
  if (sinCarga) h.classList.add('lg-fuera');
  if (!el || !h.classList.contains('ini-nuevo') || sinCarga) { entro(); return; }
  // 🤫 ni en las páginas quietas de la nueva: la página sale directo, y las demás se precargan cuando ya se ve
  if (window.__lgQuieta) {
    h.classList.add('lg-fuera');
    entro();
    setTimeout(function () { var cx = navigator.connection; if (!(cx && (cx.saveData || /2g/.test(cx.effectiveType || ''))) && window.__lgPrecargar) window.__lgPrecargar(); }, 6000);
    return;
  }
  // 🎬 la nueva trae la suya (web/src/nueva/carga/carga.js). Si no llega, esta pantalla se va cuando la app tiene los datos
  if (window.__lgCual === 'nueva') {
    document.write('<link rel="stylesheet" href="/nueva/carga.css?v=@CGV@"><script src="/nueva/carga.js?v=@CGV@"><\\/script>');
    return;
  }
  try {
    h.classList.add('lg-carga-js');
    // 🌙 con la temporada cerrada ya no está en juego (comun/temporada.fin())
    if (@FIN@ && Date.now() >= @FIN@) el.querySelector('.lg-sello').textContent = 'Temporada @NUM@';
    var C = window.__lgC || { p: [] }, src = window.__lgFondo || '';
    var t0 = Date.now(), quieto = false, primera = true;
    try { quieto = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    // 🧘 y «Menos animaciones» de Tu cuenta, que nucleo.js pone recién al llegar: acá se lee del navegador
    try { if ((JSON.parse(localStorage.getItem('lg:ajustes') || 'null') || {}).calma) { quieto = true; h.classList.add('calma'); } } catch (e) {}
    // ⏳ la primera vez, 4 s; si volvió en los últimos 30 minutos, lo que tarde
    try { primera = t0 - (+localStorage.getItem('lg:carga') || 0) > 18e5; localStorage.setItem('lg:carga', String(t0)); } catch (e) {}
    // 🎬 LA RECARGA DE UNA VERSIÓN NUEVA ES ENTERA (20/11/2026, Dlx: «cada vez que le doy a recargar página no se recarga
    // al 100%»). «Recargar para verla» (web/src/novedad.jsx) deja `lg:estreno` y esta carga va como la primera: los 4 s
    // completos, de 0 a 100. Antes caía en «volviste hace menos de 30 min», la barra corría en 2,6 s hasta su 92 % y ahí se
    // quedaba mientras la app se armaba atrás (medido en un celular lento: 92 % quieto 6 s). El lobby de esta carga,
    // además, sale sin la caché del navegador (ver `script()`).
    // ⚠️ Y ES LA PANTALLA DE SIEMPRE (20/11/2026, Dlx: «me gustaría que las intros o las transiciones o openings sean las
    // mismas, que no cambien»). La 7.19 la vestía de estreno —franjas, el título de la versión, una salida propia— y se
    // sacó: la recarga cambia cuánto dura y de dónde salen los datos, NUNCA cómo se ve. Lo único que hereda del aviso es
    // la foto (`f`, ver `cabeza_carga()`), que es una de las de siempre y hace que el fotograma que crecía siga ahí
    if (window.__lgEstreno) primera = true;
    var MIN = primera ? 4000 : 0;
    // 🎬 la salida, al azar (ver «CINCO SALIDAS» en el CSS). `__lgTrForzar` es para las pruebas
    var SALIDAS = ['corte', 'barrido', 'caida', 'telon', 'flash'];
    var tr = window.__lgTrForzar || SALIDAS[Math.floor(Math.random() * SALIDAS.length)];
    window.__lgTr = tr;
    el.classList.add('tr-' + tr);
    if (tr !== 'corte') el.classList.add('tr-plano');
    // 🎬 y la entrada de la foto, también al azar (ver «CUATRO ENTRADAS» en CSS_FOTO). `__lgEnForzar`, para las pruebas
    var ENTRADAS = ['acerca', 'paneo', 'sube', 'golpe'];
    var en = window.__lgEnForzar || ENTRADAS[Math.floor(Math.random() * ENTRADAS.length)];
    window.__lgEn = en;
    el.classList.add('en-' + en);
    if (tr === 'telon') {
      // la mitad derecha del telón: una copia de la capa con la foto, desde ya (copiarla al salir haría dibujarla en el
      // mismo cuadro en que arranca el movimiento)
      var cn = el.querySelector('.lg-capa.n'), cd = cn.cloneNode(true);
      cn.classList.add('i'); cd.classList.add('d');
      cn.parentNode.insertBefore(cd, cn.nextSibling);
    }
    // la app no espera más que esto, aunque las letras o la foto no lleguen
    setTimeout(entro, primera ? 1400 : 700);
    var vaYa = false, fotoYa = !src;
    function entrada() {
      if (!vaYa || !fotoYa) return;
      // dos cuadros: en el primero se dibuja la escalera con la foto, y al segundo ya las tiene el compositor
      requestAnimationFrame(function () { requestAnimationFrame(entro); });
    }
    // 🌅 de a poco: nada aparece hasta que están las letras (si tardan, a los 0,7 s igual). Se piden a propósito:
    // `document.fonts.ready` contesta «listo» antes de que nadie las haya pedido
    if (quieto) el.classList.add('quieto');
    if ((src.indexOf('/3-cel.webp') > 0 || src.indexOf('/4-cel.webp') > 0) && innerWidth / Math.max(1, innerHeight) > 0.6) el.classList.add('entero');
    // 🎯 EL MC A LA VISTA EN CUALQUIER PANTALLA (17/11/2026, Dlx: «no se ve al MC, en todas las resoluciones y
    // dispositivos»). La imagen va con `cover`: una pantalla de otra forma que la imagen se come los costados o arriba y
    // abajo, y centrada se comía al MC que no estaba en el medio. Ahora la posición sale de la caja de su cara
    // (`__lgCara`, comun/foco_carga.py): la cara queda donde estaba en la imagen y, si sobra imagen arriba y abajo
    // (una tablet parada, una pantalla 21:9), se corre lo justo para quedar ENTRE EL TÍTULO Y LA BARRA, medidos acá.
    // También da `--fo`, de dónde sale el acercamiento de la foto y el del flash. Sin cara (los otros fondos), centrada
    var prop = 0;
    function encuadre() {
      var F = window.__lgCara, im0 = el.querySelector('.lg-img');
      if (!F || !prop || !im0) return;
      var W = im0.clientWidth, H = im0.clientHeight;
      if (!W || !H) return;
      var iw = W / H > prop ? W : H * prop, ih = W / H > prop ? W / prop : H;
      var ox = iw - W, oy = ih - H, px = (F[0] + F[2]) / 2, py = (F[1] + F[3]) / 2;
      if (oy > 1) {
        var t = el.querySelector('.lg-logo').getBoundingClientRect().bottom + 0.02 * H;
        var p = el.querySelector('.lg-pie').getBoundingClientRect().top - 0.02 * H;
        // `py` tiene que dejar el pie de la cara arriba de la barra (lo) y su frente debajo del título (hi); si no
        // entra entre los dos, gana el título: la cara se ve entera de los ojos para abajo
        py = Math.max(0, Math.min(1, Math.min(Math.max(py, (F[3] * ih - p) / oy), (F[1] * ih - t) / oy)));
      }
      var pos = (px * 100).toFixed(2) + '% ' + (py * 100).toFixed(2) + '%';
      [].forEach.call(el.querySelectorAll('.lg-img'), function (x) { x.style.backgroundPosition = pos; });
      var fxs = (-ox * px + (F[0] + F[2]) / 2 * iw) / W;
      el.style.setProperty('--fo', (fxs * 100).toFixed(1) + '% ' + ((-oy * py + (F[1] + F[3]) / 2 * ih) / H * 100).toFixed(1) + '%');
      // el paneo: agrandada 8 % desde la cara, sobra 8 × (1 − x) % a la derecha y 8 × x % a la izquierda; se corre para
      // el lado que tiene lugar, y nunca más de lo que sobra (si no, se ve el borde)
      el.style.setProperty('--pan', ((fxs < 0.5 ? -1 : 1) * Math.max(0, Math.min(3, 8 * (fxs < 0.5 ? 1 - fxs : fxs) - 0.5))).toFixed(2) + '%');
    }
    addEventListener('resize', encuadre);
    var va = function () { if (vaYa) return; vaYa = true; el.classList.add('va'); encuadre(); entrada(); };
    try {
      Promise.all([document.fonts.load('900 1em Archivo'), document.fonts.load('700 1em "Barlow Condensed"')]).then(va, va);
    } catch (e) { va(); }
    setTimeout(va, 700);
    // la foto, decodificada ANTES de mostrarla: decodificar 1920 px en el cuadro que entra es lo que tironea
    if (src) {
      var im = new Image();
      var mostrar = function () {
        if (fotoYa) return; fotoYa = true;
        prop = im.naturalWidth && im.naturalHeight ? im.naturalWidth / im.naturalHeight : 0;
        [].forEach.call(el.querySelectorAll('.lg-img'), function (x) { x.style.backgroundImage = 'url("' + src + '")'; });
        encuadre();
        requestAnimationFrame(function () { el.classList.add('con-foto'); entrada(); });
      };
      var sinFoto = function () { if (fotoYa) return; fotoYa = true; entrada(); };
      im.onload = function () { if (!im.decode) mostrar(); };
      im.onerror = sinFoto;
      im.src = src;
      if (im.decode) im.decode().then(mostrar, function () { if (im.complete && im.naturalWidth) mostrar(); else sinFoto(); });
    }
    // 🎞️ LA BARRA Y EL NÚMERO, EN EL COMPOSITOR: los dos siguen la misma curva, de 0 a 92 % en 4 s la primera vez (en
    // 2,6 las demás); el resto, cuando la app está lista. El número es una tira de 0 % a 100 % que sube a saltos
    // 🐢 Y DESPUÉS DEL 92 NO SE QUEDA QUIETA (20/11/2026): la app se arma atrás con el hilo principal ocupado, y
    // completar la barra pide un cuadro de ese hilo. En un celular lento eran segundos con «92 %» clavado, que se lee
    // como «no cargó» (Dlx: «no se recarga al 100%»). Ahora sigue sola, en el compositor, del 92 al 99 en `COLA` ms,
    // cada vez más despacio: nunca llega al 100 sin la app, y nunca se ve trabada
    var barra = el.querySelector('.lg-barra i'), cifras = el.querySelector('.lg-cifras');
    var A = 0.92, K = 2.2, T = MIN || 2600, E = 1 - Math.exp(-K), LIN = 1.15, tA = performance.now(), anims = [];
    var B = 0.99, K2 = 2.5, COLA = 14000, E2 = 1 - Math.exp(-K2), TT = T + COLA;
    var avance = function (ms) {
      if (ms <= T) return A * (1 - Math.exp(-K * ms / T)) / E;
      return A + (B - A) * (1 - Math.exp(-K2 * Math.min(ms - T, COLA) / COLA)) / E2;
    };
    var cuando = function (y) {
      if (y <= A) return -T / K * Math.log(1 - y * E / A);
      return T - COLA / K2 * Math.log(1 - (y - A) / (B - A) * E2);
    };
    var fila = function (q) { return { transform: 'translateY(-' + (q * LIN).toFixed(2) + 'em)', easing: 'steps(1, end)' }; };
    var tira = '';
    for (var q = 0; q <= 100; q++) tira += (q ? '<br>' : '') + q + '%';
    cifras.innerHTML = tira;
    try {
      var kb = [], kc = [];
      for (var i = 0; i <= 24; i++) kb.push({ offset: i / 24 * T / TT, transform: 'scaleX(' + avance(i / 24 * T).toFixed(4) + ')' });
      for (var i2 = 1; i2 <= 14; i2++) kb.push({ offset: (T + i2 / 14 * COLA) / TT, transform: 'scaleX(' + avance(T + i2 / 14 * COLA).toFixed(4) + ')' });
      for (var q2 = 0; q2 <= 99; q2++) { var f = fila(q2); f.offset = Math.min(1, cuando(q2 / 100) / TT); kc.push(f); }
      // ⚠️ el último, en 1 JUSTO: con 0,9999999 el navegador agrega uno en 1 con el valor de base, y al terminar la
      // subida el número volvía a «0 %» (pasó: lo mostró el video)
      kc[0].offset = 0; kc[kc.length - 1].offset = 1; kb[kb.length - 1].offset = 1;
      anims = [barra.animate(kb, { duration: TT, fill: 'forwards' }), cifras.animate(kc, { duration: TT, fill: 'forwards' })];
    } catch (e) { anims = []; }
    // 📦 mientras tanto, las demás páginas: que después no haya esperas (no con ahorro de datos ni en 2G)
    function precargar() {
      try { var cx = navigator.connection; if (cx && (cx.saveData || /2g/.test(cx.effectiveType || ''))) return; } catch (e) {}
      if (window.__lgPrecargar) window.__lgPrecargar();
    }
    // 🧘 EL FINAL ARRANCA EN UN MOMENTO TRANQUILO. Con los datos, la app sigue armándose atrás: medido en un celular
    // modesto, tareas de 0,5 y 1 s después de `lg-listo`. Lo que se mueve lo anima el compositor, pero ARRANCARLO pide un
    // cuadro del hilo principal: si cae en medio de una de esas tareas, sale tarde y de golpe (y la barra se quedaba en
    // «100 % · Listo» dos segundos sin irse). Se espera a ver cuatro cuadros seguidos sin trabas, como mucho `tope` ms
    // (el setTimeout, por si la pestaña está atrás y no hay cuadros); mientras, la barra sigue en su 92 %
    function suelto(f, tope) {
      var hecho = false, prev = 0, seguidos = 0;
      var ir = function () { if (!hecho) { hecho = true; f(); } };
      setTimeout(ir, tope);
      requestAnimationFrame(function paso(ts) {
        if (hecho) return;
        seguidos = prev && ts - prev < 50 ? seguidos + 1 : 0;
        prev = ts;
        if (seguidos >= 4) ir(); else requestAnimationFrame(paso);
      });
    }
    // ✅ el final: la barra se completa (la primera vez, a los 4 s), «Listo», y el corte
    function terminar() {
      var dur = Math.max(quieto ? 150 : 400, MIN - (Date.now() - t0));
      var y = avance(performance.now() - tA), q0 = Math.min(99, Math.floor(y * 100)), kc = [];
      anims.forEach(function (a) { try { a.cancel(); } catch (e) {} });
      for (var q = q0; q <= 100; q++) { var f = fila(q); f.offset = (q - q0) / (100 - q0); kc.push(f); }
      // «Listo» sale cuando el número LLEGÓ al 100 (`finished`), no a los `dur` ms de pedirlo: con el hilo ocupado la
      // animación arranca tarde, y el reloj no se entera (salía «Listo» con «98 %» al lado)
      var fin = null;
      try {
        barra.animate([{ transform: 'scaleX(' + y.toFixed(4) + ')' }, { transform: 'scaleX(1)' }], { duration: dur, fill: 'forwards' });
        fin = cifras.animate(kc, { duration: dur, fill: 'forwards' }).finished;
      } catch (e) { barra.style.transform = 'scaleX(1)'; cifras.style.transform = fila(100).transform; }
      var lleno = false, alFin = function () {
        if (lleno) return; lleno = true;
        el.classList.add('lleno');
        setTimeout(function () {
          h.classList.add('lg-sale');
          setTimeout(function () { h.classList.add('lg-fuera'); precargar(); }, quieto ? 300 : 1700);
        }, quieto ? 80 : 300);   // que se vea llena antes del corte
      };
      // y si `finished` no contesta (un navegador viejo, la pestaña atrás), el reloj, con margen
      if (fin && fin.then) fin.then(alFin, alFin);
      setTimeout(alFin, fin ? dur + 900 : dur);
    }
    var tic = setInterval(function () {
      if (h.classList.contains('sin-pagina')) { clearInterval(tic); return; }
      if (!h.classList.contains('lg-listo')) return;
      clearInterval(tic);
      // 📦 la precarga de las demás páginas va DESPUÉS de la salida (20/11/2026): pedía ~50 archivos justo cuando la
      // barra tenía que completarse, y les peleaba el hilo y la red
      // la primera vez, la barra se completa en los últimos 0,4 s de los 4: hasta ahí no hay nada que esperar
      setTimeout(function () { suelto(terminar, 900); }, Math.max(0, MIN - 400 - (Date.now() - t0)));
    }, 100);
  } catch (e) { entro(); }
})();
</script>
""".replace('@TEMP@', temp).replace('@NUM@', temp.lstrip('T')).replace('@FIN@', fin_ms(temp)).replace('@TIPS@', tips).replace('@CGV@', carga_nueva()[2]))


#: 🔑 LA LIGA VIVE EN `/freestyle-rap` (Dlx, 01/10/2026: «/freestyle-rap, put it like that, better»): Under Legends
#: va a ser más cosas y la Liga Global es una sección, como Red Bull Batalla adentro de Red Bull. Tu cuenta y el
#: changelog son de toda la marca y van en la raíz (`/cuenta`, `/cambios`); los Ajustes son parte de tu cuenta.
#:
#: ⚠️ TODO EL CÓDIGO SIGUE HABLANDO EN `#/…`, y a propósito: los links que ya circulan en Discord son `/#/r/hassan`
#: y tienen que seguir abriendo lo mismo (docs/remake/inventario.md §6). El script del principio los traduce en un
#: solo lugar: `rutaLG()` lee y `urlLG()` escribe. Pages sirve index.html en cualquier dirección que no sea un
#: archivo, y `<base href="/">` hace que la página pida sus archivos a la raíz desde `/freestyle-rap/r/hassan`.
PREFIJO = '/freestyle-rap'
#: (`sumate` vivió acá del 03/10 al 13/10/2026: Dlx la descartó)
EN_RAIZ = ('cuenta', 'cambios', 'ajustes', 'dashboard')

def script():
    raiz = ','.join('"%s":1' % n for n in EN_RAIZ)
    return ('''(function () {
  // 🛟 SI CLOUDFLARE SE QUEDA SIN CUPO, LA COPIA (30/12/2026; Dlx: «que el sistema se mantenga por sí solo… en caso de una emergencia»).
  // Los archivos de la página se sirven siempre; lo que se acaba son los pedidos a `/api/`. Ahí Pages contesta otra cosa —un error, o
  // esta misma página en vez de los datos—: si pasa en una de estas rutas, que son públicas, va lo que dejó el ciclo en R2
  // (`bot/copia.py`, que vigila que las dos listas sean la misma). `__lgCopia` le dice a la página que lo diga arriba.
  // ⚠️ Va antes que cualquier pedido: el del lobby sale cuatro líneas más abajo
  try {
    var COPIA = 'lobby perfiles muro caras ligas semanas tags competencias historias-hoy salon avisos/crews avisos/pases avisos/precios';
    var DE_COPIA = window.__copia || 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/copia/', pedirF = window.fetch;
    if (pedirF) window.fetch = function (u, o) {
      var p = pedirF.apply(this, arguments), m = /^(?:https?:\\/\\/[^\\/]+)?\\/api\\/([a-z\\/-]+)(?:\\?|$)/.exec(String((u && u.url) || u));
      if (!m || (' ' + COPIA + ' ').indexOf(' ' + m[1] + ' ') < 0 || (o && o.method && o.method !== 'GET')) return p;
      var va = function (r, e) {
        return pedirF(DE_COPIA + m[1].replace(/\\//g, '_') + '.json').then(function (c) {
          if (!c.ok) throw e || new Error('copia');
          if (m[1] === 'lobby') { window.__lgCopia = Date.now(); try { window.dispatchEvent(new Event('lg:copia')); } catch (x) { /* sin aviso */ } }
          return c;
        }).catch(function () { if (r) return r; throw e; });
      };
      return p.then(function (r) {
        if (r.ok && /json/.test(r.headers.get('content-type') || '')) { if (m[1] === 'lobby' && window.__lgCopia) { window.__lgCopia = 0; window.dispatchEvent(new Event('lg:copia')); } return r; }
        return va(r);
      }, function (e) { return va(null, e); });
    };
  } catch (e) { /* sin la copia: como siempre */ }
  // ⚡ EL LOBBY, PEDIDO YA (10/11/2026): salía recién cuando corría nucleo.js, después de bajar y correr seis scripts
  // (llave_vivo.js solo son 96 KB). Acá sale apenas se lee la página, y nucleo.js usa ESTA promesa (`__lobbyP`) en vez
  // de pedirlo otra vez: el Response se lee una sola vez. Un `<link rel=preload>` no: si el navegador no lo reconoce como
  // el mismo pedido, baja el lobby (230 KB) dos veces
  // 🎬 en la recarga de una versión nueva (`lg:estreno`, ver la pantalla de carga), sin la caché del navegador: el lobby
  // se guarda ahí 60 s (y 120 más «mientras revalida»), y «Recargar para verla» tiene que traer todo de nuevo
  // (`__lgEstreno` lo deja el primer script de la página, `cabeza_carga()`, que lo lee y lo borra)
  try {
    window.__lobbyP = fetch('/api/lobby', window.__lgEstreno ? { headers: { accept: 'application/json' }, cache: 'no-cache' } : { headers: { accept: 'application/json' } });
  } catch (e) { window.__lobbyP = null; }
  // 🔑 LAS RUTAS DE VERDAD: /freestyle-rap/ranking en vez de #/ranking (ver web/montar.py). Todo el código de la
  // página sigue pidiendo y escribiendo `#/…`: acá se traduce, en un solo lugar.
  //   rutaLG()  la ruta pedida, sin «/» adelante: «ranking/temporada». Un `#/…` (un link viejo) gana
  //   urlLG(r)  «#/ranking» -> «/freestyle-rap/ranking»; «#/cuenta» -> «/cuenta» (lo de toda la marca, en la raíz)
  //   lg:dir    el evento de «cambió la dirección»: uno por cambio (ver `avisar()`)
  // 👣 con qué dirección se abrió (25/12/2026; la lee LLEGO_DE en App.jsx), y el `?de=` afuera ANTES de que nadie lea la ruta:
  // pegado a ella, `avisos/FFA?de=…` buscaría el servidor «FFA?de=…», y copiada y pasada a otro diría de dónde vino éste
  window.__lgAbrio = location.search || '';
  if (/[?&]de=/.test(window.__lgAbrio)) {
    try {
      history.replaceState(history.state, '', location.pathname + window.__lgAbrio.replace(/([?&])de=[^&]*(&|$)/, function (m, a, b) { return b ? a : ''; }) + location.hash);
    } catch (e) { /* queda en la barra */ }
  }
  var PRE = '%s', RAIZ = {%s};
  function rutaLG() {
    var h = location.hash || '';
    if (/^#\\//.test(h)) return h.replace(/^#\\/?/, '');
    var p = location.pathname || '/', pm = p.toLowerCase();
    if (pm === PRE || pm.indexOf(PRE + '/') === 0) p = p.slice(PRE.length);
    else if (pm === '/index.html') p = '/';
    return p.replace(/^\\/+/, '').replace(/\\/+$/, '') + (location.search || '');
  }
  function urlLG(r) {
    r = String(r || '').replace(/^#?\\/?/, '');
    return (RAIZ[r.split(/[\\/?]/)[0]] ? '/' : PRE + '/') + r;
  }
  window.rutaLG = rutaLG;
  window.urlLG = urlLG;
  // 🇬🇧 LA VISTA EN INGLÉS (18/11/2026, Dlx: un empleador quiere ver la página «sin la intro, sin permisos de admin, y en
  // inglés»): `/en` o `?lang=en` la prende y `?lang=es` la apaga. Este navegador queda como el de alguien que ya vino —sin
  // la bienvenida, sin el tutorial ni la franja de «la página cambió mucho»— y main.jsx baja el traductor (web/src/ingles.js). Sin
  // cuenta no hay nada de admin: es la página de cualquiera. 🎬 Desde el 30/12/2026 la carga sale también acá, en inglés (Dlx: «sí, debería haber un
  // intro»), y quien llega por `/en` sin haber venido nunca empieza en la Entrada, como en castellano
  // 🌐 Y A MANO (30/12/2026): el botón del pie y Ajustes → Idioma (web/src/idioma.js) sólo guardan `lg:lang`, con todo lo demás igual
  try {
    var pEn = (location.pathname || '').toLowerCase().replace(/\\/+$/, ''), qEn = /[?&]lang=(en|es)\\b/.exec(location.search);
    if (pEn === '/en' || (qEn && qEn[1] === 'en')) {
      var ahEn = Date.now(), tEn = {}, yaEn = !!(localStorage.getItem('lg:visita') || localStorage.getItem('lg:dc'));
      localStorage.setItem('lg:lang', 'en');
      if (!localStorage.getItem('lg:visita')) localStorage.setItem('lg:visita', String(ahEn));
      try { tEn = JSON.parse(localStorage.getItem('lg:tuto') || '{}') || {}; } catch (e) { tEn = {}; }
      tEn.t = tEn.t || ahEn - 90 * 864e5; tEn.nuevo = false; tEn.tour = tEn.tour || 'fin'; tEn.pasos = 'fin'; tEn.bienv = true; tEn.aviso_tuto = 1;
      tEn.c = tEn.c || {}; tEn.notas = tEn.notas || {};
      localStorage.setItem('lg:tuto', JSON.stringify(tEn));
      // y sin el aviso de «Nueva actualización»: es del changelog, en castellano y de adentro
      localStorage.setItem('lg:cambios', JSON.stringify('999.99'));
    } else if (qEn) localStorage.setItem('lg:lang', 'es');
    if (pEn === '/en' || qEn) {
      var sEn = location.search.replace(/[?&]lang=(en|es)\\b/, '').replace(/^&/, '?');
      history.replaceState(history.state, '', (pEn === '/en' ? PRE + (yaEn ? '' : '/entrada') : location.pathname) + sEn + location.hash);
    }
    if (localStorage.getItem('lg:lang') === 'en') { document.documentElement.lang = 'en'; document.documentElement.classList.add('lg-en'); }
  } catch (e) { /* sin almacenamiento, en castellano */ }
  // cada dirección pasa a la suya, en el mismo lugar del historial: un `#/…` —un link que ya circula, o un
  // `location.hash = …` del código—, la raíz sola (a la Liga), `/ranking` sin la Liga o `/freestyle-rap/cuenta`.
  // ⚠️ Lo que vuelve de Discord (`#access_token=…`) no se toca: lo lee cuenta.js antes de enrutar (`volverDeDiscord()`)
  function limpiar() {
    var h = location.hash || '';
    if (/^#(access_token|error)=/.test(h)) return;
    var u = urlLG(rutaLG()) + (/^#\\//.test(h) ? '' : h);
    if (u === location.pathname + location.search + h) return;
    try { history.replaceState(history.state, '', u); } catch (e) { /* queda como vino: rutaLG() la lee igual */ }
  }
  // 🛡️ EL PERMISO DE DISCORD SALE DE LA DIRECCIÓN YA (04/10/2026, la lista de seguridad de Dlx). Vuelve en el `#` y
  // quedaba en la barra —y en el historial— hasta que se bajaban los datos; si `/api/lobby` fallaba, no salía
  // nunca, y con ese permiso se vota y se gastan Puntos durante 7 días. Queda en memoria para `volverDeDiscord()`,
  // que decide adónde volver como siempre
  var hv = location.hash || '';
  if (/^#(access_token|error)=/.test(hv)) {
    window.__vueltaDC = hv;
    window.__lgVolvio = 1;   // no se borra: lo mira la puerta (web/src/nueva/puerta.js)
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* queda en la barra */ }
  }
  limpiar();
  // 🔑 UN AVISO POR CAMBIO DE DIRECCIÓN: `lg:dir`, que escuchan nucleo.js, la campana y la app. 🔴 No alcanza con
  // escuchar `popstate` y `hashchange`: un `location.hash = …` dispara LOS DOS (Chrome, primero popstate), y la página
  // enrutaba dos veces — la segunda cerraba la llave que la primera acababa de abrir. El hashchange que llega
  // detrás de su popstate, con la misma ruta, no avisa
  var porPop = null;
  function avisar() { window.dispatchEvent(new Event('lg:dir')); }
  // `__lgMudo`: una ventana se cerró sola y sacó su paso del historial (web/src/nueva/atras.js). La página es la misma: no se avisa
  window.addEventListener('popstate', function () { if (window.__lgMudo) { window.__lgMudo = 0; return; } limpiar(); porPop = rutaLG(); avisar(); });
  window.addEventListener('hashchange', function () {
    limpiar();
    var r = rutaLG(), p = porPop;
    porPop = null;
    if (r !== p) avisar();
  });
  // 🔴 LOS LINKS `#/…` SE ATAJAN: con <base href="/"> el navegador los llevaría a «/#/…», recargando la página. Se
  // cambia la dirección sin recargar y se avisa. Un ancla de la misma página (`#semana`) baja hasta ella. Si otro ya
  // atajó el click, no se hace nada; con Ctrl o la rueda, el navegador abre `/#/…` en otra pestaña y `limpiar()` la
  // deja en su lugar
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var camino = e.composedPath ? e.composedPath() : [e.target], a = null;
    for (var i = 0; i < camino.length; i++) { if (camino[i] && camino[i].tagName === 'A') { a = camino[i]; break; } }
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var href = a.getAttribute('href') || '';
    if (href.charAt(0) !== '#') return;
    e.preventDefault();
    if (/^#\\//.test(href)) {
      var u = urlLG(href);
      if (u === location.pathname + location.search && !location.hash) return;
      history.pushState(null, '', u);
      porPop = null;
      avisar();
      return;
    }
    var id = href.slice(1), r = a.getRootNode ? a.getRootNode() : document;
    var el = id && ((r.getElementById && r.getElementById(id)) || document.getElementById(id));
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  // 🔑 LOS LINKS DE DISCORD, EN LA APP DE ANDROID (Dlx, 27/09/2026: «hago clic en la llave pero me lleva a Discord en el
  // website cuando tengo la app»). Se había hecho en app.js (1.18) y se perdió al borrarlo el 27/10 (la tanda 4): lo
  // encontró la revisión de pendientes del 29/11. En Android el navegador abre discord.com como página; un `intent://`
  // le pide al sistema la app, y si no está vuelve al mismo link (`browser_fallback_url`). En el iPhone el link de
  // siempre ya abre la app. ⚠️ La app vive en un shadow root: el link se busca en `composedPath()`, no en `e.target`
  if (/Android/i.test(navigator.userAgent)) document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var camino = e.composedPath ? e.composedPath() : [e.target], a = null;
    for (var i = 0; i < camino.length; i++) { if (camino[i] && camino[i].tagName === 'A') { a = camino[i]; break; } }
    var m = a && /^https:\\/\\/((?:(?:ptb|canary)\\.)?discord(?:app)?\\.com\\/(?:channels|invite)\\/[^\\s#]+|discord\\.gg\\/[^\\s#?]+)/i.exec(a.href || '');
    if (!m) return;
    e.preventDefault();
    location.href = 'intent://' + m[1] + '#Intent;scheme=https;package=com.discord;S.browser_fallback_url=' + encodeURIComponent(a.href) + ';end';
  });
  // 🔑 la página es siempre la nueva (desde la tanda 4, 27/10/2026): la clase la usan la pantalla de carga y la app
  var c = document.documentElement.classList;''' % (PREFIJO, raiz)) + '''
  c.add('ini-nuevo');
  try { var tm = localStorage.getItem('lg:tema'); if (tm && tm !== 'clara') c.add('ini-noche'); } catch (e) { /* sin guardar */ }
  // la última versión del changelog que se vio, ANTES de que nucleo.js la dé por vista (lo lee la app)
  try { window.__cambiosVisto = JSON.parse(localStorage.getItem('lg:cambios') || '""') || ''; } catch (e) { /* sin guardar */ }
  // «Instalar» (01/10/2026): Chrome avisa que la página se puede instalar una sola vez y puede ser antes de que el
  // Inicio monte. Se guarda acá y el Inicio pone su propio botón; sin esto, Chrome mostraba el suyo cuando quería
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); window.__instalar = e; window.dispatchEvent(new Event('lg:instalar'));
  });
  window.addEventListener('appinstalled', function () { window.__instalar = null; window.dispatchEvent(new Event('lg:instalar')); });
  // 🕐 LA HORA DE MODS (20/11/2026, la página Mods): con `hora` en la pestaña (`lg:mods`) y la cuenta de Dlx, el reloj de
  // la página entera corre desde esa hora —el cierre de la T1, la gala, un viernes en vivo—. Va acá, antes que todo, para
  // que lo vea cada pieza. Lo que viene del servidor sigue siendo de ahora; cambiarla recarga la página
  try {
    var mH = JSON.parse(sessionStorage.getItem('lg:mods') || '{}') || {}, dH = JSON.parse(localStorage.getItem('lg:dc') || 'null');
    if (Number(mH.hora) > 0 && dH && String(dH.id) === '739338101603696681') {
      var RD = Date, OFF = Number(mH.hora) - RD.now();
      var DM = function () { var a = Array.prototype.slice.call(arguments); return a.length ? new (Function.prototype.bind.apply(RD, [null].concat(a)))() : new RD(RD.now() + OFF); };
      DM.prototype = RD.prototype; DM.now = function () { return RD.now() + OFF; }; DM.UTC = RD.UTC; DM.parse = RD.parse;
      window.Date = DM; window.__lgHora = Number(mH.hora);
    }
  } catch (e) { /* la hora de siempre */ }
  // ⚠️ SIN PÁGINA, UN AVISO Y «REINTENTAR» (27/10/2026: el Inicio viejo, que era el respaldo, se fue con app.js). Lo
  // llaman el plan B de acá abajo, nucleo.js si `/api/lobby` no contesta y la app si se rompe entera (`Respaldo`)
  window.__sinPagina = function (por) {
    var p = document.getElementById('sin-pagina-por');
    if (p && c.contains('lg-en')) {   // en inglés no se dice cuál de los motivos fue: llegan escritos en español
      p.textContent = 'The page isn’t answering. Try again in a while.';
      p.parentNode.querySelector('.tit').textContent = 'I couldn’t load the data';
      document.getElementById('sin-pagina-otra').textContent = 'Try again';
    } else if (p && por) p.textContent = por + ' Prueba de nuevo en un rato.';
    c.add('sin-pagina');
  };
  // si la app no llegó a montarse (un navegador viejo, o se rompió)
  // 🚪 si la que no cargó es la página nueva, esta pestaña sigue en la de hoy: una recarga, una sola vez
  function aLaDeHoy() {
    try {
      if (window.__lgCual !== 'nueva' || sessionStorage.getItem('lg:nueva-no')) return false;
      sessionStorage.setItem('lg:nueva-no', '1');
    } catch (e) { return false; }
    location.reload();
    return true;
  }
  // 🐢 y si su archivo todavía viene en camino, se espera (hasta 32 s): cambiar de página lo hacía bajar otra vez, y la de hoy pesa casi el
  // triple (30/12/2026, medido: con el archivo a 14 s, la visita terminaba en la de hoy). Si el archivo falla, `falla` es true y va al toque
  var vueltas = 0;
  function enCamino() {
    try {
      var a = window.__lgCual === 'nueva' ? '/nueva/nueva.js' : '/inicio/inicio.js';
      return !performance.getEntriesByType('resource').some(function (x) { return x.name.split('?')[0].slice(-a.length) === a && x.responseEnd > 0; });
    } catch (e) { return false; }
  }
  function planB(falla) {
    var el = document.getElementById('inicio-nuevo');
    if (el && el.shadowRoot) return;
    if (falla !== true && vueltas < 3 && enCamino()) { vueltas++; setTimeout(planB, 8000); return; }
    if (!aLaDeHoy()) window.__sinPagina('La página no terminó de cargar.');
  }
  // ⚠️ LOS 8 SEGUNDOS CUENTAN DESDE QUE BAJÓ TODO (`load`), NO DESDE QUE SE ABRIÓ LA PÁGINA. Dlx, 15/10/2026: «a Juan
  // no le carga la página a veces, y a mí me pasa lo mismo». Medido con un celular modesto y 3G lento: la app termina
  // de bajar a los ~7 s y se arma a los 7,1; un poco peor y el plan B se adelantaba y la app, aunque llegara un
  // segundo después, no volvía. Si su archivo NO baja, va al toque
  if (document.readyState === 'complete') setTimeout(planB, 8000);
  else window.addEventListener('load', function () { setTimeout(planB, 8000); });
  // ⚠️ Y SI NO BAJA UNO DE LA CAÑERÍA, TAMBIÉN (20/11/2026, el registro de errores: «Cannot set properties of undefined
  // (setting 'sinCuenta')», 18/11). Sin comun.js, social.js se corta en su primera línea y deja sus funciones sin sus
  // datos: la app se arma igual y se rompe por partes. Mejor el aviso con «Reintentar»
  // (`__sinDatos`: es una falla y no «tardó», así la app no lo saca al llegar el lobby. social.js no está a propósito: sin
  // él la página anda, porque la app pregunta antes de llamar a sus funciones, y un bloqueador podría frenarlo por el nombre)
  window.addEventListener('error', function (e) {
    var t = e && e.target;
    if (!t || t.tagName !== 'SCRIPT') return;
    var s = t.src || '';
    if (/\\/inicio\\/inicio\\.js|\\/nueva\\/nueva\\.js/.test(s)) planB(true);
    else if (/\\/(comun|cuenta|tienda|datos|nucleo)\\.js(\\?|$)/.test(s)) { window.__sinDatos = true; window.__sinPagina('La página no terminó de cargar.'); }
  }, true);
})();'''


#: ⚠️ SIN DATOS NO HAY PÁGINA EN BLANCO: el aviso (lo enciende `__sinPagina()`, del script del principio). El texto «No
#: pude cargar los datos» es el que busca herramientas/web_en_borde.py. Es un `<p>` y no un `<h1>` desde el 31/12/2026: va
#: escondido en todas las páginas, y era el único título que leía un buscador que no corre JavaScript
SIN_PAGINA = """<div id="sin-pagina" role="alert">
  <img src="/ul-192.webp" alt="" width="72" height="72">
  <p class="tit" role="heading" aria-level="1">No pude cargar los datos</p>
  <p id="sin-pagina-por">La página no contestó. Prueba de nuevo en un rato.</p>
  <button type="button" id="sin-pagina-otra">Reintentar</button>
</div>
<script>document.getElementById('sin-pagina-otra').addEventListener('click', function () { location.reload(); });</script>
"""

#: la cañería que la app escucha, en este orden (cada uno usa lo de los anteriores al correr; nucleo.js arranca), y
#: después la app. `campana.js` va aparte: anota el dispositivo para los avisos
SCRIPTS = """<script src="llave_vivo.js"></script>
<script src="comun.js"></script>
<script src="cuenta.js"></script>
<script src="tienda.js"></script>
<script src="social.js"></script>
<script src="datos.js"></script>
<script src="nucleo.js"></script>
<script>
// 🚦 LA APP ARRANCA CUANDO LA PANTALLA DE CARGA YA ENTRÓ (13/11/2026, Dlx: «asegúrate que esto sea smooth»). Medido con
// un trace en un celular modesto: la app se arma en una sola tarea de 1,7 s, y arrancaba justo cuando la pantalla tenía
// que aparecer, así que ésta quedaba en negro ~3 s. Ahora el código se BAJA desde el <head> (modulepreload) pero CORRE
// cuando la pantalla avisa que entró (`__lgEntro`), o a los 1,6 s pase lo que pase. Va acá, después de la cañería: la
// app tiene que correr después de nucleo.js. Sin modulepreload (Safari < 17), arranca ya, como antes
(function () {
  var ya = false;
  window.__lgApp = function () {
    if (ya) return;
    ya = true;
    var s = document.createElement('script');
    s.type = 'module';
    s.src = window.__lgCual === 'nueva' ? '/nueva/nueva.js' : '/inicio/inicio.js';
    document.body.appendChild(s);
  };
  var rl = document.createElement('link').relList;
  if (window.__lgEntro || !(rl && rl.supports && rl.supports('modulepreload'))) window.__lgApp();
  else setTimeout(window.__lgApp, 1600);
})();
</script>
<script src="campana.js" defer></script>
"""


#: 🎬 EL FONDO, DENTRO DE LA CAPA NEGRA y enderezado: la capa va girada 30° y corrida 5vmax, así que la foto lleva la
#: transformación inversa y queda derecha y a pantalla completa. Al salir, se va con la capa en el corte. La viñeta y el
#: grano son los de la bienvenida. El zoom de entrada va con `scale` (no `transform`, que ya endereza)
CSS_FOTO = """#lg-carga .lg-foto{display:none}
html.lg-carga-js #lg-carga .lg-foto{display:block;position:absolute;left:50%;top:50%;width:100vw;height:100vh;margin:-50vh 0 0 -50vw;
  transform:translateY(5vmax) rotate(-30deg);overflow:hidden;background:#030304}
#lg-carga .lg-img{position:absolute;inset:0;background:#030304 center/cover no-repeat;opacity:0;scale:1.04;will-change:opacity,scale;
  transform-origin:var(--fo,50% 50%);
  transition:opacity 1.4s cubic-bezier(.3,0,.2,1),scale 6s cubic-bezier(.2,.6,.2,1)}
#lg-carga.con-foto .lg-img{opacity:1;scale:1}
/* 🎬 CUATRO ENTRADAS, AL AZAR (17/11/2026, Dlx: «sí, todas»), como las salidas: el ACERCAMIENTO de siempre (`en-acerca`,
   de arriba: llega desde un 4 % más grande, centrado en la cara), el PANEO (se desliza de costado y se queda; `--pan` lo
   calcula `encuadre()` para que el borde nunca se vea), la SUBIDA (sube un poco mientras aparece) y el GOLPE (aparece de
   una, con el parpadeo de un proyector: dos cambios en medio segundo, no un destello). Sólo opacity, scale y translate.
   ⚠️ El paneo y la subida van con @keyframes y no con transition: el desplazamiento sale de `--pan`, que se sabe recién
   cuando llega la foto, y con una transition el cambio de `--pan` también se animaba — arrancaba corrida para el otro
   lado y se veía el borde (medido: 5 px a la izquierda con la cara a la izquierda). La animación arranca con `con-foto`,
   que entra después de `encuadre()` */
#lg-carga.en-paneo .lg-img{scale:1.08;will-change:opacity,translate;transition:opacity 1.2s cubic-bezier(.3,0,.2,1)}
#lg-carga.en-paneo.con-foto .lg-img{scale:1.08;animation:lg-paneo 6s cubic-bezier(.2,.6,.2,1) both}
#lg-carga.en-sube .lg-img{scale:1.06;will-change:opacity,scale,translate;transition:opacity 1s cubic-bezier(.3,0,.2,1),scale 5s cubic-bezier(.2,.6,.2,1)}
#lg-carga.en-sube.con-foto .lg-img{scale:1;animation:lg-sube-f 2.4s cubic-bezier(.2,.7,.2,1) both}
@keyframes lg-paneo{from{translate:var(--pan,3%) 0}to{translate:0 0}}
@keyframes lg-sube-f{from{translate:0 1.5%}to{translate:0 0}}
#lg-carga.en-golpe .lg-img{scale:1;transition:none}
#lg-carga.en-golpe.con-foto .lg-img{opacity:1;animation:lg-golpe .45s steps(1,end) both}
@keyframes lg-golpe{0%{opacity:0}18%{opacity:1}34%{opacity:.35}52%{opacity:1}}
/* 🧘 con «Menos animaciones» o «reducir movimiento», la foto sólo aparece: ni se acerca ni se mueve */
html.calma #lg-carga .lg-img{scale:1!important;translate:none!important;transition:opacity .4s ease!important}
@media (prefers-reduced-motion: reduce){#lg-carga .lg-img{scale:1!important;translate:none!important;transition:opacity .4s ease!important}}
/* 📐 EN LA TABLET, EL 3D Y EL COMPETITIVO VAN ENTEROS (13/11/2026). Se arman para el celular (1080×2340) y una tablet
   parada (3:4) se come un 20 % de arriba y otro de abajo: las franjas y las tarjetas quedaban debajo del título y de la
   barra. Ahí la imagen va entera, del 2 al 90 % del alto (entera hasta abajo, la última franja del Competitivo caía en la
   barra), y los costados se funden en negro. Los afiches y las batallas se recortan bien y siguen a pantalla completa */
#lg-carga.entero .lg-img{top:2%;bottom:10%;left:50%;right:auto;width:auto;aspect-ratio:1080/2340;translate:-50% 0;
  -webkit-mask-image:linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent);mask-image:linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent)}
#lg-carga .lg-velo{position:absolute;inset:0;box-shadow:inset 0 0 200px 80px #030304;
  background:linear-gradient(180deg,rgba(3,3,4,.6) 0,rgba(3,3,4,0) 30%,rgba(3,3,4,0) 72%,rgba(3,3,4,.85) 94%,#030304)}
#lg-carga .lg-grano{position:absolute;left:-10%;top:-10%;width:120%;height:120%;opacity:0;mix-blend-mode:overlay;transition:opacity 1.2s ease 1s;
  animation:lg-grano .6s steps(5) 1.6s infinite}
#lg-carga.con-foto .lg-grano{opacity:.16}
@media (max-width:899.98px){#lg-carga .lg-velo{box-shadow:inset 0 0 70px 12px #030304}}"""


#: 📐 los mismos números que `.en` en el celular (web/src/nueva/paginas/entrada.css, «max-width:680px»): si allá se mueve algo, acá
#: también, o la portada salta al llegar la de verdad. Lo mide herramientas/portada_fija.py
CSS_PORTADA = """#lg-por{position:fixed;inset:0;z-index:40;overflow:hidden;background:#040405;color:#f6f6f6;font:400 17px/1.42 Archivo,Arial,sans-serif;
  --u:min(1vw,.5svh);--an:calc(158*var(--u));--ar:calc(76px + 28.5*var(--u));transition:opacity .16s}
#lg-por.ya{opacity:0;pointer-events:none}
#lg-por .fon,#lg-por .fig{position:absolute;top:var(--ar);left:calc(50vw - 95*var(--u));width:var(--an);max-width:none;height:calc(var(--an)*.6675);rotate:-12deg}
#lg-por .fon{scale:1.25;opacity:.95;-webkit-mask-image:linear-gradient(transparent 2%,#000 22%,#000 70%,transparent 96%),linear-gradient(90deg,transparent 4%,#000 24%,#000 84%,transparent 98%);
  mask-image:linear-gradient(transparent 2%,#000 22%,#000 70%,transparent 96%),linear-gradient(90deg,transparent 4%,#000 24%,#000 84%,transparent 98%);-webkit-mask-composite:source-in;mask-composite:intersect}
#lg-por .let{position:absolute;left:0;right:0;top:86px;text-align:center;white-space:nowrap;font-weight:900;font-stretch:62%;text-transform:uppercase;line-height:.84;letter-spacing:-.005em;word-spacing:.1em;font-size:calc(34*var(--u));visibility:hidden}
#lg-por .let.le{visibility:visible}
#lg-por .let :is(i,b){display:table;margin-inline:auto;font-style:normal;font-weight:inherit}
#lg-por .let b{color:#29b298}
#lg-por .som{position:absolute;inset:calc(var(--ar) + 46*var(--u)) 0 0;background:linear-gradient(transparent,#030304 calc(34*var(--u)))}
#lg-por .ma{position:absolute;top:11px;left:max(18px,3vw);height:46px;width:auto}
#lg-por .tx{position:absolute;left:max(18px,3vw);right:max(18px,3vw);top:calc(var(--ar) + 74*var(--u))}
#lg-por .tx b{display:block;font-weight:900;font-size:8.7vw;font-stretch:108%;line-height:1.02;letter-spacing:-.015em}
#lg-por .tx p{margin:10px 0 0;color:#e9e9e6}
html.sin-pagina #lg-por{display:none}"""


def portada_fija():
    """🚪 LA PORTADA DE LA ENTRADA, DESDE EL PRIMER SEGUNDO (31/12/2026). La Entrada no lleva pantalla de carga, y quien llegaba con
    un celular modesto e internet de celular veía la pantalla NEGRA seis segundos: el código tiene que bajar y armarse antes de
    pintar nada. Es la puerta de la gente nueva. Esto pinta lo mismo que va a aparecer —la letra, la foto, el título— con puro
    HTML, y se va cuando la de verdad está lista (`useFija()`, web/src/nueva/paginas/entrada_portada.jsx).

    Los textos se leen de la página misma, así nunca dicen otra cosa. Sólo en el celular: en una pantalla grande la página ya
    abre en menos de un segundo. `aria-hidden`: quien escucha la página espera la de verdad, y un buscador no lee el título dos veces."""
    import json
    lee = lambda *p: io.open(os.path.join(WEB, 'src', *p), encoding='utf-8').read()
    en, por, ing = lee('nueva', 'paginas', 'entrada.jsx'), lee('nueva', 'paginas', 'entrada_portada.jsx'), json.loads(lee('ingles.json'))
    h1 = re.search(r'<h1>([^<>{}]+)<br />([^<>{}]+)</h1>\s*<p className="su">([^<>{}]+)</p>', en)
    esc = re.search(r"const ESC = (\[\[.+\]\]);", por)
    let = re.findall(r"\['([^']+)', '", esc.group(1)) if esc else []
    if not h1 or not let or "'¿Quién'" not in por:
        raise SystemExit('🔴 la Entrada cambió: `portada_fija()` de web/montar.py ya no encuentra su título o su letra')
    es = [h1.group(1), h1.group(2), h1.group(3), '¿Quién'] + let
    otro = [ing.get(x) for x in es]
    if not all(otro):
        raise SystemExit('🔴 a la portada fija le falta en inglés: ' + ', '.join(x for x, y in zip(es, otro) if not y))
    return ('<style>' + CSS_PORTADA + '</style>\n<script>\n'
            '(function () {\n'
            "  if (window.__lgCual !== 'nueva' || !/^\\/freestyle-rap\\/entrada\\/?$/.test(location.pathname) || !(window.matchMedia && matchMedia('(max-width:680px)').matches)) return;\n"
            "  if (/^#(access_token|error)=/.test(location.hash)) return;\n"
            "  var t = document.documentElement.classList.contains('lg-en') ? " + json.dumps(otro, ensure_ascii=False) + ' : ' + json.dumps(es, ensure_ascii=False) + ';\n'
            "  document.body.insertAdjacentHTML('beforeend', '<div id=\"lg-por\" aria-hidden=\"true\"><img class=\"fon\" src=\"/escenas/cel/mano-fondo.webp\" alt=\"\"><div class=\"let\"><i>' + t[3] + '</i><b>' + t[4] + "
            "'</b></div><i class=\"som\"></i><img class=\"fig\" src=\"/escenas/cel/mano-corte.webp\" alt=\"\"><img class=\"ma\" src=\"/ul-blanco.png\" alt=\"\"><div class=\"tx\"><b>' + t[0] + '<br>' + t[1] + '</b><p>' + t[2] + '</p></div></div>');\n"
            # 🔤 la letra se mide igual que `Letra` (entrada_portada.jsx): cada renglón, al ancho de la pantalla; el segundo, con la palabra más
            # larga de las cuatro en español (así lo mide la de verdad, también en inglés). Hasta que llega la fuente no se muestra: con la del sistema se salía de la pantalla
            "  var L = document.querySelector('#lg-por .let'), a = L.firstChild, b = L.lastChild;\n"
            "  function pon() {\n"
            "    if (!L.isConnected) return;\n"
            "    [a, b].forEach(function (x) { x.style.fontSize = '100px'; });\n"
            "    var w = [a.offsetWidth || 1, 1], o = b.textContent, q = 100 * (document.documentElement.clientWidth - 24);\n"
            "    " + json.dumps(let, ensure_ascii=False) + ".forEach(function (p) { b.textContent = p; w[1] = Math.max(w[1], b.offsetWidth); });\n"
            "    b.textContent = o;\n"
            "    [a, b].forEach(function (x, i) { x.style.fontSize = 'min(' + q / w[i] + 'px,calc(35*var(--u)))'; });\n"
            "    L.classList.add('le');\n"
            "  }\n"
            "  if (document.fonts && document.fonts.load) document.fonts.load('900 100px Archivo').then(pon, pon); else pon();\n"
            '})();\n</script>\n')


def cabeza(html):
    """El `<head>` de index.html hasta las fuentes: título, metas para Discord, manifiesto. Se conserva tal cual."""
    marca = '<link rel="preconnect" href="https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev" crossorigin>\n'
    if html.count(marca) != 1:
        raise SystemExit('🔴 no encontré el preconnect de R2 una sola vez: es donde termina la cabeza que se conserva')
    return html[:html.index(marca) + len(marca)]


def pagina(html):
    return (cabeza(html) + cabeza_carga() +
            '<!-- 🛡️ SIN GOOGLE FONTS (04/10/2026, la lista de seguridad de Dlx): las fuentes salen de /inicio/inicio.css\n'
            '     (web/src/fuentes.css). La IP de cada visita dejó de ir a Google. Todo lo de abajo lo arma web/montar.py:\n'
            '     no se edita a mano -->\n'
            '<link rel="stylesheet" href="/inicio/inicio.css">\n'
            '<style id="ini-css">\n' + CSS + '\n' + CSS_FOTO + '\n</style>\n'
            '<script>\n' + script() + '\n</script>\n</head>\n' +
            html_carga() +
            '\n<!-- 🛠️ acá se monta la página (web/src/main.jsx) -->\n'
            '<div id="inicio-nuevo"></div>\n\n' + portada_fija() + '\n' +
            SIN_PAGINA + '\n' + SCRIPTS + '</body>\n</html>\n')


def rehacer_script(html):
    """`index.html` con el script del principio rehecho desde `script()`. `python web/montar.py --script`."""
    # ⚠️ el de la pantalla de carga también empieza con `(function () {`: se busca por su primer renglón
    ini = '<script>\n(function () {\n  // 🔑 LAS RUTAS DE VERDAD'
    m = re.search(re.escape(ini) + r'.*?\n\}\)\(\);\n</script>\n</head>', html, re.S)
    if not m or html.count(ini) != 1:
        raise SystemExit('🔴 no encontré el script del principio una sola vez')
    return html[:m.start()] + '<script>\n' + script() + '\n</script>\n</head>' + html[m.end():]


#: 🍎 el «mirar atrás» de las expresiones regulares, escrito: Safari anterior al 16.4 no lee el archivo que lo trae
MIRAR_ATRAS = re.compile(r'\(\?<[=!]')


def sin_mirar_atras():
    """🍎 Frena si lo construido o un script de la cañería trae un lookbehind (23/11/2026). En iOS 15 —el techo del
    iPhone 6s, 7 y SE— y Safari hasta el 16.3 es un error de SINTAXIS: el archivo entero no corre, la página no arranca y
    no puede avisar (el registro de errores vive adentro de la app). Pasó con `EXPLICITO` de web/src/liga.js y
    `EV_EXPLICITO` de datos.js, del 21/11 al 23/11. ESLint lo frena en web/src; esto mira lo que de verdad se sirve,
    también los scripts clásicos, que ESLint no lee. Si hace falta uno, se pregunta antes si el navegador lo entiende
    (`MIRA_ATRAS` de web/src/ingles_base.js)."""
    malos = []
    carpetas = [PAG, os.path.join(PAG, 'inicio')]
    if os.path.isdir(os.path.join(PAG, 'nueva')):
        carpetas.append(os.path.join(PAG, 'nueva'))
    for d in carpetas:
        for f in sorted(os.listdir(d)):
            if f.endswith('.js'):
                t = io.open(os.path.join(d, f), encoding='utf-8', errors='replace').read()
                malos += ['%s (%d)' % (os.path.relpath(os.path.join(d, f), BASE), len(MIRAR_ATRAS.findall(t)))] if MIRAR_ATRAS.search(t) else []
    if malos:
        raise SystemExit('🔴 un lookbehind de expresión regular en ' + ', '.join(malos) + ': en Safari anterior al 16.4 ese '
                         'archivo no corre entero. Ver sin_mirar_atras() en web/montar.py')


def main():
    sin_mirar_atras()
    idx = os.path.join(PAG, 'index.html')
    html = io.open(idx, encoding='utf-8').read()
    nuevo = rehacer_script(html) if '--script' in sys.argv else pagina(html)
    io.open(idx, 'w', encoding='utf-8', newline='\n').write(nuevo)
    print('✓ %s%s' % (os.path.relpath(idx, BASE), ': el script del principio' if '--script' in sys.argv else ''))
    # 🎬 la pantalla de carga de la página nueva, al lado de su app
    js, css, _ = carga_nueva()
    for n, t in (('carga.js', js), ('carga.css', css)):
        if os.path.isdir(os.path.join(PAG, 'nueva')):
            io.open(os.path.join(PAG, 'nueva', n), 'w', encoding='utf-8', newline='\n').write(t)
    # 📄 Privacidad, Términos y los enlaces de la bio se visten como la página nueva (`.nv`): a quien ya la tiene, o a todos
    for n in ('privacidad.html', 'terminos.html', 'links.html'):
        r = os.path.join(PAG, n)
        with open(r, 'rb') as f:
            antes = f.read()
        va = re.sub(rb'data-nueva="[01]"', b'data-nueva="%d"' % int(NUEVA_PARA_TODOS), antes, count=1)
        if va != antes:
            with open(r, 'wb') as f:
                f.write(va)
    # 🧩 las fuentes de las cartas armables (`comun/armable.py`): la MISMA `comun/fonts/embed.css` que usan los
    # generadores, servida una vez en `/cartas/fuentes.css` para que el Inventario dibuje la carta con sus letras
    fu = os.path.join(PAG, 'cartas', 'fuentes.css')
    os.makedirs(os.path.dirname(fu), exist_ok=True)
    with open(os.path.join(BASE, 'comun', 'fonts', 'embed.css'), 'rb') as f:
        src = f.read()
    if not os.path.exists(fu) or open(fu, 'rb').read() != src:
        with open(fu, 'wb') as f:
            f.write(src)
        print('✓ %s' % os.path.relpath(fu, BASE))


if __name__ == '__main__':
    main()
