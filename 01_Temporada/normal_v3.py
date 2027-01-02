
import os as _osruta
RAIZ = _osruta.path.dirname(_osruta.path.abspath(__file__))
def _r(*p): return _osruta.path.join(RAIZ, *p)
# 🔴 LA RAIZ AL PATH **ACA ARRIBA**, Y ESTABA OCHO LINEAS DEBAJO DEL
# PRIMER `import comun`. El `from comun.temporada import SELLO` de mas
# abajo corria antes de este insert, asi que solo funcionaba cuando el
# cwd ya era la raiz del proyecto — que es como lo corre el ciclo
# (`python bot/pipeline.py`), y por eso nunca se vio.
#
# ⚠️ `CLAUDE.md` dice que **cada carta corre desde su propia carpeta**.
# Corrido asi —`cd 01_Temporada && python generar.py`— reventaba con
# `ModuleNotFoundError: No module named 'comun'`. Medido el 22/09/2026 con
# `herramientas/puedo_generar.py`, que es justo la herramienta que existe
# para que un fallo asi no se descubra en produccion.
#
# ⚠️ Y NO SE VEIA MIENTRAS EL POOL ESTABA EN 0: el generador salia antes
# de importar nada con «no quedo nadie que dibujar». Aparecio en cuanto
# entraron las 6 primeras personas de la T1.
import sys as _sys
if _osruta.path.dirname(RAIZ) not in _sys.path:
    _sys.path.insert(0, _osruta.path.dirname(RAIZ))
import json
import re as _re
C = []

# Se sumaron SS y SSS: antes el rango S abarcaba 35 puntos (65-100) y el B
# solo 11, asi que Konan 91 y Tuca 66 compartian color.
#   SSS 82+ · SS 73 · S 62 · A 48 · B 37 · C 26 · D 18 · E resto
GRAD = {
 # SSS negro · SS naranja · S rosado · A rojo · B azul · C verde · D gris · E marron
 #
 # La primera parada va MUY clara (casi blanca) a proposito: esa zona
 # queda detras de la foto, y si el color arranca saturado le tapa la
 # cara al avatar. El color pleno recien aparece pasado el 30%, que es
 # donde la mascara de .c-photo empieza a desvanecerla.
 'SSS':("linear-gradient(168deg,#D8D4E0 0%,#4A4552 30%,#1A1822 62%,#000000 100%)", False),
 'SS': ("linear-gradient(168deg,#FFEBD2 0%,#FFA04A 30%,#D96A12 62%,#7A3305 100%)", False),
 'S':  ("linear-gradient(168deg,#FFDCEC 0%,#F573AE 30%,#C43574 62%,#66123A 100%)", False),
 'A':  ("linear-gradient(168deg,#FF9494 0%,#E63333 34%,#A81F1F 68%,#5E1010 100%)", False),
 'B':  ("linear-gradient(168deg,#A3B0FF 0%,#5966F2 34%,#333DA8 68%,#171B52 100%)", False),
 'C':  ("linear-gradient(168deg,#8FEDAC 0%,#33BF5A 34%,#1B7C39 68%,#0C3F1D 100%)", False),
 'D':  ("linear-gradient(168deg,#DDE1EA 0%,#9AA1B2 34%,#616879 68%,#2C303B 100%)", False),
 'E':  ("linear-gradient(168deg,#CFA57E 0%,#9C6838 34%,#68431F 68%,#31200D 100%)", False),
}
# EL RANGO SALE DEL SCORE COMPETITIVO. Siempre, en las tres cartas.
# La unica forma de subir de rango es en el competitivo: ser primero de la
# temporada no te hace primero del competitivo. Son cosas distintas.
#   SSS 82+ · SS 73 · S 62 · A 48 · B 37 · C 26 · D 18 · E resto
# Son los MISMOS umbrales que usa la Competitiva, a proposito: el rango es
# uno solo por persona y tiene que dar igual en todas sus cartas.
#
# Consecuencia asumida: en esta carta el numero y el color dicen cosas
# distintas. El color dice QUIEN SOS (tu nivel competitivo), el numero dice
# QUE HICISTE en la temporada. Bloody es #1 de temporada con OVR 92 y carta
# de rango A, y esta bien que asi sea.
UMBRAL = [('SSS',82),('SS',73),('S',62),('A',48),('B',37),('C',26),('D',18)]

