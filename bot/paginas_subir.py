# -*- coding: utf-8 -*-
"""SUBIR `bot/paginas/` A CLOUDFLARE PAGES, SIN WRANGLER.

    python bot/paginas_subir.py            qué subiría, sin tocar nada
    python bot/paginas_subir.py --aplicar  lo sube y lo publica
    python bot/paginas_subir.py --aplicar --rama prueba
                                           lo sube SIN tocar la de todos: queda en
                                           prueba.underlegends.pages.dev para mirarlo

🔴 POR QUE EXISTE: EL SITIO NO SE PODIA DESPLEGAR DESDE ACA.

`npx wrangler pages deploy` pide **Node 22** y esta máquina tiene la 18, así
que la única forma de publicar un cambio del hub era a mano desde el panel.
Un sitio que sólo se puede actualizar a mano queda viejo el día que nadie se
acuerda — y el ciclo, que es lo que mantiene todo esto solo, no podía tocarlo.

⚠️ **Y ESO YA COSTABA ALGO MEDIBLE**: `bot/subir_web.py` publica el *payload*
en KV en cada corrida, así que los datos del hub estaban frescos y su HTML,
CSS y JS eran los del día que alguien corrió wrangler. Las dos mitades de la
misma página con dos edades distintas.

COMO FUNCIONA
-------------
Pages tiene una API de **subida directa** en tres pasos, y hay que hacer los
tres: pedir un token de subida, subir los archivos por su **hash**, y recién
después crear el despliegue con el manifiesto.

    1. POST .../pages/projects/<p>/upload-token   -> un JWT
    2. POST .../pages/assets/upload               -> los archivos, en base64
    3. POST .../pages/projects/<p>/deployments    -> el manifiesto

⚠️ **EL HASH NO ES EL DEL CONTENIDO A SECAS.** Pages usa un blake3 de 16
bytes sobre `contenido + extensión`, y como acá no hay blake3 en la
biblioteca estándar, se manda el paso 2 con **todos** los archivos y se deja
que el paso 3 pida los que falten. Con cinco archivos y 152 KB, subir de más
cuesta menos que traer una dependencia.

⚠️ **`_worker.js` NO ES UN ARCHIVO SERVIBLE**, es el Worker de Pages: va en
el manifiesto igual pero Cloudflare lo trata distinto. Si se omite, el sitio
pierde `/api/lobby` y la página queda sin datos **sin fallar** — se ve la
maqueta vacía, que es el peor síntoma posible.
"""
import base64
import hashlib
import io
import json
import mimetypes
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
SITIO = os.path.join(SCR, 'paginas')
PROYECTO = 'underlegends'
API = 'https://api.cloudflare.com/client/v4'

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

# ⚠️ `mimetypes` no conoce estos dos en Windows (y depende de /etc/mime.types en Linux): salían como
# `application/octet-stream`. Las fuentes del Inicio nuevo (inicio/f/*.woff2) son las que más lo necesitan.
mimetypes.add_type('font/woff2', '.woff2')
mimetypes.add_type('image/webp', '.webp')


def env():
    d = dict(os.environ)
    p = os.path.join(BASE, '.env')
    if os.path.exists(p):
        for l in io.open(p, encoding='utf-8'):
            l = l.strip()
            if l and not l.startswith('#') and '=' in l:
                k, v = l.split('=', 1)
                d[k.strip()] = v.strip().strip('"\'')
    return d


def archivos():
    """`[(ruta_publicada, bytes)]` de todo lo que hay en `paginas/`."""
    out = []
    for raiz, _ds, fs in os.walk(SITIO):
        for f in sorted(fs):
            p = os.path.join(raiz, f)
            r = os.path.relpath(p, SITIO).replace('\\', '/')
            out.append((r, io.open(p, 'rb').read()))
    return sorted(out)


