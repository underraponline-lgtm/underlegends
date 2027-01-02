# -*- coding: utf-8 -*-
"""🔒 LAS PRUEBAS DE `comun/candado.py`: que lo que se dibuja sólo abra el dibujo, y que un nombre salga siempre como texto.

    python herramientas/candado_prueba.py --auto     sin navegador ni red: lo corre la CI
    python herramientas/candado_prueba.py --vivo     con Chromium de verdad y archivos de mentira

Tres cosas mira la primera:
  1. las reglas del candado, caso por caso;
  2. que NINGÚN programa de los que dibujan abra una página sin ponérselo (los que abren nuestra web van en `SIN`);
  3. las SEIS tarjetas, con una persona de verdad y un nombre que trae una etiqueta, comillas y un «&»: tiene que salir escrito.
     Se probó contra el código de antes y las seis daban rojo: una prueba que no puede fallar no prueba nada.
"""
import os
import re
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BASE)
sys.path.insert(0, os.path.join(BASE, 'bot'))
from comun.candado import deja, pon, t                       # noqa: E402
from filtro_nombres import con_codigo                        # noqa: E402


#: dónde se mira que nadie abra una página sin candado: lo que corre solo
DONDE = ('01_Temporada', '02_Competitivo', '03_Servidor', '04_Pais', '05_Liga', 'bot', 'comun', 'sheet')
#: y los que no lo llevan, con su porqué
SIN = {
    'bot/con_marco.py': 'abre nuestra página web (/marco/…), que necesita sus programas; ahí los nombres los pone React, como texto',
    'bot/cartas_crew.py': 'lo mismo: /marco/… de nuestra página',
    'bot/og_links.py': 'lo mismo: /og/… de nuestra página',
}


def _programas():
    for d in DONDE:
        for r, ds, fs in os.walk(os.path.join(BASE, d)):
            # lo que es exploración de diseño no corre solo ni toca datos de nadie
            ds[:] = [x for x in ds if x not in ('disenos', 'salida', '__pycache__', 'node_modules')]
            for f in fs:
                if f.endswith('.py'):
                    yield os.path.relpath(os.path.join(r, f), BASE).replace(os.sep, '/')


def sin_candado(texto):
    """Los renglones que abren una página y no le ponen el candado en los cuatro que siguen"""
    L = texto.split('\n')
    mal = []
    for i, x in enumerate(L):
        if re.search(r'\.new_page\(', x) and not x.lstrip().startswith('#'):
            # la llamada puede seguir en varios renglones: se cuenta desde donde cierra
            j, abre = i, 0
            while j < len(L):
                abre += L[j].count('(') - L[j].count(')')
                if abre <= 0:
                    break
                j += 1
            if not re.search(r'\b(?:CANDADO|_CN)\.pon(_a)?\(', '\n'.join(L[i:j + 5])):
                mal.append(i + 1)
    return mal


