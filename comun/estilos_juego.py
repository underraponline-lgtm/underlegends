# -*- coding: utf-8 -*-
"""🎭 LOS ESTILOS DE JUEGO: el catálogo, de quién es cada uno y cómo se dibujan en LAS CUATRO cartas.

Dlx, 16/11/2026: *«Realmente es complicado detectar cuales son los mejores eventos de cada servidor, por eso…
mi idea era implementar los playstyles a la competitiva»* y *«la idea de los playstyles es reemplazar los eventos
del competitivo»*. O sea que la columna izquierda de la Competitiva dejó de ser los eventos y pasó a ser **hasta tres
estilos**, con estas reglas, todas suyas o decididas con su «como tú decidas» del mismo día:

  · **18 estilos en tres familias**: ATAQUE (rombo), FOCO —el medio campo— (círculo) y CABEZA (escudo). «Cazaflá» se
    queda; Técnicas y Estructuras van separadas. El research está en `reports/Estilos de juego del freestyle.md`
    del repo privado.
  · **Tres lugares, que se abren con eventos y se eligen los tres** (Dlx, 28/11/2026: «que se desbloquee por cantidad
    de eventos, o sea experiencia»): el 1.º a los 10 —con la carta Competitiva—, el 2.º a los 20 y el 3.º a los 40, de
    toda la carrera; un cambio por temporada en cada uno. Las reglas y los umbrales viven en `bot/juegos.py`
    (`LUGAR_EVENTOS`), que deja en `datos/estilos.json` sólo los lugares abiertos.
  · **Niveles del 0 al 3**, del ESTILO: 0 elegido sin nada más · 1 jugaste un evento de ese estilo · y el podio en uno
    de sus eventos sube uno. Se acumulan de una temporada a la otra.
  · **Nunca toca el Score**: el número de cada carta mide lo que esa carta mide.

🃏 EN LAS CUATRO CARTAS DESDE EL 22/12/2026 (Dlx, a la maqueta: la opción A). El ÍCONO y la FORMA de la familia son los
mismos en las cuatro —así un estilo se reconoce venga de donde venga— y **cada carta pone su acabado**, el que ya usa:

  | carta       | adentro                                             | borde                            | dónde            |
  |-------------|-----------------------------------------------------|----------------------------------|------------------|
  | Temporada   | su degradé, con las rayas del fondo                 | plateado, como el marco          | borde DERECHO    |
  | Competitiva | oscuro (en el 3, el color del rango)                | el metal del marco de ese rango  | línea del marco  |
  | Servidor    | un pedazo del fondo REAL de la carta de ese servidor | el color del servidor           | borde izquierdo  |
  | País        | la bandera                                          | el color del rango               | borde DERECHO    |

  · En la de País van a la derecha porque a la izquierda está la columna (la gema, el escudo, los trofeos), y centradas
    en el alto de la foto.
  · ➡️ EN LA TEMPORADA TAMBIÉN VAN A LA DERECHA (Dlx, 25/12/2026: «poner los playstyles… en la derecha, para que no
    choque con los logotipos de la bandera, crew, etc., que están al lado izquierdo»). Medido antes de moverlas: no se
    PISABAN (0 px² de tinta en común), se AMONTONABAN: quedaban a 14 px del escudo del servidor y del logo de la crew
    (de 17 a 29 de tinta a tinta), a su misma altura, como una segunda columna. A la derecha lo más cercano es el
    nombre, a lo mismo que antes (está centrado), y la letra del rango queda a 75 px o más. Alturas, tamaño, orden y
    colores, los mismos; la foto se agranda 30 px a la derecha en vez de a la izquierda (`SALE`).
    ⚠️ x=299,6 Y NO 299: ES EL ESPEJO DE LO PINTADO, NO DE LA CUENTA. Chromium apoya el SVG en px enteros: con x=1 la
    caja caía en -26,6, se pintaba en -27 y la insignia quedaba 0,4 px más afuera de lo que dice la cuenta (el rombo
    asomaba 22,0 y entraba 23,0). Con 299 pasaba lo mismo hacia el otro lado (asomaba 21, entraba 24); con 299,6 la
    caja cae justa en 272 y se pinta donde dice: asoma 22,0 y entra 23,0, igual que antes.
    ⚠️ Va con `ANCHA.temporada` de `web/src/ancha.js` (`bot/ancha.py` lo comprueba): si una se cambia sin la otra, la
    página y las imágenes armadas ponen la carta corrida 30 px.
  · **Los niveles se leen igual en las cuatro**: 0 borde punteado · 1 borde entero · 2 un aro por dentro · 3 encendida,
    con el aro blanco. Sin números.
  · 🔁 LOS AROS VAN HACIA ADENTRO. Hasta el 22/12 iban hacia afuera y el tamaño salía del peor caso (tres en nivel 3):
    la insignia de todos era chica para que cupieran los aros de nadie. Hacia adentro la de nivel 0 y la de 3 ocupan lo
    mismo, y por eso ahora son 1,16 veces más grandes. El ícono se achica un poco en el 2 y el 3 para no tocarlos.

DE DÓNDE SALE: `datos/estilos.json`, `{clave: [[estilo, nivel], …]}` en el orden de los lugares abiertos y llenos. Sin
estilos no se dibuja nada, en ninguna carta: *sin dato no hay pieza*. Lo elige cada uno en la página y lo escribe el
ciclo (`bot/juegos.py`). ⚠️ Las reglas NO viven acá a propósito: este archivo entra en la huella de las cuatro cartas
(`comun/huella_codigo.py`), y mover un umbral redibujaría todo sin cambiar un píxel. Los íconos siguen en
`02_Competitivo/v2/estilos/`, que ya entraba en la huella de las cuatro.

⚠️ CÓMO SE POSICIONA —Dlx: «bien posicionado, acuérdate»—, medido en la Competitiva de verdad:
    la pastilla del rango termina en y=143,2 · la fila de stats («EFI») empieza en y=299,2 · la línea del marco está
    en x=10,5
  → banda libre con 6 px de aire: y 149,2 a 293,2 (144 px). Tres LUGARES FIJOS de 46 px con 3 entre uno y otro. Cada
    forma se centra por su TINTA, no por la caja. Temporada y Servidor usan las mismas alturas; País, las suyas.

⚠️ SOBRESALEN DE LA CARTA, en las cuatro. Van AL LADO del elemento recortado y no adentro (la Temporada y la de País
recortan a sus hijos), y cada exportador agranda su caja lo que diga `SALE`: `encajar()` revisa que alcance.
"""
import base64
import io
import json
import os
import zlib

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARCH = os.path.join(RAIZ, 'datos', 'estilos.json')
ICONOS = os.path.join(RAIZ, '02_Competitivo', 'v2', 'estilos')