def version_corta(fs):
    """🪶 Las dos versiones más nuevas de `cambios.json`, solas, en `/version.json` (29/12/2026). Cada visita bajaba el historial
    entero —859 versiones, 291 KB comprimidos, el archivo más pesado de la página— sólo para saber cuál es la última. Se arma al
    subir, así nunca queda viejo: no hay un archivo que alguien tenga que acordarse de rehacer. `None` si no hay de dónde"""
    d = dict(fs).get('cambios.json')
    try:
        cs = json.loads(d.decode('utf-8'))['cambios'][:2]
    except (AttributeError, ValueError, KeyError, TypeError):
        return None
    return json.dumps({'cambios': cs}, ensure_ascii=False, separators=(',', ':')).encode('utf-8') if cs else None


#: 🔎 la dirección pública del sitio (la del mapa, la de los datos que lo arman)
WEB = 'https://underlegends.pages.dev'
#: las páginas fijas del mapa del sitio. Sin las de cada cuenta o del dueño (Mi cuenta, el Dashboard, el panel del socio,
#: el Inventario): no tienen nada que buscar, y `robots.txt` les dice que no
PAGINAS_MAPA = ('/freestyle-rap/', '/freestyle-rap/entrada', '/freestyle-rap/plazas', '/freestyle-rap/comunidad',
                '/freestyle-rap/colabora', '/freestyle-rap/postula', '/freestyle-rap/eventos', '/freestyle-rap/tarjetas', '/freestyle-rap/ligas',
                '/freestyle-rap/ligas/clausura', '/freestyle-rap/ligas/competitivo', '/freestyle-rap/pase',
                '/freestyle-rap/tienda', '/freestyle-rap/publicaciones', '/freestyle-rap/socios',
                '/freestyle-rap/socios/sumar', '/freestyle-rap/guia', '/freestyle-rap/salon', '/freestyle-rap/crews',
                '/freestyle-rap/competencias', '/freestyle-rap/invitar', '/freestyle-rap/videos', '/cambios',
                '/links')


def _rankings():
    """Las pestañas del Ranking, de `RANKINGS` en web/src/ranking.jsx: un solo lugar, o la que se sume no entra al mapa."""
    import re
    try:
        src = io.open(os.path.join(BASE, 'web', 'src', 'ranking.jsx'), encoding='utf-8').read()
        m = re.search(r'export const RANKINGS = \[([^\]]*)\]', src)
        return re.findall(r"'([a-z]+)'", m.group(1)) if m else []
    except OSError:
        return []


def _slug_comp(n):
    """como `slugComp` de bot/paginas/_worker.js: la dirección de una competencia del Ranking global"""
    import re
    import unicodedata
    s = ''.join(c for c in unicodedata.normalize('NFD', str(n or '')) if not unicodedata.category(c).startswith('M')).lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')[:80]


def _competencias():
    """🏆 las competencias de los pros (31/12/2026): sus páginas ya tenían título y texto propios, y nadie las enlazaba."""
    try:
        H = json.load(io.open(os.path.join(BASE, 'bot', 'paginas', 'global_historia.json'), encoding='utf-8'))
    except (OSError, ValueError):
        return []
    return sorted({_slug_comp(t[1]) for h in (H.get('p') or {}).values() for t in (h or {}).get('t') or [] if len(t) > 1} - {''})


#: el bucket público (los videos del archivo)
R2 = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev'


def _norm_n(s):
    """como `normN` de web/src/archivo_ul.js: sin tildes, signos ni mayúsculas (el id del video, `ridDe()`)"""
    import re
    import unicodedata
    s = unicodedata.normalize('NFD', str(s or ''))
    return re.sub(r'[^a-z0-9]', '', ''.join(ch for ch in s if not unicodedata.combining(ch)).lower())


