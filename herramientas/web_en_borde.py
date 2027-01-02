# -*- coding: utf-8 -*-
"""🕳️ LA PÁGINA CONTRA SUS CASOS DE BORDE: la temporada vacía, una sola persona, y los datos caídos.

    python herramientas/web_en_borde.py            todos los casos (un minuto)
    python herramientas/web_en_borde.py vacio      uno solo
    python herramientas/web_en_borde.py --auto     el self-check, sin navegador

🔴 «EL POOL VACÍO ES UN ESTADO, NO UN ERROR»: pasa cada vez que arranca una temporada, y con datos de verdad ese camino no se
recorre nunca. Esta prueba buscaba las piezas de la página de antes; desde el 02/01/2027 recorre la nueva, página por página.

Los datos son los publicados hoy, a los que se les saca la gente y los eventos: así la forma es siempre la de verdad y no una copia
escrita acá que se queda vieja (la de antes tenía 15 campos y el lobby ya iba por 54). Los casos:

    vacio       nadie compitió todavía, los servidores están en cero y todo lo demás contesta vacío. Entra alguien verificado
    sin_cuenta  lo mismo, para quien no entró con Discord (la portada, la puerta y lo público)
    uno         una sola persona, sin carta, sin servidor y sin puntos: es quien mira
    a_medias    los datos del ranking llegan y todo lo demás está caído
    caida       no llega nada: tiene que DECIRLO, no quedar en blanco

Es ROJO si una página tira un error, se rompe una parte (`[nueva:…]` en la consola), queda casi vacía, sigue en «Cargando» a los 11
segundos, muestra algo roto («NaN», «undefined», «-3 días») o se corre de costado. Y en `caida`, si no avisa.

⚠️ Va por HTTP, con un servidor propio sobre `bot/paginas/` (lo levanta solo): por `file://` el navegador rechaza el pedido antes de
que la prueba lo conteste. No le pide ni le manda nada al bot: todo `/api` lo contesta la prueba, y lo de afuera sale vacío. De la red
sólo baja el lobby, al empezar.
"""
import asyncio
import copy
import functools
import http.server
import json
import os
import re
import sys
import threading

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [p for p in (AQUI, os.path.join(AQUI, 'bot'), os.path.join(AQUI, 'herramientas')) if p not in sys.path]
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
from ensayo_pagina import ROTO, RUTAS     # noqa: E402 — las mismas páginas que el ensayo de la fecha: una lista, no dos

WEB = os.path.join(AQUI, 'bot', 'paginas')
VIVA = os.environ.get('LG_WEB_RAIZ') or 'https://underlegends.pages.dev'
L = '/freestyle-rap/'
#: menos letras que esto en el cuerpo de la página es una página vacía
POCO = 60
#: lo que ve quien no entró con Discord
PUBLICAS = ['', 'entrada', 'ranking', 'guia', 'colabora', 'postula', 'soporte', 'tienda/ropa', 'r/makmah']
#: lo del lobby que son reglas y no gente: se queda en los casos vacíos. Lo demás se vacía, sea lo que sea
REGLAS = {'temporada', 'fase', 'caras_v', 'vivo_min', 'cal_desde', 'r2', 'cartas', 'tiers_reglas', 'rangos', 'crews_tiers', 'mult', 'tienda', 'div', 'mis',
          'guia', 'redes', 'requisitos', 'sello', 'leido', 'feed', 'novedades'}
SOLO = {'n': 'Solo', 'pos': 1, 'sv': '', 'cc': '', 'pts': 0, 'ev': 1, 'rg': '', 'rgc': '', 'ovr': 0, 'wr': '', 'pod': 0, 'oro': 0, 'seg': 0, 'ter': 0,
        'sem': 0, 'crew': '', 'k': 'solo', 'c': []}


def en_cero(x):
    """Lo mismo con todos sus números en cero: los servidores siguen estando el primer día, con su tier y sin eventos. Pura"""
    if isinstance(x, (str, bool)) or x is None:
        return x
    if isinstance(x, (int, float)):
        return 0
    return [en_cero(y) for y in x] if isinstance(x, list) else {k: v if k == 'tier' else en_cero(v) for k, v in x.items()}


def vaciar(d):
    """El lobby como queda el primer día de una temporada: las reglas, los servidores en cero y nadie. Pura"""
    o = {}
    for k, v in d.items():
        o[k] = copy.deepcopy(v) if k in REGLAS or v is None else type(v)()
    o['rivales'], o['mw'], o['svs'] = {}, None, en_cero(d.get('svs') or [])
    return o


