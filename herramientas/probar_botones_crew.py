"""🧪 ¿Funciona cada botón de las crews? (15/11/2026, Dlx: «asegúrate que todos los botones de crew funcionen»). La página construida (bot/paginas), con la cuenta y el objeto simulados: cada clic
tiene que mandar al objeto la acción que corresponde. Nada llega al objeto de verdad: /api/avisos/crew* se contesta acá.

    python herramientas/probar_botones_crew.py [n]  (n: un solo caso, 0 a 5; antes, `npx vite build` en web/: prueba lo construido)
"""
import json, os, sys, time, mimetypes
from urllib.parse import urlparse, quote
from playwright.sync_api import sync_playwright

try:
    sys.stdout.reconfigure(encoding='utf-8')  # la consola de Windows no es UTF-8 y los nombres traen tildes y emojis
except Exception:
    pass

PAG = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'bot', 'paginas')
PROD = 'https://underlegends.pages.dev'
S = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'salida_botones_crew')
os.makedirs(S, exist_ok=True)
AHORA = int(time.time() * 1000)
DIA = 86400000
CREW = 'Desierto de Atacama'
CREW_OBJ = {'id': CREW, 'nombre': CREW, 'sigla': 'CZT', 'entrada': 'invitacion', 'oficial': False, 'creada': AHORA - 2 * DIA,
            'reps': [], 'gente': [['oasis', 'lider', AHORA - 2 * DIA], ['snow', 'colider', AHORA - DIA], ['six', 'veterano', AHORA - DIA],
                                  ['makmah', 'miembro', AHORA - DIA, AHORA + 3 * DIA]],
            'vence': 0, 'logo': 'esc:escudo.corona.e41373.0e0e10', 'desc': 'Del barrio pa’l mundo', 'req': {'rg': 'B', 'ev': 5}, 'fund': 'oasis'}
OTRA = {'id': 'Follombia', 'nombre': 'Follombia', 'sigla': 'FLB', 'entrada': 'pedido', 'oficial': True, 'creada': AHORA - 30 * DIA, 'reps': [],
        'gente': [['prosu', 'lider', 1], ['vlade', 'miembro', 1]], 'vence': 0, 'logo': '', 'desc': 'La crew de Colombia', 'req': {}, 'fund': ''}
LISTA = {'t': AHORA, 'max': 20, 'precio': 2500, 'ranking': {'modo': 'reps', 'n': 5}, 'crews': [CREW_OBJ, OTRA]}


def mia_lider():
    return {'ok': True, 'de': 'oasis', 'rol': 'lider', 'crew': CREW_OBJ, 'pedidos': [{'k': 'liberia', 't': AHORA - DIA}],
            'invitados': [{'k': 'tam', 'de': 'oasis', 't': AHORA - 3 * DIA}], 'links': [], 'max': 20, 'precio': 2500,
            'precio_nombre': 1000, 'precio_logo': 1000, 'saldo': 9000, 'espera_ms': 0, 'inv': [], 'ped': [], 'recibe': True}


def mia_afuera(con_inv=False):
    return {'ok': True, 'de': 'erian', 'crew': None, 'max': 20, 'precio': 2500, 'saldo': 9000, 'espera_ms': 0, 'recibe': True,
            'inv': [{'crew': CREW, 'de': 'oasis', 't': AHORA - DIA, 'nombre': CREW}] if con_inv else [], 'ped': []}