def sitemap(requests):
    """🔎 EL MAPA DEL SITIO PARA GOOGLE (21/11/2026, el plan de alcance; Dlx: «dale»). `(bytes, cuántas, de dónde)`.

    Medido ese día: Google no tenía ni una página del sitio, y `/sitemap.xml` contestaba el index.html. Los links de
    adentro son `#/…` y Google ignora lo que va después del `#`, así que sin esto no tiene cómo saber que existen los
    perfiles, los servidores o el Ranking global.

    ⚠️ SE ARMA AL PUBLICAR, NO EN EL WORKER NI EN EL REPO. Los perfiles son 869 y viajan en `/api/perfiles` (casi 1 MB):
    leerlos en el Worker de Pages se come sus 10 ms, y `guardar.sh` sólo commitea `datos/`. Acá se leen de la página
    publicada —lo que el ciclo ya subió—, y como esto corre en los dos que publican (web.yml y el paso 2c del ciclo), el
    mapa sale igual en los dos. Sin `lastmod` a propósito: cambiaría el sello en cada corrida y no le dice nada a Google.

    ⚠️ Sin datos no se publica un mapa pelado: se reusa el publicado, y si tampoco está, van sólo las páginas fijas.
    """
    from urllib.parse import quote
    rutas = list(PAGINAS_MAPA) + ['/freestyle-rap/ranking/' + r for r in _rankings()]
    de = 'las páginas fijas'

    def pedir(ruta):
        r = requests.get(WEB + ruta, headers={'accept': 'application/json'}, timeout=90)
        return r.json() if r.status_code == 200 else None
    try:
        L = pedir('/api/lobby') or {}
        P = (pedir('/api/perfiles') or {}).get('p') or {}
        G = pedir('/api/ligas') or {}
    except Exception as e:                                   # noqa: BLE001
        print('   ⚠️ el mapa del sitio: no pude leer la página publicada (%s)' % str(e)[:80])
        L, P, G = {}, {}, {}
    # sin los perfiles de quien todavía no compitió (31/12/2026): están vacíos, y Google mira cuántas páginas valen la pena
    claves = {str(f.get('k')) for f in (L.get('tabla') or []) if f and f.get('k')} | {k for k, x in P.items() if (x or {}).get('ev')}
    if L and claves:
        de = 'la página publicada'
        rutas += ['/freestyle-rap/sv/' + s['sv'] for s in (L.get('svs') or []) if s and s.get('sv')]
        rutas += ['/freestyle-rap/pais/' + str(p['cc']).lower() for p in (L.get('paises') or []) if p and p.get('cc')]
        rutas += ['/freestyle-rap/ligas/' + quote(str(x['id']), safe='') for x in ((G.get('lobby') or {}).get('ligas') or [])
                  if x and x.get('id') and x.get('n')]
        rutas += ['/freestyle-rap/crew/' + quote(str(c.get('clave') or c.get('crew')), safe='') for c in (L.get('crews') or [])
                  if c and (c.get('clave') or c.get('crew'))]
        # sin las claves que son un ID de Discord (un nombre que la llave trajo pegado a su número): no son un perfil
        import re
        rutas += ['/freestyle-rap/r/' + quote(k, safe='') for k in sorted(claves) if not re.search(r'\d{15,}', k)]
        # 🏆🎬 LAS LLAVES Y LOS VIDEOS (25/11/2026, Dlx: «all of them», el #6): el mapa tenía perfiles, servidores y países, y
        # ni un evento ni un video, que son lo que se busca («batalla de freestyle <nombre>»). Las llaves que viajan en el
        # lobby y las de los videos del archivo de 30 días (`reels/archivo.json`, el de la página); cada video, con su
        # dirección propia (`/videos/ul-…`, que el proxy arma con su portada). Un video vencido sale solo del mapa
        rutas += ['/freestyle-rap/llave/' + quote(str(n), safe='') for n in sorted(L.get('llaves') or {}, key=str)]
        rutas += ['/freestyle-rap/competencia/' + c for c in _competencias()]
        try:
            ar = requests.get(R2 + '/reels/archivo.json', timeout=40)
            ar = ar.json() if ar.status_code == 200 else []
        except Exception:                                    # noqa: BLE001
            ar = []
        for x in ar if isinstance(ar, list) else []:
            if x and x.get('ev') and x.get('k') is not None:
                if x.get('ll'):
                    rutas.append('/freestyle-rap/llave/' + quote(str(x['ll']), safe=''))
                rutas.append('/freestyle-rap/videos/ul-%s-%d' % (_norm_n(x['ev'])[:40], int(x['k'])))
    else:
        try:
            r = requests.get(WEB + '/sitemap.xml', timeout=60)
            if r.status_code == 200 and r.content.lstrip().startswith(b'<?xml') and b'<urlset' in r.content:
                n = r.content.count(b'<loc>')
                print('   ⚠️ el mapa del sitio: sin datos, reuso el publicado (%d direcciones)' % n)
                return r.content, n, 'el publicado'
        except Exception:                                    # noqa: BLE001
            pass
    vistas, unicas = set(), []
    for r in rutas:
        if r not in vistas:
            vistas.add(r)
            unicas.append(r)
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
           + ''.join('<url><loc>%s%s</loc></url>\n' % (WEB, r.replace('&', '&amp;')) for r in unicas) + '</urlset>\n')
    return xml.encode('utf-8'), len(unicas), de