def con_uno(d):
    """Lo mismo con una persona que tiene lo mínimo. Pura"""
    return dict(vaciar(d), gente=1, tabla=[dict(SOLO)])


def fallas(m, errores, avisa=False):
    """Lo que está mal en una página (lista vacía: bien). `avisa`: se espera el aviso de que no cargó. Pura"""
    if avisa:
        return [] if m.get('sin') else ['no dice que no cargó']
    out = ['dice que no cargó'] if m.get('sin') else []
    if m.get('n', 0) < POCO:
        out.append('casi vacía (%d letras)' % m.get('n', 0))
    if m.get('carga'):
        out.append('se queda en «%s»' % m['carga'])
    r = ROTO.search(m.get('t', ''))
    if r:
        out.append('muestra «%s»' % m['t'][max(0, r.start() - 30):r.end() + 20].replace('\n', ' / '))
    if m.get('ancho', 0) > 2:
        out.append('se corre %d px de costado' % m['ancho'])
    return out + ['error: ' + e for e in errores[:3]]


MIRA = """() => { const e = document.getElementById('inicio-nuevo'), R = e && e.shadowRoot, p = R && R.querySelector('#nv-pagina'), d = document.documentElement;
  const t = ((p || R || {}).textContent || '').replace(/\\s+/g, ' '), ve = {visibilityProperty: true, opacityProperty: true};
  // sólo lo que se ve: el Lobby guarda escondida la tabla que todavía no pediste, y ésa dice «Cargando» porque nadie la abrió
  const c = [...((p || R || document).querySelectorAll('*'))].find((x) => !x.children.length && /^Cargando/.test(x.textContent.trim()) && x.checkVisibility(ve));
  return {t, n: t.trim().length, carga: c ? c.textContent.trim().slice(0, 60) : '', sin: d.classList.contains('sin-pagina'), ancho: Math.max(d.scrollWidth, document.body.scrollWidth) - innerWidth}; }"""
PONE = """(() => { try { localStorage.setItem('lg:visita', '1'); localStorage.setItem('lg:carga', String(Date.now())); localStorage.setItem('lg:tuto', '1');
  const q = %s; if (q) localStorage.setItem('lg:dc', JSON.stringify(q)); } catch (e) {} navigator.sendBeacon = () => true; })()"""
IR = "(u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }"


class _Sitio(http.server.SimpleHTTPRequestHandler):
    """Como el sitio de verdad: lo que es un archivo, el archivo; lo demás, la página"""
    def send_head(self):
        ruta = self.translate_path(self.path)
        if not os.path.isfile(ruta) and not re.search(r'\.\w{2,5}$', self.path.split('?')[0]):
            self.path = '/index.html'
        return super().send_head()

    def log_message(self, *a):
        pass


def servir():
    sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(_Sitio, directory=WEB))
    sv.daemon_threads = True
    threading.Thread(target=sv.serve_forever, daemon=True).start()
    return sv, 'http://127.0.0.1:%d' % sv.server_address[1]


async def caso(br, raiz, nombre, lobby, demas, quien, rutas):
    """Un caso entero en una pestaña. Devuelve `[(página, [fallas])]`"""
    ctx = await br.new_context(viewport={'width': 1280, 'height': 900}, locale='es-US', timezone_id='America/New_York', service_workers='block', reduced_motion='reduce')
    cuerpo = None if lobby is None else json.dumps(lobby, ensure_ascii=False)
    abre = {'access-control-allow-origin': '*'}

    async def afuera(r):                                                 # lo de afuera es ruido; la copia de emergencia de los datos también tiene que faltar
        await r.fulfill(status=503 if '/copia/' in r.request.url else 200, headers=abre, body='')

    async def api(r):
        if re.search(r'/api/lobby\b', r.request.url):
            return await r.fulfill(status=503 if cuerpo is None else 200, content_type='application/json', body=cuerpo or 'no')
        await r.fulfill(status=demas, content_type='application/json', body='{}' if demas == 200 else 'no')

    async def version(r):                                                # la escribe el despliegue: en el repo no está
        await r.fulfill(status=200, content_type='application/json', body='{}')

    await ctx.route(re.compile(r'^https://'), afuera)
    await ctx.route('**/version.json*', version)
    await ctx.route('**/api/**', api)
    await ctx.add_init_script(PONE % json.dumps(quien))
    pg, errs, out = await ctx.new_page(), [], []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and m.text.startswith('[nueva') else None)
    await pg.goto(raiz + L + rutas[0], wait_until='domcontentloaded', timeout=30000)
    for i, r in enumerate(rutas):
        errs.clear()
        if i:
            await pg.evaluate(IR, L + r)
        m, ant = {}, -1
        for v in range(44):
            await pg.wait_for_timeout(250)
            m = await pg.evaluate(MIRA)
            carga = m['carga']                                           # la página avisa a los 8 segundos que no pudo: hasta ahí se la espera
            if m['sin'] or (v > 1 and m['n'] >= POCO and m['n'] == ant and not carga) or (i and v > 13 and not carga):
                break
            ant = m['n']
        out.append((r or 'lobby', fallas(m, list(errs), lobby is None)))
        if lobby is None and not out[-1][1]:
            break                                                        # el aviso tapa la página entera: con verlo una vez alcanza
    await ctx.close()
    return nombre, out