# El COLOR y el NUMERO son otra cosa: los dos hablan de la TEMPORADA, que no
# es lo mismo que el competitivo (la temporada tiene eventos bonus, cacerias,
# multiplicadores). Por eso el gradiente se elige con el OVR y con sus propios
# umbrales, no con los del Score.
#   SSS 88+ · SS 82 · S 74 · A 67 · B 61 · C 56 · D 52 · E resto
UMBRAL_COLOR = [('SSS',88),('SS',82),('S',74),('A',67),('B',61),('C',56),('D',52)]
# 🎟️ La de quien todavía no jugó (ver `card()`): neutra, de ningún rango —el bloqueado tampoco es E: está antes—.
# Grafito frío, sin el azul de la D ni el marrón de la E
GRAD_SIN_JUGAR = ("linear-gradient(168deg,#EDEDEB 0%,#8C8C88 34%,#4A4A47 68%,#1C1C1B 100%)", False)

def rango(score):
    """La LETRA. Sale del Score competitivo, siempre."""
    for k, v in UMBRAL:
        if score >= v:
            return k
    return 'E'


def letra_rango(c):
    """La letra de esa persona, o `''` si todavía no la ganó.

    🔴 EL RANGO ES EL DEL COMPETITIVO, Y EL COMPETITIVO PIDE 10 EVENTOS.
    Dlx, 23/09/2026: *«sin 10 eventos no hay letra en ninguna carta»*.
    Con 1 evento esta carta decía **A** mientras el Ranking Competitivo
    estaba vacío y la página pública decía «Falta 9 EV» — la misma
    persona con dos respuestas, que es lo que `CLAUDE.md` marca como el
    error más grave del proyecto.

    ⚠️ EL PISO SALE DE `comun/requisitos.py`, no se escribe acá: es el
    mismo número que decide si se emite la carta Competitiva, y tenerlo
    dos veces es tenerlo mal una vez.

    🔴 Y SALE DE `comun.rangos.letra_de()`, LA MISMA QUE LA PÁGINA Y LOS
    AVISOS. Esto la calculaba con el Score del pool de TEMPORADA, que no
    junta los alias, y la Servidor y la País con el del competitivo: el
    27/09/2026 los dos Score diferían en 7 personas. Ver `letra_de()`.
    """
    import os as _os
    import sys as _sys
    _sys.path.insert(0, _os.path.dirname(_os.path.dirname(
        _os.path.abspath(__file__))))
    from comun.rangos import letra_de
    return letra_de(c.get('raw'))

def tier_color(ovr):
    """El COLOR de la carta. Sale del OVR de temporada."""
    for k, v in UMBRAL_COLOR:
        if ovr >= v:
            return k
    return 'E'

# 🔴 SALE DE `comun/temporada.py`, NO SE ESCRIBE ACA. Estuvo a mano
# en CUATRO archivos y los cuatro decian «un solo lugar para
# cambiarlo»: el dia del reset las cuatro cartas siguieron diciendo
# PRE con la T1 ya empezada. No fallaba, imprimia otra temporada.
from comun.temporada import SELLO as TEMPORADA  # noqa: E402,F401

UL = open(_r('ul_b64.txt'), encoding='utf-8').read().strip()   # logo Under Legends

# El escudo (icono de Discord, o silueta si no hay) vive en comun/escudos.py,
# compartido con las otras dos cartas. Estaba duplicado en las tres y una se
# quedo sin el fallback: ver el docstring de ese modulo.
# (la raíz ya está en el path: se pone arriba del archivo, ver el comentario)
from comun.escudos import LOGO, escudo
# ⚠️ Y LA BANDERA TAMBIEN SALE DE comun/. Esta carta la pedia a flagcdn
# teniendola en el repo: 04_Pais/banderas/ tiene las dieciseis oficiales
# bajadas de ese mismo CDN. Pedirla afuera significa que la carta no se dibuja
# sin internet, que en Chromium aislado sale sin bandera y sin avisar, y que
# se usa una imagen de 80 px de ancho donde el repo tiene una de 1280.
from comun.banderas import src as bandera