def _hash(datos, ruta):
    """El identificador que Pages le da a un archivo.

    ⚠️ Pages usa blake3(contenido + extensión)[:16]. Sin blake3 a mano se
    usa un sha256 truncado: **no coincide con el suyo**, y no hace falta que
    coincida — el paso 2 sube todo y el paso 3 sólo necesita que el hash del
    manifiesto sea el mismo que el del envío. Lo que no se puede es
    reutilizar lo ya subido, que con 152 KB no importa.
    """
    ext = os.path.splitext(ruta)[1].lstrip('.')
    return hashlib.sha256(datos + ext.encode()).hexdigest()[:32]


def dueno_distinto():
    """El texto del problema si el dueño de `mapa.js` o de la página no es el de `avisos.js`; `''` si coinciden.

    🗺️ El mapa en vivo (`paginas/mapa.html`, Dlx 29/09/2026) sólo se muestra
    si la página dice que entró Dlx, y su ID vive en `bot/avisos.js`
    (`DUENO`; estaba en worker.js hasta el 04/10/2026, cuando nació el
    Dashboard del dueño, que lo usa el objeto). La página nueva lleva otra
    copia en `web/src/liga.js`, para el atajo de Mi cuenta. La página no puede leer ese archivo, así que lleva una copia:
    acá se compara antes de subir, para que un cambio de un lado no deje el
    mapa mostrándose a otro —o a nadie— sin avisar.
    """
    import re
    def uno(ruta):
        with io.open(ruta, encoding='utf-8') as f:
            m = re.search(r"(?:var|const) DUENO = '(\d+)'", f.read())
        return m.group(1) if m else None
    w = uno(os.path.join(SCR, 'avisos.js'))
    for p in (os.path.join(SITIO, 'mapa.js'), os.path.join(BASE, 'web', 'src', 'liga.js')):
        if not os.path.exists(p):
            continue
        m = uno(p)
        if not w or not m or w != m:
            return ('🔴 el DUENO de %s (%s) no es el de bot/avisos.js (%s): '
                    'no subo la página' % (os.path.relpath(p, BASE), m, w))
    return ''


#: lo que es texto: su fin de línea no cuenta para el sello (git lo deja en CRLF en Windows y en LF en el runner)
TEXTO = ('.html', '.js', '.mjs', '.css', '.json', '.txt', '.svg', '.xml', '.md', '.webmanifest', '.ics')