async def correr(cuales):
    from playwright.async_api import async_playwright
    import requests                       # y no urllib: con los certificados de Windows, en la PC de Dlx dice que el del sitio está vencido
    hoy = requests.get(VIVA + '/api/lobby', timeout=30).json()
    yo, uno = {'id': '100000000000000001', 'n': 'Prueba', 'clave': 'prueba', 'a': ''}, {'id': '100000000000000002', 'n': 'Solo', 'clave': 'solo', 'a': ''}
    casos = {'vacio': (vaciar(hoy), 200, yo, RUTAS), 'sin_cuenta': (vaciar(hoy), 200, None, PUBLICAS), 'uno': (con_uno(hoy), 200, uno, RUTAS),
             'a_medias': (hoy, 503, yo, RUTAS), 'caida': (None, 503, yo, [''])}
    sv, raiz = servir()
    try:
        async with async_playwright() as p:
            br = await p.chromium.launch(args=['--mute-audio'])
            hechos = await asyncio.gather(*(caso(br, raiz, n, *c) for n, c in casos.items() if not cuales or n in cuales))
            await br.close()
    finally:
        sv.shutdown()
    return hechos


def _auto():
    d = {'temporada': 'T2', 'gente': 9, 'tabla': [1], 'rangos': [1], 'rivales': {'a|b': [1, 2]}, 'mw': {'b': []}, 'lo_nuevo': {'x': 1}, 'nada': None, 'nombre': 'x'}
    v = vaciar(d)
    assert v['tabla'] == [] and v['gente'] == 0 and v['rangos'] == [1] and v['rivales'] == {} and v['mw'] is None and v['lo_nuevo'] == {} and v['nada'] is None and v['nombre'] == ''
    assert en_cero([{'sv': 'FFA', 'tier': 2, 'ev': 9, 'si': True, 'redes': [['x', 2.5]]}]) == [{'sv': 'FFA', 'tier': 2, 'ev': 0, 'si': True, 'redes': [['x', 0]]}] and vaciar({'svs': [{'n': 4}]})['svs'] == [{'n': 0}]
    assert d['tabla'] == [1] and con_uno(d)['tabla'][0]['k'] == 'solo' and con_uno(d)['gente'] == 1
    bien = {'n': 900, 't': 'hola', 'ancho': 0, 'sin': False}
    assert fallas(bien, []) == [] and fallas(dict(bien, n=3), []) and fallas(dict(bien, t='faltan NaN días'), []) and fallas(dict(bien, ancho=40), []) and fallas(bien, ['x'])
    assert fallas(dict(bien, carga='Cargando'), []) and fallas(dict(bien, sin=True), []) and fallas(dict(bien, sin=True), ['503'], True) == [] and fallas(bien, [], True)
    assert set(PUBLICAS) - {'tienda/ropa'} <= set(RUTAS), 'una página pública que ya no está en la lista'
    print('ok · la página en sus bordes')


if __name__ == '__main__':
    if '--auto' in sys.argv:
        raise SystemExit(_auto())
    from navegador import hace_falta      # la auditoría no baja el navegador: lo pide quien lo usa
    hace_falta()
    mal = 0
    for nombre, paginas in asyncio.run(correr([a for a in sys.argv[1:] if not a.startswith('-')])):
        rotas = [(r, f) for r, f in paginas if f]
        mal += len(rotas)
        print('%s %s: %s' % ('🔴' if rotas else '✅', nombre, 'avisa que no cargó' if nombre == 'caida' and not rotas else '%d de %d páginas bien' % (len(paginas) - len(rotas), len(paginas))))
        for r, f in rotas:
            print('   · %s: %s' % (r, ' · '.join(f)))
    raise SystemExit(1 if mal else 0)