# 🟣 FFA, CON SUS COLORES (Dlx, 05/10/2026: «¿puedes hacer que el logo de FFA en la temporada se haga visible con sus
# colores? porque aparece blanco»). La silueta blanca era a propósito —su ícono de Discord es un póster y a 38 px es
# ruido—, pero su escudo a color de la carta Servidor (`comun/escudos_cuad/`, sólo la tinta, sin fondo) sí se lee:
# los micrófonos violetas y las letras rosas. Sólo en esta carta; la Competitiva y la de País siguen con la silueta
A_COLOR = ('FFA',)
_logos_color = {}


def _logo_color(sv):
    """El escudo a color de `sv`, achicado a 160 px (en la carta mide 38) y en base64; `''` si no está."""
    if sv not in _logos_color:
        uri = ''
        try:
            import base64, io as _io
            from PIL import Image
            ruta = _osruta.path.join(_osruta.path.dirname(RAIZ), 'comun', 'escudos_cuad', 'sv_%s.png' % sv.lower())
            im = Image.open(ruta).convert('RGBA')
            im.thumbnail((160, 160))
            b = _io.BytesIO()
            im.save(b, 'PNG', optimize=True)
            uri = 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
        except (OSError, ImportError):
            uri = ''
        _logos_color[sv] = uri
    return _logos_color[sv]


def logo_de(sv):
    """`(src, clase)` del escudo de la carta: a color para `A_COLOR`, y si no el de siempre (`escudo()`)."""
    if sv in A_COLOR and _logo_color(sv):
        return _logo_color(sv), 'c-logo a-color'
    return escudo(sv), 'c-logo'


# 🏠 EL SERVIDOR DE LA CARTA ES EL QUE ELEGISTE, NO DONDE MÁS JUGASTE (Dlx, 13/10/2026: «erian es de urban… recuerda
# que quité eso de los servidores para todos a menos que se lo pongan manualmente en la tarjeta»). Era `c['sv']`, el
# argmax del pool: Erian eligió Urban y su carta decía FFA. Sin elegir, no va ninguno. Ver `comun/servidor_elegido.py`
from comun import servidor_elegido as _SE  # noqa: E402
from comun import tag_elegido as _TE  # noqa: E402
from comun import piezas as _PZ  # noqa: E402
from comun.claves import clave as _K  # noqa: E402
from comun import estilos_juego as _EJ  # noqa: E402
from comun.candado import t as _T  # noqa: E402 — lo que escribe la gente va como texto


def chip_servidor(nombre):
    """El <img> del escudo del servidor que eligió `nombre`, o nada: sin elegir no hay pieza (como la bandera)."""
    sv = _SE.de(nombre)
    src, clase = logo_de(sv) if sv else ('', '')
    return '<img class="%s" src="%s">' % (clase, src) if src else ''


def chip_crew(nombre):
    """🛡️ El <img> del logo de su crew, o nada (Dlx, 24/11/2026: «debajo del servidor ahora estará el logo de la crew»).
    Sale de `comun/logo_crew.py`, igual que en la página: la imagen que subió su crew, su escudo armado, el oficial o el
    de su nombre. Un escudo va con su forma (`escudo`); una imagen, en círculo como el servidor (`foto`)."""
    from comun import logo_crew as _LC
    s = _LC.de(_K(nombre))
    if not s:
        return ''
    return '<img class="c-crew %s" src="%s">' % ('escudo' if s.startswith('data:image/svg') else 'foto', s)


def chip_bandera(cc):
    """El <img> de la bandera, o nada si no hay país.

    🔴 `bandera('')` DEVUELVE VACÍO PARA QUE NO SE DIBUJE, y esta carta lo
    dibujaba igual: `<img class="c-flag" src="">`. El navegador pinta ahí su
    ícono de imagen rota. Medido el 27/09/2026: **10 cartas**, las de quien
    tiene una bandera que no es de la Liga (🇯🇵, 🇦🇿, 🇯🇴…) o ninguna. Es la
    regla de `comun/banderas.src()` —*«sin dato no hay pieza»*— con la mitad
    que le tocaba a esta carta sin cumplir.
    """
    s = bandera(cc)
    return '<img class="c-flag" src="%s">' % s if s else ''