def sello(fs):
    """🔑 El hash del CONTENIDO de lo que se va a publicar, igual en Windows y en el runner (19/10/2026).

    Viaja en el despliegue (`commit_message = 'sello:<hash>'`) y antes de subir se compara con el de la página
    publicada: si es el mismo, no se sube. Desde que la página también se publica al pushear (`.github/workflows/web.yml`)
    hay dos que publican —ese y el ciclo— y sin esto subirían lo mismo dos veces.
    """
    import hashlib as _h
    h = _h.sha256()
    for r, d in fs:
        h.update(r.encode('utf-8'))
        h.update(b'\0')
        h.update(d.replace(b'\r\n', b'\n') if os.path.splitext(r)[1].lower() in TEXTO else d)
        h.update(b'\0')
    return h.hexdigest()[:16]


def sello_publicado(requests, h, cid):
    """El sello de la página publicada (la última de producción), o `''` si no tiene o no se pudo saber."""
    try:
        r = requests.get('%s/accounts/%s/pages/projects/%s/deployments' % (API, cid, PROYECTO), headers=h,
                         params={'env': 'production', 'per_page': 1}, timeout=30).json()
        x = (r.get('result') or [{}])[0]
        m = str(((x.get('deployment_trigger') or {}).get('metadata') or {}).get('commit_message') or '')
        return m[6:] if m.startswith('sello:') else ''
    except Exception:                                    # noqa: BLE001
        return ''


NO_SE = 'no pude preguntarle a GitHub si hay una página más nueva: no publico a ciegas (se reintenta en la próxima)'
VIEJA = ('origin/main tiene %s más nuevo(s) en bot/paginas/ que esta copia: no piso la página '
         'publicada con una más vieja (la sube quien tiene la nueva, o la próxima corrida)')


def mas_nueva_en_origin(base=BASE):
    """El motivo para NO desplegar, o `''`: que GitHub ya tenga una versión más nueva de la página que esta copia.

    🔴 EL CICLO PISABA UNA PÁGINA MÁS NUEVA CON UNA VIEJA (03/10/2026): arma su copia al arrancar (12:52 AM), yo subí la
    2.04 y la desplegué (12:55), y al terminar el ciclo desplegó la de su copia —la de antes— porque su sello
    (`datos/web_sello.json`) no sabía nada de mi despliegue. La página volvió a la 2.03 media hora, sin fallar.

    🔴 Y VOLVIÓ A PASAR EL 31/12/2026, POR EL «SI NO SÉ, SIGO». La copia del ciclo es recortada (un solo commit), y el
    `git fetch` entero de una unión de ramas le hacía bajar historia vieja: pasó los 60 segundos, esto contestó «no hay
    nada más nuevo» y el ciclo publicó la página de una hora antes encima de la nueva (12:04 PM; repuesta 12:08). Ahora:
      · se pregunta liviano: `ls-remote` primero (no baja nada) y, en una copia recortada, un solo commit (`--depth=1`);
      · **si no se pudo comprobar, no se publica** (`NO_SE`): sale con error, no se sella, y la próxima corrida lo repite.
    En una copia recortada HEAD siempre salió de main, así que si `bot/paginas/` es distinta, la de main es la nueva.
    """
    import subprocess

    def git(*a, tope=60):
        return subprocess.run(['git'] + list(a), cwd=base, capture_output=True, text=True, encoding='utf-8',
                              errors='replace', timeout=tope)
    try:
        yo = git('rev-parse', 'HEAD')
        if yo.returncode != 0:
            return ''                       # una copia sin git: no hay con qué comparar
        alla = ''
        for _i in range(3):
            try:
                r = git('ls-remote', 'origin', 'refs/heads/main', tope=30)
            except subprocess.TimeoutExpired:
                continue
            if r.returncode == 0 and r.stdout.strip():
                alla = r.stdout.split()[0]
                break
        if not alla:
            return NO_SE
        if alla == yo.stdout.strip():
            return ''
        if git('rev-parse', '--is-shallow-repository').stdout.strip() == 'true':
            if git('fetch', '-q', '--depth=1', 'origin', 'main', tope=180).returncode != 0:
                return NO_SE
            d = git('diff', '--quiet', 'HEAD', 'FETCH_HEAD', '--', 'bot/paginas', tope=120).returncode
            if d not in (0, 1):
                return NO_SE
            return VIEJA % 'una versión' if d else ''
        if git('fetch', '-q', 'origin', 'main', tope=180).returncode != 0:
            return NO_SE
        r = git('log', '--oneline', 'HEAD..origin/main', '--', 'bot/paginas')
        if r.returncode != 0:
            return NO_SE
        n = len(r.stdout.strip().splitlines())
        return VIEJA % ('%d commit(s)' % n) if n else ''
    except (OSError, subprocess.SubprocessError):
        return NO_SE


