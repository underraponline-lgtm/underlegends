# -*- coding: utf-8 -*-
"""🚪 ¿LA PORTADA FIJA CAE JUSTO DONDE VA LA DE VERDAD? Mide las dos en un navegador, pieza por pieza.

    python herramientas/portada_fija.py                 contra la página publicada
    python herramientas/portada_fija.py --en URL        contra otra dirección (un servidor local con bot/paginas y /api)
    python herramientas/portada_fija.py --auto          para CI: rojo si algo se corre más de TOPE píxeles

La Entrada tarda varios segundos en armarse en un celular modesto. Mientras tanto se ve una copia quieta (`portada_fija()` en
web/montar.py), y si la copia no cae en el mismo lugar, la página SALTA justo cuando la persona la está leyendo. Los números de
esa copia están escritos dos veces —en `CSS_PORTADA` y en entrada.css—, así que esto los compara midiendo: primero con el
código frenado (se queda la copia) y después suelto (la copia se va). Nació el 31/12/2026, el mismo día que la copia.
"""
import os
import sys

WEB = os.environ.get('LG_WEB_RAIZ') or 'https://underlegends.pages.dev'
TOPE = 5   # px, contando el ancho: una letra centrada que mide 4 px más se corre 2 por lado, y eso no se ve
CASOS = [(390, 844), (360, 740), (430, 932), (320, 568), (375, 667)]

# [x, y, ancho, alto] de cada pieza; los textos, por su tinta y no por su caja
MIDE = r"""(fija) => { const s = fija ? document : document.querySelector('#inicio-nuevo').shadowRoot, p = fija ? '#lg-por ' : '.en ';
  const T = (e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map((x) => Math.round(x * 10) / 10); };
  const C = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map((x) => Math.round(x * 10) / 10); };
  const Q = (x) => s.querySelector(p + x), l = Q('.let').children;
  return { quien: T(l[0]), sigue: T(l[1]), fondo: C(Q('.fon')), mano: C(Q('.fig')), titulo: T(Q(fija ? '.tx b' : '.pie h1')), texto: T(Q(fija ? '.tx p' : '.pie .su')), marca: C(Q(fija ? '.ma' : '.bar .ma img')) }; }"""


def medir(b, base, ancho, alto, en):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='es-MX', service_workers='block', reduced_motion='reduce')
    if en:
        c.add_init_script("localStorage.setItem('lg:lang','en')")
    g = c.new_page()
    quietas = []
    # se queda esperando, sin contestar: con un error la página se recarga en la de antes
    g.route('**/nueva/nueva.js*', lambda r: quietas.append(r))
    g.goto(base + '/freestyle-rap/entrada', wait_until='commit')
    g.wait_for_selector('#lg-por .let.le', timeout=20000, state='attached')
    g.wait_for_function("() => [...document.querySelectorAll('#lg-por img')].every((x) => x.complete && x.naturalWidth)", timeout=20000)
    a = g.evaluate(MIDE, True)
    for r in quietas:
        r.abort()
    g.close()
    g = c.new_page()
    g.goto(base + '/freestyle-rap/entrada?otra=1', wait_until='commit')
    g.wait_for_function("() => { const r = document.querySelector('#inicio-nuevo'); return r && r.shadowRoot && r.shadowRoot.querySelector('.en .pie h1') && !document.getElementById('lg-por'); }", timeout=30000)
    g.evaluate('() => document.fonts.ready')
    g.wait_for_timeout(900)
    d = g.evaluate(MIDE, False)
    c.close()
    return a, d


def correr(base):
    from playwright.sync_api import sync_playwright
    malos = 0
    with sync_playwright() as p:
        b = p.chromium.launch()
        for en in (False, True):
            for an, al in CASOS:
                a, d = medir(b, base, an, al, en)
                dif = {k: max(abs(x - y) for x, y in zip(a[k], d[k])) for k in a}
                feo = {k: (a[k], d[k]) for k, v in dif.items() if v > TOPE}
                malos += len(feo)
                print('%s %dx%d %s  corrido como mucho %.1f px' % ('🔴' if feo else '✅', an, al, 'inglés' if en else 'español', max(dif.values())))
                for k, (x, y) in feo.items():
                    print('      %s: la fija %s, la de verdad %s' % (k, x, y))
        b.close()
    return malos


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    a = sys.argv[1:]
    m = correr(a[a.index('--en') + 1].rstrip('/') if '--en' in a else WEB)
    if m:
        print('🔴 %d piezas de la portada fija no caen donde va la de verdad: la página salta al abrir. Los números: CSS_PORTADA en web/montar.py contra web/src/nueva/paginas/entrada.css' % m)
    if m and '--auto' in a:
        sys.exit(1)
