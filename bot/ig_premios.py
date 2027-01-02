# -*- coding: utf-8 -*-
"""📸 LAS IMÁGENES DE INSTAGRAM DE LOS MES AWARDS Y DEL MURO (26/12/2026). Este programa dibuja y sube; publica el motor.

    python bot/ig_premios.py --mes 2026-11 [--dir A|B] [--sv FFA,CH]   las láminas de ese mes en .cache/ig_premios/
    python bot/ig_premios.py --gala t1 [--dir A|B]                     las de la gala de la temporada, cuando cierre
    python bot/ig_premios.py --muro 2026-12-25 [--dir A|B]             lo que pasó esa noche en toda la Liga
    python bot/ig_premios.py --peor                                    los peores casos de las cuatro
    python bot/ig_premios.py --salida <carpeta>                        con cualquiera de las de arriba: dónde dejarlas
    python bot/ig_premios.py --ciclo premios|noche                     lo del ciclo (pasos 2b8d y 2c): dibuja lo que cambió y lo sube
    python bot/ig_premios.py --ensayo <carpeta> 2026-11 2026-12-25     lo mismo, a una carpeta: ni sube ni toca datos/
    python bot/ig_premios.py --auto                                    el self-check (sin navegador ni red)

QUÉ HACE FALTA CUBRIR. Hasta hoy los MES AWARDS y el muro no salían en Instagram: el calendario (`instagram_calendario.py`, en el
repo privado `motor`) publica reels, «La semana en la Liga» y «Las noches de ayer», y los dos quedaron pendientes el 26/11/2026
porque no tenían imagen. Son todas de 1080×1350 (4:5): Instagram corta un carrusel entero a la medida de la primera.

🔁 EN EL CICLO (Dlx eligió la A de las dos el 26/12/2026; la B queda para otras piezas). `correr_ciclo()` dibuja en A, sube los JPEG
a R2 (`ig/premios/`) y deja las direcciones y el texto en `datos/ig_premios.json`, que es lo único que lee el motor (`premios_ig.py` y
`noches_carrusel.py`). Se guarda el sello de lo que se ve (`sello()`): si no cambió, ni se abre el navegador.
  · LOS PREMIOS, cuando el mes o la gala CIERRA (`cerrado` en datos/mes_awards.json), nunca antes: el día 1 a las 6 PM ET no hay
    ganadores, ABRE la votación. Los de un mes cierran el 4 a las 6 PM ET; los de diciembre y la gala de la T1, el 10 de enero
  · LA NOCHE, la de ayer, desde que termina (3 AM ET). Los eventos y los campeones salen de la llave de HOY (`noche_de()`)
🔌 Publicar está apagado hasta que `premios_mes` y `portada_noche` digan true en datos/ig_interruptores.json. Dibujar no: así se ve
en la nube antes de prenderlo.
🧹 A los `DIAS_R2` días se borra solo lo de `ig/premios/`, y nada más que eso: en Instagram ya quedó su copia.

DOS DIRECCIONES PARA CADA UNA
  · MES AWARDS **A, el dragón**: el dragón de la casa enroscado en la tarjeta de quien ganó, sobre la escena de ESE servidor hecha
    puntos de imprenta con su color. Una lámina por servidor y una portada: un carrusel.
  · MES AWARDS **B, el sobre**: la escena del servidor de noche y la tarjeta que sale del sobre de la gala, con su escudo de lacre.
  · MURO **A, la pared**: los campeones de anoche pegados como carteles en una pared, y el dragón que se asoma.
  · MURO **B, las plazas**: una franja por evento, cada una con la escena de su servidor, así que ninguna noche sale igual a otra.

🎲 LA VARIEDAD SALE DE LOS DATOS Y NO DE UN SORTEO: el color, la escena y el escudo son del servidor; la pose del dragón y el lado
se turnan por lámina, y el titular del muro por fecha. La misma noche da siempre la misma imagen.

⚠️ SIN DATO NO HAY PIEZA. Un premio sin ganador no va; un puesto de la llave que quedó como nombre («Ganador semifinal 1») no es
un campeón y no se publica; un evento sin título dice su servidor; un mes sin cerrar no da ninguna lámina.
⚠️ LA CARA ES LA DE SU TARJETA (R2), que ya respeta a quien ocultó su foto. Sin tarjeta, su foto si está en el espejo y, si no, la
silueta de siempre (`comun/sin_foto.py`). Una foto se agranda como mucho `ESTIRA` veces: la que no alcanza va más chica.
⚠️ LOS COLORES SE LEEN: servidor, de `datos/colores_sv_marca.json` (por `kit._sv_datos()`). Ninguno está escrito acá.
⚠️ NADA DE ESTO ENTRA AL REPO: las láminas llevan caras. Quedan en `.cache/` (ignorada) y, al publicar, en R2.
"""
import base64
import datetime as dt
import hashlib
import io
import json
import math
import os
import re
import sys
import unicodedata

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (os.path.join(BASE, 'sheet'), BASE, SCR):
    if _p not in sys.path:
        sys.path.insert(0, _p)
import ancha as AN                                       # noqa: E402
import dragon_dibujo as DD                               # noqa: E402
import filtro_nombres as FN                              # noqa: E402
import kit as K                                          # noqa: E402
import redes as R                                        # noqa: E402

CACHE = os.path.join(BASE, '.cache', 'ig_premios')
W, H = 540, 675                                          # la mesa de dibujo; la imagen sale al doble
TINTA, PAPEL, VERDE, MAGENTA, ORO = DD.TINTA, DD.PAPEL, DD.VERDE, DD.MAGENTA, R.ORO
WEB = 'underlegends.pages.dev'
#: 📏 cuántas veces se puede agrandar una foto. Medido el 21/12/2026 en `foto_hd.py` del motor: ×3 guarda el 93 % de los bordes
ESTIRA = 3.0
MAX_LAMINAS = 10                                         # lo que deja un carrusel de la API
MAX_MURO = 6
#: ☁️ lo que lee el motor, dónde se suben, cuántos días quedan y hasta cuándo se dibujan los premios que cerraron
MANIFIESTO = os.path.join(BASE, 'datos', 'ig_premios.json')
R2_PREFIJO, DIAS_R2, DIAS_PREMIOS = 'ig/premios/', 14, 4
MESES = ('enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre')
DIAS = ('lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo')
e = R.e
_C = {}


# ── los textos ──────────────────────────────────────────────────────────────────────────
def visible(n):
    """El nombre para leer en una imagen: sin banderas, emojis ni adornos. La letra no se toca («TøKīØ🦠🧠» → «TøKīØ»)."""
    s = ''.join(c for c in str(n or '') if unicodedata.category(c) not in ('So', 'Sk', 'Cf', 'Cn', 'Co', 'Mn', 'Me', 'Cc')
                and not 0x1F000 <= ord(c) <= 0x1FAFF)
    s = re.sub(r'[•·|*_~`<>«»]+', ' ', s)
    return re.sub(r'\s+', ' ', s).strip(' -–—.,:;') or str(n or '').strip()


_PUESTO = re.compile(r'\b(ganador(a|es)?|perdedor(a|es)?)\b.*\b(semi\w*|final\w*|cuartos|octavos|batalla|llave|grupo|ronda)\b'
                     r'|^\W*(cuartos|octavos|semi\w*|final\w*|tbd|por definir|bye|libre|vacante)\W*\d*\W*$', re.I)


def es_persona(n):
    """¿Eso es alguien, o un puesto de la llave que quedó sin completar («Ganador semifinal 1», «CUARTOS•••»)? Un nombre con un insulto
    (`filtro_nombres.feo()`) tampoco sale en una imagen de Instagram. Pura."""
    v = visible(n)
    return bool(v) and any(c.isalnum() for c in v) and not _PUESTO.search(v) and not FN.feo(v)


def evento_visible(n, sv_nombre=''):
    """El nombre del evento, sin guiones ni adornos; sin título, el de su servidor."""
    s = visible(re.sub(r'\(\s*sin t[ií]tulo\s*\)', '', str(n or ''), flags=re.I))
    p = s.split()
    if len(p) > 4 and [x.lower() for x in p[:2]] == [x.lower() for x in p[:-3:-1]]:   # «dragon fire X fire dragon»: era un dibujo.
        p = p[2:-2]                                       # Dos palabras de cada lado: con una sola, «FACTS O NO FACTS» quedaba «O NO»
    s = ' '.join(p)
    return s if any(c.isalpha() for c in s) and not FN.feo(s) else sv_nombre


def dato_de(cat, fila):
    """Una línea corta con lo que hizo, de los números del premio; '' si no hay nada que decir. Pura."""
    ev = fila.get('ev') or 0
    if cat == 'servidor':
        return '%s raperos en %d eventos' % (R.miles(fila['gente']), ev) if fila.get('gente') and ev else ''
    if cat in ('rapero', 'revelacion'):
        en = 'en %d evento%s' % (ev, '' if ev == 1 else 's') if ev else ''
        oro = fila.get('oro') or 0
        cab = '%d título%s' % (oro, '' if oro == 1 else 's') if oro else '%s puntos' % R.miles(fila.get('pts')) if fila.get('pts') else ''
        return ('%s %s' % (cab, en)).strip()
    if cat == 'batalla':
        v = fila.get('vistas') or 0
        return '%s vistas' % R.miles(v) if v > 1 else ''
    d = str(fila.get('d') or '')
    if 'al azar' in d:
        return ''
    corte = next((i for i, c in enumerate(d) if unicodedata.category(c) == 'So'), len(d))     # «23 podios · 🥇17 🥈5»
    return re.sub(r'\bjugaron\b', 'compitieron', d[:corte].strip(' ·'))        # texto público: acá se compite


def junta(xs, tope=3):
    """«Ana», «Ana y Bea», «Ana, Bea y Cris», «Ana, Bea y 3 más». Pura."""
    xs = [x for x in xs if x]
    if len(xs) > tope:
        return '%s y %d más' % (', '.join(xs[:tope - 1]), len(xs) - tope + 1)
    return ' y '.join([', '.join(xs[:-1]), xs[-1]]) if len(xs) > 1 else ''.join(xs)


def nombre_mes(mes):
    """'2026-11' → ('NOVIEMBRE', '2026'); 't1' → ('TEMPORADA 1', '')."""
    m = re.match(r'^(\d{4})-(\d{2})$', mes)
    return (MESES[int(m.group(2)) - 1].upper(), m.group(1)) if m else ('TEMPORADA %s' % mes.lstrip('t'), '')


# ── los datos ───────────────────────────────────────────────────────────────────────────
def _premio(cat, titulo, op, fila, gente):
    es_batalla = cat == 'batalla' and len(gente) == 2
    n = ' VS '.join(visible(g) for g in gente) if es_batalla else visible(fila.get('n') or op)
    if cat == 'promo':                                      # «A VS B/SEMIFINAL/LIGA…»: el título entero de un video no entra en un papel
        n = n.split('/')[0].strip() or n
    return {'cat': cat, 'titulo': titulo, 'n': n, 'quien': list(gente), 'dato': dato_de(cat, fila), 'cc': fila.get('cc') or '',
            'sv': op if cat == 'servidor' else fila.get('sv') or '', 'pts': fila.get('pts') or 0}


def _juntar(ps):
    """Dos ganadores de la misma categoría (`tambien` en datos/mes_awards.json) son UN premio con dos personas. Pura."""
    out = []
    for p in ps:
        if FN.feo(p['n']) or any(not es_persona(q) for q in p['quien']):
            continue
        y = next((x for x in out if x['cat'] == p['cat']), None)
        if y:
            y['quien'] += [q for q in p['quien'] if q not in y['quien']]
            y['n'] = junta([visible(q) for q in y['quien']])
            y['dato'] = ''
        else:
            out.append(dict(p))
    return out


def datos_mes(mes, d=None, tope=MAX_LAMINAS - 1):
    """Los grupos de láminas de un mes cerrado (o de una gala): `[{sv, nombre, premios}]`. `sv` '' es toda la Liga. Un mes sin
    cerrar no da nada. `tope`: los que entran en el carrusel con la portada; el texto los pide todos."""
    import mes_awards as MA
    d = MA.leer() if d is None else d
    if MA.es_temporada(mes):
        tit = {c: n.replace(' del mes', ' de la temporada') for c, n, _x in MA.TODAS}
        liga = [(c, op, f) for t, c, op, f in MA.ganadores_gala(d) if t == mes]
        servs = []
    else:
        tit = {c: n for c, n, _x in MA.TODAS}
        liga = [(c, op, f) for m, c, op, f in MA.ganadores(d) if m == mes]
        servs = [(sv, c, op, f) for m, sv, c, op, f in MA.ganadores_sv(d) if m == mes]
    out = []
    ps = _juntar([_premio(c, tit.get(c, c), op, f, MA.personas(c, f)) for c, op, f in liga])
    for i in range(0, len(ps), 4):
        out.append({'sv': '', 'nombre': 'Toda la Liga', 'premios': ps[i:i + 4]})
    tit = {c: n for c, n, _x in MA.CATS_SV}
    por = {}
    for sv, c, op, f in servs:
        por.setdefault(sv, []).append(_premio(c, tit.get(c, c), op, f, MA.personas_sv(c, f)))
    # el que más se movió, primero: los puntos de su rapero del mes
    for sv, ps in sorted(por.items(), key=lambda x: (-max([p['pts'] for p in x[1]] or [0]), x[0])):
        out.append({'sv': sv, 'nombre': K._sv_datos(sv)['nombre'], 'premios': _juntar(ps)})
    return [g for g in out if g['premios']][:tope]           # un servidor sin ningún ganador que se pueda nombrar no da lámina