def _auto():
    """El control de arriba, contra repos de verdad en una carpeta temporal: lo que hace el ciclo con su copia recortada"""
    import shutil
    import subprocess
    import tempfile
    d = tempfile.mkdtemp()
    mal = []

    def g(donde, *a):
        r = subprocess.run(['git', '-c', 'user.name=p', '-c', 'user.email=p@p', '-c', 'commit.gpgsign=false'] + list(a), cwd=donde,
                           capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=60)
        if r.returncode:
            raise RuntimeError(' '.join(a) + ': ' + r.stderr[-200:])
        return r.stdout.strip()

    def ok(si, que):
        print('  %s %s' % ('✅' if si else '❌', que))
        if not si:
            mal.append(que)

    def pon(ruta, txt, msj):
        p = os.path.join(yo, *ruta.split('/'))
        os.makedirs(os.path.dirname(p), exist_ok=True)
        io.open(p, 'w', encoding='utf-8').write(txt)
        g(yo, 'add', '-A')
        g(yo, 'commit', '-q', '-m', msj)
    try:
        origen, yo = os.path.join(d, 'origen.git'), os.path.join(d, 'yo')
        g(d, 'init', '-q', '--bare', '-b', 'main', origen)
        g(d, 'clone', '-q', origen, yo)
        g(yo, 'checkout', '-q', '-B', 'main')
        pon('bot/paginas/index.html', 'uno', 'uno')
        pon('datos/a.json', '1', 'dos')
        g(yo, 'push', '-q', 'origin', 'main')
        url = 'file:///' + origen.replace(os.sep, '/').lstrip('/')
        def corrida(n):
            c = os.path.join(d, 'corrida%d' % n)
            g(d, 'clone', '-q', '--depth=1', url, c)
            return c
        a, b = corrida(1), corrida(2)
        ok(mas_nueva_en_origin(a) == '', 'la misma versión que en main: se publica')
        pon('datos/a.json', '2', 'sólo datos')
        g(yo, 'push', '-q', 'origin', 'main')
        ok(mas_nueva_en_origin(a) == '', 'main tiene datos nuevos y la misma página: se publica')
        # una unión con una rama que sale de antes del recorte, como las de la página nueva
        g(yo, 'checkout', '-q', '-b', 'rama', 'HEAD~2')
        pon('bot/paginas/index.html', 'nueva', 'la página nueva')
        g(yo, 'checkout', '-q', 'main')
        g(yo, 'merge', '-q', '--no-ff', '-m', 'unión', 'rama')
        g(yo, 'push', '-q', 'origin', 'main')
        ok('más nuevo' in mas_nueva_en_origin(b), 'main tiene una página más nueva, por una unión: NO se publica')
        ok(mas_nueva_en_origin(yo) == '', 'quien tiene la última la publica')
        g(yo, 'reset', '-q', '--hard', 'HEAD~1')
        ok('más nuevo' in mas_nueva_en_origin(yo), 'una copia entera pero atrasada: NO se publica')
        os.rename(origen, origen + '_')
        ok(mas_nueva_en_origin(b) == NO_SE, 'sin poder preguntar: NO se publica')
        ok(mas_nueva_en_origin(d) == '', 'una carpeta sin git no se frena')
    finally:
        shutil.rmtree(d, ignore_errors=True)
    print('\n%s\n' % ('🔴 %d mal' % len(mal) if mal else '✅ una página vieja no pisa a una nueva'))
    return 1 if mal else 0