def puntos_k(pts):
    """`1250` -> `1.3K`, `12500` -> `13K`. Redondeo de los de siempre.

    🔴 `'%.1f' % 1.25` DA `1.2`. Python redondea al par, así que 1.250
    puntos salían «1.2K» y el perfil decía 1.250: parecía que faltaban 50.
    Medido el 27/09/2026: **30 cartas** redondeaban para abajo (27 con
    1.250, y 6.250 y 5.250). El que mira espera que 1.25 sea 1.3.
    """
    from decimal import Decimal, ROUND_HALF_UP
    k = Decimal(int(pts or 0)) / 1000
    if (pts or 0) >= 10000:
        return '%sK' % k.quantize(Decimal('1'), rounding=ROUND_HALF_UP)
    return '%sK' % k.quantize(Decimal('0.1'), rounding=ROUND_HALF_UP)

def tag(c):
    """Devuelve (texto, tier). El tier define el efecto visual del TAG.
       t1 dorado = legendario · t2 púrpura = épico · t3 azul = raro · t4 gris = común
       El orden ES la prioridad: gana el primero que cumple.

    🏷️ LA CASCADA DEL 14/10/2026 (Dlx: «crear más tags… crea muchísimos más y combinaciones para cada tarjeta ahora que
    tenemos más información»). De 11 textos a 37, y el piso (🎤 COMPETIDOR) deja de llevarse a casi la mitad. El terreno
    de esta carta es la ACTIVIDAD de la temporada: el Most Wanted, las misiones, el precio por cabeza, las divisiones,
    los trofeos y la constancia. Los duelos y las finales son de la Competitiva; lo de un servidor, de la Servidor.

    ⚠️ LO QUE NO ESTÁ EN LA FILA VIENE EN `tg_t`, que arma el builder (`sheet/hechos_tags.temporada()`): el Most Wanted,
    las misiones, las llaves, el lunes. Si se sacara acá de `mw.json`, el sello no lo vería y la carta quedaría vieja
    (CLAUDE.md: «y tampoco ve lo que depende de otros»). Un pool sin `tg_t` dibuja igual, sin los TAGs nuevos.

    ⚠️ NO REPITE UN CASILLERO DE LA MISMA CARTA. Con RCH y MW abajo, «🔥 RACHA DE 7» y «🎯 CAZADOR (3)» decían el mismo
    número dos veces: se van, y quedan 🔥 EN LLAMAS (sin el número) y los TAGs del Most Wanted que el casillero no
    cuenta —a quién cazaste, si te escapaste—.

    ⚠️ Y NO REPITE EL DE LA SERVIDOR: si la tuya ya dice 🏆 CAMPEÓN o 🔥 EN LLAMAS (`svtag`), ésta cae al siguiente.
    Cada hecho en una sola carta, la más angosta (catálogo, 3.4).

    ⚠️ «LEYENDA» Y «VETERANO» SON TÍTULOS (la escalera de la Servidor): el TAG de los 200.000 pasa a 💯 BICENTENARIO y
    el de los 20 eventos a 🎖️ CURTIDO, para que un título y un TAG no digan la misma palabra.
    """
    h = c.get('tg_t') or {}
    oro, pts, ev, pod = c.get('oro', 0), c.get('pts', 0), c.get('ev', 0), c.get('pod', 0)
    caz, czd, srv = c.get('caz', 0), c.get('czd', 0), c.get('srv', 0)
    sv = h.get('svtag', '')
    # ⚖️ LA RAREZA SALE DE CUÁNTOS LA TIENEN (26/10/2026, Dlx: «regicida no creo que sea tan legendario… hay cosas más
    # difíciles que eso»). Medido sobre `datos/` con `catalogo_tags.de_cada_uno(todos_los=…)`: Legendario es lo que
    # tiene ~2 % o menos y cuesta de verdad; Épico, hasta ~8 %; Raro, hasta ~25 %; Común, el resto. Los números de
    # cada uno están en `sheet/catalogo_tags.py`.
    # ── t1 · lo que casi nadie tiene ────────────────────────────────────
    if oro >= 20:                           return ('👑 DINASTÍA', 't1')
    if h.get('svc', 0) >= 3:                return ('🌐 IMPERIO', 't1')           # campeón en 3+ servidores
    if pts >= 200000:                       return ('💯 BICENTENARIO', 't1')
    if oro >= 10:                           return ('⭐ DECACAMPEÓN', 't1')
    if h.get('busc', 0) >= 2 and czd == 0:  return ('🏃 FUGITIVO', 't1')          # buscado 2+ veces, nunca cazado
    if h.get('dobles', 0) >= 10:            return ('🔋 INAGOTABLE', 't1')        # 2+ eventos el mismo día, 10 días
    if c.get('racha_act', 0) >= 7 and sv != 'llamas':
        return ('🔥 EN LLAMAS', 't1')                                             # la ACTUAL, sin el número: va en RCH
    # ── t2 · lo que distingue ───────────────────────────────────────────
    if h.get('rey'):                        return ('💀 REGICIDA', 't2')          # cazó a El Rey del MW
    if c.get('sob', 0) >= 1:                return ('🛡️ INTOCABLE', 't2')         # buscado y sobrevivió
    if h.get('svc', 0) >= 2:                return ('🗺️ CONQUISTADOR', 't2')      # campeón en 2+ servidores
    # ⚠️ la combinación antes que sus partes: cazar y que te cacen es más raro que cualquiera de las dos
    if caz >= 1 and czd >= 1:               return ('🎯 CAZADOR CAZADO', 't2')
    if h.get('perf', 0) >= 2:               return ('📋 SEMANA PERFECTA x%d' % h['perf'], 't2')
    if caz + h.get('cobro', 0) >= 2:        return ('🎯 CAZARRECOMPENSAS', 't2')  # cazas + precios cobrados
    if h.get('suelto'):                     return ('📜 SE BUSCA', 't2')          # suelto en el MW de esta semana
    if h.get('cab', 0) >= 1:                return ('💰 CABEZA CON PRECIO', 't2')
    if h.get('solo', 0) >= 1:               return ('🐺 LOBO SOLITARIO', 't2')    # cazó sin ayuda
    if pts >= 100000:                       return ('💯 CENTENARIO', 't2')
    if oro >= 5:                            return ('⭐ PENTACAMPEÓN', 't2')
    # ⚡ 🗳️ 💎 los del 19/10/2026 (Dlx los aprobó; cada uno vive sólo en esta carta)
    if h.get('relampago'):                  return ('⚡ RELÁMPAGO', 't2')          # 2+ eventos ganados la misma semana
    if h.get('fav'):                        return ('🗳️ FAVORITO DEL PÚBLICO', 't2')  # el público lo votó 5+ veces
    if h.get('elite'):                      return ('💎 CREW DE ÉLITE', 't2')      # en una crew de Diamante o más
    if h.get('dcor'):                       return ('🚪 DEBUT CON CORONA', 't2')  # ganó su primer evento
    if h.get('fenix', 0) >= 1:              return ('🐦‍🔥 FÉNIX', 't2')            # revivido y llegó a la final
    if c.get('seg', 0) >= 3 and oro <= 1:   return ('🥈 SIEMPRE EN LA FINAL', 't2')
    if h.get('podsem'):                     return ('📆 PODIO CADA SEMANA', 't2')
    if h.get('cohete'):                     return ('🚀 COHETE', 't2')            # 20+ puestos desde el lunes
    if h.get('dobles', 0) >= 5:             return ('⚡ MARATONISTA', 't2')       # 2+ eventos el mismo día, 5 días
    if h.get('trios', 0) >= 5:              return ('🔺 REY DE LOS TRÍOS', 't2')
    if c.get('sem', 0) >= 5:                return ('🏁 SEMIFINALISTA SERIAL', 't2')
    if h.get('reciente') and pod >= 1:      return ('🌱 PROMESA', 't2')           # debutó hace 14 días y ya hizo podio
    if srv >= 6:                            return ('🛫 NÓMADA', 't2')
    # ── t3 · lo que se ve ───────────────────────────────────────────────
    if h.get('perf', 0) >= 1:               return ('📋 SEMANA PERFECTA', 't3')
    if srv >= 4:                            return ('🌍 TROTAMUNDOS', 't3')
    # 👥 «DE CREW» porque el 🧱 FUNDADOR de la Servidor es otra cosa (jugó el primer evento del servidor)
    if h.get('fcrew'):                      return ('👥 FUNDADOR DE CREW', 't3')  # armó su crew y pasó la semana
    if h.get('rev', 0) >= 1:                return ('🧟 RESUCITADO', 't3')        # revivido en una llave
    if oro >= 1 and sv != 'campeon':        return ('👑 CAMPEÓN x%d' % oro, 't3')
    if h.get('sube'):                       return ('📈 EN ASCENSO', 't3')        # subió de división
    if ev >= 20:                            return ('🎖️ CURTIDO', 't3')
    if h.get('infalt'):                     return ('📅 INFALTABLE', 't3')        # jugó todas las semanas
    if srv >= 3:                            return ('🧳 VIAJERO', 't3')
    # ── t4 · el piso ────────────────────────────────────────────────────
    if pod >= 1:                            return ('🥉 AL PODIO', 't4')
    if ev >= 10:                            return ('🔟 DOBLE DÍGITO', 't4')
    if h.get('reciente'):                   return ('🆕 DEBUTANTE', 't4')
    return ('🎤 COMPETIDOR', 't4')