def noche_de(dia, noches, llaves):
    """La noche `dia` con los eventos y los campeones que HOY tiene cada llave. Pura.

    ⚠️ LOS MISMOS EVENTOS QUE LOS PODIOS QUE VIENEN DETRÁS (`historias_ig.noches()` del motor: los de `dia` en la llave). El resumen
    del muro va de 12 PM a 3 AM y se congela al mediodía: en 6 de las 14 noches guardadas el 26/12/2026 no eran los mismos (una
    llave cargada tarde, una de la madrugada). De ahí queda el orden, y quién subió. Un campeón que todavía es un lugar de la llave
    («Ganador semifinal 1») lo cambia el de la llave; si ahí también falta, `datos_muro()` lo saltea."""
    r = (noches or {}).get(dia) or {}
    evs = {str(n): L for n, L in (llaves or {}).items() if isinstance(L, dict) and L.get('dia') == dia and str(n).isdigit()}
    if not evs:
        return r or None
    orden = [str(c.get('ll')) for c in r.get('campeones') or []]
    cs, suma = [], {}
    for n in sorted(evs, key=lambda n: (orden.index(n) if n in orden else len(orden), -int(evs[n].get('participantes') or 0), int(n))):
        filas = evs[n].get('tabla') or []
        camp = [f[0] for f in filas if len(f) > 1 and f[1] == 'Campeón']
        if camp:
            cs.append({'ev': evs[n].get('nombre') or '', 'sv': evs[n].get('sv') or '', 'll': int(n), 'quien': [[c, ''] for c in camp]})
        for f in filas:
            if len(f) > 2 and isinstance(f[2], (int, float)):
                suma[f[0]] = suma.get(f[0], 0) + f[2]
    return {'dia': dia, 'eventos': len(evs), 'campeones': cs, 'suben': r.get('suben') or [],
            'part': sum(int(L.get('participantes') or len(L.get('tabla') or [])) for L in evs.values()),
            'suman': [{'n': n, 'pts': p} for n, p in sorted(suma.items(), key=lambda x: (-x[1], x[0]))[:9]]}


def _llaves():
    """Las llaves con el nombre de evento que se muestra, como las usa el muro."""
    import llaves_web as LW
    import muro as MU
    return MU.con_nombre_visible(LW.leer())[0]


def datos_muro(dia, noches=None, llaves=None):
    """Lo de una noche (`noches` de datos/muro.json, el resumen que arma `muro.resumen_noche()`, al día con `llaves`), limpio;
    `None` si esa noche no hubo ningún campeón con nombre."""
    if noches is None:
        noches = R._j(os.path.join(BASE, 'datos', 'muro.json'), {}).get('noches') or {}
        llaves = _llaves() if llaves is None else llaves
    r = noche_de(dia, noches, llaves)
    if not r:
        return None
    evs = []
    for c in r.get('campeones') or []:
        gente = [q[0] for q in c.get('quien') or [] if es_persona(q[0])]
        if gente:
            evs.append({'sv': c.get('sv') or '', 'quien': gente, 'n': junta([visible(g) for g in gente], 3),
                        'ev': evento_visible(c.get('ev'), K._sv_datos(c.get('sv') or '')['nombre'])})
    if not evs:
        return None
    hechos = [('%d' % r['part'], 'compitieron')] if (r.get('part') or 0) > 1 else []
    s = next((x for x in r.get('suman') or [] if es_persona(x['n'])), None)
    if s:
        hechos.append(('+%s' % R.miles(s['pts']), '%s, quien más sumó' % visible(s['n'])))
    u = next((x for x in r.get('suben') or [] if es_persona(x['n'])), None)
    if u:
        hechos.append(('#%d' % u['a'], '%s venía del #%d' % (visible(u['n']), u['de'])))
    return {'dia': dia, 'eventos': r.get('eventos') or len(evs), 'evs': evs, 'hechos': hechos}


# ── las piezas del dibujo ───────────────────────────────────────────────────────────────
def _b64(b, tipo):
    return 'data:%s;base64,%s' % (tipo, base64.b64encode(b).decode())


def _fuentes():
    if 'f' not in _C:
        car, s = os.path.join(SCR, 'paginas', 'inicio', 'f'), ''
        for ext in ('-ext', ''):                          # la extendida trae la «ī» de «TøKīØ»
            ran = 'unicode-range:U+0100-02FF,U+1E00-1EFF,U+20A0-20CF;' if ext else ''
            for fam, arch, w, ex in (('Cartel', 'archivo-latin%s-wdth-normal.woff2', '100 900', 'font-stretch:62% 125%;'),
                                     ('Barlow', 'barlow-condensed-latin%s-700-normal.woff2', '700', '')):
                with open(os.path.join(car, arch % ext), 'rb') as f:
                    s += "@font-face{font-family:'%s';font-weight:%s;%s%ssrc:url(%s) format('woff2')}" % (
                        fam, w, ex, ran, _b64(f.read(), 'font/woff2'))
        _C['f'] = s
        with open(os.path.join(SCR, 'paginas', 'ul-blanco.png'), 'rb') as f:
            _C['ul'] = _b64(f.read(), 'image/png')
    return _C['f']


def escena(sv, cual='eventos'):
    """La escena propia de ese servidor (`bot/eventos_fondos/`, `bot/vs_fondos/`), o la de DRA si no tiene ninguna."""
    orden = ('eventos_fondos', 'vs_fondos') if cual == 'eventos' else ('vs_fondos', 'eventos_fondos')
    for s in (str(sv or 'dra').lower(), 'dra'):
        for c in orden:
            p = os.path.join(SCR, c, s + '.jpg')
            if os.path.exists(p):
                return p


def _trama(w, h, celda):
    """La trama a 45°: `(cos x + cos y) / 2`, de 0 a 255, en mosaico."""
    from PIL import Image
    t = Image.new('L', (celda, celda))
    t.putdata([int(round(255 * (2 + math.cos(2 * math.pi * x / celda) + math.cos(2 * math.pi * y / celda)) / 4))
               for y in range(celda) for x in range(celda)])
    im = Image.new('L', (w, h))
    for y in range(0, h, celda):
        for x in range(0, w, celda):
            im.paste(t, (x, y))
    return im


def puntos(ruta, w, h, color=TINTA, celda=15, gama=.42, x=.5):
    """La escena hecha puntos de imprenta en una sola tinta (lo oscuro es tinta), en PNG. Sin numpy: el ciclo no siempre lo tiene.
    `x`: qué parte de la escena se ve, de 0 (la izquierda) a 1."""
    from PIL import Image, ImageChops, ImageOps
    k = ('p', ruta, w, h, color, celda, gama, x)
    if k not in _C:
        im = ImageOps.fit(Image.open(ruta).convert('L'), (w * 2, h * 2), Image.LANCZOS, centering=(x, .5))
        im = ImageOps.autocontrast(im, cutoff=(10, 8)).point([int(round(255 * (i / 255.0) ** gama)) for i in range(256)])
        alfa = ImageChops.subtract(_trama(w * 2, h * 2, celda), im, scale=.11, offset=128)
        o = Image.new('RGBA', im.size, color)
        o.putalpha(alfa)
        b = io.BytesIO()
        o.save(b, 'PNG')
        _C[k] = _b64(b.getvalue(), 'image/png')
    return _C[k]


def foto_fondo(ruta):
    k = ('f', ruta)
    if k not in _C:
        with open(ruta, 'rb') as f:
            _C[k] = _b64(f.read(), 'image/jpeg')
    return _C[k]


def tarjeta(nombre, sv):
    """`{uri, w, h, izq, der}` de la tarjeta de esa persona (la de ese servidor, la de Servidor o la de Temporada), o None. Sale del
    inventario de R2; `izq` y `der` son la parte de la imagen que ocupan las insignias de estilo de juego, si tiene."""
    from PIL import Image
    import noche as NO
    k = ('t', nombre, sv)
    if k not in _C:
        _C[k] = None
        inv = _C.setdefault('inv', R._j(os.path.join(BASE, 'datos', 'cartas_r2.json'), {}))
        urls = inv.get(NO.clave(nombre)) or {}
        for c in (['sv-%s' % sv.lower()] if sv else ['temporada']) + ['servidor', 'temporada']:
            if not urls.get(c):
                continue
            arch = os.path.join(CACHE, 'cartas', hashlib.sha1(urls[c].encode()).hexdigest()[:16] + '.webp')
            try:
                if not os.path.exists(arch):
                    import requests
                    r = requests.get(urls[c], timeout=20)
                    if r.status_code != 200:
                        continue
                    os.makedirs(os.path.dirname(arch), exist_ok=True)
                    with open(arch, 'wb') as f:
                        f.write(r.content)
                with open(arch, 'rb') as f:
                    b = f.read()
                w, h = Image.open(io.BytesIO(b)).size
            except Exception:                            # noqa: BLE001 — sin red o un archivo roto: la silueta
                continue
            a = AN.es_ancha('servidor' if c.startswith('sv-') else c, w, h)
            _C[k] = {'uri': _b64(b, 'image/webp'), 'w': w, 'h': h, 'izq': a[1] if a else 0, 'der': a[2] if a else 0}
            break
    return _C[k]


def _pico(w, h):
    """El contorno de la tarjeta de Servidor, para quien todavía no tiene una."""
    return 'M0,%.1f L%.1f,0 L%.1f,%.1f V%.1f L%.1f,%.1f L0,%.1fZ' % (h * .06, w / 2, w, h * .06, h * .88, w / 2, h, h * .88)


def figura(nombre, sv, cx, cy, alto, giro=0, borde=2.4, sombra=(5, 6)):
    """La tarjeta de alguien centrada en (cx, cy) por su CUERPO (las insignias del costado no la corren), con el filo de tinta. Sin
    tarjeta, el mismo contorno con su foto si alcanza o su silueta."""
    fil = 'filter:%s drop-shadow(%spx %spx 0 %s)' % (' '.join('drop-shadow(%spx %spx 0 %s)' % (a * borde, b * borde, TINTA)
                                                              for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))), sombra[0], sombra[1], TINTA)
    if not borde:
        fil = 'filter:drop-shadow(0 %spx %spx rgba(0,0,0,.7))' % (sombra[0], sombra[1])
    t = tarjeta(nombre, sv)
    if t:
        w = alto * t['w'] / t['h']
        x = -w / 2 - (t['izq'] - t['der']) * w / 2
        return ('<g class="fig" data-b="%.1f,%.1f" transform="translate(%.1f %.1f) rotate(%s)"><g style="%s"><image href="%s" x="%.1f" y="%.1f" width="%.1f" height="%.1f"/>'
                '</g></g>' % (w * (1 - t['izq'] - t['der']), alto, cx, cy, giro, fil, t['uri'], x, -alto / 2, w, alto))
    s = K._sv_datos(sv)
    w, idc = alto * .655, 'c%s' % hashlib.sha1(('%s%s%s%s' % (nombre, sv, cx, cy)).encode()).hexdigest()[:8]
    dentro = _cara(nombre, w, alto)
    if not dentro:
        dentro = ('<image href="%s" x="%.1f" y="%.1f" width="%.1f" height="%.1f" preserveAspectRatio="xMidYMax meet"/>'
                  % (K._sil_vs(visible(nombre)), w * .08, alto * .17, w * .84, alto * .72))
    c = R.luz(s['color'])
    return ('<g class="fig" data-b="%.1f,%.1f" transform="translate(%.1f %.1f) rotate(%s)"><g style="%s"><g transform="translate(%.1f %.1f)"><clipPath id="%s"><path d="%s"/>'
            '</clipPath><g clip-path="url(#%s)"><rect width="%.1f" height="%.1f" fill="%s"/><radialGradient id="%sr" cx=".5" cy=".38" r=".7">'
            '<stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="%s" stop-opacity=".55"/></radialGradient>'
            '<rect width="%.1f" height="%.1f" fill="url(#%sr)"/>%s</g><path d="%s" fill="none" stroke="%s" stroke-width="%.1f"/></g></g></g>'
            % (w, alto, cx, cy, giro, fil, -w / 2, -alto / 2, idc, _pico(w, alto), idc, w, alto, c, idc, TINTA, w, alto, idc, dentro,
               _pico(w, alto), c, alto * .022))


def _cara(nombre, w, alto):
    """La foto de alguien sin tarjeta, a su tamaño: nunca más de `ESTIRA` veces la de verdad. '' si no hay (o si la ocultó)."""
    from PIL import Image
    try:
        from comun import respaldo as RE
        u = RE.foto(visible(nombre))
        if not u:
            return ''
        n = min(Image.open(io.BytesIO(base64.b64decode(u.split(',', 1)[1]))).size)
    except Exception:                                    # noqa: BLE001
        return ''
    lado = min(alto * .94, n * ESTIRA / 2)                # la mesa está a la mitad de la imagen
    if lado < w * .5:
        return ''
    return ('<image href="%s" x="%.1f" y="%.1f" width="%.1f" height="%.1f" preserveAspectRatio="xMidYMid slice"/>'
            % (u, w / 2 - lado / 2, max(0, alto * .47 - lado / 2), lado, lado))


def alto_para(n, ancho, tope):
    """El alto de un grupo de `n` tarjetas para que mida `ancho` de lado a lado, sin pasar de `tope`. Pura."""
    return min(tope, ancho / (.67 if n < 2 else .80 * 1.27 if n == 2 else .72 * 1.62))


def grupo(quien, sv, cx, cy, alto, giro=0, **kw):
    """Una, dos o tres tarjetas en abanico (con más, las tres primeras)."""
    q = quien[:3]
    if len(q) < 2:
        return figura(q[0], sv, cx, cy, alto, giro, **kw) if q else ''
    a = alto * (.80 if len(q) == 2 else .72)
    paso = a * (.50 if len(q) == 2 else .40)
    lug = [(cx - paso / 2, cy, giro - 7), (cx + paso / 2, cy + a * .04, giro + 7)] if len(q) == 2 else \
        [(cx - paso, cy + a * .05, giro - 11), (cx + paso, cy + a * .05, giro + 11), (cx, cy, giro)]
    orden = q if len(q) == 2 else [q[1], q[2], q[0]]
    return ''.join(figura(n, sv, x, y, a, g, **kw) for n, (x, y, g) in zip(orden, lug))