# ── el catálogo ─────────────────────────────────────────────────────────────────────────────────────────────────────
# clave -> (nombre, familia, ícono, qué es). El ícono es el nombre del archivo de `estilos/` o una clave de `SVG`.
CATALOGO = {
    'punchline':   ('Punchline', 'ATAQUE', 'punchline', 'Cierra cada patrón con un remate que pega'),
    'burla':       ('Burla', 'ATAQUE', 'humor', 'Hace reír a todos a costa del rival'),
    'agresividad': ('Agresividad', 'ATAQUE', 'agresividad', 'Encara al rival y no le da respiro'),
    'showman':     ('Showman', 'ATAQUE', 'showman', 'Se gana al público y al chat con personaje y actitud'),
    'delivery':    ('Delivery', 'ATAQUE', 'delivery', 'Voz firme, énfasis y seguridad en cada barra'),
    'poeta':       ('Poeta', 'ATAQUE', 'filosofico', 'Metáforas e ideas que de pronto se roban la ronda'),
    'flow':        ('Flow', 'FOCO', 'flow', 'Se acomoda a la base: ritmo, cadencia y silencios'),
    'doble_tempo': ('Doble tempo', 'FOCO', 'dobletempo', 'Rapea al doble de velocidad sin salirse del ritmo'),
    'metrica':     ('Métrica', 'FOCO', 'metricas', 'Juega con las sílabas y encaja todo al milímetro'),
    'estructuras': ('Estructuras', 'FOCO', 'estructuras', 'Ordena las rimas: internas, multisílabas y esquemas largos'),
    'tecnicas':    ('Técnicas', 'FOCO', 'tecnicas', 'Recursos: encadenados, aliteraciones, rimas espejo'),
    'cazafla':     ('Cazaflá', 'FOCO', 'cazafla', 'Va a la música y al flow antes que al remate'),
    'respuesta':   ('Respuesta', 'CABEZA', 'respuesta', 'Contesta en el momento lo que acaba de decir el rival'),
    'ingenio':     ('Ingenio', 'CABEZA', 'ingenio', 'Juegos de palabras y dobles sentidos que nadie ve venir'),
    'coherencia':  ('Coherencia', 'CABEZA', 'coherencia', 'Sus barras tienen hilo: un argumento, no rimas sueltas'),
    'conceptos':   ('Conceptos', 'CABEZA', 'conceptos', 'Toma una idea o la temática y la desarrolla'),
    'referencias': ('Referencias', 'CABEZA', 'referencias', 'Mete cine, series, anime o fútbol en sus barras'),
    'frio':        ('Frío', 'CABEZA', 'frio', 'No se altera nunca: aguanta la presión'),
}
FAMILIAS = ('ATAQUE', 'FOCO', 'CABEZA')
FORMA_DE = {'ATAQUE': 'rombo', 'FOCO': 'circulo', 'CABEZA': 'escudo'}
NIVELES = (0, 1, 2, 3)
LUGARES = 3

