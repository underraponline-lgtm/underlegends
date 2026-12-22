# -*- coding: utf-8 -*-
"""🧰 EL KIT DEL ORGANIZADOR: /afiche y /llave dibujan la imagen y se la contestan a quien la pidió.

    python bot/kit.py --tipo afiche --sv FFA              dibuja y guarda en salida/kit_*.png, sin subir nada
    python bot/kit.py --tipo llave --sv FFA --id <id>     dibuja, sube a R2 y le avisa al objeto (la tarea kit.yml)
    python bot/kit.py --tipo vs --sv FFA --id <id>        los vs que esperan su imagen (el bot en vivo, `vsEncolar()`)
    python bot/kit.py --tipo vs --sv FFA --muestra a b    un vs de muestra con dos de la tabla, en salida/, sin subir
    python bot/kit.py --tipo img --sv UL --id <id>        las imágenes de /perfil y /vitrina que alguien pidió (la cola del
                                                          objeto, `imgPedir()`); en local: bot/og_links.py --local
    python bot/kit.py --auto                              el self-check

Dlx, 12/10/2026, a la vista previa del kit en FFA: *«eso de la llave y el evento está genial la verdad, crear un comando
ÚNICAMENTE para aquellos que tienen rol de staff u organizador en cada servidor»*.

CÓMO VIAJA
  1. El Worker recibe /afiche o /llave, mira que sea staff u organizador, contesta «lo estoy armando» (diferido) y
     guarda el permiso para contestar ESE mensaje en el objeto, con un id al azar (`/kit` en avisos.js).
  2. Prende `.github/workflows/kit.yml` con el tipo, el servidor y el id. ⚠️ EL PERMISO NO VIAJA: el repo es público y
     lo que se le pasa a una tarea se ve desde afuera; con el permiso, cualquiera podría escribir como ULAYA.
  3. Esto lee lo más nuevo de Discord (no lo del repo: un anuncio de hace dos minutos todavía no está en `datos/`),
     dibuja, sube la imagen a R2 y le pasa la URL al objeto (`/avisos/kit-listo`, con la clave del ciclo), que edita
     la respuesta con la imagen.
"""
import base64
import datetime as dt
import html
import io
import json
import os
import re
import sys
import clave_ciclo as CC  # noqa: E402  la clave del ciclo, en un solo lugar

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path[:0] = [SCR, os.path.join(BASE, 'sheet'), BASE]

#: hasta qué antigüedad un anuncio o una llave cuentan como «el de ahora»
HORAS = 48
SALIDA = os.path.join(BASE, 'salida')


def _e(s):
    return html.escape(str(s or ''), quote=True)


