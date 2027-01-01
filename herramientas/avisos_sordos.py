# -*- coding: utf-8 -*-
"""🔇 LOS BOTONES QUE AVISAN Y NADIE OYE, en la página nueva (31/12/2026).

Dlx: «fíjate que todos los botones funcionen». La página nueva usa piezas de la de antes (las historias, los Drops, los comentarios,
ULAYA) y varias no hacen lo suyo: mandan un aviso (`dispatchEvent(new CustomEvent('lg:carta'))`) que allá oía App.jsx. En la nueva no
lo oía nadie y el botón se tocaba sin que pasara nada, sin error y sin que ninguna prueba lo viera: «Ver su tarjeta» y comentar desde
una historia, el Drop que daba la ruleta, el saldo después de comprar un tema.

Esto junta lo que la página nueva usa de verdad (todo `web/src/nueva` y lo que importa, más la cañería de `bot/paginas/`) y mira que cada
aviso que se manda tenga quién lo oiga ahí. Lo que piden las piezas compartidas se atiende en `web/src/nueva/de_antes.js`.

    python -X utf8 herramientas/avisos_sordos.py          # la lista
    python -X utf8 herramientas/avisos_sordos.py --auto   # para CI: sale con 1 si hay alguno
"""
import glob
import io
import os
import re
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')).replace('\\', '/') + '/'
WEB = RAIZ + 'web/src/'
#: los que se mandan y está bien que no los oiga nadie, y por qué
NO_HACE_FALTA = {
    'lg:guia-ir': 'ULAYA: en la nueva el link ya va a esa parte de la Guía (`GUIA_NUEVA` de ulaya.jsx)',
}
CANERIA = ('comun.js', 'cuenta.js', 'social.js', 'nucleo.js', 'panelsocio.js', 'campana.js')


def leer(p):
    return io.open(p, encoding='utf-8').read()


def modulos():
    """`{ruta: texto}` de todo lo que la página nueva puede llegar a usar"""
    vis, cola = {}, [x.replace('\\', '/') for x in glob.glob(WEB + 'nueva/**/*.js*', recursive=True)]
    while cola:
        f = cola.pop()
        if f in vis or not f.endswith(('.js', '.jsx')):
            continue
        vis[f] = leer(f)
        for m in re.finditer(r"(?:from|import)\s*\(?\s*'(\.[^']+)'", vis[f]):
            p = os.path.normpath(os.path.join(os.path.dirname(f), m[1].split('?')[0])).replace('\\', '/')
            cola += [q for q in (p, p + '.js', p + '.jsx') if os.path.isfile(q)][:1]
    for n in CANERIA:
        if os.path.isfile(RAIZ + 'bot/paginas/' + n):
            vis[n] = leer(RAIZ + 'bot/paginas/' + n)
    vis['montar.py'] = leer(RAIZ + 'web/montar.py')
    return vis


def sordos():
    manda, oye = {}, set()
    for f, t in modulos().items():
        cte = dict(re.findall(r"\b([A-Za-z_]\w*) = '(lg:[a-z0-9-]+)'", t))
        for i, l in enumerate(t.split('\n'), 1):
            for m in re.finditer(r"new (?:Custom)?Event\((?:'(lg:[a-z0-9-]+)'|([A-Za-z_]\w*))", l):
                k = m[1] or cte.get(m[2])
                if k:
                    manda.setdefault(k, []).append(f.split('/src/')[-1] + ':' + str(i))
            # los que oye: `addEventListener('lg:x'`, la lista de App.jsx (`['lg:x', f]`) y la de de_antes.js (`'lg:x': (d) =>`)
            for m in re.finditer(r"addEventListener\((?:'(lg:[a-z0-9-]+)'|([A-Za-z_]\w*))|\['(lg:[a-z0-9-]+)',|^\s+'(lg:[a-z0-9-]+)': \(", l):
                k = m[1] or m[3] or m[4] or cte.get(m[2])
                if k:
                    oye.add(k)
    return {k: v for k, v in sorted(manda.items()) if k not in oye and k not in NO_HACE_FALTA}


if __name__ == '__main__':
    S = sordos()
    for k, v in S.items():
        print('🔇', k, 'lo manda', ', '.join(v[:4]), 'y en la página nueva no lo oye nadie')
    print('❌ %d aviso(s) sin nadie: sumarlos a web/src/nueva/de_antes.js' % len(S) if S else '✅ todo aviso tiene quién lo oiga')
    sys.exit(1 if S and '--auto' in sys.argv else 0)
