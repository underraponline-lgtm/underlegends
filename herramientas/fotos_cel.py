"""📱 LAS ESCENAS EN CHICO, PARA EL CELULAR (31/12/2026).

La página mandaba al teléfono la misma foto que a una pantalla de escritorio: las dos de la Entrada, 341 KB, y las de cada
comunidad, hasta 195 KB. Con internet de celular eso es un segundo o dos sin ver nada, y casi todos entran por ahí. Acá salen
las copias chicas en `bot/paginas/escenas/cel/`; quién pide cuál lo decide `web/src/cel.js`.

    python herramientas/fotos_cel.py            rehace las que faltan o quedaron viejas
    python herramientas/fotos_cel.py --auto     no escribe: dice si alguna falta o quedó vieja (CI)

⚠️ Una escena rehecha con su copia vieja dejaría al celular con la foto de antes, sin que nada falle: por eso la huella de cada
original queda en `fotos_cel.json`, y `banners_eventos.escena()` llama a `una()` al escribir la suya.
⚠️ Las de `DE_R2` viven en el R2 público y su original no está en el repo. Ninguna tiene una cara: una foto con gente NO va acá.
"""
import hashlib, io, json, os, re, sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ESCENAS = os.path.join(BASE, 'bot', 'paginas', 'escenas')
CEL = os.path.join(ESCENAS, 'cel')
HUELLAS = os.path.join(BASE, 'herramientas', 'fotos_cel.json')
R2 = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/web/%s.webp'
#: nombre: (ancho, calidad). El ancho sale de cuánto mide en un celular de 390 a 3 puntos por píxel
DE_R2 = {'mano-corte': (1300, 72), 'mano-fondo': (1100, 84), 'micro-corte': (700, 72), 'muro': (1100, 70), 'escena': (1000, 74)}
SV = (1100, 72)


def _json():
    try:
        return json.load(io.open(HUELLAS, encoding='utf-8'))
    except (OSError, ValueError):
        return {}


def huella(ruta):
    return hashlib.sha1(open(ruta, 'rb').read()).hexdigest()[:16]


def achica(imagen, nombre, ancho, calidad):
    from PIL import Image
    i = Image.open(imagen)
    i = i.convert('RGBA' if i.mode in ('RGBA', 'LA', 'P') else 'RGB')
    if i.width > ancho:
        i = i.resize((ancho, round(i.height * ancho / i.width)), Image.LANCZOS)
    os.makedirs(CEL, exist_ok=True)
    i.save(os.path.join(CEL, nombre + '.webp'), 'WEBP', quality=calidad, alpha_quality=85, method=6)


def servidores():
    return sorted(f[:-5] for f in os.listdir(ESCENAS) if f.endswith('.webp'))


def una(sv, h=None):
    """La copia chica de la escena de un servidor, y su huella"""
    sv = sv.lower()
    ruta = os.path.join(ESCENAS, sv + '.webp')
    achica(ruta, sv, *SV)
    propia = h is None
    h = _json() if propia else h
    h[sv] = huella(ruta)
    if propia:
        guarda(h)


def guarda(h):
    io.open(HUELLAS, 'w', encoding='utf-8', newline='\n').write(json.dumps(h, indent=1, sort_keys=True) + '\n')


def faltan(h):
    """Las que no están o salieron de un original que ya cambió"""
    f = [s for s in servidores() if h.get(s) != huella(os.path.join(ESCENAS, s + '.webp')) or not os.path.exists(os.path.join(CEL, s + '.webp'))]
    return f, [n for n in DE_R2 if not os.path.exists(os.path.join(CEL, n + '.webp'))]


def pedidas():
    """Los nombres que `cel.js` y las dos listas de escenas piden en chico: si falta el archivo, la imagen sale rota"""
    lee = lambda *p: io.open(os.path.join(BASE, 'web', 'src', *p), encoding='utf-8').read()
    n = set(re.findall(r"'([\w-]+)'", re.search(r'const WEB = new Set\(\[(.*?)\]\)', lee('cel.js'), re.S).group(1)))
    n |= set(re.findall(r"'([\w-]+)'", re.search(r'const ESCENAS = new Set\(\[(.*?)\]\)', lee('fondos.js'), re.S).group(1)))
    return n | set(re.findall(r"'([\w-]+)'", re.search(r'con: \[(.*?)\]', lee('nueva', 'paginas', 'eventos_util.jsx'), re.S).group(1)))


def main():
    h = _json()
    svs, webs = faltan(h)
    if '--auto' in sys.argv:
        sin = sorted(n for n in pedidas() if not os.path.exists(os.path.join(CEL, n + '.webp')))
        for t, l in (('quedaron viejas o faltan', svs + webs), ('la página las pide y no están', sin)):
            if l:
                print('  🔴 %s: %s · python herramientas/fotos_cel.py' % (t, ', '.join(l)))
        if svs or webs or sin:
            return 1
        print('✅ las escenas del celular')
        return 0
    if webs:
        import requests
        for n in webs:
            r = requests.get(R2 % n, timeout=60)
            r.raise_for_status()
            achica(io.BytesIO(r.content), n, *DE_R2[n])
    for s in svs:
        una(s, h)
    guarda(h)
    kb = lambda c, l: sum(os.path.getsize(os.path.join(c, s + '.webp')) for s in l) // 1024
    print('📱 %d rehechas. Las de las comunidades, %d KB en chico y %d en grande' % (len(svs) + len(webs), kb(CEL, servidores()), kb(ESCENAS, servidores())))
    return 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass
    sys.exit(main())