_RAMAS = ''.join('<g transform="rotate(%d 50 50)"><line x1="50" y1="50" x2="50" y2="7"/>'
                 '<polyline points="37,17 50,29 63,17"/></g>' % a for a in range(0, 360, 60))
SVG = {
    # un copo de seis brazos: la calma
    'frio': ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g stroke="#fff" stroke-width="8" '
             'stroke-linecap="round" stroke-linejoin="round" fill="none">%s</g><circle cx="50" cy="50" r="9" '
             'fill="#fff"/></svg>' % _RAMAS),
    # una galera con un destello: el que hace show
    'showman': ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#fff">'
                '<path d="M30 12 Q50 6 70 12 L67 50 L33 50 Z"/><path d="M33 58 L67 58 L66 70 L34 70 Z"/>'
                '<path d="M6 74 Q50 62 94 74 Q92 86 50 88 Q8 86 6 74 Z"/>'
                '<path d="M84 8 L87 17 L96 20 L87 23 L84 32 L81 23 L72 20 L81 17 Z"/></g></svg>'),
}

# ── la geometría (viewBox de 100) ─────────────────────────────────────────────────────────────────────────────────────
FORMA = {
    'rombo':   'M50 4 L96 50 L50 96 L4 50 Z',
    'circulo': 'M50 5 A45 45 0 1 1 49.9 5 Z',
    'escudo':  'M14 6 L86 6 L86 34 Q86 60 50 97 Q14 60 14 34 Z',
}
CAJA = {'rombo': (4, 4, 96, 96), 'circulo': (5, 5, 95, 95), 'escudo': (14, 6, 86, 97)}   # la tinta de cada camino
ICO = {'rombo': 46, 'circulo': 56, 'escudo': 50}        # el ícono, en % del lado (el rombo tiene menos lugar adentro)
ICO_Y = {'rombo': 50, 'circulo': 50, 'escudo': 42}      # el centro óptico del escudo está más arriba
ICO_ARO = {'rombo': .76, 'circulo': .80, 'escudo': .74}  # con aro por dentro (niveles 2 y 3) queda menos lugar
PUNTOS = {'rombo': 20, 'circulo': 20, 'escudo': 19}     # rayas por vuelta del nivel 0: así caen parejas y sin costura
# los aros del 2 y del 3, de abajo hacia arriba: (cuánto pasa del borde, qué). Se recortan contra la forma, así que del
# trazo queda la mitad de adentro: por eso `dentro()` los dibuja al doble
AROS = {2: ((5.6, 'osc'), (3.8, 'aro'), (.5, 'osc')), 3: ((6.5, 'osc'), (5.2, 'claro'), (-.8, 'osc'))}
MARGEN = 10                                             # el viewBox va de -10 a 110: el borde y la sombra entran

BANDA = (149.2, 293.2)
HUECO = 3.0
LUGAR = (BANDA[1] - BANDA[0] - (LUGARES - 1) * HUECO) / LUGARES                # 46 px
LADO = 46.0                                                                    # px de carta por las 100 unidades
CENTRO = tuple(BANDA[0] + LUGAR / 2 + i * (LUGAR + HUECO) for i in range(LUGARES))
OSC = 'rgba(8,8,14,.9)'

# carta -> el grosor del borde, dónde va la línea de los centros (x) y a qué altura cada lugar. En px de la carta: de
# `.card` en Temporada, Competitiva y País, y de `.wrap` en la Servidor (que trae el aire del escudo arriba)
CARTAS = {
    'temporada':   {'borde': 5, 'x': 299.6, 'y': CENTRO},
    'competitivo': {'borde': 8, 'x': 10.5, 'y': CENTRO},
    'servidor':    {'borde': 8, 'x': 4.5, 'y': CENTRO},
    'pais':        {'borde': 5, 'x': 298.5, 'y': (80.2, 129.2, 178.2)},
}
#: cuánto se agranda la caja del exportador de la carta de quien tiene estilos (izquierda, derecha), en px de carta. Es
#: FIJO y no la medida de cada uno: todas las de la misma carta salen del mismo tamaño, tenga uno o tres. La Competitiva
#: y la de País miden la unión solas (sus exportadores ya lo hacían); acá van las dos que no
SALE = {'temporada': (0, 30), 'servidor': (27, 0)}
SOMBRA = 8              # px que se ve la sombra (`drop-shadow(0 2px 3px)`) más allá de la tinta, medido: con 6 quedaba un corte

