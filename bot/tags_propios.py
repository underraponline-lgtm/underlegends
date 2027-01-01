# -*- coding: utf-8 -*-
"""✒️ LOS TAGS QUE PIDE LA GENTE, DEL LADO DE QUIEN LOS DIBUJA (27/12/2026). Las reglas viven en `bot/tag_propio.js`.

    python bot/tags_propios.py                      la cola: quién espera, qué contó y qué está por revisar
    python bot/tags_propios.py --dibujar ID [N]     N dibujos (6) con la IA de Cloudflare, a una carpeta tuya, para mirarlos
    python bot/tags_propios.py --subir ID a.webp …  los buenos, al pedido. Nadie los ve todavía
    python bot/tags_propios.py --revisar ID 1,3     éstos se leen bien: le llega el aviso y elige
    python bot/tags_propios.py --no ID "por qué"    no se pudo: le vuelve lo que pagó
    python bot/tags_propios.py --estado | --prender | --apagar
    python bot/tags_propios.py --auto               el self-check, sin red

🔴 LETRA POR LETRA. La IA escribe mal más o menos la mitad: un tag que dice «KONNA» no se sube. Por eso son dos pasos.
⚠️ La IA gasta de las 10.000 neuronas diarias que también usa la lectura de afiches: unas 60 por dibujo.
⚠️ Lo que la gente contó para su tag es privado: se ve en esta pantalla y no se guarda en ningún archivo.
"""
import base64
import hashlib
import io
import os
import re
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

SCR = os.path.dirname(os.path.abspath(__file__))
if SCR not in sys.path:
    sys.path.insert(0, SCR)
CARPETA = os.path.join(os.path.expanduser('~'), '.liga_privado', 'tags')
COMO = ('spelled exactly %s, white ink only on a pure solid black background, flat 2D, high contrast, single centered wordmark filling '
        'the frame, no other text, no border, no photo, no 3D')
# los estilos que ya aprobó la maqueta (24/12/2026), con las palabras del pedido que los llaman
ESTILOS = {
    'gotica': ('Old english blackletter chicano lettering logo reading "{n}", heavy gothic letters interlocked, tall sharp ascenders and swashes', 'gotic oscur elegant antigu iglesia'),
    'metal': ('Death metal band logo reading "{n}", symmetrical spiky thorny letters with roots and long horizontal spikes', 'metal agresiv sangre muerte rabia demon'),
    'burbuja': ('Old school graffiti throw-up reading "{n}", fat rounded overlapping bubble letters, thick double outline, shine marks', 'graffiti grafiti calle vieja escuela gord'),
    'marcador': ('New York handstyle graffiti marker tag reading "{n}", connected fast fat-cap letters with drips, crown on top, arrow underline', 'calle barrio corona rey rapid flow'),
    'brocha': ('Aggressive dry brush calligraphy logo reading "{n}", rough bristle texture strokes, slanted upward, ink splatter', 'fuerza agresiv japon samurai pelea'),
    'filo': ('Angular blade lettering esports logo reading "{n}", razor sharp cuts, italic letters like knives, big slash through the word', 'filo tecnic velocidad doble tempo corte precis'),
    'fileteado': ('Fileteado porteno lettering reading "{n}", ornate argentine sign painting with scrolls, acanthus leaves and flowers', 'argentin tango elegant flor poet'),
    'chicha': ('Peruvian chicha concert poster hand lettering reading "{n}", chunky curvy letters growing bigger at both ends, thick double outline', 'peru cumbia fiesta alegr divertid'),
    'cromo': ('Y2K tribal tattoo lettering reading "{n}", sharp flowing letters with long tribal points and star sparkles', 'espacio estrella futur trap melod'),
    'comic': ('Cartoon graffiti letters reading "{n}", bouncy fat letters where one letter has an angry eye and sharp teeth, thick outline', 'gracios risa comed payas humor'),
    'gangsta': ('Cholo tattoo script lettering reading "{n}", heavy flowing cursive with long flourish underline and fine line shading', 'familia madre barrio tatuaj sentim'),
    'esprai': ('Spray paint stencil lettering reading "{n}", huge letters, overspray mist, long drips, rough edges', 'protest calle spray pared rebel'),
}


def elegir(aka, texto, n=6):
    """Los estilos para ese pedido: primero los que llama lo que contó; el resto, en un orden que sale de su nombre."""
    import unicodedata
    t = unicodedata.normalize('NFKD', str(texto)).encode('ascii', 'ignore').decode().lower()
    vale = lambda k: sum(1 for p in ESTILOS[k][1].split() if re.search(r'\b' + p, t))  # noqa: E731
    azar = lambda k: hashlib.md5((aka + k).encode('utf-8')).hexdigest()  # noqa: E731
    return sorted(ESTILOS, key=lambda k: (-vale(k), azar(k)))[:n]


def letras(aka):
    """Lo que se dibuja: el AKA en mayúsculas, sin banderas ni adornos. `''` si no queda nada legible."""
    import unicodedata
    s = unicodedata.normalize('NFKC', str(aka))
    return re.sub(r'\s+', ' ', re.sub(r"[^\w .'-]", '', s).replace('_', ' ')).strip().upper()[:24]


def pide(cuerpo):
    import requests
    import ulaya_aprende as U
    r = requests.post(U._worker() + '/tag-propio/ciclo', headers={'x-lg-ciclo': U._clave()}, json=cuerpo, timeout=60)
    try:
        return r.json()
    except ValueError:
        return {'error': 'contestó %d' % r.status_code}