def _self_check():
    mal = []

    def ok(c, que):
        print('   %s %s' % ('✅' if c else '🔴', que))
        if not c:
            mal.append(que)

    ok(t('LASD9<3') == 'LASD9&lt;3' and t(None) == '' and t('R&B "x"') == 'R&amp;B &quot;x&quot;', 'un nombre va como texto')
    ok(con_codigo('<b>Gus') and con_codigo('x </div>') and con_codigo('--todas') and not any(con_codigo(x) for x in ('LASD9<3', 'R&B', 'a > b', 'Gus <', '.Sosa', 'Mc-Lo', '')),
       'un nombre con una etiqueta adentro se reconoce, y un corazón no lo es')
    ok(deja('document', 'file:///r/a.html', True) and not deja('document', 'file:///r/a.html'), 'la página sí; otra adentro, no')
    ok(not any(deja('document', x, True) for x in ('file:///r/nota.txt', 'file:///r/a.json', 'https://otro.sitio/a.html')), 'y la página no salta a otro lado')
    ok(deja('image', 'file:///r/a.PNG?x=1') and deja('font', 'https://x/y') and deja('image', 'https://cdn/x'), 'imágenes y letras, sí')
    ok(not deja('image', 'file:///r/a.txt') and not deja('stylesheet', 'file:///r/a') and not deja('media', 'file:///r/a.json'),
       'del disco, sólo lo que es un dibujo')
    ok(not any(deja(x, 'https://x/y.js') for x in ('script', 'xhr', 'fetch', 'websocket', 'other', 'object', 'manifest', 'ping', '')),
       'programas y lo demás, no')
    ok(sin_candado('pg = b.new_page(a,\n  b=1)\nCANDADO.pon(pg)') == [] and sin_candado('pg = b.new_page()\npg.goto(1)') == [1],
       'el que mira los programas ve al que no lo tiene')
    flojos = []
    for p in _programas():
        if p in SIN:
            continue
        with open(os.path.join(BASE, p), encoding='utf-8') as f:
            flojos += ['%s:%d' % (p, n) for n in sin_candado(f.read())]
    ok(not flojos, 'todo lo que dibuja lleva su candado%s' % (': falta en ' + ', '.join(flojos) if flojos else ''))
    ok(all(os.path.exists(os.path.join(BASE, p)) for p in SIN), 'las excepciones existen')
    for que, mal_ in _cartas():
        ok(not mal_ or mal_.startswith('('), 'la tarjeta «%s» escribe el nombre como texto%s' % (que, ': ' + mal_ if mal_ else ''))
    return not mal


#: un nombre que trae de todo, para pasarlo por las tarjetas de verdad
TRAMPA = '<b id=trampa>Gus"\'&'
CARTAS = ('temporada', 'competitivo', 'servidor', 'pais', 'liga', 'bloqueada')


def carta_con(que, nombre, base=BASE):
    """El HTML de una tarjeta de verdad, la de la primera persona que haya, con `nombre` puesto en su lugar. `None` si todavía no hay
    nadie: una temporada recién arrancada tiene el pool en cero y eso no es un error. Cambia de carpeta: se llama en un proceso aparte"""
    import io as _io
    import json as _json
    for p in (base, os.path.join(base, 'sheet'), os.path.join(base, 'bot')):
        sys.path.insert(0, p)

    def en(carpeta, *mas):
        sys.path.insert(0, os.path.join(base, carpeta, *mas))
        os.chdir(os.path.join(base, carpeta))

    def primero(pool):
        with _io.open(os.path.join(base, 'datos', pool), encoding='utf-8') as f:
            p = _json.load(f) or []
        c = next(iter(p if isinstance(p, list) else p.values()), None)
        return c and {k: (nombre if k in ('raw', 'full', 'nombre', 'name', 'n') else v) for k, v in c.items()}
    if que == 'temporada':
        c = primero('temporada_pool.json')
        en('01_Temporada')
        import normal_v3
        return c and normal_v3.card(c)
    if que == 'competitivo':
        c = primero('competitivo_pool.json')
        en('02_Competitivo', 'v2')
        import gencomp
        return c and gencomp.card(c, 0)
    if que in ('servidor', 'pais'):
        en('03_Servidor' if que == 'servidor' else '04_Pais')
        import generar
        g = generar.cargar()
        g = list(g[0] if isinstance(g, tuple) else g)[:1]
        if not g:
            return None
        g[0]['nombre'] = nombre
        t = generar.montar(g)
        return generar.TS.carta(0, 's0') if que == 'servidor' else t if isinstance(t, str) else repr(t)
    if que == 'liga':
        en('05_Liga')
        import carta
        # las ligas se leen de Discord al dibujar: acá va una inventada, con su liga también tramposa
        carta.G.POR['prueba'] = {'n': nombre, 'sv': 'FFA', 'tabla': [[nombre, 3, 2, 6], ['Ana', 3, 1, 3], ['Leo', 3, 0, 0]], 'fechas': [], 'ks': {}}
        return carta.carta('prueba', 0)
    from comun import bloqueada
    return bloqueada.html(nombre, 'ar', 0, carta='temporada')