def escudo(sv, cx, cy, d, giro=0, borde=True):
    """El logo del servidor en su redondel; sin logo, su sigla sobre su color."""
    s, r = K._sv_datos(sv), d / 2.0
    i = 'e%s%d%d' % (re.sub(r'\W', '', sv).lower(), round(cx * 10), round(cy * 10))
    if s['logo']:
        dentro = ('<rect x="%s" y="%s" width="%s" height="%s" fill="%s"/><image href="%s" x="%s" y="%s" width="%s" height="%s" '
                  'preserveAspectRatio="xMidYMid slice"/>' % (-r, -r, d, d, TINTA, s['logo'], -r, -r, d, d))
    else:
        dentro = ('<rect x="%s" y="%s" width="%s" height="%s" fill="%s"/>' % (-r, -r, d, d, R.luz(s['color']))
                  + letrero(sv, 0, 0, d * .74, d * .4, fs=d * .4, color='#fff', trazo=d * .05, sombra='', k=False, minimo=4))
    aro = '<circle r="%.1f" fill="%s"/><circle r="%.1f" fill="#fff"/>' % (r + d * .085, TINTA, r + d * .045) if borde else ''
    return ('<g transform="translate(%.1f %.1f) rotate(%s)">%s<clipPath id="%s"><circle r="%.1f"/></clipPath><g clip-path="url(#%s)">%s</g></g>'
            % (cx, cy, giro, aro, i, r, i, dentro))


def ul(x, y, w, op=1):
    _fuentes()
    return '<image href="%s" x="%s" y="%s" width="%s" height="%s" opacity="%s"/>' % (_C['ul'], x, y, w, w * 130 / 160.0, op)


def letrero(t, x, y, w, h, fs=90, color='#fff', sombra=VERDE, trazo=None, anc='middle', giro=0, letra='Cartel', ancho=125, k=True,
            minimo=11, lineas=2, aire=-.03, mayus=True, pisa=False):
    """Un texto que entra en su caja (w × h, centrada en vertical en `y`): lo ajusta el navegador (`AJUSTAR`), en uno o dos renglones, lo
    que quede más grande. `minimo` es el tamaño desde el que ya no se lee en el celular: por debajo, `MEDIR` lo dice."""
    d = {'t': str(t).upper() if mayus else str(t), 'x': x, 'y': y, 'w': w, 'h': h, 'fs': fs, 'c': color, 's': sombra or '',
         'tr': -1 if trazo is None else trazo, 'a': anc, 'g': giro, 'f': letra, 'an': ancho, 'm': minimo, 'l': lineas, 'ls': aire}
    return '<g class="fit%s"%s data-d="%s"></g>' % (' k' if k else '', ' data-pisa="1"' if pisa else '',
                                                    e(json.dumps(d, ensure_ascii=False)))


def etiqueta(t, x, y, fs, fondo=MAGENTA, color='#fff', giro=0, tope=300, anc='start', letra='Barlow', k=True, pisa=False):
    """Una cinta con texto: la cinta mide lo que mide el texto, y si pasa de `tope` se achica."""
    d = {'t': str(t).upper(), 'x': x, 'y': y, 'fs': fs, 'b': fondo, 'c': color, 'g': giro, 'w': tope, 'a': anc, 'f': letra}
    return '<g class="cinta%s"%s data-d="%s"></g>' % (' k' if k else '', ' data-pisa="1"' if pisa else '',
                                                      e(json.dumps(d, ensure_ascii=False)))


AJUSTAR = """() => {
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (n, a, p) => { const x = document.createElementNS(NS, n); for (const k in a) x.setAttribute(k, a[k]); p && p.appendChild(x); return x; };
  const est = (d) => d.f === 'Barlow' ? "font:700 100px Barlow;letter-spacing:.05em" :
    "font:900 100px Cartel;font-stretch:" + d.an + "%;letter-spacing:" + d.ls + "em";
  const largo = (t, d, g) => { const x = mk('text', { style: est(d) }, g); x.textContent = t; const w = x.getComputedTextLength(); x.remove(); return w || 1; };
  for (const g of document.querySelectorAll('.fit')) {
    const d = JSON.parse(g.dataset.d), LH = .9;
    const probar = (pal, tope) => {
      const op = [[pal.join(' ')]];
      for (let L = 2; L <= Math.min(tope, pal.length); L++) {
        const corta = (ini, faltan) => faltan === 1 ? [[pal.slice(ini).join(' ')]] :
          [...Array(pal.length - ini - faltan + 1).keys()].flatMap((i) => corta(ini + i + 1, faltan - 1).map((r) => [pal.slice(ini, ini + i + 1).join(' '), ...r]));
        op.push(...corta(0, L).slice(0, 400));
      }
      let best = null;
      for (const ls of op) {
        const an = Math.max(...ls.map((t) => largo(t, d, g)));
        const fs = Math.min(d.fs, d.w / an * 100, d.h / (.74 + (ls.length - 1) * LH));
        if (!best || fs > best.fs * (ls.length > best.ls.length ? 1.12 : 1)) best = { ls, fs };
      }
      return best;
    };
    const pal = d.t.split(' ').filter(Boolean), an0 = d.an;
    let best = probar(pal, d.l);
    // un nombre largo: primero la letra más angosta, que es la misma familia; si ni así se lee, la palabra se parte con guion
    if (d.f !== 'Barlow') for (const a of [96, 80, 64]) {
      if (a >= an0 || best.fs >= Math.min(d.fs, d.h / .74) * .52) break;
      d.an = a; const x = probar(pal, d.l); if (x.fs > best.fs) best = { ...x, a };
    }
    if (best.fs < d.m && d.l > 1 && pal.some((p) => p.length > 13)) {
      const dos = pal.flatMap((p) => { if (p.length < 14) return [p]; const m = Math.ceil(p.length / 2); return [p.slice(0, m) + '-', p.slice(m)]; });
      const x = probar(dos, d.l + 1); if (x.fs > best.fs) best = { ...x, a: d.an };
    }
    d.an = best.a || an0;
    const fs = best.fs, n = best.ls.length, alto = fs * (.72 + (n - 1) * LH), y0 = d.y - alto / 2 + fs * .72;
    const tr = d.tr < 0 ? fs * .1 : d.tr, off = Math.max(1.6, fs * .055);
    if (d.g) g.setAttribute('transform', `rotate(${d.g} ${d.x} ${d.y})`);
    const st = est(d).replace('100px', fs + 'px');
    best.ls.forEach((t, i) => {
      const y = y0 + i * fs * LH;
      if (d.s) { const s = mk('text', { x: d.x + off, y: y + off, 'text-anchor': d.a, style: st, fill: d.s, stroke: d.s, 'stroke-width': tr * .55, 'stroke-linejoin': 'round' }, g); s.textContent = t; }
      const x = mk('text', { x: d.x, y, 'text-anchor': d.a, style: st, fill: d.c, 'paint-order': 'stroke', 'stroke-linejoin': 'round', stroke: tr ? '#0B0A0D' : 'none', 'stroke-width': tr }, g);
      x.textContent = t;
    });
    const an = Math.max(...best.ls.map((t) => largo(t, d, g))) * fs / 100;
    g.dataset.b = [d.a === 'middle' ? d.x - an / 2 : d.a === 'end' ? d.x - an : d.x, y0 - fs * .72, an, fs * (.74 + (n - 1) * LH)].join(',');
    g.dataset.fs = fs.toFixed(1); g.dataset.min = d.m;
  }
  for (const g of document.querySelectorAll('.cinta')) {
    const d = JSON.parse(g.dataset.d); d.an = 120; d.ls = -.01;
    let fs = d.fs, w = largo(d.t, d, g) * fs / 100; const pad = () => fs * .42;
    if (w + 2 * pad() > d.w) { fs *= d.w / (w + 2 * pad()); w = largo(d.t, d, g) * fs / 100; }
    const W = w + 2 * pad(), Hh = fs * 1.36, x = d.a === 'middle' ? d.x - W / 2 : d.a === 'end' ? d.x - W : d.x;
    g.setAttribute('transform', `rotate(${d.g} ${d.x} ${d.y})`);
    mk('rect', { x: x + 2.4, y: d.y - Hh / 2 + 2.8, width: W, height: Hh, fill: '#0B0A0D' }, g);
    mk('rect', { x, y: d.y - Hh / 2, width: W, height: Hh, fill: d.b, stroke: '#0B0A0D', 'stroke-width': 2 }, g);
    const t = mk('text', { x: x + pad(), y: d.y + fs * .35, style: est(d).replace('100px', fs + 'px'), fill: d.c }, g); t.textContent = d.t;
    g.dataset.b = [x, d.y - Hh / 2, W, Hh].join(',');
    g.dataset.fs = fs.toFixed(1); g.dataset.min = 8.5;
  }
  return true;
}"""

#: 📏 lo que se mide: un texto más chico de lo que se lee, algo fuera de la imagen o de la grilla del perfil (3:4) y dos textos que se pisan
MEDIR = """() => {
  const out = [], z = document.querySelector('svg').getBoundingClientRect(), f = z.width / 540;
  const caja = (el, x, y, w, h) => { const m = el.getScreenCTM(), p = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([a, b]) => new DOMPoint(a, b).matrixTransform(m));
    const X = p.map((q) => q.x), Y = p.map((q) => q.y); return { left: Math.min(...X), right: Math.max(...X), top: Math.min(...Y), bottom: Math.max(...Y) }; };
  const ks = [...document.querySelectorAll('.k')].map((el) => [el, caja(el, ...el.dataset.b.split(',').map(Number)), JSON.parse(el.dataset.d).t.slice(0, 32)]);
  const fg = [...document.querySelectorAll('.fig')].map((el) => { const [w, h] = el.dataset.b.split(',').map(Number); return caja(el, -w / 2, -h / 2, w, h); });
  for (const [el, r, t] of ks) {
    if (+el.dataset.fs < +el.dataset.min - .05) out.push('chico (' + el.dataset.fs + '): ' + t);
    if (r.left < z.left + 6 * f || r.right > z.right - 6 * f || r.top < z.top + 4 * f || r.bottom > z.bottom - 4 * f) out.push('fuera: ' + t);
    const q = 7 * f;                                     // las tarjetas van giradas: su caja es un poco más grande que ellas
    if (!el.dataset.pisa && fg.some((c) => r.right > c.left + q && c.right > r.left + q && r.bottom > c.top + q && c.bottom > r.top + q)) out.push('sobre una tarjeta: ' + t);
  }
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const [a, ra, ta] = ks[i], [b, rb, tb] = ks[j], m = 1.5 * f;
    if (a.dataset.pisa || b.dataset.pisa) continue;
    if (ra.right > rb.left + m && rb.right > ra.left + m && ra.bottom > rb.top + m && rb.bottom > ra.top + m) out.push('se pisan: ' + ta + ' / ' + tb);
  }
  return out;
}"""


def _rgb(hx):
    h = hx.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def _dist(a, b):
    return math.dist(_rgb(a), _rgb(b))


def _mezcla(a, b, f):
    return '#%02X%02X%02X' % tuple(int(round(x * (1 - f) + y * f)) for x, y in zip(_rgb(a), _rgb(b)))


def color_fondo(sv):
    """El color del servidor para llenar un fondo: uno muy oscuro se aclara, y el que se parece al verde del dragón se apaga para que
    el dragón se vea."""
    c = R.luz(K._sv_datos(sv)['color']) if sv else MAGENTA
    return _mezcla(c, TINTA, .5) if _dist(c, VERDE) < 110 else c


def color_sombra(fondo):
    """La sombra de los letreros: el verde o el magenta de la Liga, el que más se separe del fondo."""
    return VERDE if _dist(fondo, VERDE) >= _dist(fondo, MAGENTA) else MAGENTA


def hoja(cuerpo, defs=''):
    grano = ('<filter id="gr" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="4"/>'
             '<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.05"/></filter>')
    return ('<!doctype html><meta charset="utf-8"><style>%s body{margin:0;background:%s}svg{display:block}</style>'
            '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d"><defs>%s%s</defs>%s'
            '</svg>' % (_fuentes(), TINTA, W, H, W, H, grano, defs, cuerpo))


#: el grano del papel. ⚠️ Va antes de las tarjetas y no encima de todo: sobre una cara es suciedad
GRANO = '<rect width="%d" height="%d" filter="url(#gr)" opacity=".2" style="mix-blend-mode:multiply"/>' % (W, H)


def fondo_puntos(sv, color, h=H, x=.5, cual='eventos', oscuro=300, fin=.9):
    return ('<rect width="%d" height="%d" fill="%s"/><image href="%s" width="%d" height="%d"/><linearGradient id="os" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0" stop-color="%s" stop-opacity="0"/><stop offset=".55" stop-color="%s" stop-opacity="%.2f"/><stop offset="1" '
            'stop-color="%s" stop-opacity="%.2f"/></linearGradient><rect y="%d" width="%d" height="%d" fill="url(#os)"/>'
            % (W, h, color, puntos(escena(sv, cual), W, h, x=x), W, h, TINTA, TINTA, fin * .8, TINTA, fin, oscuro, W, h - oscuro))


def boleto(p, sv, x, y, w, h, giro=0, tono=MAGENTA):
    """Un premio en su papel: la tarjeta asomando, la categoría, el nombre y su número."""
    q = p['quien'][:2]
    logo = p['cat'] == 'servidor' and p['sv']
    hay = bool(q) or logo or p.get('cc')
    cx = 6 + h * .36 if hay else 0
    tx = (cx + h * .46 + (h * .26 if len(q) > 1 else 0)) if hay else 10
    s = ('<g transform="translate(%.1f %.1f) rotate(%s)"><rect x="4" y="5" width="%.1f" height="%.1f" fill="%s"/><rect width="%.1f" height="%.1f" '
         'fill="%s" stroke="%s" stroke-width="3"/><rect width="5" height="%.1f" fill="%s"/>'
         % (x, y, giro, w, h, TINTA, w, h, PAPEL, TINTA, h, tono))
    if q:
        s += grupo(q, sv or p['sv'], cx + (h * .13 if len(q) > 1 else 0), h * .42, h * 1.12, -4, borde=1.2, sombra=(1.5, 2))
    elif logo:
        s += escudo(p['sv'], cx, h * .5, h * .62)
    elif p.get('cc'):
        from comun import banderas as BA
        s += '<image href="%s" x="%.1f" y="%.1f" width="%.1f" height="%.1f"/>' % (BA.src(p['cc']), cx - h * .3, h * .3, h * .6, h * .4)
    an = w - tx - 8
    s += letrero(p['titulo'], tx, h * .20, an, 11, fs=11.5, color=_mezcla(tono, TINTA, .25), sombra='', trazo=0, anc='start', letra='Barlow',
                 minimo=7.5, lineas=1)
    s += letrero(p['n'], tx, h * (.55 if p['dato'] else .62), an, h * .40, fs=h * .34, color=TINTA, sombra='', trazo=0, anc='start', ancho=112, minimo=8, lineas=3 if len(q) > 1 else 2)
    if p['dato']:
        s += letrero(p['dato'], tx, h * .87, an, 11, fs=10.5, color='#55525A', sombra='', trazo=0, anc='start', letra='Barlow', minimo=6.8,
                     lineas=1, mayus=False)
    return s + '</g>'