def a_tinta(crudo):
    """Tinta blanca sobre negro → blanco con transparencia, recortado. Los bytes de un WebP (lo que hizo `tag2/corta.py`)"""
    import numpy as np
    from PIL import Image
    a = np.asarray(Image.open(io.BytesIO(crudo)).convert('L')).astype(float)
    piso = np.percentile(a, 30) + 38
    tinta = np.clip((a - piso) / max(1.0, 205 - piso), 0, 1)
    y, x = np.where(tinta > .35)
    if not len(x):
        return b''
    caja = (max(0, x.min() - 10), max(0, y.min() - 10), min(a.shape[1], x.max() + 11), min(a.shape[0], y.max() + 11))
    m = Image.fromarray((tinta * 255).astype('uint8')).crop(caja)
    s = min(1, 720 / m.width, 420 / m.height)
    m = m.resize((max(1, round(m.width * s)), max(1, round(m.height * s))), Image.LANCZOS)
    r = Image.new('RGBA', m.size, (255, 255, 255, 0))
    r.putalpha(m)
    b = io.BytesIO()
    r.save(b, 'WEBP', quality=82, alpha_quality=88)
    return b.getvalue()


def cola():
    x = pide({'accion': 'cola'})
    if x.get('error'):
        print('🔴', x['error'])
        return 1
    if not x['cola']:
        print('✒️ nadie espera un tag')
    for p in x['cola']:
        print('✒️ %d · %s · %s\n     «%s»' % (p['id'], letras(p['aka']), 'por dibujar' if p['estado'] == 'pide' else 'por revisar', p['texto']))
        for o in p['ops']:
            print('     %d %s %s' % (o['n'], o['e'], o['u']))
    return 0


def dibujar(pid, n):
    import requests
    import ulaya_aprende as U
    p = next((q for q in (pide({'accion': 'cola'}).get('cola') or []) if q['id'] == pid), None)
    if not p:
        print('🔴 ese pedido no está en la cola')
        return 1
    nom = letras(p['aka'])
    if not nom:
        print('🔴 «%s» no tiene letras para dibujar' % p['aka'])
        return 1
    dst = os.path.join(CARPETA, str(pid))
    os.makedirs(dst, exist_ok=True)
    for k in elegir(p['aka'], p['texto'], n):
        r = requests.post(U._worker() + '/avisos/imagen-prueba', headers={'x-lg-ciclo': U._clave()}, timeout=90, json={
            'modelo': 'schnell', 'pasos': 5, 'nombre': 'tag-%d-%s' % (pid, k), 'prompt': ESTILOS[k][0].format(n=nom) + ', ' + COMO % '-'.join(nom)})
        j = r.json() if r.status_code == 200 else {}
        tinta = a_tinta(requests.get(j['url'], timeout=30).content) if j.get('ok') else b''
        if not tinta:
            print('   ⚠️ %s no salió (%d)' % (k, r.status_code))
            continue
        with open(os.path.join(dst, k + '.webp'), 'wb') as f:
            f.write(tinta)
        print('   ✒️ %s.webp · %d KB' % (k, len(tinta) // 1024))
    print('   Míralos en %s y sube los que se lean bien: --subir %d …' % (dst, pid))
    return 0


def subir(pid, archivos):
    ops = []
    for a in archivos:
        ruta = a if os.path.exists(a) else os.path.join(CARPETA, str(pid), a)
        with open(ruta, 'rb') as f:
            ops.append({'e': os.path.splitext(os.path.basename(a))[0], 'b64': base64.b64encode(f.read()).decode()})
    return muestra(pide({'accion': 'opciones', 'id': pid, 'ops': ops}))


def muestra(x):
    print('🔴 ' + str(x['error']) if x.get('error') else '✅ ' + ' · '.join('%s: %s' % (k, v) for k, v in x.items() if k != 'ok'))
    return 1 if x.get('error') else 0


def _self_check():
    e = elegir('Konan', 'Rapeo agresivo, con rabia, y mi viejo es de Perú')
    casos = [
        ('lo que contó elige el estilo', e[0] == 'metal' and set(e[:3]) == {'metal', 'brocha', 'chicha'}),
        ('sin pistas, seis distintos y siempre los mismos', len(set(elegir('Bloody', ''))) == 6 and elegir('Bloody', '') == elegir('Bloody', '')),
        ('dos personas no reciben los mismos', elegir('Bloody', '') != elegir('Konan', '')),
        ('las letras del AKA, sin bandera ni emoji', letras('Konan 🇦🇷') == 'KONAN' and letras('𝐌𝐂 Ñato!!') == 'MC ÑATO' and letras('🔥') == ''),
        ('todos los estilos piden el nombre', all('{n}' in v[0] for v in ESTILOS.values())),
    ]
    for n, bien in casos:
        print('  %s %s' % ('✅' if bien else '❌', n))
    mal = sum(1 for _, b in casos if not b)
    print('✅ tags_propios' if not mal else '❌ tags_propios: %d' % mal)
    return 1 if mal else 0


def main(a):
    if '--auto' in a:
        return _self_check()
    for k in ('estado', 'prender', 'apagar'):
        if '--' + k in a:
            return muestra(pide({'accion': k}))
    if not a:
        return cola()
    if len(a) < 2 or not a[1].isdigit() or a[0] not in ('--dibujar', '--subir', '--revisar', '--no'):
        print(__doc__)
        return 2
    pid = int(a[1])
    if a[0] == '--dibujar':
        return dibujar(pid, int(a[2]) if len(a) > 2 else 6)
    if a[0] == '--subir':
        return subir(pid, a[2:])
    if a[0] == '--revisar':
        return muestra(pide({'accion': 'revisar', 'id': pid, 'si': [int(x) for x in re.findall(r'\d+', ' '.join(a[2:]))]}))
    return muestra(pide({'accion': 'no', 'id': pid, 'nota': ' '.join(a[2:])}))


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