# ── de quién es cada uno ────────────────────────────────────────────────────────────────────────────────────────────
_cache = None


def todos():
    """`{clave: [[estilo, nivel], …]}`, o `{}` sin archivo."""
    global _cache
    if _cache is None:
        try:
            with io.open(ARCH, encoding='utf-8') as f:
                d = json.load(f)
            _cache = d if isinstance(d, dict) else {}
        except (OSError, ValueError):
            _cache = {}
    return _cache


def de(clave):
    """Los estilos de `clave`, en orden de lugar: `[(estilo, nivel), …]` (hasta 3). Lo que no está en el catálogo, un
    nivel raro o un estilo repetido se saltea: la carta no dibuja un dato que no se entiende."""
    x = todos().get(str(clave or ''))
    out, vistos = [], set()
    for e in x if isinstance(x, list) else []:
        if (isinstance(e, (list, tuple)) and len(e) == 2 and e[0] in CATALOGO and e[1] in NIVELES
                and e[0] not in vistos):
            out.append((e[0], e[1]))
            vistos.add(e[0])
    return out[:LUGARES]


def sello(clave):
    """Lo que entra al sello de las cuatro cartas (`bot/que_cambio.huellas()`): elegir o subir un estilo las redibuja."""
    return tuple(de(clave))


# ── el dibujo ──────────────────────────────────────────────────────────────────────────────────────────────────────────
_iconos = {}


def _icono_url(icono, lado=120):
    """El ícono como máscara: sólo importa el alfa. ⚠️ A 120 px (el archivo trae 256) y no es sólo por peso: la carta
    armable saca a R2 toda imagen de más de 12.000 caracteres (`comun/armable.PESADA`), y una MÁSCARA de otro dominio el
    navegador no la dibuja sin CORS. A 120 el más pesado mide 10.900 y se dibuja, como mucho, a 104 px."""
    k = (icono, lado)
    if k not in _iconos:
        if icono in SVG:
            _iconos[k] = 'data:image/svg+xml;base64,' + base64.b64encode(SVG[icono].encode('utf-8')).decode()
        else:
            from PIL import Image
            im = Image.open(os.path.join(ICONOS, icono + '.png')).convert('RGBA')
            im.thumbnail((lado, lado), Image.LANCZOS)
            la = Image.merge('LA', (Image.new('L', im.size, 255), im.getchannel('A')))      # pesa la mitad que el RGBA
            b = io.BytesIO()
            la.save(b, 'PNG', optimize=True)
            _iconos[k] = 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
    return _iconos[k]


def _bandera(cc):
    """La bandera de `cc` en chico (240 px de ancho), o '' si no está en el repo."""
    from comun import banderas as _B
    p = _B.ruta(cc)
    if not p:
        return ''
    k = ('bandera', p)
    if k not in _iconos:
        from PIL import Image
        im = Image.open(p).convert('RGB')
        im.thumbnail((240, 160), Image.LANCZOS)
        b = io.BytesIO()
        im.save(b, 'PNG')
        _iconos[k] = 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
    return _iconos[k]


def _rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def _mezcla(a, b, t):
    return '#%02X%02X%02X' % tuple(round(x + (y - x) * t) for x, y in zip(_rgb(a), _rgb(b)))


def _luz(h):
    c = [(v / 255 / 12.92) if v / 255 <= .03928 else ((v / 255 + .055) / 1.055) ** 2.4 for v in _rgb(h)]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]


def _degrade(i, paradas, dx=1, dy=1):
    return ('<linearGradient id="%s" x1="0" y1="0" x2="%s" y2="%s">%s</linearGradient>'
            % (i, dx, dy, ''.join('<stop offset="%s" stop-color="%s"/>' % p for p in paradas)))


