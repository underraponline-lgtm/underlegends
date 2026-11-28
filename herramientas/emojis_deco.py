# -*- coding: utf-8 -*-
"""🔤 LAS FRASES EN CUADRADITOS DE LOS TÍTULOS DEL BOT, COMO LA BIENVENIDA DE DRA (28/11/2026).

    python herramientas/emojis_deco.py --auto            el self-check, sin red ni navegador
    python herramientas/emojis_deco.py --ver <carpeta>   dibuja los cuadraditos de cada frase en <carpeta> (no sube nada)
    python herramientas/emojis_deco.py --aplicar         los dibuja, sube los que falten como emojis de la APLICACIÓN y
                                                         reescribe `fichas` (y `app`) en bot/deco.js y grabador/deco.js
    python herramientas/emojis_deco.py --aplicar --dra   además copia a la aplicación los emojis de DRA del catálogo (el
                                                         punto blanco, el dragón de UL…), así se ven en todos los servidores

Dlx, 28/11/2026, mostrando la bienvenida de Sapphire: «mira cómo este mensaje, donde estoy usando emojis, las decoraciones,
las líneas». El título de ese mensaje NO es un abecedario: es una palabra entera cortada en pedazos de 96×96 («TE DAMOS LA»
en blanco, «BIENVENIDA» en rojo), y esos emojis son de un servidor donde el bot no está. Así que se hacen los nuestros:
cada frase de `titulos` (bot/deco.js) se dibuja en Anton —la letra de las portadas—, blanca o magenta, con un borde oscuro
para que se lea en el tema claro de Discord, y se corta en cuadrados. Discord muestra cada emoji en una caja cuadrada
(`object-fit: contain`), por eso el corte es justo de 96: así los pedazos se tocan y la palabra se lee entera.

⚠️ SON EMOJIS DE LA APLICACIÓN, no de un servidor: no ocupan lugar en DRA y el bot los puede usar en cualquier servidor
(como `vs_<sv>` de herramientas/emojis_vs.py). Tope de Discord: 2.000 por aplicación.
⚠️ SI UNA FRASE CAMBIA DE DIBUJO, se borra la vieja y se sube de nuevo (Discord no deja reemplazar la imagen): el nombre
lleva la huella del dibujo, así una frase igual no se vuelve a subir.
"""
import base64
import hashlib
import io
import json
import os
import re
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:                                         # noqa: BLE001
    pass

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(BASE, 'bot'))
import deco as D  # noqa: E402

JS = [os.path.join(BASE, 'bot', 'deco.js'), os.path.join(BASE, 'grabador', 'deco.js')]
API = 'https://discord.com/api/v10'
LADO = 96
COLORES = {'blanco': '#FFFFFF', 'magenta': '#E41373', 'verde': '#29B298'}
BORDE = '#0B0A0E'
#: la letra: el alto de una mayúscula de Anton es ~0,73 em; con 72 px queda en ~53 de los 96 (como los pedazos de Sapphire)
LETRA = 72


def _b64(ruta):
    return base64.b64encode(io.open(ruta, 'rb').read()).decode('ascii')


def html(renglon):
    """Un renglón de la frase (`[[texto, color], …]`) en una tira de 96 de alto, sobre transparente."""
    f = os.path.join(BASE, 'bot', 'paginas', 'inicio', 'f')
    anton, anton_ext = _b64(os.path.join(f, 'anton-latin-400-normal.woff2')), _b64(os.path.join(f, 'anton-latin-ext-400-normal.woff2'))
    esc = lambda s: s.replace('&', '&amp;').replace('<', '&lt;').replace(' ', '&nbsp;')   # noqa: E731
    spans = ''.join('<span style="color:%s">%s</span>' % (COLORES.get(c, '#FFFFFF'), esc(t)) for t, c in renglon)
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:'Anton';src:url(data:font/woff2;base64,{anton}) format('woff2');unicode-range:U+0000-00FF}}
@font-face{{font-family:'Anton';src:url(data:font/woff2;base64,{anton_ext}) format('woff2');unicode-range:U+0100-02AF}}
*{{margin:0;padding:0}} html,body{{background:transparent}}
#t{{display:inline-block;height:{LADO}px;line-height:{LADO}px;font:400 {LETRA}px/{LADO}px 'Anton',sans-serif;letter-spacing:.02em;
  white-space:nowrap;-webkit-text-stroke:7px {BORDE};paint-order:stroke fill;padding:0 6px}}
