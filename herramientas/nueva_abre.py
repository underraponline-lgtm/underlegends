# -*- coding: utf-8 -*-
"""🚪 ¿LA PÁGINA QUE VEN TODOS ABRE? Entra como alguien sin cuenta, en celular y en PC, a cada página principal.

    python herramientas/nueva_abre.py           contra la página publicada
    python herramientas/nueva_abre.py --auto    para CI: rojo si algo falla (cada página se prueba dos veces antes)

Nació el 30/12/2026, el día que la página nueva se abrió para todos (Dlx: «primero sube este y chequea que funcione bien»).
Una página FALLA si:

    · abrió la de antes, o el aviso de «No pude cargar los datos»
    · se dibujó casi vacía (menos de `POCO` letras)
    · la página tiró un error
    · se puede correr de costado (algo más ancho que la pantalla)

Corre en web.yml después de cada despliegue. `/en` va al revés: tiene que seguir abriendo la vista en inglés.
"""
import os
import sys

WEB = os.environ.get('LG_WEB_RAIZ') or 'https://underlegends.pages.dev'
POCO = 400
L = '/freestyle-rap/'
RUTAS = ['', 'entrada', 'eventos', 'ranking', 'videos', 'ligas', 'tienda', 'pase', 'comunidad', 'crews', 'socios', 'guia', 'plazas',
         'tarjetas', 'postula']
MIRA = """() => { const e = document.getElementById('inicio-nuevo'), R = e && e.shadowRoot, d = document.documentElement;
  return {cual: window.__lgCual, n: R ? (R.querySelector('#nv-pagina') || R).textContent.length : 0, mal: d.classList.contains('sin-pagina'),
    ancho: Math.max(d.scrollWidth, document.body.scrollWidth) - innerWidth}; }"""


def fallas(m, errores, cual='nueva'):
    """Lo que está mal en una página abierta (lista vacía: bien). Pura"""
    out = []
    if m.get('mal'):
        out.append('no cargaron los datos')
    if m.get('cual') != cual:
        out.append('abrió la otra página (%s)' % m.get('cual'))
    if m.get('n', 0) < POCO:
        out.append('casi vacía (%d letras)' % m.get('n', 0))
    if m.get('ancho', 0) > 2:
        out.append('se corre %d px de costado' % m['ancho'])
    return out + ['error: ' + e for e in errores[:3]]


def abrir(ctx, ruta, cual):
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    try:
        pg.goto(WEB + ruta, wait_until='domcontentloaded', timeout=30000)
        m = {}
        for _ in range(30):
            pg.wait_for_timeout(400)
            m = pg.evaluate(MIRA)
            if m['n'] > POCO * 2 or m['mal']:
                break
        pg.wait_for_timeout(900)
        return fallas(pg.evaluate(MIRA), errs, cual)
    except Exception as e:   # noqa: BLE001 — lo que sea que no dejó abrirla es la falla
        return ['no abrió: ' + str(e)[:140]]
    finally:
        pg.close()


def correr():
    from playwright.sync_api import sync_playwright
    malos, total = [], 0
    with sync_playwright() as p:
        br = p.chromium.launch()
        for w, h in ((390, 844), (1366, 768)):
            ctx = br.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 600, has_touch=w < 600)
            ctx.add_init_script("try { localStorage.setItem('lg:visita', '1'); localStorage.setItem('lg:carga', String(Date.now())); } catch (e) {}")
            for r in RUTAS:
                total += 1
                f = abrir(ctx, L + r, 'nueva')
                if f:
                    f = abrir(ctx, L + r, 'nueva')
                if f:
                    malos.append((w, r or 'lobby', f))
            ctx.close()
        ctx = br.new_context(viewport={'width': 1366, 'height': 768})
        total += 1
        f = abrir(ctx, '/en', 'inicio')
        if f:
            malos.append((1366, 'en', f))
        br.close()
    return total, malos


def _self_check():
    ok = {'cual': 'nueva', 'n': 5000, 'mal': False, 'ancho': 0}
    assert fallas(ok, []) == []
    assert fallas(dict(ok, cual='inicio'), []) and fallas(dict(ok, n=10), []) and fallas(dict(ok, mal=True), [])
    assert fallas(dict(ok, ancho=30), []) and fallas(ok, ['x is not defined']) and fallas(dict(ok, cual='inicio'), [], 'inicio') == []


if __name__ == '__main__':
    _self_check()
    total, malos = correr()
    for w, r, f in malos:
        print('🔴 %d %s: %s' % (w, r, ' · '.join(f)))
    print('%d de %d páginas abren bien' % (total - len(malos), total))
    sys.exit(1 if malos and '--auto' in sys.argv else 0)