def _con_imagen(k, forma, img, nivel, velo):
    """Una imagen (el fondo del servidor, la bandera) recortada a la forma y oscurecida en el medio, donde va el ícono:
    `(defs, capas)`. ⚠️ Lo oscuro es una mancha y no un velo parejo: en el borde la imagen se tiene que reconocer."""
    x0, y0, x1, y1 = CAJA[forma]
    caja = 'x="%s" y="%s" width="%s" height="%s"' % (x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2)
    # con aro el ícono es más chico: la mancha también, y la imagen vuelve a verse
    defs = ('<radialGradient id="v%s" gradientUnits="userSpaceOnUse" cx="50" cy="%s" r="%s">'
            '<stop offset=".46" stop-color="#07070F" stop-opacity="%s"/><stop offset=".92" stop-color="#07070F" '
            'stop-opacity="%s"/></radialGradient>' % (k, ICO_Y[forma], 50 if nivel < 2 else 40, velo[0], velo[1]))
    return defs, ('<g clip-path="url(#c%s)"><image href="%s" %s preserveAspectRatio="xMidYMid slice"/>'
                  '<rect %s fill="url(#v%s)"/></g>' % (k, img, caja, caja, k))


def _acabado(carta, forma, nivel, k, P):
    """Lo que pone cada carta: `(defs, capas, color del aro, tinta del ícono)`. El borde queda en `url(#b<k>)`."""
    d = FORMA[forma]
    lleno = '<path d="%s" fill="url(#f%s)"/>' % (d, k)
    if carta == 'temporada':
        s0, s1, s2, s3 = P['degrade']
        c = {0: (_mezcla(s2, '#000000', .30), _mezcla(s3, '#000000', .30)), 1: (s2, s3),
             2: (s2, _mezcla(s2, s3, .8)), 3: (s0, s1)}[nivel]
        defs = (_degrade('f' + k, ((0, c[0]), (1, c[1])), 0, 1)
                + '<pattern id="r%s" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">'
                  '<rect width="2.4" height="13" fill="#fff" fill-opacity=".20"/></pattern>' % k
                + _degrade('b' + k, ((0, '#FFFFFF'), (.45, '#AEB2C0'), (.7, '#FFFFFF'), (1, '#8E92A2'))))
        # encendida sobre un degradé claro (la plata, el oro), el ícono blanco no se lee
        tinta = '#14101A' if nivel == 3 and _luz(_mezcla(c[0], c[1], .5)) > .25 else '#fff'
        return defs, lleno + '<path d="%s" fill="url(#r%s)"/>' % (d, k), '#fff', tinta
    acc = P['acento']
    if carta == 'servidor':
        borde = _degrade('b' + k, ((0, _mezcla(acc, '#FFFFFF', .30)), (.5, acc), (1, _mezcla(acc, '#000000', .25))))
        img, velo = P.get('textura'), {0: (.70, .22)}.get(nivel, (.62, 0))
    elif carta == 'pais':
        borde = _degrade('b' + k, ((0, _mezcla(acc, '#FFFFFF', .25)), (1, acc)))
        img, velo = _bandera(P.get('cc')), {0: (.72, .24), 3: (.64, 0)}.get(nivel, (.66, 0))
    else:
        borde, img, velo = _degrade('b' + k, P['metal']), '', None
    if img:
        defs, capas = _con_imagen(k, forma, img, nivel, velo)
        if carta == 'servidor' and nivel == 3:      # encendida: su color por debajo del fondo
            capas = '<path d="%s" fill="%s"/><g opacity=".55">%s</g>' % (d, acc, capas)
        return defs + borde, capas, acc, '#fff'
    # sin imagen, el cuerpo oscuro: la Competitiva siempre, y las otras dos si les falta la suya
    if nivel == 3:
        return (_degrade('f' + k, ((0, _mezcla(acc, '#FFFFFF', .25)), (1, acc))) + borde, lleno, acc, '#0b0b12')
    capas = lleno + ('<path d="%s" fill="%s" fill-opacity=".32"/>' % (d, acc) if nivel == 2 else '')
    return _degrade('f' + k, ((0, '#090910'), (1, '#22223a'))) + borde, capas, acc, '#fff'