def fila_boletos(ps, sv, y, h, tono):
    n = len(ps)
    if not n:
        return ''
    gap, m = 10, 20
    pesos = [1.35 if len(p['quien']) > 1 else 1 for p in ps]   # dos caras y dos nombres piden más papel
    x = m if n > 1 else (W - 330) / 2.0
    s = ''
    for i, p in enumerate(ps):
        w = (W - 2 * m - (n - 1) * gap) * pesos[i] / sum(pesos) if n > 1 else 330
        if n > 2:                                           # con tres, el papel es angosto: «48.250 puntos», sin «… en 9 eventos»
            p = dict(p, dato=re.split(r' en | de participación| · ', p['dato'])[0], titulo=re.sub(r' (del mes|de la temporada)$', '', p['titulo']))
        s += boleto(p, sv, x, y + (3 if i % 2 else 0), w, h, (-1.1, .9, -.7)[i % 3], tono)
        x += w + gap
    return s


def _emblema(p, sv, cx, cy, alto):
    """Lo que va en el medio cuando el premio no es de una persona: el escudo, la bandera o la copa."""
    if p['cat'] == 'servidor' and p['sv']:
        return escudo(p['sv'], cx, cy, alto * .62, -4)
    if p.get('cc'):
        from comun import banderas as BA
        w = alto * .78
        return ('<g transform="translate(%.1f %.1f) rotate(-4)"><rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s"/><image href="%s" x="%.1f" '
                'y="%.1f" width="%.1f" height="%.1f"/></g>' % (cx, cy, -w / 2 - 4, -w / 3 - 4, w + 13, w * 2 / 3 + 14, TINTA, BA.src(p['cc']),
                                                             -w / 2, -w / 3, w, w * 2 / 3))
    return DD.copa(cx, cy, -5, alto / 260.0)


# ── MES AWARDS · A, el dragón ───────────────────────────────────────────────────────────
#: 🐉 las poses, de la cola a la nuca, con la tarjeta en (270, 262): el cuerpo pasa por atrás y la cola la cruza por delante (`corte`: el
#: tramo que baja de esa altura va adelante). `cab`: dónde va la cabeza, su escala, hacia dónde mira y el giro
POSES = (
    {'p': [(66, 398, 3), (120, 420, 11), (200, 408, 19), (290, 396, 25), (380, 404, 29), (455, 385, 32), (497, 318, 34), (480, 236, 35),
           (410, 180, 36), (330, 130, 36), (250, 92, 36), (172, 104, 35), (112, 164, 34)], 'lado': -1, 'corte': 386,
     'cab': (134, 142, .46, -1, -6), 'c': 292},
    {'p': [(500, 420, 3), (448, 414, 11), (380, 398, 19), (300, 404, 25), (215, 402, 29), (120, 388, 32), (62, 330, 34), (66, 244, 35),
           (120, 176, 36), (200, 122, 36), (300, 84, 36), (392, 100, 35), (446, 170, 34)], 'lado': 1, 'corte': 386,
     'cab': (420, 146, .46, 1, 8), 'c': 250},
    {'p': [(506, 100, 3), (514, 150, 11), (504, 212, 19), (492, 272, 25), (484, 330, 29), (442, 384, 32), (366, 404, 34), (290, 402, 35), (222, 392, 35),
           (160, 366, 34), (118, 334, 34)], 'lado': 1, 'corte': 340, 'cab': (138, 352, .46, -1, 14), 'c': 288, 'esc': (62, 176)},
)


def mes_a(g, mes, i=0):
    """Una lámina de los MES AWARDS con el dragón: el primer premio en grande y los demás en sus papeles."""
    sv, ps = g['sv'], g['premios']
    p, otros = ps[0], ps[1:4]
    col = color_fondo(sv)
    som = color_sombra(col)
    pose = POSES[i % len(POSES)]
    dr = DD.Dragon(pose['p'], trazo=9)
    cuerpo = dr.cuerpo(pose['lado'])
    m, a = nombre_mes(mes)
    s = fondo_puntos(sv, col, x=(.5, .25, .75)[i % 3], oscuro=330)
    s += cuerpo + GRANO
    s += grupo(p['quien'], sv, pose['c'], 252, 322, (4, -4, 3)[i % 3]) if p['quien'] else _emblema(p, sv, pose['c'], 250, 300)
    s += '<clipPath id="ad"><polygon points="%s"/></clipPath><g clip-path="url(#ad)">%s</g>' % (dr.faja(pose['corte']), cuerpo)
    s += DD.cabeza(*pose['cab'])
    izq = i % len(POSES) == 1                               # el título va del lado contrario a la cabeza
    s += etiqueta('Mes Awards', 20 if izq else W - 20, 34, 20, PAPEL, TINTA, -2 if izq else 2, anc='start' if izq else 'end', letra='Cartel')
    s += etiqueta(('%s %s' % (m, a)).strip(), 20 if izq else W - 20, 62, 15, MAGENTA, '#fff', -2 if izq else 2, anc='start' if izq else 'end')
    if sv:
        s += escudo(sv, *pose.get('esc', (W - 56 if izq else 56, 300)), 66, 8 if izq else -8)
    solo = not otros                                        # sin otros premios, el nombre crece y ocupa ese lugar
    s += etiqueta(p['titulo'], 24, 462 if solo else 444, 22 if solo else 18, MAGENTA if som != MAGENTA else VERDE, '#fff' if som != MAGENTA else TINTA, -1.5)
    s += letrero(p['n'], 24, 550 if solo else 498, W - 48, 122 if solo else 74, fs=124 if solo else 88, sombra=som, anc='start', minimo=24)
    s += letrero(' · '.join(x for x in (p['dato'], g['nombre'] if sv else '') if x), 26, 636 if solo else 551, W - 52, 20 if solo else 18, fs=20 if solo else 17, sombra='', trazo=4, anc='start',
                 letra='Barlow', minimo=10, lineas=1, mayus=False)
    s += fila_boletos(otros, sv, 574, 74, col if sv else MAGENTA)
    s += ul(20 if not izq else W - 20 - 50, 16, 50)
    return hoja(s)


def portada_a(gs, mes):
    """La primera lámina: el dragón con la copa y los escudos de los servidores que premian."""
    m, a = nombre_mes(mes)
    svs = [g['sv'] for g in gs if g['sv']]
    dr = DD.Dragon([(560, 372, 26), (500, 420, 34), (410, 420, 41), (330, 366, 45), (330, 282, 46), (404, 226, 47), (472, 158, 48), (440, 78, 48),
                    (346, 58, 48), (276, 92, 48), (238, 150, 46)], trazo=11)
    cola = DD.Dragon([(-30, 396, 48), (70, 424, 40), (160, 396, 32), (226, 352, 22), (252, 296, 5)][::-1], trazo=11)
    s = fondo_puntos('', MAGENTA, x=.5, oscuro=300)
    s += cola.cuerpo(1) + dr.cuerpo(-1) + DD.cabeza(270, 106, .62, -1, 4) + DD.copa(112, 262, -10, .86) + GRANO
    s += ul(20, 18, 58)
    s += letrero('Mes', 26, 438, 226, 78, fs=100, anc='start', minimo=40) + letrero('Awards', 26, 518, W - 52, 80, fs=104, anc='start', minimo=40)
    s += etiqueta(('%s %s' % (m, a)).strip(), W - 26, 436, 26, ORO, TINTA, 2, anc='end', letra='Cartel', tope=230)
    n = len(svs)
    if n:
        d = min(50, (W - 60) / n - 7)
        paso = (W - 52 - d) / max(1, n - 1) if n > 5 else d + 12
        s += ''.join(escudo(x, 28 + d / 2 + j * paso, 604, d, (-7, 5, -4, 8)[j % 4]) for j, x in enumerate(svs[:10]))
        t = 'Los mejores de %s%d servidores. Desliza.' % ('la Liga y de ' if len(gs) > n else '', n)
    else:
        t = 'Los mejores de la temporada. Desliza.'
    s += letrero(t, 26, 652, W - 52, 17, fs=17, sombra='', trazo=4, anc='start', letra='Barlow', mayus=False, lineas=1)
    return hoja(s)