</style></head><body><div id="t">{spans}</div></body></html>"""


def cortar(png):
    """La tira en cuadrados de 96, con la frase centrada (los pedazos de los bordes llevan el aire que sobra)."""
    from PIL import Image
    im = Image.open(io.BytesIO(png)).convert('RGBA')
    caja = im.getbbox() or (0, 0, im.width, im.height)
    tinta = im.crop((caja[0], 0, caja[2], im.height))
    n = max(1, -(-tinta.width // LADO))
    tira = Image.new('RGBA', (n * LADO, LADO), (0, 0, 0, 0))
    tira.alpha_composite(tinta, ((n * LADO - tinta.width) // 2, (LADO - tinta.height) // 2))
    out = []
    for k in range(n):
        b = io.BytesIO()
        tira.crop((k * LADO, 0, (k + 1) * LADO, LADO)).save(b, 'PNG', optimize=True)
        out.append(b.getvalue())
    return out


def dibujar(titulos):
    """`{frase: [[png, …] por renglón]}`."""
    from playwright.sync_api import sync_playwright
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        pag = b.new_page(viewport={'width': 2000, 'height': LADO}, device_scale_factor=1)
        for frase, renglones in titulos.items():
            out[frase] = []
            for r in renglones:
                pag.set_content(html(r), wait_until='load')
                pag.evaluate('document.fonts.ready')
                out[frase].append(cortar(pag.locator('#t').screenshot(type='png', omit_background=True)))
        b.close()
    return out


def slug(frase):
    import unicodedata
    s = unicodedata.normalize('NFKD', frase).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '', s)[:14] or 'x'


def nombre(frase, i, k, png):
    """`t_<frase>_<renglón><pedazo>_<huella>`: ≤ 32 letras, y la huella cambia si cambia el dibujo"""
    return ('t_%s_%d%d_%s' % (slug(frase), i, k, hashlib.sha1(png).hexdigest()[:5]))[:32]


def bloque_js(cat):
    return '// DECO:inicio (lo reescribe herramientas/emojis_deco.py --aplicar: JSON puro entre `CATALOGO = ` y el `;`)\n' \
        'export const CATALOGO = ' + json.dumps(cat, ensure_ascii=False, indent=2) + ';\n// DECO:fin'


def escribir(cat):
    for ruta in JS:
        if not os.path.exists(ruta):
            continue
        s = io.open(ruta, encoding='utf-8', newline='').read()
        crlf = '\r\n' in s
        s = s.replace('\r\n', '\n')
        nuevo, n = re.subn(r'// DECO:inicio[^\n]*\nexport const CATALOGO = \{.*?\};\n// DECO:fin', lambda _m: bloque_js(cat), s, flags=re.S)
        if n != 1:
            raise SystemExit('no encuentro el bloque DECO en %s' % ruta)
        io.open(ruta, 'w', encoding='utf-8', newline='').write(nuevo.replace('\n', '\r\n') if crlf else nuevo)
        print('   ✏️ %s' % os.path.relpath(ruta, BASE))


def _env():
    env = {}
    ruta = os.path.join(BASE, '.env')
    if os.path.exists(ruta):
        for l in io.open(ruta, encoding='utf-8'):
            m = re.match(r'\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$', l)
            if m:
                env.setdefault(m.group(1), m.group(2).strip('"\''))
    return os.environ.get('DISCORD_TOKEN') or env.get('DISCORD_TOKEN')


def aplicar(con_dra=False):
    import requests
    tok = _env()
    if not tok:
        raise SystemExit('falta DISCORD_TOKEN (.env)')
    h = {'Authorization': 'Bot ' + tok}
    app = requests.get(API + '/applications/@me', headers=h, timeout=30).json()['id']
    ya = {x['name']: x for x in requests.get(API + '/applications/%s/emojis' % app, headers=h, timeout=30).json().get('items', [])}
    cat = D.catalogo()
    cat = json.loads(json.dumps(cat))

    def subir(nom, png):
        if nom in ya:
            return '<:%s:%s>' % (nom, ya[nom]['id'])
        r = requests.post(API + '/applications/%s/emojis' % app, headers=h, timeout=60,
                          json={'name': nom, 'image': 'data:image/png;base64,' + base64.b64encode(png).decode('ascii')})
        r.raise_for_status()
        x = r.json()
        ya[nom] = x
        print('   ⬆️ %s' % nom)
        return '<:%s:%s>' % (nom, x['id'])

    fichas = {}
    for frase, renglones in dibujar(cat['titulos']).items():
        fichas[D.clave_titulo(frase)] = [[subir(nombre(frase, i, k, png), png) for k, png in enumerate(r)] for i, r in enumerate(renglones)]
    cat['fichas'] = fichas
    if con_dra:
        for k, v in cat['dra'].items():
            anim, nom, eid = re.match(r'<(a?):([^:]+):(\d+)>', v).groups()
            img = requests.get('https://cdn.discordapp.com/emojis/%s.%s?size=128' % (eid, 'gif' if anim else 'png'), timeout=30).content
            n2 = ('d_' + k)[:32]
            if n2 not in ya:
                r = requests.post(API + '/applications/%s/emojis' % app, headers=h, timeout=60, json={'name': n2,
                                  'image': 'data:image/%s;base64,%s' % ('gif' if anim else 'png', base64.b64encode(img).decode('ascii'))})
                r.raise_for_status()
                ya[n2] = r.json()
                print('   ⬆️ %s' % n2)
            cat['app'][k] = '<%s:%s:%s>' % ('a' if anim else '', n2, ya[n2]['id'])
    escribir(cat)
    print('listo: %d frases en cuadraditos%s' % (len(fichas), ', y %d emojis de DRA en la aplicación' % len(cat['app']) if con_dra else ''))


def ver(carpeta):
    os.makedirs(carpeta, exist_ok=True)
    cat = D.catalogo()
    mapa = {}
    for frase, renglones in dibujar(cat['titulos']).items():
        mapa[D.clave_titulo(frase)] = []
        for i, r in enumerate(renglones):
            fila = []
            for k, png in enumerate(r):
                nom = nombre(frase, i, k, png)
                io.open(os.path.join(carpeta, nom + '.png'), 'wb').write(png)
                fila.append(nom)
            mapa[D.clave_titulo(frase)].append(fila)
    io.open(os.path.join(carpeta, 'fichas.json'), 'w', encoding='utf-8').write(json.dumps(mapa, ensure_ascii=False, indent=1))
    print('%d frases en %s' % (len(mapa), carpeta))
    return mapa


def _auto():
    cat = D.catalogo()
    mal = []

    def ok(c, que):
        print(('  ✓ ' if c else '  ✗ ') + que)
        if not c:
            mal.append(que)

    ok(all(isinstance(r, list) and r and all(len(s) == 2 and s[1] in COLORES for s in r) for v in cat['titulos'].values() for r in v),
       'cada frase: renglones de [texto, color] con un color conocido')
    ok(all(len(''.join(t for t, _ in r)) <= 14 for v in cat['titulos'].values() for r in v),
       'ningún renglón pasa de 14 letras (≈ 7 cuadraditos: entra en el ancho de un teléfono)')
    ok(all(len(nombre(f, 1, 9, b'x' * 9)) <= 32 for f in cat['titulos']), 'los nombres de los emojis entran en 32 letras')
    ok(set(cat['fichas']) <= {D.clave_titulo(f) for f in cat['titulos']}, 'no hay fichas de una frase que ya no está')
    for ruta in JS:
        if os.path.exists(ruta):
            ok(D.catalogo(ruta) == cat, '%s tiene el mismo catálogo' % os.path.relpath(ruta, BASE))
    print('\ntodo bien' if not mal else '\n%d mal' % len(mal))
    return not mal


if __name__ == '__main__':
    a = sys.argv[1:]
    if '--aplicar' in a:
        aplicar('--dra' in a)
    elif '--ver' in a:
        ver(a[a.index('--ver') + 1] if len(a) > a.index('--ver') + 1 else os.path.join(BASE, 'salida', 'deco'))
    else:
        sys.exit(0 if _auto() else 1)