def insignia(carta, estilo, nivel, uid, P, lugar):
    """Un estilo en su lugar de `carta`. `P`: lo que esa carta pone (ver `columna()`)."""
    nombre, familia, icono, _ = CATALOGO[estilo]
    forma, k = FORMA_DE[familia], 'ej' + uid
    d, bw = FORMA[forma], CARTAS[carta]['borde']
    defs, svg, aro, tinta = _acabado(carta, forma, nivel, k, P)
    defs += '<clipPath id="c%s"><path d="%s"/></clipPath>' % (k, d)
    junta = 'stroke-linejoin="round"'

    def dentro(w, color):
        return ('<path d="%s" fill="none" stroke="%s" stroke-width="%.4g" clip-path="url(#c%s)" %s/>'
                % (d, color, w, k, junta))
    if nivel == 1:
        svg += dentro(bw + 5, 'rgba(8,8,14,.75)')
    for w, que in AROS.get(nivel, ()):
        svg += dentro(2 * (bw + w), {'osc': OSC, 'aro': aro, 'claro': '#fff'}[que])
    raya = ''
    if nivel == 0:      # por debajo de las rayas, el mismo borde en oscuro: sobre una carta clara no se pierde
        svg += '<path d="%s" fill="none" stroke="rgba(8,8,14,.8)" stroke-width="%s" %s/>' % (d, bw, junta)
        raya = ' pathLength="%d" stroke-dasharray="62 38" stroke-dashoffset="31"' % (100 * PUNTOS[forma])
    svg += '<path d="%s" fill="none" stroke="url(#b%s)" stroke-width="%s"%s %s/>' % (d, k, bw, raya, junta)
    f = LADO / 100
    x0, y0, x1, y1 = CAJA[forma]
    izq = CARTAS[carta]['x'] - ((x0 + x1) / 2 + MARGEN) * f                     # el centro de la TINTA, en su línea
    arr = CARTAS[carta]['y'][lugar] - ((y0 + y1) / 2 + MARGEN) * f
    s = ICO[forma] * f * (ICO_ARO[forma] if nivel >= 2 else 1)
    caja = (100 + 2 * MARGEN) * f
    mask = 'url(%s) center/contain no-repeat' % _icono_url(icono)
    return ('<div class="eb" title="%s · nivel %d" style="position:absolute;left:%.2fpx;top:%.2fpx;width:%.2fpx;'
            'height:%.2fpx;filter:drop-shadow(0 2px 3px rgba(0,0,0,.65))">'
            '<svg viewBox="-%d -%d %d %d" style="position:absolute;inset:0;width:100%%;height:100%%;overflow:visible">'
            '<defs>%s</defs>%s</svg><span style="position:absolute;inset:0;opacity:%s;filter:%s">'
            '<i style="position:absolute;left:%.2fpx;top:%.2fpx;width:%.2fpx;height:%.2fpx;background:%s;'
            '-webkit-mask:%s;mask:%s"></i></span></div>'
            % (nombre, nivel, izq, arr, caja, caja, MARGEN, MARGEN, 100 + 2 * MARGEN, 100 + 2 * MARGEN, defs, svg,
               .88 if nivel == 0 else 1, 'drop-shadow(0 1px 1.2px rgba(0,0,0,.75))' if tinta == '#fff' else 'none',
               (50 + MARGEN) * f - s / 2, (ICO_Y[forma] + MARGEN) * f - s / 2, s, s, tinta, mask, mask))


def columna(carta, estilos, uid, **P):
    """Los estilos de alguien en `carta`, ya posicionados, o '' si no tiene (sin dato no hay pieza). Lo que pone cada una:

        temporada    degrade=(4 colores, de claro a oscuro)
        competitivo  acento=, metal=((parada, color), …)
        servidor     acento=, textura=(un pedazo del fondo de esa carta, como `data:`)
        pais         acento=, cc=

    ⚠️ Los estilos van en línea y no en el CSS de cada carta: así la carta de quien no tiene no cambia ni un byte, y la
    armable (`comun/armable.py`) se los lleva puestos."""
    if not estilos:
        return ''
    uid = '%08x' % zlib.crc32(('%s %s' % (carta, uid)).encode('utf-8'))      # corto y ASCII: va adentro de `url(#…)`
    return ('<div class="est" style="position:absolute;inset:0;pointer-events:none;z-index:60">%s</div>'
            % ''.join(insignia(carta, e, n, '%s_%d' % (uid, i), P, i) for i, (e, n) in enumerate(estilos[:LUGARES])))


def encajar(carta, ancho=300):
    """La caja, en px de carta, que ocupa la tinta (con la sombra) de tres insignias: `(x0, y0, x1, y1)`. Con ella los
    self-checks prueban que `SALE` alcanza y que no se tocan entre ellas."""
    c, f = CARTAS[carta], LADO / 100
    medio_x = max((x1 - x0) / 2 for x0, _, x1, _ in CAJA.values()) * f + c['borde'] * f / 2
    medio_y = max((y1 - y0) / 2 for _, y0, _, y1 in CAJA.values()) * f + c['borde'] * f / 2
    return (c['x'] - medio_x - SOMBRA, c['y'][0] - medio_y - SOMBRA, c['x'] + medio_x + SOMBRA,
            c['y'][-1] + medio_y + SOMBRA)