def clase_nombre(n):
    """El nombre se achica solo si hace falta. MISMA escalera que la
       Competitiva (clase_nombre en gencomp.py): las dos cartas del mismo
       rapero tienen que tratar el nombre igual.
       Medido sobre los 138: 103 tienen <=6 caracteres, 28 tienen 7-8,
       4 tienen 9-10 y 3 tienen 11+. """
    L = len(n)
    return 'n6' if L <= 6 else 'n8' if L <= 8 else 'n10' if L <= 10 else 'n12'


def _hay_foto(av):
    """⚠️ TAMBIEN VALE UN data: URI, NO SOLO UN http.

    El exportador, cuando la URL de Discord da 404, mete en `av` la copia que
    ya esta en el repo —hay diez fotos bajadas y versionadas, ver
    `comun/respaldo.py`—. Con un `startswith('http')` a secas esa foto se
    descartaba en silencio y la carta salia con la INICIAL teniendo la foto.
    """
    # ⚠️ LA DEFINICION VIVE EN comun/respaldo.py desde el 17/09/2026: esta
    # misma linea estaba mal escrita en otros DOS archivos (gencomp.py y
    # normal_gen.py) y arreglarla aca tapo los otros dos, porque la carta de
    # Temporada ya salia bien y nadie volvio a buscarla.
    from comun.respaldo import hay_foto
    return hay_foto(av)