def correr(pw, quien, mia, ruta, pasos):
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 1375, 'height': 1000}, bypass_csp=True)
    mandados = []

    def servir(route, request):
        u = urlparse(request.url)
        if u.netloc != 'liga.test':
            return route.continue_()
        if u.path == '/api/avisos/crews':
            return route.fulfill(status=200, body=json.dumps(LISTA), headers={'content-type': 'application/json'})
        if u.path == '/api/avisos/crew-mia':
            return route.fulfill(status=200, body=json.dumps(mia), headers={'content-type': 'application/json'})
        if u.path == '/api/avisos/crew':
            d = request.post_data_json or {}
            d = {k: v for k, v in d.items() if k not in ('token',)}
            mandados.append(d)
            r = {'ok': True}
            if d.get('accion') == 'link_crear':
                r.update(cod='abcdefghjk', vence=AHORA + 7 * DIA, max=d.get('max', 0))
            if d.get('accion') == 'crear':
                r.update(crew=d.get('nombre'), saldo=6500, precio=2500, vence=0, logo='ok')
            return route.fulfill(status=200, body=json.dumps(r), headers={'content-type': 'application/json'})
        if u.path.startswith('/api/'):
            if request.method != 'GET':
                return route.fulfill(status=200, body='{"ok":true}', headers={'content-type': 'application/json'})
            return route.fulfill(response=route.fetch(url=PROD + u.path + ('?' + u.query if u.query else '')))
        p = os.path.join(PAG, u.path.lstrip('/').replace('/', os.sep))
        if not os.path.isfile(p):
            p = os.path.join(PAG, 'index.html')
        tipo = 'text/javascript' if p.endswith('.js') else (mimetypes.guess_type(p)[0] or 'application/octet-stream')
        route.fulfill(status=200, body=open(p, 'rb').read(), headers={'content-type': tipo})

    ctx.route('**/*', servir)
    dc = {'id': '700000000000000001', 'clave': quien, 'n': quien.capitalize()}
    ctx.add_init_script("try{localStorage.setItem('lg:visita','2026-11-10');localStorage.setItem('lg:carga',String(Date.now()));"
                        "localStorage.setItem('lg:cambios',JSON.stringify('9.99'));localStorage.setItem('lg:tuto','1');localStorage.setItem('lg:lista','1');"
                        "localStorage.setItem('lg:dc'," + json.dumps(json.dumps(dc)) + ")}catch(e){}")
    pg = ctx.new_page()
    pg.set_default_timeout(8000)
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://liga.test' + ruta, wait_until='load')
    # la nueva vive en el shadow root de #inicio-nuevo; la pregunta de la primera visita se contesta
    for _ in range(80):
        pg.wait_for_timeout(250)
        if pg.evaluate("""() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent === 'Sí' && x.offsetWidth); if (b) b.click();
            const R = (document.querySelector('#inicio-nuevo') || {}).shadowRoot; return !!R && !!R.querySelector('.cm-ci2 .cm-bo, #ct-hoja, .cu-sw, [role=switch]'); }"""):
            break
    pg.wait_for_timeout(1500)
    R = pg.locator('#inicio-nuevo')
    resultados = []
    for nombre, hacer, espera in pasos:
        antes = len(mandados)
        try:
            hacer(pg, R)
            pg.wait_for_timeout(700)
            nuevos = mandados[antes:]
            ok = espera(nuevos) if callable(espera) else (espera in [json.dumps(x, sort_keys=True) for x in nuevos])
            resultados.append((ok, nombre, nuevos))
        except Exception as e:
            resultados.append((False, nombre, 'ERROR ' + str(e)[:160]))
    try:
        pg.screenshot(path=os.path.join(S, 'crew_%s.png' % quien), full_page=False, timeout=8000)
    except Exception:
        pass  # la foto es para mirar: que falte no cambia si los botones andan
    b.close()
    return resultados, errs


def boton(texto, n=0):
    return lambda pg, R: R.get_by_role('button', name=texto, exact=True).nth(n).click()


def dos_toques(texto, confirmar, n=0):
    def f(pg, R):
        R.get_by_role('button', name=texto, exact=True).nth(n).click()
        pg.wait_for_timeout(200)
        R.get_by_role('button', name=confirmar, exact=True).first.click()
    return f


def es(**kw):
    return lambda xs: any(all(x.get(k) == v for k, v in kw.items()) for x in xs)


def texto(t):
    return lambda pg, R: R.get_by_text(t).first.wait_for(timeout=4000)


ruta_crew = '/freestyle-rap/crew/' + quote(CREW)