WEB = os.path.join(RAIZ, 'web', 'src', 'estilos_juego.json')


def para_la_web():
    """El catálogo para el Inventario de la página (`web/src/estilos_juego.json`): familias, formas y cada estilo con su
    ícono chico embebido (96 px: alcanza para la grilla y pesa poco). Se regenera con `--web` y se commitea, como
    `tags_catalogo.json`. ⚠️ No dice de quién es cada uno: eso lo pide la página con tu sesión (`/avisos/juego-mio`)."""
    return {
        'familias': [[f, FORMA_DE[f]] for f in FAMILIAS],
        'formas': FORMA, 'caja': CAJA, 'ico': ICO, 'ico_y': ICO_Y, 'ico_aro': ICO_ARO, 'puntos': PUNTOS,
        'aros': {str(n): [list(a) for a in v] for n, v in AROS.items()}, 'margen': MARGEN,
        'estilos': [[k, v[0], v[1], v[3], _icono_url(v[2], 96)] for k, v in CATALOGO.items()],
    }


def _sin_iconos(w):
    return dict(w, estilos=[e[:4] for e in w['estilos']])


def _mismo_icono(a, b):
    """¿Es el mismo dibujo? ⚠️ Se comparan los píxeles y no los bytes: el mismo PNG se comprime distinto en Windows y en
    Linux, y comparando bytes el chequeo daba rojo en GitHub con el catálogo al día (22/12/2026)."""
    if a == b:
        return True
    if not (a.startswith('data:image/png') and b.startswith('data:image/png')):
        return False
    from PIL import Image, ImageChops
    x, y = (Image.open(io.BytesIO(base64.b64decode(u.split(',', 1)[1]))).convert('LA') for u in (a, b))
    return x.size == y.size and max(m for _, m in ImageChops.difference(x, y).getextrema()) <= 2


def _juegos_del_worker():
    """La copia de la lista que tiene el Worker (`JUEGOS` en `bot/avisos.js`), o None si no se encuentra."""
    import re
    try:
        with io.open(os.path.join(RAIZ, 'bot', 'avisos.js'), encoding='utf-8') as f:
            m = re.search(r"export const JUEGOS = \[([^\]]*)\]", f.read())
    except OSError:
        return None
    return re.findall(r"'([a-z_]+)'", m.group(1)) if m else None