def _cartas():
    """`[(tarjeta, qué pasó)]`: '' si el nombre tramposo salió como texto. Una por proceso, que cada una trae sus propios módulos"""
    import subprocess
    out = []
    for que in CARTAS:
        r = subprocess.run([sys.executable, '-X', 'utf8', os.path.abspath(__file__), '--una', que], capture_output=True, text=True,
                           encoding='utf-8', errors='replace', timeout=120)
        ult = (r.stdout.strip().split('\n') or [''])[-1]
        out.append((que, ult[1:].strip() if ult.startswith('=') else 'no se pudo dibujar: %s' % (r.stderr.strip().split('\n')[-1][:120] or ult[:120])))
    return out


def _una(que):
    import contextlib
    import io as _io
    with contextlib.redirect_stdout(_io.StringIO()):
        h = carta_con(que, TRAMPA)
    if h is None:
        print('= (todavía no hay nadie)')
    elif '<b id=trampa' in h.lower():
        print('= el nombre salió como etiqueta')
    elif 'id=trampa' not in h.lower():
        print('= el nombre no aparece: esta prueba no está mirando nada')
    else:
        print('= ')
    return 0


def _vivo():
    """Con Chromium de verdad y archivos de mentira en una carpeta temporal"""
    import pathlib
    import tempfile
    from playwright.sync_api import sync_playwright
    with tempfile.TemporaryDirectory() as d:
        pathlib.Path(d, 'nota.txt').write_text('NO SE TIENE QUE VER', encoding='utf-8')
        pathlib.Path(d, 'a.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>', encoding='utf-8')
        pathlib.Path(d, 'p.js').write_text('window.entro=1', encoding='utf-8')
        q = pathlib.Path(d, 'q.html')
        q.write_text('<!doctype html><meta charset="utf-8"><img src="a.svg"><script src="p.js"></script><iframe src="nota.txt"></iframe>'
                     '<object data="nota.txt"></object><embed src="nota.txt">', encoding='utf-8')
        with sync_playwright() as pw:
            b = pw.chromium.launch()
            r = {}
            for n in ('sin', 'con'):
                pg = b.new_page()
                if n == 'con':
                    pon(pg)
                pg.goto(q.as_uri())
                pg.wait_for_timeout(500)
                r[n] = (pg.evaluate('document.images[0].naturalWidth'), bool(pg.evaluate('window.entro')),
                        sum('NO SE TIENE QUE VER' in (f.evaluate('document.body?document.body.innerText:""') or '') for f in pg.frames[1:]))
            pathlib.Path(d, 's.html').write_text('<!doctype html><p>hola</p><meta http-equiv="refresh" content="0;url=nota.txt">', encoding='utf-8')
            for n in ('sin', 'con'):
                pg = b.new_page()
                if n == 'con':
                    pon(pg)
                pg.goto(pathlib.Path(d, 's.html').as_uri())
                pg.wait_for_timeout(500)
                r[n] += ('NO SE TIENE QUE VER' in pg.content(),)
            b.close()
    print('   sin candado: imagen %s, programa %s, archivos a la vista %d, salta a otro %s' % r['sin'])
    print('   con candado: imagen %s, programa %s, archivos a la vista %d, salta a otro %s' % r['con'])
    bien = r['con'] == (9, False, 0, False) and r['sin'][2] > 0 and r['sin'][3]
    print('   %s' % ('✅ el candado anda' if bien else '🔴 el candado no corta'))
    return bien


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:                                    # noqa: BLE001
        pass
    if '--una' in sys.argv:
        sys.exit(_una(sys.argv[sys.argv.index('--una') + 1]))
    sys.exit(0 if (_vivo() if '--vivo' in sys.argv else _self_check()) else 1)