# 🆕 LA PÁGINA NUEVA (31/12/2026). Hasta ese día esto probaba los botones de la de antes, y desde que se abrió la nueva (30/12) moría
# esperando la pantalla de carga: nadie se enteró de que «Entrar con el link» e «invitar por nombre» no existían ahí.
with sync_playwright() as pw:
    def en(sec, f):
        def g(pg, R):
            pg.evaluate("(h) => { location.hash = h }", '#/crew/' + quote(CREW) + '/ajustes/' + sec)
            pg.wait_for_timeout(700)
            return f(pg, R)
        return g

    def buscar(pg, R):
        R.get_by_label('O invítalo por su nombre').fill('Bloo')
        pg.wait_for_timeout(300)
        R.locator('.cm-pn .iv').first.click()

    def fila(quien, luego):
        def f(pg, R):
            R.locator('.cm-aj .pn').get_by_role('button', name=quien).first.click()
            pg.wait_for_timeout(200)
            luego(pg, R)
        return f
    pasos_lider = [
        ('Armar un enlace para 5', en('invitar', lambda pg, R: (boton('Para 5')(pg, R), boton('Armar un enlace')(pg, R))), es(accion='link_crear', max=5)),
        ('Invitar a un sugerido', en('invitar', lambda pg, R: R.locator('.cm-pn .iv').first.click()), es(accion='invitar')),
        ('Buscar por nombre e invitar', en('invitar', buscar), lambda xs: any(x.get('accion') == 'invitar' and x.get('a') for x in xs)),
        ('Cancelar una invitación', en('invitar', boton('Cancelar')), es(accion='desinvitar', a='tam')),
        ('Aceptar un pedido', en('pedidos', boton('Que entre')), es(accion='decidir', a='liberia', si=True)),
        ('Rechazar un pedido', en('pedidos', boton('Ahora no')), es(accion='decidir', a='liberia', si=False)),
        ('Cambiar el rango', en('gente', fila('Six', boton('Miembro'))), es(accion='rol', a='six', rol='miembro')),
        ('Sacar (dos pasos)', en('gente', lambda pg, R: (boton('Sacar de la crew')(pg, R), pg.wait_for_timeout(200), boton('Sí, sacarlo')(pg, R))), es(accion='sacar', a='six')),
        ('Elegir un representante', en('reps', lambda pg, R: R.locator('.cm-aj .pn .cm-rp button').first.click()), es(accion='reps')),
        ('Cómo se entra: otra forma', en('entrada', lambda pg, R: R.locator('.cm-aj .pn .cm-ch button[aria-pressed=false]').first.click()), es(accion='entrada')),
    ]
    pasos_si = [('Aceptar la invitación', boton('Unirme'), es(accion='responder', crew=CREW, si=True))]
    pasos_no = [('No, gracias', boton('No, gracias'), es(accion='responder', crew=CREW, si=False))]
    pasos_link = [('Entrar con el enlace', boton('Unirme'), es(accion='link_unirse', cod='abcdefghjk'))]
    pasos_pedir = [('Pedir entrar a otra crew', lambda pg, R: R.locator('.cm-ci2 .bt').first.click(), es(accion='pedir', crew='Follombia'))]
    pasos_cuenta = [('Recibir invitaciones: apagar', lambda pg, R: R.get_by_text('Recibir invitaciones de otras crews').first.click(), es(accion='pref_inv', si=False))]
    total, fallas = 0, 0
    casos = [('oasis', mia_lider(), ruta_crew, pasos_lider), ('erian', mia_afuera(True), ruta_crew, pasos_si), ('erian', mia_afuera(True), ruta_crew, pasos_no),
             ('erian', mia_afuera(), ruta_crew + '?u=abcdefghjk', pasos_link), ('erian', mia_afuera(), '/freestyle-rap/crew/Follombia', pasos_pedir),
             ('oasis', mia_lider(), '/cuenta/crew', pasos_cuenta)]
    if len(sys.argv) > 1:   # `python … 1`: sólo ese caso, para correrlos de a uno
        casos = [casos[int(sys.argv[1])]]
    for quien, mia, ruta, pasos in casos:
        res, errs = correr(pw, quien, mia, ruta, pasos)
        print('\n── %s en %s' % (quien, ruta))
        for ok, nombre, nuevos in res:
            total += 1
            fallas += 0 if ok else 1
            print(('   ✓ ' if ok else '   🔴 ') + nombre + ('' if ok else '  → ' + json.dumps(nuevos, ensure_ascii=False)[:220]))
        if errs:
            print('   errores de la página:', errs[:3])
    print('\n%d de %d bien' % (total - fallas, total))
    sys.exit(1 if fallas else 0)