def main():
    import requests
    if '--auto' in sys.argv:
        return _auto()
    aplicar = '--aplicar' in sys.argv
    rama = sys.argv[sys.argv.index('--rama') + 1] if '--rama' in sys.argv[:-1] else ''
    e = env()
    tok = e.get('CLOUDFLARE_API_TOKEN')
    if not tok:
        sys.exit('falta CLOUDFLARE_API_TOKEN en .env')
    h = {'Authorization': 'Bearer ' + tok}
    cid = requests.get(API + '/accounts', headers=h,
                       timeout=30).json()['result'][0]['id']

    fs = archivos()
    corta = version_corta(fs)
    if corta:
        fs = sorted([x for x in fs if x[0] != 'version.json'] + [('version.json', corta)])
    # 🔎 el mapa del sitio, armado con lo publicado (ver `sitemap()`); uno escrito a mano en paginas/ manda sobre éste
    if not any(r == 'sitemap.xml' for r, _d in fs):
        mapa, n, de = sitemap(requests)
        print('   🔎 sitemap.xml: %d direcciones (de %s)' % (n, de))
        fs = sorted(fs + [('sitemap.xml', mapa)])
    # 🔎 la prueba de que el sitio es nuestro, para avisarle a Bing (`buscadores.py`). ⚠️ Su nombre ES la clave: no se imprime
    import buscadores
    prueba = buscadores.archivo(tok)
    fs = sorted(fs + [prueba])
    mal = dueno_distinto()
    if mal:
        sys.exit(mal)
    print('\n══ %s → Cloudflare Pages ══\n' % os.path.relpath(SITIO, BASE))
    for r, d in fs:
        print('   %-16s %7.1f KB' % ('(clave de Bing)' if r == prueba[0] else r, len(d) / 1024))
    print('\n   %d archivo(s) · %.1f KB' % (fs and len(fs) or 0,
                                            sum(len(d) for _r, d in fs) / 1024))
    if not aplicar:
        print('\n   (nada subido — corré con --aplicar)\n')
        return 0
    viejo = mas_nueva_en_origin()
    if viejo:
        print('   %s %s\n' % ('🔴' if viejo == NO_SE else '⏭️', viejo))
        return 1 if viejo == NO_SE else 0
    # 🔑 LO MISMO NO SE SUBE DOS VECES (ver `sello()`): la publicada ya es esta. `--forzar` la sube igual
    s = sello(fs)
    if not rama and '--forzar' not in sys.argv and sello_publicado(requests, h, cid) == s:
        print('   ⏭️ la página publicada ya es ésta (sello %s): no la subo otra vez\n' % s)
        return 0

    base = '%s/accounts/%s/pages/projects/%s' % (API, cid, PROYECTO)
    r = requests.get(base + '/upload-token', headers=h, timeout=40)
    if r.status_code != 200 or not r.json().get('success'):
        print('   🔴 no pude pedir el token de subida: %d %s'
              % (r.status_code, r.text[:200]))
        return 1
    jwt = r.json()['result']['jwt']

    # 🔴 `_worker.js` NO VA EN EL MANIFIESTO, Y METERLO AHI ROMPE EL SITIO.
    # Pasó el 24/09/2026 en la primera corrida de esto: subido como un
    # archivo más, Cloudflare lo **sirve como estático** en vez de correrlo,
    # así que el Worker de Pages deja de existir. El síntoma es cruel —
    # `/api/lobby` empieza a devolver el `index.html` con **200**, porque el
    # fallback de SPA contesta cualquier ruta— y la página carga perfecta y
    # vacía. `/_worker.js` devolviendo 200 es la señal de que está mal.
    #
    # ⚠️ PERO PREGUNTALO EN LA URL DEL DESPLIEGUE, NO EN LA DE SIEMPRE. El
    # 24/09/2026 a la noche `underlegends.pages.dev/_worker.js` seguía dando
    # 200 con el código adentro —`CF-Cache-Status: HIT`, `Age: 60386`— y el
    # sitio andaba bien: era la copia que el borde guardó de aquella
    # primera corrida rota. `<id>.underlegends.pages.dev/_worker.js` daba
    # el `index.html`, que es lo correcto.
    #
    # ⚠️ Va como su propio campo del multipart, al lado de `manifest`. Es lo
    # que hace wrangler por debajo.
    # 🛡️ Y LO MISMO `_headers` Y `_routes.json` (04/10/2026, la lista de seguridad de Dlx). Subidos como archivos se
    # servirían como cualquiera —con las cabeceras adentro, a la vista y sin efecto—; como campos, Pages los aplica:
    # las cabeceras de seguridad en cada archivo, y `_routes.json` hace que sólo la API pase por `_worker.js`.
    especiales = {'_worker.js': 'application/javascript', '_headers': 'text/plain',
                  '_routes.json': 'application/json', '_redirects': 'text/plain'}
    aparte = {}
    resto = []
    for ruta, datos in fs:
        if ruta in especiales:
            # ⚠️ con los fines de línea de Unix: un checkout en Windows los vuelve CRLF, y un retorno de carro
            # pegado al final de una cabecera la rompe
            aparte[ruta] = datos if ruta == '_worker.js' else datos.replace(b'\r\n', b'\n')
        else:
            resto.append((ruta, datos))
    worker = aparte.get('_worker.js')
    if worker is None:
        print('   ⚠️ no hay `_worker.js`: el sitio queda sin `/api/lobby`')

    manifiesto, payload = {}, []
    for ruta, datos in resto:
        hx = _hash(datos, ruta)
        manifiesto['/' + ruta] = hx
        payload.append({
            'key': hx,
            'value': base64.b64encode(datos).decode(),
            'metadata': {'contentType': mimetypes.guess_type(ruta)[0]
                         or 'application/octet-stream'},
            'base64': True,
        })
    r = requests.post(API + '/pages/assets/upload',
                      headers={'Authorization': 'Bearer ' + jwt,
                               'Content-Type': 'application/json'},
                      data=json.dumps(payload), timeout=180)
    if r.status_code != 200 or not r.json().get('success'):
        print('   🔴 la subida de archivos falló: %d %s'
              % (r.status_code, r.text[:300]))
        return 1
    print('   ✅ %d archivo(s) subidos' % len(payload))

    # ⚠️ EL MANIFIESTO VA COMO CAMPO DE UN MULTIPART, no como json suelto:
    # el endpoint de deployments es `multipart/form-data` y mandarlo como
    # `json=` devuelve un 400 que no dice cuál es el problema.
    campos = {'manifest': (None, json.dumps(manifiesto)), 'commit_message': (None, 'sello:' + s)}
    for nombre, datos in sorted(aparte.items()):
        campos[nombre] = (nombre, datos, especiales[nombre])
    # 🔍 `--rama X`: un despliegue de prueba, en `X.underlegends.pages.dev`, que no toca el de todos
    if rama:
        campos['branch'] = (None, rama)
    r = requests.post(base + '/deployments', headers=h, files=campos,
                      timeout=180)
    j = {}
    try:
        j = r.json()
    except ValueError:
        pass
    if r.status_code not in (200, 201) or not j.get('success'):
        print('   🔴 el despliegue falló: %d %s' % (r.status_code,
                                                    r.text[:300]))
        return 1
    d = j['result']
    print('   ✅ desplegado: %s' % d.get('url'))
    print('      id %s · %s\n' % (str(d.get('id'))[:8],
                                  d.get('latest_stage', {}).get('status')))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