def _sv_datos(sv):
    d = json.load(io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8'))['servidores'].get(sv) or {}
    try:
        col = (json.load(io.open(os.path.join(BASE, 'datos', 'colores_sv_marca.json'), encoding='utf-8')).get('usar')
               or {}).get(sv)
    except (OSError, ValueError):
        col = None
    logo = ''
    p = os.path.join(BASE, 'bot', 'paginas', 'logos', sv.lower() + '.webp')
    if os.path.exists(p):
        logo = 'data:image/webp;base64,' + base64.b64encode(open(p, 'rb').read()).decode()
    return {'sv': sv, 'nombre': d.get('nombre') or sv, 'guild': str(d.get('guild_id') or ''), 'color': col or '#26045B',
            'logo': logo}


_BANDERA = re.compile('[\U0001F1E6-\U0001F1FF]{2}')


def _nombre(x):
    """Un nombre de la llave con su bandera como imagen (la del repo, `comun/banderas.py`): el emoji sale en letras."""
    x = str(x or '')
    fl = _BANDERA.findall(x)
    nom = _e(re.sub(r'\s+', ' ', _BANDERA.sub(' ', x)).strip())
    if not fl:
        return nom
    try:
        from comun import banderas as BA
        cc = ''.join(chr(ord(c) - 0x1F1E6 + 97) for c in fl[0])
        src = BA.src(cc)
    except Exception:                                    # noqa: BLE001
        src = ''
    return nom + (' <img class="fl" src="%s" alt="">' % src if src else '')


def _fuentes():
    try:
        return io.open(os.path.join(BASE, 'comun', 'fonts', 'embed.css'), encoding='utf-8').read()
    except OSError:
        return ''


# ── lo más nuevo de Discord ──────────────────────────────────────────────────────────────────────────────────────────
def anuncio_de(sv, ahora=None):
    """El anuncio más nuevo de ese servidor, de las últimas `HORAS`, o `None`."""
    import anuncios as AN
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    s = AN._sesion()
    anuncios, _ins = AN.leer(s)
    cands = []
    for a in anuncios or []:
        if (a.get('servidor') or '') != sv:
            continue
        try:
            t = dt.datetime.fromisoformat(str(a.get('cuando') or '').replace('Z', '+00:00'))
            if t.tzinfo is None:
                t = t.replace(tzinfo=dt.timezone.utc)
        except ValueError:
            continue
        if (ahora - t).total_seconds() <= HORAS * 3600:
            cands.append((t, a))
    return max(cands, key=lambda x: x[0])[1] if cands else None


def llave_de(sv, guild, ahora=None):
    """La llave más nueva de ese servidor, de las últimas `HORAS`: `(título, [(ronda, [lados], ganador)])` o `None`."""
    import escuchar as E
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    s = E.sesion()
    can = {cid: x for cid, x in ((E.conocidos() or {}).get('canales') or {}).items()
           if str((x or {}).get('guild') or '') == guild}
    if not can:
        return None
    ll, _n, _m = E.barrer(s, por_canal=15, solo=can)
    cands = []
    for h in ll or []:
        try:
            t = dt.datetime.fromisoformat(str(h.get('cuando') or '').replace('Z', '+00:00'))
        except ValueError:
            continue
        if (ahora - t).total_seconds() <= HORAS * 3600:
            cands.append((t, h))
    if not cands:
        return None
    return llave_desde(max(cands, key=lambda x: x[0])[1])


def llave_desde(h, ids=None):
    """`(título, [(ronda, [lados], ganador)])` de un mensaje de llave de `escuchar.barrer()`. `ids`: los del padrón y
    las menciones de ese mensaje (`llaves_a_entrada.ids_de()`); el self-check pasa unos propios.

    🔴 SE RESOLVÍA SIN `ids`, y una llave que escribe con menciones salía sin campeón (punto 40 de la auditoría del
    19/11/2026): `escuchar.resolver()` reconoce `CAMPEÓN: <@id>` y el `<@id>` que pasó de ronda sólo con los nombres de
    cada ID. Medido sobre la lectura del 19/11 (242 llaves): 20 de las 29 llaves de la T1 con menciones perdían el
    campeón —todas las SNAKE INSIGNIA de SR, la LIGA INMORTAL de FRZ, la K.O.M VOL.10—; con `ids`, ninguna. Y lo que
    quedaba se dibujaba «<@750718442050551858>»: la mención pasa a su nombre (`llaves_a_entrada.nombre_visible()`: el
    del padrón o, si no, el que trae Discord), el lado y el ganador por el mismo camino, así la negrita sigue cayendo.

    ⚠️ SÓLO `ids`, NI `conocidos` NI `quien` (los que pasa `llaves_a_entrada.filas_de()`): esos canonizan lo escrito
    —ZETRYKO pasaba a «Zetryko», «dios» a «Dios 🇲🇽»— y `/llave` muestra la llave como se escribió (Dlx, 17/11/2026,
    6.16: StaffLlave y `/llave` «son para saber quién escribió qué»). Una mención no es algo escrito: es una cuenta."""
    import escuchar as E
    import llaves_a_entrada as L
    ids = L.ids_de(h) if ids is None else ids
    # sólo el lado con una mención: el escrito queda letra por letra (el dibujo ya junta los espacios, `_nombre()`)
    vis = lambda x: L.nombre_visible(x, ids) if x and E.MENCION.search(str(x)) else x   # noqa: E731
    rondas = [(r, [vis(c) for c in comps or []], vis(gan))
              for r, comps, gan, _por in E.resolver(h.get('texto') or '', ids=ids)]
    return (L.titulo(h.get('texto') or '') or 'La llave').strip(' _*~'), rondas


# ── el dibujo ────────────────────────────────────────────────────────────────────────────────────────────────────────
_BASE_CSS = """
*{box-sizing:border-box;margin:0}
body{background:transparent}
.f{font-family:'Archivo',sans-serif;color:#fff}
.et{font-family:'Barlow Condensed','Archivo',sans-serif;font-weight:700;letter-spacing:.12em;text-transform:uppercase}
.liga{height:8px;background:linear-gradient(90deg,#29B298 50%,#E41373 50%)}
"""


def _et(t):
    """Un instante UTC (`cuando.momento()` lo da sin zona) en hora del este, con su horario de verano o de invierno.

    🔴 ERA `t - 4 h` FIJO, y desde el 01/11/2026 el este es UTC−5 (punto 40 de la auditoría del 19/11/2026): los 28
    afiches de anuncios con hora calculada desde ese día salían con una hora de más —«qcyo rapeen 17» (FFA, 15/11, «en
    30») a las 7:25 PM ET y era a las 6:25; la FINAL NACIONAL PLAZAS RED BULL CABRANA de URBF (`<t:1794772800:s>`) a las
    4 PM y era a las 3—, y cerca de la medianoche, el día: «la palera del kachum» (FFA, msg 1566668944343830620) decía
    LUN 02/11 y fue el domingo 01/11 a las 11:38 PM. Como `cuotas._et()`: el −4 queda sólo si falta la base de zonas."""
    if t.tzinfo is None:
        t = t.replace(tzinfo=dt.timezone.utc)
    try:
        from zoneinfo import ZoneInfo
        return t.astimezone(ZoneInfo('America/New_York'))
    except Exception:                                    # noqa: BLE001
        return t - dt.timedelta(hours=4)


def html_afiche(a, sv, d):
    """El afiche cuadrado (1080) de un anuncio."""
    try:
        import cuando as C
        t = C.momento(a)
        t = dt.datetime.fromisoformat(t.replace('Z', '+00:00')) if t else None
    except Exception:                                    # noqa: BLE001
        t = None
    et_ = _et(t) if t else None
    dias = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM']
    cuando = '%s %s' % (dias[et_.weekday()], et_.strftime('%d/%m')) if et_ else (a.get('fecha') or 'HOY')
    hora = a.get('horario') or ''
    # ⚠️ «EN 1 HORA» es la hora relativa del momento del anuncio: el afiche se pide después y ya no es cierta
    if not re.search(r'\d{1,2}\s*(?::\d{2})?\s*(?:am|pm|hs|h\b)|\d{1,2}:\d{2}', hora, re.I) and et_:
        hora = et_.strftime('%I:%M %p').lstrip('0') + ' ET'
    cupos = a.get('cupo_total') or a.get('cupos_texto') or ''
    nom = re.sub(r'[_*~`#>]+', ' ', a.get('nombre') or 'Evento').strip()
    datos = [('Cuándo', cuando), ('Hora', hora[:22]), ('Modalidad', (a.get('modalidad') or '')[:18]), ('Cupos', str(cupos)[:12])]
    datos = [x for x in datos if x[1]][:3]
    celdas = ''.join('<div><span class="et">%s</span><b>%s</b></div>' % (_e(k), _e(v)) for k, v in datos)
    return """<!doctype html><html><head><meta charset="utf-8"><style>%s%s
#c{width:1080px;height:1080px;position:relative;overflow:hidden;background:%s;padding:84px;display:flex;flex-direction:column;justify-content:space-between}
#c:before{content:"";position:absolute;right:-220px;bottom:-320px;width:860px;height:860px;border-radius:50%%;background:rgba(255,255,255,.10)}
#c>*{position:relative}
.cab{display:flex;justify-content:space-between;align-items:center}
.cab img{width:220px;height:220px;border-radius:50%%;object-fit:cover;box-shadow:0 0 0 8px #fff}
.cab .et{font-size:30px;text-align:right;line-height:1.3}
.cab .liga{margin-top:12px}
.nom{font-weight:900;font-size:%dpx;line-height:.92;text-transform:uppercase;font-stretch:118%%;letter-spacing:-.01em}
.datos{display:grid;grid-template-columns:repeat(%d,1fr);gap:28px}
.datos div{border-top:4px solid rgba(255,255,255,.75);padding-top:14px}
.datos span{display:block;font-size:24px;opacity:.8}
.datos b{font-weight:800;font-size:40px;line-height:1.1}
.pie{display:flex;justify-content:space-between;font-size:26px}
</style></head><body><div id="c" class="f">
<div class="cab"><img src="%s" alt=""><div class="et">Liga Global<br>suma al ranking<div class="liga"></div></div></div>
<div class="nom">%s</div>
<div class="datos">%s</div>
<div class="pie et"><span>%s</span><span>underlegends.pages.dev</span></div>
</div></body></html>""" % (_fuentes(), _BASE_CSS, _e(d['color']), 150 if len(nom) <= 18 else 112 if len(nom) <= 34 else 84,
                             max(1, len(datos)), d['logo'], _e(nom), celdas, _e(d['nombre']))


def html_llave(titulo, bats, sv, d):
    """La llave como cuadro. `bats` = `[(ronda, [lados], ganador)]`, una por BATALLA (lo que da `escuchar.resolver()`):
    una columna por ronda, en el orden en que aparecen, el que pasó en negrita y el campeón abajo."""
    orden, por = [], {}
    for r, comps, gan in bats:
        if r not in por:
            orden.append(r)
            por[r] = []
        por[r].append((list(comps or []), gan))
    cols, camp = [], None
    for r in orden:
        cajas = ''.join('<div class="bat">%s</div>' % ''.join(
            '<div class="%s">%s</div>' % ('g' if gan and str(x) == str(gan) else '', _nombre(x)) for x in comps)
            for comps, gan in por[r])
        cols.append('<div class="ronda"><h4 class="et">%s</h4><div class="bs">%s</div></div>' % (_e(str(r).title()), cajas))
        if str(r).upper().replace(' ', '') in ('FINAL', 'GRANFINAL') and por[r][-1][1]:
            camp = por[r][-1][1]
    return """<!doctype html><html><head><meta charset="utf-8"><style>%s%s
#c{width:%dpx;background:%s;padding:44px;display:flex;flex-direction:column;gap:26px}
.cab{display:flex;align-items:center;gap:22px}
.cab img{width:96px;height:96px;border-radius:50%%;object-fit:cover}
.cab b{display:block;font-weight:900;font-size:44px;text-transform:uppercase;line-height:1}
.cab .et{font-size:22px;opacity:.8}
.cuadro{display:flex;gap:22px;align-items:stretch}
.ronda{flex:1;min-width:0;display:flex;flex-direction:column;gap:12px}
.ronda h4{font-size:22px;opacity:.85}
.ronda .bs{flex:1;display:flex;flex-direction:column;justify-content:space-around;gap:12px}
.fl{height:.8em;width:auto;vertical-align:.02em;margin-left:6px;border-radius:2px}
.bat{background:rgba(0,0,0,.28);border-left:5px solid rgba(255,255,255,.3);padding:9px 12px;font-size:23px;font-weight:500}
.bat div{opacity:.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bat div.g{opacity:1;font-weight:800}
.camp{display:flex;gap:16px;align-items:baseline;font-weight:900;font-size:40px;text-transform:uppercase}
.camp .et{font-size:22px;color:#FFD24A}
</style></head><body><div id="c" class="f">
<div class="liga"></div>
<div class="cab"><img src="%s" alt=""><div><b>%s</b><span class="et">%s · Liga Global</span></div></div>
<div class="cuadro">%s</div>
%s
</div></body></html>""" % (_fuentes(), _BASE_CSS, max(1080, 300 * len(cols) + 88), _e(d['color']), d['logo'],
                            _e(titulo[:60]), _e(d['nombre']), ''.join(cols),
                            '<div class="camp"><span class="et">Campeón</span>%s</div>' % _nombre(camp) if camp else '')


#: 📊 la curva de la barra de quién gana: con esta diferencia, el de arriba tiene 10 a 1 (la misma forma que el Elo)
PROB_SCORE = 30
PROB_OVR = 40


def prob_vs(a, b):
    """📊 QUIÉN GANA, PARA LA BARRA DEL VS (Dlx, 13/10/2026: «agregar una barra diciendo con el porcentaje de ganar para
    cada uno, incluyendo uno ?? para los que no se pueda hacer»). `(pa, pb, por)` en enteros que suman 100, o `None`.

    Con el Score competitivo de los dos —la calidad, que es lo que mide—; si no, con el OVR de la temporada; si a uno
    le falta, no se inventa: `None`, y la imagen dice «??». La forma es la del Elo: con 10 puntos de OVR de diferencia el
    de arriba queda en ~64 %, con 20 en ~76 %. Nunca 0 ni 100: entre 3 y 97, porque una batalla nunca está ganada."""
    a, b = a or {}, b or {}
    for campo, escala, por in (('sc', PROB_SCORE, 'Score'), ('ovr', PROB_OVR, 'OVR')):
        try:
            xa, xb = float(a.get(campo) or 0), float(b.get(campo) or 0)
        except (TypeError, ValueError):
            continue
        if xa > 0 and xb > 0:
            p = 1 / (1 + 10 ** ((xb - xa) / escala))
            pa = min(97, max(3, int(round(p * 100))))
            return pa, 100 - pa, por
    return None


#: 🧾 el alto de la tira de debajo de cada carta (la letra, los últimos 5 y la racha), contra el alto de la carta
TIRA = 0.13
#: 🎨 el color de cada lado en los otros formatos: el magenta de la Liga, el dorado, el verde, el celeste y el blanco
COLORES_LADO = ('#E41373', '#FFD24A', '#29B298', '#58A6FF', '#FF7A1A', '#B26BFF')


def prob_lados(grupos):
    """📊 QUIÉN GANA CON MÁS DE UNO POR LADO O MÁS DE DOS LADOS (19/10/2026, Dlx: «necesitamos ahí la información aún, o
    sea la data como quién es más probable que gane»). La fuerza de cada lado es el PROMEDIO de los suyos —con el Score si
    lo tienen todos, si no con el OVR (al menos uno por lado)— y la cuenta es la de `prob_vs()` llevada a N lados: con dos
    da lo mismo. `(ps, por)` con enteros que suman 100, o `None` si de un lado no se sabe nada: la imagen dice «??».

    ⚠️ PROMEDIO Y NO SUMA: con la suma, ocho contra uno lo ganarían siempre los ocho, y la barra diría cuántos son, no
    qué tan buenos. Nunca 0 ni 100, como en el mano a mano."""
    lados = [[y for y in (g or []) if y] for g in (grupos or [])]
    lados = [g for g in lados if g]
    if len(lados) < 2:
        return None
    for campo, escala, por in (('sc', PROB_SCORE, 'Score promedio'), ('ovr', PROB_OVR, 'OVR promedio')):
        vals = []
        for g in lados:
            xs = []
            for y in g:
                try:
                    x = float(y.get(campo) or 0)
                except (TypeError, ValueError):
                    x = 0.0
                if x > 0:
                    xs.append(x)
            if not xs or (campo == 'sc' and len(xs) != len(g)):
                vals = None
                break
            vals.append(sum(xs) / len(xs))
        if not vals:
            continue
        if len(vals) == 2:
            p = 1 / (1 + 10 ** ((vals[1] - vals[0]) / escala))
            pa = min(97, max(3, int(round(p * 100))))
            return [pa, 100 - pa], por
        pesos = [10 ** ((x - max(vals)) / escala) for x in vals]
        crudo = [100 * w / sum(pesos) for w in pesos]
        ps = [int(x) for x in crudo]
        for i in sorted(range(len(ps)), key=lambda i: crudo[i] - ps[i], reverse=True)[:100 - sum(ps)]:
            ps[i] += 1
        # nadie en 0: el que quedó abajo de 2 se lleva de lo del primero
        for i in range(len(ps)):
            if ps[i] < 2:
                j = ps.index(max(ps))
                ps[j] -= 2 - ps[i]
                ps[i] = 2
        return ps, por
    return None


def acomodar(n, ancho, alto, gap=12, solapa=0.2, ratio=0.685):
    """El tamaño de las tarjetas de un lado: en una fila o en dos, y desde tres superpuestas un poco, como una mano de
    cartas (la idea de «Card Hand Gallery» de 21st), lo que las deje más grandes. Así un 8 contra 1 sigue leyéndose:
    los ocho en dos filas de cuatro y el uno, grande. `(filas, por_fila, alto, ancho, paso)`."""
    mejor = None
    for filas in (1, 2):
        if filas > n:
            break
        c = -(-n // filas)
        h_fila = (alto - (filas - 1) * gap) / filas
        o = solapa if c >= 3 else 0
        w_max = (ancho - (0 if o else (c - 1) * gap)) / (c - (c - 1) * o)
        h = min(h_fila, w_max / ratio)
        w = h * ratio
        paso = w * (1 - o) if o else w + gap
        if mejor is None or h > mejor[2] + 1:
            mejor = (filas, c, h, w, paso)
    return mejor


_DEFS = None
VS_GESTO = 400          # el ancho al que se repite un dibujo de la camiseta en el VS


def _defs_camisetas():
    """👕 Las camisetas de los servidores: `defs()` de `03_Servidor/disenos/los_nueve.py`, la misma definición de su tarjeta
    (un solo lugar: si una cambia, cambia acá). Sin ese módulo o sin sus texturas, `{}`: el VS cae al color del servidor."""
    global _DEFS
    if _DEFS is None:
        try:
            ruta = os.path.join(BASE, '03_Servidor', 'disenos')
            if ruta not in sys.path:
                sys.path.insert(0, ruta)
            import los_nueve
            _DEFS = los_nueve.defs()
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ sin las camisetas de los servidores: %s' % str(e)[:100])
            _DEFS = {}
    return _DEFS


def _rgb(hx):
    hx = str(hx or '').lstrip('#')
    try:
        return tuple(int(hx[i:i + 2], 16) for i in (0, 2, 4))
    except ValueError:
        return (128, 128, 128)


def _luz(hx):
    """La luminancia relativa de un color (0 negro, 1 blanco), para decidir contra qué se lee."""
    def canal(c):
        c /= 255.0
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = _rgb(hx)
    return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b)


def _mezcla(hx, otro, f):
    a, b = _rgb(hx), _rgb(otro)
    return '#%02x%02x%02x' % tuple(int(round(x + (y - x) * f)) for x, y in zip(a, b))


#: los fondos de VS subidos desde el Dashboard, `{SV: url}`: se pide una vez por corrida (`_vs_subidos()`)
_VS_SUBIDOS = None


def _vs_subidos():
    """🎚️ LO QUE DLX SUBIÓ EN EL DASHBOARD (11/11/2026: «los fondos de cada tarjeta, de su en vivo»). `{}` si no se puede
    preguntar —el self-check, sin red, o el Worker que no contesta—: entonces vale el del repo."""
    global _VS_SUBIDOS
    if _VS_SUBIDOS is None:
        _VS_SUBIDOS = {}
        if '--auto' not in sys.argv:
            try:
                import requests
                import avisar as AV
                r = requests.get(AV.WORKER + '/avisos/vs-fondos', timeout=8)
                v = r.json() if r.ok else {}
                # 🎚️ lo de Dlx (una URL de R2) o, si no subió nada, lo que eligió el staff del servidor entre los aprobados
                # (16/11/2026, «repo:vs:ffa» o «repo:ev:ffa»: uno de bot/vs_fondos o de bot/eventos_fondos)
                _VS_SUBIDOS = {k: u for k, u in (v or {}).items() if isinstance(u, str)
                               and (u.startswith('https://pub-') or re.fullmatch(r'repo:(vs|ev):[a-z]{2,6}', u))}
            except Exception:                            # noqa: BLE001
                _VS_SUBIDOS = {}
    return _VS_SUBIDOS


def _fondo_vs(sv):
    """🌆 EL FONDO ORIGINAL DEL VS DE UN SERVIDOR (Dlx, 04/11/2026: «the background of each server should be original and
    not the same as the card»): una escena propia en `bot/vs_fondos/<sv>.jpg`, que no sale de su tarjeta. `url(...)` o `''`.
    🎚️ Si Dlx subió otra en el Dashboard, va ésa (`_vs_subidos()`); si no se puede bajar, la del repo."""
    u = _vs_subidos().get(str(sv or '').upper())
    # 🎚️ uno de los aprobados, elegido por el staff de su servidor desde su panel (16/11/2026)
    if u and u.startswith('repo:'):
        _, cual, otro = u.split(':')
        p = os.path.join(BASE, 'bot', 'vs_fondos' if cual == 'vs' else 'eventos_fondos', '%s.jpg' % otro)
        if os.path.exists(p):
            with open(p, 'rb') as f:
                return 'url(data:image/jpeg;base64,%s) center/cover no-repeat' % base64.b64encode(f.read()).decode('ascii')
        u = ''
    if u:
        try:
            import requests
            r = requests.get(u, timeout=15)
            if r.ok and r.content:
                tipo = (r.headers.get('content-type') or 'image/jpeg').split(';')[0]
                return 'url(data:%s;base64,%s) center/cover no-repeat' % (tipo, base64.b64encode(r.content).decode('ascii'))
        except Exception:                                # noqa: BLE001
            pass
    p = os.path.join(BASE, 'bot', 'vs_fondos', '%s.jpg' % str(sv or '').lower())
    if not sv or not os.path.exists(p):
        return ''
    with open(p, 'rb') as f:
        return 'url(data:image/jpeg;base64,%s) center/cover no-repeat' % base64.b64encode(f.read()).decode('ascii')


def camiseta(d):
    """👕 CÓMO SE VISTE UN VS DE ESE SERVIDOR (Dlx, 04/11/2026: «me gustaría que sea relacionada a cada servidor más»). Antes el
    fondo salía del color de la letra de cada uno, así que un mismo servidor se veía distinto en cada cruce y el servidor
    era un logo chiquito abajo. Ahora el fondo es SU CAMISETA —el mármol y el templo de la Academia, la pared de Urban, la
    galaxia de DDF, el laurel de FVS—, y la costura y el VS llevan SU color. `{fondo, capa, placa, sobre_placa, costura,
    a, b}`, donde `a` y `b` son los colores de los dos lados: siempre uno de cada lado que se distingan y se lean sobre
    negro. Un servidor sin camiseta (FDS, LKR) va con unas bandas hechas de su color."""
    sv = str(d.get('sv') or '')
    base_sv = d.get('color') or '#26045B'
    de = _defs_camisetas().get(sv) if sv else None
    if de:
        acento, base, fondo, capa = de[0], de[1], de[2], de[3]
        # 🧱 lo que está dibujado para una carta de 300 de ancho (la pared de Urban, el templo de la Academia, el laurel de
        # FVS) se repite a lo ancho y apoyado abajo: un SVG conserva su proporción, y estirado quedaba como un bloque en el medio
        fondo = re.sub(r'0 0/\s*300px\s+(\d+)px\s+no-repeat',
                       lambda m: '0 100%%/%dpx %dpx repeat-x' % (VS_GESTO, round(int(m.group(1)) * VS_GESTO / 300)), fondo)
    else:
        base = _mezcla(base_sv, '#030304', 0.45)
        acento = base_sv
        fondo = ('linear-gradient(146deg,%s 0 54%%,%s 54%% 58%%,%s 58%% 100%%)'
                 % (_mezcla(base_sv, '#030304', 0.35), _mezcla(base_sv, '#FFFFFF', 0.25), _mezcla(base_sv, '#030304', 0.72)))
        capa = ''
    # 🎨 el color de la placa del VS y la costura: su acento; si es casi blanco, su color de base (el blanco no dice de quién es)
    placa = acento if _luz(acento) < 0.72 or _luz(base) < 0.03 else base
    # los dos lados: el acento (o, si es muy oscuro para leerse sobre negro, aclarado) y el blanco
    a = acento if _luz(acento) >= 0.18 else _mezcla(acento, '#FFFFFF', 0.55)
    if _luz(a) > 0.72:
        a = _mezcla(base_sv if _luz(base_sv) < 0.72 else base, '#FFFFFF', 0.25)
        if _luz(a) < 0.18:
            a = _mezcla(a, '#FFFFFF', 0.45)
    escena = _fondo_vs(sv)
    if escena:
        fondo, capa = escena, ''
    if sum((x - y) ** 2 for x, y in zip(_rgb(a), _rgb('#F6F6F6'))) ** 0.5 < 90:
        a = _mezcla(a, '#030304', 0.35)          # un acento casi blanco (FVS) no se distingue del lado blanco
    return {'fondo': fondo, 'capa': capa, 'placa': placa, 'sombra': 0 if escena else 0.34,
            'luz': placa, 'luz_m': _mezcla(placa, '#030304', 0.6), 'luz_f': _mezcla(placa, '#030304', 0.86),
            'sobre_placa': '#030304' if _luz(placa) > 0.30 else '#F6F6F6',
            'costura': '#030304' if _luz(placa) > 0.62 else '#F6F6F6',
            'a': a, 'b': '#F6F6F6'}


def _css_suelo(ca):
    """El CSS de lo que comparten los dos armados del VS: el suelo con la camiseta, el pronóstico, el escudo y el evento."""
    return """
#c{width:1200px;height:675px;position:relative;overflow:hidden;background:#030304;color:#F6F6F6}
#c .cami,#c .cami-capa,#c .sombra,#c .costura{position:absolute;inset:0}
#c .cami{background:%(fondo)s}
#c .cami-capa{%(capa)s}
#c .sombra{background:rgba(3,3,4,%(sombra)s);clip-path:polygon(55.5%% 0,100%% 0,100%% 100%%,44.5%% 100%%)}
#c .costura{background:%(placa)s;clip-path:polygon(54.7%% 0,56.3%% 0,45.3%% 100%%,43.7%% 100%%)}
#c .costura.dentro{background:%(costura)s;clip-path:polygon(55.2%% 0,55.8%% 0,44.8%% 100%%,44.2%% 100%%)}
#c .et{text-transform:uppercase}
#c .pr{position:absolute;left:32px;right:32px;top:20px;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:14px;align-items:center}
#c .pr>b{font-weight:900;font-size:40px;line-height:1;background:#030304;padding:5px 10px 4px;min-width:62px;text-align:center}
#c .pr-b{position:relative;height:22px;background:#030304}
#c .pr-b i{position:absolute;top:0;bottom:0}
#c .pr-b i.l{left:0;clip-path:polygon(0 0,100%% 0,calc(100%% - 14px) 100%%,0 100%%)}
#c .pr-b i.r{right:0;clip-path:polygon(14px 0,100%% 0,100%% 100%%,0 100%%)}
#c .pr-b .et{position:absolute;top:26px;transform:translateX(-50%%);white-space:nowrap;font-size:16px;letter-spacing:.1em;background:#030304;padding:3px 8px 2px}
#c .fav{position:absolute;top:66px;font-weight:900;font-style:italic;font-size:17px;line-height:1;letter-spacing:.03em;text-transform:uppercase;
  background:%(placa)s;color:%(sobre_placa)s;padding:5px 11px 4px;z-index:31}
#c .fav.izq{left:32px}
#c .fav.der{right:32px}
#c .pie.col span.fav{position:static;background:%(placa)s;color:%(sobre_placa)s;font-size:12px;padding:3px 8px 2px;margin-top:3px}
#c .pr.nada .pr-b{background:#3A3A3E}
#c .pr.nada>b{color:#A5A5A0}
#c .pr.nada .pr-b .et{left:50%%}
#c .pr.varios{grid-template-columns:minmax(0,1fr)}
#c .pr.varios .pr-b{display:flex;gap:4px;background:none}
#c .pr.varios .pr-b i{position:static;display:block;height:100%%}
#c .gana{position:absolute;left:32px;right:32px;top:18px;display:flex;justify-content:center;z-index:50}
#c .gana b{font-weight:900;font-style:italic;line-height:1;text-transform:uppercase;background:#F6F6F6;color:#030304;padding:8px 18px 6px;
  max-width:1100px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#c .escudo{position:absolute;left:50%%;transform:translateX(-50%%);border-radius:50%%;background:#030304;object-fit:cover;box-sizing:border-box;
  border:4px solid %(placa)s;box-shadow:0 0 0 3px #030304;z-index:32}
#c .sigla{display:grid;place-items:center;font-weight:900;color:#F6F6F6}
#c .evento{position:absolute;left:50%%;bottom:10px;transform:translateX(-50%%);max-width:336px;box-sizing:border-box;background:#030304;padding:6px 14px 6px;text-align:center;z-index:30}
#c .evento b{display:block;font-weight:800;font-size:17px;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-transform:uppercase}
#c .evento span{display:block;font-size:15px;line-height:1.15;letter-spacing:.1em;color:#A5A5A0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#c .sin,#c .gs{position:relative;width:300px;height:%(sc_alto)spx;flex:none}
#c .sc-marco,#c .sc-in{position:absolute;left:0;top:%(sc_cuerpo)spx;width:300px;height:405px}
#c .sc-marco{background:%(placa)s}
#c .sc-in{transform:scale(.97);background:radial-gradient(ellipse 72%% 52%% at 50%% 40%%,%(luz)s 0%%,%(luz_m)s 52%%,%(luz_f)s 100%%);overflow:hidden}
#c .sc-rayos{position:absolute;inset:0;background:repeating-conic-gradient(from 0deg at 50%% 40%%,rgba(255,255,255,.09) 0 7deg,transparent 7deg 17deg)}
#c .sil{position:absolute;left:18px;width:264px;object-fit:contain;object-position:50%% 100%%}
#c .sc-fila{display:flex;align-items:center;gap:8px}
#c .sc-stats{display:flex;gap:16px}
#c .sc-stats span{display:flex;flex-direction:column;align-items:center;font-weight:800;font-size:10px;letter-spacing:.08em;line-height:1.1;text-transform:uppercase;color:#A5A5A0}
#c .sc-stats b{font-weight:900;font-size:17px;letter-spacing:0;color:#F6F6F6;line-height:1.05;text-transform:none}
#c .ov{display:flex;align-items:baseline;gap:4px;color:#A5A5A0;border:1.5px solid #4a4a4e;padding:1px 9px 0;font-weight:800;font-size:12px;letter-spacing:.08em;line-height:21px}
#c .ov b{font-weight:900;font-size:17px;color:#F6F6F6;letter-spacing:0}
#c .sc-pie{position:absolute;left:0;right:0;top:270px;bottom:0;background:#08080b;border-top:4px solid %(placa)s;display:flex;flex-direction:column;align-items:center;gap:7px;padding-top:10px}
#c .sc-pie b{font-weight:900;line-height:1.05;text-transform:uppercase;max-width:262px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#F6F6F6}
#c .sc-tag{font-weight:800;font-size:13px;letter-spacing:.14em;line-height:21px;text-transform:uppercase;color:#A5A5A0;border:1.5px solid #4a4a4e;padding:1px 10px 0}
#c .ul-m{position:absolute;right:22px;bottom:16px;height:36px;width:auto;z-index:30;filter:drop-shadow(0 1px 3px #000)}
#c .t-m{position:absolute;left:24px;bottom:16px;font-weight:900;font-style:italic;font-size:32px;line-height:36px;color:#F6F6F6;z-index:30;text-shadow:0 1px 4px #000}
#c .sc-esc{position:absolute;left:50%%;top:%(esc_top)spx;width:%(esc_lado)spx;height:%(esc_lado)spx;transform:translateX(-50%%);border-radius:50%%;object-fit:cover;background:#030304;
  border:3px solid %(placa)s;box-shadow:0 0 0 2px #030304}
#c .fl{height:.75em;width:auto;vertical-align:.04em;margin-left:6px}
#c .perdio{filter:grayscale(1) brightness(.92);opacity:.78}
""" % dict(ca, sc_alto=SC_ALTO, sc_cuerpo=SC_CUERPO,
           # el escudo: la caja con su borde de 3 px adentro del anillo oscuro de 2, así el círculo entero mide lo de la carta real
           esc_top=SC_ESC[0] + 2, esc_lado=SC_ESC[1] - 2 * 2 - 2 * 3)


def _linea_html(p1, p2, ancho=10, adentro=3.5, horizontal=False):
    """Una línea entre dos puntos, de borde a borde: la banda del color del servidor y su núcleo. En píxeles, como la imagen."""
    def banda(m):
        if horizontal:
            return 'polygon(0 %.1fpx,1200px %.1fpx,1200px %.1fpx,0 %.1fpx)' % (p1 - m, p2 - m, p2 + m, p1 + m)
        return 'polygon(%.1fpx 0,%.1fpx 0,%.1fpx 675px,%.1fpx 675px)' % (p1 - m, p1 + m, p2 + m, p2 - m)
    return ('<div class="costura" style="clip-path:%s"></div><div class="costura dentro" style="clip-path:%s"></div>' % (banda(ancho), banda(adentro)))


def colores_lados(ca, S):
    """🎨 Un color por lado, sin dos parecidos (Dlx, 04/11/2026: en la Academia el amarillo del 1.º se confundía con el fijo del
    4.º). Los dos primeros son los del servidor; los demás, de `COLORES_LADO`, el que más se separe de los que ya están."""
    def dist(p, q):
        return sum((x - y) ** 2 for x, y in zip(_rgb(p), _rgb(q))) ** 0.5
    cols = [ca['a'], ca['b']]
    while len(cols) < S:
        cols.append(max((c for c in COLORES_LADO if c not in cols), key=lambda c: min(dist(c, o) for o in cols)))
    return cols


def _suelo_html(lineas='', sombras=None):
    """El fondo y las líneas. Sin nada, la costura del mano a mano. Con `lineas`, ésas: una línea por cada frontera entre lados.
    `sombras` son los `clip-path` de los lados que van más oscuros, para los servidores sin escena propia."""
    if not lineas:
        return '<div class="cami"></div><div class="cami-capa"></div><div class="sombra"></div><div class="costura"></div><div class="costura dentro"></div>'
    somb = ''.join('<div class="sombra" style="clip-path:%s"></div>' % c for c in (sombras or []))
    return '<div class="cami"></div><div class="cami-capa"></div>%s%s' % (somb, lineas)


def _escudo_html(d, tam, top):
    estilo = 'width:%dpx;height:%dpx;top:%dpx' % (tam, tam, top)
    if d.get('logo'):
        return '<img class="escudo" style="%s" src="%s" alt="">' % (estilo, d['logo'])
    # un servidor sin logo: su sigla en el mismo círculo
    return '<div class="escudo sigla" style="%s;font-size:%dpx">%s</div>' % (estilo, tam // 3, _e(str(d.get('sv') or d.get('nombre') or '')[:4]))


_UL_VS = None


def _esquinas_html():
    """🏷️ El logo de Under Legends en blanco en una esquina de abajo y la temporada en la otra (Dlx, 04/11/2026). La temporada
    sale de `comun/temporada.py`, el único lugar: cuando arranque la T2 cambia sola."""
    global _UL_VS
    if _UL_VS is None:
        try:
            with open(os.path.join(BASE, '01_Temporada', 'ul_blanco.png'), 'rb') as f:
                _UL_VS = 'data:image/png;base64,' + base64.b64encode(f.read()).decode('ascii')
        except OSError:
            _UL_VS = ''
    from comun.temporada import SELLO
    ul = '<img class="ul-m" src="%s" alt="">' % _UL_VS if _UL_VS else ''
    return '%s<span class="t-m">%s</span>' % (ul, _e(SELLO))


def _evento_html(v, d):
    ev = re.sub(r'[_*~`#>]+', ' ', str(v.get('ev') or '')).strip() or str(d.get('nombre') or 'Liga Global')
    if len(ev) > 34:
        ev = ev[:33].rstrip() + '…'
    return ('<div class="evento"><b style="font-size:%dpx">%s</b><span class="et">%s</span></div>'
            % (_px_nombre(ev, 400, 17, 12), _e(ev), _e(str(v.get('ronda') or d.get('nombre') or '')[:30])))


def _bandera_vs(fl):
    cps = [ord(c) - 0x1F1E6 for c in str(fl or '')]
    if len(cps) != 2 or not all(0 <= c < 26 for c in cps):
        return ''
    try:
        from comun import banderas as BA
        src = BA.src(''.join(chr(97 + c) for c in cps))
    except Exception:                                    # noqa: BLE001
        src = ''
    return ' <img class="fl" src="%s" alt="">' % src if src else ''


_SILS = {}
#: 📏 `figura: (alto, cuánto se hunde en el panel)`. Los cuatro dibujos no tienen la misma escala: uno es un primer plano y otro
#: el cuerpo entero, así que con el mismo alto el primero parecía el doble. Los bustos se hunden para esconder su corte recto;
#: el de cuerpo entero apoya los pies justo sobre el panel. Medido con su tinta en `_self_check()`.
SIL_ALTO = {0: (222, 10), 1: (190, 10), 2: (222, 0), 3: (222, 10)}
SIL_PANEL = 270
#: 📐 LA CARTA DE QUIEN NO TIENE CARTA MIDE LO MISMO QUE UNA CARTA DE SERVIDOR DE VERDAD (19/11/2026, Dlx: «posiciona bien
#: todo porque hay cosas que se mueven»). Medido sobre las exportadas que están en R2 (1200 × 1839, o sea 300 × 459,75): el
#: cuerpo de pico (300 × 405) empieza a 54,75 y el escudo es un círculo de 75,5 con el borde de arriba a 22,5, contando el
#: anillo oscuro. La de antes tenía 300 × 440, el cuerpo a 30 y un escudo de 60: en la misma caja salía un 4,5 % más
#: grande y más arriba que la carta de al lado, y en un abanico la de al lado le tapaba los números
SC_ALTO = 459.75
SC_CUERPO = 54.75
SC_ESC = (22.5, 75.5)
#: hasta dónde baja el escudo dentro del cuerpo: la figura no puede arrancar más arriba (`_self_check()`)
SC_ESC_ADENTRO = SC_ESC[0] + SC_ESC[1] - SC_CUERPO


def _sil_vs(n):
    """🕴️ LA FIGURA SIN CARTA, CENTRADA POR SU CUERPO. Los cuatro dibujos de `comun/sin_foto.py` traen márgenes distintos y
    uno con el brazo estirado: centrados por su caja, cada cuerpo quedaba para otro lado y flotando (Dlx, 04/11/2026: «fix
    the position of the persons»). Acá se recorta a la tinta y se centra en el medio de su masa, con el pie abajo de todo:
    así apoyan sobre el panel, y a los bustos no se les ve el corte. Negra, como en las tarjetas."""
    from comun import sin_foto as SF
    i = SF.cual(n)
    if i not in _SILS:
        d = SF.FIGURAS[i][1]
        puntos = []
        for sub in d.split('M'):
            xs = [float(x) for x in re.findall(r'-?\d+\.?\d*', sub)]
            if len(xs) >= 6:
                puntos.append(list(zip(xs[0::2], xs[1::2])))
        # el centro de masa del contorno más grande (fórmula del polígono)
        grande = max(puntos, key=len)
        a = cx = 0.0
        for (x0, y0), (x1, y1) in zip(grande, grande[1:] + grande[:1]):
            t = x0 * y1 - x1 * y0
            a += t
            cx += (x0 + x1) * t
        cx = cx / (3 * a) if a else 0.0
        todos = [p for q in puntos for p in q]
        x_min, x_max = min(p[0] for p in todos), max(p[0] for p in todos)
        y_min, y_max = min(p[1] for p in todos), max(p[1] for p in todos)
        medio = max(cx - x_min, x_max - cx)
        svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="%.1f %.1f %.1f %.1f" preserveAspectRatio="xMidYMax meet">'
               '<path fill="#050507" fill-rule="evenodd" d="%s"/></svg>' % (cx - medio, y_min, 2 * medio, y_max - y_min, d))
        _SILS[i] = 'data:image/svg+xml;base64,' + base64.b64encode(svg.encode('utf-8')).decode()
    return _SILS[i]


def _carta_sin(y, d, clase, k=1.0):
    """🃏 LA CARTA DE QUIEN NO TIENE CARTA (Dlx, 04/11/2026: «we could improve that card»). Antes era una caja negra con una
    figura blanca: se leía como un error. Ahora es un retador misterioso con la forma de la carta de Servidor (`siluetas.PICO`):
    la figura negra a contraluz, los rayos y el marco del color del servidor, y abajo su nombre. Lleva su número sólo si lo tiene.
    `k` escala la carta entera, así se ve igual en un mano a mano que en un 8 contra 1."""
    from comun import siluetas as SIL
    from comun import sin_foto as SF
    n = str(y.get('n') or '¿?')
    ovr = '<span class="ov"><b>%d</b>OVR</span>' % y['ovr'] if y.get('ovr') else ''
    esc = '<img class="sc-esc" src="%s" alt="">' % d['logo'] if d.get('logo') else ''
    # 📊 lo que se sabe de quien todavía no tiene carta: lo que no sabe, no se dibuja (`sin dato no hay pieza`)
    stats = ''.join('<span><b>%s</b>%s</span>' % (v, t) for v, t in (
        (int(y.get('ev') or 0), 'Eventos'),
        ('%d/%d' % (int(y.get('dg') or 0), int(y.get('dt') or 0)), 'Duelos') if y.get('dt') else (0, ''),
        (int(y.get('pod') or 0), 'Podios')) if v and t)
    stats = '<div class="sc-stats">%s</div>' % stats if stats else ''
    alto, hunde = SIL_ALTO.get(SF.cual(n), (222, 10))
    lugar = 'top:%dpx;height:%dpx' % (SIL_PANEL + hunde - alto, alto)
    forma = "clip-path:path('%s')" % SIL.PICO.d
    return ('<div class="%s" style="zoom:%.3f"><div class="sc-marco" style="%s"></div><div class="sc-in" style="%s">'
            '<i class="sc-rayos"></i><img class="sil" style="%s" src="%s" alt=""><div class="sc-pie"><b style="font-size:%dpx">%s%s</b>'
            '<div class="sc-fila"><span class="sc-tag">Sin tarjeta</span>%s</div>%s</div></div>%s</div>'
            % (clase, k, forma, forma, lugar, _sil_vs(n), _px_nombre(n, 260, 34, 13, bool(y.get('fl'))), _e(n), _bandera_vs(y.get('fl')), ovr, stats, esc))


def _por_txt(por):
    """🧮 con qué se hizo la cuenta, en la imagen. ⚠️ EL OVR DEL PRONÓSTICO ES EL DE TEMPORADA y la carta que se ve puede ser la
    de ese servidor, con OTRO número: «por OVR» al lado de un 76 hace creer que es ése."""
    return 'OVR de temporada' if str(por).startswith('OVR') else 'Score'


def favorito(ps):
    """⭐ QUIÉN VA DE FAVORITO, DEL MISMO PRONÓSTICO DE LA BARRA (Dlx, 04/11/2026: «señalar si uno es favorito o no»).
    `(índice del lado, texto)` o `None` si están parejos: con menos de 12 puntos de diferencia (56 a 44) no hay favorito, y
    decir que lo hay sería inventarlo. Con 50 puntos (75 a 25) es «GRAN FAVORITO». Sirve para dos lados o para más: se mide
    al primero contra el segundo."""
    if not ps or len(ps) < 2:
        return None
    orden = sorted(range(len(ps)), key=lambda i: -ps[i])
    dif = ps[orden[0]] - ps[orden[1]]
    if dif < 12:
        return None
    return orden[0], ('Gran favorito' if dif >= 50 else 'Favorito')


def _favorito_html(ps):
    f = favorito(ps)
    if not f:
        return ''
    return '<span class="fav %s">%s</span>' % ('izq' if f[0] == 0 else 'der', f[1])


def _px_nombre(n, ancho, tope, piso=11, fl=False):
    """🔤 el tamaño para que un nombre entre en UNA línea de ese ancho: una mayúscula de Archivo 900 ocupa ~0,9 de su tamaño
    (medido con «PUBLICENEMYNUMEROUNO»). Se achica en vez de partirse a la mitad."""
    return max(piso, min(tope, int(ancho / (0.9 * max(1, len(str(n or '')) + (2 if fl else 0))))))


def _pasan_txt(nombres):
    """«Oasis pasa», «Ana y Beto pasan», «Ana, Beto y 2 más pasan»."""
    ns = [str(x) for x in nombres if x]
    if not ns:
        return 'Pasa'
    if len(ns) == 1:
        return '%s pasa' % ns[0]
    if len(ns) == 2:
        return '%s y %s pasan' % (ns[0], ns[1])
    return '%s, %s y %d más pasan' % (ns[0], ns[1], len(ns) - 2)


def html_vs_grupos(v, d):
    """🖼️ EL VS DE LOS OTROS FORMATOS: 2v2, 1v3, 8v1 del Multiverse y los «todos contra todos» (1v1v1). `v['grupos']`
    son los lados, cada uno una lista de `{n, fl, ovr, sc, rg, forma, carta}`; `v['gano']`, si ya se decidió, los lados
    que pasaron (pueden pasar varios, de a uno).

    🧩 LA TERCERA VUELTA (04/11/2026, Dlx: «adaptado para todo tipo de situaciones»): las mismas piezas y en los mismos
    lugares que el mano a mano —la camiseta del servidor (`camiseta()`), el pronóstico arriba, el evento abajo—, y fuera lo
    que la carta ya dice (la letra). Con dos lados, cada uno en su mitad, con su escudo y el VS en el medio; con tres o más,
    una columna por lado con un VS chico entre cada una y el % al pie. Las cartas se acomodan solas (`acomodar()`): con
    tres apenas se superponen, para no taparles el número. Quien no tiene carta lleva nombre, bandera y OVR en su silueta.

    ✂️ UNA LÍNEA POR FRONTERA (Dlx, 04/11/2026: «si hay 3 equipos deberían haber 2 líneas… si son 4 podríamos hacer 2 líneas y
    poner cada uno en un cuadrante»). Con 3 y 5 lados, una línea entre cada columna, con su VS encima. Con 4, dos líneas que
    se cruzan y un lado en cada cuadrante, con el escudo y el VS en el cruce: cada lado lleva su dato al lado de sus cartas,
    porque en un cuadrante no hay alto para ponerlo abajo."""
    grupos = [[y for y in (g or []) if y] for g in (v.get('grupos') or [])]
    grupos = [g for g in grupos if g][:5]
    S = len(grupos)
    ca = camiseta(d)
    cols = colores_lados(ca, max(S, 2))
    gano = [i for i in (v.get('gano') if isinstance(v.get('gano'), list) else []) if isinstance(i, int) and 0 <= i < S]

    # 📐 las cartas y su pie van juntos y centrados en el alto que queda: con el pie fijo abajo, un 3 vs 3 dejaba un hueco
    # grande entre las cartas y su dato. Lo que manda es el lado más alto, para que los dos pies queden a la misma altura
    TECHO, PISO = (92, 612) if S == 2 else (116, 612)
    H = 466 if S == 2 else 374
    PIE_ALTO = 42 if S == 2 else 106
    ys = pies = None
    if S == 2:
        zonas = [(28, 470), (702, 470)]
    elif S == 4:
        # en orden: arriba a la izquierda, arriba a la derecha, abajo a la izquierda, abajo a la derecha. Las cartas por afuera,
        # el dato hacia el cruce, y los costados libres para el logo de UL y la temporada
        H = 252 if gano else 268
        arriba_y = 72 if gano else 50
        zonas = [(70, 320), (810, 320), (70, 320), (810, 320)]
        pies = [(396, 144), (660, 144), (396, 144), (660, 144)]
        ys = [arriba_y, arriba_y, 360, 360]
    else:
        vsw = 48
        W = (1136 - (S - 1) * vsw) / max(1, S)
        zonas = [(32 + i * (W + vsw), W) for i in range(S)]

    def medida(g, W):
        con_tira = len(g) <= 2 and S == 2
        return con_tira, acomodar(len(g), W, H, ratio=0.685 / (1 + TIRA) if con_tira else 0.685, solapa=0.08 if len(g) == 3 else 0.2)

    def alto_lado(g, W):
        filas, _c, h, _w, _p = medida(g, W)[1]
        return filas * h + (filas - 1) * 12

    hmax = H if S == 4 else max(alto_lado(g, z[1]) for g, z in zip(grupos, zonas))
    y0 = TECHO + max(0, (PISO - TECHO - hmax - PIE_ALTO) / 2)
    pie_y = y0 + hmax + 8

    def tira(y, w):
        """🧾 debajo de la carta, sólo con uno o dos por lado (con más no entra): sus últimos 5 duelos"""
        forma = re.sub(r'[^GP]', '', str(y.get('forma') or ''))[-5:]
        if not forma:
            return ''
        q = max(8, min(22, int((w - 12) / 6)))
        return '<div class="gt">%s</div>' % ''.join('<i class="%s" style="width:%dpx"></i>' % ('g' if c == 'G' else 'p', q) for c in forma)

    def lado(gi, g, x0, W, yb=None):
        yb = y0 if yb is None else yb
        con_tira, (filas, c, h, w, paso) = medida(g, W)
        alto_carta = w / 0.685
        alto_total = filas * h + (filas - 1) * 12
        perdio = ' perdio' if gano and gi not in gano else ''
        out = []
        for i, y in enumerate(g):
            fila, col = divmod(i, c)
            en_fila = min(c, len(g) - fila * c)
            ancho_fila = w + (en_fila - 1) * paso
            left = x0 + (W - ancho_fila) / 2 + col * paso
            top = yb + (hmax - alto_total) / 2 + fila * (h + 12)
            gira = ''
            if paso < w:
                off = col - (en_fila - 1) / 2
                gira = 'transform:translateY(%.1fpx) rotate(%.1fdeg);' % (abs(off) * 5, max(-7, min(7, off * 3)))
            caja = 'left:%.1fpx;top:%.1fpx;width:%.1fpx;height:%.1fpx;z-index:%d;%s' % (left, top, w, h, 10 + i, gira)
            if y.get('carta'):
                carta = '<img class="gc" style="height:%.1fpx" src="%s" alt="">' % (alto_carta, _e(y['carta']))
            else:
                # 📐 la misma escala que la imagen de una carta de verdad en esta caja (`SC_ALTO`): así quedan del mismo tamaño
                carta = '<div class="gh" style="height:%.1fpx">%s</div>' % (alto_carta, _carta_sin(y, d, 'gs', min(w / 300, alto_carta / SC_ALTO)))
            out.append('<div class="gi%s" style="%s">%s%s</div>' % (perdio, caja, carta, tira(y, w) if con_tira else ''))
        return ''.join(out)

    pr = prob_lados(grupos)
    # debajo de cada lado, el MISMO número con el que se hizo la cuenta: si el pronóstico salió por Score, el Score
    campo, etiqueta = ('sc', 'Score') if pr and pr[1].startswith('Score') else ('ovr', 'OVR temp.')

    def prom(g):
        xs = [float(y.get(campo) or 0) for y in g if float(y.get(campo) or 0) > 0]
        return int(round(sum(xs) / len(xs))) if xs else 0

    def pie(i, g, x0, W, tope=None):
        tope = pie_y if tope is None else tope
        o = prom(g)
        # 🔴 EL PROMEDIO ESCONDÍA A LOS QUE NO TIENEN DATOS (02/11/2026): en un 2 vs 1 con uno solo conocido, «OVR prom.
        # 78 · 2 raperos» hacía creer que los dos promediaban 78. Ahora dice cuántos de ellos cuentan
        con = sum(1 for y in g if float(y.get(campo) or 0) > 0)
        quien = (('%d raperos' % len(g)) if con in (0, len(g)) else ('%d de %d con datos' % (con, len(g)))) if len(g) > 1 else ''
        dato = ' · '.join(x for x in (('%s %d' % (etiqueta, o) if len(g) == 1 else '%s prom. %d' % (etiqueta, o)) if o
                                       else 'Sin datos en la Liga', quien) if x)
        if S == 2:
            return '<div class="pie" style="left:%.1fpx;width:%.1fpx;top:%.1fpx"><span>%s</span></div>' % (x0, W, pie_y, _e(dato))
        pct = ('%d%%' % pr[0][i]) if pr else '??'
        if gano:
            pct = 'PASA' if i in gano else '—'
        f = favorito(pr[0]) if pr and not gano else None
        fav = '<span class="fav">%s</span>' % f[1] if f and f[0] == i else ''
        # 🧾 los últimos duelos, si el lado es una persona (la carta no los dice): los de un equipo no serían de nadie
        cuadros = tira(g[0], 110) if len(g) == 1 else ''
        # el favorito va abajo: arriba corría su % y los de cada columna dejaban de quedar a la misma altura
        return ('<div class="pie col" style="left:%.1fpx;width:%.1fpx;top:%.1fpx"><b style="color:%s">%s</b><span>%s</span>%s%s</div>'
                % (x0, W, tope, cols[i % len(cols)] if pr or (gano and i in gano) else '#A5A5A0', pct, _e(dato), cuadros, fav))

    partes = []
    lineas, sombras = '', None
    if S == 4:
        for i, (g, (x0, W)) in enumerate(zip(grupos, zonas)):
            partes.append(lado(i, g, x0, W, ys[i]))
            partes.append(pie(i, g, pies[i][0], pies[i][1], ys[i] + H / 2 - 54))
        # dos líneas que se cruzan en el medio: la de arriba a abajo, con la misma inclinación que la del mano a mano
        lineas = _linea_html(640, 560) + _linea_html(362, 322, horizontal=True)
        sombras = ['polygon(640px 0,1200px 0,1200px 322px,600px 342px)', 'polygon(0 362px,600px 342px,560px 675px,0 675px)']
    else:
        CAIDA = 30                               # cuánto se inclinan: menos que en el mano a mano, para pasar entre las cartas
        cy = y0 + hmax / 2
        bordes = []
        for i, (g, (x0, W)) in enumerate(zip(grupos, zonas)):
            partes.append(lado(i, g, x0, W))
            partes.append(pie(i, g, x0, W))
            if S > 2 and i:
                xc = x0 - 24
                bordes.append(xc)
                lineas += _linea_html(xc + CAIDA, xc - CAIDA, ancho=7, adentro=2.5)
                # el VS, sobre su línea a la altura de las cartas
                partes.append('<div class="vs chico" style="left:%.1fpx;top:%.1fpx">VS</div>' % (xc + CAIDA - 2 * CAIDA * cy / 675 - 20, cy - 20))
        if S > 2:
            cortes = [(-99, -99)] + [(b + CAIDA, b - CAIDA) for b in bordes] + [(1300, 1300)]
            sombras = ['polygon(%dpx 0,%dpx 0,%dpx 675px,%dpx 675px)' % (cortes[i][0], cortes[i + 1][0], cortes[i + 1][1], cortes[i][1])
                       for i in range(1, len(cortes) - 1, 2)]

    # ── arriba: el pronóstico o quién pasó ──
    if gano:
        ns = [y.get('n') for i in gano for y in grupos[i]]
        txt = _pasan_txt(ns)
        arriba = '<div class="gana"><b style="font-size:%dpx">%s</b></div>' % (_px_nombre(txt, 1040, 44 if S == 2 else 34, 22), _e(txt))
    elif S == 2 and pr:
        arriba = ('<div class="pr"><b style="color:%s">%d%%</b><div class="pr-b"><i class="l" style="width:%d%%;background:%s"></i>'
                  '<i class="r" style="width:calc(%d%% - 6px);background:%s"></i><span class="et" style="left:%d%%">Pronóstico · por %s</span>'
                  '</div><b style="color:%s">%d%%</b></div>%s' % (cols[0], pr[0][0], pr[0][0], cols[0], pr[0][1], cols[1],
                                                                   min(84, max(16, pr[0][0])), _por_txt(pr[1]), cols[1], pr[0][1], _favorito_html(pr[0])))
    elif S == 2:
        arriba = '<div class="pr nada"><b>??</b><div class="pr-b"><span class="et">Pronóstico: sin datos de un lado</span></div><b>??</b></div>'
    elif pr:
        arriba = ('<div class="pr varios"><div class="pr-b">%s</div></div>'
                  % ''.join('<i style="flex:%d 1 0;background:%s"></i>' % (p, cols[i % len(cols)]) for i, p in enumerate(pr[0])))
    else:
        # ✂️ con cuatro, el título va arriba entre los dos cuadrantes (a 52 px) y tapaba este renglón (de 46 a 68): sube a la
        # altura de la barra, que sin datos no se dibuja (19/11/2026, en GRISELDA TIME VOL. 7 se leía «PI… TODOS CONTRA TODOS …O»)
        arriba = ('<div class="pr varios nada%s"><div class="pr-b"><span class="et">Pronóstico: sin datos de un lado</span></div></div>'
                  % (' cuatro' if S == 4 else ''))

    # ── el medio: el escudo, el VS y la historia. Con tres o más lados, una fila arriba y el escudo en la esquina ──
    formato = ' VS '.join(str(len(g)) for g in grupos) if S == 2 else ''
    chips = ''.join(x for x in (
        '<span class="fmt">%s</span>' % _e(formato) if formato else '',
        '<span class="tit">%s</span>' % _e(v.get('titulo')) if v.get('titulo') else '',
        '<small>%s</small>' % _e(v.get('sub')) if v.get('sub') else '') if x)
    if S == 2:
        medio = ('%s<div class="vs-fondo chico2"></div><div class="vs" style="left:600px">VS</div>%s'
                 % (_escudo_html(d, 72, 176), '<div class="historia g2">%s</div>' % chips if chips else ''))
    elif S == 4:
        # 🎯 el escudo y el VS en el cruce de las dos líneas, y el título arriba, entre las cartas de los dos cuadrantes
        medio = ('%s<div class="vs chico cruce">VS</div>%s'
                 % (_escudo_html(d, 76, 300), '<div class="cab cuatro" style="top:%dpx">%s</div>' % (72 if gano else 52, '<div class="historia g3">%s</div>' % chips) if chips else ''))
    else:
        medio = '<div class="cab">%s%s</div>' % (_escudo_html(d, 44, 0), '<div class="historia g3">%s</div>' % chips if chips else '')

    css = _css_suelo(ca) + """
#c .gi{position:absolute;display:flex;flex-direction:column;align-items:stretch;transform-origin:50%% 100%%}
#c .gc{display:block;width:100%%;object-fit:contain}
#c .gh{display:flex;align-items:center;justify-content:center}
#c .pie.col .gt{margin-top:3px}
#c .gt{display:flex;gap:3px;justify-content:center;align-self:center;height:14px;margin-top:6px;background:#030304;padding:3px 6px;box-sizing:content-box}
#c .gt i{display:block;box-shadow:inset 0 0 0 2px #A5A5A0}
#c .gt i.g{background:%(a)s;box-shadow:none}
#c .vs-fondo{position:absolute;background:%(placa)s;transform:translateX(-50%%) skewX(-12deg);z-index:28}
#c .vs-fondo.chico2{left:600px;top:104px;width:150px;height:84px}
#c .vs{position:absolute;font-weight:900;font-style:italic;color:%(sobre_placa)s;letter-spacing:-.05em;z-index:29;transform:translateX(-50%%);
  top:92px;font-size:104px;line-height:1}
#c .vs.chico{width:40px;height:40px;transform:skewX(-10deg);background:%(placa)s;display:grid;place-items:center;font-size:18px;letter-spacing:-.02em;z-index:40}
#c .historia{position:absolute;background:#030304;display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 10px;text-align:center;z-index:29}
#c .historia.g2{left:600px;top:212px;width:176px;padding-top:42px;transform:translateX(-50%%);box-sizing:border-box}
#c .vs.chico.cruce{left:578px;top:370px;width:44px;height:36px;font-size:19px}
#c .cab.cuatro{max-width:410px}
#c .pr.varios.nada.cuatro .pr-b .et{top:0}
#c .cab.cuatro .historia.g3{flex-direction:column;gap:2px;max-width:410px;white-space:normal}
#c .cab{position:absolute;left:50%%;top:68px;transform:translateX(-50%%);display:flex;align-items:center;gap:12px;z-index:30;max-width:1000px}
#c .cab .escudo{position:static;transform:none;flex:none;border-width:3px}
#c .historia.g3{position:static;flex-direction:row;gap:12px;padding:6px 12px;white-space:nowrap;max-width:900px;overflow:hidden}
#c .historia .fmt{font-weight:900;font-style:italic;font-size:24px;line-height:1}
#c .historia .tit{font-weight:900;font-size:17px;line-height:1.1}
#c .historia small{font-size:14px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
#c .historia.g3 small{-webkit-line-clamp:1;display:block;overflow:hidden;text-overflow:ellipsis}
#c .pie{position:absolute;display:flex;justify-content:center;text-align:center}
#c .pie span{font-weight:800;font-size:18px;line-height:1.1;text-transform:uppercase;letter-spacing:.02em;background:rgba(3,3,4,.78);padding:6px 12px}
#c .pie.col{flex-direction:column;align-items:center;gap:2px}
#c .pie.col b{font-weight:900;font-size:30px;line-height:1;background:rgba(3,3,4,.78);padding:3px 10px}
#c .pie.col span{font-size:13px;padding:4px 8px}
""" % ca
    return ("""<!doctype html><html><head><meta charset="utf-8"><style>%s%s%s</style>%s</head><body><div id="c" class="f">
%s
%s
%s
%s
%s
%s
</div></body></html>""" % (_fuentes(), _BASE_CSS, css, _script_ancha(), _suelo_html(lineas, sombras), arriba, ''.join(partes), medio, _evento_html(v, d), _esquinas_html()))


def _cc_de_bandera(fl):
    """🇦🇷 → 'ar': las dos letras regionales de un emoji de bandera ('' si no es una)."""
    ls = [chr(ord(c) - 0x1F1E6 + 97) for c in str(fl or '') if 0x1F1E6 <= ord(c) <= 0x1F1FF]
    return ''.join(ls) if len(ls) == 2 else ''


_FONDOS_LADO = {}


def _fondo_lado(y):
    """🖼️ LA MITAD DE CADA UNO (17/11/2026, «Tus fondos» → «El VS en vivo de Discord», Dlx: «me gusta el #1»). Lo que
    eligió cada uno, como `data:` para la imagen: `bandera` (la de su país, del repo) o su imagen (sólo del bucket de la
    Liga, `fondos/`). '' es el fondo del servidor, como siempre. Lo decide `fondoVivo()` en avisos.js"""
    f = str((y or {}).get('fondo') or '')
    if f in _FONDOS_LADO:
        return _FONDOS_LADO[f] if f != 'bandera' else _fondo_bandera((y or {}).get('fl'))
    if f == 'bandera':
        return _fondo_bandera((y or {}).get('fl'))
    if not re.match(r'^https://pub-[a-z0-9]+\.r2\.dev/fondos/[a-f0-9]{24}\.(webp|jpg|png)$', f):
        return ''
    url = ''
    try:
        import requests
        r = requests.get(f, timeout=15)
        if r.ok and r.content and len(r.content) < 2_000_000:
            tipo = (r.headers.get('content-type') or 'image/jpeg').split(';')[0]
            if tipo in ('image/jpeg', 'image/png', 'image/webp'):
                url = 'data:%s;base64,%s' % (tipo, base64.b64encode(r.content).decode('ascii'))
    except Exception:                                    # noqa: BLE001
        url = ''
    _FONDOS_LADO[f] = url
    return url


def _fondo_bandera(fl):
    cc = _cc_de_bandera(fl)
    p = os.path.join(BASE, 'bot', 'paginas', 'banderas', 'xl', '%s.webp' % cc)
    if not cc or not os.path.exists(p):
        return ''
    with open(p, 'rb') as f:
        return 'data:image/webp;base64,' + base64.b64encode(f.read()).decode('ascii')


# 🛍️ LO QUE CADA UNO SE PUSO EN LA TIENDA, EN EL VS (tanda 3b, 17/11/2026): el fondo de Discord (`tfd`) y el efecto de
# carta (`tc`), que manda `vsEncolar()` como ids de pieza. El dibujo NO vive en el repo (las piezas son sorpresa hasta que
# salen): se baja de la ruta pública `/avisos/tienda-uso`, una vez por corrida. Sin él, el VS de siempre
TIENDA_USO = 'https://underlegends.pages.dev/api/avisos/tienda-uso'
_ARTE_TIENDA = None
_DATOS_URL = {}


def _arte_tienda():
    global _ARTE_TIENDA
    if _ARTE_TIENDA is None:
        _ARTE_TIENDA = {}
        try:
            import requests
            r = requests.get(TIENDA_USO, timeout=20)
            j = r.json() if r.status_code == 200 else {}
            if j.get('ok') and isinstance(j.get('p'), dict):
                _ARTE_TIENDA = {'css': str(j.get('css') or ''), 'p': j['p']}
        except Exception:                                    # noqa: BLE001
            _ARTE_TIENDA = {}
    return _ARTE_TIENDA


def _molde(pieza, campo):
    if not re.match(r'^[A-Z0-9]{1,8}$', str(pieza or '')):
        return ''
    x = (_arte_tienda().get('p') or {}).get(str(pieza)) or {}
    return str(x.get(campo) or '')


def _como_dato(url):
    """La imagen como `data:` (las máscaras de los efectos piden CORS, y la página del kit no tiene origen)"""
    if url in _DATOS_URL:
        return _DATOS_URL[url]
    out = url if str(url).startswith('data:') else ''
    if not out and re.match(r'^https://pub-[a-z0-9]+\.r2\.dev/', str(url or '')):
        try:
            import requests
            r = requests.get(url, timeout=15)
            tipo = (r.headers.get('content-type') or 'image/webp').split(';')[0]
            if r.ok and r.content and len(r.content) < 3_000_000 and tipo.startswith('image/'):
                out = 'data:%s;base64,%s' % (tipo, base64.b64encode(r.content).decode('ascii'))
        except Exception:                                    # noqa: BLE001
            out = ''
    _DATOS_URL[url] = out or url
    return _DATOS_URL[url]


def _dragon():
    p = os.path.join(BASE, 'bot', 'paginas', 'ul-blanco.png')
    try:
        with open(p, 'rb') as f:
            return "url('data:image/png;base64,%s')" % base64.b64encode(f.read()).decode('ascii')
    except OSError:
        return 'none'


# 🃏 la carta de una imagen por su dirección: la misma regla que `CUAL_SRC` de web/src/puesto.js (`.chica`, la foto con marco
# `-m`, la de Servidor de otro socio `sv-<x>`, webp o png)
_CLASE_CARTA = re.compile(r'/(temporada|competitivo|pais|servidor|sv-[a-z0-9]+)(?:-m)?(?:\.chica)?\.(?:webp|png)')
#: 📐 ancho / alto de cada carta en R2 (los de `.tj-*` en web/src/vivo.css): sólo si no se pudo medir la imagen misma
_PROPORCION = {'temporada': 900 / 1314, 'competitivo': 957 / 1479, 'servidor': 1200 / 1839, 'pais': 924 / 1230}


def _clase_carta(url):
    """`temporada` · `competitivo` · `servidor` · `pais`, o '' si la imagen no es ninguna de las cuatro (una de liga)"""
    m = _CLASE_CARTA.search(str(url or ''))
    return '' if not m else 'servidor' if m.group(1).startswith('sv-') else m.group(1)


def _efecto(y):
    """🃏 El efecto de la Tienda que lleva la carta que muestra este lado (28/11/2026: cada efecto es de UNA carta). `tc` es el
    de la Temporada y `tx` los de las otras tres (`vsEncolar()` de avisos.js). Si no se sabe qué carta es, NINGUNO (como
    `cualDe()` de puesto.js): suponer la Temporada le ponía su efecto a una carta que no lo lleva"""
    clase = _clase_carta(y.get('carta'))
    return '' if not clase else y.get('tc') if clase == 'temporada' else ((y.get('tx') or {}).get(clase) or '')


_POOL_FX = None


def _pool_fx():
    """`{clave: fila}` de los pools de Temporada y Competitivo, para lo que el lado del VS no trae (el rango, los eventos)"""
    global _POOL_FX
    if _POOL_FX is None:
        _POOL_FX = {}
        try:
            from comun.claves import clave
            for arch in ('temporada_pool.json', 'competitivo_pool.json'):
                with io.open(os.path.join(BASE, 'datos', arch), encoding='utf-8') as f:
                    for x in json.load(f) or []:
                        _POOL_FX.setdefault(clave(x.get('raw') or ''), {}).update({k: v for k, v in x.items() if v not in (None, '')} if arch.startswith('temporada')
                                                                               else {'rango': x.get('rango') or ''})
        except Exception:                                    # noqa: BLE001
            pass
    return _POOL_FX


def _vars_fx(y, d=None):
    """🎨 Los datos que leen los efectos por carta de la Tienda (28/11/2026), como en la página (`datosFx()` de
    web/src/puesto.js): el color del rango y su letra, el OVR y los eventos, el color y las estrellas del servidor de ESA
    carta y la bandera (en `data:`: la página del kit no tiene origen). Devuelve `(estilo, atributos)` para la capa"""
    st, at = [], ''
    f = _pool_fx().get(str(y.get('k') or '')) or {}
    rg = re.sub(r'[^A-Z]', '', str(y.get('rg') or f.get('rango') or ''))
    try:
        from comun.rangos import ACENTO
    except Exception:                                        # noqa: BLE001
        ACENTO = {}
    if rg in ACENTO:
        st += ['--acc:%s' % ACENTO[rg], "--rg:'%s'" % rg]
        at += ' data-rg="%s"' % rg
    ovr = y.get('ovr') or f.get('ovr')
    if isinstance(ovr, (int, float)) and ovr > 0:
        st.append('--ovr:%d' % round(ovr))
    if isinstance(f.get('ev'), (int, float)) and f['ev'] > 0:
        st.append('--ev:%d' % round(f['ev']))
    m = re.search(r'/sv-([a-z0-9]+)(?:-m)?(?:\.chica)?\.webp', str(y.get('carta') or ''))
    sv = (m.group(1) if m else (d or {}).get('sv') or f.get('sv') or '').upper()
    col = (((_jdat('colores_sv_marca.json') or {}).get('usar')) or {}).get(sv)
    if col and re.match(r'^#[0-9a-fA-F]{6}$', col):
        st.append('--sv1:%s' % col)
    est = ((_jdat('estrellas.json') or {}).get('estrellas_por_servidor') or {})
    if sv in est:
        n = max(0, min(3, int(est.get(sv) or 0)))
        st.append('--est:%d' % n)
        at += ' data-est="%d"' % n
    cps = [ord(c) - 0x1F1E6 for c in str(y.get('fl') or '')]
    cc = ''.join(chr(97 + c) for c in cps) if len(cps) == 2 and all(0 <= c < 26 for c in cps) else str(f.get('cc') or '').lower()
    # 🔍 a calidad, como la página (28/11/2026): la bandera de 1280 (la de 240 si no hay), y el escudo, el logo de 512 del
    # servidor (no ampliado de la carta)
    def dato(*p):
        f = os.path.join(BASE, 'bot', 'paginas', *p)
        if not os.path.exists(f):
            return ''
        with open(f, 'rb') as fb:
            return "url('data:image/webp;base64,%s')" % base64.b64encode(fb.read()).decode('ascii')
    if re.match(r'^[a-z]{2}$', cc):
        b = dato('banderas', 'xl', cc + '.webp') or dato('banderas', 'g', cc + '.webp')
        if b:
            st += ['--bandera:' + b, '--bandera-xl:' + b]
    esc_sv = dato('logos', sv.lower() + '.webp') if re.match(r'^[A-Z0-9]{1,8}$', sv) else ''
    if esc_sv:
        st.append('--escudo:' + esc_sv)
    return ';'.join(st), at


_JDAT = {}


def _jdat(nombre):
    if nombre not in _JDAT:
        try:
            with io.open(os.path.join(BASE, 'datos', nombre), encoding='utf-8') as f:
                _JDAT[nombre] = json.load(f)
        except (OSError, ValueError):
            _JDAT[nombre] = {}
    return _JDAT[nombre]


def _proporcion(u, url):
    """📐 ancho / alto de la carta: de la imagen misma (`u`, ya en `data:`), o de su clase (`_PROPORCION`)"""
    try:
        if str(u).startswith('data:'):
            from PIL import Image
            im = Image.open(io.BytesIO(base64.b64decode(str(u).split(',', 1)[1])))
            if im.width > 0 and im.height > 0:
                return im.width / float(im.height)
    except Exception:                                        # noqa: BLE001
        pass
    return _PROPORCION.get(_clase_carta(url), _PROPORCION['temporada'])


def _script_ancha():
    """🎭 El que deja la carta con insignias del mismo tamaño que la de al lado (bot/ancha.py)"""
    import ancha
    return ancha.script()


def _usa_tienda(v):
    for c in ('a', 'b'):
        y = v.get(c) or {}
        if _molde(y.get('tfd'), 'fondo') or (y.get('carta') and _molde(_efecto(y), 'carta')):
            return True
    return False


def _css_tienda(v):
    """El CSS del arte y dónde va cada capa, sólo si algún lado tiene algo puesto"""
    if not _usa_tienda(v):
        return ''
    return _arte_tienda().get('css', '') + """
#c .mft{overflow:hidden}#c .mft-in{position:absolute;inset:0}#c .mft-in>.ta-fondo{position:absolute;inset:0}
#c .mft::after{content:"";position:absolute;inset:0;background:linear-gradient(rgba(3,3,4,.42),rgba(3,3,4,.7))}
#c .ctw{position:relative}#c .ctw .ta-carta{width:100%;height:100%;max-width:none;aspect-ratio:auto}
"""


def _mitades_html(v):
    """Las dos mitades con el fondo de cada uno, sin tapar la costura. Sin nada elegido, nada. Un fondo de Discord de la
    Tienda manda sobre el elegido en «Tus fondos» (lo compró para esto)"""
    out = ''
    for cls in ('a', 'b'):
        y = v.get(cls) or {}
        t = _molde(y.get('tfd'), 'fondo')
        if t:
            out += '<div class="mf %s mft"><div class="ta-raiz mft-in" style="--dragon:%s">%s</div></div>' % (cls, _dragon(), t)
            continue
        u = _fondo_lado(y)
        if u:
            out += '<div class="mf %s" style="background-image:linear-gradient(rgba(3,3,4,.42),rgba(3,3,4,.7)),url(%s)"></div>' % (cls, u)
    return out


_INV_CARTAS = []
_ES_DE_SV = re.compile(r'/(servidor|sv-[a-z0-9]+)\.webp')


def _inventario_cartas():
    """`datos/cartas_r2.json` (qué cartas tiene cada uno en R2), leído una vez."""
    if not _INV_CARTAS:
        try:
            _INV_CARTAS.append(json.load(io.open(os.path.join(BASE, 'datos', 'cartas_r2.json'), encoding='utf-8')))
        except (OSError, ValueError):
            _INV_CARTAS.append({})
    return _INV_CARTAS[0]


def igualar_cartas(v, inv=None):
    """🃏 EN UN VS, TODOS CON LA MISMA CLASE DE CARTA (Dlx, 23/11/2026: «si el servidor no tiene tarjetas de servidor, que
    muestre las competitivas, pero si no todos tienen la competitiva, la de temporada para todos»; «para todos los fondos en
    general de los tier 3»). `cartaDe()` de avisos.js elige persona por persona, así que un VS podía juntar la carta de
    servidor de uno con la de temporada del otro: dos cartas que miden cosas distintas, una al lado de la otra.

    · si TODOS traen la de ese servidor (`servidor.webp` o `sv-<sv>.webp`), se quedan así;
    · si no —el servidor no tiene cartas, como los tier 3, o a alguno le falta—, la competitiva si TODOS la tienen;
    · si no, la de temporada para todos (quien no la tenga sale con la silueta, como siempre).
    Devuelve una copia: lo que guardó el objeto no se toca."""
    v = json.loads(json.dumps(v))
    gente = [y for g in v['grupos'] for y in g] if v.get('grupos') else [v.get('a'), v.get('b')]
    gente = [y for y in gente if isinstance(y, dict)]
    if not gente or all(_ES_DE_SV.search(str(y.get('carta') or '')) for y in gente):
        return v
    inv = _inventario_cartas() if inv is None else inv
    clase = 'competitivo' if all(y.get('k') and 'competitivo' in (inv.get(y['k']) or {}) for y in gente) else 'temporada'
    for y in gente:
        u = (inv.get(y.get('k')) or {}).get(clase, '') if y.get('k') else ''
        # el inventario se arma en el ciclo: si todavía no la tiene pero el objeto ya mandó esa misma clase, vale
        y['carta'] = u or (y.get('carta') if '/%s.webp' % clase in str(y.get('carta') or '') else '')
    return v


def html_vs(v, d):
    """🖼️ EL VS (Dlx, 12/10/2026: «hacerlo más visual para mostrar las imágenes cuando sea un vs, o sea las tarjetas»; a
    las dos formas, «B»: una imagen armada). `v` es lo que guardó el objeto (`vsEncolar()` en avisos.js): `{ev, ronda,
    titulo, sub, h2h, gano, a, b}`, cada lado `{n, fl, ovr, sc, forma, carta, noche}`. ⚠️ Quien no tiene tarjeta sale con la
    silueta, su nombre, su bandera y su OVR: la imagen nunca queda con un lado vacío.

    🥊 LA PANTALLA DE PELEA (02/11/2026; Dlx: «mainly the one with VS», «exclude whats already in the card»): arriba el
    pronóstico con el corte en diagonal («Prediction Market Card» de 21st), las cartas inclinadas hacia la costura, un VS
    grande, en el medio la historia del cruce y, abajo de cada carta, sus últimos 5 duelos en segmentos («Energy Meter») y
    lo que hizo esta noche (`nocheVs()`). NADA de lo que la carta ya dice. Las posiciones son las que Dlx aprobó.

    👕 Y VESTIDA DE SU SERVIDOR (04/11/2026, Dlx: «que sea relacionada a cada servidor más»): `camiseta()` y su escudo
    grande arriba del VS; cada uno, con su carta de ese servidor (`cartaDe(k, sv)` en avisos.js).

    🏁 CON `gano` ('a' o 'b') ES LA IMAGEN DEL RESULTADO (`vsResultado()`): arriba «X PASA», el que perdió en gris y el
    cara a cara ya sumado. Reemplaza a la de antes en el mismo mensaje."""
    # 🃏 la misma clase de carta para todos (ver `igualar_cartas()`); la de liga (`html_vs_liga()`, sin `sv`) va aparte
    if d.get('sv'):
        v = igualar_cartas(v)
    # 🧩 los otros formatos (2v2, 1v3, 1v1v1…): su propio armado, con todas las tarjetas
    if v.get('grupos'):
        return html_vs_grupos(v, d)
    ca = camiseta(d)
    a_col, b_col = ca['a'], ca['b']
    gano = v.get('gano') if v.get('gano') in ('a', 'b') else ''

    def lado(y, cls):
        y = y or {}
        perdio = ' perdio' if gano and gano != cls else ''
        if y.get('carta'):
            # 🛍️ con un efecto de carta de la Tienda, el molde con su carta adentro (como en la página: puesto.js)
            t = _molde(_efecto(y), 'carta')
            if t:
                u = _como_dato(y['carta'])
                # 📐 CON LA FORMA DE SU CARTA (28/11/2026: Drako, con la Servidor de principal, la vio estirada y con el
                # holográfico encima). La caja era la de la Temporada (900/1314) para las cuatro: la Servidor, la Competitiva y
                # la de País salían estiradas adentro del molde. Ahora mide lo que `.carta` mediría sin efecto: entra en
                # 312 × 456, con su proporción
                # 🎭 con insignias, la forma es la del CUERPO de la carta: el efecto va sobre él, su máscara (`--carta`) sale
                # recortada y las insignias asoman por afuera (bot/ancha.py). Sin esto el efecto se estiraba hasta ellas: la
                # banda de País quedaba colgando en el aire y lo que va en el centro, corrido
                import ancha
                cu, r = ancha.dato_cuerpo(u, _clase_carta(y['carta']))
                r = r or _proporcion(u, y['carta'])
                w = min(312.0, 456.0 * r)
                u = ancha.marcar(u, _clase_carta(y['carta']))
                capa = t.replace('__CARTA__', _e(u)).replace('__FOTO__', '').replace('__N__', _e(y.get('n')))
                # 🎨 y los datos de quien es (el color de su rango, de su servidor, su bandera: `_vars_fx()`)
                vfx, afx = _vars_fx(y, d)
                return ('<div class="ld %s%s"><div class="ta-raiz ctw" style="width:%.1fpx;height:%.1fpx;--carta:url(&quot;%s&quot;);'
                        '--dragon:%s;%s"%s>%s</div></div>' % (cls, perdio, w, w / r, _e(cu or u), _dragon(), _e(vfx), afx, capa))
            return '<div class="ld %s%s"><img class="carta" src="%s" alt=""></div>' % (cls, perdio, _e(y['carta']))
        # 📐 el alto de la carta de al lado (`.carta`, 456 px): con `SC_ALTO`, las dos miden lo mismo
        return '<div class="ld %s%s">%s</div>' % (cls, perdio, _carta_sin(y, d, 'sin', 456 / SC_ALTO))

    def pie(y, cls):
        """🧾 debajo de cada carta: sus últimos 5 duelos —verde ganó, vacío perdió, del más viejo al más nuevo— y lo que
        hizo esta noche. Sin nada de eso, no hay pie"""
        y = y or {}
        forma = re.sub(r'[^GP]', '', str(y.get('forma') or ''))[-5:]
        filas = []
        if forma:
            cuantos = 'Último duelo' if len(forma) == 1 else 'Últimos %d duelos' % len(forma)
            filas.append('<div class="fm"><span class="segs">%s</span><span class="et">%s</span></div>'
                         % (''.join('<i class="%s"></i>' % ('g' if c == 'G' else 'p') for c in forma), cuantos))
        if y.get('noche'):
            filas.append('<span class="noche">%s</span>' % _e(str(y['noche'])[:60]))
        return '<div class="pie %s">%s</div>' % (cls, ''.join(filas)) if filas else ''

    def arriba():
        if gano:
            txt = _pasan_txt([(v.get(gano) or {}).get('n')])
            return '<div class="gana"><b style="font-size:%dpx">%s</b></div>' % (_px_nombre(txt, 1040, 46, 22), _e(txt))
        pr = prob_vs(v.get('a'), v.get('b'))
        if not pr:
            hay = [y for y in (v.get('a'), v.get('b')) if y and (y.get('sc') or y.get('ovr'))]
            return ('<div class="pr nada"><b>??</b><div class="pr-b"><span class="et">%s</span></div><b>??</b></div>'
                    % ('Sin datos de uno' if hay else 'Sin datos todavía'))
        return ('<div class="pr"><b style="color:%s">%d%%</b><div class="pr-b"><i class="l" style="width:%d%%;background:%s"></i>'
                '<i class="r" style="width:calc(%d%% - 6px);background:%s"></i><span class="et" style="left:%d%%">Pronóstico · por %s</span>'
                '</div><b style="color:%s">%d%%</b></div>%s' % (a_col, pr[0], pr[0], a_col, pr[1], b_col, min(84, max(16, pr[0])), _por_txt(pr[2]), b_col, pr[1],
                                                                 _favorito_html(pr[:2])))

    def historia():
        """El cuento del cruce, en el medio: su título, el cara a cara en grande y una línea"""
        partes = []
        if v.get('titulo'):
            partes.append('<span class="tt">%s</span>' % _e(v['titulo']))
        h = v.get('h2h')
        if isinstance(h, (list, tuple)) and len(h) == 2:
            if h[0] or h[1]:
                partes.append('<b class="hh"><u style="color:%s">%d</u><i>–</i><u style="color:%s">%d</u></b><span class="et">En el cara a cara</span>'
                              % (a_col, int(h[0]), b_col, int(h[1])))
            else:
                partes.append('<span class="et primero">Primer cruce</span>')
        if v.get('sub'):
            partes.append('<small>%s</small>' % _e(v['sub']))
        return '<div class="historia">%s</div>' % ''.join(partes) if partes else ''

    css = _css_suelo(ca) + """
#c .ld{position:absolute;top:104px;height:456px;width:312px;display:grid;place-items:center}
#c .ld.a{left:118px;transform:rotate(-3deg)}
#c .ld.b{right:118px;transform:rotate(3deg)}
#c .carta{max-height:456px;max-width:312px;width:auto;height:456px;object-fit:contain;display:block}
#c .vs-fondo{position:absolute;left:50%%;top:104px;width:214px;height:112px;transform:translateX(-50%%) skewX(-12deg);background:%(placa)s;z-index:20}
#c .vs{position:absolute;left:50%%;top:86px;transform:translateX(-50%%);font-weight:900;font-style:italic;font-size:146px;line-height:1;
  letter-spacing:-.05em;color:%(sobre_placa)s;z-index:21}
#c .historia{position:absolute;left:50%%;top:244px;width:256px;transform:translateX(-50%%);box-sizing:border-box;background:#030304;display:flex;flex-direction:column;
  align-items:center;gap:4px;padding:46px 12px 12px;text-align:center;z-index:22}
#c .historia .tt{font-weight:900;font-size:21px;line-height:1.1;letter-spacing:.02em}
#c .historia .hh{font-weight:900;font-size:52px;line-height:1.05}
#c .historia .hh u{text-decoration:none}
#c .historia .hh i{font-style:normal;color:#6E6E6A;margin:0 10px}
#c .historia .et{font-size:17px;letter-spacing:.06em;color:#A5A5A0}
#c .historia .primero{color:#F6F6F6;font-size:20px}
#c .historia small{font-size:15px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
#c .pie{position:absolute;top:574px;width:max-content;max-width:312px;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;text-align:center;
  gap:6px;background:rgba(3,3,4,.78);padding:8px 12px;transform:translateX(-50%%)}
#c .pie.a{left:274px}
#c .pie.b{left:926px}
#c .fm{display:flex;align-items:center;gap:10px}
#c .segs{display:flex;gap:4px}
#c .segs i{display:block;width:28px;height:16px;box-shadow:inset 0 0 0 2px #A5A5A0}
#c .segs i.g{background:%(a)s;box-shadow:none}
#c .fm .et{font-size:17px;letter-spacing:.05em;white-space:nowrap}
#c .noche{font-weight:600;font-size:17px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:288px}
#c .mf{position:absolute;top:0;bottom:0;background-size:cover;background-position:center}
#c .mf.a{left:0;width:660px;clip-path:polygon(0 0,656px 0,524px 100%%,0 100%%)}
#c .mf.b{left:524px;right:0;clip-path:polygon(152px 0,100%% 0,100%% 100%%,20px 100%%)}
""" % ca
    # 🎬 QUIÉN RAPEA, EN LOS SHORTS (22/11/2026; Dlx: «que la carta tenga un glow up para identificar quién está rapeando»):
    # con `glow` ('a' o 'b') esa carta brilla —un resplandor que sigue su forma, no una caja— y crece un poco, y la otra se
    # apaga. Lo pide el short de cada batalla en tres versiones (sin brillo, a y b) y las va cambiando según quién habla. Sin
    # `glow`, la imagen es la de siempre: el VS del bot en vivo no cambia
    if v.get('glow') in ('a', 'b'):
        g = v['glow']
        otro = 'b' if g == 'a' else 'a'
        col = a_col if g == 'a' else b_col
        css += ('#c .ld.%s{filter:drop-shadow(0 0 10px %s) drop-shadow(0 0 26px %s) drop-shadow(0 0 54px %s) brightness(1.08);'
                'transform:rotate(%s) scale(1.06);z-index:15}'
                '#c .ld.%s{filter:brightness(.5) saturate(.6)}' % (g, col, col, col, '-3deg' if g == 'a' else '3deg', otro))
    return ("""<!doctype html><html><head><meta charset="utf-8"><style>%s%s%s</style>%s</head><body><div id="c" class="f">
%s%s
%s%s%s
%s
<div class="vs-fondo"></div><div class="vs">VS</div>
%s%s%s
%s
%s
</div></body></html>""" % (_fuentes(), _BASE_CSS, css + _css_tienda(v), _script_ancha(), _suelo_html(), _mitades_html(v), arriba(), lado(v.get('a'), 'a'), lado(v.get('b'), 'b'),
                            _escudo_html(d, 80, 204), historia(), pie(v.get('a'), 'a'), pie(v.get('b'), 'b'), _evento_html(v, d), _esquinas_html()))


# ── 🏟️ EL VS DE LIGA: UN AFICHE PEGADO ─────────────────────────────────────────────────────────────────────────────────
#: el color de cada liga en su VS (Dlx, 11/11/2026: «que cada liga tenga un fondo especial y una forma distinta»). Las FMH
#: llevan cada una su corazón en el nombre de su categoría de Discord: 🩵 💙 💚 💛 🧡 ❤️. Una liga que no está acá va con el
#: color de su servidor
#: ⚠️ ELEGIDOS PARA LEERSE (Dlx, 11/11/2026: «asegúrate de elegir bien los colores»): el celeste va un tono más hondo que el de la
#: bandera, porque sobre el papel crema el claro desaparecía. `_paleta_liga()` saca de cada uno lo demás, y el self-check mide
LIGA_COLOR = {'fmh-albiceleste': '#4E9BDB', 'fmh-andes': '#2E5BFF', 'fmh-carimex': '#1FA34A', 'fmh-tricolor': '#F2C200',
              'fmh-under': '#FF7A12', 'fmh-espana': '#D7262E'}
PAPEL = '#EFE9DA'


def _contraste(p, q):
    l1, l2 = sorted((_lum_rel(p), _lum_rel(q)), reverse=True)
    return (l1 + .05) / (l2 + .05)


def _lum_rel(c):
    f = lambda v: v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4   # noqa: E731
    r, g, b = [x / 255 for x in _rgb(c)]
    return .2126 * f(r) + .7152 * f(g) + .0722 * f(b)


def _paleta_liga(col):
    """🎨 TODO EL VS EN EL COLOR DE LA LIGA (Dlx, 11/11/2026: «así como las tarjetas cambian de color, que el fondo o algunas
    cosas cambien de color también»). `sobre_negro`: el color que se lee sobre negro (el pronóstico, la barra); `sobre_papel`: el que
    se lee sobre el papel crema (el cara a cara, los cuadritos); `tinta`: el texto sobre el color. Los tres pasan 4.5:1."""
    sn = col
    while _contraste(sn, '#030304') < 4.5:
        sn = _mezcla(sn, '#FFFFFF', 0.15)
    sp = col
    while _contraste(sp, PAPEL) < 4.5:
        sp = _mezcla(sp, '#030304', 0.12)
    tinta = '#030304' if _contraste(col, '#030304') >= _contraste(col, '#F6F6F6') else '#F6F6F6'
    return {'col': col, 'sobre_negro': sn, 'sobre_papel': sp, 'tinta': tinta,
            'claro': _mezcla(col, '#FFFFFF', 0.45), 'hondo': _mezcla(col, '#030304', 0.35)}


def _fondo_liga(lid, sv):
    """La escena de esa liga (`bot/vs_fondos/ligas/<liga>.jpg`); sin una, la de su servidor. `data:` URI o `''`."""
    rutas = ([os.path.join(BASE, 'bot', 'vs_fondos', 'ligas', '%s.jpg' % lid)] if lid else []) +         ([os.path.join(BASE, 'bot', 'vs_fondos', '%s.jpg' % str(sv).lower())] if sv else [])
    for p in rutas:
        if os.path.exists(p):
            with open(p, 'rb') as f:
                return 'data:image/jpeg;base64,' + base64.b64encode(f.read()).decode('ascii')
    return ''


_CARTAS_LIGA = None


def carta_liga(lid, k):
    """🃏 La carta de liga de esa persona en esa liga: `<r2>/<clave>/liga-<liga>.webp?v=<sello>`, de `datos/cartas_liga.json`
    (lo escribe `05_Liga/ciclo.py`). Sin carta, `''`. ⚠️ Es pública: la página ya la muestra en el álbum de cada liga."""
    global _CARTAS_LIGA
    if _CARTAS_LIGA is None:
        try:
            _CARTAS_LIGA = (json.load(io.open(os.path.join(BASE, 'datos', 'cartas_liga.json'), encoding='utf-8')) or {}).get('cartas') or {}
        except (OSError, ValueError):
            _CARTAS_LIGA = {}
    x = ((_CARTAS_LIGA.get(lid) or {}).get(k or '')) if lid and k else None
    if not x:
        return ''
    import subir_cartas as SC
    return '%s/%s/liga-%s.webp?v=%s' % (SC.PUBLICA, k, lid, x[0])


def html_vs_liga(v, d):
    """🏟️ EL VS DE UNA BATALLA DE LIGA (Dlx, 11/11/2026: «no replicar un flyer de enfrentamiento, sino algo que siga el estilo de
    las tarjetas de la liga» y, al prototipo, «asegúrate de que todo tenga ese estilo, incluso que use las tarjetas de la liga»).

    Es el VS de siempre —las posiciones que Dlx aprobó— hecho AFICHE PEGADO, el lenguaje de `05_Liga/carta.py`: un papel roto
    con fibra blanca sobre una pared con restos de afiches viejos, la escena de la liga impresa en duotono con su color, trama,
    arrugas, pliegue y cinta; el VS en Anton con contorno; la historia, el pie y la etiqueta de la liga en tiras del mismo papel.
    Y cada uno, con SU CARTA DE LIGA (`carta_liga()`); quien no la tiene, con la que traía el cruce.

    ⚠️ SÓLO PARA LAS LIGAS: los eventos siguen con `html_vs()`. Lo dispara `v['liga']` = `{id, n, j}` (`ligaAnunciar()` de avisos.js)."""
    import random
    sys.path.insert(0, os.path.join(BASE, '05_Liga'))
    import carta as CL
    L = v.get('liga') or {}
    lid = str(L.get('id') or '')
    col = LIGA_COLOR.get(lid) or camiseta(d)['placa']
    pal = _paleta_liga(col)
    ink = pal['tinta']
    from comun.temporada import SELLO
    # sin jornada (la liga no la escribió), la temporada: así la etiqueta nunca dice el nombre del servidor como si fuera la ronda
    v2 = dict(v, ev=str(L.get('n') or v.get('ev') or ''), ronda=('Jornada %s' % L['j']) if L.get('j') else (v.get('ronda') or SELLO))
    for lado in ('a', 'b'):
        y = dict(v.get(lado) or {})
        u = carta_liga(lid, y.get('k'))
        if u:
            # 🃏 la carta de liga no es ninguna de las cuatro: no lleva el efecto de otra (28/11/2026)
            y['carta'], y['tc'], y['tx'] = u, '', {}
        v2[lado] = y
    # 🎨 el VS de siempre, pero vestido con la liga: sin `sv` no toma la camiseta del servidor, y con su color, los dos lados, la
    # barra, el favorito y los cuadritos salen de la liga (`camiseta()`)
    htm = html_vs(v2, dict(d, sv='', color=col))

    # el papel: 1136 × 630, arrancado arriba y abajo, con la fibra blanca
    PW, PH, n = 1136, 630, 90
    xs = [PW * i / (n - 1) for i in range(n)]
    top0 = list(zip(xs, CL.cresta(11, n, 9, 7)))
    bot0 = list(zip(xs, [PH - y for y in CL.cresta(13, n, 10, 8)]))
    r = random.Random(5)
    fib = [2 + r.random() * 4.5 for _ in range(n)]
    afuera = CL.pol(top0 + bot0[::-1])
    adentro = CL.pol([(x, y + f) for (x, y), f in zip(top0, fib)] + [(x, y - f) for (x, y), f in zip(bot0, fib)][::-1])
    fondo = _fondo_liga(lid, d.get('sv'))
    esc = ("<img class='lv-esc' src='%s' alt=''><img class='lv-reg' src='%s' alt=''>" % (fondo, fondo)) if fondo else \
        "<span class='lv-esc' style='background:%s'></span>" % camiseta(d)['fondo']
    viejos = ''.join("<div class='lv-viejo' style='left:%dpx;top:%dpx;width:%dpx;height:%dpx;background:%s;transform:rotate(%.1fdeg)'></div>"
                     % (x, y, w, h, c, g) for x, y, w, h, c, g in
                     ((-60, 150, 120, 260, pal['claro'], -4), (1140, 170, 120, 250, pal['hondo'], 5),
                      (380, -40, 200, 70, '#E9E2CF', 3), (640, 640, 220, 60, pal['claro'], -3)))
    papel = ("<svg width='0' height='0' style='position:absolute'><defs>%s"
             "<filter id='fibra-v'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' seed='3'/>"
             "<feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 .95  0 0 0 .09 0'/></filter>"
             "<filter id='arruga-v' x='0' y='0' width='100%%' height='100%%'><feTurbulence type='fractalNoise' baseFrequency='.004 .007' numOctaves='2' seed='8' result='n'/>"
             "<feDiffuseLighting in='n' surfaceScale='3.2' lighting-color='#fff'><feDistantLight azimuth='225' elevation='52'/></feDiffuseLighting></filter>"
             "</defs></svg>%s"
             "<div class='lv-papel'><svg class='hoja' viewBox='0 0 %d %d'><path d='%s' fill='#EFE9DA'/><path d='%s' fill='#F6F2E6' filter='url(#fibra-v)'/></svg>"
             "<div class='lv-tinta'>%s<span class='lv-trama'></span>"
             "<svg class='lv-arruga' viewBox='0 0 %d %d' preserveAspectRatio='none'><rect width='%d' height='%d' filter='url(#arruga-v)'/></svg>"
             "<span class='lv-pliegue'></span><span class='lv-luz'></span><span class='lv-vin'></span></div></div>"
             # la cinta, en los costados: arriba tapaba el porcentaje del pronóstico
             "<span class='lv-cinta' style='left:-26px;top:300px;width:110px;transform:rotate(78deg)'></span>"
             "<span class='lv-cinta' style='left:1118px;top:330px;width:110px;transform:rotate(-80deg)'></span>") % (
        CL.duo('liga', col), viejos, PW, PH, afuera, adentro, esc, PW, PH, PW, PH)
    fuentes = io.open(os.path.join(BASE, '05_Liga', 'fuentes.css'), encoding='utf-8').read()
    css = """
%(fuentes)s
#c .cami{background:#141416}
#c .cami-capa{background:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='m'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' seed='4'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .14 0'/></filter><rect width='100%%' height='100%%' filter='url(%%23m)'/></svg>")}
#c .sombra,#c .costura{display:none}
#c .lv-viejo{position:absolute;opacity:.85;clip-path:polygon(0 4%%,12%% 0,40%% 5%%,70%% 0,100%% 6%%,96%% 40%%,100%% 70%%,94%% 100%%,60%% 95%%,30%% 100%%,0 94%%,4%% 60%%)}
#c .lv-papel{position:absolute;left:32px;top:22px;width:%(pw)dpx;height:%(ph)dpx;transform:rotate(-.8deg)}
#c .lv-papel>svg.hoja{position:absolute;inset:0;width:100%%;height:100%%}
#c .lv-tinta{position:absolute;inset:0;overflow:hidden;clip-path:path("%(adentro)s");background:#121214}
#c .lv-tinta>*{position:absolute}
#c .lv-esc{inset:0;width:100%%;height:100%%;object-fit:cover;filter:url(#duo-liga) contrast(1.12)}
#c span.lv-esc{background-size:cover}
#c .lv-reg{inset:0;width:100%%;height:100%%;object-fit:cover;filter:url(#duo-liga);mix-blend-mode:screen;opacity:.12;transform:translate(4px,2px)}
#c .lv-trama{inset:0;background:radial-gradient(circle,#0E0E10 1.2px,transparent 1.9px) 0 0 / 7px 7px;mix-blend-mode:multiply;opacity:.22}
#c .lv-arruga{inset:0;width:100%%;height:100%%;mix-blend-mode:soft-light;opacity:.5}
#c .lv-pliegue{left:-60px;top:300px;width:1300px;height:2px;transform:rotate(-14deg);
  background:linear-gradient(#FFFFFF33,#FFFFFF33) 0 0 / 100%% 1px no-repeat,linear-gradient(#0000004D,#0000004D) 0 1px / 100%% 1px no-repeat}
#c .lv-luz{inset:0;background:linear-gradient(118deg,transparent 30%%,rgba(255,255,255,.12) 42%%,rgba(255,255,255,.04) 48%%,transparent 58%%);mix-blend-mode:screen}
#c .lv-vin{inset:0;background:radial-gradient(ellipse at 50%% 42%%,transparent 46%%,rgba(0,0,0,.62));mix-blend-mode:multiply}
#c .lv-cinta{position:absolute;height:30px;background:rgba(238,232,212,.78);box-shadow:0 1px 1px rgba(0,0,0,.25);z-index:40;
  clip-path:polygon(0 10%%,5%% 0,10%% 12%%,15%% 0,85%% 0,90%% 12%%,95%% 0,100%% 10%%,100%% 90%%,95%% 100%%,90%% 88%%,85%% 100%%,15%% 100%%,10%% 88%%,5%% 100%%,0 90%%);
  background-image:linear-gradient(90deg,transparent 30%%,rgba(255,255,255,.35) 32%%,transparent 36%%,transparent 62%%,rgba(0,0,0,.08) 64%%,transparent 68%%)}
/* las cartas de liga ya traen su borde de calcomanía: sólo la sombra dura de un papel pegado */
#c .ld{filter:drop-shadow(5px 6px 0 rgba(0,0,0,.55))}
#c .ld .sin{filter:drop-shadow(4px 0 0 #F6F6F6) drop-shadow(-4px 0 0 #F6F6F6) drop-shadow(0 4px 0 #F6F6F6) drop-shadow(0 -4px 0 #F6F6F6)}
/* el VS: Anton, blanco, con el color de la liga y el negro de contorno, como el nombre de la carta */
#c .vs-fondo{display:none}
#c .vs{font-family:Anton,sans-serif;font-style:normal;font-weight:400;font-size:168px;top:80px;letter-spacing:.02em;color:#F6F6F6;
  -webkit-text-stroke:14px %(col)s;paint-order:stroke fill;
  filter:drop-shadow(4px 0 0 #030304) drop-shadow(-4px 0 0 #030304) drop-shadow(0 4px 0 #030304) drop-shadow(0 -4px 0 #030304) drop-shadow(8px 9px 0 #030304)}
/* lo de arriba: el pronóstico en una tira de papel, y el favorito en el color de la liga */
/* ⚠️ TODO SE LEE (Dlx, 11/11/2026: «asegúrate que todo sea visible: el T1, el logo de UL en blanco, el porcentaje, quién es
   favorito»): cada cosa sobre negro o sobre papel, con su color pasado por `_paleta_liga()` (4.5:1 o más) */
#c .pr>b{background:#030304;font-family:Anton,sans-serif;font-weight:400;box-shadow:4px 4px 0 %(col)s}
#c .pr>b:first-child{color:%(sn)s!important}
#c .pr>b:last-child{color:#F6F6F6!important}
#c .pr-b,#c .pr-b .et{background:#030304}
#c .pr-b i.l{background:%(sn)s!important}
#c .pr-b i.r{background:#F6F6F6!important}
#c .fav{background:%(col)s;color:%(ink)s;font-family:Anton,sans-serif;font-style:normal;font-weight:400;letter-spacing:.08em;box-shadow:3px 3px 0 #030304}
#c .t-m,#c .ul-m{z-index:45;background:#030304;box-shadow:3px 3px 0 %(col)s}
#c .t-m{padding:2px 10px 0;transform:rotate(-2deg)}
#c .ul-m{padding:5px;box-sizing:content-box;transform:rotate(2deg)}
#c .historia .hh u:first-of-type{color:%(sp)s!important}
#c .historia .hh u:last-of-type{color:#030304!important}
/* la historia: una tira del mismo papel, arrancada y pegada */
#c .historia{background:#EFE9DA linear-gradient(180deg,rgba(255,255,255,.35),transparent 40%%,rgba(0,0,0,.06));color:#030304;
  transform:translateX(-50%%) rotate(-2deg);clip-path:%(tira)s;padding:44px 14px 28px}
#c .historia .tt{font-family:Anton,sans-serif;font-weight:400;font-size:25px;letter-spacing:.06em}
#c .historia .hh{font-family:Anton,sans-serif;font-weight:400}
#c .historia .hh i{color:#7A7466}
#c .historia .et,#c .historia small{color:#3A3630}
#c .escudo{border-color:#F6F6F6;box-shadow:0 0 0 3px #030304,5px 6px 0 rgba(0,0,0,.5)}
/* la etiqueta de la liga, como la de arriba de la carta: su nombre y la jornada en un chip negro */
#c .evento{background:#EFE9DA;color:#030304;transform:translateX(-50%%) rotate(-1.2deg);clip-path:%(tira2)s;padding:8px 18px}
#c .evento b{font-family:Anton,sans-serif;font-weight:400;font-size:20px;letter-spacing:.06em;line-height:1.4;padding-top:2px}
/* ⚠️ con el alto justo, la tilde de la Ñ quedaba afuera: «FMH ESPANA» */
#c .evento span{display:inline-block;margin-top:3px;padding:3px 7px;background:#030304;color:#F6F6F6;font:700 13px/1 "Barlow Condensed",sans-serif;letter-spacing:.08em}
#c .pie{background:#EFE9DA;color:#030304;clip-path:%(tira4)s;padding:9px 16px}
#c .pie .et,#c .noche{font-family:"Barlow Condensed",sans-serif;font-weight:700}
#c .segs i{box-shadow:inset 0 0 0 2px #3A3630}
#c .segs i.g{background:%(sp)s}
""" % {'fuentes': fuentes, 'pw': PW, 'ph': PH, 'adentro': adentro, 'col': col, 'ink': ink, 'sn': pal['sobre_negro'], 'sp': pal['sobre_papel'],
       'tira': CL.tira(31), 'tira2': CL.tira(77), 'tira3': CL.tira(5, 8), 'tira4': CL.tira(19, 14)}
    h = htm.replace('</style>', css + '</style>', 1)
    h = h.replace('<div class="cami"></div><div class="cami-capa"></div>', '<div class="cami"></div><div class="cami-capa"></div>' + papel, 1)
    return h


def foto(htm, ruta, jpeg=False):
    """El PNG (o JPG, más liviano para el chat) del `#c` de ese HTML."""
    import navegador
    navegador.hace_falta()
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        pg = b.new_page(viewport={'width': 1200, 'height': 1200}, device_scale_factor=1)
        pg.set_content(htm)
        pg.wait_for_timeout(400)
        if jpeg:
            pg.locator('#c').screenshot(path=ruta, type='jpeg', quality=88)
        else:
            pg.locator('#c').screenshot(path=ruta)
        b.close()
    return ruta


# ── a quien lo pidió ─────────────────────────────────────────────────────────────────────────────────────────────────
def subir(ruta, clave, tipo='image/png'):
    import subir_cartas as SC
    s = SC.sesion()
    datos = open(ruta, 'rb').read()
    r = s.put('%s/objects/%s' % (SC.API, clave), data=datos, headers={'Content-Type': tipo}, timeout=60)
    if SC._ok(r, clave) is None:
        raise RuntimeError('R2 no la aceptó')
    return '%s/%s' % (SC.PUBLICA, clave)


def _clave():
    """La clave del ciclo, para las rutas del objeto que sólo el ciclo y sus tareas pueden usar."""
    import avisar as AV
    t = AV._token() if hasattr(AV, '_token') else None
    if not t:
        import escuchar as E
        t = E._env('DISCORD_TOKEN')
    return CC.clave(t)


def avisar(id_, url=None, error=None, texto=''):
    import requests
    import avisar as AV
    r = requests.post(AV.WORKER + '/avisos/kit-listo', headers={'x-lg-ciclo': _clave()}, timeout=20,
                      json={'id': id_, 'url': url, 'error': error, 'texto': texto})
    print('   el objeto: %d %s' % (r.status_code, r.text[:120]))


def correr_vs(sv):
    """🖼️ Los vs de ese servidor que esperan su imagen (`/avisos/vs-cola`): los dibuja, los sube y se los devuelve al objeto
    (`/avisos/vs-listo`), que se la agrega a cada mensaje. Uno que falla no frena a los demás."""
    import requests
    import avisar as AV
    d = _sv_datos(sv)
    r = requests.get(AV.WORKER + '/avisos/vs-cola', params={'sv': sv}, headers={'x-lg-ciclo': _clave()}, timeout=20)
    vs = ((r.json() or {}).get('vs') or []) if r.ok else []
    print('   🖼️ %d vs de %s' % (len(vs), sv))
    os.makedirs(SALIDA, exist_ok=True)
    mal = 0
    for v in vs:
        vid = re.sub(r'[^a-z0-9]', '', str(v.get('id') or '').lower())[:24]
        if not vid:
            continue
        ruta = os.path.join(SALIDA, 'vs_%s.jpg' % vid)
        try:
            # 🏟️ una batalla de liga va como afiche pegado (`html_vs_liga()`); un evento, como siempre
            foto(html_vs_liga(v, d) if v.get('liga') else html_vs(v, d), ruta, jpeg=True)
            url = subir(ruta, 'vs/%s-%s.jpg' % (sv.lower(), vid), 'image/jpeg')
            rr = requests.post(AV.WORKER + '/avisos/vs-listo', headers={'x-lg-ciclo': _clave()}, timeout=20,
                               json={'id': v.get('id'), 'url': url})
            quienes = [' + '.join(str(y.get('n')) for y in g) for g in v['grupos']] if v.get('grupos')                 else [(v.get('a') or {}).get('n'), (v.get('b') or {}).get('n')]
            print('   ✅ %s · %s' % (' vs '.join(str(q) for q in quienes), rr.text[:80]))
        except Exception as e:                           # noqa: BLE001
            mal += 1
            print('   🔴 %s: %s' % (vid, str(e)[:120]))
    return 1 if mal and mal == len(vs) else 0


def correr_img():
    """🖼️ /perfil Y /vitrina A PEDIDO (20/11/2026): lo que espera en el objeto (`/avisos/img-cola`), dibujado con la página
    publicada (`og_links.dibujar_img()`: la misma foto que saca el ciclo), subido a su clave fija de R2 y devuelto al objeto
    (`/avisos/img-listo`), que edita las respuestas que lo esperaban. Al objeto le llegan la clave y el sello, nunca una
    dirección: la arma él. Una que falla no frena a las demás, y se le avisa a quien la pidió."""
    import requests
    import avisar as AV
    import og_links as OG
    r = requests.get(AV.WORKER + '/avisos/img-cola', headers={'x-lg-ciclo': _clave()}, timeout=20)
    xs = ((r.json() or {}).get('img') or []) if r.ok else []
    de = {v: t for t, v in OG.TIPOS_IMG.items()}                 # 'perfil' → 'perfil-img'
    lista = [(de[x['tipo']], str(x['k'])) for x in xs if isinstance(x, dict) and x.get('tipo') in de and x.get('k')]
    print('   🖼️ %d imágenes de /perfil y /vitrina esperando' % len(lista))
    if not lista:
        return 0
    hechas = OG.dibujar_img(lista)
    subidas = set(OG.subir_img(hechas))
    cuerpo = {'hechas': [{'k': k, 'tipo': OG.TIPOS_IMG[t], 'sello': hechas[(t, k)][1]} for (t, k) in sorted(subidas)],
              'fallas': [{'k': k, 'tipo': OG.TIPOS_IMG[t]} for (t, k) in lista if (t, k) not in subidas]}
    rr = requests.post(AV.WORKER + '/avisos/img-listo', headers={'x-lg-ciclo': _clave()}, timeout=60, json=cuerpo)
    print('   ✅ %d de %d · el objeto: %d %s' % (len(subidas), len(lista), rr.status_code, rr.text[:120]))
    # 🗑️ quien pidió que lo olviden MIENTRAS se dibujaba: el objeto no la anota y dice qué sacar de R2 (`imgListo()`)
    try:
        borrar = [b for b in ((rr.json() or {}).get('borrar') or []) if re.match(r'^(perfil|vitrina)/[^/]+\.webp$', str(b))]
    except ValueError:
        borrar = []
    if borrar:
        import subir_cartas as SC
        s = SC.sesion()
        for b in borrar:
            SC._ok(s.delete('%s/objects/%s' % (SC.API, b), timeout=30), 'borrar')
        print('   🗑️ %d borradas: pidieron que los olviden' % len(borrar))
    return 1 if not subidas else 0


def correr(tipo, sv, id_=None):
    d = _sv_datos(sv)
    os.makedirs(SALIDA, exist_ok=True)
    ruta = os.path.join(SALIDA, 'kit_%s_%s.png' % (tipo, sv.lower()))
    try:
        if tipo == 'afiche':
            a = anuncio_de(sv)
            if not a:
                raise LookupError('No encontré un anuncio de %s de las últimas %d horas: `/afiche` toma el último anuncio de tu canal '
                                  'de anuncios. Publícalo y vuelve a pedirlo.' % (sv, HORAS))
            foto(html_afiche(a, sv, d), ruta)
            texto = '🧰 El afiche de **%s**, del anuncio de %s.' % (re.sub(r'[_*~`]+', '', a.get('nombre') or '').strip(), sv)
        else:
            ll = llave_de(sv, d['guild'])
            if not ll or not ll[1]:
                raise LookupError('No encontré una llave de %s de las últimas %d horas en tu canal de llaves (el que elegiste '
                                  'en `/setup`). Publícala y vuelve a pedirla.' % (sv, HORAS))
            foto(html_llave(ll[0], ll[1], sv, d), ruta)
            texto = '🧰 La llave de **%s**, como la leyó el bot. Si algo salió mal, es que se leyó mal: avisa.' % ll[0]
    except LookupError as e:
        print('   ⚠️ %s' % e)
        if id_:
            avisar(id_, error=str(e))
        return 0
    except Exception as e:                               # noqa: BLE001
        print('   🔴 %s' % e)
        if id_:
            avisar(id_, error='No pude armarla esta vez. Prueba de nuevo en un rato.')
        return 1
    print('   ✅ %s' % ruta)
    if id_:
        clave = 'kit/%s-%s-%s.png' % (tipo, sv.lower(), re.sub(r'[^a-z0-9]', '', str(id_).lower())[:16])
        url = subir(ruta, clave)
        avisar(id_, url=url, texto=texto)
    return 0


def _texto_avisos():
    try:
        with open(os.path.join(BASE, 'bot', 'avisos.js'), encoding='utf-8') as f:
            t = f.read()
        return t[t.index('// VS_SV:inicio'):t.index('// VS_SV:fin')]
    except (OSError, ValueError):
        return ''


def _prueba_tienda(d):
    global _ARTE_TIENDA
    antes, _ARTE_TIENDA = _ARTE_TIENDA, {'css': '.ta-raiz .ta-x{color:red}', 'p': {
        'FD1': {'fondo': '<div class="ta-fondo ta-fd1"></div>'},
        'C1': {'carta': '<div class="ta-carta ta-c1"><img src="__CARTA__"><span class="ta-fx"></span></div>'}}}
    try:
        con = html_vs({'a': {'n': 'Snow', 'carta': 'https://pub-x.r2.dev/snow/temporada.webp', 'tfd': 'FD1', 'tc': 'C1'},
                       'b': {'n': 'Pepe', 'carta': ''}}, d)
        # 🃏 una imagen que no es ninguna de las cuatro (la de liga, una de muestra) no lleva el efecto de la Temporada
        rara = html_vs({'a': {'n': 'Snow', 'carta': 'data:image/webp;base64,AA', 'tc': 'C1'}, 'b': {'n': 'Pepe'}}, d)
        # 📐 y con la forma de SU carta: la Servidor (con su efecto) no se estira a la caja de la Temporada (Drako, 28/11)
        sv = html_vs({'a': {'n': 'Snow', 'carta': 'https://pub-x.r2.dev/snow/sv-dra.webp?v=1', 'tc': 'C1', 'tx': {'servidor': 'C1'}},
                      'b': {'n': 'Pepe'}}, d)
        caja = re.search(r'class="ta-raiz ctw" style="width:([\d.]+)px;height:([\d.]+)px', sv)
        forma = bool(caja) and abs(float(caja.group(1)) / float(caja.group(2)) - _PROPORCION['servidor']) < 0.01
        _ARTE_TIENDA = {}
        sin = html_vs({'a': {'n': 'Snow', 'carta': 'data:image/webp;base64,AA', 'tfd': 'FD1', 'tc': 'C1'}, 'b': {'n': 'Pepe'}}, d)
        # 🃏 cada efecto en su carta: el de Temporada no va en la Competitiva, y el de la Competitiva sí
        _ARTE_TIENDA = {'css': '', 'p': {'C1': {'carta': '<div class="ta-c1"></div>'}, 'C30': {'carta': '<div class="ta-c30"></div>'}}}
        url = 'https://pub-x.r2.dev/snow/competitivo.webp'
        otra = html_vs({'a': {'n': 'Snow', 'carta': url, 'tc': 'C1'}, 'b': {'n': 'Pepe'}}, d)
        suya = html_vs({'a': {'n': 'Snow', 'carta': url, 'tc': 'C1', 'tx': {'competitivo': 'C30'}}, 'b': {'n': 'Pepe'}}, d)
        return ('ta-fd1' in con and 'ta-c1' in con and '.ta-x{color:red}' in con and 'class="mf a mft"' in con
                and 'ta-fd1' not in sin and 'class="carta"' in sin and '.ta-x' not in sin
                and 'ta-c1' not in otra and 'ta-c30' in suya and 'ta-c1' not in suya
                and 'ta-raiz ctw' not in rara and 'class="carta"' in rara and forma and _clase_carta('/k/servidor-m.webp') == 'servidor')
    finally:
        _ARTE_TIENDA = antes


def _self_check():
    mal = 0
    d = {'nombre': 'Freestyle For All', 'guild': '1', 'color': '#26045B', 'logo': ''}
    a = {'nombre': '__ DESGRACIAS EN TOKYO VOL 27 __', 'horario': '9PM ARG', 'modalidad': '1VS1', 'cupo_total': 16,
         'cuando': '2026-10-12T20:00:00+00:00'}
    h = html_afiche(a, 'FFA', d)
    vs = html_vs({'ev': '__ COPA <b>X</b> __', 'ronda': 'Cuartos', 'titulo': 'EL CLÁSICO', 'sub': 'se cruzaron 3 veces',
                  'a': {'n': 'Snow', 'fl': '🇨🇴', 'ovr': 92, 'carta': 'https://pub-a.r2.dev/snow/temporada.webp'},
                  'b': {'n': 'Pepe <i>', 'fl': '', 'ovr': 0, 'carta': ''}}, d)
    ll = html_llave('DESGRACIAS EN TOKYO VOL 27', [('SEMIFINALES', ['Ana', 'Beto'], 'Ana'),
                                                   ('SEMIFINALES', ['Caro', 'Dani'], 'Caro'),
                                                   ('FINAL', ['Ana', 'Caro'], 'Ana')], 'FFA', d)
    # 🏟️ el VS de liga: afiche pegado, el color de la liga, su escena y la carta de liga de quien la tiene
    global _CARTAS_LIGA
    _antes_cl, _CARTAS_LIGA = _CARTAS_LIGA, {'fmh-tricolor': {'snow': ['abc123', 80, 1]}}
    vl = html_vs_liga({'liga': {'id': 'fmh-tricolor', 'n': 'FMH Tricolor', 'j': 5}, 'titulo': 'EL CLÁSICO',
                       'a': {'n': 'Snow', 'k': 'snow', 'ovr': 92, 'carta': 'https://pub-a.r2.dev/snow/temporada.webp'},
                       'b': {'n': 'Pepe', 'k': 'pepe', 'ovr': 0, 'carta': ''}}, dict(d, sv='URBF'))
    _CARTAS_LIGA = _antes_cl

    def _celdas_afiche(x):
        return dict(re.findall(r'<div><span class="et">([^<]+)</span><b>([^<]*)</b></div>', html_afiche(x, 'FFA', d)))
    # 🏆 las dos llaves reales del punto 40, con las menciones que trajo Discord en cada mensaje (sin el padrón: no
    # depende de `datos/`)
    _kom = llave_desde({'texto': (
        '** • 🏔️ ╎K.O.M VOL.10╎ 🏔️ • **\n\n 🏔️`[ CUARTOS DE FINAL ]`🏔️\n⌞**🇵🇪Bootrax🇵🇪**⌝   ❄️   ⌞🇻🇪Lvel🇻🇪⌝ \n'
        '⌞**🇨🇴Bloody🇨🇴**⌝   ❄️   ⌞🇵🇪Vilca🇵🇪⌝\n⌞**🇲🇦Yinn🇲🇦**⌝   ❄️   ⌞🇻🇪Number🇻🇪⌝\n'
        '⌞**🇻🇪Makmah🇻🇪**⌝   ❄️   ⌞🇧🇷Keider🇧🇷⌝\n\n 🏔️`[ SEMIFINALES ]`🏔️\n⌞**🇵🇪⌝Bootrax🇵🇪**   ❄️   ⌞🇨🇴Bloody🇨🇴⌝\n'
        '⌞🇲🇦Yinn🇲🇦⌝   ❄️   ⌞**🇻🇪Makmah🇻🇪**⌝\n\n 🏔️`[ FINAL ]`🏔️\n\n## ⌞🇵🇪Bootrax🇵🇪⌝   ❄️   ⌞🇻🇪Makmah🇻🇪⌝\n\n'
        '**__CAMPEON:__** <@897942226955563068> \n\n**__SUBCAMPEON:__**  <@1122273746099638354> \n')},
        ids={'897942226955563068': ['Geronimo', 'makmah_g'], '1122273746099638354': ['Bootrax D Callao', 'gianfraxruizescor11']})[1]
    _chop = llave_desde({'texto': (
        '[SEMIFINAL]\n➡️  [ Rizas] 🆚  [ <@425356695309516810> ]\n➡️  [ makma ] 🆚  [nc  ]\n** [LA FINAL] **\n'
        '[ <@425356695309516810>  ] 🆚  [  <@897942226955563068> ]\n'
        ':1erLugar:\xa0CAMPEÓN👑 🥇🏆  \xa0: < <@425356695309516810> > \n')},
        ids={'425356695309516810': ['the0g.'], '897942226955563068': ['Geronimo', 'makmah_g']})[1]
    casos = [
        ('el VS de liga: afiche pegado con el color de la liga, su escena, la carta de liga de quien la tiene y la jornada',
         'lv-papel' in vl and '#F2C200' in vl and 'snow/liga-fmh-tricolor.webp?v=abc123' in vl and 'snow/temporada.webp' not in vl
         and 'Jornada 5' in vl and 'FMH Tricolor' in vl and 'data:image/jpeg;base64,' in vl.split("class='lv-tinta'")[1][:200]
         and all(os.path.exists(os.path.join(BASE, 'bot', 'vs_fondos', 'ligas', l + '.jpg')) for l in LIGA_COLOR)),
        ('el VS de liga se lee: en las seis, el color sobre negro, sobre el papel y el texto sobre el color pasan 4.5:1',
         all(_contraste(p['sobre_negro'], '#030304') >= 4.5 and _contraste(p['sobre_papel'], PAPEL) >= 4.5 and _contraste(p['tinta'], p['col']) >= 4.5
             for p in (_paleta_liga(c) for c in LIGA_COLOR.values()))),
        ('el afiche: el nombre sin los guiones bajos de Discord, la hora y la modalidad',
         'DESGRACIAS EN TOKYO VOL 27' in h and '9PM ARG' in h and '1VS1' in h and '__' not in h.split('<div class="nom">')[1][:40]),
        ('🕐 el afiche en hora del este con su horario (punto 40, 19/11/2026): «qcyo rapeen 17» (FFA, 15/11, «en 30») a '
         'las 6:25 PM y no 7:25, la FINAL NACIONAL de URBF (marca de Discord) a las 3 PM, «la palera del kachum» (FFA, '
         '01/11) el domingo 01/11 a las 11:38 PM y no el lunes, y FMS CHILE (FRZ, 01/10, todavía UTC−4) igual que antes',
         _celdas_afiche({'horario': 'en 30', 'cuando': '2026-11-15T22:55:37'}) == {'Cuándo': 'DOM 15/11', 'Hora': '6:25 PM ET'}
         and _celdas_afiche({'horario': '<t:1794772800:s>', 'cuando': '2026-11-14T18:01:04'}).get('Hora') == '3:00 PM ET'
         and _celdas_afiche({'horario': 'en 15', 'cuando': '2026-11-02T04:23:03'}) == {'Cuándo': 'DOM 01/11', 'Hora': '11:38 PM ET'}
         and _celdas_afiche({'horario': 'EN 10 MINUTOS', 'cuando': '2026-10-02T00:02:44'}) == {'Cuándo': 'JUE 01/10', 'Hora': '8:12 PM ET'}),
        ('la llave: una columna por ronda y el campeón', ll.count('class="ronda"') == 2 and 'Campeón' in ll and '>Ana<' in ll),
        ('🏆 /llave con el campeón escrito como mención (punto 40): K.O.M VOL.10 (FFA, 08/11, msg 1569111659346264206) '
         'dice «CAMPEON: <@897942226955563068>» y la final queda de Makmah🇻🇪, con los nombres como se escribieron',
         _kom[-1] == ('FINAL', ['Bootrax🇵🇪', 'Makmah🇻🇪'], 'Makmah🇻🇪') and _kom[0][1] == ['Bootrax🇵🇪', 'Lvel🇻🇪']),
        ('/llave con los lados escritos como mención: el nombre de la cuenta y no «<@id>» (COMPE CHOP NUEVO CEO, CH, 14/11, '
         'msg 1571061445796302879: la final y su CAMPEÓN, con las menciones que trajo Discord)',
         _chop[-1] == ('FINAL', ['the0g.', 'Geronimo'], 'the0g.') and '&lt;@' not in html_llave('X', _chop, 'CH', d)
         and '>the0g.<' in html_llave('X', _chop, 'CH', d).split('class="camp"')[1]),
        ('el vs: la tarjeta de uno, la silueta y el nombre del otro, el VS y el título',
         'snow/temporada.webp' in vs and 'Pepe &lt;i&gt;' in vs and '>VS<' in vs and 'EL CLÁSICO' in vs
         and 'class="sil"' in vs and '<b>X</b>' not in vs),
        ('la barra de quién gana: por Score si lo tienen los dos, si no por OVR, «??» si a uno le falta, nunca 0 ni 100',
         prob_vs({'ovr': 92, 'sc': 60}, {'ovr': 70, 'sc': 60})[:2] == (50, 50) and prob_vs({'ovr': 92}, {'ovr': 82})[2] == 'OVR'
         and prob_vs({'ovr': 92}, {'ovr': 0}) is None and prob_vs({'ovr': 99, 'sc': 95}, {'ovr': 40, 'sc': 5})[0] == 97
         and '??' in vs and 'Sin datos de uno' in vs
         and 'width:64%' in html_vs({'a': {'n': 'A', 'ovr': 92}, 'b': {'n': 'B', 'ovr': 82}}, d)),
        ('en un VS todos llevan la MISMA clase de carta (Dlx, 23/11): la de servidor si todos la traen; si no, la competitiva '
         'si todos la tienen; si no, la de temporada para todos. La de liga no se toca',
         (lambda inv: (
             igualar_cartas({'a': {'k': 'a', 'carta': 'r/a/servidor.webp'}, 'b': {'k': 'b', 'carta': 'r/b/sv-frz.webp'}}, inv)
             ['b']['carta'] == 'r/b/sv-frz.webp'
             and igualar_cartas({'a': {'k': 'a', 'carta': 'r/a/servidor.webp'}, 'b': {'k': 'b', 'carta': 'r/b/temporada.webp'}}, inv)
             ['a']['carta'] == 'C/a' == igualar_cartas({'a': {'k': 'a', 'carta': 'r/a/servidor.webp'},
                                                        'b': {'k': 'b', 'carta': 'r/b/temporada.webp'}}, inv)['a']['carta']
             and igualar_cartas({'grupos': [[{'k': 'a', 'carta': 'r/a/temporada.webp'}], [{'k': 'c', 'carta': 'r/c/servidor.webp'}]]},
                                inv)['grupos'][1][0]['carta'] == 'T/c'
             and igualar_cartas({'a': {'k': 'a'}, 'b': {'k': 'z', 'carta': 'r/z/temporada.webp'}}, inv)['b']['carta'] == 'r/z/temporada.webp'))(
             {'a': {'competitivo': 'C/a', 'temporada': 'T/a'}, 'b': {'competitivo': 'C/b', 'temporada': 'T/b'},
              'c': {'temporada': 'T/c', 'servidor': 'S/c'}})),
        ('los otros formatos (2v2, 1v3, 8v1, todos contra todos): cada lado con sus tarjetas, un VS entre lados (uno grande '
         'con dos, uno chico entre cada uno con más), la silueta para quien no tiene, y su pronóstico debajo',
         html_vs({'grupos': [[{'n': 'A', 'carta': 'https://pub-x.r2.dev/a.webp'}], [{'n': 'B', 'ovr': 70}, {'n': 'C'}, {'n': 'D'}]]}, d)
         .count('class="gs"') == 3
         and html_vs({'grupos': [[{'n': 'A'}], [{'n': 'B'}], [{'n': 'C'}]]}, d).count('class="vs chico"') == 2
         and 'class="sil"' in html_vs({'grupos': [[{'n': 'A'}], [{'n': 'B'}]]}, d)
         and '<b>x' not in html_vs({'grupos': [[{'n': '<b>x</b>'}], [{'n': 'B'}]]}, d)
         and '>3 VS 1<' in html_vs({'grupos': [[{'n': 'A'}, {'n': 'B'}, {'n': 'C'}], [{'n': 'D'}]]}, d)),
        ('la camiseta del servidor: su fondo y su color, sin definición cae a su color, y las letras se leen sobre la placa',
         camiseta({'color': '#662EAC'})['placa'] == '#662EAC' and camiseta({'color': '#662EAC'})['sobre_placa'] == '#F6F6F6'
         and all((max(_luz(c['placa']), _luz(c['sobre_placa'])) + 0.05) / (min(_luz(c['placa']), _luz(c['sobre_placa'])) + 0.05) >= 2.7
                 for c in [camiseta({'color': x}) for x in ('#FFE066', '#FFFFFF', '#000000', '#1A5FFF')]
                 + [camiseta({'sv': x}) for x in _defs_camisetas()])
         and _luz(camiseta({'color': '#111111'})['a']) >= 0.18 and camiseta({'color': '#662EAC'})['a'] != camiseta({'color': '#662EAC'})['b']
         and '#662EAC'.lower() in html_vs({'a': {'n': 'A'}, 'b': {'n': 'B'}}, dict(d, color='#662EAC')).lower()),
        ('el dibujo de la camiseta se repite a lo ancho y sale de su definición (sin definiciones, no se puede medir)',
         not _defs_camisetas().get('FVS')
         or ('repeat-x' in camiseta({'sv': 'FVS'})['fondo'] and '300px' not in camiseta({'sv': 'FVS'})['fondo'])),
        ('el fondo original de cada servidor: su escena de `bot/vs_fondos/`, sin la sombra de la mitad, y sin escena, el de su tarjeta',
         camiseta({'sv': 'FRZ', 'color': '#26B3A6'})['fondo'].startswith('url(data:image/jpeg') and camiseta({'sv': 'FRZ', 'color': '#26B3A6'})['sombra'] == 0
         and all(_fondo_vs(x) for x in ('FFA', 'DRA', 'SR', 'URBF', 'FFS', 'DDF', 'FDS', 'LKR', 'ACAD', 'FRZ', 'CH')) and not _fondo_vs('NADA') and not _fondo_vs('')),
        ('tus fondos en el VS en vivo: la bandera del emoji de cada lado, sólo imágenes del bucket, y sin elegir nada, nada',
         _cc_de_bandera('🇦🇷') == 'ar' and _cc_de_bandera('x') == ''
         and 'class="mf a"' in html_vs({'a': {'n': 'A', 'fl': '🇦🇷', 'fondo': 'bandera'}, 'b': {'n': 'B'}}, d)
         and 'class="mf b"' not in html_vs({'a': {'n': 'A', 'fl': '🇦🇷', 'fondo': 'bandera'}, 'b': {'n': 'B', 'fondo': 'https://otro.com/x.png'}}, d)
         and 'class="mf' not in html_vs({'a': {'n': 'A'}, 'b': {'n': 'B'}}, d)),
        ('el escudo del servidor: su logo y, sin logo, su sigla, en los dos armados',
         'class="escudo" ' in html_vs({'a': {'n': 'A'}, 'b': {'n': 'B'}}, dict(d, logo='data:image/png;base64,AA'))
         and 'escudo sigla' in html_vs({'a': {'n': 'A'}, 'b': {'n': 'B'}}, dict(d, sv='XX'))
         and 'class="cab"' in html_vs({'grupos': [[{'n': 'A'}], [{'n': 'B'}], [{'n': 'C'}]]}, d)),
        ('el logo de UL y la temporada en las esquinas, y los cuadrados de los duelos con el color del servidor, en los dos armados',
         all('class="t-m"' in x and 'class="ul-m"' in x and 'i.g{background:#29B298' not in x
             for x in (html_vs({'a': {'n': 'A'}, 'b': {'n': 'B'}}, d), html_vs({'grupos': [[{'n': 'A'}], [{'n': 'B'}]]}, d)))),
        ('el favorito sale del pronóstico: con 12 puntos o más; parejos o en el resultado no hay, y con 50 es gran favorito',
         favorito([56, 44]) == (0, 'Favorito') and favorito([45, 55]) is None and favorito([20, 80]) == (1, 'Gran favorito')
         and favorito([50, 30, 20]) == (0, 'Favorito') and favorito(None) is None
         and 'class="fav izq"' in html_vs({'a': {'n': 'A', 'ovr': 92}, 'b': {'n': 'B', 'ovr': 70}}, d)
         and 'class="fav der"' in html_vs({'a': {'n': 'A', 'ovr': 70}, 'b': {'n': 'B', 'ovr': 92}}, d)
         and 'class="fav' not in html_vs({'a': {'n': 'A', 'ovr': 80}, 'b': {'n': 'B', 'ovr': 80}}, d)
         and 'class="fav' not in html_vs({'a': {'n': 'A', 'ovr': 92}, 'b': {'n': 'B', 'ovr': 70}, 'gano': 'a'}, d)
         and 'class="fav izq"' in html_vs({'grupos': [[{'n': 'A', 'ovr': 92}], [{'n': 'B', 'ovr': 60}]]}, d)
         and 'class="fav' not in html_vs({'grupos': [[{'n': 'A', 'ovr': 92}], [{'n': 'B', 'ovr': 60}]], 'gano': [0]}, d)),
        ('una línea por frontera: 1 con dos lados, 2 con tres, 4 con cinco, y con cuatro dos que se cruzan, con un lado por cuadrante',
         [html_vs({'grupos': [[{'n': str(i)}] for i in range(k)]}, d).count('class="costura"') for k in (2, 3, 4, 5)] == [1, 2, 2, 4]
         and html_vs({'grupos': [[{'n': str(i)}] for i in range(3)]}, d).count('class="vs chico"') == 2
         and html_vs({'grupos': [[{'n': str(i)}] for i in range(4)]}, d).count('vs chico cruce') == 1),
        ('los colores de cada lado no se parecen: con el servidor que sea y hasta cinco lados',
         all(min(sum((x - y) ** 2 for x, y in zip(_rgb(p), _rgb(q))) ** 0.5 for i, p in enumerate(c) for q in c[:i]) >= 75
             for c in [colores_lados(camiseta({'sv': sv, 'color': d['color']}), 5) for sv in _defs_camisetas()] + [colores_lados(camiseta({'color': '#FFE066'}), 5)])
         and '#FFD24A' not in colores_lados({'a': '#EACB0C', 'b': '#F6F6F6'}, 4)),
        ('las stats de quien no tiene carta salen de lo que se sabe, y si no se sabe nada no se dibujan',
         '>12</b>Eventos' in html_vs({'a': {'n': 'A', 'ev': 12, 'dg': 3, 'dt': 5}, 'b': {'n': 'B'}}, d)
         and '>3/5</b>Duelos' in html_vs({'a': {'n': 'A', 'ev': 12, 'dg': 3, 'dt': 5}, 'b': {'n': 'B'}}, d)
         and 'class="sc-stats"' not in html_vs({'a': {'n': 'A'}, 'b': {'n': 'B'}}, d)),
        ('la ficha de «Ver estadísticas» lleva el color de cada servidor: si cambió, `herramientas/emojis_vs.py --aplicar`',
         all(int(c, 16) == int(camiseta(_sv_datos(sv))['placa'].lstrip('#'), 16)
             for sv, c in re.findall(r"^\s*(\w+): \[0x([0-9A-F]{6}),", _texto_avisos(), re.M))),
        ('la silueta: los pies o el corte siempre sobre el panel, sin tapar el escudo de arriba',
         all(SIL_PANEL + h - a >= SC_ESC_ADENTRO and h >= 0 for a, h in SIL_ALTO.values())),
        ('la carta sin carta mide lo mismo que una de Servidor de verdad (300 × 459,75, el cuerpo a 54,75): en el mano a mano '
         'y en los grupos, del mismo tamaño y a la misma altura que la de al lado (19/11/2026)',
         abs(300 / SC_ALTO - 1200 / 1839) < 0.0005 and 'height:459.75px' in vs and 'top:54.75px;width:300px;height:405px' in vs
         and 'zoom:%.3f' % (456 / SC_ALTO) in vs and 'top:24.5px;width:65.5px;height:65.5px' in vs
         and all(abs(float(z) * SC_ALTO - float(h)) < 1.5 for h, z in re.findall(
             r'class="gh" style="height:([\d.]+)px"><div class="gs" style="zoom:([\d.]+)"',
             html_vs({'grupos': [[{'n': 'A'}], [{'n': 'B'}, {'n': 'C'}, {'n': 'D'}]]}, d)))),
        ('con cuatro lados y sin datos de uno, «Pronóstico: sin datos» sube a la barra: el título de arriba lo tapaba',
         'pr varios nada cuatro' in html_vs({'grupos': [[{'n': 'A', 'ovr': 70}], [{'n': 'B'}], [{'n': 'C'}], [{'n': 'D'}]]}, d)
         and 'nada cuatro' not in html_vs({'grupos': [[{'n': 'A', 'ovr': 70}], [{'n': 'B'}], [{'n': 'C'}]]}, d)),
        ('con grupos, el resultado: quiénes pasan y el resto en gris, sin pronóstico',
         'Ana y Beto pasan' in html_vs({'grupos': [[{'n': 'Ana'}, {'n': 'Beto'}], [{'n': 'C'}]], 'gano': [0]}, d)
         and 'gi perdio' in html_vs({'grupos': [[{'n': 'Ana'}], [{'n': 'C'}]], 'gano': [0]}, d)
         and 'Pronóstico' not in html_vs({'grupos': [[{'n': 'Ana', 'ovr': 80}], [{'n': 'C', 'ovr': 70}]], 'gano': [1]}, d)
         and 'Ana, Beto y 2 más pasan' == _pasan_txt(['Ana', 'Beto', 'C', 'D'])),
        ('el pronóstico dice con qué se hizo: el OVR es el de temporada, no el de la carta de servidor; y sin datos de nadie, no culpa a uno',
         'por OVR de temporada' in html_vs({'a': {'n': 'A', 'ovr': 92}, 'b': {'n': 'B', 'ovr': 82}}, d)
         and 'por Score' in html_vs({'a': {'n': 'A', 'sc': 92}, 'b': {'n': 'B', 'sc': 82}}, d)
         and 'OVR temp. 92' in html_vs({'grupos': [[{'n': 'A', 'ovr': 92}], [{'n': 'B', 'ovr': 82}]]}, d)
         and 'Sin datos todavía' in html_vs({'a': {'n': 'A'}, 'b': {'n': 'B'}}, d)),
        ('el pronóstico con grupos: por el PROMEDIO (ocho flojos no le ganan a uno bueno por ser ocho), con dos lados igual '
         'que el mano a mano, con más suma 100 y nadie en 0, y «??» si de un lado no se sabe nada',
         prob_lados([[{'ovr': 92}], [{'ovr': 82}]]) == ([64, 36], 'OVR promedio')
         and prob_lados([[{'ovr': 60}] * 8, [{'ovr': 95}]])[0][1] > 80
         and prob_lados([[{'ovr': 90, 'sc': 70}], [{'ovr': 60, 'sc': 70}]])[1] == 'Score promedio'
         and prob_lados([[{'ovr': 90, 'sc': 70}], [{'ovr': 60}]])[1] == 'OVR promedio'
         and sum(prob_lados([[{'ovr': 99}], [{'ovr': 40}], [{'ovr': 41}], [{'ovr': 42}]])[0]) == 100
         and min(prob_lados([[{'ovr': 99}], [{'ovr': 40}], [{'ovr': 41}], [{'ovr': 42}]])[0]) >= 2
         and prob_lados([[{'ovr': 80}], [{'n': 'x'}]]) is None
         and '??' in html_vs({'grupos': [[{'n': 'A', 'ovr': 80}], [{'n': 'B'}]]}, d)),
        ('las tarjetas de un lado: una grande; ocho en dos filas de cuatro de 150 px o más, y ninguna más ancha que su lado',
         acomodar(1, 470, 352)[0] == 1 and acomodar(8, 470, 352)[:2] == (2, 4) and acomodar(8, 470, 352)[2] > 150
         and all(acomodar(n, 470, 352)[3] <= 470 for n in range(1, 9))),
        ('el remake (02/11/2026): con carta, nada de lo que la carta ya dice (ni la letra ni el OVR); sí la forma, la '
         'noche y el cara a cara; el nombre largo sin carta se achica en vez de partirse',
         'class="rg"' not in html_vs({'a': {'n': 'A', 'rg': 'S', 'ovr': 90, 'carta': 'https://pub-a.r2.dev/a.webp', 'forma': 'GGP',
                                            'noche': 'Esta noche pasó con Badterne'},
                                      'b': {'n': 'B', 'rg': 'A', 'ovr': 80, 'carta': 'https://pub-a.r2.dev/b.webp'}, 'h2h': [2, 1]}, d)
         and '>90</b>OVR' not in html_vs({'a': {'n': 'A', 'ovr': 90, 'carta': 'https://pub-a.r2.dev/a.webp'}, 'b': {'n': 'B', 'ovr': 80}}, d)
         and '>80</b>OVR' in html_vs({'a': {'n': 'A', 'ovr': 90, 'carta': 'https://pub-a.r2.dev/a.webp'}, 'b': {'n': 'B', 'ovr': 80}}, d)
         and 'pasó con Badterne' in html_vs({'a': {'n': 'A', 'noche': 'Esta noche pasó con Badterne'}, 'b': {'n': 'B'}}, d)
         and '>2</u>' in html_vs({'a': {'n': 'A'}, 'b': {'n': 'B'}, 'h2h': [2, 1]}, d)
         and 'Primer cruce' in html_vs({'a': {'n': 'A'}, 'b': {'n': 'B'}, 'h2h': [0, 0]}, d)
         and 'font-size:14px' in html_vs({'a': {'n': 'PUBLICENEMYNUMEROUNO'}, 'b': {'n': 'B'}}, d)
         and 'font-size:34px' in html_vs({'a': {'n': 'Ana'}, 'b': {'n': 'B'}}, d)),
        ('la imagen del resultado: «X pasa» arriba en vez del pronóstico y el que perdió en gris',
         'Oasis pasa' in html_vs({'a': {'n': 'Oasis', 'ovr': 87}, 'b': {'n': 'Liberia', 'ovr': 76}, 'gano': 'a'}, d)
         and 'ld b perdio' in html_vs({'a': {'n': 'Oasis', 'ovr': 87}, 'b': {'n': 'Liberia', 'ovr': 76}, 'gano': 'a'}, d)
         and 'ld a perdio' not in html_vs({'a': {'n': 'Oasis', 'ovr': 87}, 'b': {'n': 'Liberia', 'ovr': 76}, 'gano': 'a'}, d)
         and 'Pronóstico' not in html_vs({'a': {'n': 'Oasis', 'ovr': 87}, 'b': {'n': 'Liberia', 'ovr': 76}, 'gano': 'a'}, d)),
        ('en equipos, el promedio dice cuántos cuentan: «1 de 2 con datos» y no «2 raperos» como si promediaran los dos',
         '1 de 2 con datos' in html_vs({'grupos': [[{'n': 'A', 'ovr': 78}, {'n': 'B'}], [{'n': 'C', 'ovr': 70}]]}, d)
         and '2 raperos' in html_vs({'grupos': [[{'n': 'A', 'ovr': 78}, {'n': 'B', 'ovr': 70}], [{'n': 'C', 'ovr': 70}]]}, d)),
        ('🛍️ lo de la Tienda en el VS: el fondo de Discord en su mitad y el efecto sobre su carta; sin arte, el VS de siempre',
         _prueba_tienda(d)),
        ('lo que viene de Discord se escapa: ningún HTML crudo',
         '<b>x' not in html_afiche(dict(a, nombre='<b>x</b>', horario='<i>9</i>'), 'FFA', d)
         and '&lt;i&gt;9' in html_afiche(dict(a, nombre='<b>x</b>', horario='<i>9</i>'), 'FFA', d)),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    print('\n  %s\n' % ('todo ok' if not mal else '🔴 %d problema(s)' % mal))
    return 1 if mal else 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        sys.exit(_self_check())
    arg = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None   # noqa: E731
    tipo, sv = arg('--tipo'), (arg('--sv') or '').upper()
    if tipo not in ('afiche', 'llave', 'vs', 'img') or not re.match(r'^[A-Z]{2,5}$', sv) or (arg('--id') and not re.match(r'^[a-f0-9]{16,40}$', arg('--id'))):
        sys.exit('uso: python bot/kit.py --tipo afiche|llave|vs|img --sv FFA [--id <id>]')
    # 🖼️ /perfil y /vitrina a pedido: toda la cola del objeto (el servidor no importa: la tarea va con «UL»)
    if tipo == 'img':
        sys.exit(correr_img())
    if tipo == 'vs' and '--muestra' in sys.argv:
        import requests
        i = sys.argv.index('--muestra')
        ks = (sys.argv[i + 1:i + 3] + ['snow', 'makmah'])[:2]
        lob = requests.get('https://underlegends.pages.dev/api/lobby', timeout=30).json()
        T = {f['k']: f for f in lob.get('tabla') or []}

        def _lado(k):
            f = T.get(k) or {'n': k}
            c = next((x for x in ('temporada', 'competitivo', 'servidor') if x in (f.get('c') or [])), '')
            if 'servidor' in (f.get('c') or []) and f.get('sv') == sv:
                c = 'servidor'                   # la misma regla que `cartaDe()` en avisos.js
            j = (lob.get('cartas') or []).index(c) if c else -1
            ver = (f.get('cv') or '').split('.')[j] if c and f.get('cv') else ''
            fl = ''.join(chr(0x1F1E6 + ord(x) - 97) for x in (f.get('cc') or '')) if len(f.get('cc') or '') == 2 else ''
            return {'n': f.get('n'), 'fl': fl, 'ovr': f.get('ovr') or 0, 'sc': f.get('sc') or 0, 'rg': f.get('rg') or '',
                    'carta': ('%s/%s/%s.webp%s' % (lob['r2'], k, c, '?v=' + ver if ver else '')) if c else ''}
        v = {'ev': 'COMPE POR 1.5 DOLARES', 'ronda': 'Cuartos', 'titulo': 'LA REVANCHA',
             'sub': '%s le ganó la última vez' % _lado(ks[0])['n'], 'a': _lado(ks[0]), 'b': _lado(ks[1])}
        # ⚠️ de MUESTRA: los últimos 5, la racha y el cara a cara salen de los perfiles, que el lobby no trae
        v['a'].update(forma='GGPGG', racha=3, noche='Esta noche pasó con Badterne')
        v['b'].update(forma='PGGPG', racha=0, noche='Esta noche le ganó a Drexx')
        v['h2h'] = [2, 1]
        # 🖼️ `--fondo-a bandera|<url>` y `--fondo-b …`: la mitad de cada uno (Tus fondos → «El VS en vivo de Discord»)
        for lado_ in ('a', 'b'):
            if arg('--fondo-' + lado_):
                v[lado_]['fondo'] = arg('--fondo-' + lado_)
        # 🏁 `--gano a|b`: la imagen del resultado (`vsResultado()` en avisos.js)
        if arg('--gano') in ('a', 'b'):
            v['gano'] = arg('--gano')
            v['h2h'] = [3, 1] if v['gano'] == 'a' else [2, 2]
        # 🏟️ `--liga fmh-tricolor`: el VS de una batalla de liga, con las cartas de liga de los dos (`html_vs_liga()`)
        if arg('--liga'):
            v['liga'] = {'id': arg('--liga'), 'n': arg('--liga').replace('-', ' ').upper(), 'j': 5}
            v['a']['k'], v['b']['k'] = ks[0], ks[1]
        os.makedirs(SALIDA, exist_ok=True)
        ruta = os.path.join(SALIDA, 'vs_muestra_%s_%s%s%s.jpg' % (ks[0], ks[1], '_' + v['gano'] if v.get('gano') else '', '_' + arg('--liga') if arg('--liga') else ''))
        foto(html_vs_liga(v, _sv_datos(sv)) if v.get('liga') else html_vs(v, _sv_datos(sv)), ruta, jpeg=True)
        print(ruta)
        sys.exit(0)
    if tipo == 'vs':
        sys.exit(correr_vs(sv))
    sys.exit(correr(tipo, sv, arg('--id')))