def puesto(c):
    """El número de arriba a la derecha: el puesto OFICIAL, o «—».

    🔴 QUIEN ESTÁ FUERA DE CONCURSO LLEVA «—», NO SU `pos`. El pool le pone
    un `pos` después de los miembros (`construir_pool_temporada.py`) para que
    las comparaciones no se caigan, y ese número no existe en ningún ranking:
    Oasis salía «#80» con 79 oficiales. Mientras sin portón no había carta no
    se veía; desde el 29/09/2026 la Temporada es de todos los que están en la
    Lista (Dlx: «Dale»), así que se ve.
    """
    if c.get('fc') or not c.get('pos'):
        return '—'
    return '#%d' % c['pos']


def pieza_tag(tg):
    """🧩 La pastilla del TAG, `(texto, nivel)`: la que va en la carta y cada variante del Inventario.
    📏 EL TAG LARGO APRIETA LAS LETRAS, NO LA FILA (14/10/2026). La pastilla vive entre la temporada y el UL en una
    fila flex: medido, «🏁 SEMIFINALISTA SERIAL» dejaba 3.7 px de cada lado y «🎟️ PRIMER EVENTO PENDIENTE» 0 —se
    tocaban—. Desde 21 caracteres va con menos espaciado (`.c-band.largo`), desde 25 con casi nada (`.muylargo`)"""
    cls = tg[1] + (' muylargo' if len(tg[0]) >= 25 else ' largo' if len(tg[0]) >= 21 else '')
    return '<div class="c-band %s" %s>%s</div>' % (cls, _PZ.marca('tag'), tg[0])