def _self_check():
    import sys
    if RAIZ not in sys.path:
        sys.path.insert(0, RAIZ)
    mal = 0

    def ok(c, que):
        nonlocal mal
        print('   %s %s' % ('✅' if c else '❌', que))
        mal += 0 if c else 1

    fam = {f: [k for k, v in CATALOGO.items() if v[1] == f] for f in FAMILIAS}
    ok(len(CATALOGO) == 18 and all(len(v) == 6 for v in fam.values()), '18 estilos, seis por familia')
    sin = [k for k, v in CATALOGO.items() if v[2] not in SVG and not os.path.exists(os.path.join(ICONOS, v[2] + '.png'))]
    ok(not sin, 'cada estilo tiene su ícono%s' % (' (faltan: %s)' % sin if sin else ''))
    from comun.armable import PESADA
    pes = {k: len(_icono_url(v[2]).split(',', 1)[1]) for k, v in CATALOGO.items() if k not in sin}
    ok(max(pes.values()) < PESADA, 'ningún ícono es tan pesado como para salir de la carta armable (el mayor, %d de %d)'
       % (max(pes.values()), PESADA))
    global _cache
    _cache = {'ana': [['punchline', 3], ['flow', 9], ['inventado', 1], ['punchline', 2], ['frio', 0], ['burla', 1],
                      ['ingenio', 2]],
              'beto': 'roto'}
    ok(de('ana') == [('punchline', 3), ('frio', 0), ('burla', 1)],
       'de(): saltea el nivel raro, lo que no está en el catálogo y el repetido, y corta en tres')
    P = {'temporada': {'degrade': ('#FFFFFF', '#C9CDD4', '#7A7F8C', '#30333B')},
         'competitivo': {'acento': '#E0245E', 'metal': (('0', '#FFFFFF'), ('1', '#333333'))},
         'servidor': {'acento': '#8B3DFF', 'textura': 'data:image/jpeg;base64,x'}, 'pais': {'acento': '#E0245E', 'cc': 've'}}
    ok(de('beto') == [] and de('nadie') == [] and all(columna(c, [], 'x', **P[c]) == '' for c in CARTAS),
       'sin estilos no se dibuja nada, en ninguna carta')
    # la geometría: tres entran en la banda, no se tocan, y nada sale de lo que agranda cada exportador
    f = LADO / 100
    for c, v in CARTAS.items():
        x0, y0, x1, y1 = encajar(c)
        alto = y1 - y0 - 2 * SOMBRA - (v['y'][-1] - v['y'][0])
        hueco = min(v['y'][i + 1] - v['y'][i] for i in range(LUGARES - 1)) - alto
        ok(hueco >= HUECO - .05, '%s: no se tocan (%.1f px entre una y otra)' % (c, hueco))
        if c != 'pais':
            ok(y0 + SOMBRA >= BANDA[0] - .05 and y1 - SOMBRA <= BANDA[1] + .05, '%s: entran en la banda libre (%.1f a %.1f)'
               % (c, y0 + SOMBRA, y1 - SOMBRA))
        if c in SALE:
            ok(-x0 <= SALE[c][0] and x1 <= 300 + SALE[c][1], '%s: la caja del exportador las cubre (salen %.1f, da %d)'
               % (c, max(-x0, x1 - 300), max(SALE[c])))
    ok(MARGEN * f + 4 >= SOMBRA, 'la caja de cada una, más los 4 px que suman esos exportadores, cubre su sombra: Competitiva '
       'y País miden las cajas')
    for c in CARTAS:
        malas = []
        for e, (_, fam_, _, _) in CATALOGO.items():
            for n in NIVELES:
                h = columna(c, [(e, n)], 't', **P[c])
                x0, _, x1, _ = CAJA[FORMA_DE[fam_]]
                izq = float(h.split('left:')[1].split('px')[0])
                if abs(izq + ((x0 + x1) / 2 + MARGEN) * f - CARTAS[c]['x']) > .05 or ('stroke-dasharray' in h) != (n == 0):
                    malas.append((e, n))
        ok(not malas, '%s: los 18 en los cuatro niveles, centrados en x=%.1f y punteado sólo el 0%s'
           % (c, CARTAS[c]['x'], ' (mal: %s)' % malas[:3] if malas else ''))
    ids = [columna('pais', [('flow', 1), ('burla', 2)], u, **P['pais']) for u in ('a', 'b')]
    import re
    todos_ids = [x for h in ids for x in re.findall(r' id="([^"]+)"', h)]
    ok(len(todos_ids) == len(set(todos_ids)), 'dos cartas en la misma hoja no comparten degradés')
    ok('<image' not in columna('pais', [('flow', 1)], 'x', acento='#E0245E', cc='zz')
       and '<image' not in columna('servidor', [('flow', 3)], 'x', acento='#8B3DFF'),
       'sin bandera o sin fondo, el cuerpo oscuro: nunca una imagen rota')
    # la copia del Worker: si se separan, en la página se elige un estilo que la carta no conoce (o al revés)
    jw = _juegos_del_worker()
    ok(jw == list(CATALOGO), 'la lista del Worker (`JUEGOS` en bot/avisos.js) es la misma y en el mismo orden'
       + ('' if jw == list(CATALOGO) else ' — allá: %s' % jw))
    # y la de la página: el JSON commiteado tiene que ser el de hoy (se regenera con `--web`)
    try:
        with io.open(WEB, encoding='utf-8') as f:
            w = json.load(f)
        h = json.loads(json.dumps(para_la_web()))
        igual = _sin_iconos(w) == _sin_iconos(h) and all(_mismo_icono(x[4], y[4]) for x, y in zip(w['estilos'], h['estilos']))
    except (OSError, ValueError, KeyError, IndexError):
        igual = False
    ok(igual, 'el catálogo de la página (`web/src/estilos_juego.json`) está al día — si no: `python %s --web`'
       % os.path.relpath(os.path.abspath(__file__), RAIZ).replace('\\', '/'))
    _cache = None
    print('   %s' % ('todo bien' if not mal else '%d mal' % mal))
    sys.exit(1 if mal else 0)


if __name__ == '__main__':
    import sys
    sys.stdout.reconfigure(encoding='utf-8')
    if '--web' in sys.argv:
        with io.open(WEB, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(para_la_web(), f, ensure_ascii=False, separators=(',', ':'))
            f.write('\n')
        print('escribí %s (%d KB)' % (os.path.relpath(WEB, RAIZ), os.path.getsize(WEB) // 1024))
        sys.exit(0)
    _self_check()
