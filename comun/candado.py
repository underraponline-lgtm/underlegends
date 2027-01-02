# -*- coding: utf-8 -*-
"""🔒 LO QUE SE DIBUJA SÓLO ABRE EL DIBUJO, Y LO QUE ESCRIBE LA GENTE VA COMO TEXTO.

    from comun import candado as CANDADO

    CANDADO.pon(pg)              # recién creada la página (Playwright sincrónico)
    await CANDADO.pon_a(pg)      # lo mismo, asincrónico
    CANDADO.t(nombre)            # un nombre, un título, una frase: así se pone adentro de un HTML

    python herramientas/candado_prueba.py --auto     el self-check: lo corre la CI
    python herramientas/candado_prueba.py --vivo     la prueba de verdad, con Chromium y archivos de mentira

⚠️ LAS PRUEBAS VIVEN AFUERA A PROPÓSITO: `comun/` entera entra en la huella de las tarjetas (`comun/huella_codigo.py`), y acá cada
retoque a una prueba redibujaría a todos. En este archivo va sólo lo que de verdad toca un dibujo.

POR QUÉ HACEN FALTA LAS DOS COSAS (revisión del 02/01/2027, que pidió Dlx). Las cartas y las imágenes de Discord se arman
como una página y se les saca una foto. En esa página entran nombres, títulos y frases que escribió cualquiera:

  1. `t()`: un nombre es texto, siempre. «LASD9<3» se tiene que leer «LASD9<3», y no como el principio de una etiqueta.
  2. `pon()`: y si algún texto se escapa —un campo nuevo, un programa nuevo—, la página no puede abrir nada más que su propio
     archivo, imágenes, letras y estilos. Ni otra página adentro, ni un programa, ni un archivo que no sea un dibujo.

⚠️ LA SEGUNDA NO REEMPLAZA A LA PRIMERA NI AL REVÉS: la primera cuida que la carta diga lo que tiene que decir; la segunda
no depende de que nadie se acuerde de la primera.

⚠️ TODO PROGRAMA QUE ABRA UNA PÁGINA PARA DIBUJAR PASA POR ACÁ, y el self-check lo mira: si aparece un `new_page(` sin su
candado en lo que corre solo, la CI se pone roja. Los que abren NUESTRA página web van en `SIN` de ese self-check, con su porqué.
"""
import html as _html
import re

#: lo que un dibujo puede pedir. Cualquier otra cosa se corta
PASA = ('image', 'font', 'stylesheet', 'media')
#: y del disco, sólo archivos que son un dibujo, una letra o un estilo
DIBUJO = re.compile(r'\.(png|jpe?g|webp|gif|svg|avif|ico|woff2?|ttf|otf|css|mp4|webm|mp3|m4a|ogg|wav)$', re.I)


def t(x):
    """Un texto, listo para ponerlo adentro de un HTML: en una etiqueta o entre comillas de un atributo.

    ⚠️ EL TAMAÑO DE LA LETRA SE MIDE CON EL NOMBRE SIN PASAR POR ACÁ: un «&» escrito ocupa uno y no cinco."""
    return _html.escape(str(x if x is not None else ''), quote=True)


def deja(tipo, url, principal=False):
    """¿Se deja este pedido? `principal`: es la página misma y no una adentro de otra. La página es siempre un `.html` del disco: si algo
    escrito la manda a otro lado (un salto adentro del texto), no va"""
    u = str(url or '').split('?', 1)[0].split('#', 1)[0]
    disco = u.lower().startswith('file:')
    if tipo == 'document':
        return bool(principal) and disco and u.lower().endswith('.html')
    return tipo in PASA and (not disco or bool(DIBUJO.search(u)))


def _de(pedido):
    """Los tres datos de un pedido de Playwright"""
    tipo = pedido.resource_type
    marco = None
    if tipo == 'document':
        try:
            marco = pedido.frame.parent_frame
        except Exception:                                # noqa: BLE001 — sin saber de qué marco es, no es la principal
            marco = True
    return tipo, pedido.url, tipo == 'document' and marco is None


def pon(pagina):
    """Le pone el candado a una página (o a un contexto) recién creada. Devuelve la misma"""
    pagina.route('**/*', lambda r: r.continue_() if deja(*_de(r.request)) else r.abort())
    return pagina


async def pon_a(pagina):
    """Lo mismo para quien usa Playwright asincrónico"""
    async def _f(r):
        await (r.continue_() if deja(*_de(r.request)) else r.abort())
    await pagina.route('**/*', _f)
    return pagina