def card(c):
    # 🔴 SIN 10 EVENTOS NO HAY LETRA. Dlx, 23/09/2026, mirando esta
    # misma carta: *«no — sin 10 eventos no hay letra en ninguna carta»*.
    # El rango **es** el competitivo, y el competitivo pide 10; mostrarlo
    # con 1 evento es darle una letra que todavia no gano.
    #
    # ⚠️ Y ESTA ES LA UNICA CARTA QUE IMPRIME UNA LETRA debajo de los 10.
    # La Competitiva tambien la imprime pero **no se emite** sin el
    # requisito, asi que nunca se ve. Pais y Servidor muestran el rango
    # como GEMA y como color de la carta, no como letra: ahi no se toca
    # nada — sacarlo dejaria la carta sin color.
    #
    # ⚠️ EL COLOR DE ESTA NO DEPENDE DEL RANGO, y por eso el hueco no
    # rompe nada: sale del OVR (la linea de abajo). Es la regla de
    # `CLAUDE.md` —*«el color sale del OVR y la letra del Score»*— que
    # justamente por estar separadas deja quitar una sin tocar la otra.
    # 🎟️ SIN JUGAR (Dlx, 05/10/2026: la Temporada es la recompensa del nivel 1 del Pase, y quien llega sin haber jugado
    # la recibe con «—» — «3. A»—, y se llena con su primer evento). Sin OVR no hay color de rango ni número que mostrar:
    # la carta va neutra y todo lo que mide la temporada dice «—». Es la regla de siempre: sin dato no hay pieza.
    if c.get('sinjugar'):
        c = dict(c, ovr=0, pts=0, ev=0, pod=0, sem=0, mis=0, caz=0, sob=0, czd=0, oro=0, racha=0, racha_act=0, srv=0,
                 pos=0)
    rg = '—' if c.get('sinjugar') else letra_rango(c)
    g, bright = GRAD_SIN_JUGAR if c.get('sinjugar') else GRAD[tier_color(c['ovr'])]   # el COLOR sale del OVR de temporada
    # 🏷️ el TAG que eligió de su inventario, si eligió uno (Dlx, 25/10/2026); si no, la cascada
    # 🔴 TAMBIÉN SIN JUGAR (26/10/2026): el «primer evento pendiente» pisaba lo elegido, así que el dueño elegía un TAG,
    # la carta se redibujaba y salía igual. Como en la Competitiva (`gencomp.tag_de()`): primero lo elegido
    tg = _TE.para('temporada', _K(c.get('raw') or '')) or (('🎟️ PRIMER EVENTO PENDIENTE', 't4') if c.get('sinjugar') else tag(c))
    # 📏 el TAG largo aprieta las letras: ver `pieza_tag()`
    # 🧩 la pieza TAG y todas sus variantes, para el Inventario (`comun/piezas.py`): la carta trae dibujado cada TAG
    # que se le puede poner, así la página lo cambia ADENTRO de la carta y sale igual que acá
    auto = (('🎟️ PRIMER EVENTO PENDIENTE', 't4') if c.get('sinjugar') else tag(c))
    piezas = _PZ.script({'tag': _PZ.variantes('temporada', _K(c.get('raw') or ''), lambda t, n: pieza_tag((t, n)), auto=auto)})
    av  = c['av'].replace('?size=128', '?size=512')
    # 🎤 SIN FOTO —no se puso o la ocultó— VA LA SILUETA, no la inicial (Dlx, 03/10/2026). Ver comun/sin_foto.py
    from comun import sin_foto as SF
    _quien = c.get('raw') or c.get('n') or ''
    foto = ('<img src="%s" onerror="%s">' % (av, SF.onerror('c-sil', _quien))) if _hay_foto(av) else SF.img('c-sil', _quien)
    pts = puntos_k(c['pts'])
    # SET C — las seis se leen por tema, de a pares por fila (Dlx, 14/10/2026: «en la tarjeta de temporada quiero que
    # quites el SEM y pongas ahí MIS, que dirá cuántas misiones ha hecho… lo de MW podría ser así CAZADOS/CUÁNTOS FUE
    # CAZADO y poner donde dice CAZ la racha de uno»; y a qué racha, «Racha de eventos»):
    #   volumen (PTS EVT) · logro (POD MIS) · constancia y Most Wanted (RCH MW)
    # MIS = misiones cumplidas en la temporada (`construir_pool_temporada.misiones_cumplidas()`).
    # RCH = racha de eventos, actual/máxima: la de 🔥 del ranking (el formato 'a/b' de esa columna).
    # MW  = a cuántos cazó / cuántas veces lo cazaron. Antes era sobrevivió/veces que fue objetivo; «sobrevivió» lo
    #       tienen 3 personas, y cazar es lo que se hace.
    # Fuera SEM: las semis siguen adentro de POD y del OVR.
    mw  = '%d/%d' % (c.get('caz', 0), c.get('czd', 0))
    rch = '%d/%d' % (c.get('racha_act', 0), c.get('racha', 0))
    if c.get('sinjugar'):
        pts = mw = rch = '—'
    st  = [(pts,'PTS'),                 (str(c['ev']),'EVT'),
           (str(c['pod']),'POD'),       (str(c.get('mis',0)),'MIS'),
           (rch,'RCH'),                 (mw,'MW')]
    if c.get('sinjugar'):
        st = [('—', l) for _v, l in st]
    filas = ''.join('<div class="c-stat" style="grid-column:%d"><span class="c-val">%s</span>'
                    '<span class="c-lbl">%s</span></div>' % (1 if i%2==0 else 3, v, l)
                    for i,(v,l) in enumerate(st))
    # 🔀 LA COLUMNA DE LA IZQUIERDA ES QUIÉN ERES Y LA DE LA DERECHA DÓNDE ESTÁS (Dlx, 24/11/2026, a la maqueta de dos
    # planes: «Plan A, pero acomoda bien las cosas»). Abajo del número van la bandera, el servidor y la CREW (nueva:
    # `comun/logo_crew.py`); la letra se muda abajo del puesto. Es la regla de `CLAUDE.md` —«la bandera es identidad,
    # el número es ranking»— y de paso separa el OVR de la letra, que salen de cosas distintas (Temporada y Competitivo)
    # y juntos se leían «93 B» como si fueran una sola. En el plan B (la crew abajo del servidor, sin mover la letra) el
    # logo de la crew pisaba el nombre de quien tiene las tres piezas: Makmah, el #1.
    # Sin letra (menos de 10 eventos) o sin jugar, debajo del puesto no va nada: sin dato no hay pieza
    rk = '' if c.get('sinjugar') or not rg else '<span class="c-rank">%s</span>' % rg
    # 🎯 LA LETRA SE CENTRA CON LAS CIFRAS, NO CON «#» (Dlx, 24/11/2026: «asegúrate que la letra esté bien posicionada
    # basado en la cantidad de caracteres del #»). Centrada con «#1» entero caía debajo del «#»; el «#» va colgado a la
    # izquierda de las cifras (`.c-hash`, fuera de la caja), así la letra queda en el medio de «1», «14» o «145»
    ps = puesto(c)
    ps = '<i class="c-hash">#</i>' + ps[1:] if ps.startswith('#') else ps
    # 🎭 los estilos de juego (Dlx, 22/12/2026), en el borde DERECHO desde el 25/12 (Dlx: «en la derecha, para que no
    # choque con los logotipos de la bandera, crew, etc.»; dónde, en `_EJ.CARTAS`). Van AL LADO de `.card` y no adentro: la carta
    # recorta a sus hijos y las insignias sobresalen. El envoltorio existe sólo si hay estilos: sin ellos no cambia nada
    est = _EJ.columna('temporada', _EJ.de(_K(c.get('raw') or '')), _K(c.get('raw') or ''),
                      degrade=tuple(_re.findall(r'#[0-9A-Fa-f]{6}', g)))
    abre, cierra = ('<div class="con-est" style="position:relative;width:300px;height:438px">\n', est + '</div>\n') if est else ('', '')
    return """  <div>
  %s<div class="card%s %s %s" style="--grad:%s">
    <div class="c-bg"></div>
    <div class="c-tex"></div><div class="c-shine"></div><div class="c-vig"></div>
    <div class="c-photo">%s</div>
    <div class="c-edge"></div>
    <div class="c-pos"><span class="c-num">%s</span>%s</div>
    <div class="c-fila">
      <div class="c-season">%s</div>
      %s
      <img class="c-ul" src="%s">
    </div>
    <div class="c-left">
      <div class="c-ovr">%s</div>
      <div class="c-sep"></div>
      %s
      %s
      %s
    </div>
    <div class="c-name">%s</div>
    <div class="c-rule"></div>
    <div class="c-stats"><div class="c-vdiv"></div>%s</div>
    <div class="c-frame"></div>
  </div>
  %s<div class="tag">Rango %s · %s</div>
  %s
  </div>
""" % (abre, ' bright' if bright else '', tg[1], clase_nombre(c['raw']), g, foto, ps, rk, TEMPORADA, pieza_tag(tg), UL,
       '—' if c.get('sinjugar') else c['ovr'],
       chip_bandera(c['cc']), chip_servidor(c['raw']), chip_crew(c.get('raw') or ''), _T(c['raw'].upper()), filas, cierra, rg,
       _SE.de(c['raw']) or '—', piezas)




def render(datos):
    return ''.join(card(c) for c in datos)