# ── MES AWARDS · B, el sobre ────────────────────────────────────────────────────────────
def mes_b(g, mes, i=0):
    """La tarjeta saliendo del sobre de la gala, en la escena de su servidor."""
    sv, ps = g['sv'], g['premios']
    p, otros = ps[0], ps[1:4]
    c = R.luz(K._sv_datos(sv)['color']) if sv else MAGENTA
    osc, mas = _mezcla(c, TINTA, .62), _mezcla(c, TINTA, .80)
    m, a = nombre_mes(mes)
    fondo = foto_fondo(escena(sv, ('vs', 'eventos')[i % 2]))
    defs = ('<linearGradient id="fa" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="%s" stop-opacity="0"/><stop offset=".62" stop-color="%s" '
            'stop-opacity=".9"/><stop offset="1" stop-color="%s"/></linearGradient><radialGradient id="ha" cx=".5" cy=".5" r=".5"><stop offset="0" '
            'stop-color="%s" stop-opacity=".95"/><stop offset=".45" stop-color="%s" stop-opacity=".4"/><stop offset="1" stop-color="%s" stop-opacity="0"/>'
            '</radialGradient><linearGradient id="so" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/>'
            '</linearGradient><linearGradient id="pl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".12" '
            'stop-color="#fff" stop-opacity="0"/></linearGradient><filter id="sb" x="-20%%" y="-20%%" width="140%%" height="140%%"><feGaussianBlur '
            'stdDeviation="9"/></filter><pattern id="fo" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="16" '
            'height="16" fill="%s"/><rect width="8" height="16" fill="%s"/></pattern>'
            % (TINTA, TINTA, TINTA, _mezcla(c, '#FFFFFF', .55), c, c, _mezcla(c, TINTA, .30), osc, mas, osc))
    s = '<image href="%s" x="%d" y="0" width="782" height="440" preserveAspectRatio="xMidYMid slice"/>' % (fondo, (W - 782) // 2)
    s += '<rect width="%d" height="%d" fill="url(#fa)"/>' % (W, H)
    s += '<ellipse cx="270" cy="230" rx="265" ry="250" fill="url(#ha)" style="mix-blend-mode:screen"/>'
    # el sobre por atrás: la solapa abierta con su forro
    s += '<path d="M12,440 V392 L232,176 Q270,142 308,176 L528,392 V440Z" fill="%s"/><path d="M12,392 L232,176 Q270,142 308,176 L528,392" fill="none" stroke="%s" stroke-width="1.6"/><path d="M40,440 V384 L238,190 Q270,162 302,190 L500,384 V440Z" fill="url(#fo)"/>' % (
        _mezcla(c, TINTA, .45), _mezcla(c, '#FFFFFF', .25))
    s += grupo(p['quien'], sv, 270, 214, 384, (-2, 2, 0)[i % 3], borde=0, sombra=(8, 14)) if p['quien'] else _emblema(p, sv, 270, 206, 330)
    # y por adelante: el bolsillo, sus dobleces y la sombra que le hace a la tarjeta
    bol = 'M12,362 Q12,355 21,357 L261,412 Q270,414 279,412 L519,357 Q528,355 528,362 V690 H12Z'
    s += '<path d="M12,362 L270,410 L528,362 V370 L270,420 L12,370Z" fill="#000" opacity=".85" filter="url(#sb)"/>'
    s += '<path d="%s" fill="url(#so)"/><path d="%s" fill="url(#pl)"/>' % (bol, bol)
    s += '<path d="M12,690 L226,452 M528,690 L314,452" stroke="%s" stroke-width="1.6" opacity=".45"/>' % TINTA
    s += '<path d="M16,358 L261,412 Q270,414 279,412 L524,358" fill="none" stroke="%s" stroke-width="2.4" opacity=".9"/>' % _mezcla(c, '#FFFFFF', .5)
    # el lacre: el escudo del servidor
    if sv:
        s += ('<g transform="translate(270 417)"><path d="%s" fill="%s"/><path d="%s" fill="%s" transform="translate(-1.5 -2) scale(.95)"/></g>'
              % (_lacre(35), _mezcla(c, TINTA, .75), _lacre(35), _mezcla(c, TINTA, .12))) + escudo(sv, 269, 415, 50, 0, borde=False)
    fem = p['cat'] in ('revelacion', 'batalla', 'crew', 'liga', 'promo', 'publicacion')
    s += letrero('Y %s %s es…' % ('la' if fem else 'el', p['titulo']), 270, 463, 420, 14, fs=16, sombra='', trazo=0, color=_mezcla(c, '#FFFFFF', .78),
                 letra='Barlow', minimo=10, lineas=1)
    solo = not otros
    s += letrero(p['n'], 270, 546 if solo else 507, 466, 118 if solo else 64, fs=112 if solo else 80, sombra=mas, trazo=0, color=PAPEL, minimo=24)
    s += letrero(p['dato'], 270, 634 if solo else 554, 420, 20 if solo else 16, fs=21 if solo else 17, sombra='', trazo=0, letra='Barlow', minimo=10, lineas=1, mayus=False) if p['dato'] else ''
    s += fila_boletos(otros, sv, 580, 76, c)
    # arriba, a los costados de la tarjeta
    s += ul(22, 20, 50) + letrero('Mes Awards', 22, 92, 112, 44, fs=25, sombra='', trazo=3, anc='start', minimo=14)
    s += letrero(m, W - 22, 34, 112, 22, fs=22, sombra='', trazo=3, anc='end', minimo=9, lineas=2)
    s += letrero(a, W - 22, 52, 90, 13, fs=14, sombra='', trazo=2.5, anc='end', letra='Barlow') if a else ''
    s += letrero(g['nombre'], W - 22, 88, 112, 44, fs=17, sombra='', trazo=3, anc='end', letra='Barlow', minimo=9.5, lineas=3)
    return hoja(s, defs)


def _lacre(r):
    """El borde irregular del lacre: siempre el mismo."""
    p = [(r * (1 + .07 * math.sin(k * 2.3) + .05 * math.cos(k * 3.7)), k * math.pi / 10) for k in range(20)]
    q = [(a * math.cos(b), a * math.sin(b)) for a, b in p]
    med = [((x + u) / 2, (y + v) / 2) for (x, y), (u, v) in zip(q, q[1:] + q[:1])]
    return 'M%.1f,%.1f' % med[-1] + ''.join(' Q%.1f,%.1f %.1f,%.1f' % (x, y, u, v) for (x, y), (u, v) in zip(q, med)) + 'Z'


def portada_b(gs, mes):
    """El sobre cerrado, con los lacres de los servidores que premian."""
    m, a = nombre_mes(mes)
    svs = [g['sv'] for g in gs if g['sv']]
    c = MAGENTA
    defs = ('<linearGradient id="so" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>'
            '<linearGradient id="s2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>'
            '<radialGradient id="ha" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="%s" stop-opacity=".6"/><stop offset="1" stop-color="%s" '
            'stop-opacity="0"/></radialGradient><filter id="sb" x="-20%%" y="-20%%" width="140%%" height="140%%"><feGaussianBlur stdDeviation="10"/></filter>'
            % (_mezcla(c, TINTA, .30), _mezcla(c, TINTA, .66), _mezcla(c, TINTA, .10), _mezcla(c, TINTA, .42), VERDE, VERDE))
    s = '<image href="%s" x="-320" y="0" width="1200" height="675" preserveAspectRatio="xMidYMid slice"/>' % foto_fondo(escena('fvs'))
    s += '<rect width="%d" height="%d" fill="%s" opacity=".45"/><ellipse cx="270" cy="350" rx="330" ry="300" fill="url(#ha)" style="mix-blend-mode:screen"/>' % (W, H, TINTA)
    s += '<g transform="rotate(-3 270 330)"><rect x="52" y="196" width="444" height="300" fill="#000" opacity=".7" filter="url(#sb)"/>'
    s += '<rect x="48" y="186" width="444" height="300" rx="6" fill="url(#so)"/><path d="M48,486 L250,330 M492,486 L290,330" stroke="%s" stroke-width="1.6" opacity=".5"/>' % TINTA
    s += '<path d="M48,192 Q48,186 56,186 H484 Q492,186 492,192 L286,362 Q270,374 254,362Z" fill="#000" opacity=".5" filter="url(#sb)"/>'
    s += '<path d="M48,190 Q48,186 54,186 H486 Q492,186 492,190 L286,354 Q270,366 254,354Z" fill="url(#s2)" stroke="%s" stroke-width="1.6"/>' % _mezcla(c, '#FFFFFF', .35)
    s += '<g transform="translate(270 350)"><path d="%s" fill="%s"/><path d="%s" fill="%s" transform="translate(-2 -2.5) scale(.95)"/></g></g>' % (
        _lacre(56), _mezcla(VERDE, TINTA, .6), _lacre(56), VERDE) + ul(233, 316, 74)
    s += letrero('Mes Awards', 270, 72, W - 60, 62, fs=74, minimo=40, sombra=VERDE)
    s += letrero(('%s %s' % (m, a)).strip(), 270, 126, W - 120, 26, fs=30, sombra='', trazo=4, color=PAPEL, minimo=14, lineas=1)
    n = len(svs)
    if n:
        d = min(54, (W - 50) / n - 8)
        paso = (W - 50 - d) / max(1, n - 1) if n > 5 else d + 14
        x0 = 25 + d / 2 if n > 5 else W / 2 - (n - 1) * paso / 2
        s += ''.join(escudo(x, x0 + j * paso, 562, d) for j, x in enumerate(svs[:10]))
    s += letrero('Ábrelo: los mejores de %s' % ('%s%d servidores' % ('la Liga y de ' if len(gs) > n else '', n) if n else 'la temporada'), 270, 628, W - 60, 22, fs=24, sombra='', trazo=4,
                 letra='Barlow', mayus=False, lineas=1)
    return hoja(s, defs)


# ── EL MURO ─────────────────────────────────────────────────────────────────────────────
TITULARES = (('Anoche', 'ganaron'), ('La noche', 'fue de'), ('Mandaron', 'anoche'), ('Se llevaron', 'la noche'))


def titular(M):
    """El titular de esa noche: con un solo campeón habla en singular; con varios se turna por fecha. Puro."""
    solos = len(M['evs']) == 1 and len(M['evs'][0]['quien']) == 1
    ops = (('Anoche', 'ganó'), ('La noche', 'fue de'), ('Mandó', 'anoche')) if solos else TITULARES
    return ops[dt.date.fromisoformat(M['dia']).toordinal() % len(ops)]


def fecha_larga(dia):
    d = dt.date.fromisoformat(dia)
    return '%s %d de %s' % (DIAS[d.weekday()], d.day, MESES[d.month - 1])


def _ladrillos(y0, color):
    """La pared: ladrillos sueltos dibujados, no una grilla (una grilla pareja se lee como una tabla)."""
    s, fila, y = '', 0, y0
    while y < H:
        x = -30 if fila % 2 else 0
        while x < W:
            k = int(hashlib.md5(('%d,%d' % (x, y)).encode()).hexdigest()[:4], 16) % 100
            if k < 34:
                s += '<rect x="%.1f" y="%.1f" width="56" height="21" rx="2.5" fill="%s"/>' % (x + 2, y + 2, _mezcla(color, '#FFFFFF' if k < 14 else TINTA, .10 if k < 14 else .22))
            if k < 48:
                s += '<path d="M%.1f,%.1f h%d v%d" fill="none" stroke="%s" stroke-width="2.4" stroke-linecap="round"/>' % (x + 2, y + 25, 40 + k % 18, -8 - k % 10, TINTA)
            x += 60
        y += 25
        fila += 1
    return s


def cartel(ev, x, y, w, h, giro, i):
    """Un campeón pegado en la pared. Alto: la tarjeta arriba y el nombre abajo. Ancho: la tarjeta a un costado."""
    s = K._sv_datos(ev['sv'])
    c = R.luz(s['color'])
    alto = h > w * 1.02
    o = '<g transform="translate(%.1f %.1f) rotate(%s)">' % (x + w / 2, y + h / 2, giro)
    o += '<g transform="translate(%.1f %.1f)"><path d="%s" fill="%s" transform="translate(5 6)"/>' % (-w / 2, -h / 2, _papel(w, h, i), TINTA)
    o += '<path d="%s" fill="%s" stroke="%s" stroke-width="3" stroke-linejoin="round"/>' % (_papel(w, h, i), PAPEL, TINTA)
    idc = 'k%d' % i
    if alto:
        ph = h * .66
        o += ('<clipPath id="%s"><rect x="8" y="8" width="%.1f" height="%.1f"/></clipPath><g clip-path="url(#%s)"><rect width="%.1f" height="%.1f" fill="%s"/>'
              '<image href="%s" width="%.1f" height="%.1f" preserveAspectRatio="xMidYMid slice" opacity=".9"/></g>'
              % (idc, w - 16, ph, idc, w, h, c, puntos(escena(ev['sv']), 270, 300, celda=12), w, ph + 8))
        o += grupo(ev['quien'], ev['sv'], w / 2, ph * .53, alto_para(len(ev['quien']), w + 6, ph * 1.02), (3, -3)[i % 2], borde=1.8, sombra=(3, 4))
        o += escudo(ev['sv'], w - 26, 26, 38, 8)
        r = h - ph - 8
        o += letrero(ev['n'], w / 2, ph + 8 + r * .40, w - 24, r * .56, fs=r * .62, color=TINTA, sombra='', trazo=0, minimo=15, ancho=118)
        o += letrero(ev['ev'], w / 2, ph + 8 + r * .82, w - 28, r * .20, fs=min(17, r * .2), color='#55525A', sombra='', trazo=0, letra='Barlow', minimo=8, lineas=1)
    elif h > 160:                                           # el del medio: la tarjeta se asoma sobre su franja y el nombre va entero abajo
        ph = h * .60
        o += ('<clipPath id="%s"><rect x="7" y="7" width="%.1f" height="%.1f"/></clipPath><g clip-path="url(#%s)"><rect width="%.1f" height="%.1f" fill="%s"/>'
              '<image href="%s" width="%.1f" height="%.1f" preserveAspectRatio="xMidYMid slice" opacity=".9"/></g><path d="M7,%.1f h%.1f" stroke="%s" stroke-width="3"/>'
              % (idc, w - 14, ph, idc, w, h, c, puntos(escena(ev['sv']), 270, 130, celda=12), w, ph + 8, ph + 7, w - 14, TINTA))
        n = len(ev['quien'])
        ca = alto_para(n, w * .60, h * .74)
        gw = ca * (.67 if n < 2 else 1.02 if n == 2 else 1.17)
        izq = i % 2 == 0                                    # la tarjeta se turna de lado
        o += grupo(ev['quien'], ev['sv'], 14 + gw / 2 if izq else w - 14 - gw / 2, ph + 5 - ca * .47, ca, (-3, 3)[i % 2], borde=1.7, sombra=(3, 4))
        x0, an = (gw + 24, w - gw - 38) if izq else (14, w - gw - 38)
        o += escudo(ev['sv'], x0 + an - 19 if izq else x0 + 19, 29, 34, 7 if izq else -7)
        o += letrero(ev['ev'], x0 + an if izq else x0, ph - 22, an, 46, fs=19, sombra='', trazo=3.6, anc='end' if izq else 'start', letra='Barlow', minimo=9, lineas=3)
        o += letrero(ev['n'], w / 2, ph + 7 + (h - ph - 9) * .49, w - 22, (h - ph) * .66, fs=(h - ph) * .66, color=TINTA, sombra='', trazo=0, minimo=15, ancho=118)
    else:
        n = len(ev['quien'])
        pw = min(w * (.44 if n < 2 else .5), h * (.62 if n < 2 else .74))
        o += ('<clipPath id="%s"><rect x="7" y="7" width="%.1f" height="%.1f"/></clipPath><g clip-path="url(#%s)"><rect width="%.1f" height="%.1f" fill="%s"/>'
              '<image href="%s" width="%.1f" height="%.1f" preserveAspectRatio="xMidYMid slice" opacity=".9"/></g>'
              % (idc, pw, h - 14, idc, w, h, c, puntos(escena(ev['sv']), 180, 200, celda=12), pw + 7, h))
        o += grupo(ev['quien'], ev['sv'], 7 + pw / 2, h * .48, alto_para(n, pw + 6, h * 1.02), (-3, 3)[i % 2], borde=1.5, sombra=(2, 3))
        tx, an = pw + 19, w - pw - 28
        o += escudo(ev['sv'], w - 21, 21, 28, 8)
        o += letrero(s['nombre'] if s['nombre'] != ev['ev'] else ev['sv'], tx, 21, an - 34, 15, fs=12.5, color=_mezcla(c, TINTA, .45), sombra='', trazo=0,
                     anc='start', letra='Barlow', minimo=7.5, lineas=1)
        o += letrero(ev['n'], tx, h * .53, an, h * .40, fs=h * .34, color=TINTA, sombra='', trazo=0, anc='start', minimo=12, ancho=114, lineas=3)
        o += letrero(ev['ev'], tx, h - 18, an, 20, fs=12.5, color='#55525A', sombra='', trazo=0, anc='start', letra='Barlow', minimo=7.5, lineas=2)
    # la cinta que lo sostiene
    o += '<g fill="%s" fill-opacity=".86" stroke="%s" stroke-width="1.6"><rect x="%.1f" y="-8" width="46" height="16" transform="rotate(-4 %.1f 0)"/></g>' % (
        ORO if i % 2 else VERDE, TINTA, w * .40, w * .5)
    return o + '</g></g>'


def _papel(w, h, i):
    """El borde de un papel arrancado, con semilla: sale igual cada vez."""
    import random
    r = random.Random(40 + i)
    q = [(x * w / 12.0, r.uniform(0, 1.6)) for x in range(13)] + [(w - r.uniform(0, 1.6), y * h / 10.0) for y in range(1, 10)]
    q += [(w - x * w / 14.0, h - r.uniform(0, 4.6)) for x in range(15)] + [(r.uniform(0, 1.6), h - y * h / 10.0) for y in range(1, 10)]
    return 'M' + ' L'.join('%.1f,%.1f' % p for p in q) + 'Z'


def _lugares(n):
    """Dónde va cada cartel en la pared, `(x, y, ancho, alto)`."""
    if n == 1:
        return [(24, 196, 296, 392)]
    if n == 2:
        return [(20, 196, 244, 382), (278, 204, 244, 382)]
    if n == 3:
        return [(18, 196, 246, 386), (276, 194, 248, 186), (276, 396, 248, 186)]
    if n == 4:
        return [(16, 196, 250, 186), (276, 200, 250, 186), (16, 396, 250, 186), (276, 400, 250, 186)]
    return [(16 + 260 * (i % 2), 192 + 131 * (i // 2) + 4 * (i % 2), 250, 122) for i in range(n)]


def _hechos(M, y, h, claro=True, ancho=True):
    """Los números de la noche, en una fila."""
    hs = M['hechos'][:3]
    gap = 16
    w = (W - (40 if ancho else 92) - gap * (len(hs) - 1)) / max(1, len(hs))
    s = ''
    for i, (a, b) in enumerate(hs):
        x = 20 + i * (w + gap)
        s += letrero(a, x, y + h * .30, w, h * .5, fs=h * .56, sombra='', trazo=0 if not claro else 4, color=(ORO, VERDE, '#fff')[i % 3], anc='start', minimo=14, lineas=1)
        s += letrero(b, x, y + h * .80, w, h * .36, fs=14.5, sombra='', trazo=0 if not claro else 3.4, anc='start', letra='Barlow', minimo=9, lineas=2, mayus=False)
    return s


def muro_a(M):
    """Los campeones de anoche pegados en la pared."""
    k = dt.date.fromisoformat(M['dia']).toordinal()
    evs = M['evs'][:MAX_MURO]
    pared = ('#4A2A78', '#1F4E79', '#6B1D45', '#17594F')[k % 4]
    y0 = 172
    s = '<rect width="%d" height="%d" fill="%s"/><image href="%s" width="%d" height="260"/>' % (
        W, H, ('#E7B622', '#E41373', '#FF6A2B')[k % 3], puntos(escena('urbf' if k % 2 else 'wof', 'vs'), W, 260, celda=13), W)
    d = DD.Dragon([(-40, 250, 30), (40, 186, 35), (120, 176, 38), (200, 214, 40), (290, 204, 41), (356, 140, 41), (404, 82, 40)], trazo=9)
    s += d.cuerpo(1)
    s += '<rect y="%d" width="%d" height="%d" fill="%s"/>%s' % (y0, W, H - y0, pared, _ladrillos(y0 + 14, pared))
    s += '<rect x="-4" y="%d" width="%d" height="15" fill="%s" stroke="%s" stroke-width="4"/>' % (y0 - 4, W + 8, _mezcla(pared, '#FFFFFF', .28), TINTA)
    s += DD.cabeza(402, 84, .50, 1, 26) + GRANO
    t = titular(M)
    s += letrero(t[0], 22, 50, 330, 50, fs=62, anc='start', sombra=VERDE, minimo=26, lineas=1)
    s += letrero(t[1], 22, 104, 330, 50, fs=62, anc='start', sombra=VERDE, minimo=26, lineas=1)
    s += etiqueta(fecha_larga(M['dia']), 24, 150, 17, MAGENTA, '#fff', -1.5)
    lug = _lugares(len(evs))
    for i, (ev, (x, y, w, h)) in enumerate(zip(evs, lug)):
        s += cartel(ev, x, y, w, h, (-1.6, 1.4, -1.0, 1.7, -1.3, 1.1)[i], i)
    s += '<linearGradient id="pi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s" stop-opacity="0"/><stop offset=".45" stop-color="%s" stop-opacity=".92"/></linearGradient><rect y="582" width="%d" height="93" fill="url(#pi)"/>' % (TINTA, TINTA, W)
    if len(evs) == 1:                                       # con uno solo, los números van al costado, en grande
        for i, (a, b) in enumerate(M['hechos'][:3]):
            y = 262 + i * 112
            s += ('<g transform="rotate(%s 430 %d)"><rect x="343" y="%d" width="180" height="92" fill="%s"/><rect x="338" y="%d" width="180" height="92" fill="%s" stroke="%s" '
                  'stroke-width="3"/>' % ((1.6, -1.4, 1.1)[i], y, y - 41, TINTA, y - 46, PAPEL, TINTA)
                  + letrero(a, 428, y - 14, 160, 38, fs=40, color=(MAGENTA, '#12806C', TINTA)[i], sombra='', trazo=0, minimo=16, lineas=1)
                  + letrero(b, 428, y + 25, 162, 28, fs=17, color=TINTA, sombra='', trazo=0, letra='Barlow', minimo=9.5, mayus=False) + '</g>')
        s += letrero('El ranking entero en %s' % WEB, 24, 640, 420, 18, fs=18, sombra='', trazo=4, anc='start', letra='Barlow', mayus=False, lineas=1)
    else:
        s += _hechos(M, 604, 58, ancho=False)
    s += _mas(M, evs) + ul(W - 64, 616, 46)
    return hoja(s)


def _mas(M, evs, y=588):
    n = len(M['evs']) - len(evs)
    return etiqueta('y %d más' % n, W - 20, y, 15, ORO, TINTA, 2, anc='end', pisa=True) if n > 0 else ''


def muro_b(M):
    """Una franja por evento, cada una en la escena de su servidor."""
    evs = M['evs'][:MAX_MURO]
    n = len(evs)
    y0, y1, sesgo = 0, 590, 16 if n < 5 else 9
    alto0 = 104                                             # lo que la primera franja da al titular
    paso = (y1 - y0 - alto0) / n
    k = dt.date.fromisoformat(M['dia']).toordinal()
    s = '<rect width="%d" height="%d" fill="%s"/>' % (W, H, TINTA)
    defs, enc = '', ''
    for i, ev in enumerate(evs):
        a = y0 if not i else y0 + alto0 + i * paso
        b = y0 + alto0 + (i + 1) * paso
        dd = 1 if i % 2 else -1                              # el sesgo se turna: la franja se abre hacia su tarjeta
        ia, da = (a, a) if not i else (a + dd * sesgo, a - dd * sesgo)
        ib, db = (b - dd * sesgo, b + dd * sesgo) if i < n - 1 else (b + 8, b - 8)
        pol = '0,%.1f %d,%.1f %d,%.1f 0,%.1f' % (ia, W, da, W, db, ib)
        sd = K._sv_datos(ev['sv'])
        c = R.luz(sd['color'])
        der = (i + k) % 2 == 0                               # la tarjeta a la derecha o a la izquierda, turnándose
        top, fin = min(ia, da), max(ib, db)
        hh = fin - top
        ww = max(W, hh * 16 / 9.0)
        defs += '<clipPath id="z%d"><polygon points="%s"/></clipPath><linearGradient id="g%d" x1="%d" x2="%d" y1="0" y2="0"><stop offset=".08" stop-color="%s" stop-opacity=".88"/><stop offset=".72" stop-color="%s" stop-opacity=".06"/></linearGradient>' % (
            i, pol, i, 0 if der else 1, 1 if der else 0, TINTA, TINTA)
        s += ('<g clip-path="url(#z%d)"><image href="%s" x="%.1f" y="%.1f" width="%.1f" height="%.1f" preserveAspectRatio="xMidYMid slice"/>'
              % (i, foto_fondo(escena(ev['sv'], 'vs')), (W - ww) / 2, top, ww, hh))
        if n > 1:
            s += '<rect y="%.1f" width="%d" height="%.1f" fill="url(#g%d)"/>' % (top, W, hh, i)
        s += '</g>'
        s += '<path d="M0,%.1f L%d,%.1f" stroke="%s" stroke-width="7"/><path d="M0,%.1f L%d,%.1f" stroke="%s" stroke-width="2.6"/>' % (ib, W, db, TINTA, ib, W, db, c)
        cy = (a + alto0 * (0 if i else 1) + b) / 2.0 if n > 1 else 0
        if n == 1:
            enc += '<radialGradient id="un" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="%s" stop-opacity=".55"/><stop offset="1" stop-color="%s" stop-opacity="0"/></radialGradient><ellipse cx="270" cy="290" rx="260" ry="250" fill="url(#un)" style="mix-blend-mode:screen"/>' % (c, c)
            enc += grupo(ev['quien'], ev['sv'], 270, 292, 372, (-3, 3)[k % 2], borde=0, sombra=(9, 14))
            enc += '<linearGradient id="ub" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s" stop-opacity="0"/><stop offset=".6" stop-color="%s" stop-opacity=".93"/></linearGradient><rect y="395" width="%d" height="200" fill="url(#ub)"/>' % (TINTA, TINTA, W)
            enc += letrero(ev['n'], 270, 512, W - 48, 78, fs=96, sombra=_mezcla(c, TINTA, .1), minimo=26)
            enc += letrero(' · '.join(x for x in (ev['ev'], sd['nombre'] if sd['nombre'] != ev['ev'] else '') if x), 270, 570, W - 60, 18, fs=18, sombra='', trazo=4, letra='Barlow', minimo=10, lineas=1)
            enc += escudo(ev['sv'], 430 if k % 2 else 110, 420, 62, 6)
            continue
        g = len(ev['quien'])
        ca = alto_para(g, W * .44, paso * (1.16 if n < 5 else 1.04))
        cw = ca * (.67 if g < 2 else 1.02 if g == 2 else 1.17)
        cx = W - 22 - cw / 2 if der else 22 + cw / 2
        enc += grupo(ev['quien'], ev['sv'], cx, cy, ca, 4 if der else -4, borde=0, sombra=(5, 8))
        d = min(44, paso * .31)
        tx0, tx1 = (22, W - cw - 40) if der else (cw + 40, W - 22)
        an = tx1 - tx0
        anc, x = ('start', tx0) if der else ('end', tx1)
        yy = cy - paso * .31
        enc += escudo(ev['sv'], tx0 + d / 2 if der else tx1 - d / 2, yy, d)
        enc += letrero(sd['nombre'], x + (d + 10) * (1 if der else -1), yy, an - d - 12, min(30, d), fs=min(19, paso * .16), sombra='', trazo=3.4, anc=anc, letra='Barlow',
                       color=_mezcla(c, '#FFFFFF', .45), minimo=8.5, lineas=2)
        enc += letrero(ev['n'], x, cy + paso * (.06 if n < 5 else .03), an, paso * .36, fs=min(66, paso * .42), sombra=_mezcla(c, TINTA, .1), anc=anc, minimo=15)
        enc += letrero(ev['ev'], x, cy + paso * (.345 if n < 5 else .305), an, max(12, paso * .12), fs=min(18, paso * .15), sombra='', trazo=3.4, anc=anc, letra='Barlow', minimo=8.5, lineas=1)
    s += '<linearGradient id="ar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s" stop-opacity=".92"/><stop offset=".62" stop-color="%s" stop-opacity=".7"/><stop offset="1" stop-color="%s" stop-opacity="0"/></linearGradient><rect width="%d" height="130" fill="url(#ar)"/>' % (TINTA, TINTA, TINTA, W)
    t = titular(M)
    s += enc
    s += letrero('%s %s' % t, 22, 40, W - 110, 40, fs=50, anc='start', sombra=MAGENTA, minimo=24, lineas=1)
    s += letrero('%s%s' % (fecha_larga(M['dia']), ' · %d eventos' % M['eventos'] if M['eventos'] > 1 else ''), 24, 78, W - 120, 16, fs=17, anc='start', sombra='', trazo=3.4,
                 letra='Barlow', lineas=1, color=PAPEL)
    s += '<rect y="600" width="%d" height="75" fill="%s"/>' % (W, TINTA)
    s += _hechos(M, 608, 56, claro=False) + _mas(M, evs, 610) + ul(W - 66, 16, 48)
    return hoja(s, defs)


# ── dibujar ─────────────────────────────────────────────────────────────────────────────
def laminas_mes(mes, dire='A', d=None, solo=None):
    """`[(clave, html)]` de un mes cerrado o de una gala: la portada y una por servidor, listas para un carrusel."""
    gs = datos_mes(mes, d)
    if not gs:
        return []
    por, una = (portada_a, mes_a) if dire == 'A' else (portada_b, mes_b)
    out = [('portada', por(gs, mes))] if not solo else []
    for i, g in enumerate(gs):
        if solo and g['sv'] not in solo:
            continue
        out.append(((g['sv'] or 'liga%d' % (i + 1)).lower(), una(g, mes, i)))
    return out


def laminas_muro(dia, dire='A', noches=None):
    M = datos_muro(dia, noches)
    return [('muro', (muro_a if dire == 'A' else muro_b)(M))] if M else []


def dibujar(laminas, carpeta, prefijo, tipo='png'):
    """`[(ruta, problemas)]`. Los JPG son los que pide Instagram; los PNG, para mirarlos."""
    from PIL import Image
    from playwright.sync_api import sync_playwright
    import navegador
    navegador.hace_falta()
    os.makedirs(carpeta, exist_ok=True)
    out = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
        from comun import candado as CANDADO   # la página que dibuja no abre nada más (comun/candado.py)
        CANDADO.pon(pg)
        for clave, htm in laminas:
            pg.set_content(htm, wait_until='load')
            pg.evaluate('Promise.all([document.fonts.load("900 40px Cartel"), document.fonts.load("700 40px Barlow"), document.fonts.ready]).then(() => true)')
            pg.wait_for_timeout(250)
            pg.evaluate(AJUSTAR)
            prob = pg.evaluate(MEDIR)
            im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
            if im.size != (1080, 1350):
                prob.append('mide %d×%d' % im.size)
            ruta = os.path.join(carpeta, '%s%s.%s' % (prefijo, '_' + clave if clave else '', tipo))
            im.save(ruta, **({'quality': 92, 'subsampling': 0, 'optimize': True} if tipo == 'jpg' else {}))
            out.append((ruta, prob))
        b.close()
    return out


def texto_mes(mes, d=None):
    """El texto de la publicación: los ganadores de verdad y qué ganaron. Nombra a todos los servidores, también a los que no
    entraron en las láminas. Los hashtags los pone el motor."""
    gs = datos_mes(mes, d, tope=99)
    if not gs:
        return ''
    m, a = nombre_mes(mes)
    ls = ['🏆 MES AWARDS · %s' % ('%s %s' % (m, a)).strip(), '']
    liga, svs = [p for g in gs if not g['sv'] for p in g['premios']], [g for g in gs if g['sv']]
    if liga:                                                # la gala: los cuatro primeros con nombre, y cuántos más hay
        ls += ['Lo mejor del freestyle de la Liga Global en toda la temporada:' if not a else 'Lo mejor del freestyle de la Liga Global este mes:', '']
        ls += ['🏆 %s: %s' % (p['titulo'], p['n']) for p in liga[:4]]
        ls += ['', 'Y %d premios más en las láminas. Desliza 👉' % (len(liga) - 4) if len(liga) > 4 else 'Desliza para verlos 👉', '']
    if svs:
        ls += ['Lo mejor del freestyle del mes en cada servidor de la Liga Global. El rapero del mes:', '']
        for g in svs:
            p = g['premios'][0]
            ls.append('🎤 %s: %s%s' % (g['nombre'], p['n'], '' if p['cat'] == 'rapero' else ' (%s)' % p['titulo'].lower()))
        ls += ['', 'Desliza para ver los demás premios de cada uno 👉', '']
    return '\n'.join(ls + ['Todos los ganadores en %s' % WEB])[:1950]


def texto_muro(dia, noches=None):
    M = datos_muro(dia, noches)
    if not M:
        return ''
    ls = ['🧱 %s %s · %s' % (titular(M) + (fecha_larga(dia),)), '']
    ls += ['🏆 %s · %s' % (x['n'], x['ev']) for x in M['evs']]
    return '\n'.join(ls + ['', 'El ranking entero en %s' % WEB])[:2100]


# ── en el ciclo ─────────────────────────────────────────────────────────────────────────
def leer_manifiesto(ruta=None):
    d = R._j(ruta or MANIFIESTO, {})
    return {'premios': dict(d.get('premios') or {}), 'noche': dict(d.get('noche') or {})}


def sello(datos):
    """La huella de lo que se ve: los datos, de qué tarjeta sale cada cara, el color y el nombre de cada servidor y el dibujo."""
    if 'dib' not in _C:
        h = hashlib.sha1()
        for f in (os.path.abspath(__file__), DD.__file__):
            with io.open(f, encoding='utf-8') as x:           # como texto: el fin de línea de Windows no es otro dibujo
                h.update(x.read().encode())
        _C['dib'] = h.hexdigest()[:12]
    import noche as NO
    inv = _C.setdefault('inv', R._j(os.path.join(BASE, 'datos', 'cartas_r2.json'), {}))
    gente, svs = set(), set()

    def ver(x):
        if isinstance(x, dict):
            svs.add(x.get('sv') or '')
            gente.update(q for q in x.get('quien') or [] if isinstance(q, str))
            for v in x.values():
                ver(v)
        elif isinstance(x, list):
            for v in x:
                ver(v)
    ver(datos)
    todo = [datos, _C['dib'], sorted([q, sorted((inv.get(NO.clave(q)) or {}).items())] for q in gente),
            [[s, K._sv_datos(s)['color'], K._sv_datos(s)['nombre']] for s in sorted(svs)]]
    return hashlib.sha1(json.dumps(todo, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


def ayer(ahora):
    """La noche que se publica hoy, o None mientras no terminó (3 AM ET, como el muro). Pura."""
    import muro as MU
    et = ahora.astimezone(MU._et())
    return None if et.hour < MU.NOCHE_TERMINA_H else (et.date() - dt.timedelta(days=1)).isoformat()


def premios_para(d, ahora):
    """`[(clave, cerrado)]` de los meses y las galas que cerraron hace `DIAS_PREMIOS` días o menos. Pura."""
    import mes_awards as MA
    out = []
    for grupo in ('galas', 'meses'):
        for k, x in sorted((d.get(grupo) or {}).items()):
            t = MA._de_iso(x.get('cerrado')) if x.get('cerrado') else None
            if t and dt.timedelta(0) <= ahora - t <= dt.timedelta(days=DIAS_PREMIOS):
                out.append((k, x['cerrado']))
    return out


def _tarea(M, que, k, datos, laminas, carpeta, subir, extra):
    """Dibuja y sube UNA pieza si cambió. `subir(ruta, clave)` da su dirección pública. True si cambió el manifiesto."""
    s = sello([datos, extra.get('texto') or ''])
    if (M[que].get(k) or {}).get('sello') == s:
        return False
    hechas = dibujar(laminas(), carpeta, k, 'jpg')
    todo = ['%s: %s' % (os.path.basename(r), p) for r, ps in hechas for p in ps]
    # 🔴 una lámina con un texto cortado o encima de otro no se publica: queda dicho y se mira a mano. Una letra chica sí sale (en el
    # ensayo con los números de octubre, UN dato de 26 premios dejaba a la gala entera sin publicar)
    mal = [p for p in todo if ': chico (' not in p]
    if todo and not mal:
        print('   ⚠️ %s sale con letra chica: %s' % (k, '; '.join(todo[:3])))
    urls = [] if mal else [subir(r, '%s%s/%s' % (R2_PREFIJO, 'mes' if que == 'premios' else que, os.path.basename(r))) for r, _p in hechas]
    M[que][k] = dict(extra, sello=s, laminas=urls, **({'mal': mal[:5]} if mal else {}))
    print('   %s %s de %s: %s' % ('⚠️' if mal else '📸', 'los MES AWARDS' if que == 'premios' else 'la portada', k,
                                  '%d lámina%s para Instagram' % (len(urls), '' if len(urls) == 1 else 's') if not mal else 'no sale, %s' % '; '.join(mal[:3])))
    return True


def al_manifiesto(M, que, ahora, carpeta, subir, d=None, noches=None, llaves=None):
    """Lo que toca de `que` ('premios' o 'noche'), dibujado y anotado en `M`. True si `M` cambió. Una pieza que falla no se lleva a
    las demás, y se intenta de nuevo en la corrida siguiente: su sello no se anota."""
    import mes_awards as MA
    cambio = False
    if que == 'premios':
        d = MA.leer() if d is None else d
        tareas = [(k, datos_mes(k, d), lambda k=k: laminas_mes(k, 'A', d), {'cerrado': c, 'texto': texto_mes(k, d)}) for k, c in premios_para(d, ahora)]
    else:
        dia = ayer(ahora)
        x = datos_muro(dia, noches, llaves) if dia else None
        tareas = [(dia, x, lambda: [('', muro_a(x))], {})] if x else []
        if dia and not x and M['noche'].pop(dia, None):     # esa noche se quedó sin ningún campeón que se pueda nombrar
            cambio = True
    for k, datos, laminas, extra in tareas:
        if not datos:
            continue
        try:
            cambio = _tarea(M, que, k, datos, laminas, carpeta, subir, extra) or cambio
        except Exception as x_:                          # noqa: BLE001
            print('   ⚠️ las imágenes de Instagram de %s: %s' % (k, str(x_)[:90]))
    # las de hace `DIAS_R2` días se van del manifiesto con sus archivos
    corte = (ahora - dt.timedelta(days=DIAS_R2)).strftime('%Y-%m-%d')
    for k in [k for k, v in M[que].items() if (v.get('cerrado') or k)[:10] < corte]:
        M[que].pop(k)
        cambio = True
    return cambio


def viejas(objetos, ahora):
    """Las claves de `[(clave, subida)]` que ya se pueden borrar: de `R2_PREFIJO` y con más de `DIAS_R2` días. Una fecha que no se
    entiende, o una clave de otra carpeta, no se toca. Pura."""
    import mes_awards as MA
    out = []
    for k, t in objetos:
        t = MA._de_iso(t) if t else None
        if k.startswith(R2_PREFIJO) and t and ahora - t > dt.timedelta(days=DIAS_R2):
            out.append(k)
    return out


def _limpiar(SC, s, ahora):
    """🧹 Borra de R2 lo viejo de `ig/premios/`. Sólo cuando se subió algo: a lo sumo un par de veces por día."""
    j = s.get('%s/objects' % SC.API, params={'prefix': R2_PREFIJO, 'per_page': 1000}, timeout=60).json()
    van = viejas([(o['key'], o.get('last_modified') or o.get('uploaded') or '') for o in j.get('result') or []], ahora)
    n = sum(SC._ok(s.delete('%s/objects/%s' % (SC.API, k), timeout=60), 'borrar') is not None for k in van)
    if n:
        print('   📸 %d láminas viejas de Instagram, fuera de R2' % n)


def correr_ciclo(que):
    """El paso del ciclo. Nunca lo frena: lo que no salga se intenta en la corrida siguiente."""
    import tempfile
    import subir_cartas as SC
    ahora = dt.datetime.now(dt.timezone.utc)
    M, S = leer_manifiesto(), {}

    def subir(ruta, clave):
        s = S.setdefault('s', SC.sesion())
        with open(ruta, 'rb') as f:
            b = f.read()
        if SC._ok(s.put('%s/objects/%s' % (SC.API, clave), data=b, headers={'Content-Type': 'image/jpeg'}, timeout=120), clave) is None:
            raise RuntimeError('R2 no guardó una lámina')
        return '%s/%s?v=%s' % (SC.PUBLICA, clave, hashlib.sha1(b).hexdigest()[:8])
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        if al_manifiesto(M, que, ahora, tmp, subir):
            _escribir(M, MANIFIESTO)
    if S:
        try:
            _limpiar(SC, S['s'], ahora)
        except Exception as x:                           # noqa: BLE001
            print('   ⚠️ lo viejo de Instagram quedó en R2: %s' % str(x)[:80])
    return 0


def _escribir(M, ruta):
    with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(dict({'_leeme': 'Las láminas de Instagram ya subidas a R2 (`ig/premios/`): los MES AWARDS que cerraron y la portada de cada noche. '
                                  'Lo escribe bot/ig_premios.py en el ciclo y lo lee el motor. Sin `laminas` (o con `mal`) no se publica.'}, **M),
                  f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')


def ensayo(carpeta, claves):
    """🎭 Lo del ciclo a una carpeta, con las direcciones que tendría: ni sube, ni toca `datos/`, ni mira cuándo cerró."""
    import subir_cartas as SC
    import mes_awards as MA
    os.makedirs(carpeta, exist_ok=True)
    M = {'premios': {}, 'noche': {}}
    subir = lambda ruta, clave: '%s/%s' % (SC.PUBLICA, clave)  # noqa: E731
    for k in claves:
        if len(k) == 10:                                  # una noche: como si fuera el día siguiente a las 6 PM
            al_manifiesto(M, 'noche', MA.en_et(k[:7], int(k[8:]), 18) + dt.timedelta(days=1), carpeta, subir)
        else:
            d = MA.leer()
            c = ((d.get('galas') or {}).get(k) or (d.get('meses') or {}).get(k) or {}).get('cerrado')
            if c:
                al_manifiesto(M, 'premios', MA._de_iso(c), carpeta, subir, d)
    _escribir(M, os.path.join(carpeta, 'ig_premios.json'))
    return 1 if any(v.get('mal') for q in M.values() for v in q.values()) else 0


# ── los peores casos ────────────────────────────────────────────────────────────────────
#: 🧪 nombres inventados a propósito: así una prueba no pone a nadie de verdad en un caso feo
LARGO, LARGA = 'Maximiliano de la Santísima Trinidad', 'Supercalifragilisticoespialidoso'
_P = lambda cat, tit, quien, dato='', n=None: {'cat': cat, 'titulo': tit, 'n': n or junta(quien), 'quien': quien, 'dato': dato, 'cc': '', 'sv': '', 'pts': 0}  # noqa: E731
PEOR_MES = {
    'nombre_largo': {'sv': 'FDS', 'nombre': 'Freestyle Discord Series', 'premios': [
        _P('rapero', 'Rapero del mes', [LARGO], '12 títulos en 38 eventos'), _P('revelacion', 'Revelación del mes', [LARGA], '148.250 puntos en 19 eventos'),
        _P('batalla', 'Batalla del mes', [LARGA, LARGO], '12.386 vistas', '%s VS %s' % (LARGA, LARGO)), _P('staff', 'Staff del mes', ['X'], '31 fechas de staff')]},
    'sin_icono_sin_foto': {'sv': 'XYZ', 'nombre': 'Servidor Sin Ícono', 'premios': [
        _P('rapero', 'Rapero del mes', ['Sin Foto'], '1 título en 1 evento')]},
}
PEOR_MURO = {'sin_icono_y_equipos': {'dia': '2026-12-26', 'eventos': 7, 'evs': [
    {'sv': 'XYZ', 'quien': [LARGO], 'n': LARGO, 'ev': 'Regional clasificatorio internacional de los pueblos unidos'},
    {'sv': 'FFA', 'quien': [LARGA, 'Dos', 'Tres', 'Cuatro', 'Cinco'], 'n': junta([LARGA, 'Dos', 'Tres', 'Cuatro', 'Cinco']), 'ev': 'Copa por equipos'},
    {'sv': 'FVS', 'quien': ['Uno', 'Dos'], 'n': 'Uno y Dos', 'ev': 'Duplas'}, {'sv': 'FRZ', 'quien': ['Sin Foto'], 'n': 'Sin Foto', 'ev': 'Freestyle Zone'},
    {'sv': 'URBF', 'quien': ['X'], 'n': 'X', 'ev': 'Y'}, {'sv': 'SGR', 'quien': [LARGA], 'n': LARGA, 'ev': 'Noche larga'},
    {'sv': 'CH', 'quien': ['Uno'], 'n': 'Uno', 'ev': 'La que no entra'}],
    'hechos': [('1.204', 'compitieron'), ('+116.125', '%s, quien más sumó' % LARGA), ('#13', '%s venía del #1.097' % LARGO)]},
    'uno_solo': {'dia': '2026-12-27', 'eventos': 1, 'evs': [{'sv': 'XYZ', 'quien': [LARGA], 'n': LARGA, 'ev': 'Servidor Sin Ícono'}],
                 'hechos': [('8', 'compitieron')]}}


def _self_check():
    mal = 0

    def ok(c, que):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('✅' if c else '❌', que))
    ok(visible('TøKīØ🦠🧠') == 'TøKīØ' and visible('> Force 🇲🇽') == 'Force' and visible('dante') == 'dante' and visible('🐍') == '🐍',
       'el nombre va sin emojis ni banderas, y su letra no se toca')
    ok(not es_persona('Ganador semifinal 1') and not es_persona('CUARTOS•••') and es_persona('Ganador') and es_persona('La Final Boss')
       and es_persona('X') and not es_persona('Put0'), 'un puesto de la llave sin completar no es un campeón, y un insulto no sale')
    ok(evento_visible('- RED BULL PERÚ -') == 'RED BULL PERÚ' and evento_visible('(sin titulo)', 'Dimensión') == 'Dimensión'
       and evento_visible('dragon fire SHONEN VERSE fire dragon') == 'SHONEN VERSE' and evento_visible('FACTS O NO FACTS') == 'FACTS O NO FACTS'
       and evento_visible('19 CUP X GDF DDF VOL. 1') == '19 CUP X GDF DDF VOL. 1', 'el evento va sin guiones, y sin título dice su servidor')
    ok(junta(['A']) == 'A' and junta(['A', 'B']) == 'A y B' and junta(['A', 'B', 'C']) == 'A, B y C' and junta(list('ABCDE')) == 'A, B y 3 más', 'los nombres, juntos')
    ok(dato_de('rapero', {'oro': 10, 'ev': 14}) == '10 títulos en 14 eventos' and dato_de('rapero', {'oro': 1, 'ev': 1}) == '1 título en 1 evento'
       and dato_de('revelacion', {'pts': 48250, 'oro': 0, 'ev': 9}) == '48.250 puntos en 9 eventos'
       and dato_de('constante', {'d': '23 podios · 🥇17 🥈5 🥉1'}) == '23 podios' and dato_de('villano', {'d': 'al azar entre los que compitieron'}) == ''
       and dato_de('crew', {'d': '896.878 pts · 8 jugaron'}) == '896.878 pts · 8 compitieron'
       and dato_de('staff', {'d': '5 fechas de staff'}) == '5 fechas de staff', 'el número de cada premio sale de su fila')
    f = lambda op, **k: dict({'op': op, 'n': op, 'pts': 100, 'oro': 1, 'ev': 2}, **k)                         # noqa: E731
    d = {'meses': {'2026-11': {'cerrado': '2026-12-04T23:00:00Z', 'cats': {}, 'sv': {
        'FFA': {'cats': {'rapero': {'nom': [f('Ana', pts=900), f('Bea')], 'gana': 'Ana', 'tambien': ['Bea']},
                         'batalla': {'nom': [f('v1', n='un título', gente=['Ana', 'Cris'], vistas=386)], 'gana': 'v1'},
                         'staff': {'nom': [f('Eva', d='3 fechas de staff', quien=['Eva'])], 'gana': 'Eva'}}},
        'DDF': {'cats': {'rapero': {'nom': [f('Dani', pts=5000)], 'gana': 'Dani'}, 'revelacion': {'nom': [], 'gana': ''}}}}},
        '2026-12': {'cats': {}, 'sv': {'FFA': {'cats': {'rapero': {'nom': [f('Ana')], 'gana': 'Ana'}}}}}}, 'galas': {}}
    gs = datos_mes('2026-11', d)
    ok([g['sv'] for g in gs] == ['DDF', 'FFA'] and [p['cat'] for p in gs[0]['premios']] == ['rapero'], 'una lámina por servidor, y sin ganador no hay premio')
    ok(gs[1]['premios'][0]['quien'] == ['Ana', 'Bea'] and gs[1]['premios'][0]['n'] == 'Ana y Bea', 'dos ganadores del mismo premio van juntos')
    ok(next(p for p in gs[1]['premios'] if p['cat'] == 'batalla')['n'] == 'Ana VS Cris', 'la batalla dice sus dos nombres, no el título del video')
    ok(datos_mes('2026-12', d) == [] and laminas_mes('2026-12', 'A', d) == [], 'un mes sin cerrar no da ninguna lámina')
    cats = [c for c, _n, _x in __import__('mes_awards').TODAS]
    G = {'meses': {}, 'galas': {'t1': {'cerrado': '2027-01-10T23:00:00Z', 'cats': {c: {'nom': [f('Ana', d='algo', quien=['Ana'])], 'gana': 'Ana'} for c in cats}}}}
    gg = datos_mes('t1', G)
    ok(sum(len(g['premios']) for g in gg) == len(cats) and len(gg) + 1 <= MAX_LAMINAS and 'de la temporada' in gg[0]['premios'][0]['titulo'],
       'la gala entera entra en un carrusel (%d premios, %d láminas con la portada)' % (len(cats), len(gg) + 1))
    n = {'2026-12-14': {'part': 47, 'eventos': 2, 'campeones': [{'ev': 'CUADRO', 'sv': 'WOF', 'quien': [['Ganador semifinal 1', '']]},
                                                               {'ev': '(sin titulo)', 'sv': 'DDF', 'quien': [['Soulb', 'soulb']]}],
                        'suman': [{'n': 'CUARTOS•••', 'pts': 9}, {'n': 'CJ', 'pts': 10000}], 'suben': []},
         '2026-12-15': {'part': 3, 'eventos': 1, 'campeones': [{'ev': 'X', 'sv': 'DW', 'quien': [['Ganador final', '']]}]}}
    M = datos_muro('2026-12-14', n)
    ok(len(M['evs']) == 1 and M['evs'][0]['n'] == 'Soulb' and M['evs'][0]['ev'] == K._sv_datos('DDF')['nombre'] and M['hechos'] == [
        ('47', 'compitieron'), ('+10.000', 'CJ, quien más sumó')], 'el muro no publica como campeón a quien no es nadie')
    ok(datos_muro('2026-12-15', n) is None and datos_muro('2026-01-01', n) is None and laminas_muro('2026-12-15', 'B', n) == [], 'sin campeón no hay imagen del muro')
    ok(titular(M)[1] in ('ganó', 'fue de', 'anoche') and len({titular({'dia': '2026-12-%02d' % x, 'evs': [M['evs'][0]] * 2}) for x in range(1, 5)}) == 4,
       'el titular se turna por fecha y con uno solo habla en singular')
    ok(all(len(_lugares(x)) == x and all(a >= 0 and a + c <= W for a, _b, c, _d in _lugares(x)) for x in range(1, MAX_MURO + 1)), 'los carteles entran en la pared, de 1 a 6')
    svs = R._j(os.path.join(BASE, 'datos', 'servidores.json'), {}).get('servidores') or {}
    ok(all(os.path.exists(escena(x)) for x in list(svs) + ['', 'XYZ']), 'todo servidor tiene escena, también uno que no exista')
    ok(all(_dist(color_fondo(x), VERDE) > 70 and _dist(color_sombra(color_fondo(x)), color_fondo(x)) > 70 for x in svs), 'el dragón y la sombra se separan del fondo en todos los servidores')
    fuente = io.open(os.path.abspath(__file__), encoding='utf-8').read()
    ok('colores_sv_marca' in fuente and not re.search(r"'(FFA|DDF|SR)'\s*:\s*'#", fuente), 'ningún color de servidor está escrito acá')
    tx = texto_mes('2026-11', d) + texto_muro('2026-12-14', n)
    ok('jug' not in tx.lower() and '—' not in tx and '–' not in tx and 'Soulb' in tx, 'el texto: sin «jugar» y sin rayas largas')
    ok(tx.startswith('🏆 MES AWARDS · NOVIEMBRE 2026') and '🎤 FFA' not in texto_mes('2026-12', d) and '%s: Ana y Bea' % K._sv_datos('FFA')['nombre'] in tx
       and texto_mes('2026-12', d) == '', 'el texto dice qué ganó cada uno, y un mes sin cerrar no tiene texto')
    tg = texto_mes('t1', G)
    ok('Y %d premios más' % (len(cats) - 4) in tg and tg.count('🏆') == 5 and len(tg) < 1950 and 'jug' not in tg.lower(), 'el de la gala, corto')
    vac = {'meses': {'2026-11': {'cerrado': 'x', 'cats': {}, 'sv': {'FFA': {'cats': {'rapero': {'nom': [f('Put0')], 'gana': 'Put0'}}}}}}}
    ok(datos_mes('2026-11', vac) == [] and texto_mes('2026-11', vac) == '', 'un servidor sin ningún nombre que se pueda decir no da lámina')
    # la noche, con la llave de hoy
    LL = {'795': {'dia': '2026-12-14', 'nombre': 'CUADRO', 'sv': 'WOF', 'participantes': 8, 'tabla': [['Adriagner', 'Campeón', 5000], ['Ganador batalla 4', 'Subcampeón', 9000]]},
          '796': {'dia': '2026-12-14', 'nombre': 'OTRA', 'sv': 'FFA', 'participantes': 20, 'tabla': [['Ganador batalla 4', 'Campeón', 1]]},
          '797': {'dia': '2026-12-15', 'nombre': 'DESPUÉS', 'sv': 'DDF', 'tabla': [['Otro', 'Campeón', 1]]}}
    n['2026-12-14']['campeones'][0]['ll'] = 795
    M2 = datos_muro('2026-12-14', n, LL)
    ok([x['n'] for x in M2['evs']] == ['Adriagner'] and M2['eventos'] == 2 and M2['hechos'][0][0] == '28' and M2['hechos'][1] == ('+5.000', 'Adriagner, quien más sumó'),
       'la portada: el campeón que hoy tiene la llave, los eventos de ese día, y un lugar sin llenar se saltea')
    # el ciclo, sin navegador ni red
    et = lambda s: dt.datetime.fromisoformat(s + '-05:00')                                                   # noqa: E731
    ok(ayer(et('2026-12-26T02:30')) is None and ayer(et('2026-12-26T18:00')) == '2026-12-25', 'la noche se dibuja cuando terminó')
    ok(premios_para(d, et('2026-12-04T18:30')) == [('2026-11', '2026-12-04T23:00:00Z')] and premios_para(d, et('2026-12-04T17:59')) == []
       and premios_para(d, et('2026-12-20T18:30')) == [] and premios_para(d, et('2027-01-01T18:30')) == [], 'los premios, sólo al cerrar: ni el día 1, ni los de hace semanas')
    ok([k for k, _c in premios_para(dict(d, galas=G['galas'], meses={'2026-12': {'cerrado': '2027-01-10T23:05:00Z'}}), et('2027-01-10T18:30'))] == ['t1', '2026-12'],
       'el 10 de enero cierran la gala y los de diciembre')
    global dibujar
    veces, de_verdad = [], dibujar
    try:
        dibujar = lambda ls, c, p, t='png': veces.append(p) or [(os.path.join(c, '%s%s.jpg' % (p, '_' + k if k else '')), ['se pisan'] if p == 'malo' else []) for k, _h in ls]  # noqa: E731
        mf = {'premios': {}, 'noche': {}}
        va = lambda: al_manifiesto(mf, 'noche', et('2026-12-15T18:00'), 'x', lambda r, k: 'U/' + k, noches=n, llaves=LL)   # noqa: E731
        a = va()
        b = va()
        LL['796']['tabla'][0][0] = 'Zafeyn'
        c = va()
        ok(a and not b and c and veces == ['2026-12-14'] * 2 and mf['noche']['2026-12-14']['laminas'] == ['U/ig/premios/noche/2026-12-14.jpg'],
           'sin cambios no se abre el navegador; con otro campeón, se pisa la misma lámina')
        ok(al_manifiesto(mf, 'premios', et('2026-12-04T18:30'), 'x', lambda r, k: 'U/' + k, d=d) and mf['premios']['2026-11']['cerrado'] == '2026-12-04T23:00:00Z'
           and [u.split('/')[-1] for u in mf['premios']['2026-11']['laminas']] == ['2026-11_portada.jpg', '2026-11_ddf.jpg', '2026-11_ffa.jpg'], 'los premios, con la portada primero')
        x = {'premios': {}, 'noche': {}}
        _tarea(x, 'noche', 'malo', [], lambda: [('', '')], 'x', lambda r, k: 1 / 0, {})
        ok(x['noche']['malo']['laminas'] == [] and x['noche']['malo']['mal'], 'una lámina que no pasa la medida no se sube')
        dibujar = lambda ls, c, p, t='png': [(os.path.join(c, 'z.jpg'), ['chico (6.2): 39 puntos'])]          # noqa: E731
        _tarea(x, 'noche', 'chica', [], lambda: [('', '')], 'x', lambda r, k: 'U', {})
        ok(x['noche']['chica']['laminas'] == ['U'], 'una letra chica no deja sin publicar a todos')
        roto = {'premios': {}, 'noche': {}}
        ok(not al_manifiesto(roto, 'noche', et('2026-12-15T18:00'), 'x', lambda r, k: 1 / 0, noches=n, llaves=LL) and roto['noche'] == {}, 'si R2 falla no se anota, y se reintenta')
        ok(al_manifiesto(mf, 'noche', et('2027-01-05T18:00'), 'x', None, noches={}, llaves={}) and mf['noche'] == {}, 'a los %d días sale del manifiesto' % DIAS_R2)
    finally:
        dibujar = de_verdad
    ok(viejas([('ig/premios/noche/a.jpg', '2026-12-01T00:00:00Z'), ('ig/premios/noche/b.jpg', '2026-12-25T00:00:00Z'), ('ig/noche/c.jpg', '2026-01-01T00:00:00Z'),
               ('ig/premios/noche/d.jpg', '')], et('2026-12-26T18:00')) == ['ig/premios/noche/a.jpg'], 'de R2 se borra sólo lo viejo de ig/premios/')
    print('   %s' % ('todo bien' if not mal else '%d mal' % mal))
    return 1 if mal else 0


def main():
    arg = lambda k, x=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv and sys.argv.index(k) + 1 < len(sys.argv) else x   # noqa: E731
    if '--auto' in sys.argv:
        return _self_check()
    if arg('--ciclo') in ('premios', 'noche'):
        return correr_ciclo(arg('--ciclo'))
    if arg('--ensayo'):
        return ensayo(arg('--ensayo'), sys.argv[sys.argv.index('--ensayo') + 2:])
    dirs = [arg('--dir')] if arg('--dir') else ['A', 'B']
    carpeta, solo = arg('--salida', CACHE), arg('--sv')
    hechas = []
    for x in dirs:
        ls, pre = [], ''
        if arg('--mes') or arg('--gala'):
            m = arg('--mes') or arg('--gala')
            ls, pre = laminas_mes(m, x, solo=solo.upper().split(',') if solo else None), 'mes_%s' % x
        elif arg('--muro'):
            ls, pre = [('', h) for _c, h in laminas_muro(arg('--muro'), x)], 'muro_%s' % x
        elif '--peor' in sys.argv:
            ls = [('mes_%s_%s' % (x, k), (mes_a if x == 'A' else mes_b)(g, '2026-11', i)) for i, (k, g) in enumerate(PEOR_MES.items())]
            ls += [('muro_%s_%s' % (x, k), (muro_a if x == 'A' else muro_b)(M)) for k, M in PEOR_MURO.items()]
            pre = 'peor'
        else:
            print(__doc__.split('\n\n')[1])
            return 0
        if ls:
            hechas += dibujar(ls, carpeta, pre, 'jpg' if '--jpg' in sys.argv else 'png')
    for ruta, prob in hechas:
        print('   %s %s%s' % ('⚠️' if prob else '✅', os.path.basename(ruta), ': ' + '; '.join(prob) if prob else ''))
    if not hechas:
        print('   nada para dibujar: ese mes no cerró o esa noche no tuvo campeones')
    return 1 if any(p for _r, p in hechas) else 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except AttributeError:
        pass
    sys.exit(main())
