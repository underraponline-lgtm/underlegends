# -*- coding: utf-8 -*-
"""LO QUE LA WEB MUESTRA, EN UNA SOLA CLAVE DE KV.

    python bot/subir_web.py            dice qué subiría, sin subir
    python bot/subir_web.py --aplicar  lo sube
    python bot/subir_web.py --auto     el self-check, sin red

🔴 UNA CLAVE Y NO CUARENTA Y CINCO. El Worker tiene **10 ms de CPU por
request** —es el límite que manda en todo este proyecto— y leer una
clave por persona para armar un ranking son 45 viajes a KV por visita.
Acá se arma el payload **una vez por ciclo** y el Worker sólo lo sirve:
una lectura y un template.

⚠️ ES LA MISMA REGLA QUE YA SIGUE `/card`: el Worker no calcula, lee
algo ya masticado. Ver `CLAUDE.md` — *«por eso el Worker no lee el
Sheet: lee datos ya masticados en KV o D1»*.

⚠️ Y LA CUENTA ATRÁS VIAJA COMO **INSTANTE**, no como «faltan 30 min».
El texto lo arma el navegador de quien mira, con su reloj. Mandar
minutos desde acá daría un contador que miente desde el segundo uno,
porque el payload se escribe una vez por hora. Es lo mismo que ya
aprendió `getProximos()` del Apps Script.
"""
import io
import json
import os
import re
import sys
import unicodedata
from collections import Counter, defaultdict

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, BASE)
sys.path.insert(0, SCR)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

# 🔴 LOS REQUISITOS, DE SU UNICO LUGAR. La web tiene que ofrecer sólo las
# cartas que la persona **se ganó**, y eso no lo sabe el inventario de R2:
# ahí quedaron las de la pre-temporada. Ver `_cartas()`.
from comun import requisitos as RQ  # noqa: E402

#: la clave. `web:` para que se vea de un vistazo que no es de `/card`.
CLAVE = 'web:lobby'
#: 🔑 LOS PERFILES VAN EN OTRA CLAVE: el lobby se baja en CADA visita y el
#: perfil sólo cuando alguien abre uno. Juntos, el Inicio cargaría el
#: historial de toda la Liga para mostrar cinco nombres.
CLAVE_PERFILES = 'web:perfiles'
#: todas las llaves de la temporada, para los links viejos: ver `armar()`
CLAVE_LLAVES = 'web:llaves'
#: ⚔️ el ranking de Duelos entero (`/api/duelos`), aparte del lobby desde el 29/10/2026: lo pide el Ranking al abrir Duelos
CLAVE_DUELOS = 'web:duelos'

#: cuántos entran al ranking de la página. No son todos a propósito: el
#: payload viaja entero en cada visita y una tabla de 300 no se lee.
#:
#: ⚠️ ERA 50 Y AHORA 200. El 50 venía de una página que era **una tabla**:
#: con buscador, filtros por servidor y por país y orden por columna, una
#: lista larga deja de ser un problema y pasa a ser el contenido. Medido:
#: 54 filas pesan 8,4 KB del payload, o sea ~160 bytes cada una; 200 son
#: ~32 KB, que es menos que una sola foto de las que la página muestra.
TOPE = 200

#: 🔑 EL BUCKET ES PUBLICO Y LAS CARTAS ESTAN AHI. Es el dato que la web
#: no estaba usando y que es **todo el proyecto**: `/card` se las manda a
#: Discord desde esta misma URL. La clave es `<nombre en minúsculas>/
#: <carta>.webp`, estable a propósito (ver `urlCarta()` en worker.js).
R2 = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev'

#: Las cuatro, en el orden en que la página las muestra.
CARTAS = ('temporada', 'competitivo', 'servidor', 'pais')

#: Cuántos minutos después de empezar un evento sigue siendo «lo que
#: viene».
#:
#: 🔴 ERAN 180 Y MOSTRABAN EL PASADO COMO FUTURO. Dlx, 24/09/2026:
#: *«eso de lo que se viene está desactualizado»*. Medido en ese momento:
#: la sección anunciaba «DESGRACIAS EN TOKYO VOL 12» con el cartel de
#: **EN VIVO** parpadeando, y el evento había empezado **hace 160
#: minutos**. Con tres horas de gracia eso es lo correcto según la regla
#: y es una mentira según el título del bloque.
#:
#: ⚠️ 90 NO ES UN NUMERO REDONDO CUALQUIERA: es lo que dura una llave.
#: Debajo de eso un evento en curso desaparecería de la página mientras
#: la gente lo está jugando, que es el error contrario.
VENTANA_VIVO = 90

#: Cuántas llaves viajan en el payload, además de las de «Lo que pasó».
#:
#: ⚠️ LAS MÁS NUEVAS Y NO TODAS. Una llave pesa ~1,5 KB y FFA juega cuatro
#: por día: la temporada entera serían ~600 KB en CADA visita.
#: 🔑 12 Y NO 24 DESDE EL 27/09/2026: las demás viajan aparte, en
#: `CLAVE_LLAVES`, y la página las pide sólo al abrir una (`llaveVieja()`),
#: así que achicar esto no rompe ningún botón ni ningún link. Con 24 el
#: lobby pasaba los 120 KB que se bajan en cada visita.
LLAVES_WEB = 12

#: 📅 cuántos días de calendario viajan en el lobby (29/10/2026). La temporada entera va a `CLAVE_CALENDARIO`
#: (`/api/calendario`) y la piden Eventos, la llave, el panel del socio y el Dashboard (`pideCal` de web/src/App.jsx).
#: 🗓️ 14 DESDE EL 24/11/2026 (eran 28), con el lobby pasado de su tope por cuarta vez: lo que miraba 4 semanas era
#: `sueleHoy()` del Inicio (web/src/medio.jsx), que ya no se dibuja en ningún lado (`Fechas` quedó afuera de la página),
#: y el panel del socio y el Dashboard, que ahora piden la temporada entera. «Cuándo suele jugar» de Eventos usa la
#: temporada entera (Dlx, 24/11: «calcula desde 0 hasta hoy»). Si alguien más mira más atrás, va en `pideCal`
CAL_DIAS = 14
CLAVE_CALENDARIO = 'web:calendario'
#: ⚔️ las últimas batallas de cada uno en el Ranking ELO (`/api/divisiones`), aparte del lobby desde el 09/11/2026: las
#: pide Ranking → Divisiones para «Tus últimas batallas». Ver `divisiones.para_web()` y `batallas_web()`
CLAVE_DIVISIONES = 'web:divisiones'
#: 🧑 LAS CARAS DE QUIENES QUEDAN FUERA DE LA TABLA (`/api/caras`), aparte del lobby desde el 29/11/2026: eran `avs`, 12,6 KB
#: comprimidos de los 52,8 del lobby —un Discord ID y un hash cada una, que no se comprimen— y crecían con cada persona
#: nueva; el lobby se pasó de su tope por cuarta vez por eso. Cambian poco, así que la página las guarda un día
#: (`pedirCaras()` de bot/paginas/datos.js) y las vuelve a pedir sólo si cambió `caras_v`, la huella que sí viaja en el lobby
CLAVE_CARAS = 'web:caras'


def _caras_v(avs):
    """🧑 La huella de `avs` (8 letras), para que la página sepa sin bajarlas si las que guardó siguen valiendo."""
    import hashlib
    return hashlib.md5(json.dumps(avs or [], ensure_ascii=False, separators=(',', ':')).encode('utf-8')).hexdigest()[:8]


def _nom(s):
    """El nombre sin el subrayado de Discord: `__RAP EXHIBITION__` es
    `RAP EXHIBITION`. Se veía tal cual en «Lo que pasó» y en el
    calendario."""
    return str(s or '').strip().strip('_*~ ').strip()


def _json(*p):
    try:
        with io.open(os.path.join(BASE, *p), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def _lunes(ahora=None):
    """El lunes de esta semana en hora del este, `AAAA-MM-DD`: la semana de la Liga arranca el lunes a las 00:00 ET."""
    import datetime as dt
    from zoneinfo import ZoneInfo
    t = (ahora or dt.datetime.now(dt.timezone.utc)).astimezone(ZoneInfo('America/New_York'))
    return (t.date() - dt.timedelta(days=t.weekday())).isoformat()


def foto_semana(pool, escribir=False, ahora=None):
    """El ranking de Temporada como estaba al empezar la semana: `{semana, pos: {nombre: puesto}, o: {nombre: lugar}}`.

    🔑 Dlx, 02/10/2026: *«1. me gusta · 3. me gusta»* — las flechas de cuánto subió cada uno esta semana y el «NUEVO»
    de quien debutó. Las saca `armar()` contra esta foto. La toma **la primera corrida de cada semana** (con
    `escribir`, o sea con `--aplicar`) y `bot/ci/guardar.sh` la commitea: sin eso el runner limpio arrancaría cada vez
    sin memoria y nadie subiría nunca (lo de `avisados.json`).

    ⚠️ EL DÍA DEL ARRANQUE NO HAY CON QUÉ COMPARAR: el paso 0 del ciclo borra la fase de prueba antes de esto, así que
    la foto de ese lunes sale vacía, y vacía no da flechas ni «NUEVO» —todos serían nuevos—. Y una foto de otra semana
    no sirve (sin `escribir` se ignora): compararía contra un lunes que ya pasó.
    """
    import datetime as dt
    f = _json('datos', 'ranking_semana.json') or {}
    lunes = _lunes(ahora)
    if f.get('semana') == lunes:
        return f
    if not escribir:
        return {}
    f = {'_leeme': 'El ranking de Temporada al empezar la semana (lunes 00:00 ET), para las flechas de cuánto subió '
                   'cada uno y el «NUEVO» de quien debutó. La rehace la primera corrida de cada semana: '
                   'bot/subir_web.foto_semana().',
         'semana': lunes,
         'hecha': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
         'pos': {p['raw']: p['pos'] for p in pool if p.get('raw') and p.get('pos') and not p.get('fc')},
         'o': {p['raw']: p.get('o') or p.get('pos') for p in pool if p.get('raw')}}
    try:
        with io.open(os.path.join(BASE, 'datos', 'ranking_semana.json'), 'w', encoding='utf-8', newline='\n') as h:
            json.dump(f, h, ensure_ascii=False, indent=1, sort_keys=True)
            h.write('\n')
        print('   📸 la foto de la semana del %s: %d con puesto' % (lunes, len(f['pos'])))
    except OSError as e:
        print('   🔴 no pude guardar la foto de la semana: %s' % e)
    return f


def movimientos(tabla, gente, foto):
    """`mv` en cada fila de la tabla: los puestos que ganó esta semana (negativo, los que perdió), contra la foto del
    lunes. Sólo cuando no es cero, para no engordar el lobby; sin número ahora o el lunes, nada."""
    fp = (foto or {}).get('pos') or {}
    for f, p in zip(tabla, gente):
        r = p.get('raw')
        if f.get('pos') and fp.get(r) and fp[r] != f['pos']:
            f['mv'] = fp[r] - f['pos']
    return tabla


def debutantes(tabla, perf, ahora=None):
    """`nu` a quien jugó su PRIMER evento esta semana (desde el lunes 00:00 ET): el «NUEVO» del Ranking.

    ⚠️ POR LA FECHA DEL PRIMER EVENTO, no por «no estaba en la foto del lunes». En la fase de prueba las llaves se
    corrigen hacia atrás y entra gente a eventos de la semana pasada: medido el 02/10/2026, 79 «no estaban el lunes» y
    entre ellos Oasis, que jugó el 26/09. Y la semana del arranque no se marca a nadie: ahí todos debutan.
    """
    import datetime as dt
    from zoneinfo import ZoneInfo
    lunes = _lunes(ahora)
    try:
        from comun import temporada as TMP
        ini = (TMP.FECHAS.get(TMP.ACTUAL) or ('',))[0]
    except Exception:                                    # noqa: BLE001
        ini = ''
    if ini and _lunes(dt.datetime.fromisoformat(ini + 'T12:00:00+00:00')) == lunes:
        return tabla
    desde = (dt.datetime.fromisoformat(lunes + 'T00:00:00').replace(tzinfo=ZoneInfo('America/New_York'))
             .astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'))
    E, P = (perf or {}).get('e') or {}, (perf or {}).get('p') or {}
    for f in tabla:
        ts = []
        for x in (P.get(f.get('k')) or {}).get('ev') or []:
            ev = E.get(x[0]) or E.get(str(x[0])) or []
            if len(ev) > 2 and ev[2]:
                ts.append(ev[2])
        if ts and min(ts) >= desde:
            f['nu'] = 1
    return tabla


def armar():
    """El payload que la web necesita. Un dict, listo para `json.dumps`."""
    import cuando as CU
    from comun.temporada import SELLO

    pool = _json('datos', 'temporada_pool.json') or []
    r2 = _json('datos', 'cartas_r2.json') or {}
    # 🔴 EL POOL COMPETITIVO TAMBIEN, PARA PODER PREGUNTAR POR LOS
    # REQUISITOS. Los duelos de País —`dna_t` y `din_t`— viven ahí y no en
    # el de temporada, así que sin esto `requisitos.falta('pais', …)`
    # contesta que falta lo primero para todo el mundo. Es el mismo reparto
    # que ya documenta `comun/requisitos.py` en su self-check.
    _comp = {}
    for x in (_json('datos', 'competitivo_pool.json') or []):
        k = x.get('raw') or x.get('full')
        if k:
            _comp[k] = x
    # 🇦🇷 EL OVR NACIONAL, el número grande de la carta de País (22/11/2026, Dlx: «5: B», con las capturas de «Las siete
    # decisiones»): «Los que mandan» de cada país ordena sus cartas por el número que muestran y no por la Temporada. Sale de
    # `comun.nacional.tabla()`, lo mismo que dibuja la carta (04_Pais/generar.py) y el /versus. Viaja como `on` sólo en quien
    # lo tiene: el lobby tiene tope de peso
    try:
        from comun.nacional import tabla as _tabla_nac
        _onac = _tabla_nac([x for x in (_json('datos', 'competitivo_pool.json') or []) if x.get('raw')],
                           _json('datos', 'mundial.json') or {})
    except Exception as _e:                              # noqa: BLE001
        print('   ⚠️ el OVR Nacional: %s' % str(_e)[:80])
        _onac = {}
    _puede = _del_porton()
    # ⚠️ ORDENADO POR PUESTO Y NO POR PUNTOS. El `pos` ya lo calculó el
    # builder con sus desempates; reordenar acá sería una segunda regla
    # de orden que puede discrepar con la del Sheet.
    # 🔑 Y POR MÉRITO ENTRE TODOS (`o`) desde «fuera de concurso»: quien no es
    # miembro lleva un `pos` después de los miembros —para las cartas— y así
    # se iría al fondo en vez de quedar en su lugar. Sin `o` (un pool de
    # antes), manda `pos`, como siempre.
    # 👤 TODOS, Y LA TABLA CON LOS PRIMEROS `TOPE` (13/10/2026). Dlx, a «sólo los 200 primeros tienen página de perfil»:
    # *«Todos los que jugaron y los del staff»*. La fila de cada uno se arma para el pool entero; la tabla del lobby sigue
    # con los primeros 200 (lo pide cada Inicio) y las demás viajan en `/api/perfiles` (`p[k].f`), que la página baja
    # sólo al abrir un perfil. Ver `_perfiles_extra()`
    todos = sorted((p for p in pool if p.get('raw')), key=lambda p: p.get('o') or p.get('pos') or 9999)
    gente = todos[:TOPE]

    from comun import respaldo as _resp
    _foto = _con_foto()
    _ver, _vieja = _versiones()
    # 🙈 quien ocultó su foto va con su inicial en toda la página (Dlx, 02/10/2026: «1. A»; ver `fotos.ocultas()`)
    _sin = set(_ocultas_ids())
    # 🧑 EL ID DEL PADRÓN CUANDO EL POOL NO LO TRAE (13/10/2026: Catarsis salía con la «C» en el Ranking —Valen: «me veo
    # en el top global y mi foto es una C»—; el pool lo tenía sin Discord ID y el padrón, verificado y con el suyo). Sólo
    # si ese nombre es de UNA persona en el padrón: dos con el mismo nombre no son ninguna. Medido: 2 de 108 sin ID
    _pid = _ids_del_padron(_resp._norm)
    def _did(p):
        return str(p.get('discord_id') or '').strip() or _pid.get(_resp._norm(p.get('raw')), '')
    # 🏷️ y los del staff que no compiten, para su perfil (ver `_solo_rol()`)
    # ⚠️ NO SE LLAMA `_staff`: así se llama la función del jurado, el host y el DJ de cada anuncio (`**_staff(x)`, más
    # abajo en esta misma función), y una variable local con ese nombre la tapaba en TODA la función: `TypeError: 'list'
    # object is not callable` cada vez que había un evento anunciado, y la web no se subía (13/10 20:52 a 14/10 1:35 AM)
    _staff_rol = _solo_rol(pool)
    _avs = {k: v for k, v in (_avatares({_did(p) for p in pool if _did(p)} | {x['did'] for x in _staff_rol}) or {}).items()
            if str(k) not in _sin}
    _de = _quien(gente)
    _ult = _ultimos(_de)
    # 🔴 LA CREW DE CADA FILA, DE `comun/crews.py` Y NO DEL POOL: el pool la trae de la Lista, que no sabe de las bajas.
    # Dlx, 02/10/2026: «SNOW no es de Follombia, ya te lo dije antes» —se la había sacado el 28/09 en
    # `datos/crews.json` (`_bajas`), y el perfil y las cartas ya lo leían de ahí; la tabla seguía con la Lista
    try:
        from comun.crews import DE_CADA_UNO as _crew_de, norm as _crew_norm
    except Exception:                                    # noqa: BLE001
        _crew_de, _crew_norm = {}, (lambda s: s)
    tabla = [{
        'n': p.get('raw'),
        # 🔑 FUERA DE CONCURSO (Dlx, 27/09/2026): sin número, en su lugar
        # (`o`). El `pos` que el pool le da para las cartas no viaja: la
        # página no tiene que poder mostrarlo.
        'pos': None if p.get('fc') else p.get('pos'),
        'o': p.get('o') or p.get('pos'),
        **({'fc': 1} if p.get('fc') else {}),
        'sv': p.get('sv') or '',
        'cc': p.get('cc') or '',
        # 🔴 `pts` Y NO `total`. `total` es **cuánta gente hay en el
        # pool** —45— así que la primera versión de esta página mostró a
        # los cuarenta y cinco con «45 puntos», todos iguales, sin que
        # nada fallara. Es la forma de siempre en este repo: el dato
        # estaba y se pedía por otro nombre.
        'pts': p.get('pts') or 0,
        'ev': p.get('ev') or 0,
        # ⚠️ VA VACÍO DEBAJO DE 10 EVENTOS, igual que la carta y que el
        # Sheet. Si la web mostrara la letra sería la cuarta pantalla
        # diciendo otra cosa. Ver `01_Temporada/normal_v3.letra_rango`.
        'rg': _letra(p),
        # 🔴 EL COLOR VIAJA CON LA LETRA, no se mapea en el Worker. Es la
        # regla de siempre: `comun/rangos.py` es la fuente del rango y de
        # su acento, y una tabla `{'SSS':'#C77DFF', …}` escrita en
        # `worker.js` sería el SEXTO lugar donde vive el rango —los cinco
        # están contados en `CLAUDE.md`, y dos de ellos ya se
        # desincronizaron—. Mandándolo masticado, cambiar un acento en
        # `rangos.py` lo cambia en la web sola, en el ciclo siguiente.
        'rgc': _acento(_letra(p)),
        # 🔑 EL SCORE, SÓLO DE QUIEN TIENE LETRA: es el número del ranking
        # Competitivo, y debajo de 10 eventos no hay ranking que mostrar.
        'sc': (round(float(_comp.get(p.get('raw'), {}).get('score')
                           or p.get('score') or 0), 1) if _letra(p) else 0),
        'ovr': p.get('ovr') or 0,
        # 👥 lo que la edición Crew de su Temporada dibuja y no viajaba: sus estilos de juego (`ej`, `[[estilo, nivel], …]`) y
        # CUÁNTAS misiones cumplió (`mic`, el MIS de la carta: `mis`, abajo, son los puntos). Sólo quien está en una crew y
        # tiene: el lobby tiene tope de peso
        **_de_crew(p, _crew_de.get(_crew_norm(p.get('raw') or ''))),
        # 🇦🇷 el OVR Nacional (`_onac`, arriba), para ordenar las cartas de País de cada país
        **({'on': int(_onac[p['raw']])} if p.get('raw') and _onac.get(p['raw']) else {}),
        'wr': p.get('wr') or '',
        'pod': p.get('pod') or 0,
        # 🔴 LAS TRES MEDALLAS, NO SOLO EL ORO. El medallero de la web
        # leía `seg` y `ter` y el payload mandaba sólo `oro`: las columnas
        # de plata y bronce salían en **0 para todos**, con tres personas
        # que sí tienen plata en el pool. No fallaba —un cero es un
        # número válido— y por eso la tabla se veía bien y mentía.
        'oro': p.get('oro') or 0,
        # 🎯 lo que sumó con las misiones de la semana en la temporada (`bot/misiones.py`)
        'mis': _mis_de(p.get('raw')),
        # ✍️ y con el Writing Challenge de FFA (`bot/writing.py`): la columna «Writing» del ranking. Sólo si sumó
        # algo, como `fc`: son pocos y el lobby ya pasó dos veces los 120 KB
        **({'wch': _wch_de(p.get('raw'))} if _wch_de(p.get('raw')) else {}),
        # 🏟️ las batallas de liga jugadas en la temporada (`_lgj_de()`), para «Actividad · En general». Sólo si jugó
        # alguna, como `wch`: el lobby tiene tope de peso
        **({'lg': _lgj_de(p.get('raw'))} if _lgj_de(p.get('raw')) else {}),
        'seg': p.get('seg') or 0,
        'ter': p.get('ter') or 0,
        'sem': p.get('sem') or 0,
        'crew': _crew_de.get(_crew_norm(p.get('raw') or '')) or '',
        # 🔑 QUE CARTAS TIENE ESTA PERSONA EN R2. La página las muestra de
        # verdad —es lo que el proyecto fabrica— y para eso necesita saber
        # **cuáles existen**, no adivinarlas: construir las cuatro URLs y
        # dejar que el navegador se coma cuatro 404 es una imagen rota por
        # carta que no está.
        'k': _clave(p),
        'c': _cartas(p, r2, _comp.get(p.get('raw')), _puede),
        # 🔑 LA VERSIÓN DE CADA CARTA Y CUÁLES ESTÁN POR REDIBUJARSE. Ver
        # `_versiones()`: sin la primera el navegador muestra una imagen
        # guardada, y sin la segunda la carta contradice al ranking sin
        # decir por qué.
        #
        # ⚠️ COMPACTAS, EN EL ORDEN DE `CARTAS`: como `{carta: versión}` eran
        # 15 KB del lobby —el nombre de las cuatro cartas repetido en cada
        # fila— y el lobby pasó los 120 KB (27/09/2026). `cv` es
        # `"v_temporada.v_competitivo.v_servidor.v_pais"` y `vj`, los
        # índices de las viejas (`"013"`). La página lee las dos formas.
        'cv': _compactas(_ver.get(p.get('raw'))),
        'vj': ''.join(str(i) for i, c in enumerate(CARTAS) if c in (_vieja.get(p.get('raw')) or ())),
        # 🔑 SI ESTA PERSONA TIENE CARA. Dlx, 24/09/2026: *«en la sección
        # de tarjetas sólo quisiera ver tarjetas con avatares, no
        # muestres ahí si no hay avatares»*.
        #
        # ⚠️ VIAJA COMO DATO Y NO SE DECIDE EN LA PAGINA. El navegador no
        # puede saberlo: la cara está **dibujada adentro** del `.webp`,
        # así que desde el HTML una carta con inicial y una con foto son
        # el mismo pedido con el mismo 200. La única forma de preguntarlo
        # del lado del navegador sería mirar los píxeles.
        #
        # ⚠️ Y NO FILTRA LA TABLA NI EL RANKING, sólo la galería. Quien no
        # tiene foto compitió igual, y sacarlo del ranking le borraría lo
        # que sí se ganó. Es *«la bandera es identidad, el número es
        # ranking»* otra vez: la cara decide cómo se ve la carta, no si
        # la persona existe.
        #
        # ⚠️ EL SLUG NO ES `_clave()`. La clave de R2 es el nombre en
        # minúsculas y el inventario de fotos va por `respaldo._norm()`,
        # que además saca espacios y acentos: `Fakin Jose` es
        # `fakin jose` como clave y `fakinjose` como slug. Comparar uno
        # contra el otro le daría «sin foto» a todo el que tenga un
        # espacio o una tilde en el nombre — teniéndola.
        'fo': 1 if (_foto is None
                    or _resp._norm(p.get('raw')) in _foto) else 0,
        # 🔑 LO QUE EL RANKING DE TEMPORADA OFICIAL TIENE Y LA WEB NO. Dlx,
        # 25/09/2026: «chequea cómo está el ranking temporada el oficial…
        # tiene racha, último evento, sobrevivió, cazó, cazado, rango».
        'rch': [p.get('racha_act') or 0, p.get('racha') or 0],
        'caz': p.get('caz') or 0,
        'czd': p.get('czd') or 0,
        'sob': p.get('sob') or 0,
        'ult': (_ult.get('k:' + _clave(p))
                or _ult.get(_resp._norm(p.get('raw')) + '|' + (p.get('cc') or '').lower())
                or ([] if _choque(p) else _ult.get(_resp._norm(p.get('raw'))))
                or []),
        # 🔑 EL AVATAR DE DISCORD, `<id>/<hash>`, para el círculo del ranking.
        # Ver `_avatares()`: la foto de R2 NO, que su dirección es secreta.
        'av': ('%s/%s' % (_did(p), _avs[_did(p)]) if _avs.get(_did(p)) else ''),
    } for p in todos]
    # 🎯 LOS EVENTOS QUE CUENTAN PARA EL COMPETITIVO (13/11/2026): sólo los de servidores Tier 1 —el Score saca los que
    # suman sólo a la Temporada (`tiers.sin('competitivo')`)—, y de ahí los 10 que pide la letra. Para 94 personas no es
    # `ev`, que suma también los de Tier 3: «te faltan 9 eventos» podía mentir. Va sólo cuando difiere; la página usa
    # `evc ?? ev`
    # ⚠️ SIN FILA EN EL COMPETITIVO ES 0, NO `ev` (13/11/2026): su pool arranca en 1 evento de Tier 1, así que quien no
    # está no jugó ninguno. Antes no se mandaba nada y la página caía en `ev`: 75 personas de DDS, FDS y LKR (Tier 3)
    # leían «te faltan 7 eventos de Tier 1» con 0 jugados
    for f, p in zip(tabla, todos):
        _evc = (_comp.get(p.get('raw')) or {}).get('ev', 0)
        if isinstance(_evc, int) and _evc != (f.get('ev') or 0):
            f['evc'] = _evc
    # 🏟️ EL OVR DE SU SERVIDOR, `osv` (17/11/2026, Dlx: «los q mandan en ffa deberia ser de OVR de sv mayor a menor»): el
    # número de su carta de Servidor (`datos/por_servidor.json`, `rankings.por_servidor`), para ordenar «Los que mandan»
    # del perfil de cada servidor. El `ovr` de la fila es el de la Temporada: ordenando por ése, Makmah (92) iba primero en
    # FFA y su OVR de FFA es 74, debajo de Oasis (83). Sólo el de su servidor y sólo si lo tiene: el lobby tiene tope de peso
    try:
        with io.open(os.path.join(BASE, 'datos', 'por_servidor.json'), encoding='utf-8') as h:
            _psv = json.load(h).get('gente') or {}
    except (OSError, ValueError):
        _psv = {}
    for f, p in zip(tabla, todos):
        _o = ((_psv.get(p.get('raw')) or {}).get(f['sv']) or {}).get('ovr')
        if isinstance(_o, (int, float)) and _o:
            f['osv'] = int(_o)
    # 👤 las filas de más allá de la tabla, para su perfil (`_perfiles_extra()`); la tabla, los primeros `TOPE`
    filas_todas, tabla = tabla, tabla[:TOPE]
    # ▲▼ cuánto subió cada uno esta semana y quién debutó: contra la foto del lunes (ver `foto_semana()`)
    movimientos(tabla, gente, foto_semana(pool, escribir='--aplicar' in sys.argv))
    # ⚔️ LOS DUELOS DE CADA FILA, `du: [ganados, jugados]` (29/10/2026): la lista entera de Duelos ya no viaja en el
    # lobby (va a `CLAVE_DUELOS`, ver `main()`), y el Inicio —«Los que mandan», que sólo mira a los de la tabla— la
    # arma con esto. Sólo quien tiene duelos de verdad, con la misma regla que `_duelos()`
    _du = {d['k']: d for d in _duelos(tope=None)}
    for f in tabla:
        if f.get('k') in _du:
            f['du'] = [_du[f['k']]['g'], _du[f['k']]['t']]
    # 🧑 LAS CARAS DE QUIENES QUEDAN FUERA DE LA TABLA (corta en `TOPE`): las historias, «lo último» y las llaves los
    # nombran igual, y sin esto salían con la inicial —medido el 02/10/2026: 19 de 219—. Nombre y cara, nada más (~45
    # bytes cada uno): la página la busca por nombre, `avNombre()` de web/src/liga.js
    _en_tabla = {id(p) for p in gente}
    avs_fuera = [[p.get('raw'), '%s/%s' % (_did(p), _avs[_did(p)])]
                 for p in pool if id(p) not in _en_tabla and p.get('raw') and _avs.get(_did(p))]
    # 🔑 CAZÓ · CAZADO · SOBREVIVIÓ, DE MOST WANTED. Las columnas ya estaban
    # en el ranking (Dlx, 25/09/2026) y leían del pool, que no las tiene: la
    # cuenta vive en `datos/mw.json`. Ver `_mw_suma()`.
    _mws = _mw_suma()[0]
    for p, f in zip(todos, filas_todas):
        m = _mws.get(p.get('raw'))
        if m:
            f.update(caz=m['caz'], czd=m['czd'], sob=m['sob'])
    # 🔑 «SIN VERIFICAR», sólo en quien le falta algo: ver `_sin_verificar()`
    _nv = _sin_verificar()
    if _nv:
        for p, f in zip(todos, filas_todas):
            q = _nv(p)
            if q:
                f['nv'] = q

    _an = _json('datos', 'anuncios.json') or {}
    ann = _an.get('anuncios') or []
    # 📅 Y LO AGENDADO CON /agendar (12/10/2026), como un anuncio más: ver `bot/agenda.py`
    try:
        import agenda as _AG
        ann = ann + _AG.como_anuncios(ann)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin la agenda: %s' % str(e)[:80])
    _link = lambda x: ('https://discord.com/channels/%s/%s/%s'
                       % (x['guild_id'], x['canal_id'], x['msg_id'])
                       if x.get('guild_id') and x.get('canal_id') and x.get('msg_id')
                       else x.get('enlace') or '')       # 📅 el evento programado de su Discord (bot/agenda.py)
    # 🔑 «INSCRIBITE YA» (Dlx, 03/10/2026: «que sea el link de invitación al canal… el de inscripciones mejor… porque
    # la gente no puede entrar de esa forma», y en la página también: «2. A»). La invitación al canal donde se anota
    # ESE evento: la del mismo canal del anuncio, la del canal de inscripciones de su misma categoría, o la primera del
    # servidor. Vacío sin ninguna (DRA): la página usa la del servidor. La misma regla que `invitacionPara()` del vigía
    _svs_ins = ((_json('datos', 'servidores.json') or {}).get('servidores') or {})

    def _inscribir(x):
        ops = [i for i in ((_svs_ins.get(x.get('servidor') or '') or {}).get('invitaciones_inscripcion') or [])
               if i.get('codigo')]
        cid, cat = str(x.get('canal_id') or ''), str(x.get('categoria_id') or '')
        o = (next((i for i in ops if str(i.get('canal_id')) == cid), None)
             or next((i for i in ops if cat and str(i.get('categoria_id') or '') == cat), None)
             or (ops[0] if ops else None))
        return 'https://discord.gg/' + o['codigo'] if o else ''
    _dt_ = __import__('datetime')
    _t = _dt_.datetime.now(_dt_.timezone.utc).replace(tzinfo=None)
    _ahora = _t.strftime('%Y-%m-%dT%H:%M:%S')
    # 📅 desde dónde viaja el calendario en el lobby: la medianoche UTC de hace `CAL_DIAS` (ver `'calendario'` abajo)
    _cal_desde = (_t - _dt_.timedelta(days=CAL_DIAS)).strftime('%Y-%m-%dT00:00:00Z')
    # 🔑 LOS ANUNCIADOS SIN UNA HORA QUE SE PUEDA LEER, UNAS HORAS EN «LO QUE
    # VIENE». Desde el lector ancho (25/09/2026) entran los de DRA, que dan
    # la hora por país —«🇲🇽 16:00 · 🇦🇷 19:00»— y ésa no se convierte en un
    # instante (ver `cuando.momento()`: una hora mal leída sería peor). Sin
    # esto, un evento de esta noche aparecía en «Lo que pasó» apenas se
    # anunciaba. Van con su hora de publicación y `sin_hora`: la página dice
    # «anunciado hace X» en vez de una cuenta atrás.
    SIN_HORA_H = 3
    # 🔴 LO QUE YA SE JUGÓ NO «VIENE». Un anuncio sin hora se quedaba 3 horas en
    # «Lo que viene» aunque ya tuviera su llave: CCFF V.3 (URBF, 28/09/2026) se
    # jugó a las 7:32 PM y a las 10:25 decía «anunciado hace 3 h» (Dlx, con
    # captura). Y uno con hora, en «En vivo», decía «empezó… la llave todavía no
    # está publicada» después de terminado. Si ya tiene llave procesada, sale de
    # acá y va a «Lo que pasó», que es donde está.
    ann_v = ann
    try:
        _sh0 = os.path.join(BASE, 'sheet')
        if _sh0 not in sys.path:
            sys.path.append(_sh0)
        import llaves_web as _LW0
        _c = [{'nombre': x.get('nombre') or '', 'sv': x.get('servidor') or '', 'cuando': x.get('cuando') or '',
               'modalidad': x.get('modalidad') or '', 'link': _link(x)}
              for x in ann]
        _LW0.cruzar(_c, _LW0.leer())
        ann_v = [x for x, c in zip(ann, _c) if not c.get('llave')]
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude mirar qué anuncios ya se jugaron (%s)' % str(e)[:60])
    sin_hora = []
    for x in ann_v:
        if CU.momento(x) or not x.get('cuando'):
            continue
        pub = CU._leer_iso(x['cuando'])
        if pub and 0 <= (_t - pub).total_seconds() < SIN_HORA_H * 3600:
            sin_hora.append(x)
    sin_hora.sort(key=lambda x: str(x.get('cuando')), reverse=True)
    prox = [{
        'nombre': _nom(x['nombre']),
        'sv': x.get('servidor') or '',
        # 🔑 EL INSTANTE, EN ISO UTC. El texto lo arma el navegador.
        'cuando': x['cuando'],
        # 🔴 `cupos` no existe en `datos/anuncios.json` (0 de 236, 20/11/2026): lo que viene salía sin sus cupos
        'cupos': x.get('cupos_texto') or (str(x['cupo_total']) if x.get('cupo_total') else ''),
        # 🔑 EL LINK AL ANUNCIO. Dlx, 24/09/2026: *«lo que se viene
        # próximamente, EN VIVO (con el link del canal o invitación)»*.
        # Un link de Discord pide los **tres** ids —guild, canal y
        # mensaje— y `datos/anuncios.json` guardaba el NOMBRE del canal
        # y el id del mensaje, con lo cual no se podía armar nada. Los
        # tres existen al leer y ahora viajan: ver `anuncios.parsear()`.
        #
        # ⚠️ VA VACIO SI FALTA ALGUNO, y la vista no dibuja el enlace.
        # Un `href` a medias lleva a una página de error de Discord, que
        # es peor que no ofrecerlo. *Sin dato no hay pieza.*
        'link': _link(x),
        'modalidad': x.get('modalidad') or '',
        'premios': (x.get('premios') or '')[:60],
        # quién organiza: la página marca el evento de la Copa de la Liga
        'org': _org(x.get('organizador')),
        **_os(x),
        # ⚖️ jurado, host y DJ, y quien lo publicó: ver `_staff()`
        **_staff(x),
        # 📣 anunciado con tiempo (ver `_con_tiempo()`)
        'ct': 1 if _con_tiempo(x.get('cuando'), x.get('publicado')) else 0,
        # ✍️ «Inscribite ya»: ver `_inscribir()`
        'ins': _inscribir(x),
    } for x in CU.proximos(ann_v, cuantos=5, margen_min=VENTANA_VIVO)]
    prox += [{'nombre': _nom(x['nombre']), 'sv': x.get('servidor') or '',
              'cuando': x['cuando'], 'sin_hora': 1,
              'cupos': x.get('cupos_texto') or '', 'link': _link(x), 'ins': _inscribir(x),
              'modalidad': x.get('modalidad') or '',
              'premios': (x.get('premios') or '')[:60]}
             for x in sin_hora][:max(0, 5 - len(prox))]

    # 🔑 Y LO QUE ACABA DE PASAR, PORQUE «LO QUE SE VIENE» SE APAGA SOLO.
    # Dlx, 24/09/2026: *«hoy día hubieron muchos eventos, hay que mejorar
    # eso de LO QUE SE VIENE, EN VIVO»*. Medido ese día a las 4:35am: la
    # sección estaba **vacía** y era correcto —el último anuncio fue a las
    # 12:11am y la ventana de EN VIVO son 90 min— pero el resultado es que
    # el bloque desaparece justo el día que hubo cuatro eventos.
    #
    # ⚠️ NO SE AGRANDA LA VENTANA. Eso ya fue un bug: `margen_min=180`
    # mostraba como EN VIVO algo de hace 160 minutos. La ventana dice la
    # verdad; lo que faltaba era la otra mitad de la pregunta.
    #
    # ⚠️ Y SE EXCLUYEN LOS QUE YA ESTAN EN `prox`, o el mismo evento sale
    # dos veces —una como «en vivo» y otra como «pasó»— que es exactamente
    # el tipo de contradicción en pantalla que este proyecto persigue.
    _ya = {x.get('msg_id') for x in
           CU.proximos(ann_v, cuantos=5, margen_min=VENTANA_VIVO) + sin_hora}
    # 🔴 «PASÓ» ES QUE ARRANCÓ, NO QUE SE PUBLICÓ. Esto comparaba la hora de
    # publicación, así que un evento anunciado para la noche figuraba como
    # pasado desde que se anunciaba. Ahora cuenta el arranque; y el que no
    # tiene hora, recién cuando deja de estar en «Lo que viene».
    _ini = lambda y: CU.momento(y) or str(y.get('cuando') or '')
    # 🔑 Y SÓLO LO DE LA TEMPORADA, como el calendario (`_calendario()`): desde el arranque, lo de la fase de prueba
    # no es «lo que pasó» —sus llaves se archivaron y el «último campeón» de Eventos salía sin nombre—. Medido
    # con la página en cero (02/10/2026): el 12/10 a la madrugada mostraba los seis últimos de la prueba.
    from comun.temporada import INICIO as _desde
    pas = []
    for x in sorted(ann, key=_ini, reverse=True):
        if x.get('msg_id') in _ya or not x.get('cuando'):
            continue
        if _ini(x) >= _ahora:
            continue                       # todavía no pasó: es de `prox`
        if str(_ini(x))[:19] < _desde[:19]:
            break                          # de antes de la temporada: ya no hay más (van de nuevo a viejo)
        pas.append({
            'nombre': _nom(x['nombre']),
            'sv': x.get('servidor') or '',
            # Dlx, 25/09/2026: «quizás nombrar al organizador también»
            'org': _org(x.get('organizador')), **_os(x),
            # Dlx, 25/09/2026: «poner el rango de esta misma» — el nivel del
            # evento cuando el anuncio lo dice (DRA: TIER 1, 2, 3, MIX)
            'rango': _rango_ev(x.get('rango'), x.get('servidor')),
            'cuando': _ini(x),
            'modalidad': x.get('modalidad') or '',
            'link': _link(x),
        })
        if len(pas) >= 6:
            break

    # 🔑 «VER LLAVES»: la llave de cada uno, si ya se procesó. Dlx,
    # 25/09/2026. El cruce vive en `sheet/llaves_web.py`, con su
    # self-check, porque el anuncio y la llave no comparten ninguna
    # clave: los junta el servidor, la fecha y el nombre.
    #
    # ⚠️ VIAJAN ACÁ Y NO EN UNA CLAVE DE KV PROPIA: son seis como mucho,
    # y el lobby ya se escribe sólo cuando cambia. Ver `llaves_web.py`.
    try:
        _sh = os.path.join(BASE, 'sheet')
        if _sh not in sys.path:
            sys.path.append(_sh)
        import llaves_web as _LW
        regs = _LW.leer()
        # 🔢 los que CUENTAN, antes de sumar los que no (21/10/2026): con las de abajo adentro, el Inicio decía «144
        # eventos» con 134 de la Liga. El self-check lo vio el día que `llaves_sin_sumar.json` tuvo sus primeras 10
        n_eventos = len(regs)
        # 👀 Y LAS DE LOS SERVIDORES QUE NO SUMAN (Dlx, 20/10/2026: «las llaves tienen que estar ahí. Simplemente no
        # cuentan para el ranking»): SÓLO acá, para el calendario y «Ver llave». Ver `llaves_a_entrada.para_ver()`
        # 🔁 SALVO LA QUE YA SE CARGÓ (12/11/2026, Dlx mirando «Qué llaves cuentan»): cuando un servidor pasa a sumar, sus
        # llaves entran como eventos con su número (la DISCORD STYLE ED. 15, #578) y la copia de `llaves_sin_sumar.json`
        # se quedaba —`para_ver()` no borra lo que Discord ya no muestra—, así que la misma llave salía dos veces: 19 de
        # las 27. Mismo mensaje de Discord = la misma llave
        # 🔁 y el mismo evento publicado en otro mensaje (MF DOOM Y MADLIB EDICION 1, DDS 07/11: la llave de 12 y la de 9,
        # cargada como #586): mismo nombre, servidor y fecha que una cargada
        _cargadas = {l for _r in regs.values() if isinstance(_r, dict) for l in _r.get('links') or []}
        _mismo = {(_LW.clave_nombre(_r.get('nombre')), _r.get('sv'), _r.get('fecha')) for _r in regs.values() if isinstance(_r, dict)}
        # 🚪 las de un servidor en Tier 4 se guardan y no se muestran (`pausa`, `llaves_a_entrada.para_ver()`)
        _r4 = _rec4()
        for _k, _v in (_json('datos', 'llaves_sin_sumar.json') or {}).items():
            if isinstance(_v, dict) and _v.get('pausa') and _v.get('sv') in _r4:
                continue
            if (not _k.startswith('_') and isinstance(_v, dict) and _k not in regs
                    and not _cargadas & set(_v.get('links') or [])
                    and (_LW.clave_nombre(_v.get('nombre')), _v.get('sv'), _v.get('fecha')) not in _mismo):
                regs[_k] = _v
        # ⚠️ CON TODOS LOS ANUNCIOS DE CONTEXTO: «Lo que pasó» muestra seis, y
        # la llave de un séptimo no es huérfana (`llaves_web._huerfanas()`)
        llaves = _LW.cruzar(pas, regs, todos=[
            {'nombre': _nom(x.get('nombre')), 'sv': x.get('servidor') or '', 'cuando': _ini(x),
             'modalidad': x.get('modalidad') or '', 'link': _link(x)}
            for x in ann if x.get('cuando')])
        # 🔑 Y LAS MÁS NUEVAS, para que el calendario de «Eventos» abra su
        # cuadro. Ver `LLAVES_WEB`.
        _inst = _LW.instantes(regs)
        for n in sorted(regs, key=lambda n: _inst.get(int(n), 0) if str(n).isdigit()
                        else 0, reverse=True)[:LLAVES_WEB]:
            llaves.setdefault(n, regs[n])
        # 🔑 CON EL ÁRBOL: de qué batalla viene cada lado, que es lo que
        # dibuja el cuadro. Dlx, 25/09/2026, con la imagen de una llave
        # clásica: *«pensé que ibas a crear algo así y rellenar los nombres
        # en esos huecos»*. Ver `llaves_web.enlazar()`.
        llaves = {n: _con_nota(dict(r, rondas=_LW.enlazar(r.get('rondas') or []))) for n, r in llaves.items()}
        _info = {}
        calendario = _calendario(ann, regs, llaves, _LW, CU, _ahora, _info)
        # ⚔️ y los duelos que un servidor programó en su Discord (26/12/2026): sólo acá, no se cruzan con ninguna llave
        try:
            calendario = sorted(calendario + [
                {'t': d['ini'] + 'Z', 'n': d['nombre'], 'sv': d['sv'], 'link': d['link'], 'll': 0, 'jugado': 0, 'fut': 1, 'sh': 0,
                 'mod': 'Duelo'} for d in _AG.duelos()], key=lambda i: i['t'])
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ sin los duelos programados: %s' % str(e)[:80])
        # 🎭 los eventos de estilo que marcó Dlx en el Dashboard (17/11/2026): `je` en cada evento marcado y, resuelto a
        # número, `datos/eventos_estilo.json` para los niveles (`bot/juegos.py`). Nunca frena la web
        # 🎟️ y los Pases que regala cada Tier 1 (`bot/pases_t1.py`, 20/11/2026): los mismos ajustes, una sola lectura
        try:
            import multiplicadores as _MU
            _aj_d = _MU.ajustes_dueno()
        except Exception as _e:                          # noqa: BLE001
            print('   ⚠️ los ajustes del Dashboard: %s' % str(_e)[:80])
            _aj_d = None
        try:
            import eventos_estilo as _EE
            _EE.marcar(calendario, aj=_aj_d, escribir='--aplicar' in sys.argv)
        except Exception as _e:                          # noqa: BLE001
            print('   ⚠️ los eventos de estilo: %s' % str(_e)[:80])
        # 🐣 y los eventos de nuevos (28/11/2026): `nv` en el calendario y `datos/eventos_nuevos.json`, para el Pase Premium
        # de los que jugaron uno (`bot/premium_nuevos.py`). Nunca frena la web
        try:
            import premium_nuevos as _PN
            _PN.marcar(calendario, aj=_aj_d, escribir='--aplicar' in sys.argv)
        except Exception as _e:                          # noqa: BLE001
            print('   ⚠️ los eventos de nuevos: %s' % str(_e)[:80])
        if _aj_d is not None:
            try:
                import pases_t1 as _PT
                _PT.marcar(calendario, aj=_aj_d, escribir='--aplicar' in sys.argv)
            except Exception as _e:                      # noqa: BLE001
                print('   ⚠️ los Pases de los Tier 1: %s' % str(_e)[:80])
        # 🔁 y en «Lo que pasó», el anuncio repetido lleva la llave de su evento (`reanuncio()`)
        for _p in pas:
            if _p.get('llave'):
                continue
            for _c in calendario:
                if _c.get('ll') and reanuncio(_p, {'nombre': _c['n'], 'sv': _c['sv'], 'cuando': _c['t'][:-1]}, _LW):
                    _p['llave'] = _c['ll']
                    if str(_c['ll']) in regs and str(_c['ll']) not in llaves:
                        llaves[str(_c['ll'])] = dict(regs[str(_c['ll'])],
                                                     rondas=_LW.enlazar(regs[str(_c['ll'])].get('rondas') or []))
                    break
        # 🔴 y lo que se canceló con el anuncio en pie (LA REDENCION, 03/10/2026): ver `_cancelados()`
        try:
            _cancelados(calendario, _LW, escribir='--aplicar' in sys.argv)
        except Exception as e:                           # noqa: BLE001
            print('   🔴 los cancelados: %s' % str(e)[:80])
        for _n, _f in _info.items():
            if _n in llaves:
                llaves[_n] = dict(llaves[_n], info=_f)
        # 🔑 Y TODAS, APARTE, para que el link de una llave vieja siga
        # andando. `#/llave/<n>` se hizo para pegarlo en Discord (Dlx,
        # 27/09/2026), y una llave que ya no está entre las `LLAVES_WEB` del
        # lobby caía al calendario sin decir nada (auditoría del 27/09/2026).
        # Viajan en `CLAVE_LLAVES` y la página las pide sólo en ese caso.
        # ⭐ con la nota de cada uno (`llaves_web.notas()`): la página la dibuja en cada carta
        todas = {n: _con_nota(dict(r, rondas=_LW.enlazar(r.get('rondas') or []))) for n, r in regs.items()}
        for _n, _f in _info.items():
            if _n in todas:
                todas[_n] = dict(todas[_n], info=_f)
        # 🔑 los Clásicos de cada llave: la página los marca en su batalla
        _clasicos_de_llaves(llaves, todas)
        # 🔑 LA CLAVE DE LOS QUE SE LLAMAN IGUAL (Dlx, 01/10/2026, la F): en
        # las filas cuyo nombre comparte más de una persona. Ver `_quien()`.
        llaves = _con_claves(llaves, _de)
        todas = _con_claves(todas, _de)
        # 🏷️ LA PLANTILLA SIN LLENAR NO SE MUESTRA COMO NOMBRE (punto 36 de la auditoría de los lectores, 19/11/2026): el
        # #470 «__ Inserte Nombre de la Compe __» se ve FREESTYLE LEAGUE, el #596 «ORDEN DEL CHYPHER», LA SUPERVIVENCIA
        # DEL MAS FUERTE la vuelta #6, y el #530 y el #531, sin título. SÓLO EN LO QUE VA A LA PÁGINA, y después de todo
        # lo que cruza por nombre: en `regs` —y en datos/llaves_t1.json— el nombre es su identidad, y con él se buscan el
        # formato (`_formatos()`), los anuncios y las decisiones. Ver `llaves_web.nombre_visible()`
        _vis = _LW.a_la_vista(regs)
        llaves, todas = _a_la_vista(_vis, regs, llaves, todas, calendario, _LW)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin llaves para «Lo que pasó» (%s)' % str(e)[:60])
        regs, llaves, calendario, todas = {}, {}, [], {}
        n_eventos = 0
        _vis = {}

    # 🔑 LA FASE: prueba hasta que arranca la temporada, y sus fechas. La
    # página decide qué mostrar según el día de quien mira. Ver `FECHAS`.
    from comun.temporada import ACTUAL, FECHAS, descanso as _descanso, vuelve as _vuelve
    _f = FECHAS.get(ACTUAL)
    # los perfiles se arman antes: de ahí sale quién debutó esta semana (el «NUEVO» del Ranking, `debutantes()`)
    # 👤 de todos los que jugaron, no sólo de la tabla (13/10/2026: «Todos los que jugaron y los del staff»)
    _pf = _perfiles(todos, list(_comp.values()), regs, calendario)
    debutantes(tabla, _pf)
    _perfiles_extra(_pf, filas_todas[TOPE:], _staff_rol, _avs, _vd_de(), r2, _puede)
    # 🎙️ el staff en el perfil: en cuántos eventos fue jurado, host, DJ u organizador (`staff_por_persona()`)
    try:
        _de_q = _quien(todos)
        _ge = _json('datos', 'gente_eventos.json') or {}
        _ex = {_de_q.norm(x['raw']): x['k'] for x in _staff_rol if x.get('raw') and x.get('k')}
        # 👥 el equipo de cada evento, en `/api/llaves` y en su llave suelta. ⚠️ En el lobby no: cada visita lo baja
        for _n in todas:
            _eq = equipo_del_evento(_ge.get(str(_n)), _k_del_staff(_de_q, _ex))
            if _eq:
                todas[_n] = dict(todas[_n], staff=_eq)
        _st = staff_por_persona(_ge, _de_q, _ex)
        for _k, _v in _st.items():
            if _k in ((_pf or {}).get('p') or {}):
                _pf['p'][_k]['st'] = _v
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ el staff en el perfil no se armó (%s)' % str(e)[:60])
    # ⭐ con quién conversa cada uno en el chat (`ch`, 21/11/2026): para «Gente para seguir» de Mi cuenta (web/src/sugeridos.jsx)
    try:
        if isinstance(_pf, dict):
            for _k, _xs in _charla(_json('datos', 'chats_dia.json') or {}).items():
                if _k in (_pf.get('p') or {}):
                    _pf['p'][_k]['ch'] = _xs
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ con quién conversa cada uno no se armó (%s)' % str(e)[:60])
    # 🎮 «Cómo se juega acá»: de los anuncios de la temporada (`como_se_juega()`). Va con los perfiles (`/api/perfiles`),
    # que la página de cada servidor ya baja, y NO en el lobby: el 20/11/2026 lo pasó del tope (50,8 KB comprimido)
    try:
        import cuando as _CU
        _an = _json('datos', 'anuncios.json') or {}
        if isinstance(_pf, dict):
            _pf['como'] = como_se_juega(_an.get('anuncios'), _an.get('inscripciones'),
                                        (_json('datos', 'servidores.json') or {}).get('servidores') or {}, _CU.momento, _CU._leer_iso)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ «Cómo se juega acá» no se armó (%s)' % str(e)[:60])
    # 🎯 «Ideal para…», al lado de lo anterior y por lo mismo: en el lobby pesaría en cada visita
    _ids_sv = _ideales(_paginas_socios(), _rec4())
    if _ids_sv and isinstance(_pf, dict):
        _pf['ideal'] = _ids_sv
    # 🗞️ las imágenes de la semana para las redes de cada socio (`bot/redes.py`, 20/11/2026): qué semana y qué piezas,
    # para que «Tu servidor» las muestre para bajar. Las imágenes viven en R2; acá van sólo sus nombres
    try:
        import redes as _RE
        if isinstance(_pf, dict):
            _pf['redes'] = _RE.para_web()
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ las imágenes de redes no entraron a la web (%s)' % str(e)[:60])
    # 🏷️ y en el historial de cada perfil, el mismo nombre que en la llave (`_vis`, arriba; punto 36). Después de
    # `debutantes()`, que guarda el evento con su nombre de siempre en datos/debutantes.json
    for _n, _v in _vis.items():
        if isinstance((_pf or {}).get('e'), dict) and _n in _pf['e'] and _pf['e'][_n]:
            _pf['e'][_n][0] = _v
    # 👥 quién organiza, con su perfil —también el staff que no compite y los de fuera de la tabla— (14/10/2026)
    _orgs_pago = _orgs(ann, tabla, pool, staff=_staff_rol, perfiles=set(_pf or {}))
    _en_t = {f.get('k') for f in tabla}
    _pid_k = {_clave(p): (p.get('raw'), _did(p)) for p in pool if p.get('raw')}
    _pid_k.update({x['k']: (x.get('full') or x.get('raw'), x.get('did')) for x in _staff_rol if x.get('k')})
    _orgp = {}
    for _k in set(_orgs_pago.values()) - _en_t:
        _nm, _dd = _pid_k.get(_k) or ('', '')
        if _nm:
            _orgp[_k] = [_nm, ('%s/%s' % (_dd, _avs[_dd])) if _dd and _avs.get(_dd) else '']
    # 🏟️ las ligas: lo del Inicio va en el lobby y el detalle (las fechas, el flyer entero) aparte (`ligas.separar()`)
    # 🏟️ con el perfil de cada nombre: el de los que jugaron y el del staff (ForceGP, 14/10/2026)
    _cl_lg = {**{x['raw']: x['k'] for x in _staff_rol}, **{p['raw']: _clave(p) for p in todos if p.get('raw')}}
    _lg_lobby, _lg_det = _ligas(_cl_lg)
    # 📈 y el ascenso de cada servidor, al día, en la liga a la que se asciende (`bot/ascenso.py`, 17/10/2026)
    _lg_det = _con_ascenso(_lg_det, _cl_lg)
    # 🏟️ y quién tiene carta de liga (`05_Liga/ciclo.py`, 27/10/2026), para «Tus cartas de liga» y el álbum de cada liga
    # 🏷️ con la marca de quién no compite (18/11/2026): 1 fuera de concurso, 2 staff que no compite (`_con_cartas_liga()`).
    # El staff, sólo si su clave no es de alguien del pool: la misma regla que el perfil mínimo (`_perfiles_extra()`)
    _k_pool = {_clave(p) for p in pool if p.get('raw')}
    _lg_det = _con_cartas_liga(_lg_det, {**{x['k']: 2 for x in _staff_rol if x.get('k') and x['k'] not in _k_pool},
                                         **{_clave(p): 1 for p in pool if p.get('raw') and p.get('fc')}}, _k_pool)
    # 🏟️ las divisiones: lo del lobby y, aparte, las últimas batallas del ELO (`_div()`, 09/11/2026)
    _dv = _div()
    # 📈 y en el lobby, sólo QUÉ servidores tienen ascenso y a qué liga (`{sv: [liga, id]}`): con eso el Ranking sabe si
    # mostrar «Ascensos»; las tablas las pide al abrirlo, con el detalle de las ligas
    if _lg_lobby is not None and (_asc_json().get('sv')):
        _lg_lobby['asc'] = {sv: [X.get('n'), X.get('destino')] for sv, X in _asc_json()['sv'].items()}
    # 🏟️ Y LO DEL INICIO TAMPOCO VIAJA EN EL LOBBY, DESDE EL 25/10/2026: el lobby se pasó del tope de peso (ver «y pesa
    # poco» en `_self_check()`) y su comentario lo había decidido. Va dentro del detalle, en `lobby`, a `ligas.CLAVE_WEB`:
    # la página lo pide aparte (web/src/ligas_datos.js) y lo vuelve a poner en `liga.d.ligas`
    if _lg_det is not None and _lg_lobby is not None:
        _lg_det['lobby'] = _lg_lobby
    _lobby = {
        'temporada': SELLO,
        # 🌙 y en pretemporada, cuándo vuelve (`vuelve`): la página sola ya sabe que cerró, por el día (`bot/pretemporada.js`)
        'fase': dict({'arranca': _f[0], 'termina': _f[1]}, **({'vuelve': _vuelve()} if _descanso() else {})) if _f else None,
        'gente': len(pool),
        # 🔑 cuántos tienen número (los miembros): el «#3 de N» del perfil. ⚠️ Se llamaba `oficiales`, igual que la lista
        # de anuncios oficiales de más abajo (12/11/2026): en un dict literal gana la última y no avisa, y mientras el
        # payload publicado traía el número, el panel del Inicio se rompía con `.filter is not a function`
        'n_oficiales': sum(1 for p in pool if p.get('raw') and not p.get('fc')),
        'tabla': tabla,
        # 🧑 `avs` YA NO VIAJA ACÁ (29/11/2026): va a `CLAVE_CARAS` (ver `main()`), y en el lobby sólo su huella, para que
        # la página sepa si las que guardó siguen valiendo. La página las vuelve a poner en `D.avs` al llegar, así que
        # quien las leía (liga.js, datos.js) no cambia
        'caras_v': _caras_v(avs_fuera),
        '_caras': avs_fuera,
        'proximos': prox,
        # 🔑 cuánto sigue «en vivo» un evento que empezó sin llave a la vista:
        # la página lo lee de acá y no lo escribe (ver `VENTANA_VIVO`)
        'vivo_min': VENTANA_VIVO,
        'pasados': pas,
        'llaves': llaves,
        # 🔑 LA TEMPORADA EN UN CALENDARIO: lo que pasó y lo que viene. Ver
        # `_calendario()`.
        # 📅 EN EL LOBBY, SÓLO DESDE `cal_desde` (29/10/2026): era la única clave que crecía sin techo —toda la temporada,
        # ~1,6 KB comprimidos por semana— y el lobby se pasaba de su tope. El corte es por DÍA, no por hora: si se moviera
        # en cada corrida, el lobby cambiaría siempre y gastaría una escritura de KV por corrida. Lo de antes del corte
        # va a `CLAVE_CALENDARIO` (ver `main()`) y la página lo junta: lo viejo de allá + esto
        'calendario': [c for c in calendario if c['t'] >= _cal_desde],
        'cal_desde': _cal_desde,
        '_calendario': calendario,
        # 🔑 QUIÉN ORGANIZA, CON SU PERFIL: la página los dibuja con su cara
        # (Dlx, 28/09/2026). Ver `_orgs()`.
        'orgs': _orgs_pago,
        # 👥 y el nombre y la cara de los que organizan sin estar en la tabla (staff, o fuera de las 200): `{clave:
        # [nombre, cara]}`, la cara como en `avs` (`Liga.orgsDe()`; `avs` va aparte, a `CLAVE_CARAS`)
        'orgp': _orgp,
        # ✨ los que llegaron al nivel del Pase que hace brillar su carta en las llaves (`pase.NIVEL_BRILLO`, 18/10/2026)
        'brillan': _brillan(tabla, _pid_k),
        # 📋 los formatos de TODA la temporada, con un nombre por formato (Dlx, 14/10/2026). Ver `formato_evento()`
        'formatos': _formatos(regs),
        # 🔴 LOS EVENTOS DE LA TEMPORADA, NO LAS PARTICIPACIONES. El Inicio
        # sumaba `ev` de cada persona y decía «134 eventos» con siete
        # jugados (auditoría del 25/09/2026).
        'eventos': n_eventos,
        'r2': R2,
        'cartas': list(CARTAS),
        # ⚠️ con `todos`, no con la tabla (revisión del 04/11/2026): cortados en 200, FRZ y FVS salían «esperando su primer
        # evento» con 8 y 5 jugadores, Snake Rap con 6 de 49 y Argentina con 54 de 141
        'svs': _servidores(todos),
        # 🚪 «También los conocemos» (Tier 4, 26/12/2026): sólo si hay alguno
        **({'tambien': _tambien()} if _rec4() else {}),
        # 🏅 lo que pide y da cada tier (19/11/2026), para que la página lo lea en vez de escribirlo: sale de las constantes
        # de `bot/tiers.py`, así cambia solo cuando cambian las reglas. ~140 bytes comprimidos
        'tiers_reglas': _tiers_reglas(),
        'paises': _paises(todos),
        'rangos': _escalera(),
        # 🔑 TODO LO DE ACA SALE DE LOS DOS POOLS QUE YA ESTABAN. No hay
        # una consulta nueva ni una hoja nueva: duelos, rachas, crews y
        # récords son campos que el builder ya escribe y que **nadie
        # estaba mirando**. Es la forma de siempre en este repo, del lado
        # bueno: el dato estaba y el consumidor no lo pedía.
        # ⚔️ NO VIAJA EN EL LOBBY (29/10/2026): `main()` lo sube aparte, a `CLAVE_DUELOS` (`/api/duelos`), y el Ranking
        # lo pide al abrir Duelos. El lobby se pasó de su tope por tercera vez; al Inicio le alcanza con el `du` de la tabla
        '_duelos': _duelos(tope=300),
        'rachas': _rachas(gente),
        'crews': _crews(),
        # 🏆 los tiers de las crews (19/10/2026, `bot/crews_tiers.py`): las reglas, y de cada una su tier y su semana
        'crews_tiers': _crews_tiers(),
        # 🃏 la versión de la imagen de la tarjeta de crew de quien la eligió (bot/cartas_crew.py), para las listas de la página
        'crews_im': {k: v for c in (_json('datos', 'crews_vivas.json') or {}).get('crews') or [] for k, v in (c.get('im') or {}).items()} or None,
        # ✂️ y la forma de cada tarjeta, `[[claves], {p, f}]` (`crewPublica()` de bot/crews.js): el efecto y el marco de cada uno la siguen
        'crews_sil': [[list(c['im']), c['sil']] for c in (_json('datos', 'crews_vivas.json') or {}).get('crews') or [] if c.get('im') and c.get('sil')] or None,
        # 🏷️ el TAG que hoy muestra cada carta de cada uno, para «los tuyos» del catálogo de la Guía (`sheet/catalogo_tags.py`).
        # ⚠️ NO VIAJA EN EL LOBBY: `main()` lo sube aparte, a `web:tags` (`/api/tags`), y la Guía lo pide al abrirse. En
        # el lobby lo pasaba de su tope (49,2 KB comprimido contra 50)
        '_tags': _tags_de(),
        # 📈 cuánto sumó cada uno en cada semana, para la tendencia del Ranking (19/10/2026). Tampoco viaja en el lobby:
        # `main()` lo sube a `web:semanas` (`/api/semanas`) y el Ranking lo pide al abrirse
        '_semanas': _semanas_de(gente),
        'records': _records(gente, regs, _comp),
        # 🔑 MOST WANTED: el tablero del período, los cazadores de la temporada
        # y qué se cazó en cada llave. Ver `_mw()` y `bot/most_wanted.py`.
        'mw': _mw(gente, _vis),
        # 🔑 LOS MULTIPLICADORES DE LA SEMANA: el Inicio los muestra y cada
        # evento lleva el suyo. Ver `_mult()` y `bot/multiplicadores.py`.
        'mult': _mult(),
        # 🔑 LAS ENCUESTAS: El Elegido y el ×2 votado. Qué se vota y hasta
        # cuándo; los votos los pide la página aparte. Ver `_enc()`.
        'enc': _enc(),
        # 🔑 LA TIENDA: los números del precio por cabeza y lo último que se
        # cazó. Cuánto vale cada cabeza lo pide la página aparte. Ver `_tienda()`.
        'tienda': _tienda(),
        # 🔑 LAS RIVALIDADES, para marcar el Clásico en una llave en vivo (`multiplicadores.clasicos()`). 📦 El catálogo de
        # las INSIGNIAS ya no viaja acá desde el 21/11/2026: es una lista fija del código y va con la página
        # (`web/src/insignias_catalogo.json`, `python bot/insignias.py --web`); las de cada uno siguen en los perfiles
        # 📦 en orden, los mismos datos comprimen mejor (580 bytes menos entre éste y `alias`, 01/01/2027): son la portada, los baja
        # cada visita. Los apodos, por persona y cada uno en el orden que traía
        'rivales': (lambda x: dict(sorted(x.items())) if x else x)(_rivales(gente)),
        # 🏟️ LAS DIVISIONES DE LA SEMANA (04/10/2026): las tablas de ahora y cómo cerró la anterior. Ver `_div()`
        'div': _dv[0],
        # ⚔️ las últimas batallas de cada uno NO viajan en el lobby (09/11/2026): `main()` las sube a `CLAVE_DIVISIONES`
        '_divisiones': _dv[1],
        # 🎯 LAS MISIONES DE LA SEMANA (05/10/2026): las tres, el progreso y lo sumado. Ver `_mis()`
        'mis': _mis(),
        # 🏟️ LAS LIGAS DE LOS SERVIDORES (12/10/2026, Dlx: «2. Me gusta»): la tabla de cada una y sus últimos resultados.
        # ⚠️ NO VIAJAN EN EL LOBBY (25/10/2026): ni el detalle ni lo del Inicio; `main()` las sube aparte, a
        # `ligas.CLAVE_WEB` (`/api/ligas`), con lo del Inicio en `lobby`. Ver `bot/ligas.py`
        '_ligas': _lg_det,
        # 📅 QUIÉNES ORGANIZAN EN CADA SERVIDOR (12/10/2026, Dlx «5. A»: «uno donde diga cuándo cada sv organiza
        # usualmente y quiénes»). El cuándo ya lo saca la página del calendario; el quiénes, de acá. Ver `_agenda()`
        'agenda': _agenda(),
        # 🔑 LO QUE DLX PIDIÓ PARA EL INICIO EL 25/09/2026: «medir la
        # actividad», «3 mini recent feeds de DRA… información de la liga»
        # y las redes. Ver `_actividad()`, `_novedades()` y `_redes()`.
        'actividad': _actividad(regs),
        # 🔑 CUÁNTA GENTE TIENE LA LIGA. Ver `_comunidad()`.
        'comunidad': _comunidad(),
        # 🔑 LAS NOVEDADES SON LO DE LA LIGA EN DRA, y el feed las REDES.
        # Dlx, 25/09/2026: «lo último de la liga que sea como novedades,
        # información», y las redes en grande aparte, arriba del top 5.
        'novedades': _novedades(tope=8),
        # 📢 LOS ANUNCIOS OFICIALES DE CADA SERVIDOR (12/11/2026, Dlx: «un anuncio oficial, no un anuncio de evento… de
        # todos»): los guarda `bot/anuncios.py` (`oficiales`, ver `oficial_de()`); acá van los 8 más nuevos
        'oficiales': [{'sv': o.get('servidor') or '', 'tit': o.get('tit') or '', 'tx': o.get('tx') or '',
                       't': o.get('cuando') or '', 'link': o.get('link') or ''}
                      for o in sorted(_an.get('oficiales') or [], key=lambda x: str(x.get('cuando') or ''), reverse=True)[:8]],
        # 🔑 EL FEED: lo de DRA y los últimos videos de YouTube de cada
        # servidor, del más nuevo al más viejo. Ver `_feed()`.
        'feed': _feed(),
        # 🔑 LA GUÍA CON LOS NÚMEROS DE VERDAD: cuántos puntos da cada
        # puesto (de `Config`, la tabla con la que se puntúa) y de qué está
        # hecho el OVR y el Score (de `sheet/ovr.py` y `sheet/competitivo.py`,
        # los que calculan). Escritos a mano en la página se quedarían viejos
        # el día que cambie un peso.
        'guia': _guia(),
        'redes': _redes(),
        # 🔑 LOS AKAS, para que la llave en vivo diga «Oasis» donde el
        # organizador escribió «PARK JI SUNG». Ver `_alias()`.
        'alias': (lambda x: dict(sorted(x.items(), key=lambda kv: kv[1])) if x else x)(_alias(tabla)),
        # ⚠️ LOS PERFILES NO VIAJAN EN EL LOBBY: `main()` los saca de acá y
        # los sube aparte, a `CLAVE_PERFILES`. Ver `_perfiles()`.
        '_perfiles': _pf,
        # ⚠️ TAMPOCO TODAS LAS LLAVES: van a `CLAVE_LLAVES`, a pedido
        '_llaves': todas,
        'requisitos': _requisitos(),
        # ⚠️ para que la página pueda decir «esto es de hace X». Un dato
        # sin fecha no se distingue de uno viejo.
        'sello': __import__('time').strftime('%Y-%m-%dT%H:%M:%SZ',
                                             __import__('time').gmtime()),
        # 🔴 Y CUANDO SE LEYERON LOS ANUNCIOS, QUE NO ES LO MISMO. El
        # `sello` es **cuándo se escribió este payload**, y eso se puede
        # mover sin que los datos se muevan: correr `subir_web.py` a mano
        # lo pone en «recién» con anuncios de hace dos horas. Dlx lo vio
        # tal cual —*«eso de lo que se viene está desactualizado y dice
        # que se actualizó hace 35 m»*— y tenía las dos razones: el
        # evento era viejo Y la fecha medía otra cosa.
        #
        # ⚠️ La página muestra ESTE, no el `sello`: quien mira quiere
        # saber de cuándo es lo que está leyendo, no cuándo se copió.
        'leido': _an.get('cuando') or '',
    }
    # 🎯 LA CAZA DE CADA LLAVE, EN SU LLAVE (23/11/2026). `mw.ce` —quién cazó a quién en cada evento— viajaba entero en el
    # lobby y crecía con cada evento (49 llaves, 0,8 KB comprimidos): el lobby se pasó de su tope por tercera vez (52,9 KB
    # contra 52,7; Dlx, al «¿mudo `mw`?»: «Yes, move it»). Lo lee sólo la vista de la llave (llave.jsx, `L.mw`), así que va
    # adentro de cada llave: las que viajan en el lobby lo llevan ahí y todas en `CLAVE_LLAVES`. El resto de `mw` lo dibuja
    # el Inicio (el tablero, los cazados, el top de cazadores) y se queda
    _ce = (_lobby.get('mw') or {}).pop('ce', None) or {}
    for _n, _cz in _ce.items():
        for _dic in (_lobby.get('llaves') or {}, _lobby.get('_llaves') or {}):
            for _k in (_n, str(_n), int(_n) if str(_n).isdigit() else None):
                if _k is not None and _k in _dic:
                    _dic[_k] = dict(_dic[_k], mw=_cz)
                    break
    # 🎯 Y LOS CAZADORES QUE ESTÁN EN LA TABLA, SÓLO CON LO QUE LA TABLA NO TIENE (23/11/2026): `mw.caz` repetía de cada
    # uno su nombre, bandera, servidor y cuántos cazó, la cazaron y sobrevivió —lo mismo que su fila de la tabla, a 20 KB
    # de distancia, donde gzip ya no lo ve repetido—. Quien está en la tabla con exactamente eso viaja `[clave, cobrado]`
    # y la página lo completa con su fila (`Liga` de web/src/liga.js); quien no, entero. 72 de 77: 0,5 KB
    # 🎯 LOS NUEVOS QUE VUELVEN, PARA TODOS (28/11/2026, `bot/retencion.py`): sólo lo que entusiasma y sin nombres. Si son
    # pocos o el número es malo no viaja, y la página no dibuja nada. Unos 30 bytes
    _ret = _ret_publico()
    if _ret:
        _lobby['ret'] = _ret
    _filas = {f.get('k'): f for f in (_lobby.get('tabla') or []) if f.get('k')}
    _mwl = _lobby.get('mw') or {}
    if isinstance(_mwl.get('caz'), list):
        _mwl['caz'] = [_caz_compacto(c, _filas.get(c.get('k'))) for c in _mwl['caz']]
    return _lobby


def _caz_compacto(c, f):
    """Un cazador de `mw.caz` como `[clave, cobrado]` si su fila de la tabla dice lo mismo de él; si no, entero."""
    if f and all(f.get(x) == c.get(x) for x in ('n', 'cc', 'sv')) and \
            all((f.get(x) or 0) == (c.get(x) or 0) for x in ('caz', 'czd', 'sob')):
        return [c.get('k'), c.get('pts') or 0]
    return c


def _staff(x):
    """`{'st': {'j': […], 'h': […], 'd': […]}, 'aut': quien publicó}` de un anuncio, sólo lo que hay: la gente del
    evento para la llave (Dlx, 08/10/2026: *«que ponga quién lo organiza y… los jurados, hosts y dj»*). `aut` va sólo
    si el anuncio no dice organizador: la página lo muestra en su lugar, y la Copa de la Liga sigue contando el «Organiza:»
    escrito (`org`). Ver `anuncios.staff_de()`."""
    s = x.get('staff') or {}
    st = {c: s[k] for k, c in (('jurado', 'j'), ('host', 'h'), ('dj', 'd')) if s.get(k)}
    out = {'st': st} if st else {}
    if not _org(x.get('organizador')) and x.get('autor'):
        out['aut'] = x['autor']
    return out


def _brillan(tabla, pid_k):
    """✨ Las claves de la tabla con el nivel del Pase que hace brillar su carta en las llaves (Dlx, 18/10/2026: «carta
    chica + Pase»). Del nivel de cada cuenta (`datos/pase_niveles.json`, que deja el Pase) y su clave."""
    try:
        import pase as PA
        with io.open(os.path.join(BASE, 'datos', 'pase_niveles.json'), encoding='utf-8') as f:
            niv = (json.load(f) or {}).get('niveles') or {}
    except (OSError, ValueError, ImportError):
        return []
    # 🎯 el 4 desde la curva nueva (26/10/2026), el 8 antes: lo decide `pase.nivel_brillo()`
    tope = PA.nivel_brillo() if hasattr(PA, 'nivel_brillo') else getattr(PA, 'NIVEL_BRILLO', 8)
    out = []
    for f in tabla or []:
        did = str((pid_k.get(f.get('k')) or ('', ''))[1] or '')
        if did and int(niv.get(did) or 0) >= tope:
            out.append(f['k'])
    return sorted(out)


def _org(s):
    """`@!    MMC.` -> `MMC.`: el organizador, sin la arroba ni el relleno."""
    return re.sub(r'^[@!\s]+', '', str(s or '')).strip()


def _os(x):
    """👥 `{'os': [nombres]}` si los organizadores de a uno (`anuncios.organizadores()`) dicen otra cosa que `org`, o `{}`.

    🔑 Dlx, 14/10/2026: *«que los organizadores tengan su foto y perfil»*. «FLENNZS + LEWITO + AX» llegaba como UN
    organizador llamado «FLENNZS LEWITO AX», LA REDENCIÓN VOL.4 (con la mención) sin ninguno, y el «yo» de DEM UZBEKISTAN
    con el nombre de Discord de quien publicó. La página dibuja cada uno con su cara y su perfil (`Liga.orgsDe()`); sólo
    viaja cuando cambia algo, así el payload no repite el nombre."""
    ns = []
    for o in x.get('orgs') or []:
        n = _org((o or {}).get('n'))
        # 🔴 sólo nombres (pasada del 19/10/2026): una mención de rol partida llegaba a la página como organizador
        # («1130…738> ORGANIZADOR»), con un número de Discord adentro
        try:
            import nombres as NB
            n = NB.limpio(re.sub(r'^[\W_]+', '', n)) if n and NB.es_nombre(re.sub(r'^[\W_]+', '', n)) else ''
        except Exception:                                # noqa: BLE001
            n = '' if re.search(r'\d{15,}|[<>]', n or '') else n
        if n and n not in ns:
            ns.append(n)
    return {'os': ns} if ns and ns != [_org(x.get('organizador'))] else {}


#: los nombres de cada cuenta de los servidores (apodo, nombre visible y
#: usuario): lo escribe `herramientas/servidores_de.py` en el paso 1b y vive
#: lo que dura el runner. Ver `APODOS` allá.
APODOS = os.path.join(BASE, '.cache', 'apodos_discord.json')


def _norm_id(s):
    """La clave de un nombre: la de todo el sistema (`nombres.clave()`, 18/10/2026: «ø», letras de fantasía)."""
    import nombres as NB
    return NB.clave(s)


def _norm_id_viejo(s):
    """La de antes: letras y números, sin tildes ni banderas (queda para comparar)."""
    import unicodedata
    s = unicodedata.normalize('NFKD', re.sub('[\U0001F1E6-\U0001F1FF]', '', str(s or '')))
    return ''.join(c for c in s if c.isalnum()).lower()


def formato_evento(v, anuncio=''):
    """📋 El formato de un evento de `datos/llaves_t1.json`, con UN nombre por formato.

    🔑 Dlx, 14/10/2026, a «Cómo se juega» (salían «1VS1» 3, «1 🆚 1» 1, y nada de naves ni de 5 vidas): *«arregla esto y
    asegurate que sea correcto, porque sé que han habido otros eventos, por ejemplo nave de funa, 5 vidas…»*. La página
    contaba la modalidad del ANUNCIO de las 12 llaves que trae; un 5 vidas o una nave casi nunca la escriben. Primero lo
    que dice la FORMA de la llave (la fase de una nave, la ronda de vidas, las llaves de ganadores y perdedores), después
    lo que dicen el anuncio (`anuncio`: su modalidad, de `datos/formatos_llaves.json`) y el título, y si nada dice nada,
    si se jugó por equipos o de a uno."""
    nom = str(v.get('nombre') or '')
    t = _norm_id(' '.join((str(anuncio or ''), nom)))
    rs = [str(r.get('r') or '').lower() for r in v.get('rondas') or []]
    if v.get('funa') or 'nave' in _norm_id(nom):
        return 'Nave de funa'
    if any('vidas' in r for r in rs) or '5vidas' in t:
        return '5 vidas'
    if any('ganadores' in r or 'perdedores' in r for r in rs) or 'dobleeliminacion' in t:
        return 'Doble eliminación'
    for clave, nombre in (('pandill', 'Pandillas'), ('survivalmultiverse', 'Survival multiverse'),
                          ('multiverse', 'Multiverse'), ('royalrumble', 'Royal rumble'), ('traicion', 'Dupla traicionera'),
                          ('cypher', 'Cypher'), ('chypher', 'Cypher'), ('draft', 'Draft')):
        if clave in t:
            return nombre
    u = ' ' + re.sub(r'[^0-9A-Za-z]+', ' ', unicodedata.normalize('NFKD', ' '.join((str(anuncio or ''), nom)))
                     .encode('ascii', 'ignore').decode()).upper() + ' '
    m = re.search(r' ([1-8]) ?(?:VS|V|X) ?([1-8]) ', u)
    if m and m.group(1) != m.group(2) and m.group(1) != '4':
        return '%s vs %s' % (m.group(1), m.group(2))
    if m and m.group(1) == m.group(2) and m.group(1) in '23':
        return '%s vs %s' % (m.group(1), m.group(1))
    if re.search(r' DUPLAS? ', u):
        return '2 vs 2'
    if re.search(r' TRIOS? ', u):
        return '3 vs 3'
    # sin nada escrito: la primera ronda dice si fue por equipos
    r0 = (v.get('rondas') or [{}])[0].get('b') or []
    if any(any(re.search(r'[,+]', str(l)) for l in (b[0] if b else [])) for b in r0):
        return 'Por equipos'
    return '1 vs 1'


def _ret_publico():
    """🎯 `{'sem'?, 'diez'?, 'vol'?}` de `retencion.publico()`, o `None`. Si no se puede medir, no va: la página no lo dibuja."""
    try:
        import retencion as _RT
        return _RT.publico(_RT.cargar())
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ los nuevos que vuelven no entraron al lobby (%s)' % str(e)[:60])
        return None


def _formatos(regs):
    """📋 `[[formato, eventos], …]` de toda la temporada, del que más se juega al que menos (ver `formato_evento()`)."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'formatos_llaves.json'), encoding='utf-8') as f:
            an = (json.load(f) or {}).get('eventos') or {}
    except (OSError, ValueError):
        an = {}
    from collections import Counter
    c = Counter()
    for v in (regs or {}).values():
        if isinstance(v, dict) and v.get('nombre'):
            c[formato_evento(v, an.get('|'.join((v.get('nombre') or '', v.get('sv') or '', v.get('fecha') or ''))))] += 1
    return [[k, n] for k, n in sorted(c.items(), key=lambda x: (-x[1], x[0]))]


def _orgs(ann, tabla, pool, apodos=None, staff=None, perfiles=None):
    """`{organizador: clave de su perfil}`, de los que organizan y además tienen perfil.

    🔑 Dlx, 28/09/2026: *«¿puedes hacer que los organizadores se muestren sus
    perfiles también con su avatar?»*. El «Organiza:» del anuncio es texto
    suelto, y muchas veces es el USUARIO de Discord de quien organiza
    («nachonc_», «ignac.07»): por nombre coincidían 5 de 20. Por eso, si el
    nombre no es el de un perfil, se busca la cuenta de Discord que se llama
    así (UNA sola) y el perfil de esa cuenta.

    ⚠️ EL DISCORD ID NO VIAJA: acá se resuelve a la clave del perfil, que es
    pública (`#/r/<clave>`). Quien organiza y no tiene perfil sigue en texto.
    """
    import muro as _MU
    if apodos is None:
        apodos = {}
        try:
            with io.open(APODOS, encoding='utf-8') as f:
                apodos = (json.load(f) or {}).get('nombres') or {}
        except (OSError, ValueError):
            apodos = {}
    idx = {}
    for did, ns in apodos.items():
        for n in ns or []:
            k = _norm_id(n)
            if len(k) >= 3:
                idx.setdefault(k, set()).add(str(did))
    por_did = {str(p.get('discord_id')): p for p in pool or [] if p.get('discord_id')}
    # 👥 y el staff que no compite (`_solo_rol()`): también tiene perfil (Dlx, 14/10/2026: «que los organizadores tengan
    # su foto y perfil» — Flennzs organiza y juzga, y no tiene fila en la tabla)
    for x in staff or []:
        if x.get('did') and x['did'] not in por_did:
            por_did[x['did']] = {'raw': x.get('raw'), 'cc': x.get('cc'), 'discord_id': x['did'], '_k': x.get('k')}
    claves = {f.get('k') for f in tabla or []} | set(perfiles or ()) | {x.get('k') for x in staff or [] if x.get('k')}
    out = {}
    for x in ann or []:
        # 👥 cada organizador de a uno, con su cuenta cuando el anuncio la dice (mención o «yo»: ver
        # `anuncios.organizadores()`), y además el texto de siempre
        pares = [(_org((y or {}).get('n')), str((y or {}).get('id') or '')) for y in x.get('orgs') or []]
        pares.append((_org(x.get('organizador')), (pares[0][1] if len(pares) == 1 else '')))
        for o, did in pares:
            if not o or o in out or len(_norm_id(o)) < 2:
                continue
            # la cuenta primero: el nombre de Discord («HERYIETEERJOUKATEITHORER») no es el de la Lista
            p = por_did.get(did) if did else None
            k = (p.get('_k') or _clave(p)) if p else _MU.k_de(o, tabla)
            if not k and len(_norm_id(o)) >= 3:
                ids = idx.get(_norm_id(o)) or set()
                p = por_did.get(next(iter(ids))) if len(ids) == 1 else None
                k = (p.get('_k') or _clave(p)) if p else ''
            # 🔤 y si no, el reconocimiento de todo el sistema (`nombres.py`): el alias con cualquier letra, los números
            # como letras («l3wito» es LEWITO). Del nombre de la Lista, su perfil
            if not k:
                import nombres as NB
                q = NB.reconocer().quien(o, did)[0]
                if q:
                    k = _MU.k_de(q, tabla) or next((p.get('_k') or _clave(p) for p in por_did.values() if p.get('raw') == q), '')
            if k and k in claves:
                out[o] = k
    return out


_EMOJI = re.compile(r'<a?:\w+:\d+>')
_MENCION = re.compile(r'<[@#][!&]?\d+>|@everyone|@here')
_HORA_DC = re.compile(r'<t:(\d{9,11})(?::([tTdDfFR]))?>')
_DIAS_DC = ('lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo')
_MESES_DC = ('enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre',
             'noviembre', 'diciembre')


def _hora_discord(seg, estilo='f', sin_el=False):
    """`<t:…>` de Discord, escrita en hora del este: «el miércoles 4 de noviembre a las 6:00 PM (hora del este)».
    La relativa (`R`, «en 2 días») también va con la fecha: el texto se guarda y «en 2 días» dejaría de ser cierto."""
    import datetime as dt
    from zoneinfo import ZoneInfo
    d = dt.datetime.fromtimestamp(seg, ZoneInfo('America/New_York'))
    h = d.strftime('%I:%M %p').lstrip('0')
    # «Cierra el <t:…:F>»: el «el» ya lo puso quien escribió
    fecha = ('' if sin_el else 'el ') + '%s %d de %s' % (_DIAS_DC[d.weekday()], d.day, _MESES_DC[d.month - 1])
    if estilo in ('t', 'T'):
        return 'a las %s (hora del este)' % h
    if estilo in ('d', 'D'):
        return fecha
    return '%s a las %s (hora del este)' % (fecha, h)


def _limpio_md(s):
    """Los renglones de un mensaje de Discord, sin su formato.

    ⚠️ SE SACAN LOS EMOJIS PROPIOS DEL SERVIDOR (`<:CorazonLleno:152…>`):
    afuera de Discord son texto crudo. Y los separadores `▬▬▬`, que en la
    web son un renglón de rayas.
    """
    out = []
    for l in str(s or '').split('\n'):
        # 🕐 la hora de Discord (`<t:1793833200:R>`) se ve en la zona de cada uno ADENTRO de Discord; afuera es texto crudo
        # (el anuncio de los MES AWARDS salió así en Publicaciones, 02/11/2026). Va escrita, en hora del este
        l = _HORA_DC.sub(lambda m: _hora_discord(int(m.group(1)), m.group(2) or 'f',
                                                 sin_el=bool(re.search(r'\bel\s*$', m.string[:m.start()], re.I))), l)
        l = _MENCION.sub('', _EMOJI.sub('', l))
        # un anuncio con ping arranca con «@everyone»: en la página no dice nada
        l = re.sub(r'@(everyone|here)\b', '', l)
        l = re.sub(r'^\s*(-#|#{1,3}|>{1,3})\s*', '', l)
        l = re.sub(r'\*\*|__|~~|`', '', l).strip(' ▬—=·\t')
        if l:
            out.append(l)
    return out


def _discord():
    """Una sesión con el token del bot, o `None` si no hay red o token."""
    if _SIN_RED[0]:
        return None
    try:
        import requests
        import fotos as FO
        s = requests.Session()
        s.headers['Authorization'] = 'Bot ' + FO.env('DISCORD_TOKEN')
        return s
    except (SystemExit, Exception):                      # noqa: BLE001
        return None


def _ocultas_ids():
    """Los Discord IDs de quienes ocultaron su foto (KV `fotos:ocultas`, ver `bot/fotos.py`); sin token, la copia."""
    try:
        import fotos as _FT
        import requests as _rq
        s = None
        # ⚠️ `obligatorio=False`: sin token, `env()` corta el proceso entero (`sys.exit`), y eso no lo ataja un except
        tok = _FT.env('CLOUDFLARE_API_TOKEN', obligatorio=False)
        if tok:
            s = _rq.Session()
            s.headers['Authorization'] = 'Bearer ' + tok
        return _FT.ocultas(s).get('ids') or []
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude leer quién ocultó su foto (%s)' % str(e)[:60])
        return []


#: cuántas caras se le piden a Discord de a una por corrida (ver `_avatares()`): las que faltan son pocas, y esto es
#: un techo por si un día faltan muchas
TOPE_USUARIOS = 60


def _ids_del_padron(norm):
    """`{nombre normalizado: discord_id}` del padrón, sólo los nombres de UNA persona. Sin padrón, vacío."""
    try:
        _sh = os.path.join(BASE, 'sheet')
        if _sh not in sys.path:
            sys.path.append(_sh)
        import construir_padron as _PAD
        pad = _PAD.cargar() or []
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin padrón para las caras (%s)' % str(e)[:60])
        return {}
    cuenta = Counter(norm(p.get('raw')) for p in pad if p.get('raw'))
    return {norm(p.get('raw')): str(p.get('discord_id')).strip() for p in pad
            if p.get('raw') and str(p.get('discord_id') or '').strip().isdigit() and cuenta[norm(p.get('raw'))] == 1}


def _avatares(ids=()):
    """`{discord_id: hash}` de los miembros de DRA, para el ranking.

    🔴 EL AVATAR DE DISCORD Y NO LA FOTO DE R2. La foto congelada vive bajo
    `fotos/<sal>-t1/` y la sal existe para que la cara de alguien no se
    pueda bajar sabiendo su nombre (`comun/temporada.sal_fotos()`):
    publicar UNA de esas direcciones en el payload, que es público, dejaría
    a la vista las 427. El avatar de Discord es lo que cualquiera del
    servidor ya ve, y si la persona lo cambia o se va, el link se muere
    con él, que es justo lo que la sal quería.

    ⚠️ SIN RED O SIN TOKEN, NADIE TIENE CÍRCULO: la página pone la inicial.
    """
    s = _discord()
    if s is None:
        return {}
    # ⚠️ DRA Y FFA, NO SNAKE RAP: medido el 25/09/2026 sobre los 50 del pool
    # con Discord ID, DRA da 33, FFA suma 14 y Snake Rap no suma ninguno —y
    # tarda 11 s en listar sus 7.300—. El avatar es el global de la cuenta,
    # así que alcanza con encontrar a la persona en uno.
    out, vistos = {}, set()
    for sv in ('DRA', 'FFA'):
        try:
            import fotos as FO
            for k, v in FO.avatares_del_servidor(s, FO.guild(sv)).items():
                vistos.add(str(k))
                if v and k not in out:
                    out[k] = v
        except (SystemExit, Exception) as e:             # noqa: BLE001
            print('   ⚠️ sin avatares de %s (%s)' % (sv, str(e)[:60]))
    # 🧑 Y QUIEN JUGÓ Y NO ESTÁ EN DRA NI EN FFA, DE A UNO (`GET /users/{id}`, que el bot puede pedir de cualquier
    # cuenta). Medido el 02/10/2026 sobre las 219 de la prueba: 8 tenían su cara sólo en Snake Rap o en Urban Freestyle
    # y 2 no estaban en ningún servidor del bot, y salían con la inicial —Dlx: «en las historias o en lo último a veces
    # veo personas sin… avatares»—. Listar Snake Rap entero son 8 páginas; esto son tantos pedidos como caras faltan.
    # ⚠️ Quien está en DRA o FFA sin foto puesta ya se sabe: no se vuelve a preguntar (`vistos`)
    faltan = sorted(str(i) for i in (ids or ()) if str(i).isdigit() and str(i) not in vistos)[:TOPE_USUARIOS]
    traidas = 0
    for did in faltan:
        try:
            import time as _t
            for _ in range(3):
                r = s.get('https://discord.com/api/v10/users/' + did, timeout=20)
                if r.status_code == 429:
                    _t.sleep(float((r.json() or {}).get('retry_after', 1)) + .3)
                    continue
                break
            if r.status_code == 200 and (r.json() or {}).get('avatar'):
                out[did] = r.json()['avatar']
                traidas += 1
        except Exception:                                # noqa: BLE001
            continue
    if faltan:
        print('   🧑 caras fuera de DRA y FFA: %d de %d' % (traidas, len(faltan)))
    return out


def _textos_v2(cs):
    """El texto de los componentes V2 de un mensaje (Text Display), en orden."""
    out = []
    for c in cs or []:
        if isinstance(c, dict):
            if c.get('type') == 10:
                out.append(c.get('content') or '')
            out += _textos_v2(c.get('components'))
    return out


def _novedades(tope=3):
    """Lo último que publicó la Liga en DRA, para el Inicio.

    🔑 Dlx, 25/09/2026: *«3 mini recent feeds de DRA únicamente, como una
    pestaña de novedades… información de la liga»*. El canal es
    〢🌍〉rankings-liga-global (`canales.DRA.novedades`), donde se anuncia
    la página, las postulaciones y cada actualización.

    ⚠️ SIN LAS IMÁGENES: las direcciones de los adjuntos de Discord vienen
    firmadas y cambian en cada pedido, así que el lobby cambiaría en cada
    corrida y gastaría una escritura de KV por nada. Va el texto y el link.
    """
    s = _discord()
    sv = _json('datos', 'servidores.json') or {}
    canal = ((sv.get('canales') or {}).get('DRA') or {}).get('novedades')
    guild = ((sv.get('servidores') or {}).get('DRA') or {}).get('guild_id')
    if s is None or not canal or not guild:
        return []
    try:
        r = s.get('https://discord.com/api/v10/channels/%s/messages' % canal,
                  params={'limit': 10}, timeout=20)
        ms = r.json() if r.status_code == 200 else []
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin novedades de DRA (%s)' % str(e)[:60])
        return []
    out = []
    for m in ms if isinstance(ms, list) else []:
        # 🔑 CON EL EMBED, SI LO HAY. Un anuncio «decorado» del bot es un
        # embed con poco o nada de texto, y esto leía sólo el texto: Dlx,
        # 25/09/2026, pidió anunciar en este canal y que saliera en la web.
        # ⚠️ SÓLO LOS `rich` (los que arma un bot): la vista previa que
        # Discord le pone a un link también es un embed, y no es anuncio.
        partes = [m.get('content') or '']
        for e in (m.get('embeds') or [])[:1]:
            if (e or {}).get('type') == 'rich':
                partes += [e.get('title') or '', e.get('description') or '']
        # 🔑 Y LOS COMPONENTES V2 (títulos con #, listas): un mensaje así no
        # trae `content` ni `embeds`, todo su texto vive en los Text Display
        # (tipo 10), a veces adentro de un contenedor o una sección.
        partes += _textos_v2(m.get('components'))
        ls = _limpio_md('\n'.join(p for p in partes if p))
        if not ls:
            continue
        a = m.get('author') or {}
        out.append({'t': str(m.get('timestamp') or '')[:19] + 'Z',
                    'tit': ls[0][:110], 'tx': ' '.join(ls[1:])[:280],
                    'de': a.get('global_name') or a.get('username') or '',
                    'link': 'https://discord.com/channels/%s/%s/%s' % (guild, canal, m['id'])})
        if len(out) >= tope:
            break
    return out


#: las versalitas que usan los anuncios («ʙʀᴏɴᴄᴇ ɪɪɪ»): NFKD no las toca
_VERSALITAS = {'ᴀ': 'a', 'ʙ': 'b', 'ᴄ': 'c', 'ᴅ': 'd', 'ᴇ': 'e', 'ꜰ': 'f', 'ɢ': 'g',
               'ʜ': 'h', 'ɪ': 'i', 'ᴊ': 'j', 'ᴋ': 'k', 'ʟ': 'l', 'ᴍ': 'm', 'ɴ': 'n',
               'ᴏ': 'o', 'ᴘ': 'p', 'ǫ': 'q', 'ʀ': 'r', 'ꜱ': 's', 'ᴛ': 't', 'ᴜ': 'u',
               'ᴠ': 'v', 'ᴡ': 'w', 'ʏ': 'y', 'ᴢ': 'z'}
_TIERS = r'(bronce|plata|oro|platino|diamante|esmeralda|rubi|maestro|leyenda|elite)'


def _rango_ev(s, sv=''):
    """El rango del evento en SU servidor: «ʙʀᴏɴᴄᴇ ɪɪɪ 🥉» -> «Bronce III».

    🔑 Dlx, 25/09/2026: *«quizás poner el rango de esta misma… aplica solo
    para el servidor local, obviamente»*. Es el campo `RANGO` del anuncio.

    ⚠️ SÓLO SI ES UN RANGO: el campo es texto libre y trae «4», «rap»,
    «chill» o «diamante tunesino a lo galatasaray». Tiene que TERMINAR en
    un nivel (con su número o no); si no, no se muestra — mostrar
    «Diamante» de un chiste es peor que no mostrar nada.
    """
    import unicodedata
    t = ''.join(_VERSALITAS.get(c, c) for c in str(s or ''))
    t = unicodedata.normalize('NFKD', t)
    t = ''.join(c for c in t if not unicodedata.combining(c)).lower()
    t = re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]+', ' ', t)).strip()
    # 🔑 SNAKE RAP NUMERA SUS RANGOS: «4», «3️⃣», «INSIGNIA». Dlx, 27/09/2026,
    # con el mensaje de su servidor: Insignia y 1 a 4, más «Chill» sin rango.
    # Un «4» suelto de otro servidor sigue sin decir nada: sólo en el suyo.
    # Los puntos de cada uno viajan con el servidor (`rangos` en `svs`).
    if (sv or '').upper() == 'SR':
        m = re.fullmatch(r'(?:rango )?(insignia|[1-4])', t)
        if m:
            return 'Rango ' + ('Insignia' if m.group(1) == 'insignia' else m.group(1))
        return 'Chill' if t in ('chill', 'sin rango') else ''
    m = re.search(r'(?:^|\s)' + _TIERS + r'(?:\s+(iii|ii|iv|i|v|[1-5]))?$', t)
    if not m:
        return ''
    r = m.group(1).capitalize() + (' ' + m.group(2).upper() if m.group(2) else '')
    return r + (' · Ascenso' if 'ascenso' in t else '')


#: las cinco dimensiones del Score, en el orden de la carta Competitiva
_DIMS = ('E', 'C', 'Dm', 'T', 'V')
#: el nombre de cada dimensión del Score, como la explica `sheet/competitivo.py`
_DIM = {'E': ['⚡', 'Eficiencia', 'puntos por evento'],
        'C': ['🎯', 'Consistencia', 'qué tan seguido llegas a semifinal o más'],
        'Dm': ['👑', 'Dominancia', 'eventos ganados'],
        'T': ['🔥', 'Racha', 'eventos seguidos en semifinal o más'],
        # ⚠️ DÓNDE SUMÁS, no en cuántos jugás: la Diversidad reparte los
        # PUNTOS por servidor (rework A4). Dlx, 25/09/2026, al leer «en
        # cuántos servidores competís»: «asegurate que eso de la diversidad
        # del rework aplique». Aplicaba; el que estaba mal era este texto.
        'V': ['🌍', 'Diversidad', 'dónde sumas tus puntos: repartidos entre servidores vale más']}


def _como_subir(k, anclas):
    """💪 CÓMO SE SUBE CADA DIMENSIÓN, en palabras (Dlx, 13/11/2026: «a veces la gente no sabe cómo mejorar la
    eficiencia, consistencia, dominancia, racha o diversidad… crea un botón ahí, cómo mejorar mis fortalezas»; y al
    verlo: «que sea mejor visto y explicado»). `[qué mide, cómo se sube, qué hace falta para el 100]`: la página arma
    una tarjeta con las tres partes. La vara sale de `competitivo.ANCLAS`, la que las lleva a 0-100: si se mueve, el
    texto la sigue solo."""
    a = anclas or {}
    pct = lambda x: int(round(float(x) * 100))           # noqa: E731
    return {
        'E': ['Tus puntos promedio por evento.',
              'Llega más lejos en cada evento: el puesto es lo que más pesa, y un evento con más gente reparte más puntos.',
              '%s pts por evento' % '{:,}'.format(int(a.get('E') or 0)).replace(',', '.')],
        'C': ['Qué tan seguido llegas a semifinal o más.',
              'Llega a semis evento tras evento: cada vez que caes antes, baja.',
              'semis en el %d %% de tus eventos' % pct(a.get('C') or 0)],
        'Dm': ['Los eventos que ganas, de todos los que compites.',
               'Gana eventos: es lo único que la sube.',
               'ganar el %d %% de tus eventos' % pct(a.get('Dm') or 0)],
        'T': ['Tu mejor racha de eventos seguidos en semifinal o más.',
              'Encadena semis sin caer antes: una caída la corta y vuelve a empezar.',
              '%d eventos seguidos' % int(a.get('T') or 0)],
        'V': ['Cómo se reparten tus puntos entre servidores.',
              'Suma puntos en varios servidores, no sólo en uno: si todo sale del mismo, da 0.',
              'puntos repartidos parejo entre servidores'],
    }.get(k, [])


#: el orden de los componentes del OVR, como los recibe `sheet/ovr.calcular()`
_OVR_COMP = ['Puntos', 'Eventos', 'Win%', 'Podios', 'Most Wanted']
#: cómo se escribe cada puesto de `Config` en la página
_PUESTO = {'campeon': 'Campeón', 'subcampeon': 'Subcampeón', 'tercero': 'Tercero',
           'cuarto': 'Cuarto', 'semifinal': 'Semifinal', 'cuartos': 'Cuartos',
           'octavos': 'Octavos', 'r32': 'Dieciseisavos'}


def _guia():
    """Los números de la Guía, de los mismos lugares que los calculan.

    ⚠️ LA TABLA DE PUNTOS VIVE EN `Config` del Operativo y se lee en vivo;
    si no se puede (sin red, sin credenciales), sale de la última copia en
    `datos/escala.json`, que esta misma función refresca cuando lee bien.
    """
    out = {}
    try:
        sys.path.append(os.path.join(BASE, 'sheet'))
        import ovr as _O
        import competitivo as _C
        out['ovr'] = [[n, int(round(w * 100))] for n, w in zip(_OVR_COMP, _O.PESOS)]
        out['score'] = [_DIM[k] + [int(round(w * 100)), _como_subir(k, _C.ANCLAS)] for k, w in _C.PESOS if k in _DIM]
        out['conf'] = [[1, int(round(_C.confianza(1) * 100))],
                       [_C.CONF_DESDE[0], int(round(_C.CONF_DESDE[1] * 100))],
                       [_C.CONF_HASTA[0], int(round(_C.CONF_HASTA[1] * 100))]]
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ la guía sin pesos (%s)' % str(e)[:60])
    esc = _json('datos', 'escala.json') or {}
    if not _SIN_RED[0]:
        try:
            import motor as _M
            t, mods = _M.tablas(), _M.modificadores()
            nueva = {'tablas': {e: [[_PUESTO.get(k, k), v] for k, v in
                                    sorted(t[e].items(), key=lambda kv: -kv[1])]
                                for e in ('16+', '8-15', '4-7') if t.get(e)},
                     'walkin': [[int(k), int(round(v * 100))] for k, v in
                                sorted(mods.get('walkin', {}).items()) if int(k) > 0],
                     'revivido': int(round(mods.get('revivido', 0.5) * 100))}
            if nueva['tablas'] and nueva != {k: esc.get(k) for k in nueva}:
                io.open(os.path.join(BASE, 'datos', 'escala.json'), 'w', encoding='utf-8',
                        newline='\n').write(json.dumps(dict(nueva, _leeme=(
                            'Copia de Config (Operativo): cuántos puntos da cada puesto '
                            'por tamaño de llave. La refresca bot/subir_web.py cuando lee '
                            'la hoja; es el respaldo de la Guía de la web.')),
                            ensure_ascii=False, indent=1) + '\n')
                esc = nueva
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ los puntos de Config, de la copia (%s)' % str(e)[:60])
    if esc.get('tablas'):
        out['puntos'] = {k: esc[k] for k in ('tablas', 'walkin', 'revivido') if k in esc}
    # 🎯 cuántos buscados por semana, del mismo lugar que los elige: la Guía decía «9» cuando ya eran 12 (19/10/2026)
    try:
        import most_wanted as _MW
        out['mw'] = int(_MW.CUANTOS['semana'])
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ la guía sin el Most Wanted (%s)' % str(e)[:60])
    return out


def _ultimos(de=None):
    """`{nombre normalizado: [fecha, puesto]}` del último evento de cada uno.

    Sale de las llaves procesadas, en el orden en que se jugaron (la hora
    de la llave). Es el `Último Resultado` del ranking oficial.

    🔑 Y `{'k:<clave>': …}` cuando se le pasa `_quien()`: «SOL» sin bandera
    no tenía `ult` porque se buscaba por `nombre|país` (01/10/2026).
    """
    try:
        sys.path.append(os.path.join(BASE, 'sheet'))
        import llaves_web as LW
        from comun import respaldo as _resp
    except Exception:                                    # noqa: BLE001
        return {}
    regs = LW.leer()
    inst = LW.instantes(regs)
    out = {}
    for n in sorted((n for n in regs if str(n).isdigit()),
                    key=lambda n: LW.orden(inst.get(int(n)), regs[n].get('fecha'), int(n))):
        for t in regs[n].get('tabla') or []:
            if t and t[0]:
                # ⚠️ EL DÍA ENTERO, no «24/09»: la temporada puede cruzar de
                # año, y «01/01» ordenado como texto quedaría antes que «24/09»
                v = [regs[n].get('dia') or '', t[1] or '']
                out[_resp._norm(t[0])] = v
                # y por bandera: `Volk` 🇲🇽 y `volk` 🇨🇴 normalizan igual
                for cc in _banderas(t[0]):
                    out[_resp._norm(t[0]) + '|' + cc] = v
                k = de(t[0]) if de else None
                if k:
                    out['k:' + k] = v
    return out


def _youtube(canal, tope=3):
    """Los últimos videos de un canal, por su RSS público: sin clave ni cuota."""
    if _SIN_RED[0] or not canal:
        return []
    try:
        import requests
        import xml.etree.ElementTree as ET
        r = requests.get('https://www.youtube.com/feeds/videos.xml',
                         params={'channel_id': canal}, timeout=20)
        if r.status_code != 200:
            return []
        ns = {'a': 'http://www.w3.org/2005/Atom', 'yt': 'http://www.youtube.com/xml/schemas/2015'}
        raiz = ET.fromstring(r.content)
    except Exception:                                    # noqa: BLE001
        return []
    out = []
    canal_nombre = (raiz.findtext('a:title', default='', namespaces=ns) or '')[:60]
    for e in raiz.findall('a:entry', ns)[:tope]:
        vid = e.findtext('yt:videoId', default='', namespaces=ns)
        t = (e.findtext('a:published', default='', namespaces=ns) or '')[:19]
        if vid and t:
            out.append({'t': t + 'Z', 'tipo': 'youtube', 'tit': (e.findtext('a:title', default='',
                        namespaces=ns) or '')[:120], 'vid': vid, 'canal': canal_nombre,
                        'link': 'https://www.youtube.com/watch?v=' + vid})
    return out


def _feed(tope=16, por_sv=2):
    """Las redes de la Liga: los últimos videos de YouTube de cada servidor.

    🔑 Dlx, 25/09/2026: *«abajo de la Liga hoy irían los posts más recientes
    de las redes sociales, con flechas para ir a la siguiente página»*.

    ⚠️ YOUTUBE SÍ, INSTAGRAM Y TIKTOK NO: YouTube publica un RSS abierto por
    canal; Instagram y TikTok piden una app aprobada y un token por cuenta.
    De esos dos van los links, en «Seguí a la Liga».
    """
    svs = ((_json('datos', 'servidores.json') or {}).get('servidores') or {})
    out = []
    rec4 = _rec4()
    for sv, x in svs.items():
        if x.get('confirmado') and x.get('youtube_id') and sv not in rec4:
            # 📺 LOS DOS MÁS NUEVOS DE CADA UNO, no los nueve más nuevos de toda la Liga (13/10/2026): con nueve, el que
            # sube mucho tapaba a los demás —esa tarde eran DRA 3, FFS 3, SR 2 y FFA 1—, y Socios muestra el último
            # de cada socio («Lo que publican», Dlx: «promocionamos los eventos pero también lo que se publica de las
            # redes sociales»). El más nuevo de todos sigue primero
            for v in _youtube(x['youtube_id'])[:por_sv]:
                out.append(dict(v, sv=sv, de=x.get('nombre') or sv))
    out.sort(key=lambda x: x['t'], reverse=True)
    return out[:tope]


def _ics_texto(s):
    return (str(s or '').replace('\\', '\\\\').replace(';', '\\;').replace(',', '\\,')
            .replace('\n', '\\n'))


def _ics(cal):
    """El calendario de la Liga en iCalendar, para Google, Apple y Outlook.

    🔑 Dlx, 25/09/2026: *«la opción de sincronizar esto con el calendario de
    Google»*. El Worker lo sirve tal cual (`/calendario.ics`), sin armarlo:
    cero CPU por pedido.

    ⚠️ SIN HORA DE ESCRITURA QUE CAMBIE: `DTSTAMP` es el arranque del
    evento, así el archivo sólo cambia cuando cambian los eventos y no gasta
    una escritura de KV por corrida.
    """
    def fold(l):
        b = l.encode('utf-8')
        if len(b) <= 74:
            return l
        partes, act = [], ''
        for ch in l:
            if len((act + ch).encode('utf-8')) > 73:
                partes.append(act)
                act = ch
            else:
                act += ch
        partes.append(act)
        return '\r\n '.join(partes)
    ls = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Liga Global de Freestyle//Eventos//ES',
          'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Liga Global de Freestyle',
          'X-WR-CALDESC:Los eventos de la Liga Global: underlegends.pages.dev',
          'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H']
    import datetime as dt
    for c in cal or []:
        try:
            t = dt.datetime.strptime(c['t'][:19], '%Y-%m-%dT%H:%M:%S')
        except (KeyError, ValueError):
            continue
        ini = t.strftime('%Y%m%dT%H%M%SZ')
        fin = (t + dt.timedelta(minutes=90)).strftime('%Y%m%dT%H%M%SZ')
        uid = 'ev-%s-%s-%s@underlegends.pages.dev' % (c.get('sv') or 'x', ini, __import__('hashlib').md5((c.get('n') or '').encode('utf-8')).hexdigest()[:6])
        # el cancelado se queda, avisando (`_cancelados()`): borrarlo lo haría desaparecer del calendario sin decir por qué
        ls += ['BEGIN:VEVENT', 'UID:' + uid, 'DTSTAMP:' + ini, 'DTSTART:' + ini, 'DTEND:' + fin] + \
              (['STATUS:CANCELLED'] if c.get('can') else []) + [
               fold('SUMMARY:' + _ics_texto('%s%s · %s' % ('CANCELADO · ' if c.get('can') else '',
                                                           c.get('n') or 'Evento', c.get('sv') or ''))),
               fold('DESCRIPTION:' + _ics_texto('Evento de la Liga Global de Freestyle. ' +
                                                (c.get('link') or ''))),
               fold('URL:' + (c.get('link') or 'https://underlegends.pages.dev/freestyle-rap/eventos')),
               'END:VEVENT']
    ls.append('END:VCALENDAR')
    return '\r\n'.join(ls) + '\r\n'


def _subir_crudo(clave, texto, tipo='text/plain'):
    """Un texto tal cual a KV, sólo si cambió. `True`, `None` (igual) o `False`."""
    import requests
    import subir_datos as SD
    tok = _token()
    if not tok:
        return False
    try:
        r = requests.get('%s/values/%s' % (SD.API, clave),
                         headers={'Authorization': 'Bearer ' + tok}, timeout=45)
        if r.status_code == 200 and r.content.decode('utf-8') == texto:
            return None
    except (ValueError, OSError):
        pass
    r = requests.put('%s/values/%s' % (SD.API, clave), headers={'Authorization': 'Bearer ' + tok},
                     files={'value': (None, texto), 'metadata': (None, '{}')}, timeout=60)
    return r.status_code == 200


def _alias(tabla):
    """Los AKAs de quien está en la tabla: `{nombre normalizado: clave}`.

    🔴 LA LLAVE EN VIVO DECÍA «PARK JI SUNG» DONDE VA OASIS. Dlx, 29/09/2026,
    con la DESGRACIAS EN TOKYO VOL 16 en juego: *«¿por qué en la llave sigue
    diciendo Park Ji Sung? Debería mostrarse el aka principal, que es
    Oasis»*. El ciclo lo resolvía —la hoja AKAs, `datos/akas.json`—, pero la
    llave en vivo la arma la página, y `kDe()` sólo conocía los nombres de
    la tabla: MAKMA (Makmah) y PRR (Hassan) tampoco abrían su perfil.

    ⚠️ SÓLO LOS DE QUIEN TIENE PERFIL, y nunca un alias que ya es el nombre
    de otro: la página prueba primero el nombre, y el alias es el respaldo.
    Normalizados como `normNombre()` de la página (`respaldo._norm`), no con
    la clave del json de AKAs, que es la del lector y no tiene por qué
    coincidir con la del navegador.
    """
    from comun import respaldo as _resp
    a = _json('datos', 'akas.json') or {}
    ks = defaultdict(set)
    for f in tabla:
        ks[_resp._norm(f.get('n'))].add(f.get('k'))
    out = {}
    for par in a.get('pares') or []:
        if not isinstance(par, list) or len(par) < 2:
            continue
        al, canon = _resp._norm(par[0]), ks.get(_resp._norm(par[1])) or set()
        if al and len(canon) == 1 and al not in ks:
            out[al] = next(iter(canon))
    return out


def _redes():
    """Las redes de la Liga: las de Under Legends, que son las de DRA."""
    sv = ((_json('datos', 'servidores.json') or {}).get('servidores') or {})
    return (sv.get('DRA') or {}).get('redes') or []


def _hoy_este():
    import datetime as dt
    try:
        from zoneinfo import ZoneInfo
        return dt.datetime.now(ZoneInfo('America/New_York')).date()
    except Exception:                                    # noqa: BLE001
        # `utcnow()` está deprecado desde 3.12
        return dt.datetime.now(dt.timezone.utc).date()


def redes_kv():
    """`{clave: [[tipo, url, nombre], …]}`: las redes que cada uno eligió mostrar en «Mis redes», de KV.

    🔑 Las guarda el Worker en `redes:<clave>` cuando la persona toca «Guardar» en «Mis redes» (ver `cuentaRedes()` en
    `bot/worker.js`). Acá sólo se leen —`keys` con prefijo y `bulk/get`, dos pedidos—. Las usan los perfiles
    (`_con_redes()`) y las promos de la Liga (`bot/promos.py`: lo que sube cada uno a su YouTube).

    ⚠️ `None` SI NO SE PUDO LEER, `{}` SI NO HAY NADA: «no pude leer» no es «nadie tiene redes».
    """
    if _SIN_RED[0]:
        return {}
    # 🔴 `time` NO ESTÁ ARRIBA DE ESTE ARCHIVO: sin esto, el primer valor con el formato nuevo tiraba NameError y el
    # `except` de abajo lo convertía en «sin redes» para todos, callado.
    import time
    import requests
    import subir_datos as SD
    tok = _token()
    if not tok:
        return {}
    try:
        s = requests.Session()
        s.headers['Authorization'] = 'Bearer ' + tok
        r = s.get('%s/keys' % SD.API, params={'prefix': 'redes:', 'limit': 1000}, timeout=30).json()
        if not r.get('success', True):
            raise RuntimeError('keys: %s' % str(r.get('errors'))[:60])
        ks = [k['name'] for k in (r.get('result') or [])]
        out = {}
        for i in range(0, len(ks), 100):
            rb = s.post('%s/bulk/get' % SD.API, json={'keys': ks[i:i + 100]}, timeout=30).json()
            if not rb.get('success', True):
                raise RuntimeError('bulk/get: %s' % str(rb.get('errors'))[:60])
            v = (rb.get('result') or {}).get('values') or {}
            for k, x in v.items():
                cl = k[len('redes:'):]
                x = x.get('value') if isinstance(x, dict) else x
                try:
                    rs = json.loads(x) if isinstance(x, str) else x
                except ValueError:
                    continue
                # desde el 25/09/2026 es `{redes, d, n, t}`; antes, la lista sola
                if isinstance(rs, dict):
                    # ⚠️ SIN REVISAR EN 120 DÍAS NO SE MUESTRAN: si alguien le
                    # cambió el usuario a una red, el link viejo puede ser de
                    # otra persona. Se refrescan al volver a «Mis redes».
                    if time.time() * 1000 - (rs.get('t') or 0) > 120 * 864e5:
                        continue
                    rs = rs.get('redes') or []
                if isinstance(rs, list) and rs:
                    rr = [[r.get('t'), r.get('u'), r.get('n')] for r in rs
                          if isinstance(r, dict) and r.get('t') and r.get('u')][:8]
                    if rr:
                        out[cl] = rr
        return out
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude leer las redes (%s)' % str(e)[:60])
        return None


def _con_redes(perf):
    """Suma a cada perfil las redes que esa persona eligió mostrar (`redes_kv()`): viajan dentro de `web:perfiles`, que
    ya se escribe sólo si cambió.

    ⚠️ SI KV NO CONTESTA, LOS PERFILES SALEN SIN REDES Y NO SIN PERFIL: es
    un agregado, no puede tumbar lo demás.
    """
    ps = (perf or {}).get('p') or {}
    if not ps or _SIN_RED[0]:
        return 0
    rs = redes_kv()
    if rs is None:
        # ⚠️ `None` Y NO 0: «no pude leer» no es «nadie tiene redes». Con 0 se
        # subían los perfiles sin las redes de nadie, y volvían en la corrida
        # siguiente: dos escrituras de KV y un rato con los perfiles pelados.
        print('   ⚠️ los perfiles esperan a la próxima corrida para sus redes')
        return None
    n = 0
    for cl, rr in rs.items():
        if cl in ps:
            ps[cl]['redes'] = rr
            n += 1
    if n:
        print('   🔗 redes en %d perfil(es)' % n)
    return n


_IG_URL = re.compile(r'instagram\.com/([A-Za-z0-9._]{2,30})', re.I)


def ig_de_redes(rr):
    """El @ de Instagram (en minúsculas) de una lista de redes `[[tipo, url, nombre], …]`, o `''`."""
    for r in rr or []:
        if not r or len(r) < 2:
            continue
        m = _IG_URL.search(str(r[1] or ''))
        if m and m.group(1).lower() not in ('p', 'reel', 'reels', 'stories', 'explore'):
            return m.group(1).lower().strip('.')
    return ''


def campeones_plaza(perf, pz):
    """🏆 CAMPEÓN DE PLAZA EN TU PERFIL (Dlx, 06/12/2026, «me gusta todos»): `pz` es `plazas:web` (el motor de las plazas
    deja `campeones` = `{@ del campeón: [{p, f, n}]}`). Va a `plz` del perfil de quien puso ese @ en «Mis redes»:
    `[[nombre de la plaza, ciudad, cc, fecha, @ de la plaza], …]`, lo más nuevo primero, hasta 6.

    ⚠️ SÓLO POR EL @, NUNCA POR EL NOMBRE: «Mikky» de una plaza de Lima no es el Mikky de la Liga, y un premio mal
    puesto en un perfil es peor que ninguno. Quien no tiene su Instagram en «Mis redes» no lo recibe.
    """
    ps = (perf or {}).get('p') or {}
    camp = (pz or {}).get('campeones') or {}
    if not ps or not isinstance(camp, dict) or not camp:
        return 0
    por_ig = {x.get('ig'): x for x in (pz.get('plazas') or []) if isinstance(x, dict) and x.get('ig')}
    n = 0
    for cl, f in ps.items():
        ig = ig_de_redes(f.get('redes'))
        L = camp.get(ig) if ig else None
        if not L:
            continue
        out = []
        for x in sorted(L, key=lambda x: str(x.get('f') or ''), reverse=True):
            pl = por_ig.get(x.get('p'))
            if pl:
                out.append([pl.get('nombre') or x['p'], pl.get('ciudad') or '', pl.get('cc') or '', x.get('f') or '', x['p']])
        if out:
            f['plz'] = out[:6]
            n += 1
    return n


def _con_campeones_plaza(perf):
    """Lee `plazas:web` de KV (por `bulk/get`: `/values/` da el valor viejo) y le pasa a `campeones_plaza()`.
    ⚠️ Es un agregado: si KV no contesta, los perfiles salen sin el campeón de plaza y no sin perfil."""
    if _SIN_RED[0] or not ((perf or {}).get('p')):
        return 0
    import requests
    import subir_datos as SD
    tok = _token()
    if not tok:
        return 0
    try:
        r = requests.post('%s/bulk/get' % SD.API, headers={'Authorization': 'Bearer ' + tok},
                          json={'keys': ['plazas:web']}, timeout=30).json()
        x = ((r.get('result') or {}).get('values') or {}).get('plazas:web')
        x = x.get('value') if isinstance(x, dict) else x
        pz = json.loads(x) if isinstance(x, str) else (x or {})
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude leer las plazas (%s)' % str(e)[:60])
        return 0
    n = campeones_plaza(perf, pz)
    if n:
        print('   🏆 campeón de plaza en %d perfil(es)' % n)
    return n


def _comunidad():
    """Personas en los servidores, en la Lista, con Discord y verificadas.

    🔑 Dlx, 25/09/2026: *«¿cuántas personas diferentes tenemos, y con ID y
    verificadas? Quizás ese dato podríamos agregarlo a La Liga hoy»*. La
    primera sale de `datos/comunidad.json` (1b); las otras tres se cuentan
    acá, con el padrón que el paso 2 acaba de rehacer.

    ⚠️ VERIFICADAS ES EL PORTÓN, NO EL ROL: `verificados.pasa()` —ID, el
    Miembro de DRA y país—, o sea quien tiene tarjeta. El Miembro solo
    son miles más.

    ⚠️ SIN DATO NO HAY PIEZA: lo que no se pudo contar no viaja.
    """
    out = {}
    c = _json('datos', 'comunidad.json') or {}
    if c.get('personas'):
        out['personas'] = int(c['personas'])
        # 🚪 sin los de Tier 4 (26/12/2026): no se cuentan entre los de la Liga
        out['servidores'] = len([s for s in c.get('servidores') or [] if s not in _rec4()])
    try:
        _sh = os.path.join(BASE, 'sheet')
        if _sh not in sys.path:
            sys.path.append(_sh)
        import construir_padron as _PAD
        import verificados as _VER
        pad = _PAD.cargar()
        out['lista'] = len(pad)
        out['con_id'] = sum(1 for p in pad if str(p.get('discord_id') or '').strip())
        verif, _ = _VER.cargar()
        if verif:
            out['verificados'] = sum(1 for p in pad if _VER.pasa(p, verif))
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude contar la comunidad (%s)' % str(e)[:60])
    return {k: v for k, v in out.items() if v} or None


def _actividad(regs, dias=14):
    """Cuánto se jugó: eventos por día y por servidor, y la última semana.

    🔑 Dlx, 25/09/2026: *«quizás podamos medir la actividad también»*. Sale
    de las llaves procesadas (`datos/llaves_t1.json`), que traen el día en
    hora del este, el servidor, la gente y los que sumaron puntos.

    ⚠️ LA SEMANA ANTERIOR VIAJA APARTE (`ant`) para que la página pueda
    decir si sube o baja; con la temporada recién arrancada es 0, y ahí la
    página no compara.
    """
    import datetime as dt
    hoy = _hoy_este()
    por, sem, ant, part, gente = {}, 0, 0, 0, set()
    # 🔑 Y MÁS DETALLE (Dlx, 03/10/2026: «cuántos nuevos hay, cuántas personas rapearon estas 2 semanas, etc.»): quién
    # jugó la semana anterior, en las dos semanas, y el día del primer evento de cada uno en la temporada
    gente_ant, g14, primero = set(), set(), {}
    from comun import respaldo as _resp
    for r in (regs or {}).values():
        try:
            dia = dt.date.fromisoformat(r.get('dia') or '')
        except ValueError:
            continue
        hace = (hoy - dia).days
        ks = {_resp._norm(t[0]) for t in r.get('tabla') or [] if t and t[0]}
        for k in ks:
            if k not in primero or dia < primero[k]:
                primero[k] = dia
        if 0 <= hace < dias:
            x = por.setdefault(dia.isoformat(), {})
            x[r.get('sv') or '?'] = x.get(r.get('sv') or '?', 0) + 1
            g14 |= ks
        if 0 <= hace < 7:
            sem += 1
            part += int(r.get('participantes') or 0)
            gente |= ks
        elif 7 <= hace < 14:
            ant += 1
            gente_ant |= ks
    lista = [(hoy - dt.timedelta(days=i)).isoformat() for i in range(dias - 1, -1, -1)]
    return {'dias': [[d, por.get(d, {})] for d in lista], 'ev': sem, 'ant': ant,
            'part': part, 'gente': len(gente),
            # los que rapearon en las dos semanas; los nuevos (su primer evento de la temporada) de esta semana y de la
            # anterior; y de los de la semana anterior, cuántos volvieron esta
            'gente14': len(g14), 'gente_ant': len(gente_ant),
            'nuevos': sum(1 for d in primero.values() if 0 <= (hoy - d).days < 7),
            'nuevos_ant': sum(1 for d in primero.values() if 7 <= (hoy - d).days < 14),
            'vuelven': len(gente & gente_ant)}


def _duelos_de(regs, LW):
    """Los 1v1 de las llaves, del más viejo al más nuevo: `[(num, a, b, ganador)]`.

    ⚠️ SÓLO DOS LADOS DE UNA PERSONA: la regla de Dlx (21/09, reconfirmada el
    24/09) es que los triples, las de cuatro y las de equipos no son duelos.
    """
    # 🔴 CON LA MISMA REGLA QUE LA HOJA `1v1`, que es de donde salen los
    # duelos de las cartas. Esto miraba sólo «dos lados sin coma», y el
    # 27/09/2026 Colesito tenía 2/3 en su carta y 3/4 en su perfil: contaba
    # el tercero que sale del podio y los triples que quedan de dos lados.
    # Hoy vive en `llaves_web.duelos()`: lo usan también las insignias y los
    # Clásicos, y tiene que contar igual en los tres.
    return LW.duelos(regs)


def _mil(n):
    return '{:,}'.format(int(n)).replace(',', '.')


def _companeros(regs, de, por):
    """`{clave: {clave_compañero: [ganadas, juntos]}}`: con quién peleó en el MISMO lado de una batalla de equipos.

    🔑 Dlx, 07/10/2026: *«HACE MEJOR EQUIPO con X persona»*. Sale de los lados de las llaves procesadas con más de un
    nombre (`Makmah, Tam, Agus`); gana el lado que la llave dice que pasó.
    """
    out = defaultdict(lambda: defaultdict(lambda: [0, 0]))
    for n, r in regs.items():
        if not str(n).isdigit():
            continue
        for R in r.get('rondas') or []:
            for b in R.get('b') or []:
                lados, g = (b[0] if b else []), (b[1] if len(b) > 1 else '')
                for lado in lados:
                    qs = [de(x) for x in re.split(r'\s*[,+&]\s*', str(lado or '')) if x.strip()]
                    qs = [q for q in qs if q in por]
                    if len(qs) < 2:
                        continue
                    gano = bool(g) and str(g).strip() == str(lado).strip()
                    for q in qs:
                        for o in qs:
                            if o != q:
                                out[q][o][1] += 1
                                out[q][o][0] += 1 if gano else 0
    return out


def _replicas(de):
    """`{clave: [ganadas, jugadas]}`: las réplicas de cada uno, de las batallas votadas que guarda el ciclo.

    🔑 Dlx, 07/10/2026: *«su win rate en réplicas»*. Las llaves no dicen si hubo réplica; los canales donde se vota sí
    (`datos/veredictos.json`, `batallas`): la misma pareja votada dos veces seguidas en el mismo servidor, a menos de
    45 min, es una réplica, y la gana el de la última votación. ⚠️ Hay pocas: sólo de los servidores que votan en un
    canal que el bot lee.
    """
    v = _json('datos', 'veredictos.json') or {}
    bs = sorted((x for x in (v.get('batallas') or {}).values() if isinstance(x, dict)),
                key=lambda x: x.get('pub') or 0)
    por = defaultdict(list)
    for b in bs:
        por[(b.get('g'), frozenset((de(b.get('a')), de(b.get('b')))))].append(b)
    out = defaultdict(lambda: [0, 0])
    for (_g, par), lst in por.items():
        i = 0
        while i < len(lst) - 1:
            if (lst[i + 1].get('pub') or 0) - (lst[i].get('pub') or 0) < 45 * 60000:
                gan = de(lst[i + 1].get('ganador'))
                for q in par:
                    out[q][1] += 1
                    out[q][0] += 1 if gan == q else 0
                i += 2
            else:
                i += 1
    return out


def _solo_rol(pool):
    """`[{did, raw, full, cc, k}]`: la gente de la Lista con un rol en un servidor de la Liga (organizador, jurado, host,
    staff o socio: `datos/roles_discord.json`) que NO está en el pool, o sea que no compite. Tienen perfil igual, sin
    números (Dlx, 13/10/2026: *«Todos los que jugaron y los del staff»*)."""
    dr = _json('datos', 'roles_discord.json') or {}
    con_rol = set()
    for t in ('organizador', 'jurado', 'host', 'staff', 'socio'):
        con_rol |= set((dr.get(t) or {}).keys())
    if not con_rol:
        return []
    en_pool = {str(p.get('discord_id') or '') for p in pool} | {str(p.get('raw') or '') for p in pool}
    out = []
    for x in _json('datos', 'padron.json') or []:
        did, raw = str(x.get('discord_id') or ''), str(x.get('raw') or '').strip()
        if did in con_rol and raw and did not in en_pool and raw not in en_pool:
            cc = (_banderas(x.get('full') or '') or [''])[0]
            out.append({'did': did, 'raw': raw, 'full': x.get('full') or raw, 'cc': cc, 'k': _clave({'raw': raw, 'cc': cc})})
    return out


def _perfiles_extra(pf, filas, staff, avs, vdf=None, r2=None, puede=None):
    """Las filas de quien no entra en la tabla del lobby, adentro de su perfil (`p[k].f`), y un perfil mínimo para el
    staff que no compite (`f.solo`: nombre, bandera y cara, sin números). La página las usa cuando la persona no está en
    `liga.T` (web/src/perfil.jsx)."""
    pp = pf.setdefault('p', {}) if isinstance(pf, dict) else {}
    for f in filas:
        if f.get('k'):
            pp.setdefault(f['k'], {})['f'] = f
    # 🖼️ el servidor de su carta de Servidor: el primero de `servidores_de.json`, el mismo que usa `03_Servidor/generar.py`
    # para quien no está en el pool. Sin él, el marco de esa carta salía con el violeta de reserva (Dlx, 26/10/2026: «ese
    # color lila de mi borde debería ser azulito como soy de DRA»)
    donde = _json('datos', 'servidores_de.json') or {}
    for x in staff:
        if x['k'] in pp:
            continue
        pp[x['k']] = {'f': {'n': x['raw'], 'k': x['k'], 'cc': x['cc'], 'solo': 1,
                            'sv': (donde.get(x['did']) or [''])[0],
                            'av': ('%s/%s' % (x['did'], avs[x['did']]) if avs.get(x['did']) else ''),
                            # 🃏 SUS CARTAS TAMBIÉN (26/10/2026, Dlx: «aún no tengo mis tarjetas»): el perfil mínimo no
                            # traía la lista y la página decía «todavía ninguna» con tres en R2. Las que tiene
                            # arriba y le tocan: el portón, y el requisito salvo el dueño (`_cartas_staff()`)
                            'c': _cartas_staff(x, r2 or {}, puede)}}
        # 📅 desde cuándo está verificado, también del staff que no compite
        vd = vdf({'raw': x['raw'], 'discord_id': x['did']}) if vdf else ''
        if vd:
            pp[x['k']]['vd'] = vd


#: 🎙️ los papeles del staff que cuenta el perfil, con su letra en `p[k].st` (`staff_por_persona()`)
STAFF_ROLES = (('jurado', 'j'), ('host', 'h'), ('dj', 'd'), ('org', 'o'))
#: 👥 y cómo se llama cada uno en el equipo de un evento (`staff` de cada llave), en el orden en que se muestran
STAFF_PUESTOS = (('o', 'organizador'), ('h', 'host'), ('j', 'jurado'), ('d', 'dj'))


def _staff_claves(x, k_de):
    """`{(clave, letra del papel)}` de un evento de `datos/gente_eventos.json`. Quien no tiene clave no entra. Pura."""
    out = set()
    st = (x or {}).get('staff') or {}
    for rol, c in STAFF_ROLES:
        for p in st.get(rol) or []:
            k = k_de((p or {}).get('n'))
            if k:
                out.add((k, c))
    # ⚖️ quien votó en #veredictos fue jurado de ese evento aunque el anuncio no lo nombrara
    for b in (x or {}).get('jur') or []:
        for v in (b or {}).get('v') or []:
            k = k_de(v[0] if isinstance(v, list) and v else '')
            if k:
                out.add((k, 'j'))
    return out


def equipo_del_evento(x, k_de):
    """👥 EL EQUIPO DE UN EVENTO, CON SU PERFIL (27/12/2026): `[{k, puesto}]`, organizador, host, jurado y DJ, en ese orden.

    Los nombres ya viajaban en `gente.staff`, pero cada página tenía que volver a averiguar de quién era cada uno. Va una fila
    por papel: quien organizó y conducía sale dos veces. ⚠️ Sólo quien tiene perfil: a quien se dio de baja, o a un nombre
    que es de dos personas, `k_de` no le encuentra clave y no aparece. Pura."""
    de = _staff_claves(x, k_de)
    return [{'k': k, 'puesto': p} for c, p in STAFF_PUESTOS for k in sorted(k for k, l in de if l == c)]


def _k_del_staff(de, extra=None):
    """`f(nombre) -> clave` con `_quien()` y, si no está en la tabla, con el staff que no compite (`extra`)."""
    extra = extra or {}
    norm = getattr(de, 'norm', None) or (lambda s: str(s or '').strip().lower())
    return lambda n: de(n) or extra.get(norm(n))


def staff_por_persona(gente_ev, de, extra=None):
    """🎙️ EL STAFF EN EL PERFIL (el plan de los tiers, Dlx 19/11/2026: «me gusta»): en cuántos eventos de la temporada fue
    cada uno jurado, host, DJ u organizador. `gente_ev` es `datos/gente_eventos.json` (`bot/gente_evento.py`: el staff del
    anuncio y los que votaron en #veredictos, `jur`); `de(nombre)` da la clave (`_quien()`) y `extra` `{nombre normalizado:
    clave}` suma al staff que no compite. Cada evento cuenta una vez por papel. Devuelve `{clave: {j, h, d, o}}`, sólo lo
    que no es cero. Pura."""
    k_de = _k_del_staff(de, extra)
    vistos = set()
    for ev, x in (gente_ev or {}).items():
        if str(ev).startswith('_') or not isinstance(x, dict):
            continue
        vistos |= {(k, c, str(ev)) for k, c in _staff_claves(x, k_de)}
    out = defaultdict(dict)
    for k, c, _ev in vistos:
        out[k][c] = out[k].get(c, 0) + 1
    return {k: dict(sorted(v.items())) for k, v in sorted(out.items())}


def _cartas_staff(x, r2, puede):
    """🃏 Las cartas de alguien del staff que no está en la tabla: las que están en R2, pasan el portón y cumplen su
    requisito —sin jugar, casi siempre sólo la Servidor—. El dueño, todas las que tenga (`verificados.DUENO`)."""
    tiene = r2.get(x['k']) or {}
    p = {'raw': x['raw'], 'discord_id': x['did'], 'full': x.get('full') or x['raw']}
    try:
        _b = os.path.join(BASE, 'bot')
        if _b not in sys.path:
            sys.path.insert(0, _b)
        import verificados as _VER
        dueno = x['did'] == _VER.DUENO
    except Exception:                                    # noqa: BLE001
        dueno = False
    out = []
    for c in CARTAS:
        if c not in tiene or (puede is not None and not puede(p, c)):
            continue
        try:
            if dueno or RQ.falta(c, p, '') is None:
                out.append(c)
        except Exception:                                # noqa: BLE001
            pass
    return out


def _vd_de():
    """📅 `f(persona) -> 'AAAA-MM-DD' | 'pre' | ''`: desde cuándo está verificado, para su perfil. Vacío si hoy no pasa el
    portón (`verificados.pasa()`) o no se sabe: una fecha de alguien que no está verificado sería mentira."""
    try:
        _sh = os.path.join(BASE, 'sheet')
        if _sh not in sys.path:
            sys.path.append(_sh)
        import construir_padron as _PAD
        import verificados as _VER
        verif, _ = _VER.cargar()
        des = _VER.desde()
        if not verif or not des:
            return lambda p: ''
        pad = {}
        for x in _PAD.cargar():
            if x.get('raw'):
                pad.setdefault(_PAD.norm(x['raw']), x)
        olv = _VER._olvidados()

        def f(p):
            x = pad.get(_PAD.norm(p.get('raw') or '')) or {}
            did = str(x.get('discord_id') or p.get('discord_id') or '')
            if not did or did in olv or not _VER.pasa(x or p, verif):
                return ''
            return des.get(did, '')
        return f
    except Exception:                                    # noqa: BLE001
        return lambda p: ''


def _jugados(cal):
    """`{número de llave: 'AAAA-MM-DDTHH:MM:SSZ'}`: cuándo se jugó cada evento, según el calendario (`_calendario()`).

    🕐 Es el arranque del anuncio y, si el anuncio no decía la hora, cuándo se publicó la llave: lo mismo que muestra
    Eventos. Ver `_cuando_ev()`."""
    out = {}
    for c in cal or []:
        if c.get('ll') and c.get('jugado') and len(str(c.get('t') or '')) == 20:
            out.setdefault(int(c['ll']), c['t'])
    return out


def _cuando_ev(ms, dia, jug_t):
    """El instante de un evento para el perfil (`e[n][2]`), en `AAAA-MM-DDTHH:MM:SSZ`, o `''`.

    🕐 POR CUÁNDO SE JUGÓ, NO POR CUÁNDO SE PUBLICÓ LA LLAVE (22/11/2026, la revisión visual 2, G6#10). Era el instante
    del primer mensaje de la llave (`llaves_web.instantes()`), y una llave publicada pasada la medianoche caía en otro
    día: CUENTAS PENDIENTES V.1 (#435) se jugó el jueves 8/10 y su llave salió a las 12:01 AM del 9, así que el perfil
    decía «9 oct» y el Inicio «8 oct», y «Suele jugar» contaba el día y la hora de la llave. Ahora manda el calendario
    (`jug_t`, el arranque del anuncio) si cae a un día o menos de `dia` (el día del evento en hora del este, el de la
    llave); si no, como antes."""
    import datetime as dt
    if jug_t and dia:
        try:
            from zoneinfo import ZoneInfo
            d_et = (dt.datetime.strptime(jug_t, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=dt.timezone.utc)
                    .astimezone(ZoneInfo('America/New_York')).date())
            if abs((d_et - dt.date.fromisoformat(dia)).days) <= 1:
                return jug_t
        except (ValueError, TypeError):
            pass
    return (dt.datetime.fromtimestamp(ms / 1000, dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
            if ms else '')


def _raperos_de(r):
    """👥 «N raperos» de una llave, como `raperosDe()` de web/src/liga.js: en una que no suma (`ns`), su gente
    (`personas`, de `llaves_a_entrada.para_ver()`) si la tiene; si no, `participantes`, que es el formato (la escala
    del motor, Dlx 28/09). Punto 35 de la auditoría de los lectores, y su revisión del 20/11/2026."""
    if (r or {}).get('ns') and r.get('personas') is not None:
        return int(r.get('personas') or 0)
    return int((r or {}).get('participantes') or 0)


def _perfiles(gente, comp, regs, cal=None):
    """Lo que la página de cada rapero necesita y el lobby no trae.

    🔑 Dlx, 25/09/2026: *«ESTARÍA BUENÍSIMO»*, al perfil de cada uno. Es lo
    que más le faltaba al hub contra la página vieja del Apps Script: su
    historial, sus duelos, su racha, su puesto en cada ranking y qué le
    falta para cada tarjeta.

    ⚠️ TODO SALE DE LO QUE YA ESTÁ EN `datos/`: los eventos y los duelos de
    las llaves procesadas, los requisitos de `comun/requisitos.py` —el
    mismo lugar que decide la Bloqueada— y la crew de `comun/crews.py`, no
    del pool, que la trae vieja.
    """
    import datetime as dt
    from comun import respaldo as _resp
    try:
        sys.path.append(os.path.join(BASE, 'sheet'))
        import llaves_web as LW
    except Exception:                                    # noqa: BLE001
        return {}
    try:
        from comun.crews import puestos as _puestos, norm as _crew_norm
        crews = _puestos(comp)
    except Exception:                                    # noqa: BLE001
        crews, _crew_norm = {}, (lambda s: s)
    norm = _resp._norm
    # 🔴 POR CLAVE Y NO POR NOMBRE NORMALIZADO: `Volk` y `volk` normalizan
    # igual y se juntaban en un solo perfil. Ver `_choques()`.
    por = {_clave(p): p for p in gente if p.get('raw')}
    comp_raw = {x.get('raw'): x for x in comp if x.get('raw')}
    comp_de = {norm(x.get('raw')): x for x in comp if x.get('raw')}
    # el nombre de una llave -> la clave: la misma búsqueda que la tabla y las llaves (`_quien`)
    de = _quien(gente)
    inst = LW.instantes(regs)
    orden = sorted((n for n in regs if str(n).isdigit()),
                   key=lambda n: LW.orden(inst.get(int(n)), regs[n].get('fecha'), int(n)),
                   reverse=True)
    e, evs = {}, defaultdict(list)
    jug = _jugados(cal)
    for n in orden:
        r = regs[n]
        ms = inst.get(int(n))
        # 🕐 cuándo se jugó, no cuándo se publicó la llave (`_cuando_ev()`)
        t = _cuando_ev(ms, r.get('dia') or '', jug.get(int(n)))
        # 🚫 el 6.º, 1 si la llave NO SUMA (18/11/2026): `regs` trae también las de `datos/llaves_sin_sumar.json` (`ns`,
        # sumadas en `armar()`), que «no cuentan para nada», y la página del servidor las contaba en «De un vistazo», en
        # el índice y en «Sus eventos» (CEU: 26 contra los 10 de la tira). Quien lee por posición lee de [0] a [4]
        # 👥 [3], la gente y no el formato en la que no suma (punto 35, revisión del 20/11/2026): el perfil de Trot decía
        # «DISOBEY · CEU · 10 raperos» con 7 en la llave. La misma regla que `raperosDe()` de web/src/liga.js: `personas`
        # si es una que no suma y la tiene; si no, `participantes`
        e[n] = [r.get('nombre') or '', r.get('sv') or '', t, _raperos_de(r), r.get('fecha') or '', 1 if r.get('ns') else 0]
        for fila in r.get('tabla') or []:
            q = de(fila[0])
            if q in por:
                # 👥 si en esa llave está con dos nombres, es UN evento: los puntos se suman, como en la tabla, y queda el mejor puesto
                ya = evs[q][-1] if evs[q] and evs[q][-1][0] == int(n) else None
                if ya:
                    ya[1:] = [fila[1] if int(fila[2] or 0) > ya[2] else ya[1], ya[2] + int(fila[2] or 0)]
                else:
                    evs[q].append([int(n), fila[1], int(fila[2] or 0)])
    dus = defaultdict(list)
    for n, a, b, g in _duelos_de(regs, LW):
        for yo, otro in ((a, b), (b, a)):
            q = de(yo)
            if q in por:
                dus[q].append([n, otro, 1 if de(g) == q else 0])
    duel_ord = sorted([x for x in comp if x.get('duel_real') and (x.get('duel_t') or 0)],
                      key=lambda x: (-(x.get('duel_v') or 0), -(x.get('duel_t') or 0),
                                     x.get('raw') or ''))
    # 🔑 fuera de concurso: el puesto en cada ranking es sólo entre miembros
    es = _miembro()
    duel_ord = [x for x in duel_ord if es(x.get('raw'))]
    pos_du = {_clave(x): i + 1 for i, x in enumerate(duel_ord)}
    med = sorted([p for p in gente
                  if (p.get('oro') or 0) + (p.get('seg') or 0) + (p.get('ter') or 0)],
                 key=lambda p: (-(p.get('oro') or 0), -(p.get('seg') or 0),
                                -(p.get('ter') or 0), -(p.get('pts') or 0)))
    med = [p for p in med if not p.get('fc')]
    pos_pod = {_clave(p): i + 1 for i, p in enumerate(med)}
    # 🏆 SU PUESTO EN EL COMPETITIVO (20/11/2026, la imagen de /vitrina): el `#` de la vitrina del Competitivo, que es el
    # oficial —sin los de fuera de concurso y con el desempate del Score sin redondear, que la tabla del lobby no trae (NC
    # y Trot empatan a 22,4)—. `rk['co'] = [puesto, de cuántos]`; sin archivo, nada (sin dato no hay pieza)
    # ⚠️ Puede no coincidir con el Ranking Competitivo de la página en un EMPATE: la página ordena la tabla del lobby por el
    # Score redondeado a un decimal y la vitrina por el Score entero (NC y Trot, 22,4 los dos). La imagen usa este, el oficial
    pos_co, n_co = {}, 0
    try:
        _sheet = os.path.join(BASE, 'sheet')
        if _sheet not in sys.path:
            sys.path.append(_sheet)
        import espejo_t1 as _ESP
        _vc = [f for f in ((_ESP.leer('Ranking Competitivo') or {}).get('filas') or [])
               if isinstance(f, list) and len(f) > 1 and isinstance(f[0], int) and f[0] > 0]
        n_co = len(_vc)
        for f in _vc:
            q_ = de(f[1])
            if q_ and q_ not in pos_co:
                pos_co[q_] = f[0]
    except Exception:                                    # noqa: BLE001
        pos_co = {}
    por_cc = Counter((x.get('cc') or '').lower() for x in comp if x.get('cc'))
    # 🌎 SU PUESTO POR TEMPORADA EN SU PAÍS Y EN SU SERVIDOR, para quien no viaja en las 200 filas del lobby (18/11/2026):
    # el panel del Inicio (`rankingsDe()`, web/src/panel.jsx) lo saca de la tabla para los de adentro, y a los de afuera
    # les mostraba el de su carta de País (`pa`, por Score) contra un total de la Temporada, y en Servidor «sin puesto».
    # Entre los que tienen número (no fc), en orden de `pos`; el total, la misma cuenta que `paises[].no` y `svs[].no`
    # (`_paises()`, `_servidores()`). La tabla, los primeros `TOPE` en el orden de `armar()`
    en_tabla = {_clave(p) for p in sorted((p for p in gente if p.get('raw')),
                                          key=lambda p: p.get('o') or p.get('pos') or 9999)[:TOPE]}
    n_cc, n_sv, pue_t = Counter(), Counter(), {}
    for p in sorted((p for p in gente if p.get('raw') and not p.get('fc')), key=lambda p: p.get('pos') or 9999):
        cc_, sv_ = (p.get('cc') or '').lower(), (p.get('sv') or '').upper()
        if cc_:
            n_cc[cc_] += 1
        if sv_:
            n_sv[sv_] += 1
        if p.get('pos'):
            pue_t[_clave(p)] = (n_cc[cc_] if cc_ else 0, n_sv[sv_] if sv_ else 0)
    # 🤝 con quién hace mejor equipo, sus réplicas y sus cartas de Servidor de los otros servidores (07/10/2026)
    comp_eq = _companeros(regs, de, por)
    reps = _replicas(de)
    inv = _json('datos', 'cartas_r2.json') or {}
    import que_cambio as _QC
    _camisetas = set(_QC.SERVIDORES)
    _vj = _json('datos', 'videos.json') or {}
    _vids, _vpor = _vj.get('videos') or {}, _vj.get('por') or {}
    # 🎬 y las que sumó cada uno (`bot/videos_propios.py`, 12/10/2026): aparte, «de plazas y otras ligas»
    _vp = _json('datos', 'videos_propios.json') or {}
    # 🙋 lo quitado de un perfil —su «Quitar», o un «video que no es mío» aprobado—, también de las batallas de los socios
    _quit = {(str(a), str(b)) for a, b in (_vp.get('quitados') or [])}
    _vd = _vd_de()
    out = {}
    for q, p in por.items():
        cp = comp_raw.get(p.get('raw')) or (comp_de.get(norm(p.get('raw')))
                                            if not _choque(p) else None) or {}
        fila = dict(cp)
        fila.update({k: v for k, v in p.items() if v not in (None, '')})
        req = {}
        for carta in ('temporada', 'competitivo', 'pais'):
            # 🎯 los eventos de la Competitiva son los del Competitivo (`cp`, sólo Tier 1), no los de la Temporada que
            # `fila` trae encima: Vilca, con 23 en total y 3 en Tier 1, leía «23/10» sin tener letra (13/11/2026)
            # y sin fila en el Competitivo, 0 (no jugó ninguno de Tier 1), no los de la Temporada
            de = dict(fila, ev=cp['ev'] if isinstance(cp.get('ev'), int) else 0) if carta == 'competitivo' else fila
            req[carta] = [[RQ.cuanto(de, campo), meta, RQ.como_se_dice(carta, meta, None, i)]
                          for i, (meta, campo, _q) in enumerate(RQ.condiciones(carta))]
        rk = {}
        if pos_du.get(q):
            rk['du'] = [pos_du[q], len(duel_ord)]
        if pos_pod.get(q):
            rk['pod'] = [pos_pod[q], len(med)]
        if pos_co.get(q):
            rk['co'] = [pos_co[q], n_co]
        # ⚠️ `pos_pais` ES TEXTO, «1/23»: el puesto y cuántos son. Es el mismo
        # número del círculo de la carta de País, así que no se recalcula.
        pp = str(cp.get('pos_pais') or '')
        cc = (p.get('cc') or '').lower()
        if cc and re.match(r'^\d+(/\d+)?$', pp) and not pp.startswith('0'):
            pos, _, tot = pp.partition('/')
            rk['pa'] = [int(pos), int(tot) if tot else por_cc.get(cc, 0)]
        # 🌎 y fuera de la tabla, `tp` y `ts`: [puesto por Temporada, cuántos con número] en su país y su servidor (ver
        # `pue_t` arriba, 18/11/2026)
        if q not in en_tabla and q in pue_t:
            _pc, _ps = pue_t[q]
            if _pc:
                rk['tp'] = [_pc, n_cc[cc]]
            if _ps:
                rk['ts'] = [_ps, n_sv[(p.get('sv') or '').upper()]]
        # ⚠️ CON LA NORMA DE `comun/crews.py`, no con la de las fotos
        cr = crews.get(_crew_norm(p.get('raw') or ''))
        if cr:
            rk['cr'] = [cr[0], cr[1], cr[2]]
        # la racha de duelos: seguidos ganados, del más viejo al más nuevo
        act = mej = 0
        for _n, _o, gano in dus.get(q, []):
            act = act + 1 if gano else 0
            mej = max(mej, act)
        x = {'req': req}
        # 🔑 LAS CINCO DIMENSIONES, PARA EL GRÁFICO. Dlx, 27/09/2026: *«en mi
        # perfil de la hoja de la pre-temporada había un gráfico donde
        # comparaba las estadísticas del competitivo y te mostraba cuál era
        # más fuerte y menos»*. Es el radar de «Mi Perfil»: ⚡ 🎯 👑 🔥 🌍.
        if (cp.get('ev') or 0) and any(cp.get(d) for d in _DIMS):
            x['dm'] = [int(cp.get(d) or 0) for d in _DIMS]
        if evs.get(q):
            x['ev'] = evs[q]
        if dus.get(q):
            x['du'] = list(reversed(dus[q]))
            x['rd'] = [act, mej]
        if rk:
            x['rk'] = rk
        if cr:
            x['crew'] = cr[0]
        # 🤝 «hace mejor equipo con»: el compañero con más batallas GANADAS juntos, desde dos juntos
        eqs = [(o, v) for o, v in (comp_eq.get(q) or {}).items() if v[1] >= 2]
        if eqs:
            o, v = max(eqs, key=lambda t: (t[1][0], t[1][0] / t[1][1], t[1][1]))
            if v[0]:
                x['eq'] = [o, (por.get(o) or {}).get('raw') or o, v[0], v[1]]
        # 🔁 sus réplicas, si hay alguna votada
        if reps.get(q) and reps[q][1]:
            x['rp'] = list(reps[q])
        # 🃏 de qué otros servidores tiene la carta de Servidor (`<clave>/sv-<sv>.webp`, del inventario de R2)
        # (sólo de servidores que tienen carta, `que_cambio.SERVIDORES`: las de FFS quedaron en R2 de antes de su Tier 3)
        svc = sorted(k[3:] for k in (inv.get(q) or {}) if str(k).startswith('sv-') and k[3:].upper() in _camisetas)
        if svc:
            x['svc'] = svc
        # 🔑 su cacería: a quién cazó, quién lo cazó y cuántas sobrevivió
        mwp = _mw_de(p.get('raw'))
        if mwp:
            x['mw'] = mwp
        # 🔑 sus insignias: las de la temporada de ahora y las de antes
        ins = _ins_de(p.get('raw'))
        if ins:
            x['ins'] = ins
        # 🎬 sus batallas en video, de los canales de los socios (`bot/videos.py`): [id, título, servidor]
        vid = [[v, (_vids.get(v) or ['', ''])[0], (_vids.get(v) or ['', ''])[1]]
               for v in (_vpor.get(p.get('raw')) or []) if v in _vids and (q, v) not in _quit]
        if vid:
            x['vid'] = vid
        # 📈 su puesto en el ascenso de algún servidor (`bot/ascenso.py`, 17/10/2026)
        _asc = _asc_de(p.get('raw'))
        if _asc:
            x['asc'] = _asc
        # 🎬 las que sumó él: [id, título, canal], sin las que ya están arriba ni las ocultas por reportes
        try:
            import videos_propios as _VP
            vp = [v for v in _VP.para_perfil(p.get('raw'), d=_vp) if v[0] not in {y[0] for y in vid}]
        except Exception:                                # noqa: BLE001
            vp = []
        if vp:
            x['vp'] = vp
        # 📅 desde cuándo está verificado (Dlx, 13/10/2026): 'AAAA-MM-DD' o 'pre' (desde antes de la T1). Sólo de quien
        # lo está hoy: el portón entero (`verificados.pasa()`), no sólo el rol
        vd = _vd(p)
        if vd:
            x['vd'] = vd
        out[q] = x
    import time
    # el promedio de la Liga en cada dimensión, para comparar en el gráfico:
    # de los mismos que tienen gráfico (al menos un evento)
    con = [x for x in comp if (x.get('ev') or 0) and any(x.get(d) for d in _DIMS)]
    dmp = [round(sum(int(x.get(d) or 0) for x in con) / len(con)) for d in _DIMS] if con else []
    return {'sello': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'e': e, 'p': out,
            'dmp': dmp}


#: 🔁 las palabras que no dicen de qué evento se trata: el día (el anuncio dice «MAÑANA», el de la víspera; «HOY», el del día) y
#: lo que comparten todos los torneos
_DIA_W = {'hoy', 'manana', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo', 'esta', 'noche',
          'tarde'}
_GENERICAS = {'final', 'finales', 'cup', 'copa', 'vol', 'fecha', 'red', 'bull', 'nacional', 'regional', 'torneo',
              'compe', 'competencia', 'liga', 'evento', 'batalla', 'batallas', 'freestyle', 'edicion', 'gran',
              'temporada', 'clasificatoria', 'desgracias'}
#: un evento anunciado otra vez arranca a esta distancia del primero, como mucho (la víspera y el día ya arrancan a la
#: misma hora: el día sale del nombre, `cuando.dia_del_nombre()`)
REANUNCIO_H = 2
#: …y con el MISMO nombre, hasta estas: el tercer aviso de un evento sale a la hora de arrancar (ver `reanuncio()`)
REANUNCIO_MISMO_H = 6

#: 🧲 LA LLAVE SUELTA (16/11/2026, Dlx: *«fíjate por qué hay algunos eventos sin llaves»*). Medido ese día: de los 44
#: eventos pasados del calendario sin llave, 12 SÍ tenían la suya —el cruce de `llaves_web.cruzar()` pide un 80 % de
#: parecido y «LLAVES PARA LA DISCORD STYLE 19», «19 CUP LLAVES» o «RAP SIN GROSERIAS 2» contra «… (Venezuela version)»
#: quedan abajo—, así que el MISMO evento salía dos veces: el anuncio sin llave y la llave sola con su nombre. Lo que no
#: tomó ningún anuncio se le da al que quedó sin llave (`_sueltas()`), con dos reglas:
#: - el mismo nombre (sin «llaves para la»), publicada hasta `SUELTA_MISMO_DIAS` después —«PRADERAP VOL.2» se corrió
#:   tres días— o hasta `ANTES_MAX_H` antes;
#: - una palabra propia o un número de dos cifras en común, publicada entre `SUELTA_ANTES_MIN` antes y `SUELTA_H` después.
#: Y nunca después del siguiente anuncio de esa serie en ese servidor, nunca con números que choquen ni con otra forma
#: (1vs1 contra equipos), y con dos candidatas empatadas, ninguna: un cuadro equivocado es peor que ninguno.
SUELTA_H = 6
SUELTA_ANTES_MIN = 30
#: …y hasta estas horas antes cuando el anuncio trae la hora de ARRANQUE (`sh: 0`) y no la de publicación: la llave se
#: arma antes de empezar. FINAL NACIONAL PLAZAS (URBF, 14/11/2026): la #645 «RED BULL NACIONAL PLAZAS T.5» salió 2 h
#: antes de las 7 PM del anuncio, y con 30 minutos quedaba suelta
SUELTA_ANTES_INI_H = 3
SUELTA_MISMO_DIAS = 4
#: ⏱️ y por la hora sola, sin nada del nombre en común: la llave entre estos minutos antes y después del anuncio
SUELTA_HORA_ANTES_MIN = 15
SUELTA_HORA_MIN = 75
#: lo que los organizadores le agregan al nombre de la llave y no la distingue
_RELLENO_SUELTA = {'llaves', 'llave', 'para', 'la', 'las', 'los', 'el', 'de', 'del', 'bracket', 'brackets', 'cuadro'}


def _palabras_ev(nombre):
    import unicodedata
    t = unicodedata.normalize('NFKD', str(nombre or '')).encode('ascii', 'ignore').decode('ascii').lower()
    return [w for w in re.findall(r'[a-z0-9]+', t) if w not in _DIA_W]


def reanuncio(a, b, LW):
    """🔁 ¿El anuncio `a` (sin llave) es el mismo evento que `b` (con llave), anunciado otra vez? Dlx, 12/10/2026: *«en la
    página web hay bastantes eventos sin llaves… quizás sea cierto pero no debería serlo»*. Medido ese día: de los nueve
    «SIN LLAVE» del calendario, los que tenían llave eran el MISMO evento anunciado dos veces —URBF anunció «RED BULL
    NACIONAL ESPAÑA T.5» y cinco minutos después «FINAL NACIONAL ESPAÑA»; la ACADEMIA, la FAT BATTLES Fecha 4 la víspera
    («DOMINGO - MAÑANA») y el día («HOY»)—: el cruce le daba la llave a uno y el otro quedaba en el calendario sin ella.

    El mismo servidor, sin números que se contradigan (`llaves_web._chocan()`: Fecha 4 y Fecha 5 son dos), la misma
    modalidad si las dos la dicen, el arranque a `REANUNCIO_H` horas o menos y una palabra propia en común (ESPAÑA,
    PALOOZA). Medido sobre el calendario del 12/10: no junta ningún par de eventos distintos."""
    if (a.get('sv') or '') != (b.get('sv') or '') or LW._chocan(a.get('nombre'), b.get('nombre')):
        return False
    ta, tb = LW._instante_iso(a.get('cuando')), LW._instante_iso(b.get('cuando'))
    if not ta or not tb:
        return False
    # 🔁 CON EL MISMO NOMBRE, HASTA `REANUNCIO_MISMO_H` (16/11/2026): FRZ anunció «IRLANDA FREESTYLE» tres veces el 27/10 y
    # el tercero, cinco horas después del primero, quedaba en el calendario sin llave al lado de los otros dos con ella
    mismo = _nombre_base(a.get('nombre')) and _nombre_base(a.get('nombre')) == _nombre_base(b.get('nombre'))
    if abs((ta - tb).total_seconds()) > (REANUNCIO_MISMO_H if mismo else REANUNCIO_H) * 3600:
        return False
    # ⚠️ LA MODALIDAD SEPARA: la TOKYO VOL 16 se jugó en 1vs1 y en 2vs2 la misma noche (28/09/2026)
    forma = lambda x: set(re.findall(r'(\d)\s*(?:vs|v|x)\s*(\d)', ' '.join(_palabras_ev(
        '%s %s' % (x.get('nombre') or '', x.get('modalidad') or x.get('mod') or '')))))
    if forma(a) and forma(b) and forma(a) != forma(b):
        return False
    pa, pb = _palabras_ev(a.get('nombre')), _palabras_ev(b.get('nombre'))
    propias = {w for w in pa if len(w) >= 4 and w not in _GENERICAS} & {w for w in pb if len(w) >= 4 and w not in _GENERICAS}
    return bool(propias)


def _nombre_base(nombre):
    """El nombre para comparar sin lo que no distingue: «LLAVES PARA LA DISCORD STYLE 19» es «discordstyle19»."""
    return ''.join(w for w in _palabras_ev(nombre) if w not in _RELLENO_SUELTA)


def _propias(nombre):
    """Las palabras que distinguen un evento (4 letras o más, ni genéricas ni relleno) y sus números de dos cifras."""
    ws = _palabras_ev(nombre)
    return ({w for w in ws if len(w) >= 4 and not w.isdigit() and w not in _GENERICAS and w not in _RELLENO_SUELTA},
            {w for w in ws if w.isdigit() and len(w) >= 2})


def _sueltas(items, regs, LW, ahora):
    """🧲 A cada anuncio pasado sin llave, la llave que no tomó nadie y es la suya (ver `SUELTA_H`). Le pone `llave` y
    devuelve `[(nombre del anuncio, n)]` con lo que juntó."""
    usadas = {str(i['llave']) for i in items if i.get('llave')}
    sueltas = {}
    for n, r in (regs or {}).items():
        if str(n) in usadas or not isinstance(r, dict):
            continue
        ms = LW._primero(r.get('links'))
        if ms is not None:
            sueltas[str(n)] = (r, ms)
    if not sueltas:
        return []

    def ms_de(i):
        t = LW._instante_iso(i.get('cuando'))
        return t.replace(tzinfo=t.tzinfo or __import__('datetime').timezone.utc).timestamp() * 1000 if t else None

    def serie(a, b):
        if _nombre_base(a.get('nombre')) and _nombre_base(a.get('nombre')) == _nombre_base(b.get('nombre')):
            return True
        return bool(_propias(a.get('nombre'))[0] & _propias(b.get('nombre'))[0])

    hechas = []
    for i in sorted(items, key=lambda x: str(x.get('cuando'))):
        if i.get('llave') or str(i.get('cuando')) > ahora:
            continue
        t0 = ms_de(i)
        if t0 is None:
            continue
        sv = i.get('sv') or ''
        # la llave no puede ser posterior al siguiente anuncio de su serie: ésa ya es la del otro
        sig = [ms_de(j) for j in items if j is not i and (j.get('sv') or '') == sv
               and str(j.get('cuando')) > str(i.get('cuando')) and serie(i, j)]
        sig = min([x for x in sig if x is not None], default=None)
        base = _nombre_base(i.get('nombre'))
        pi, ni = _propias(i.get('nombre'))
        p = dict(i, modalidad=i.get('mod') or '')
        cands = []
        for n, (r, ms) in sueltas.items():
            if (r.get('sv') or '') != sv or LW._chocan(i.get('nombre'), r.get('nombre')) or LW._formas_chocan(p, r):
                continue
            if sig is not None and ms >= sig:
                continue
            d = ms - t0
            if base and base == _nombre_base(r.get('nombre')) and -LW.ANTES_MAX_H * 3600000 <= d <= SUELTA_MISMO_DIAS * 86400000:
                fuerza = 2
            else:
                pr, nr = _propias(r.get('nombre'))
                antes = SUELTA_ANTES_INI_H * 3600000 if i.get('sh') == 0 else SUELTA_ANTES_MIN * 60000
                if not (pi & pr or ni & nr) or not -antes <= d <= SUELTA_H * 3600000:
                    continue
                fuerza = 1
            cands.append((fuerza, -abs(d), n))
        if not cands:
            continue
        cands.sort(reverse=True)
        if len(cands) > 1 and cands[0][:2] == cands[1][:2]:
            continue
        n = cands[0][2]
        i['llave'] = int(n)
        sueltas.pop(n)
        hechas.append((i.get('nombre'), n))
    # ⏱️ POR LA HORA, LO QUE QUEDA (16/11/2026, Dlx eligió «juntar por la hora»): el anuncio y su llave con nombres que no
    # se parecen en nada —SR anunció «El bosque de Artemisa» y la llave dice «GODZ» un minuto después; URBF anuncia
    # «COMPE CHILL» y su llave dice «IDS V.3»—. Sólo si en esa ventana hay UNA llave suelta de ese servidor y ningún otro
    # anuncio sin llave que pueda ser de ella; con números que chocan u otra forma, no
    # el anuncio repetido de un evento que YA tiene su llave con ese nombre no se lleva otra por la hora: ACAD volvió a
    # anunciar «GALACTICOS DEL FREESTYLE VOL.1» 21 h después de su llave (#608), y cinco minutos después salió la de
    # otro evento, «CUPO A LA MULTIVERS»
    con_nombre = {}
    for n, r in (regs or {}).items():
        if isinstance(r, dict) and _nombre_base(r.get('nombre')):
            ms = LW._primero(r.get('links'))
            if ms is not None:
                con_nombre.setdefault(((r.get('sv') or ''), _nombre_base(r.get('nombre'))), []).append(ms)
    for i in sorted(items, key=lambda x: str(x.get('cuando'))):
        # 📣 un nombre de `_NO_EVENTO` con formato o premio SÍ es un evento (punto 39 de la auditoría, 19/11/2026): CEU
        # anunció «NUEVA TEMPORADA» el 01/11 (1V1, «+ 5PT DEL RANKING», msg 1566555286284800123) y su llave «INICIO» salió
        # 10 minutos después, del mismo autor; el calendario lo mostraba dos veces, el anuncio «SIN LLAVE» al lado de la
        # llave sola. Los que no son eventos —«NUEVO DESTINO DE RED BULL CREW!!!» (ACAD, 30/10) y «UN PLACER MOSTRAR AL
        # EQUIPO DE TRABAJO DE ESTA NACIONAL» (ACAD, 07/11)— no traen ni una cosa ni la otra. ⚠️ «HORARIOS DE INSCRIPCION»
        # sí puede ser un evento: los dos de DDS (05/11 y 10/11) traían premio, «HONOR Y UN RECONOCIMIENTO EN EL APARTADO
        # VITRINA», y el de CH del 01/08, «1 vs 1» y premio. Desde el 17/11 el lector los llama «COMPE SIN NOMBRE»
        # (`anuncios.NO_NOMBRE`), y el del 10/11 se lleva la #604 por la hora: era el anuncio de MF DOOM Y MADLIB
        # (revisión del 20/11/2026). ⚠️ El ítem no lleva los cupos: sólo `mod` y `pre` (ver `_calendario()`)
        if i.get('llave') or str(i.get('cuando')) > ahora or (_no_evento(i.get('nombre'))
                                                                and not (i.get('mod') or i.get('pre'))):
            continue
        t0 = ms_de(i)
        if t0 is None:
            continue
        sv = i.get('sv') or ''
        if any(abs(m - t0) <= 3 * 86400000 for m in con_nombre.get((sv, _nombre_base(i.get('nombre'))), [])):
            continue
        en = [(n, r, ms) for n, (r, ms) in sueltas.items()
              if (r.get('sv') or '') == sv and -SUELTA_HORA_ANTES_MIN * 60000 <= ms - t0 <= SUELTA_HORA_MIN * 60000]
        if len(en) != 1:
            continue
        n, r, ms = en[0]
        # los números sólo chocan si los nombres son de la misma serie: «COMPE CHILL V.2» y la llave «IDS V.3» no se
        # comparan (son dos numeraciones), «VERSO ELITE VOL.1» y «VOL.2» sí
        if _propias(i.get('nombre'))[0] & _propias(r.get('nombre'))[0] and LW._chocan(i.get('nombre'), r.get('nombre')):
            continue
        if LW._formas_chocan(dict(i, modalidad=i.get('mod') or ''), r):
            continue
        otros = [j for j in items if j is not i and not j.get('llave') and (j.get('sv') or '') == sv
                 and str(j.get('cuando')) <= ahora and ms_de(j) is not None
                 and -SUELTA_HORA_ANTES_MIN * 60000 <= ms - ms_de(j) <= SUELTA_HORA_MIN * 60000]
        if otros:
            continue
        i['llave'] = int(n)
        sueltas.pop(n)
        hechas.append((i.get('nombre'), n, 'hora'))
    return hechas


#: lo que un servidor publica en su canal de eventos y NO es un evento: no se lleva una llave por la hora, salvo que el
#: anuncio traiga formato o premio (punto 39, 19/11/2026: la «NUEVA TEMPORADA» 1V1 de CEU del 01/11 sí era un evento)
_NO_EVENTO = re.compile(r'(?i)horarios? de inscrip|equipo de trabajo|nuevo destino|nueva temporada|est[aá] aqu[ií]|se prende')


def _no_evento(nombre):
    return bool(_NO_EVENTO.search(str(nombre or '')))


def _a_la_vista(vis, regs, llaves, todas, calendario, LW):
    """🏷️ `(llaves, todas)` con el nombre que se muestra (`vis`, de `llaves_web.a_la_vista()`), y el calendario igual,
    en su lugar: la llave que sale sola, sin anuncio, con el nombre de la llave. Punto 36 de la auditoría (19/11/2026):
    el #470 «Inserte Nombre de la Compe» se ve FREESTYLE LEAGUE. ⚠️ `regs` no se toca: ahí el nombre es su identidad.
    ⚠️ Un evento del calendario que viene de su ANUNCIO lleva el nombre del anuncio, y ése no se cambia"""
    if not vis:
        return llaves, todas
    llaves = {n: dict(r, nombre=vis[str(n)]) if str(n) in vis else r for n, r in llaves.items()}
    todas = {n: dict(r, nombre=vis[str(n)]) if str(n) in vis else r for n, r in todas.items()}
    for c in calendario:
        n = str(c.get('ll') or '')
        if n in vis and n in regs and LW.clave_nombre(c.get('n')) == LW.clave_nombre(regs[n].get('nombre')):
            c['n'] = vis[n]
    return llaves, todas


def _calendario(ann, regs, llaves, LW, CU, ahora, info=None):
    """Los eventos de la temporada, para el calendario de «Eventos».

    🔑 Dlx, 25/09/2026: *«crear una sección de eventos, y ahí aparecerá en
    forma de calendario todos los eventos que pasaron, con un color
    diferente y respectivo al servidor, y los futuros»*.

    Dos fuentes, y un evento sale UNA vez: el anuncio (lo que viene y lo
    que pasó) y la llave procesada (lo que se jugó). Se juntan con
    `llaves_web.cruzar()`, el mismo cruce de «Lo que pasó»; la llave que
    no tiene anuncio —un servidor que no anuncia en un canal que leemos—
    sale sola.

    ⚠️ EL INSTANTE EN UTC CON SU `Z`, y el día lo pone el navegador: quien
    mira desde Madrid y quien mira desde Lima ven el evento en SU día.
    """
    from comun.temporada import INICIO
    desde = INICIO[:19]
    link = lambda x: ('https://discord.com/channels/%s/%s/%s'
                      % (x['guild_id'], x['canal_id'], x['msg_id'])
                      if x.get('guild_id') and x.get('canal_id') and x.get('msg_id')
                      else x.get('enlace') or '')
    items = []
    for x in ann:
        pub = str(x.get('cuando') or '')[:19]
        ini = CU.momento(x)
        # ⚠️ POR LA HORA DEL EVENTO, NO POR CUÁNDO SE ANUNCIÓ: el día del
        # arranque, un evento anunciado el 3/10 para el 6/10 es de la
        # temporada y tiene que seguir en el calendario
        if not pub or str(ini or pub)[:19] < desde:
            continue
        items.append({'nombre': x.get('nombre') or '', 'sv': x.get('servidor') or '',
                      'cuando': ini or pub, 'sh': 0 if ini else 1,
                      'link': link(x), 'rg': _rango_ev(x.get('rango'), x.get('servidor')),
                      'mod': (x.get('modalidad') or '')[:40],
                      'org': _org(x.get('organizador')), **_os(x),
                      'pre': (x.get('premios') or '')[:60],
                      'ct': 1 if ini and _con_tiempo(ini, pub) else 0, **_staff(x)})
    LW.cruzar(items, regs)
    # 🧲 la llave que no tomó nadie, al anuncio que quedó sin la suya (`_sueltas()`): si no, el evento salía dos veces
    _sueltas(items, regs, LW, ahora)
    # 🔁 el mismo evento anunciado otra vez no sale dos veces, y el «SIN LLAVE» del repetido desaparece (`reanuncio()`)
    con = [i for i in items if i.get('llave')]
    items = [i for i in items if i.get('llave') or str(i['cuando']) > ahora
             or not any(reanuncio(i, j, LW) for j in con)]
    # 🔑 LA FICHA DE CADA LLAVE: formato, rango, quién organizó y el premio,
    # que están en el anuncio y no en la llave. Dlx, 25/09/2026: «mostrar el
    # formato de eventos… lo mostrabas en inicio: pandillas, 1v1, el rango».
    if info is not None:
        for i in items:
            if i.get('llave'):
                # 👥 `os`: los organizadores de a uno (`_os()`), para su cara y su perfil en la llave y en «Cómo se juega»
                ficha = {k: i[k] for k in ('mod', 'rg', 'org', 'os', 'pre', 'st', 'aut') if i.get(k)}
                if i.get('link'):
                    ficha['anuncio'] = i['link']
                if ficha:
                    info[str(i['llave'])] = ficha
    import datetime as _d
    # 🔑 LA HORA DE LO JUGADO SALE DE LA LLAVE cuando el anuncio no decía a
    # qué hora (`sh`): la llave se publica al empezar. Sin esto el calendario
    # mostraba «19:28 · anunciado» —la hora del anuncio— al lado de «jugado»
    # (Dlx, 28/09/2026, con captura de CCFF V.3).
    for i in items:
        if i.get('llave') and i.get('sh'):
            ms = LW._primero((regs.get(str(i['llave'])) or {}).get('links'))
            if ms is not None:
                i['cuando'] = _d.datetime.fromtimestamp(ms / 1000, _d.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S')
                i['sh'] = 0
    usadas = {str(i['llave']) for i in items if i.get('llave')}
    for n, r in regs.items():
        if str(n) in usadas:
            continue
        ms = LW._primero(r.get('links'))
        if ms is None:
            continue
        # 🗑️ el link, el MÁS NUEVO: el primero puede ser el de una llave borrada y vuelta a publicar (revisión del frente,
        # 20/11/2026, `llaves_a_entrada.links_del_grupo()`). El instante sí es el del más viejo (`_primero()`)
        items.append({'nombre': r.get('nombre') or '', 'sv': r.get('sv') or '',
                      'cuando': _d.datetime.fromtimestamp(ms / 1000, _d.timezone.utc)
                      .strftime('%Y-%m-%dT%H:%M:%S'),
                      'sh': 0, 'link': (r.get('links') or [''])[-1], 'llave': int(n)})
    out = []
    # 🔁 una llave, un evento: dos anuncios del mismo evento se llevan la misma (`llaves_web._mismo_evento()`, para «Lo que
    # pasó») y el calendario lo mostraba dos veces (IRLANDA FREESTYLE #533, RAP SIN GROSERIAS 5 #626, 16/11/2026)
    vistas = set()
    for i in sorted(items, key=lambda i: i['cuando']):
        ll = str(i.get('llave') or '')
        if ll:
            if ll in vistas:
                continue
            vistas.add(ll)
        out.append({'t': i['cuando'] + 'Z', 'n': _nom(i['nombre']), 'sv': i['sv'],
                    'link': i['link'],
                    # la llave de todo evento procesado: si no viaja en el
                    # payload, la página la pide aparte (`CLAVE_LLAVES`)
                    'll': int(ll) if (ll in llaves or ll in regs) else 0,
                    'jugado': 1 if ll else 0,
                    'fut': 1 if i['cuando'] > ahora else 0,
                    'sh': i['sh'], **({'rg': i['rg']} if i.get('rg') else {}),
                    **({'mod': i['mod']} if i.get('mod') else {}),
                    **({'ct': 1} if i.get('ct') else {}),
                    # ⚖️ la gente del evento, para la llave EN VIVO: la procesada la lleva en su ficha (`info`)
                    **({k: i[k] for k in ('org', 'st', 'aut') if i.get(k)} if not ll else {})})
    return out


#: 🔴 lo que se canceló con el anuncio en pie: ver `_cancelados()`
CANCELADOS = ('datos', 'cancelados.json')
#: el vigía (`bot/avisos.js`), público y sin clave: el mismo de `bot/en_llamada.py`
VIGIA = 'https://liga-global-bot.liga-global-ul.workers.dev'
#: las palabras que no juntan un evento con su llave: `RELLENO_LL` de bot/paginas/app.js
_RELLENO_LL = {'vol', 'volumen', 'edicion', 'fecha', 'the', 'los', 'las', 'del', 'con', 'por', 'una', 'uno',
               '1v1', '2v2', '3v3', '4v4', '1vs1', '2vs2', '3vs3', '4vs4'}


def _palabras_ll(s):
    import unicodedata
    # ⚠️ NFKD ANTES de las minúsculas, como la página: `𝓟𝓞𝓔𝓢Í𝓐` sale de NFKD en mayúsculas
    s = unicodedata.normalize('NFKD', str(s or '')).lower()
    return [w for w in re.sub(r'[^a-z0-9 ]', ' ', s).split() if len(w) > 2]


def _llave_de_evento(e, ls, LW):
    """`llaveDeEvento()` de bot/paginas/app.js: la llave (`{sv, nombre, pub}`) del evento del calendario `e`, o None.

    Mismo servidor, publicada entre 1 h antes y 5 h después de la hora, alguna palabra en común que no sea de relleno
    y sin números que se contradigan (`llaves_web._chocan()`: «VOL 11» no es «VOL 12»)."""
    import datetime as dt
    try:
        t = dt.datetime.fromisoformat(str(e.get('t') or '').rstrip('Z')).replace(tzinfo=dt.timezone.utc).timestamp() * 1000
    except ValueError:
        return None
    pe = _palabras_ll(e.get('n'))
    comun = lambda L: len([w for w in _palabras_ll(L.get('nombre')) if w not in _RELLENO_LL and w in pe])
    cand = [L for L in ls
            if (not e.get('sv') or not L.get('sv') or e['sv'] == L['sv'])
            and t - 3600000 <= (L.get('pub') or L.get('ed') or 0) <= t + 5 * 3600000
            and not LW._chocan(e.get('n'), L.get('nombre'))
            and (comun(L) > 0 or not _palabras_ll(L.get('nombre')) or L.get('nombre') == 'La llave')]
    cand.sort(key=comun, reverse=True)
    return cand[0] if cand else None


def _clave_cancelado(c):
    """El id del anuncio (lo último del link), o `servidor|nombre|hora` si no tiene."""
    m = re.search(r'/(\d{15,22})/?$', str(c.get('link') or ''))
    return m.group(1) if m else '%s|%s|%s' % (c.get('sv') or '', c.get('n') or '', c.get('t') or '')


def _cancelados(cal, LW, escribir=False, vigia=None, ahora_ms=None, guardados=None):
    """`can: 1` en los eventos del calendario que se cancelaron con el anuncio en pie.

    🔴 LA REDENCION (FFA, 03/10/2026): se canceló a último momento —Dlx: *«pinchó»*— y el organizador borró la llave
    pero dejó el anuncio. El calendario decía «SIN LLAVE», y Dlx: *«la redención debería decir cancelado también»*.
    El vigía anota cada llave borrada (`borradas` de `/avisos/vivo`) y la página lo dice al minuto (`canceladoCal()`
    de web/src/liga.js), pero el vigía se olvida a las 6 h y el calendario es de toda la temporada: acá se GUARDA,
    en `datos/cancelados.json` (`bot/ci/guardar.sh` lo commitea, o el runner limpio arrancaría sin memoria).

    Cancelado = su llave se borró hace 15 min o más, no hay otra en vivo para ese evento y no se procesó ninguna.
    Los 15 min son para el que la borra y la vuelve a publicar corregida.

    ⚠️ LO QUE SE JUGÓ, SE JUGÓ: un evento con su llave procesada (`ll`) nunca sale cancelado —tampoco el que anotó
    Dlx— y el automático se borra del archivo. ⚠️ Sin vigía (sin red) no se agrega nada: queda lo guardado.
    Devuelve cuántos quedaron marcados.
    """
    import time
    f = guardados if guardados is not None else (_json(*CANCELADOS) or {})
    ev = dict(f.get('eventos') or {})
    antes = json.dumps(ev, sort_keys=True)
    ahora_ms = ahora_ms or time.time() * 1000
    if vigia is None and _SIN_RED[0]:
        vigia = {}
    if vigia is None:
        try:
            import requests
            r = requests.get(VIGIA + '/avisos/vivo', timeout=15)
            vigia = r.json() if r.status_code == 200 else {}
        except Exception:                                # noqa: BLE001
            vigia = {}
    import llaves_a_entrada as LE
    nombrar = lambda xs: [dict(sv=x.get('sv') or '', pub=x.get('pub'), ed=x.get('ed'), id=x.get('id'),
                               t=x.get('t'), nombre=x.get('titulo') or LE.titulo(x.get('texto') or ''))
                          for x in xs or () if isinstance(x, dict)]
    # sólo las que tienen título, como la página (`VIVO_B` de app.js): una de prueba sin nombre no cancela a nadie
    borradas = [b for b in nombrar((vigia or {}).get('borradas'))
                if b['nombre'] and isinstance(b['t'], (int, float)) and ahora_ms - b['t'] >= 15 * 60000]
    vivas = nombrar((vigia or {}).get('llaves'))
    for c in cal:
        if c.get('ll') or c.get('jugado') or c.get('fut'):
            continue
        b = _llave_de_evento(c, borradas, LW) if borradas else None
        if b and not _llave_de_evento(c, vivas, LW):
            ev.setdefault(_clave_cancelado(c), {'n': c.get('n') or '', 'sv': c.get('sv') or '', 't': c.get('t') or '',
                                                'por': 'su llave se borró y no hubo otra', 'llave': str(b.get('id') or ''),
                                                'auto': 1})
    # 📢 y el que el organizador canceló con un mensaje (la #567, DDF, 05/11/2026): el vigía lo olvida a los 3 días
    por_mensaje = {str(x.get('id') or '') for x in (vigia or {}).get('cancelados') or () if isinstance(x, dict) and x.get('por') == 'mensaje'}
    # 🔴 Y EL QUE LLEGA TARDE (COMPE PANDILLAS, DDF, 16/11/2026: «CANCELO COMPE @everyone»). El vigía lo anota en
    # `estados` con su evento, pero `cancelaciones()` sólo pasa a `cancelados` lo de antes de la hora +30 min, y
    # el organizador muchas veces avisa más tarde: el calendario decía «SIN LLAVE» con el aviso leído
    por_mensaje |= {str(x.get('evento') or '') for x in (vigia or {}).get('estados') or ()
                    if isinstance(x, dict) and x.get('tipo') == 'cancelado' and x.get('evento')}
    for c in cal:
        if _clave_cancelado(c) in por_mensaje and not (c.get('ll') or c.get('jugado') or c.get('fut')):
            ev.setdefault(_clave_cancelado(c), {'n': c.get('n') or '', 'sv': c.get('sv') or '', 't': c.get('t') or '',
                                                'por': 'el organizador avisó que se canceló', 'auto': 1})
    n = 0
    for c in cal:
        k = _clave_cancelado(c)
        if k not in ev:
            continue
        if c.get('ll') or c.get('jugado'):
            if ev[k].get('auto'):
                del ev[k]
            continue
        c['can'] = 1
        n += 1
    if escribir and json.dumps(ev, sort_keys=True) != antes:
        f = {'_leeme': f.get('_leeme') or [
                 'Los eventos que se cancelaron con el anuncio en pie: les borraron la llave y no hubo otra, o lo dijo '
                 'Dlx. El calendario de la página los muestra «CANCELADO» en vez de «SIN LLAVE». Lo escribe '
                 'bot/subir_web._cancelados(); la clave es el id del mensaje del anuncio. Uno con su llave procesada '
                 'nunca sale cancelado, y el automático (`auto`) se borra solo.'],
             'eventos': ev}
        try:
            with io.open(os.path.join(BASE, *CANCELADOS), 'w', encoding='utf-8', newline='\n') as h:
                json.dump(f, h, ensure_ascii=False, indent=1, sort_keys=True)
                h.write('\n')
        except OSError as e:
            print('   🔴 no pude guardar los cancelados: %s' % e)
    return n


_CHOQUES = {}


def _choque(p):
    """La clave separada de esa fila si choca con otra persona, o `None`."""
    return _choques().get((str(p.get('raw') or ''), (p.get('cc') or '').lower()))


def _choques():
    """`{(nombre exacto, país): clave}` para las personas que chocan.

    🔴 DOS PERSONAS, UNA CLAVE. `Volk` 🇲🇽 y `volk` 🇨🇴 son dos raperos
    distintos —Dlx, 25/09/2026: *«sí, son diferentes; los dos son parte de
    ello»*, de Guardia Nacional— y en minúsculas son el mismo `volk`. La
    página les daba la misma clave: el segundo abría el perfil del primero,
    heredaba sus tarjetas y su último evento.

    ⚠️ SE QUEDA CON LA CLAVE QUIEN TIENE DISCORD ID, porque es el único que
    puede tener tarjetas y ésas viven en R2 bajo `volk/`. El otro pasa a
    `volk-co`. Si ninguno tiene ID, los dos llevan su país y ninguno muestra
    tarjetas: la de `volk/` no se sabe de cuál de los dos es.

    🔴 Y EL MISMO NOMBRE EXACTO TAMBIÉN. El 27/09/2026 el pool trajo dos
    «Last» —uno de Uruguay y otro sin país, los dos sin Discord ID— y como
    esto separaba sólo nombres que difieren en mayúsculas, los dos
    compartían el link de perfil (lo marcó el self-check). Por eso la clave
    del mapa es el nombre CON el país: ver `_choque()`.
    """
    if 'mapa' not in _CHOQUES:
        grupos = defaultdict(list)
        for p in _json('datos', 'temporada_pool.json') or []:
            if p.get('raw'):
                # la misma clave que `_clave()`: la de R2
                grupos[_clave_r2(str(p['raw']))].append(p)
        out = {}
        for k, ps in grupos.items():
            if len(ps) < 2:
                continue
            con_id = [p for p in ps if p.get('discord_id')]
            usados = set()
            for p in ps:
                if len(con_id) == 1 and p is con_id[0]:
                    continue
                base = '%s-%s' % (k, (p.get('cc') or '').lower() or 'x')
                c, j = base, 2
                while c in usados:
                    c, j = '%s%d' % (base, j), j + 1
                usados.add(c)
                out[(p['raw'], (p.get('cc') or '').lower())] = c
        _CHOQUES['mapa'] = out
    return _CHOQUES['mapa']


def _banderas(nombre):
    """«volk 🇨🇴» -> ['co']: las banderas escritas en un nombre de llave."""
    out, par = [], ''
    for ch in str(nombre or ''):
        c = ord(ch)
        if 0x1F1E6 <= c <= 0x1F1FF:
            par += chr(c - 0x1F1E6 + 97)
            if len(par) == 2:
                out.append(par)
                par = ''
        else:
            par = ''
    return out


def _quien(gente):
    """El nombre de una llave -> la clave de la persona en la tabla, o None.

    🔴 DOS PERSONAS, UN NOMBRE (Dlx, 01/10/2026, la F). Las llaves traen sólo
    el nombre, y lo único que separa a dos «SOL» —uno de Perú y otro sin
    país— es la BANDERA ESCRITA: `rankings.canon()` agrupa a los que no están
    en el padrón por nombre y banderas, así que el ranking tiene un «SOL🇵🇪»
    y un «SOL». Por eso se compara primero contra las banderas del nombre con
    el que cada uno está en el ranking (`full`), y recién después contra el
    país del padrón, que era lo único que se miraba: «SOL» sin bandera y
    «PARIA SIN REMEDIO 🇧🇲» (Bermudas no es un país de la Liga) quedaban sin
    nadie, y sus perfiles salían sin eventos.

    ⚠️ Dos que se escriben IGUAL, con las mismas banderas, ya son una sola
    fila del pool: eso no lo separa nada de acá (ver NOVEDADES, 01/10/2026).

    🪪 Y POR SUS OTROS NOMBRES (27/12/2026): una fila guardada con el nombre de antes se busca por `rankings.canon()`, como
    la suma la tabla. Sin eso el perfil de Lizeninn mostraba 47 de sus 83 eventos (36 dicen «Mito») y Over, 7 de 10 títulos.
    """
    from comun import respaldo as _resp
    norm = _resp._norm
    cand = defaultdict(list)
    for p in gente:
        if p.get('raw'):
            cand[norm(p['raw'])].append(((p.get('cc') or '').lower(), _clave(p),
                                         frozenset(_banderas(p.get('full') or ''))))

    try:
        _sh = os.path.join(BASE, 'sheet')
        if _sh not in sys.path:
            sys.path.append(_sh)
        from rankings import canon as _canon
    except Exception:                                    # noqa: BLE001
        _canon = None
    reales = {}

    def de(nombre):
        if _canon and nombre not in reales:
            real = str(_canon(str(nombre or '')) or '')
            # ⚠️ sólo si lleva a OTRO nombre que está en la tabla: el mismo nombre conserva su bandera, que separa homónimos
            reales[nombre] = real if norm(real) != norm(nombre) and cand.get(norm(real)) else nombre
        nombre = reales.get(nombre, nombre)
        c = cand.get(norm(nombre)) or []
        if len(c) == 1:
            return c[0][1]
        bs = frozenset(_banderas(nombre))
        m = [k for _, k, fb in c if fb == bs]
        if len(m) == 1:
            return m[0]
        m = [k for cc, k, _ in c if cc in bs]
        return m[0] if len(m) == 1 else None
    # los nombres que más de una persona comparte: sólo esas filas llevan la clave
    de.dobles = {n for n, c in cand.items() if len(c) > 1}
    de.norm = norm
    return de


def _con_claves(llaves, de):
    """Cada fila de cada llave cuyo nombre se repite, con la clave como cuarto
    elemento: `[nombre, puesto, puntos, clave]`. Sólo esas: en las demás el
    nombre alcanza, y el lobby ya pasó dos veces los 120 KB."""
    out = {}
    for n, L in llaves.items():
        t = L.get('tabla') or []
        if not any(f and de.norm(f[0]) in de.dobles for f in t):
            out[n] = L
            continue
        filas = []
        for f in t:
            k = de(f[0]) if f and de.norm(f[0]) in de.dobles else None
            filas.append(list(f[:3]) + [k] if k else f)
        out[n] = dict(L, tabla=filas)
    return out


def _clave(p):
    """La clave de esa persona en R2.

    ⚠️ ES EL NOMBRE EN MINUSCULAS, y eso hay que sacarlo del inventario,
    no inventarlo: `bot/subir_cartas.py` la construye así, y probarlo con
    `Makma/temporada.webp` da 404 mientras `makma/temporada.webp` da 200.

    ⚠️ SALVO QUE CHOQUE CON OTRA PERSONA: ver `_choques()`.
    """
    raw = str(p.get('raw') or '')
    return _choque(p) or _clave_r2(raw)


def _clave_r2(raw):
    """🔴 LA DE `comun/claves.py`, NO `raw.lower()`. R2, KV y el Worker
    usan `clave()` —sólo letras y números—, y la página usaba el nombre en
    minúsculas: `MAU KC` era `mau kc` acá y `maukc` en R2. Medido el
    25/09/2026, 5 de 85 (MAU KC, Sin Limites, Crack and Krank, Lilñaño y
    Pollo Sport): la web no les mostraba ni una tarjeta, sus redes no
    aparecían y su link de «Mi perfil» decía «No lo encontré». Lo encontró
    la revisión de ese día."""
    from comun.claves import clave
    return clave(raw)


def _con_foto():
    """Los slugs que TIENEN una foto guardada en R2, o `None` si no se sabe.

    🔑 SALE DE `datos/fotos_etag.json`, QUE ESTA COMMITEADO. Es lo que
    `bot/fotos.py` deja al congelar las caras en R2, una entrada por
    persona, con el etag del objeto — o sea la respuesta exacta a «¿esta
    persona tiene cara?».

    ⚠️ Y NO SE PREGUNTA AL ESPEJO LOCAL. `comun/respaldo.avatar()` daría
    el mismo número acá —medido el 24/09/2026: **35 de 70, las mismas
    35**— y daría **cero** en un runner recién clonado, porque
    `comun/fotos/` está gitignoreado y el ciclo lo baja en un paso
    aparte. Un payload armado antes de ese paso escondería la galería
    entera sin que nada falle: es la forma que este repo ya documenta
    —*contar lo que hay en disco no es contar lo que salió*— y acá
    costaría la sección completa.

    ⚠️ DEVUELVE `None` SI EL INVENTARIO NO ESTA, y el que llama no filtra
    nada. Esconder a todos porque no pude leer mi propia entrada es
    exactamente el error que el párrafo de arriba describe: mejor una
    galería con caras de menos que una vacía.
    """
    d = _json('datos', 'fotos_etag.json')
    if not isinstance(d, dict) or not d:
        print('   ⚠️ sin datos/fotos_etag.json: nadie se filtra por foto')
        return None
    from comun import respaldo
    # 📸 las fotos propias de cada carta (`<clave>@<carta>`) son de la misma persona (13/10/2026)
    return set(respaldo._norm(k.split('@', 1)[0]) for k in d)


def _compactas(vers):
    """`{carta: versión}` -> `"v1.v2.v3.v4"`, en el orden de `CARTAS`; `''` si no hay.

    ⚠️ LA VERSIÓN VA ENTERA, sin recortar: es el `?v=` de la URL de cada
    carta, y cambiarla haría que cada navegador vuelva a bajar todas.
    """
    x = '.'.join((vers or {}).get(c, '') for c in CARTAS)
    return x if x.strip('.') else ''


def _versiones():
    """`({persona: {carta: version}}, {persona: {cartas viejas}})`.

    🔴 LA CARTA Y EL RANKING SE PUBLICAN EN MOMENTOS DISTINTOS, y por eso
    se contradecían. El ranking sale cuando el ciclo termina de escuchar;
    la carta nueva, cuando termina de dibujar — medido el 24/09/2026,
    36 min después, con el OVR moviéndose para todos en cada evento.
    Mientras tanto la web mostraba la imagen de antes debajo del número
    de ahora, sin decir nada.

    ⚠️ LA VIEJA SE SABE SIN ADIVINAR: es la misma pregunta que decide qué
    dibujar (`que_cambio.huellas()` contra el sello). Si la huella de hoy
    no es la sellada, lo que está en R2 se dibujó con otros datos.

    ⚠️ Y LA VERSIÓN SALE DEL SELLO, no de la hora: cambia exactamente
    cuando la carta se redibuja. La URL de R2 es estable a propósito, así
    que sin `?v=` el navegador puede seguir mostrando la guardada — el
    mismo problema que `bot/worker.js` ya resolvió para Discord.

    ⚠️ SI NO SE PUEDE MEDIR, NO SE MARCA NADA: una marca falsa de
    «actualizándose» es peor que ninguna.
    """
    import hashlib
    ver, vieja = {}, {}
    try:
        sello = (_json('datos', 'cartas_selladas.json') or {}).get('cartas') or {}
        for quien, cs in sello.items():
            ver[quien] = {c: hashlib.sha1(str(h).encode('utf-8'))
                          .hexdigest()[:8] for c, h in cs.items()}
        import que_cambio as QC
        # 🌙 SÓLO SI CAMBIARON LOS DATOS, no el dibujo. Un cambio de código
        # —el naranja de Urban Freestyle— espera a la madrugada
        # (`que_cambio.cambios()`), y mientras tanto la carta de R2 dice los
        # mismos números que el ranking: marcarla «actualizándose» todo el
        # día sería la marca falsa que este docstring prohíbe.
        for quien, cs in QC.huellas().items():
            antes = sello.get(quien) or {}
            malas = {c for c, h in cs.items() if c in antes and antes[c] != h
                     and not QC.solo_dibujo(antes[c], h)}
            if malas:
                vieja[quien] = malas
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude medir qué cartas están viejas: %s' % str(e)[:80])
        return ver, {}
    return ver, vieja


def _sin_verificar():
    """`f(fila) -> '' | 'id' | 'pais' | 'dra'`: qué le falta para pasar el portón.

    🔑 Dlx, 27/09/2026: *«que aparezca en alguna parte que no está
    verificado, si es que no lo está»*. La página ya escondía sus tarjetas
    (`_del_porton()`); ahora además dice por qué, con las mismas tres
    condiciones de `verificados.pasa()` y en su orden: Discord ID, país y
    el Miembro de DRA.

    ⚠️ QUIEN PIDIÓ QUE LO OLVIDEN NO LLEVA MARCA: `''`. Y `None` si no se
    sabe quién está verificado —la misma regla que `_del_porton()`—: una
    marca de «sin verificar» a todo el mundo sería mentira.
    """
    try:
        _sh = os.path.join(BASE, 'sheet')
        if _sh not in sys.path:
            sys.path.append(_sh)
        import construir_padron as _PAD
        import verificados as _VER
        verif, _ = _VER.cargar()
        if verif is None:
            return None
        pad = {}
        for x in _PAD.cargar():
            if x.get('raw'):
                pad.setdefault(_PAD.norm(x['raw']), x)
        olv = _VER._olvidados()

        def f(fila):
            x = pad.get(_PAD.norm(fila.get('raw') or ''))
            did = str((x or {}).get('discord_id') or '')
            if did and did in olv:
                return ''
            if not did:
                return 'id'
            if not ((x or {}).get('pais') or '').strip():
                return 'pais'
            return '' if did in verif else 'dra'
        return f
    except Exception:                                    # noqa: BLE001
        return None


def _del_porton():
    """`f(fila, carta) -> bool`: ¿puede tener ESA carta? `None` si no se sabe.

    🔑 POR CARTA DESDE EL 29/09/2026 (Dlx, «Dale»): la Temporada y la Servidor
    son de todos los que jugaron y están en la Lista, verificados o no; las
    demás piden el portón. Es `verificados.puede()`, la misma que arma KV.

    🔴 LA PÁGINA MOSTRABA TARJETAS QUE `/card` NO DA. `/card` le contesta
    «todavía no estás verificado» a quien no pasa el portón —Discord ID,
    país y el Miembro de DRA, `verificados.pasa()`— y la página le mostraba
    igual su Temporada y su Servidor, porque sólo preguntaba por el
    inventario de R2 y el requisito de cada carta. Medido el 27/09/2026:
    **64 de las 121** personas con tarjeta en la página no pasaban el
    portón. Dlx, ese día: *«sí»*, a ocultarlas.

    ⚠️ ES EL MISMO CONJUNTO QUE ARMA `subir_datos.armar()` para KV —la
    misma función, la misma normalización del nombre—: si fuera otro, la
    página y el bot volverían a contestar distinto.

    ⚠️ `None` NO ES «NADIE». Sin `datos/verificados.json` no se sabe quién
    está verificado, y la regla de `verificados.cargar()` es no filtrar:
    ocultarle la tarjeta a todos por no poder preguntar es peor.
    """
    try:
        _sh = os.path.join(BASE, 'sheet')
        if _sh not in sys.path:
            sys.path.append(_sh)
        import verificados as _VER
        import construir_padron as _PAD
        verif, _c = _VER.cargar()
        if verif is None:
            return None
        idx = _PAD.por_nombre()
        return lambda fila, carta: _VER.puede(idx.get(_PAD.norm(fila.get('raw') or '')) or {}, verif, carta)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude preguntar por el portón (%s): no filtro' % str(e)[:60])
        return None


def _miembro():
    """`f(nombre) -> bool`: ¿es miembro? Sin el dato, todos lo son (no se le
    saca el número a nadie por no poder preguntar). Ver `verificados.por_nombre()`."""
    try:
        _sh = os.path.join(BASE, 'sheet')
        if _sh not in sys.path:
            sys.path.append(_sh)
        import verificados as _VER
        f = _VER.por_nombre()
    except Exception:                                    # noqa: BLE001
        f = None
    return f if f is not None else (lambda nombre: True)


def _cartas(p, r2, comp=None, puede=None):
    """Las cartas que esta persona TIENE **y se ganó**. Nunca inventa.

    🔴 SE PREGUNTA AL INVENTARIO, no se arman las cuatro URLs y se deja
    que el navegador descubra cuáles no están. Con 54 personas eso serían
    hasta 216 pedidos que terminan en 404 y una imagen rota por cada uno
    — y una carta que no existe **no es un error**: País pide tres
    condiciones y hoy no la tiene nadie.

    🔴 Y ADEMAS SE PREGUNTA POR EL REQUISITO, QUE ES LO QUE FALTABA. Estar
    en R2 significa «alguna vez se dibujó», no «le corresponde hoy»: el
    bucket todavía tiene las cartas de la **pre-temporada**, que se
    reseteó. Medido el 24/09/2026 con el pool en 72 personas:

        58 de 72 tenían al menos una carta que no se ganaron
        57 Competitivo (pide 10 eventos)  ·  56 País (pide 3+3 duelos)

    Makma aparecía con las cuatro teniendo **4 eventos**. La web se las
    ofrecía y al abrirlas se veía una carta de verdad — de otra temporada.

    ⚠️ Dlx, 24/09/2026: *«en el website no se tiene que mostrar ninguna
    tarjeta de las que tienen requisitos, a menos que se hayan cumplido
    esos requisitos»*.

    ⚠️ **EL BOT YA LO HACIA BIEN, y eso es lo que hay que leer acá.**
    `bot/subir_datos.py` arma `cs` (las que tiene) y `bl` (las
    bloqueadas) preguntándole a `comun/requisitos.py`; el registro de
    Makmah en KV dice `cs:["servidor"]` y `bl:["competitivo","pais",
    "temporada"]`, que es correcto. Las dos pantallas leían **fuentes
    distintas para la misma pregunta**: el bot el requisito y la web el
    inventario. Es el bug del rango en cinco lugares, con dos.

    ⚠️ **NO alcanza con el requisito solo**: sigue haciendo falta el
    inventario, porque una carta que le corresponde y todavía no se
    dibujó tampoco se puede mostrar. Son las dos condiciones, no una.
    """
    tiene = r2.get(_clave(p)) or {}
    # los duelos de País viven en el pool competitivo; el resto acá
    fila = dict(comp or {}, **p)
    # 👑 EL DUEÑO, TODAS LAS QUE TENGA (12/11/2026, Dlx: «yo como dueño tengo que tener todo desbloqueado»). Ya valía
    # para el staff que no juega (`_cartas_staff()`); desde que Dlx jugó su primer evento (09/11) entró al pool y caía
    # acá, donde la Competitiva y la de País le pedían 10 eventos y los cruces aunque estaban dibujadas en R2
    try:
        import verificados as _VER
        dueno = str(p.get('discord_id') or '') == _VER.DUENO
    except Exception:                                    # noqa: BLE001
        dueno = False
    out = []
    for c in CARTAS:
        # 🔴 PRIMERO EL PORTÓN, como `/card`, y por carta: ver `_del_porton()`
        if puede is not None and not puede(p, c):
            continue
        if c not in tiene:
            continue
        try:
            if dueno or RQ.falta(c, fila, p.get('sv')) is None:
                out.append(c)
        except Exception:                                    # noqa: BLE001
            # ⚠️ SI NO SE PUEDE PREGUNTAR, NO SE OFRECE. Al revés —dar la
            # carta por buena cuando el chequeo falla— es volver al bug de
            # arriba, y en silencio.
            pass
    return out


#: ⚠️ el self-check lo apaga: arma el payload entero y no tiene que salir
#: a Discord para eso (en CI la red está, pero la prueba no es de la red)
_SIN_RED = [False]


def _guardar_iconos(miembros):
    """Deja en `datos/iconos_sv.json` el ícono de hoy de cada servidor.

    🔑 PARA LAS CARTAS, QUE LO TENÍAN ESCRITO A MANO. El hub ya trackeaba el
    logo de cada servidor desde su invitación (`_miembros()`), y las cartas
    seguían con un hash clavado en `comun/escudos.py`. Medido el 25/09/2026:
    los de **DRA, Snake Rap y TWR daban 404** —cambiaron de ícono— y sus
    cartas caían en la silueta blanca sin avisar. Dlx, ese día, sobre Urban
    Freestyle: *«usa el nuevo logo, detéctalo del mismo servidor»*.

    ⚠️ SÓLO SE ESCRIBE SI CAMBIÓ, y sin hora adentro: es un archivo del
    ciclo (`bot/ci/guardar.sh`) y cada reescritura sería un commit.

    ⚠️ SIN RED NO SE TOCA: un `{}` borraría los íconos buenos de ayer.
    """
    nuevos = {}
    for sv, d in (miembros or {}).items():
        url = (d or {}).get('icono') or ''
        # .../icons/<guild>/<hash>.webp?size=128 -> '<guild>/<hash>'
        partes = url.split('/icons/')[-1].split('?')[0].rsplit('.', 1)[0]
        if url and partes.count('/') == 1:
            nuevos[sv] = partes
    if not nuevos:
        return
    p = os.path.join(BASE, 'datos', 'iconos_sv.json')
    viejo = _json('datos', 'iconos_sv.json') or {}
    # 🔴 EL QUE NO CONTESTÓ CONSERVA EL DE AYER. Se reescribía sólo con los
    # que respondieron, así que un 429 de una invitación borraba ese ícono,
    # las cartas volvían al hash escrito a mano y, desde que el archivo
    # entra a la huella (`comun/huella_codigo.DIBUJOS`), costaba dos
    # redibujos enteros: uno al perderlo y otro al volver.
    nuevos = dict(viejo.get('iconos') or {}, **nuevos)
    if viejo.get('iconos') == nuevos:
        return
    import collections
    d = collections.OrderedDict()
    d['_leeme'] = ('El ícono de hoy de cada servidor, «guild/hash» como lo sirve '
                   'el CDN de Discord. Lo escribe bot/subir_web.py desde la '
                   'invitación pública de cada uno; lo leen las cartas por '
                   'comun/escudos.py. No se edita a mano.')
    d['iconos'] = dict(sorted(nuevos.items()))
    with io.open(p, 'w', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
    print('   🖼  datos/iconos_sv.json: %s' % ', '.join(
        sv for sv in sorted(nuevos) if (viejo.get('iconos') or {}).get(sv) != nuevos[sv]))


def _miembros(svs):
    """`{sv: {'miembros': n, 'icono': url}}` desde la invitación pública.

    🔑 EL LOGO TAMBIÉN, DE LA MISMA RESPUESTA. Dlx, 25/09/2026: *«para los
    íconos de los servidores intentá trackear los logos actuales»*. La
    invitación trae el hash del ícono de hoy, así que el logo del hub es
    el que el servidor tiene puesto en Discord —si lo cambia, la corrida
    siguiente lo toma— sin bajar ni guardar nada.

    🔑 POR LA INVITACION Y NO POR EL BOT. `GET /invites/<código>?
    with_counts=true` contesta para cualquier servidor con invitación
    pública —el bot no está en seis de los nueve— y no pide token.
    Medido el 25/09/2026: los nueve contestan y el guild de cada
    invitación coincide con el de `servidores.json`.

    ⚠️ REDONDEADO, a propósito. El número exacto se mueve con cada
    persona que entra o sale, y un payload que cambia en cada corrida
    gasta una escritura de KV por corrida —de las 1.000 del día— para
    decir «7.334» en vez de «7.300». Con cientos arriba de mil y decenas
    abajo, cambia cuando cambia de verdad.

    ⚠️ SI NO HAY RED, NO HAY NUMERO: la página dibuja el servidor sin él.
    *Sin dato no hay pieza.*
    """
    if _SIN_RED[0]:
        return {}
    import requests
    out = {}
    for sv, x in svs.items():
        cod = (x.get('invitacion') or '').rstrip('/').split('/')[-1]
        try:
            if cod:
                r = requests.get('https://discord.com/api/v10/invites/%s' % cod,
                                 params={'with_counts': 'true'}, timeout=15)
                j = r.json() if r.status_code == 200 else {}
            else:
                j = _guild_del_bot(x.get('guild_id'))
        except (OSError, ValueError):
            continue
        n = j.get('approximate_member_count')
        g = j.get('guild') or {}
        # la invitación tiene que llevar a ESE servidor: un link cambiado
        # a mano contaría la gente de otro
        if g.get('id') != x.get('guild_id'):
            continue
        d = {}
        if n:
            # 🔑 EXACTO. Dlx, 25/09/2026: «en el mundo poner números exactos».
            # Se redondeaba para no reescribir el lobby por cada persona que
            # entra o sale; cuesta ~1 escritura de KV por corrida con cambios,
            # dentro del presupuesto (ver `subir_datos.presupuesto()`).
            d['miembros'] = int(n)
        if g.get('icon'):
            # ⚠️ A 512, NO A 128: «los logotipos en todos los lugares en máxima calidad» (Dlx, 01/10/2026). El escenario
            # los dibuja a ~330 px y a 128 se veían borrosos. El Inicio pide 1024 donde los dibuja grandes (`liga.logo()`)
            d['icono'] = ('https://cdn.discordapp.com/icons/%s/%s.webp?size=512'
                          % (g['id'], g['icon']))
        if d:
            out[sv] = d
    return out


def _guild_del_bot(gid):
    """Lo mismo que trae una invitación, preguntándoselo al servidor con el bot.

    🔑 PARA EL SERVIDOR QUE TODAVÍA NO TIENE INVITACIÓN CARGADA. FFS LEAGUE
    entró el 28/09/2026 sin invitación pública (sin URL propia, y el bot no
    puede listar las suyas), y sin esto «Mundo» lo dibujaba sin logo ni
    gente. Si el bot no está en ese servidor, Discord contesta 403 y queda
    como antes: sin dato no hay pieza.
    """
    s = _discord() if gid else None
    if s is None:
        return {}
    r = s.get('https://discord.com/api/v10/guilds/%s' % gid, params={'with_counts': 'true'}, timeout=15)
    if r.status_code != 200:
        return {}
    g = r.json()
    return {'approximate_member_count': g.get('approximate_member_count'),
            'guild': {'id': g.get('id'), 'icon': g.get('icon')}}


def _paginas_socios():
    """🏠 Lo que el dueño de cada socio (o su equipo) escribió para su página desde su panel (Dlx, 11/11/2026: «Su
    página, a su gusto»): `{sv: {desc, ideal, redes, banner}}`, sólo lo publicado. Lo guarda el objeto (`socioPagina()` de
    bot/avisos.js) y es público, como la página. Sin red, `{}`: la página queda con lo de `datos/servidores.json`.
    Se pide una vez por corrida: lo usan los servidores del lobby y «Ideal para…»."""
    if _PAGINAS:
        return _PAGINAS[0]
    pags = {}
    try:
        import requests
        from alertar import WORKER
        r = requests.get(WORKER + '/avisos/socio-paginas', timeout=10)
        if r.status_code == 200:
            pags = (r.json() or {}).get('paginas') or {}
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ las páginas de los socios no llegaron (%s): van con lo de siempre' % str(e)[:60])
    _PAGINAS.append(pags)
    return pags


_PAGINAS = []
#: 🎯 lo más largo que puede ser «Ideal para…»: el mismo corte que `SOCIO_IDEAL` de bot/avisos.js
IDEAL_MAX = 80


def _ideales(pags, fuera=()):
    """🎯 «Ideal para…» de cada servidor (27/12/2026): `{sv: texto}`, lo que escribió su equipo. Sin texto no va, y un servidor
    de `fuera` (Tier 4) tampoco. Pura."""
    out = {}
    for sv, p in sorted((pags or {}).items()):
        t = ' '.join(str((p or {}).get('ideal') or '').split())[:IDEAL_MAX]
        if t and sv not in fuera:
            out[sv] = t
    return out


def _tiers_reglas():
    """🏅 `tiers.reglas()`, o nada si `bot/tiers.py` no se puede leer (sin dato no hay pieza)."""
    try:
        import tiers as _TI
        return _TI.reglas()
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ las reglas de los tiers no se leyeron (%s): la página no las muestra' % str(e)[:60])
        return None


# ── 🎮 «CÓMO SE JUEGA ACÁ» (el plan de los tiers, Dlx 19/11/2026: «dale», para todos): en la página de cada servidor, lo
# que un nuevo necesita saber antes de anotarse, sacado de SUS anuncios de la temporada (nada se escribe a mano): qué
# modalidad juega, cuántos cupos suele dar, cómo se anota la gente y con cuánta anticipación anuncia. El día y la hora
# fuerte ya los dibuja la página («Cuándo juega», en la hora de quien mira), así que acá no van.
#: anuncios que tiene que haber para decir algo: con uno solo, «suele» sería inventar
COMO_MIN = 3


def _modalidad(m):
    """«1VS1 30 segundos» → «1v1»; «PANDILLAS» → «Pandillas». '' si no se entiende."""
    t = ''.join(c for c in unicodedata.normalize('NFKD', str(m or '')) if not unicodedata.combining(c)).lower()
    x = re.search(r'(\d)\s*v\s*s?\s*(\d)', t)
    if x:
        return '%sv%s' % (x.group(1), x.group(2))
    for k, n in (('pandilla', 'Pandillas'), ('triple', 'Triples'), ('trio', 'Triples'), ('cuarteto', '4 por batalla'),
                 ('equipo', 'Por equipos'), ('5 vidas', '5 vidas'), ('cinco vidas', '5 vidas'), ('libre', 'Libre')):
        if k in t:
            return n
    return ''


def _cupos_num(x):
    """Los cupos de un anuncio como número (el tope de «8-12»), o `None`. Sin texto raro: entre 2 y 128."""
    v = x.get('cupo_total')
    if isinstance(v, int) and 2 <= v <= 128:
        return v
    ns = [int(n) for n in re.findall(r'\d{1,3}', str(x.get('cupos_texto') or ''))]
    ns = [n for n in ns if 2 <= n <= 128]
    return ns[-1] if ns else None


def _charla(chats, dias=14, tope=4):
    """⭐ Con quién conversa cada uno (21/11/2026, Dlx: que los sugeridos para seguir salgan de «las personas con las que X
    conversa… a través del reconocimiento de chat que hace el bot cada día»). De `responde` de la lectura diaria del chat
    (`bot/chats.py`: «a>b», cuántas veces a le contestó a b; sólo claves y números, nunca el texto), los últimos `dias`
    días, en los dos sentidos: `{clave: [las `tope` con las que más habló]}`. Sólo SUGIERE: seguir es de cada uno."""
    ds = sorted((chats or {}).get('dias') or {})[-dias:]
    par = {}
    for d in ds:
        for x in ((chats['dias'][d] or {}).values()):
            for ab, n in ((x or {}).get('responde') or {}).items():
                a, _, b = str(ab).partition('>')
                if a and b and a != b:
                    par[(a, b)] = par.get((a, b), 0) + int(n or 0)
                    par[(b, a)] = par.get((b, a), 0) + int(n or 0)
    de = {}
    for (a, b), n in par.items():
        de.setdefault(a, []).append((n, b))
    return {a: [b for n, b in sorted(xs, key=lambda t: (-t[0], t[1]))[:tope]] for a, xs in de.items()}


def como_se_juega(anuncios, inscripciones, svs_cfg, momento, leer):
    """`{sigla: {mod: [[modalidad, n], …], cup: n, ins: {canal, link}, ant: horas, n: anuncios}}`. Pura: `momento(x)`
    da el arranque en ISO UTC y `leer(iso)` el instante. Sin `COMO_MIN` anuncios, ese servidor no va."""
    por = defaultdict(list)
    for x in anuncios or []:
        if isinstance(x, dict) and x.get('servidor'):
            por[x['servidor']].append(x)
    canales = defaultdict(Counter)
    for i in inscripciones or []:
        if isinstance(i, dict) and i.get('servidor') and i.get('canal'):
            canales[i['servidor']][str(i['canal'])] += 1
    out = {}
    for sv, xs in por.items():
        if len(xs) < COMO_MIN:
            continue
        o = {'n': len(xs)}
        mods = Counter(m for m in (_modalidad(x.get('modalidad')) for x in xs) if m)
        if sum(mods.values()) >= COMO_MIN:
            o['mod'] = [[m, c] for m, c in mods.most_common(2)]
        cups = sorted(c for c in (_cupos_num(x) for x in xs) if c)
        if len(cups) >= COMO_MIN:
            o['cup'] = cups[len(cups) // 2]
        ant = []
        for x in xs:
            ini, pub = momento(x), leer(x.get('cuando'))
            t0 = leer(ini) if ini else None
            if t0 and pub:
                h = (t0 - pub).total_seconds() / 3600
                if 0 <= h <= 24 * 14:
                    ant.append(h)
        if len(ant) >= COMO_MIN:
            ant.sort()
            o['ant'] = round(ant[len(ant) // 2], 1)
        ops = [i for i in ((svs_cfg.get(sv) or {}).get('invitaciones_inscripcion') or []) if i.get('codigo')]
        ins = {}
        if canales.get(sv):
            ins['canal'] = canales[sv].most_common(1)[0][0][:40]
        if ops:
            ins['link'] = 'https://discord.gg/' + ops[0]['codigo']
        if ins:
            o['ins'] = ins
        if len(o) > 1:
            out[sv] = o
    return out


def icono_cdn(sv, tam=256, iconos=None):
    """🧭 La URL del ícono de hoy de `sv` en Discord, de `datos/iconos_sv.json` (lo escribe el ciclo solo, ver
    `_guardar_iconos()`), o `''`. Es el logo de un servidor que entró con /setup: el ciclo no puede guardarle uno en
    `comun/logos_color/` (sólo commitea `datos/`), y éste ya lo tiene desde su primera vuelta."""
    ico = (iconos if iconos is not None else ((_json('datos', 'iconos_sv.json') or {}).get('iconos') or {})).get(sv) or ''
    if not re.match(r'^\d{15,22}/(a_)?[0-9a-f]{32}$', str(ico)):
        return ''
    return 'https://cdn.discordapp.com/icons/%s.png?size=%d' % (ico, tam)


def _rec4():
    """🚪 Los servidores en Tier 4 (`tiers.reconocidos()`, 26/12/2026); vacío si no se puede leer."""
    try:
        import tiers as TI
        return TI.reconocidos()
    except Exception:                                    # noqa: BLE001
        return set()


def _tambien():
    """🚪 «También los conocemos»: los servidores en Tier 4, `[{sv, sigla, nombre, logo}]` en orden de nombre. Ni tier, ni
    invitación, ni redes: la página muestra el logo y el nombre, nada más."""
    svs = (_json('datos', 'servidores.json') or {}).get('servidores') or {}
    out = []
    for sv in _rec4():
        x = svs.get(sv) or {}
        a = {'sv': sv, 'sigla': x.get('sigla') or sv, 'nombre': x.get('nombre') or sv}
        if os.path.exists(os.path.join(SCR, 'paginas', 'logos', sv.lower() + '.webp')):
            a['logo'] = 'logos/%s.webp' % sv.lower()
        elif icono_cdn(sv):
            a['logo'] = icono_cdn(sv)
        out.append(a)
    return sorted(out, key=lambda a: a['nombre'].lower())


def _servidores(gente):
    """Los servidores confirmados de la Liga, con su gente en la T1.

    🔴 ERAN SOLO LOS QUE TENÍAN GENTE EN EL RANKING, y con la T1 entera en
    FFA la vista «Mundo» mostraba un solo servidor. Dlx, 25/09/2026:
    *«deberías agregar DRA, Snake Rap también, pero con sus nombres
    completos e incluso sus logos y cantidad de miembros»*. La Liga es
    justamente eso —*«unimos los rankings de los mejores servidores»*—,
    así que van los nueve de `datos/servidores.json`, con o sin raperos.

    ⚠️ LOS FILTROS DEL RANKING NO CAMBIAN: `pintaChips()` ya ofrece sólo
    los servidores con gente (`s.n`), así que no aparecen chips que no
    filtran nada.

    ⚠️ EL COLOR SALE DE `datos/colores_sv_marca.json`, que es donde ya
    vive — *«manda el logo»*, dice su propia nota. Escribir los nueve en
    el CSS de la página sería el mismo error que el rango en cinco
    lugares, con nueve en vez de ocho. Y el logo, de
    `bot/paginas/logos/` (lo arma `herramientas/logos_web.py`).
    """
    col = (_json('datos', 'colores_sv_marca.json') or {}).get('usar') or {}
    # ⭐ las estrellas del Interserver de cada servidor (`datos/estrellas.json`, las que dibuja su carta): las lee el efecto
    # «Campeón del Interserver» de la Tienda (28/11/2026). Van siempre, también el 0: «todavía no tiene» es un dato
    est = (_json('datos', 'estrellas.json') or {}).get('estrellas_por_servidor') or {}
    # 🔴 SOLO LOS CONFIRMADOS. Dlx, 25/09/2026, a los minutos de pedir los
    # nueve: *«los únicos servidores confirmados son Snake Rap, Discord Rap
    # y FFA... los demás no están confirmados todavía»*. La marca vive en
    # `datos/servidores.json` (`"confirmado": true`) y no acá: el día que se
    # confirme otro, se cambia ahí y la página lo toma sola.
    svs = {k: v for k, v in ((_json('datos', 'servidores.json') or {})
                             .get('servidores') or {}).items() if v.get('confirmado')}
    # 🎛️ y sin los que tienen apagada su página en el Dashboard (`bot/tiers.py`, beneficio `pagina`, 20/10/2026)
    try:
        import tiers as _TI
        for sv in _TI.sin('pagina'):
            svs.pop(sv, None)
    except Exception:                                    # noqa: BLE001
        pass
    acc = {}
    for p in gente:
        sv = (p.get('sv') or '').upper()
        if not sv:
            continue
        a = acc.setdefault(sv, {'sv': sv, 'n': 0, 'no': 0, 'pts': 0, 'ev': 0})
        a['n'] += 1
        # 🔢 `no`, LOS QUE TIENEN NÚMERO (18/11/2026): el «de N» y el «top %» del servidor dividían por `n`, que cuenta
        # también a los fuera de concurso (FFA: 403 contra 172 con número), o por las filas que viajan en la tabla. La
        # misma regla que `n_oficiales`: no fc. `n` no se toca: es «cuánta gente tiene»
        a['no'] += 0 if p.get('fc') else 1
        a['pts'] += p.get('pts') or 0
    # 🔢 LOS EVENTOS DE SU LLAVE, NO LOS DE SU GENTE: sumar el `ev` de cada persona le daba 2.178 a FFA, con 204 en toda la
    # Liga. Es la misma trampa que `n_eventos` más arriba (auditoría del 25/09/2026)
    for x in (_json('datos', 'llaves_t1.json') or {}).values():
        sv = (x.get('sv') or '').upper() if isinstance(x, dict) else ''
        if sv:
            acc.setdefault(sv, {'sv': sv, 'n': 0, 'no': 0, 'pts': 0, 'ev': 0})['ev'] += 1
    miembros = _miembros(svs)
    _guardar_iconos(miembros)
    pags = _paginas_socios()
    logos = os.path.join(SCR, 'paginas', 'logos')
    # 🏅 los tiers: si `bot/tiers.py` no se puede leer, la página no dice nada (sin dato no hay pieza)
    nivel, sin_t, sin_c, min_solo = {}, set(), set(), 0
    try:
        import tiers as _TI
        _niv = _json('datos', 'niveles.json') or {}
        nivel = {k: v for k, v in (_niv.get('niveles') or {}).items() if v in _TI.DE_LA_LIGA}
        sin_t, sin_c, min_solo = _TI.sin('suma', _niv), _TI.sin('competitivo', _niv), _TI.MIN_SOLO_TEMPORADA
    except Exception:                                    # noqa: BLE001
        pass
    out = []
    # 🚪 uno en Tier 4 sale de acá, salvo que tenga gente o eventos de esta temporada: lo jugado sigue con su nombre, su
    # color y su logo, y nada más (sin tier, sin redes, sin invitación). La página cuenta socios por `tier`
    rec4 = _rec4()
    _todos = ((_json('datos', 'servidores.json') or {}).get('servidores') or {}) if rec4 else {}
    for sv in list(svs) + [s for s in acc if s not in svs]:
        a = acc.get(sv) or {'sv': sv, 'n': 0, 'no': 0, 'pts': 0, 'ev': 0}
        x = svs.get(sv) or {}
        if sv in rec4:
            x = {k: (_todos.get(sv) or {}).get(k) for k in ('nombre', 'sigla')}
        a['color'] = col.get(sv, '#7E8B89')
        a['est'] = int(est.get(sv) or 0)
        a['nombre'] = x.get('nombre') or sv
        # 🔤 la sigla que se LEE (SNK, URB: Dlx, 03/10/2026); el código sigue siendo la clave
        a['sigla'] = x.get('sigla') or sv
        a['invita'] = x.get('invitacion') or ''
        # 🔑 LA ETIQUETA Y LAS REDES. Dlx, 25/09/2026: «generar tags para los
        # servidores… FFA COMUNIDAD, Snake Rap TALENTOS, DRA ENTRENAMIENTO».
        if x.get('tag'):
            a['tag'] = x['tag']
        if x.get('redes'):
            a['redes'] = x['redes']
        # 🏠 lo que escribió su equipo desde el panel gana: el texto, las redes y el banner (`_paginas_socios()`)
        pg = pags.get(sv) or {}
        if pg.get('desc'):
            a['desc'] = str(pg['desc'])[:280]
        if pg.get('redes'):
            a['redes'] = [[str(r), str(u)] for r, u in pg['redes']][:8]
        if str(pg.get('banner') or '').startswith('https://'):
            a['banner'] = pg['banner']
        # 🔑 LOS PUNTOS DE ASCENSO DE CADA RANGO, en SU servidor (Snake Rap,
        # 27/09/2026). Son de su ranking, no de la Liga: la página los muestra
        # junto al rango del evento y no suman en ningún lado.
        if (x.get('rangos') or {}).get('puntos'):
            a['rangos'] = x['rangos']['puntos']
        # ⚠️ EL DE DISCORD PRIMERO y el guardado de respaldo: sin red, o si
        # el servidor saca su ícono, la página sigue teniendo uno.
        if (miembros.get(sv) or {}).get('icono'):
            a['logo'] = miembros[sv]['icono']
        elif os.path.exists(os.path.join(logos, sv.lower() + '.webp')):
            a['logo'] = 'logos/%s.webp' % sv.lower()
        # 🧭 Y SI NO HAY NINGUNO GUARDADO, EL ÍCONO DE HOY (`datos/iconos_sv.json`, que el ciclo escribe solo): un
        # servidor que entró con /setup no tiene logo en el repo —el ciclo sólo commitea `datos/`— y sin red la
        # invitación no contesta. DW (21/11/2026) dejó este chequeo en rojo por eso. Ver `icono_cdn()`
        elif icono_cdn(sv):
            a['logo'] = icono_cdn(sv)
        if (miembros.get(sv) or {}).get('miembros'):
            a['miembros'] = miembros[sv]['miembros']
        # 🏅 SU TIER Y QUÉ LE CUENTA (Dlx, 13/11/2026: «en socios especificar qué TIER son cada socio… si cuentan puntos
        # para el ranking de temporada y qué sv dan puntos para el ranking competitivo»). De `datos/niveles.json`, lo
        # mismo que leen el lector de llaves y el Score (`tiers.sin()`): `cu.t` suma a la Temporada, `cu.c` cuenta para
        # el Competitivo y los duelos, y `cu.min` los participantes que pide cuando suma sólo a la Temporada
        if sv in nivel:
            a['tier'] = nivel[sv]
            a['cu'] = {'t': int(sv not in sin_t), 'c': int(sv not in sin_c)}
            if a['cu']['t'] and not a['cu']['c'] and min_solo:
                a['cu']['min'] = min_solo
        out.append(a)
    # primero los que tienen gente en la T1, por puntos; después, por tamaño
    return sorted(out, key=lambda a: (-a['pts'], -a.get('miembros', 0), a['sv']))


# 🚫 LOS QUE NO CUENTAN COMO PAÍSES DE LA LIGA (Dlx, 22/09/2026: «Emiratos y Brasil no deberían existir, no se les toma
# en cuenta»; y otra vez el 21/11/2026, «sácalo», cuando la página seguía contando a Brasil en «#11 de 22»). Se van de la
# tabla de países y de su total; la persona conserva su país y sus cartas, como decidió el 22/09
NO_CUENTAN = frozenset({'br', 'ae'})


def _paises(gente):
    """Lo mismo por país, ordenado por PUNTOS.

    🔴 NO POR CUANTA GENTE. La sección dice *«de dónde es la Liga, por
    puntos de su gente»* y ordenaba por cabezas: Noruega, con **1 rapero
    y 5.250 puntos**, quedaba décima debajo de Ecuador, con 2 y 2.083. El
    título prometía una cosa y la lista mostraba otra —y la que estaba mal
    era la lista, porque `Ranking Mundial` del Sheet también ordena por
    puntos.
    """
    acc = {}
    for p in gente:
        cc = (p.get('cc') or '').lower()
        if not cc or cc in NO_CUENTAN:
            continue
        a = acc.setdefault(cc, {'cc': cc, 'n': 0, 'no': 0, 'pts': 0})
        a['n'] += 1
        # 🔢 `no`, los que tienen número (18/11/2026), como en `_servidores()`: Argentina tiene 174 y 60 con número
        a['no'] += 0 if p.get('fc') else 1
        a['pts'] += p.get('pts') or 0
    return sorted(acc.values(), key=lambda a: (-a['pts'], -a['n']))


def _duelos(tope=10):
    """Quién gana más 1v1. Sale del pool competitivo, que ya lo trae.

    ⚠️ SOLO LOS QUE TIENEN DUELOS DE VERDAD. `duel_real` distingue al que
    peleó 0 del que no tiene el dato cargado, y son cosas distintas: un
    `0/0` en la tabla se lee como «perdió todo» cuando en realidad nadie
    le anotó una batalla.

    ⚠️ Y SE ORDENA POR GANADOS, NO POR Win%. Es la misma regla que ya
    tiene `rankings.tabla_duelos()`: un 1/1 da 100 % y no dice nada.
    """
    comp = _json('datos', 'competitivo_pool.json') or []
    # 🔑 fuera de concurso: siguen en la tabla, sin número (ver `armar()`)
    es = _miembro()
    con = [dict({'n': p.get('raw'), 'k': _clave(p), 'cc': p.get('cc') or '',
                 'sv': p.get('sv') or '',
                 'g': p.get('duel_v') or 0, 't': p.get('duel_t') or 0,
                 'wr': p.get('wr') or ''}, **({'fc': 1} if not es(p.get('raw')) else {}))
           for p in comp if p.get('duel_real') and (p.get('duel_t') or 0)]
    con.sort(key=lambda x: (-x['g'], -x['t'], x['n'] or ''))
    return con[:tope]


def _rachas(gente, tope=8):
    """Quién viene encadenando eventos AHORA: `racha_act` del pool.

    🔴 ERA LA MÁXIMA, y la sección dice «vienen encadenando»: alguien con
    una racha de 5 en la primera semana y cero desde entonces aparecía
    arriba de todo (auditoría del 25/09/2026). La máxima sigue en «Racha
    más larga», que es lo que ese récord dice.

    🔴 SE DESCARTA LA RACHA MAYOR QUE LOS EVENTOS, PORQUE ES IMPOSIBLE.
    Medido el 23/09/2026: **3 de 54** —Masino y Hassan con racha 3 y UN
    evento, Colesito con 2 y uno—. La columna `🔥` del Sheet guarda
    `actual/máxima` y ahí está contando otra cosa (probablemente batallas
    seguidas dentro de una llave, no eventos seguidos).

    ⚠️ NO SE "ARREGLA" EL NUMERO, SE SACA LA FILA. Inventar un tope
    —`min(racha, ev)`— daría un valor plausible y falso, que es justo lo
    que este repo persigue. Que la persona no aparezca en la tabla se
    nota; que aparezca con un número corregido a mano, no.
    """
    con = [dict({'n': p.get('raw'), 'k': _clave(p), 'cc': p.get('cc') or '',
                 'r': p.get('racha_act') or 0, 'ev': p.get('ev') or 0},
                **({'fc': 1} if p.get('fc') else {}))
           for p in gente
           if 0 < (p.get('racha_act') or 0) <= (p.get('ev') or 0)]
    con.sort(key=lambda x: (-x['r'], -x['ev']))
    return con[:tope]


#: 🏷️ la KV de los TAGs de cada uno (`/api/tags`), aparte del lobby
CLAVE_TAGS = 'web:tags'
#: 📈 la KV de las semanas de cada uno (`/api/semanas`), aparte del lobby
CLAVE_SEMANAS = 'web:semanas'
#: 🏆 las competencias de la semana (`bot/competencias.py`), aparte del lobby: las pide la página (Competencias y el Inicio)
CLAVE_COMPETENCIAS = 'web:competencias'
#: 🛡️ de qué servidor es cada llave, `{n: SV}`: lo mira el Worker para el staff de cada servidor (`llavesSv()`)
CLAVE_LLAVES_SV = 'llaves_sv'


def llaves_sv():
    """🛡️ `{número de evento: SV}` de las llaves de la temporada (`datos/llaves_t1.json`), para que el staff de un servidor
    corrija sólo las suyas (Dlx, 16/11/2026). `{}` si no hay llaves."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'llaves_t1.json'), encoding='utf-8') as f:
            ll = json.load(f) or {}
    except (OSError, ValueError):
        return {}
    return {str(n): str(x.get('sv') or '') for n, x in sorted(ll.items(), key=lambda y: int(y[0]) if str(y[0]).isdigit() else 0)
            if str(n).isdigit() and isinstance(x, dict) and x.get('sv')}


def _competencias_web(pool=None):
    """🏆 `datos/competencias.json` para la página, con la clave de perfil de cada uno en vez del nombre normalizado
    (así la página marca «tú» y abre perfiles). Lo de quien no está en el pool queda con su nombre. `None` sin datos.

    Cada cruce viaja como `[a, b, ganador, cómo, prob de a, extra]`: `extra` es el número del evento si fue real, o el
    jurado sorteado si fue simulado (`[[jurado, 'a'|'b']]`, ver `competencias.jurado_sim()`). Los jurados van por su
    clave de perfil si la tienen y si no por su Discord ID, con su nombre en `jur`."""
    c = _json('datos', 'competencias.json')
    if not c:
        return None
    _sh = os.path.join(BASE, 'sheet')
    if _sh not in sys.path:
        sys.path.append(_sh)
    import construir_padron as _PAD
    pool = pool if pool is not None else (_json('datos', 'temporada_pool.json') or [])
    kde = {_PAD.norm(p.get('raw') or ''): _clave(p) for p in pool if p.get('raw')}
    K = lambda x: kde.get(x, x) if x else ''             # noqa: E731
    # ⚖️ el jurado, de su Discord ID a su perfil (si compite) por el padrón
    jk = {}
    for x in _json('datos', 'padron.json') or []:
        did, raw = str(x.get('discord_id') or ''), x.get('raw') or ''
        if did and raw:
            jk[did] = kde.get(_PAD.norm(raw)) or _clave({'raw': raw, 'cc': (_banderas(x.get('full') or '') or [''])[0]})
    JK = lambda q: jk.get(q, q)                          # noqa: E731
    nombres = {K(k): v for k, v in (c.get('nombres') or {}).items()}

    def par(m):
        if not m:
            return None
        ex = m.get('ev') or ([[JK(q), v] for q, v in m['j']] if m.get('j') else 0)
        out = [K(m['a']), K(m['b']), K(m.get('g')), m.get('como') or '', m.get('p') or 0, ex]
        # 🎭 la séptima columna sólo si fue a réplica: son las menos
        return out + [1] if m.get('rep') else out

    def t(xs):
        return [[K(x[0])] + list(x[1:]) for x in xs or []]

    def llave(r):
        return {'id': r.get('id', ''), 'campeon': K(r.get('campeon')), 'gente': [K(k) for k in r.get('gente') or []],
                'r': [{'r': x['r'], 'hasta': x.get('hasta'),
                'p': [par(m) for m in x['partidos']]} for x in r.get('rondas') or []]}

    def mini(x):
        o = {'id': x['id'], 'ic': x['ic'], 'nombre': x['nombre']}
        if x['id'] in ('derbi', 'paises'):
            o.update(svs=x['svs'], score=x['score'], p=[par(m) for m in x['partidos']])
        elif x['id'] == 'meta':
            o.update(n=x['n'], objetivo=x['objetivo'])
        elif x['id'] == 'supercopa':
            o.update(p=par(x['partido']))
        elif x['id'] in ('duos', 'pandillas'):
            o.update(t=[[[K(k) for k in g], pts] for g, pts in x['tabla']], n=x['n'])
        elif x['id'] == 'rey':
            o.update(rey=K(x['rey']), defensas=x['defensas'], reyes=[K(k) for k in x['reyes']])
        elif x['id'] == 'revancha':
            o.update(hechas=[[K(a), K(b)] for a, b in x['hechas']], pendientes=x['pendientes'])
        elif x['id'] in ('racha', 'maraton', 'trotamundos', 'podios', 'jurado'):
            o.update(t=t(x['tabla']))
        elif x['id'] == 'batacazo':
            o.update(t=[[K(a), K(b), p, n] for a, b, p, n in x['tabla']])
        elif x['id'] == 'novatos':
            o.update(llave(x))
        return o

    L = c.get('ligas') or {}
    E = L.get('liga_elite')
    jur = {}
    for q, f in (c.get('jurados') or {}).items():
        jur[JK(q)] = {'n': f.get('n') or '', 'v': f.get('votos') or 0, 'co': f.get('coincide'), 'fa': f.get('favorito'),
                      'pr': f.get('propio'), 'mas': f.get('mas'), 'menos': f.get('menos'), 'nota': f.get('nota')}
    return {
        'sem': c.get('sem'), 'ini': c.get('ini'), 'fin': c.get('fin'), 'dia': c.get('dia'), 'activos': c.get('activos'),
        'copa': [dict(llave(g), div=g.get('div', 5)) for g in c.get('copa') or []],
        'entran': [K(k) for k in c.get('entran') or []],
        'est': {K(k): v for k, v in (c.get('estados') or {}).items()},
        'ligas': {'temp': L.get('temp'), 'desde': L.get('desde'), 'hasta': L.get('hasta'), 'jornada': L.get('jornada'),
                  'cierres': L.get('cierres') or [],
                  'g': [{'id': g['id'], 'nv': g['nivel'], 't': t(g['tabla']),
                         'j': [{'n': j['n'], 'fin': j['fin'], 'p': [par(m) for m in j['partidos']]} for j in g['jornadas']]}
                        for g in L.get('grupos') or []],
                  'e': {'t': t(E['tabla']), 'j': [{'n': j['n'], 'fin': j['fin'], 'p': [par(m) for m in j['partidos']]}
                                                   for j in E['jornadas']]} if E else None},
        'rapid': [llave(r) for r in c.get('rapid') or []],
        'mini': [mini(x) for x in c.get('mini') or []],
        'pronto': c.get('pronto') or [],
        'proxima': c.get('proxima') or [],
        'equipo': t(c.get('equipo')),
        'jur': jur,
        # 💰 los premios (Dlx, 27/10/2026): cuánto paga cada cosa, y quién cobró en el último cierre (el libro entero se
        # queda en el repo: va al objeto por `precios.py`, no a la página)
        'premios': _premios_web(c, K),
        'n': nombres,
    }


def _premios_web(c, K):
    """💰 `{m: montos, u: [[clave, monto, motivo], …]}`: lo que paga cada competencia y quiénes cobraron en el cierre más
    reciente (la semana o la temporada de ligas que terminó última). `None` sin montos."""
    if not c.get('montos'):
        return None
    lib = c.get('premios') or {}
    ult = max((x[3] for x in lib.values()), default=0)
    u = sorted(([K(x[0]), x[1], x[2]] for x in lib.values() if x[3] == ult), key=lambda x: (-x[1], x[2], x[0]))
    return {'m': c['montos'], 'u': u[:40]}


def _semanas_de(gente):
    '''📈 `{lunes: [...], g: {clave: [puntos de cada semana...]}}`, o `None`: la tendencia del Ranking (Dlx, 19/10/2026,
    «me gustan todas» a «Sparkline» de 21st). Cuánto sumó cada uno en cada semana de la temporada, de las fotos de cada
    lunes (`datos/semanas.json`, bot/semanas.py) y la de ahora: la primera barra es la semana del arranque (la foto del
    primer lunes trae lo acumulado hasta ahí), la última es esta semana hasta hoy. Las fotos van por NOMBRE; la clave
    sale de `gente`. Sólo quien sumó algo. Nunca frena el lobby.'''
    try:
        import datetime as _dt
        d = _json('datos', 'semanas.json') or {}
        fotos = d.get('fotos') or {}
        ult = d.get('ultima') or {}
        lunes = sorted(k for k in fotos if isinstance(fotos[k], dict))
        if not lunes or not isinstance(ult.get('foto'), dict):
            return None
        cortes = [fotos[k] for k in lunes] + [ult['foto']]
        primero = (_dt.date.fromisoformat(lunes[0]) - _dt.timedelta(days=7)).isoformat()
        etiquetas = [primero] + lunes
        g = {}
        for p in gente:
            n, k = p.get('raw'), _clave(p)
            if not n or not k or k in g:
                continue
            pts = [int((c.get(n) or [0, 0])[1] or 0) for c in cortes]
            dif = [max(0, b - a) for a, b in zip([0] + pts[:-1], pts)]
            if any(dif):
                g[k] = dif
        return {'lunes': etiquetas, 'g': g} if g else None
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ las semanas de cada uno no entran: %s' % str(e)[:120])
        return None


_TAGS = {}


def _los_tags():
    """Los TAGs de todos, medidos una sola vez: `{clave: [lugar, lugar, lugar, lugar]}`, y sus textos en `_TAGS['textos']`."""
    if 'de' not in _TAGS:
        import catalogo_tags as _CAT
        _TAGS['textos'] = {}
        _TAGS['de'] = {}                                 # si revienta, no se vuelve a intentar con cada uno
        _TAGS['de'] = _CAT.de_cada_uno(_TAGS['textos'])
    return _TAGS['de']


def _tags_de():
    """🏷️ `{clave: [temporada, competitivo, servidor, país]}` (el lugar de cada TAG en el catálogo), o `None`. Nunca
    frena el lobby."""
    try:
        import catalogo_tags as _CAT
        return _CAT.para_web(_los_tags()) or None
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ los TAGs de cada uno no entran al lobby: %s' % str(e)[:120])
        return None


def _crews_tiers():
    """🏆 Lo de `bot/crews_tiers.para_web()`, o `None` si todavía no hay. Nunca frena el lobby."""
    try:
        import crews_tiers as _CT
        est = _json('datos', 'crews_tiers.json') or {}
        return _CT.para_web(est, _json('datos', 'crews_vivas.json') or {}) if est else None
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ los tiers de las crews no entran al lobby: %s' % str(e)[:120])
        return None


def _crews():
    """Las crews con su gente y sus puntos.

    🔴 LA IDENTIDAD SALE DE `comun/crews.py`, NO DEL POOL. Es una regla de
    `CLAUDE.md`: el pool trae `crew` y `pos_crew` **viejos** —de un dict
    de 13 personas de antes de que Dlx pasara la lista de 48—, y las
    cuatro cartas ya sacan las dos cosas del módulo. Leer la identidad de
    un lado y el número del otro es exactamente el caso de Bloody, que
    figuraba 5/9 cuando era 2/9.

    ⚠️ EL UMBRAL DE 3 VALE IGUAL QUE PARA PAIS Y SERVIDOR: ser «1 de 1»
    no dice nada. Una crew con una persona no es una crew en una tabla.

    🔑 PERO SE VEN TODAS LAS QUE TIENEN ALGUIEN EN LA TEMPORADA (`rk: 0`
    las de menos de 3). Dlx, 25/09/2026: *«agregar Knowledge Sombrío a las
    crews también»* — y con el umbral no aparecía nunca: de sus siete sólo
    Zignos juega la T1. El PUESTO sigue pidiendo 3 (el top 5 filtra por
    `rk`); lo que cambió es que la crew exista en la página.
    """
    try:
        from comun.crews import DE_CADA_UNO, norm
    except Exception:                                    # noqa: BLE001
        return []
    nombres = (_json('datos', 'crews.json') or {}).get('_nombres') or {}
    logos = os.path.join(SCR, 'paginas', 'logos', 'crews')
    pool = _json('datos', 'temporada_pool.json') or []
    # 👥 LAS CREWS DE LA GENTE (19/10/2026): cómo se suman los puntos lo elige Dlx en el Dashboard —todos, los N mejores
    # o los representantes que eligió el líder— y viaja en lo público del objeto (`bot/crews_vivas.py`)
    vivas = _json('datos', 'crews_vivas.json') or {}
    rk_cfg = vivas.get('ranking') or {'modo': 'todos', 'n': 5}
    reps_de = {c.get('id'): c.get('reps') or [] for c in vivas.get('crews') or []}
    # 🖼️ el logo que subió el líder (19/10/2026): de R2, con su URL entera; si no hay, el del repo (`logos/crews/`)
    logo_de = {c.get('id'): c.get('logo') for c in vivas.get('crews') or [] if str(c.get('logo') or '').startswith(('https://', 'esc:'))}
    # 🔤 y su sigla (13/11/2026): la tira de historias la muestra en vez del nombre, que no entra en el círculo
    sigla_de = {c.get('id'): c.get('sigla') for c in vivas.get('crews') or [] if c.get('sigla')}
    # 🏆 y su tier (`bot/crews_tiers.py`): Bronce si todavía no tiene
    tier_de = (_json('datos', 'crews_tiers.json') or {}).get('tier') or {}
    from comun.claves import clave as _ck
    acc = {}
    for p in pool:
        c = DE_CADA_UNO.get(norm(p.get('raw')))
        if not c:
            continue
        a = acc.setdefault(c, {'crew': nombres.get(c, c), 'clave': c, 'n': 0, 'pts': 0, 'por': {},
                               'mejor': '', 'mejor_pos': 10 ** 9, 'gente': []})
        a['n'] += 1
        a['por'][_ck(p.get('raw') or '')] = p.get('pts') or 0
        a['gente'].append(p.get('raw'))
        if (p.get('pos') or 10 ** 9) < a['mejor_pos']:
            a['mejor_pos'] = p.get('pos') or 10 ** 9
            a['mejor'] = p.get('raw')
    import crews_vivas as _CV
    fuera = list(acc.values())
    for a in fuera:
        a['pts'] = int(round(_CV.puntos(a.pop('por'), rk_cfg.get('modo'), int(rk_cfg.get('n') or 5), reps_de.get(a['clave']))))
        a.pop('mejor_pos', None)
        a['rk'] = 1 if a['n'] >= 3 else 0
        a['tier'] = int(tier_de.get(a['clave'], 0) or 0)
        if sigla_de.get(a['clave']):
            a['sigla'] = sigla_de[a['clave']]
        if logo_de.get(a['clave']):
            a['logo'] = logo_de[a['clave']]
        elif os.path.exists(os.path.join(logos, a['clave'] + '.webp')):
            a['logo'] = 'logos/crews/%s.webp' % a['clave']
    return sorted(fuera, key=lambda a: (-a['rk'], -a['pts'], -a['n']))


def _IN():
    import insignias as _I
    return _I


def _mis():
    """🎯 Las misiones de la semana (`bot/misiones.py`), o `None` si todavía no hay. Nunca frena el lobby."""
    try:
        import misiones as _M
        return _M.para_web(_M.leer())
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ las misiones no entran al lobby: %s' % str(e)[:120])
        return None


def _agenda():
    """📅 `{sv: [[organizador, eventos], …]}`: los tres que más organizan en cada servidor esta temporada, por el
    «Organiza:» del anuncio o, sin él, por quien lo publicó. Nunca frena el lobby."""
    try:
        from collections import Counter
        from comun import temporada as _T
        desde = str(getattr(_T, 'INICIO', '') or '')[:10]
        an = (_json('datos', 'anuncios.json') or {}).get('anuncios') or []
        por = {}
        for x in an:
            if desde and str(x.get('cuando') or '') < desde:
                continue
            # 👥 de a uno (14/10/2026): «FLENNZS + LEWITO + AX» son tres, cada uno con su evento
            for o in (_os(x).get('os') or [x.get('organizador') or x.get('autor') or '']):
                o = re.sub(r'^\d+\s*\|\s*', '', _org(o))
                # 🔤 QUIÉN ES, CON EL RECONOCIMIENTO DE NOMBRES DE TODO EL SISTEMA (18/10/2026, `bot/nombres.py`): «LA NOCHE
                # NUNCA PERDONA» es Drexx, «John pork» es Adriagner, «gxbrrlaljndrr» es GP; si no es nadie de la Lista, el
                # nombre limpio. Y una mención rota («<@1130…738> ORGANIZADOR») se busca por la cuenta; si no está, afuera
                try:
                    import nombres as NB
                    roto = re.search(r'\d{15,}|[<>]|ORGANIZ', o, re.I)
                    did = (re.search(r'\d{15,22}', o) or [''])[0] if roto else ''
                    o = NB.reconocer().quien('' if roto else o, did)[0] or ('' if roto else NB.limpio(o))
                except Exception:                        # noqa: BLE001
                    pass
                if o and x.get('servidor'):
                    por.setdefault(x['servidor'], Counter())[o] += 1
        return {sv: [[o, n] for o, n in c.most_common(3)] for sv, c in por.items()} or None
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ la agenda no entra al lobby: %s' % str(e)[:120])
        return None


def _ligas(claves=None):
    """🏟️ Las ligas de los servidores (`bot/ligas.py`): `(lo del lobby, el detalle)`, o `(None, None)`. Nunca frena el
    lobby. `claves`: nombre de la Lista → clave de su perfil, para que cada nombre lleve al suyo (también el staff que
    no está en la tabla). El detalle —las fechas y el flyer entero— va a `ligas.CLAVE_WEB` (14/10/2026: el lobby ya
    estaba al tope de lo que pesa)."""
    try:
        import ligas as _L
        return _L.separar(_L.para_web(claves=claves))
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ las ligas no entran al lobby: %s' % str(e)[:120])
        return None, None


_ASC = {}


def _asc_json():
    if '_' not in _ASC:
        _ASC['_'] = _json('datos', 'ascenso.json') or {}
    return _ASC['_']


def _con_cartas_liga(det, marca=None, pool=None):
    """🏟️ Las cartas de liga subidas (`datos/cartas_liga.json`, de `05_Liga/ciclo.py`) en el detalle de las ligas, como
    `cartas: {clave: [[liga, sello, ovr, puesto, marca], …]}` con LA MEJOR PRIMERO (el OVR de liga más alto; a igual OVR, el
    mejor puesto). Dlx, 26/10/2026: la carta de liga la ve sólo su dueño, y «aquellas personas que tengan más de 1 tarjeta
    de liga… un dropdown… pero por defecto verían la mejor». La imagen: `<r2>/<clave>/liga-<liga>.webp?v=<sello>`.
    Viaja con `/api/ligas`, no en el lobby. Nunca frena el lobby.

    🏷️ `marca` (18/11/2026): 1 si es fuera de concurso (`fc`), 2 si es staff que no compite (`solo`), 0 si nada. El Inicio
    no baja `/api/perfiles`, así que de quien está fuera de las 200 filas no sabía si era `fc`, y «Los que mandan · Ligas»
    (web/src/medio.jsx) dejaba afuera a todos los que sólo conocía por su nombre (Krtman, el #133). Quien lee por posición
    lee de [0] a [3]. Y 3 (revisión del 18/11/2026) si no está en el pool de la temporada (`pool`, las claves): tiene carta
    de liga pero no jugó, y con 0 se contaba como «compite» —el 0 quiere decir «del pool, con número»—."""
    try:
        if not det or det.get('ligas') is None:
            return det
        x = _json('datos', 'cartas_liga.json') or {}
        por = {}
        # 🏆 y las de las temporadas terminadas (`comp`, 11/11/2026): «Ligas completadas»
        hay = set(det['ligas']) | set(det.get('comp') or {})
        for lid, v in (x.get('cartas') or {}).items():
            if lid not in hay:
                continue
            for k, (sello, ovr, puesto) in v.items():
                m = (marca or {}).get(k)
                if m is None:
                    m = 0 if pool is None or k in pool else 3
                por.setdefault(k, []).append([lid, sello, ovr, puesto, m])
        for k in por:
            por[k].sort(key=lambda c: (-c[2], c[3], c[0]))
        if por:
            det['cartas'] = dict(sorted(por.items()))
        return det
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ las cartas de liga no entran a la web: %s' % str(e)[:120])
        return det


def _con_ascenso(det, claves):
    """📈 El ranking de ascenso de cada servidor, al día (`bot/ascenso.py`, Dlx 17/10/2026: «y también que esté en la
    página, obvio»), en el detalle de TODAS las ligas de ese servidor —Dlx, el mismo día: «el ranking de ascenso de
    cada liga en su respectiva página»—: en la liga a la que se asciende (`dest`) es su entrada, y en las otras es el
    camino de abajo. Viaja con `/api/ligas`, no en el lobby. Filas `[nombre, cc, pts, lo sumado, clave del perfil]`.
    Nunca frena el lobby."""
    try:
        A = _asc_json()
        L = (det or {}).get('ligas')
        if L is None or not A.get('sv'):
            return det
        import ligas as _LGx
        for sv, X in A['sv'].items():
            a = {
                'sv': sv, 'n': X.get('n'), 'dest': X.get('destino'), 'suben': X.get('suben', 0), 'po': X.get('playoff', 0),
                'of': (X.get('oficial') or {}).get('dia', ''),
                'filas': [[f[0], f[1], f[2], f[3], (claves or {}).get(f[4], '') if f[4] else ''] for f in X.get('filas') or []],
                'sum': [[c['evento'], c['dia'], c['rango']] for c in X.get('sumado') or []],
                'pend': [[p['evento'], p['dia'], 'rango' if p['que'] == 'rango' else (p.get('detalle') or '')]
                         for p in X.get('pendiente') or []],
            }
            # 📈 un servidor SIN liga a la que se asciende (FFA, 13/11/2026: su ascenso es sólo el ranking) no cuelga de
            # ninguna: va aparte, en `ascsv`, y lo lee la vista «Ascensos» del Ranking
            if not X.get('destino'):
                det.setdefault('ascsv', {})[sv] = a
                continue
            for lid in L:
                if (_LGx.LIGAS.get(lid) or {}).get('sv') == sv:
                    L[lid]['asc'] = a
        return det
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ el ascenso no entra a las ligas: %s' % str(e)[:120])
        return det


def _asc_de(raw):
    """📈 Dónde está esa persona en el ascenso de algún servidor: `[sv, liga, puesto, pts, a cuánto de subir, id de la
    liga, ¿sube hoy?]`, o `None`. «A cuánto»: los puntos del último que sube menos los suyos (0 si empata)."""
    if 'raw' not in _ASC:
        idx = {}
        for sv, X in (_asc_json().get('sv') or {}).items():
            if not X.get('destino'):           # sin liga a la que se sube (FFA): el perfil linkea a la liga
                continue
            filas = X.get('filas') or []
            suben = int(X.get('suben') or 0)
            corte = filas[suben - 1][2] if suben and len(filas) >= suben else 0
            for i, f in enumerate(filas):
                if f[4] and f[4] not in idx:
                    idx[f[4]] = [sv, X.get('n'), i + 1, f[2], 0 if i < suben else max(0, corte - f[2]), X.get('destino'),
                                 i < suben]
        _ASC['raw'] = idx
    return _ASC['raw'].get(raw)


_MIS = {}


def _tag_temporada(k):
    """🏷️ `(el que muestra, el automático)` de la Temporada de `k`, cada uno `[texto, nivel]` o `None`: muestra el que eligió en su
    Inventario o, si no, el de la cascada."""
    from comun import tag_elegido as _TE
    solo = None
    try:
        import catalogo_tags as _CAT
        _los_tags()
        t = (_TAGS['textos'].get(k) or [''])[0]
        n = next((c[1] for c in _CAT.CATALOGO['temporada'] if c[0] == _CAT.clave_tag(t)), '') if t else ''
        solo = [t, n] if n else None
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ el TAG de %s no entra a la tarjeta de su crew: %s' % (k, str(e)[:100]))
    x = _TE.para('temporada', k)
    return (list(x) if x else solo), solo


def _de_crew(p, crew):
    """Lo de la edición Crew (`web/src/crewcarta.jsx`) de quien está en una crew: `{'ej': …, 'mic': …, 'tg': [texto, nivel]}`,
    cada uno si tiene. `tg` es el TAG de su Temporada (27/12/2026, Dlx: «el tag va en todas»); `ta`, abajo."""
    if not crew:
        return {}
    from comun import estilos_juego as _ESJ
    tg, solo = _tag_temporada(_clave(p))
    x = {'ej': [list(e) for e in _ESJ.de(_clave(p))], 'mic': p.get('mis') or 0, 'tg': tg}
    x = {k: v for k, v in x.items() if v}
    # 🎯 `ta`: el automático, sólo si eligió otro (0: hoy no le sale ninguno), para que el Inventario se lo muestre al probarlo
    return dict(x, ta=solo or 0) if tg != solo else x


def _mis_de(raw):
    """Lo que esa persona sumó con las misiones en la temporada, o 0 (la columna «Misiones» del ranking)."""
    if '_' not in _MIS:
        try:
            import misiones as _M
            _MIS['_'] = {_norm_mis(k): v for k, v in ((_M.leer() or {}).get('suma') or {}).items()}
        except Exception:                                # noqa: BLE001
            _MIS['_'] = {}
    return _MIS['_'].get(_norm_mis(raw)) or 0


def _norm_mis(s):
    import unicodedata
    s = unicodedata.normalize('NFKD', str(s or '').lower())
    return ''.join(c for c in s if c.isalnum())


_WCH = {}


def _wch_de(raw):
    """✍️ Lo que esa persona sumó a la Temporada con el Writing Challenge de FFA, o 0 (la columna «Writing» del
    ranking). Lo mismo que suma la vitrina (`rankings.sumar_writing()`): esta temporada, con el nombre canónico."""
    if '_' not in _WCH:
        try:
            import writing as _W
            import rankings as _RK
            _WCH['_'] = {_norm_mis(k): v for k, v in _W.suma(canon=_RK.canon, es_troll=_RK._trolls()).items()}
        except Exception:                                # noqa: BLE001
            _WCH['_'] = {}
    return _WCH['_'].get(_norm_mis(raw)) or 0



_LGJ = {}


def _lgj_de(raw):
    """🏟️ Las batallas de liga que esa persona jugó en la temporada, o 0 (la columna «Liga» del ranking de Actividad;
    Dlx, 13/11/2026: «se calcula los más activos en general en la liga global» → «todo lo que juegas»). Todas las ligas,
    desde el arranque de la temporada (`comun/temporada.inicio()`), sin invitados: `ligas.jugadas()`."""
    if '_' not in _LGJ:
        try:
            import ligas as _LGx
            from comun import temporada as _TMP
            j = _LGx.jugadas(str(_TMP.inicio()))
            _LGJ['_'] = lambda r: j.get(_LGx.clave(r or '')) or 0
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ las batallas de liga no entran a Actividad: %s' % str(e)[:120])
            _LGJ['_'] = lambda r: 0
    return _LGJ['_'](raw)


def _div():
    """🏟️ Las divisiones de la semana (`bot/divisiones.py`): `(lo del lobby, las últimas batallas del ELO)`, cada una
    `None` si no hay. La segunda va aparte, a `CLAVE_DIVISIONES` (09/11/2026). Nunca frena el lobby."""
    try:
        import divisiones as _D
        d = _D.leer()
        return _D.para_web(d), _D.batallas_web(d)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ las divisiones no entran al lobby: %s' % str(e)[:120])
        return None, None


def _div_prueba():
    """🧪 La prueba en sombra del ELO de temporada (`divisiones.correr_prueba()`, Dlx 20/11/2026: «Sólo yo»):
    `{'desde', 'd': como el `div` del lobby, 'b': sus últimas batallas y el histórico}`, o `None` si no corre. Va a
    `CLAVE_DIVISIONES` → `prueba`, que lee sólo la página con `?prev=elo`; nunca al lobby. `d` es `None` mientras
    nadie jugó desde que arrancó (como `para_web()`). Nunca frena nada."""
    try:
        import divisiones as _D
        import elo_temporada as _ET
        ini = _ET.en_prueba()
        d = _D.leer(_D.SALIDA_PRUEBA) if ini else None
        if not d or d.get('prueba') != ini.isoformat():
            return None
        return {'desde': d['prueba'], 'd': _D.para_web(d), 'b': _D.batallas_web(d)}
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ la prueba del ELO nuevo no viaja: %s' % str(e)[:120])
        return None


_INS = {}


def _ins_de(raw):
    """Las insignias de alguien para su perfil: `[[id, cuándo], …]`, o `None`."""
    if '_' not in _INS:
        try:
            import multiplicadores as _MU
            _INS['_'] = _IN().visibles(_IN().leer(), _MU.temporada_actual())
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ sin insignias (%s)' % str(e)[:60])
            _INS['_'] = {}
    return _INS['_'].get(raw)


def _rivales(gente):
    """`{'k1|k2': [ganados de k1, ganados de k2]}`: las parejas que ya se cruzaron 2 veces.

    ⚖️ SIN REPETIR LOS DOS NOMBRES ADENTRO (02/01/2027): eran 1,5 KB comprimidos de cada visita. `abreRivales()` de
    `bot/paginas/nucleo.js` los abre apenas llegan, así que las cinco piezas que los leen siguen viendo `{k1: n, k2: n}`.

    El próximo cruce de una de éstas es un Clásico: la llave en vivo lo marca.
    Sólo gente de la temporada, con la clave de la página (`k`).
    """
    try:
        import multiplicadores as _MU
        idx = {_MU._clave_persona(p.get('raw'), p.get('cc')): _clave(p) for p in gente if p.get('raw')}
        out = {}
        for (ka, kb), v in _MU.rivalidades().items():
            pa, pb = idx.get(ka), idx.get(kb)
            if pa and pb:
                g = {pa: v['g'].get(ka, 0), pb: v['g'].get(kb, 0)}
                a, b = sorted((pa, pb))
                out['%s|%s' % (a, b)] = [g[a], g[b]]
        return out or None
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin rivalidades (%s)' % str(e)[:60])
        return None


def _clasicos_de_llaves(*dicts):
    """Cuelga de cada llave sus Clásicos: `[[a, b, ganados de a antes, de b]]`."""
    try:
        import multiplicadores as _MU
        temp = _MU.temporada_actual()
        por = {}
        for c in _MU.clasicos():
            if c['temporada'] == temp:
                por.setdefault(str(c['n']), []).append([c['a'], c['b'], c['pa'], c['pb']])
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin Clásicos (%s)' % str(e)[:60])
        return
    for d in dicts:
        for n in list(d):
            if str(n) in por:
                d[n] = dict(d[n], clasicos=por[str(n)])


def _con_tiempo(ini, pub):
    """¿Se anunció con `DESTACADO_H` horas o más? El destacado del calendario."""
    import datetime as _d
    try:
        import multiplicadores as _MU
        a = _d.datetime.fromisoformat(str(ini)[:19])
        b = _d.datetime.fromisoformat(str(pub)[:19])
        return (a - b).total_seconds() >= _MU.DESTACADO_H * 3600
    except (ValueError, TypeError, ImportError):
        return False


def _mult():
    """La semana de los multiplicadores de ahora: `{id, ini, fin, sv}`, o `None`.

    ⚠️ SIN SORTEO NO HAY PIEZA: la página no muestra la sección.
    """
    try:
        import multiplicadores as _MU
        s = _MU.actual()
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin multiplicadores para la página (%s)' % str(e)[:60])
        return None
    if not s or not s.get('sv'):
        return None
    out = {'id': s['id'], 'ini': s['inicio'], 'fin': s['fin'], 'sv': s['sv']}
    # 🔑 el dorado, la guerra y quién ganó la anterior (su ×1,5 va en `premio`)
    for k in ('premios', 'dorado', 'guerra', 'copa', 'organizadores', 'semillero', 'metas', 'meta_va',
              'votado'):
        if s.get(k):
            out[k] = s[k]
    # ⚔️ cuánto lleva cada uno de la guerra, en puntos por rapero (28/12/2026): la misma cuenta que la cierra
    if (s.get('guerra') or {}).get('pares'):
        try:
            out['guerra'] = dict(s['guerra'], van=_MU.resultado_guerra(s, _MU.eventos_de())['ppp'])
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ la guerra sale sin cuánto lleva cada uno (%s)' % type(e).__name__)
    semanas = _MU.leer().get('semanas') or []
    # 📅 las semanas de antes, con su multiplicador de cada servidor: un evento jugado dice el de SU semana (Dlx,
    # 14/10/2026, con «URB VA ×3 ESTA SEMANA» en un evento del 1/10: «¿en ese momento era ×3 o esta semana? haz que
    # se entienda»). `[[inicio, fin, {sv: x}], …]`, sólo las de esta temporada
    out['hist'] = [[x['inicio'], x['fin'], x['sv']] for x in semanas
                   if x.get('sv') and x.get('inicio') and x.get('fin') and x.get('id') != s['id']
                   and (x.get('temporada') or '') == (s.get('temporada') or '')]
    ids = [x.get('id') for x in semanas]
    if s['id'] in ids and ids.index(s['id']) > 0:
        ant = semanas[ids.index(s['id']) - 1]
        if ((ant.get('guerra') or {}).get('gana') or (ant.get('dorado') or {}).get('n')
                or (ant.get('copa') or {}).get('n') or (ant.get('semillero') or {}).get('gana')
                or ant.get('premios_semana')):
            out['ant'] = {k: ant[k] for k in ('guerra', 'dorado', 'copa', 'semillero', 'premios_semana')
                          if ant.get(k)}
    return out


def _enc():
    """Las encuestas que se votan ahora, para la página: `[{id, tipo, hasta, op…}]` o `None`.

    🔑 Dlx, 27/09/2026: *«1. A. 2. A»* —vota cualquiera que entre con
    Discord—, y desde el 28/09 en el ×2 se vota a cualquiera, también al
    suyo (*«3. B y C»*). Qué se vota, entre qué opciones y
    hasta cuándo sale de `bot/encuestas.py`. Cuántos votos lleva cada una lo
    pide la página aparte (`/api/avisos/encuestas`): cambia a cada voto, y
    esto se escribe cada media hora.

    ⚠️ SIN DISCORD IDs: quién es de qué servidor va sólo a KV (ver `main()`).
    ⚠️ SIN ENCUESTA NO HAY PIEZA: `None`, y la página no muestra nada.
    """
    try:
        import encuestas as _E
        return _E.abiertas() or None
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin encuestas para la página (%s)' % str(e)[:60])
        return None


def _tienda():
    """El precio por cabeza para la página: los números, hasta cuándo, y lo último cazado.

    🔑 Dlx, 27 y 28/09/2026: *«PUNTOS de TIENDA… que todos empecemos con 5k»*,
    *«sí 20k»*, *«1. Ambos. 2. B»*. Los números salen de `bot/precios.py`: si
    la página los escribiera, el día que cambien diría otra cosa que el Worker.

    ⚠️ SIN DISCORD IDs Y SIN QUIÉN PUSO: sólo quién cazó, que es lo que
    cuenta la llave. Cuánto vale cada cabeza ahora lo pide la página a
    `/api/avisos/precios`, porque cambia con cada precio.
    """
    try:
        import precios as _PR
        import multiplicadores as _MU
        import most_wanted as _MWT
        _pid, _ini, fin = _MU.periodo()
        d = _PR.leer()
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin la tienda para la página (%s)' % str(e)[:60])
        return None
    cazas = [x for x in d.get('precios') or [] if x.get('e') == 'cazado' and x.get('ev')]
    cazas.sort(key=lambda x: x['ev'].get('t') or '')
    return {'inicial': _PR.INICIAL, 'min': _PR.MINIMO, 'paso': _PR.PASO, 'tope': _PR.TOPE_CABEZA,
            'fin': _PR._iso(fin),
            # lo que el Most Wanted paga además en Tienda (Dlx: «b»)
            'mw': _MWT.TIENDA,
            # 🔥 lo que la Liga pone sola sobre quien viene en racha (22/12/2026, Dlx: que la Tienda lo muestre):
            # `[[cabeza, racha, monto]]`. Se cobraba desde el 07/12 y en la página no lo decía ningún lado
            'rachas': [[x['cabeza'], x['racha'], x['monto']] for x in (d.get('rachas') or {}).get('activas') or []],
            'cazas': [{'cabeza': x['cabeza'], 'monto': x['monto'], 'por': x['por'],
                       'ev': x['ev'].get('nombre') or '', 't': x['ev'].get('t') or ''} for x in cazas[-10:]]}


def _mw_leer():
    """`datos/mw.json`, o `{}`. Lo escribe `bot/most_wanted.py` (paso 2b)."""
    import most_wanted as _MWM
    return _MWM.leer()


_MW_POR = {}


def _mw_de(raw):
    """La cacería de una persona, para su perfil: `{caz, czd, sob, esc}` o `None`.

    `caz`: a quién cazó `[[período, buscado, categoría, evento, cobró]]`;
    `czd`: quién lo cazó `[[período, categoría, evento, [cazadores]]]`;
    `sob` y `esc`: cuántas veces sobrevivió y cuántas se escondió.
    """
    if not _MW_POR:
        d = _mw_leer()
        pers = _MW_POR.setdefault('_', {})
        pers.clear()
        for per in _mw_periodos(d):
            for b in per.get('buscados') or []:
                y = pers.setdefault(b['n'], {'caz': [], 'czd': [], 'sob': 0, 'esc': 0})
                if b.get('caza'):
                    c = b['caza']
                    y['czd'].append([per['id'], b.get('cn') or '', c.get('evento') or '',
                                     [x['n'] for x in c.get('por') or []]])
                    for x in c.get('por') or []:
                        z = pers.setdefault(x['n'], {'caz': [], 'czd': [], 'sob': 0, 'esc': 0})
                        z['caz'].append([per['id'], b['n'], b.get('cn') or '', c.get('evento') or '',
                                         x.get('cobra') or 0])
                elif b.get('estado') == 'sobrevivio':
                    y['sob'] += 1
                elif b.get('estado') == 'escondio':
                    y['esc'] += 1
    x = _MW_POR.get('_', {}).get(raw)
    return x if x and (x['caz'] or x['czd'] or x['sob'] or x['esc']) else None


def _mw_periodos(d):
    """Los períodos de la temporada de ahora: ver `most_wanted.periodos()`."""
    import most_wanted as _MWM
    return _MWM.periodos(d)


def _mw_suma(d=None):
    """Lo de cada uno en la temporada: ver `most_wanted.suma()`, la cuenta única."""
    import most_wanted as _MWM
    return _MWM.suma(_mw_leer() if d is None else d)


def _mw(gente, vis=None):
    """Most Wanted para la página: el tablero, los cazadores y la caza en cada llave.

    `vis`: `{número de llave: nombre que se muestra}` (`llaves_web.a_la_vista()`, punto 36). La caza guarda el nombre
    del evento de ese día —el #530 dice «NOMBRE DE LA COMPETENCIA»—: se va por el número (`n`); «(sin titulo)», vacío.

    🔑 Dlx, 27/09/2026: el tablero va en el panel del Inicio —*«por eso puse
    el panel ahí»*—, la caza queda escrita en la llave del evento *«para
    siempre»*, y los buscados se marcan en la llave en vivo. Todo sale de
    `datos/mw.json`; acá sólo se le pone a cada nombre su clave y su bandera.

    ⚠️ SIN DATO NO HAY PIEZA: sin período, `None`, y la página deja lo de
    siempre.
    """
    d = _mw_leer()
    act = d.get('actual') or {}
    # 🌙 en pretemporada no hay buscados, pero la tabla de cazadores y la última lista siguen (Dlx, 25/12/2026)
    if not act.get('buscados') and not act.get('descanso'):
        # la primera semana de la temporada: sin buscados, con cuándo salen
        return {'prox': act['proximo']} if act.get('proximo') else None
    por = {p.get('raw'): p for p in gente}

    def persona(n):
        p = por.get(n) or {}
        x = {'n': n, 'k': _clave(p) if p else '', 'cc': p.get('cc') or '', 'sv': p.get('sv') or ''}
        if p.get('fc'):
            x['fc'] = 1              # fuera de concurso: sin número en la tabla
        return x

    def buscado(b):
        # 🎯 la condición (06/12/2026, `most_wanted.CONDICIONES`): pegada al motivo, que la página ya muestra en el Inicio,
        # el panel y la llave, y aparte en `cd` (y `sl`: cuántas veces se salvó por ella)
        m = (b.get('motivo') or '') + ((' · 🎯 ' + b['cond_t']) if b.get('cond_t') else '')
        x = dict(persona(b['n']), cat=b['cat'], cn=b.get('cn') or '', m=m.lstrip(' ·'),
                 v=b.get('valor') or 0, e=b.get('estado') or 'suelto', ev=b.get('ev') or 0)
        if b.get('cond_t'):
            x['cd'] = b['cond_t']
        if b.get('salvo'):
            x['sl'] = b['salvo']
        if b.get('caza'):
            c = b['caza']
            _v = (vis or {}).get(str(c.get('n')))
            x['c'] = {'ev': ('' if _v == '(sin titulo)' else _v) if _v is not None else c.get('evento') or '',
                      'sv': c.get('sv') or '', 't': c.get('t') or '',
                      'n': c.get('n'),
                      'por': [dict(persona(y['n']), cobra=y.get('cobra') or 0) for y in c.get('por') or []]}
        if b.get('paga'):
            x['paga'] = b['paga']
        return x

    # los cazadores de la temporada, y lo que se cazó en cada llave
    caz, ce = _mw_suma(d)
    tabla = [dict(persona(n), **v) for n, v in caz.items()]
    tabla.sort(key=lambda x: (-x['pts'], -x['caz'], x['n']))
    ult = (d.get('historial') or [])[-1:] or [{}]
    if act.get('descanso'):
        return {'descanso': 1, 'ant': [buscado(b) for b in ult[0].get('buscados') or []][:15], 'caz': tabla[:100], 'ce': ce}
    return {'id': act.get('id'), 'tipo': act.get('tipo'), 'ini': act.get('inicio'), 'fin': act.get('fin'),
            'b': [buscado(b) for b in act['buscados']],
            # el período anterior, cerrado: cómo terminó cada uno
            'ant': [buscado(b) for b in ult[0].get('buscados') or []][:15] if ult[0] else [],
            'caz': tabla[:100], 'ce': ce}


def _records(gente, regs=None, comp=None):
    """Los números que sobresalen. Uno por categoría, o ninguno.

    🔑 MÁS FICHAS DESDE EL 25/09/2026. Dlx: *«agrega más cosas para las
    cosas randoms de abajo de OVR más alto, más puntos… agrega más de
    esos»*. Las de un evento —el mejor puntaje en una sola llave, la llave
    más grande, el día con más eventos— salen de las llaves procesadas.

    ⚠️ SI NADIE TIENE EL DATO, LA FICHA NO SALE. Es la regla del proyecto
    —*«sin dato no hay pieza»*—: un récord de racha con la temporada
    recién arrancada sería «1», y eso no es un récord, es que no hubo
    tiempo. Se devuelve sólo lo que tiene con qué medirse.
    """
    # 🔑 LOS RÉCORDS SON DE LOS MIEMBROS, como el podio y los líderes
    # («fuera de concurso», 27/09/2026). Los de un evento —la llave más
    # grande, el día con más eventos— no son de nadie y no cambian.
    es = _miembro()
    gente = [p for p in gente if not p.get('fc')]

    def top(campo, minimo=1):
        con = [p for p in gente if (p.get(campo) or 0) >= minimo]
        if not con:
            return None
        p = max(con, key=lambda x: x.get(campo) or 0)
        return {'n': p.get('raw'), 'k': _clave(p), 'cc': p.get('cc') or '',
                'v': p.get(campo)}

    def wr():
        # ⚠️ CON UN PISO DE EVENTOS. Un 100 % con un evento jugado no es
        # el mejor win rate de la liga, es el único que jugó una vez.
        con = [p for p in gente if (p.get('ev') or 0) >= 2 and p.get('wr')]
        if not con:
            return None
        def v(p):
            try:
                return float(str(p['wr']).rstrip('%').replace(',', '.'))
            except ValueError:
                return -1.0
        p = max(con, key=v)
        return {'n': p.get('raw'), 'k': _clave(p), 'cc': p.get('cc') or '',
                'v': p.get('wr')}

    def top_racha():
        con = [p for p in gente
               if 1 < (p.get('racha') or 0) <= (p.get('ev') or 0)]
        if not con:
            return None
        p = max(con, key=lambda x: x.get('racha') or 0)
        return {'n': p.get('raw'), 'k': _clave(p), 'cc': p.get('cc') or '',
                'v': p.get('racha')}

    salida = [
        ('ovr', 'OVR más alto', top('ovr')),
        ('pts', 'Más puntos', top('pts')),
        ('ev', 'Más eventos', top('ev', 2)),
        ('wr', 'Mejor win rate', wr()),
        ('pod', 'Más podios', top('pod')),
        # 🔴 LA RACHA PASA POR EL MISMO FILTRO QUE `_rachas()`, y esto
        # se me escapó: la tabla descartaba a Masino —racha 3 con UN
        # evento— y la ficha de récord lo mostraba igual, en la misma
        # pantalla. Dos piezas del mismo dato con dos reglas distintas
        # es peor que no filtrar ninguna.
        ('racha', 'Racha más larga', top_racha()),
    ]

    def top_de(f, minimo=1):
        con = [(f(p), p) for p in gente]
        con = [(v, p) for v, p in con if v >= minimo]
        if not con:
            return None
        v, p = max(con, key=lambda x: x[0])
        return {'n': p.get('raw'), 'k': _clave(p), 'cc': p.get('cc') or '', 'v': v}

    salida += [
        ('oro', 'Más títulos', top('oro')),
        ('fin', 'Más finales', top_de(lambda p: (p.get('oro') or 0) + (p.get('seg') or 0))),
        ('sem', 'Más semifinales', top('sem')),
        ('srv', 'Más servidores', top('srv', 2)),
    ]
    # los duelos ganados salen del pool competitivo, que es donde viven
    con = [x for x in (comp or {}).values()
           if x.get('duel_real') and (x.get('duel_v') or 0) and es(x.get('raw'))]
    if con:
        x = max(con, key=lambda x: (x.get('duel_v') or 0, -(x.get('duel_t') or 0)))
        salida.append(('duv', 'Más duelos ganados',
                       {'n': x.get('raw'), 'k': _clave(x), 'cc': x.get('cc') or '',
                        'v': x.get('duel_v')}))
    regs = regs or {}
    # el mejor puntaje en UNA llave, la llave más grande y el día con más eventos
    mejor = None
    for r in regs.values():
        for t in r.get('tabla') or []:
            if t and int(t[2] or 0) and es(t[0]) and (mejor is None or int(t[2]) > mejor[0]):
                mejor = (int(t[2]), t[0], r.get('nombre') or '')
    if mejor:
        p = next((g for g in gente if g.get('raw') == mejor[1]), {})
        salida.append(('mev', 'Mejor evento',
                       {'n': mejor[1], 'k': _clave(p) if p else '', 'cc': p.get('cc') or '',
                        'v': _mil(mejor[0]), 'x': mejor[2]}))
    if regs:
        r = max(regs.values(), key=lambda r: int(r.get('participantes') or 0))
        if int(r.get('participantes') or 0):
            salida.append(('grande', 'Llave más grande',
                           {'n': r.get('nombre') or '', 'v': int(r['participantes']),
                            'x': 'raperos · ' + (r.get('sv') or '')}))
        dias = Counter(r.get('fecha') for r in regs.values() if r.get('fecha'))
        if dias:
            fe, cu = max(dias.items(), key=lambda x: x[1])
            if cu > 1:
                salida.append(('dia', 'Día más activo', {'n': fe, 'v': cu, 'x': 'eventos'}))
    # la racha de duelos: ganados seguidos, en el orden en que se jugaron
    try:
        sys.path.append(os.path.join(BASE, 'sheet'))
        import llaves_web as LW
        from comun import respaldo as _resp
        act, mej = defaultdict(int), defaultdict(int)
        for _n, a, b, g in _duelos_de(regs, LW):
            for yo in (a, b):
                q = _resp._norm(yo)
                act[q] = act[q] + 1 if _resp._norm(g) == q else 0
                mej[q] = max(mej[q], act[q])
        if mej:
            q = max(mej, key=lambda k: mej[k])
            if mej[q] >= 2:
                p = next((g for g in gente if _resp._norm(g.get('raw')) == q), None)
                if p:
                    salida.append(('rdu', 'Racha de duelos',
                                   {'n': p.get('raw'), 'k': _clave(p), 'cc': p.get('cc') or '',
                                    'v': mej[q], 'x': 'ganados seguidos'}))
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin racha de duelos (%s)' % str(e)[:60])
    return [{'id': i, 'que': q, **d} for i, q, d in salida if d]


def _requisitos():
    """Qué hace falta para cada carta, dicho como lo lee una persona.

    🔴 SALE DE `comun/requisitos.py` Y NO SE ESCRIBE ACA. Es la fuente, y
    su propio docstring ya se contradijo dos veces con el dict que tiene
    treinta líneas más abajo. Una tercera copia, en una página pública,
    sería la que más gente lee y la primera en quedar vieja.
    """
    try:
        from comun.requisitos import REQUISITOS, como_se_dice
    except Exception:                                    # noqa: BLE001
        return []
    titulo = {'temporada': 'Temporada', 'competitivo': 'Competitiva',
              'servidor': 'Servidor', 'pais': 'País'}
    mide = {
        'temporada': 'Tu OVR de la temporada: cuánto hiciste.',
        'competitivo': 'Tu Score: la calidad, no el volumen. De acá sale el rango.',
        'servidor': 'Lo tuyo dentro del servidor donde más jugaste.',
        'pais': 'Tu OVR Nacional y tu puesto dentro de tu país.',
    }
    # 🔑 DESDE EL 05/10/2026 TODAS PIDEN ESTAR VERIFICADO (Dlx: «sin verificarse, ninguna tarjeta»; verificarse en
    # la página te mete en DRA), y la Temporada, en vez de jugar, el nivel 1 del Pase de rapero: es su recompensa
    # (Dlx: «C», «nivel 1»). Lo decide `verificados.puede()`; esto sólo lo dice
    out = []
    for k in ('temporada', 'competitivo', 'servidor', 'pais'):
        cs = REQUISITOS.get(k) or []
        partes = [como_se_dice(k, m, '<sv>', i).lower()
                  for i, (m, _c, _q) in enumerate(cs) if m]
        pide = [('%d %s' % (m, p)) for (m, _c, _q), p
                in zip([c for c in cs if c[0]], partes)]
        if k == 'temporada':
            pide = ['el nivel 1 del Pase de rapero: tu primera Tarea']
        pide.append('estar verificado en DRA')
        out.append({
            'id': k, 'titulo': titulo[k], 'mide': mide[k],
            'pide': pide or ['nada'],
        })
    return out


def _escalera():
    """Los ocho rangos con su umbral, su color y su material.

    ⚠️ SALE DE `comun/rangos.py` ENTERA, incluida la `E`, que no tiene
    umbral propio —es «el resto»— y por eso `UMBRAL` sólo trae siete.
    Armarla a mano en la página dejaría a la `E` afuera o le inventaría
    un número.
    """
    try:
        from comun.rangos import UMBRAL, ACENTO, ORDEN, MATERIAL
    except Exception:                                    # noqa: BLE001
        return []
    u = dict(UMBRAL)
    return [{'r': r, 'min': u.get(r, 0), 'color': ACENTO.get(r, ''),
             'mat': MATERIAL.get(r, '')} for r in ORDEN]


def _letra(p):
    """La letra de rango, o `''`. Misma puerta y misma fuente que la carta.

    🔴 SALE DEL SCORE, NO DEL `rango` DEL POOL DE TEMPORADA: ése es el COLOR
    de la carta (`sheet/ovr.color()`, que sale del OVR). Con la puerta de 10
    eventos cerrada para todos no se veía; medido el 25/09/2026, Hassan tenía
    `rango` SSS y Score 46.4, o sea B. La carta usa `rango(score)`
    (`01_Temporada/normal_v3.letra_rango()`): acá lo mismo, por
    `comun.rangos.de_score()`. Lo encontró la revisión de ese día.
    """
    # ⚠️ Y DE `comun.rangos.letra_de()`, la misma de la carta y de los
    # avisos: la fila es del pool de temporada, pero la letra es la del
    # competitivo (ver su docstring: los dos Score no coinciden).
    try:
        from comun.rangos import letra_de
        return letra_de(p.get('raw'))
    except Exception:                                    # noqa: BLE001
        return ''


def _acento(rg):
    """El color de esa letra, de `comun/rangos.py`. `''` si no hay letra.

    ⚠️ SE LE SACA EL SIGNO. Un `A+` y un `A−` comparten color —es la
    regla de `CLAUDE.md`, *«el signo cambia la pastilla, no el color»*—
    así que buscar `'A+'` en `ACENTO` daría vacío y la pastilla saldría
    gris justo para los que tienen subrango.
    """
    r = str(rg or '').rstrip('+-−')
    if not r:
        return ''
    try:
        from comun.rangos import ACENTO
        return ACENTO.get(r, '')
    except Exception:                                    # noqa: BLE001
        return ''


def _sin_sello(p):
    """El payload sin `sello`, para poder compararlo consigo mismo.

    ⚠️ `sello` ES LA HORA DE AHORA, así que cambia en cada corrida. Sin
    sacarlo, «¿cambió algo?» contesta que sí **siempre** y el diff-writer
    no escribe menos que el que escribe todo.
    """
    return json.dumps({k: v for k, v in (p or {}).items()
                       if k not in ('sello', 'leido')},
                      ensure_ascii=False, sort_keys=True)


#: cada cuánto se reescribe el lobby aunque sólo haya cambiado `leido`
LEIDO_MAX_H = 2


def _leido_viejo(arriba, nuevo):
    """¿La hora de lectura que está arriba quedó más vieja que esto?

    🔴 `leido` CAMBIA EN CADA CORRIDA —es cuándo se leyeron los anuncios—,
    así que comparándolo el lobby se escribía en KV **todas las veces**,
    ~48 escrituras por día de una cuota de 1.000 para toda la cuenta
    (auditoría del 25/09/2026). Pero si nunca se escribe por él, la página
    dice «datos de hace 9 h» de algo que se leyó hace un minuto. El punto
    medio: se ignora, salvo que lo de arriba tenga más de dos horas.
    """
    import datetime as d
    try:
        a = d.datetime.fromisoformat(str((arriba or {}).get('leido'))[:19])
        b = d.datetime.fromisoformat(str((nuevo or {}).get('leido'))[:19])
    except ValueError:
        return bool((nuevo or {}).get('leido'))
    return (b - a).total_seconds() > LEIDO_MAX_H * 3600


def _token():
    """El token de Cloudflare, o `''`.

    ⚠️ SIN `.env` DEVUELVE VACIO EN VEZ DE REVENTAR. Esto es un paso del
    ciclo desde el 23/09/2026, y lo que hace es **cosmético**: refrescar
    la página. Un `FileNotFoundError` acá imprimiría un traceback en el
    medio de una corrida que por lo demás está bien, y en un repo recién
    clonado —sin `.env`— pasaría siempre. Que la web quede vieja se
    dice con una línea; no se avisa tirando la corrida.
    """
    try:
        for l in io.open(os.path.join(BASE, '.env'), encoding='utf-8'):
            if l.strip().startswith('CLOUDFLARE_API_TOKEN='):
                return l.split('=', 1)[1].strip().strip('"\'')
    except OSError:
        pass
    return ''


def _con_nota(L):
    """⭐ La llave con la nota de cada uno (`llaves_web.notas()`, la de `bot/notas.py`) y 👥 su gente (host, staff, jurado,
    inscritos: `gente_evento.para_web()`), si las hay. Una sola vez por llave."""
    import llaves_web as _LW
    import gente_evento as _GE
    nt = _LW.notas(L)
    if nt:
        L['notas'] = nt
    if 'g' not in _GENTE:
        _GENTE['g'] = _json('datos', 'gente_eventos.json') or {}
    g = _GE.para_web(_GENTE['g'].get(str(L.get('n'))))
    if g:
        L['gente'] = g
    # 👀 «✓ Confirmada por quien la organizó» en «Ver llave» (01/12/2026, `bot/lo_lei_bien.py`): sólo en la franja de lo
    # comprobado (`ver`), que traen las llaves desde el 11/11; un «Está bien» de un organizador observado no cuenta
    if 'c' not in _GENTE:
        try:
            import lo_lei_bien as _LB
            _GENTE['c'] = _LB.confirmadas()
        except Exception:                                # noqa: BLE001
            _GENTE['c'] = set()
    if isinstance(L.get('ver'), dict) and str(L.get('n')) in _GENTE['c']:
        L['ver'] = dict(L['ver'], conf=1)
    return L


_GENTE = {}


def llave_suelta(L):
    """Los bytes de UNA llave tal como van a R2 (`llaves/<n>.json`): los mismos que esa llave dentro de `CLAVE_LLAVES`."""
    return json.dumps(L, ensure_ascii=False, separators=(',', ':')).encode('utf-8')


def subir_llaves_sueltas(todas):
    """📦 CADA LLAVE, SUELTA, EN R2 (`llaves/<n>.json`): `(subidas, borradas)`, o `None` si no se pudo.

    Dlx, 17/11/2026: *«que cuando son llaves antiguas que tome tiempo cargar… para q no cargue toda la data»*. Abrir
    una llave vieja bajaba `/api/llaves` ENTERA —287 llaves, 427 KB (75 KB comprimidos)— para mostrar una sola. Ahora la
    página pide `<r2>/llaves/<n>.json` (~1,5 KB) y, si no está, cae a la de siempre (`pedirUna()` en llave.jsx).

    ⚠️ R2 Y NO KV, y no es por gusto: KV tiene 1.000 escrituras por día y entran ~30 llaves nuevas por noche, cada una
    reescrita varias veces mientras se completa. R2 no tiene ese cupo, es público (la página lo lee directo, con CORS
    para underlegends.pages.dev, como las cartas) y no pasa por el Worker. Sólo sube la que cambió: el `etag` de R2 es
    el md5 del archivo, así que alcanza con UN listado para saber cuáles.

    ⚠️ BORRA SÓLO ADENTRO DEL RANGO DE ESTA TEMPORADA: una llave que se sacó (prueba, repetida) no puede seguir
    abriéndose desde R2, pero el contador sigue entre temporadas y `todas` es sólo la de ahora: borrar «lo que no está»
    se habría llevado la T1 entera el día que arranque la T2."""
    import hashlib
    import subir_cartas as SC
    if not todas:
        return None
    nums = [int(n) for n in todas if str(n).isdigit()]
    try:
        s = SC.sesion()
        arriba, cursor = {}, None
        while True:
            q = {'per_page': 1000, 'prefix': 'llaves/'}
            if cursor:
                q['cursor'] = cursor
            d = s.get(SC.API + '/objects', params=q, timeout=60).json()
            if not d.get('success'):
                return None
            for o in d.get('result') or []:
                arriba[o['key']] = (o.get('etag') or '').strip('"')
            cursor = (d.get('result_info') or {}).get('cursor')
            if not cursor:
                break
    except Exception:                                    # noqa: BLE001
        return None
    subidas = borradas = 0
    for n, L in todas.items():
        b = llave_suelta(L)
        k = 'llaves/%s.json' % n
        if arriba.get(k) == hashlib.md5(b).hexdigest():
            continue
        try:
            r = s.put('%s/objects/%s' % (SC.API, k), data=b, timeout=60,
                      headers={'Content-Type': 'application/json; charset=utf-8'})
            subidas += 1 if SC._ok(r, k) is not None else 0
        except Exception:                                # noqa: BLE001
            pass
    if nums:
        lo, hi = min(nums), max(nums)
        for k in arriba:
            m = re.match(r'^llaves/(\d+)\.json$', k)
            if m and lo <= int(m.group(1)) <= hi and m.group(1) not in todas and int(m.group(1)) not in todas:
                try:
                    if SC._ok(s.delete('%s/objects/%s' % (SC.API, k), timeout=60), k) is not None:
                        borradas += 1
                except Exception:                        # noqa: BLE001
                    pass
    return subidas, borradas


def subir(payload, solo_si_cambio=False, clave=None):
    """Lo deja en KV. Devuelve `True` si salió, `None` si no hizo falta.

    ⚠️ CON `solo_si_cambio` ES UN DIFF-WRITER, igual que
    `subir_datos.py`. KV da **1.000 escrituras por día** y el ciclo corre
    cada hora: escribir siempre no lo rompe, pero tampoco sirve — y el
    día que el ciclo baje a cada diez minutos, este número importa.
    """
    import requests
    import subir_datos as SD

    clave = clave or CLAVE
    tok = _token()
    if not tok:
        return False
    if solo_si_cambio:
        try:
            r = requests.get('%s/values/%s' % (SD.API, clave),
                             headers={'Authorization': 'Bearer ' + tok},
                             timeout=45)
            # ⚠️ `r.content` EN UTF-8 y no `r.text`: KV no dice el charset
            # y requests lo adivina. Una adivinanza mala acá no rompe nada
            # visible —dice «cambió» y escribe— pero gasta una escritura
            # de las 1.000 del día en cada corrida.
            if r.status_code == 200:
                arriba = json.loads(r.content.decode('utf-8'))
                if _sin_sello(arriba) == _sin_sello(payload) and \
                        not _leido_viejo(arriba, payload):
                    return None
        except (ValueError, OSError):
            # ⚠️ SI NO SE PUEDE LEER, SE ESCRIBE. El error de este lado es
            # dejar la web vieja, no gastar una escritura de más.
            pass
    r = requests.put('%s/values/%s' % (SD.API, clave),
                     headers={'Authorization': 'Bearer ' + tok},
                     files={'value': (None, json.dumps(
                         payload, ensure_ascii=False, separators=(',', ':'))),
                            'metadata': (None, '{}')},
                     timeout=60)
    return r.status_code == 200


def _self_check():
    print('\n  subir_web.py — self-check\n')
    mal = 0

    def ok(cond, que):
        nonlocal mal
        mal += not cond
        print('   %s %s' % ('ok' if cond else '🔴', que))

    # 👀 «✓ Confirmada por quien la organizó» (01/12/2026): sólo en la franja `ver`, y sólo lo confirmado que vale
    _antes_c = _GENTE.get('c')
    _GENTE['c'] = {'7'}
    if os.path.join(BASE, 'sheet') not in sys.path:
        sys.path.insert(0, os.path.join(BASE, 'sheet'))
    try:
        _a, _b, _c = _con_nota({'n': 7, 'ver': {'min': 3}}), _con_nota({'n': 7}), _con_nota({'n': 8, 'ver': {'min': 3}})
        ok(_a['ver'] == {'min': 3, 'conf': 1} and 'ver' not in _b and 'conf' not in _c['ver'],
           '«confirmada por quien la organizó»: en la franja de lo comprobado y sólo en las confirmadas')
    finally:
        if _antes_c is None:
            _GENTE.pop('c', None)
        else:
            _GENTE['c'] = _antes_c

    # 🎯 «Ideal para…»
    ok(_ideales({'FFA': {'ideal': 'Quien  quiere competir'}, 'SR': {'desc': 'x'}, 'TFC': {'ideal': ' '}, 'EFA': {'ideal': 'a' * 90}, 'X': {'ideal': 'no'}}, {'X'})
       == {'EFA': 'a' * IDEAL_MAX, 'FFA': 'Quien quiere competir'} and _ideales(None) == {},
       '«Ideal para…»: sólo el servidor que lo escribió, hasta %d letras, y ninguno de Tier 4' % IDEAL_MAX)
    # 👥 el equipo de un evento
    _qe = _k_del_staff(lambda n: {'rubik': 'rubik', 'ana': 'ana'}.get(str(n).lower()), {'por': 'por'})
    ok(equipo_del_evento({'staff': {'jurado': [{'n': 'Ana'}, {'n': 'Nadie'}], 'host': [{'n': 'Rubik'}], 'org': [{'n': 'POR'}, {'n': 'Rubik'}]},
                          'jur': [{'v': [['Ana', 0], ['Rubik', 1]]}]}, _qe)
       == [{'k': 'por', 'puesto': 'organizador'}, {'k': 'rubik', 'puesto': 'organizador'}, {'k': 'rubik', 'puesto': 'host'},
           {'k': 'ana', 'puesto': 'jurado'}, {'k': 'rubik', 'puesto': 'jurado'}]
       and equipo_del_evento(None, _qe) == [] and equipo_del_evento({'staff': {'dj': [{'n': 'Nadie'}]}}, _qe) == [],
       'el equipo de un evento: por papel, sin repetir, y quien no tiene perfil no aparece')
    # 🎙️ el staff en el perfil
    _q = lambda n: {'rubik': 'rubik', 'ana 🇦🇷': 'ana'}.get(str(n).lower())  # noqa: E731
    _stp = staff_por_persona({'1': {'staff': {'host': [{'n': 'Rubik'}], 'jurado': [{'n': 'Rubik'}, {'n': 'Nadie'}], 'org': [{'n': 'POR'}]},
                                    'jur': [{'v': [['Rubik', 0], ['Ana 🇦🇷', 1]]}, {'v': [['Rubik', 1]]}]},
                              '2': {'staff': {'dj': [{'n': 'Rubik'}]}}, '_leeme': 'x'}, _q, {'por': 'por'})
    ok(_stp == {'ana': {'j': 1}, 'por': {'o': 1}, 'rubik': {'d': 1, 'h': 1, 'j': 1}},
       'el staff en el perfil: un evento cuenta una vez por papel, votar en #veredictos es ser jurado, y el que no compite '
       'también suma' + ('' if _stp.get('rubik') == {'d': 1, 'h': 1, 'j': 1} else ' ' + str(_stp)))

    # ⭐ con quién conversa cada uno (para «Gente para seguir»): los dos sentidos, de todos los chats, los últimos días
    _ch = _charla({'dias': {'2026-11-01': {'AAA': {'responde': {'ana>bea': 9}}},
                            '2026-11-20': {'AAA': {'responde': {'ana>bea': 1, 'cami>ana': 3, 'ana>ana': 5}}, 'BBB': {'responde': {'dora>ana': 2}}},
                            '2026-11-21': {'BBB': {'gente': 2}}}}, dias=2)
    ok(_ch == {'ana': ['cami', 'dora', 'bea'], 'bea': ['ana'], 'cami': ['ana'], 'dora': ['ana']},
       'con quién conversa cada uno: los dos sentidos, de todos los chats y sólo los últimos días (el 1/11 no cuenta)'
       + ('' if _ch.get('ana') == ['cami', 'dora', 'bea'] else ' ' + str(_ch)))

    # 🎮 «Cómo se juega acá»
    _an = [{'servidor': 'AAA', 'modalidad': m, 'cupos_texto': c, 'cuando': '2026-11-0%dT20:00:00' % i, 'ini': '2026-11-0%dT23:00:00Z' % i}
           for i, (m, c) in enumerate((('1VS1 30 segundos', '16'), ('1v1', '8-12'), ('PANDILLAS', ''), ('1 vs 1', '16')), 1)]
    _an += [{'servidor': 'BBB', 'modalidad': '1v1', 'cuando': '2026-11-01T20:00:00'}]
    import datetime as _dt0
    _cm = como_se_juega(_an, [{'servidor': 'AAA', 'canal': '#inscripciones'}] * 2,
                        {'AAA': {'invitaciones_inscripcion': [{'codigo': 'abc'}]}}, lambda x: x.get('ini'),
                        lambda s: _dt0.datetime.fromisoformat(str(s).replace('Z', '')) if s else None)
    ok(_cm == {'AAA': {'n': 4, 'mod': [['1v1', 3], ['Pandillas', 1]], 'cup': 16, 'ant': 3.0,
                       'ins': {'canal': '#inscripciones', 'link': 'https://discord.gg/abc'}}},
       '«Cómo se juega acá»: la modalidad que más juega, los cupos de siempre (el tope de «8-12»), 3 h antes y cómo anotarse; '
       'con un solo anuncio, nada' + ('' if _cm.get('AAA') else ' ' + str(_cm)))

    _SIN_RED[0] = True
    p = armar()
    perf = p.pop('_perfiles', None) or {}
    todas = p.pop('_llaves', None)
    # 🏟️ el detalle de las ligas tampoco viaja en el lobby (14/10/2026): las fechas van a `ligas.CLAVE_WEB`
    _lgd = p.pop('_ligas', None)
    p.pop('_tags', None)
    p.pop('_semanas', None)
    _due = p.pop('_duelos', None)
    _calf = p.pop('_calendario', None)
    _dvb = p.pop('_divisiones', None)
    _crs = p.pop('_caras', None)
    # 🧑 las caras de fuera de la tabla, aparte del lobby (29/11/2026): en el lobby, sólo su huella. ⚠️ Sin red (acá) no
    # hay ninguna —`_avatares()` las pide a Discord—: lo que se prueba es la forma, y que `avs` ya no esté en el lobby
    ok('avs' not in p and isinstance(_crs, list) and p.get('caras_v') == _caras_v(_crs)
       and all(isinstance(x, list) and len(x) == 2 and x[0] and '/' in str(x[1]) for x in _crs)
       and _caras_v([['A', '1/a']]) != _caras_v([['A', '1/b']]) and len(_caras_v([])) == 8,
       'las caras de fuera de la tabla van aparte, a `web:caras` (%d, %.1f KB comprimidas); en el lobby, su huella `%s`'
       % (len(_crs or []), len(__import__('gzip').compress(json.dumps({'v': p.get('caras_v'), 'avs': _crs or []},
                                                                      ensure_ascii=False, separators=(',', ':')).encode('utf-8'), 9)) / 1024.0,
          p.get('caras_v')))
    # ⚔️ el Ranking ELO en el lobby, sin `v` ni las últimas batallas: ésas van a `CLAVE_DIVISIONES` (09/11/2026)
    _dvl = p.get('div') or {}
    ok(_dvl.get('m') != 'elo' or ('v' not in _dvl and isinstance(_dvb, dict)
                                  and all(len(f) == 5 for gs in _dvl.get('d') or [] for g in gs or [] for f in g)),
       'el Ranking ELO viaja sin `v` ni las últimas batallas; ésas van aparte, a `web:divisiones`  (%d con batallas)'
       % len(_dvb or {}))
    # 📅 el calendario en el lobby, sólo desde `cal_desde`; la temporada entera, aparte (29/10/2026)
    ok(isinstance(_calf, list) and p.get('cal_desde', '').endswith('T00:00:00Z')
       and p.get('calendario') == [c for c in _calf if c['t'] >= p['cal_desde']],
       'el calendario del lobby es el de la temporada desde %s  (%d de %d); el resto va a `web:calendario`'
       % (p.get('cal_desde', '')[:10], len(p.get('calendario') or []), len(_calf or [])))
    # 🧲 LA LLAVE SUELTA Y UNA LLAVE POR EVENTO (16/11/2026, Dlx: «fíjate por qué hay algunos eventos sin llaves»): ver
    # `_sueltas()`. Con el calendario de verdad y con casos armados, los de ese día
    _vll = [c['ll'] for c in (_calf or []) if c.get('ll')]
    ok(len(_vll) == len(set(_vll)), 'ninguna llave sale dos veces en el calendario  (%d eventos con llave)' % len(_vll))
    import llaves_web as _LWs
    # 🏷️ LA PLANTILLA SIN LLENAR, CON EL NOMBRE QUE SE MUESTRA (punto 36, 19/11/2026): en la llave, en todas y en el
    # calendario de la llave que sale sola; el calendario que viene de un anuncio y `regs`, como estaban
    _rg = {'470': {'nombre': 'Inserte Nombre de la Compe'}, '596': {'nombre': 'ORDEN DEL CHYPHER'}}
    _cal = [{'ll': 470, 'n': 'Inserte Nombre de la Compe'}, {'ll': 596, 'n': 'LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #6'}]
    _vi = {'470': 'FREESTYLE LEAGUE', '596': 'LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #6'}
    _lv, _tv = _a_la_vista(_vi, _rg, {'470': dict(_rg['470'])}, {'470': dict(_rg['470']), '9': {'nombre': 'X'}}, _cal,
                           _LWs)
    ok(_lv['470']['nombre'] == 'FREESTYLE LEAGUE' and _tv['470']['nombre'] == 'FREESTYLE LEAGUE'
       and _tv['9']['nombre'] == 'X' and _cal[0]['n'] == 'FREESTYLE LEAGUE'
       and _cal[1]['n'] == 'LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #6' and _rg['470']['nombre'] == 'Inserte Nombre de la Compe'
       and (todas or {}).get('470', {}).get('nombre', 'FREESTYLE LEAGUE') == 'FREESTYLE LEAGUE',
       'la llave con la plantilla como nombre se muestra con el de su anuncio (#470 FREESTYLE LEAGUE), y su identidad queda')
    # 🏷️ Y EN TODO LO DEMÁS QUE LO MUESTRA, con el payload de verdad (revisión del 20/11/2026): el historial de cada
    # perfil (`_pf['e']`; con `_pf['e'][_n][0] = _v` → `pass` esto seguía verde) y lo que arma el muro —las
    # publicaciones de cada perfil (`mu`) y las de Publicaciones—, que lee datos/llaves_t1.json por su lado: Xubaru
    # «campeón de Inserte Nombre de la Compe» (#470), yinn de «DETALLES DEL EVENTO» (#531), Verc de «ORDEN DEL CHYPHER»
    # (#596), PichulaMc (#530), el «tercero» de Sin Limites y la caza de MCNadie a Makmah en el #530
    _pe = (perf or {}).get('e') or {}
    _pl = re.compile(r'inserte\s+nombre|detalles del evento|orden del ch|nombre (?:de la )?competencia', re.I)
    try:
        import muro as _MRs
        import muro_solos as _MSs
        _fu = _MRs._fuentes()
        _pubs = (_MRs.campeones(_fu['llaves'], _fu['instantes'])
                 + _MSs.de_llaves(_fu['llaves'], _fu['instantes'], None)[0] + _MRs.most_wanted(_fu['mw'], _fu['vis']))
        _malos = [(x.get('tipo'), x.get('ev')) for x in _pubs if _pl.search(str(x.get('ev') or ''))]
        _c470 = [x.get('ev') for x in _pubs if x.get('tipo') == 'campeon' and x.get('ll') == 470]
    except Exception as e:                               # noqa: BLE001
        _malos, _c470 = ['%s' % e], []
    _cz = [b['c'] for per in [((p.get('mw') or {}).get('b') or []) + ((p.get('mw') or {}).get('ant') or [])]
           for b in per if b.get('c')]
    ok(('470' not in _pe or _pe['470'][0] == 'FREESTYLE LEAGUE')
       and not [n for n, e in _pe.items() if e and _pl.search(str(e[0]))]
       and not _malos and _c470 in ([], ['FREESTYLE LEAGUE'])
       and not [c for c in _cz if _pl.search(str(c.get('ev') or ''))],
       'la plantilla tampoco en el historial de los perfiles (#470 «%s»), en el muro (%d con plantilla%s) ni en las '
       'cazas del Most Wanted' % ((_pe.get('470') or ['—'])[0], len(_malos), ': %s' % _malos[:3] if _malos else ''))

    # 👥 «N RAPEROS» EN EL PERFIL, LA GENTE Y NO EL FORMATO (punto 35, revisión del 20/11/2026): DISOBEY (CEU, 25/09, msg
    # 1553149282754760759) no suma y tiene 7 personas —LAST, Telmex y Krish juegan dos veces en cuartos— y 10 de formato;
    # el perfil de Trot decía «CEU · 10 raperos». Una que suma, o una que no suma sin `personas`, sigue con el formato
    _rdis = {'n': 154760759, 'nombre': 'DISOBEY', 'sv': 'CEU', 'fecha': '25/09', 'dia': '2026-09-25',
             'participantes': 10, 'ns': 1, 'personas': 7, 'pide': 8, 'rondas': [], 'tabla': [['Trot', 'Campeón', 0]],
             'links': ['https://discord.com/channels/1513624656538636459/1518202754294612028/1553149282754760759']}
    try:
        _edis = _perfiles([{'raw': 'Trot', 'n': 'Trot', 'k': 'trot'}], [], {'154760759': _rdis})['e']['154760759']
    except Exception as e:                               # noqa: BLE001
        _edis = ['%s' % e]
    ok(len(_edis) > 3 and _edis[3] == 7 and _edis[5] == 1
       and _raperos_de(dict(_rdis, ns=0)) == 10 and _raperos_de({k: v for k, v in _rdis.items() if k != 'personas'}) == 10,
       'el perfil dice la gente de la que no suma (DISOBEY: 7 raperos, no los 10 del formato), como `raperosDe()`  %s'
       % _edis)

    def _ll(nombre, sv, iso):
        ms = int(__import__('datetime').datetime.fromisoformat(iso + '+00:00').timestamp() * 1000)
        return {'nombre': nombre, 'sv': sv, 'dia': iso[:10], 'rondas': [],
                'links': ['https://discord.com/channels/1/2/%d' % ((ms - 1420070400000) << 22)]}
    _a = lambda nombre, sv, iso, mod='': {'nombre': nombre, 'sv': sv, 'cuando': iso, 'mod': mod}
    _casos = [
        ('«LLAVES PARA LA DISCORD STYLE 19», 24 minutos después', [_a('DISCORD STYLE 19', 'DDS', '2026-11-01T23:20:00')],
         {'584': _ll('LLAVES PARA LA DISCORD STYLE 19', 'DDS', '2026-11-01T23:44:00')}, ['584']),
        ('la de otro servidor, no', [_a('DISCORD STYLE 19', 'FFA', '2026-11-01T23:20:00')],
         {'584': _ll('LLAVES PARA LA DISCORD STYLE 19', 'DDS', '2026-11-01T23:44:00')}, [None]),
        ('con números que chocan, no (18 contra 19)', [_a('DISCORD STYLE 18', 'DDS', '2026-11-01T23:20:00')],
         {'584': _ll('LLAVES PARA LA DISCORD STYLE 19', 'DDS', '2026-11-01T23:44:00')}, [None]),
        ('una palabra propia en común, 8 minutos después', [_a('RAP SIN GROSERIAS (Venezuela version)', 'FDS', '2026-10-21T01:56:00')],
         {'522': _ll('RAP SIN GROSERIAS 2', 'FDS', '2026-10-21T02:04:00')}, ['522']),
        ('…pero 9 horas después, no', [_a('RAP SIN GROSERIAS (Venezuela version)', 'FDS', '2026-10-21T01:56:00')],
         {'522': _ll('RAP SIN GROSERIAS 2', 'FDS', '2026-10-21T10:56:00')}, [None]),
        ('con la hora de arranque, la llave armada 2 h antes (FINAL NACIONAL PLAZAS, URBF)',
         [dict(_a('FINAL NACIONAL PLAZAS RED BULL CABRANA', 'URBF', '2026-11-15T00:00:00'), sh=0)],
         {'645': _ll('RED BULL NACIONAL PLAZAS T.5', 'URBF', '2026-11-14T22:00:00')}, ['645']),
        ('…pero con la hora de publicación, 2 h antes no es de ese anuncio',
         [dict(_a('FINAL NACIONAL PLAZAS RED BULL CABRANA', 'URBF', '2026-11-15T00:00:00'), sh=1)],
         {'645': _ll('RED BULL NACIONAL PLAZAS T.5', 'URBF', '2026-11-14T22:00:00')}, [None]),
        ('el mismo nombre, tres días después (se corrió)', [_a('PRADERAP VOL.2', 'ACAD', '2026-10-24T20:52:00')],
         {'535': _ll('PRADERAP VOL.2', 'ACAD', '2026-10-27T20:02:00')}, ['535']),
        ('…pero no si en el medio se anunció otro de la serie',
         [_a('PRADERAP VOL.2', 'ACAD', '2026-10-24T20:52:00'), _a('PRADERAP VOL.3', 'ACAD', '2026-10-26T20:00:00')],
         {'535': _ll('PRADERAP VOL.2', 'ACAD', '2026-10-27T20:02:00')}, [None, None]),
        ('dos igual de cerca: ninguna', [_a('COMPE CHILL', 'URBF', '2026-10-26T00:15:00')],
         {'1': _ll('CHILL NOCHE', 'URBF', '2026-10-26T00:25:00'), '2': _ll('CHILL TARDE', 'URBF', '2026-10-26T00:05:00')}, [None]),
        # ⏱️ por la hora: nombres que no se parecen en nada
        ('por la hora: «El bosque de Artemisa» y la llave «GODZ», un minuto después', [_a('El bosque de Artemisa', 'SR', '2026-10-12T22:00:00')],
         {'460': _ll('GODZ', 'SR', '2026-10-12T22:01:00')}, ['460']),
        ('por la hora: «COMPE CHILL V.2» e «IDS V.3» (dos numeraciones: no chocan)', [_a('COMPE CHILL V.2', 'URBF', '2026-10-30T23:13:00')],
         {'549': _ll('IDS V.3', 'URBF', '2026-10-30T23:28:00')}, ['549']),
        ('por la hora: con dos llaves sueltas en la ventana, ninguna', [_a('COMPE CHILL V.2', 'URBF', '2026-10-30T23:13:00')],
         {'549': _ll('IDS V.3', 'URBF', '2026-10-30T23:28:00'), '550': _ll('OTRA', 'URBF', '2026-10-30T23:40:00')}, [None]),
        ('por la hora: con otro anuncio sin llave que también podría ser, ninguno',
         [_a('El bosque de Artemisa', 'SR', '2026-10-12T22:00:00'), _a('Otra compe', 'SR', '2026-10-12T22:10:00')],
         {'460': _ll('GODZ', 'SR', '2026-10-12T22:01:00')}, [None, None]),
        ('por la hora: más de 75 minutos, no', [_a('El bosque de Artemisa', 'SR', '2026-10-12T22:00:00')],
         {'460': _ll('GODZ', 'SR', '2026-10-12T23:30:00')}, [None]),
        # 📣 (revisión del 20/11/2026) lo que no es un evento, con un anuncio que de verdad no trae nada: «NUEVO DESTINO DE
        # RED BULL CREW!!!» (ACAD, 30/10, msg 1565813734583173327, sin formato ni premio); la llave es armada, 20 minutos
        # después. El caso de antes era «HORARIOS DE INSCRIPCION» sin su premio, y el anuncio real lo traía: va abajo
        ('por la hora: lo que no es un evento («NUEVO DESTINO DE RED BULL CREW», ACAD, sin formato ni premio), no',
         [_a('NUEVO DESTINO DE RED BULL CREW!!!', 'ACAD', '2026-10-30T19:44:45')],
         {'990': _ll('LA COMPE DE ACAD', 'ACAD', '2026-10-30T20:05:00')}, [None]),
        # y el de DDS del 10/11 tal cual era hasta el 17/11 (msg 1569819295305965670): con su premio es un evento, el de
        # MF DOOM Y MADLIB, y se lleva la #604 por la hora
        ('por la hora: «HORARIOS DE INSCRIPCION: ya» con su premio (DDS, 10/11) sí es un evento: se lleva la #604',
         [dict(_a('HORARIOS DE INSCRIPCION: ya', 'DDS', '2026-11-10T21:01:25'),
               pre='HONOR Y UN RECONOCIMIENTO EN EL APARTADO VITRINA (SI QUIERES PON EL Q QUIERAS)')],
         {'604': _ll('MF DOOM Y MADLIB EDICION 1', 'DDS', '2026-11-10T21:30:00')}, ['604']),
        # 📣 punto 39 (19/11/2026): con formato o premio, el nombre de `_NO_EVENTO` sí es un evento
        ('por la hora: «NUEVA TEMPORADA» 1V1 con premio sí es un evento (CEU, 01/11; «INICIO» 10 min después)',
         [dict(_a('NUEVA TEMPORADA', 'CEU', '2026-11-01T20:51:25', mod='1V1'), pre='+ 5PT DEL RANKING')],
         {'119233924': _ll('INICIO', 'CEU', '2026-11-01T21:01:55')}, ['119233924']),
        ('por la hora: …también con el premio solo (como la de CEU del 11/11)',
         [dict(_a('NUEVA TEMPORADA', 'CEU', '2026-11-01T20:51:25'), pre='SMEN DE BURRO Y PT PARA EL RANKING')],
         {'119233924': _ll('INICIO', 'CEU', '2026-11-01T21:01:55')}, ['119233924']),
        ('por la hora: …pero sin formato ni premio, no', [_a('NUEVA TEMPORADA', 'CEU', '2026-11-01T20:51:25')],
         {'119233924': _ll('INICIO', 'CEU', '2026-11-01T21:01:55')}, [None]),
        ('por la hora: el repetido de un evento que ya tiene su llave con ese nombre, no',
         [_a('GALACTICOS DEL FREESTYLE VOL.1', 'ACAD', '2026-11-12T22:33:00')],
         {'608': _ll('GALACTICOS DEL FREESTYLE VOL.1', 'ACAD', '2026-11-12T01:52:00'), '624': _ll('CUPO A LA MULTIVERS', 'ACAD', '2026-11-12T22:38:00')},
         [None]),
    ]
    for _que, _anns, _regs, _esp in _casos:
        _its = [dict(x) for x in _anns]
        _sueltas(_its, _regs, _LWs, '2026-12-01T00:00:00')
        _got = [str(i['llave']) if i.get('llave') else None for i in _its]
        ok(_got == _esp, 'la llave suelta: %s  (%s)' % (_que, _got))
    _r1 = reanuncio(_a('IRLANDA FREESTYLE', 'FRZ', '2026-10-27T23:33:00'), _a('- IRLANDA FREESTYLE -', 'FRZ', '2026-10-27T18:35:00'), _LWs)
    _r2 = reanuncio(_a('IRLANDA FREESTYLE', 'FRZ', '2026-10-28T03:33:00'), _a('- IRLANDA FREESTYLE -', 'FRZ', '2026-10-27T18:35:00'), _LWs)
    ok(_r1 and not _r2, 'el mismo nombre es el mismo evento hasta %d h después, no más  (a 5 h: %s, a 9 h: %s)' % (REANUNCIO_MISMO_H, _r1, _r2))
    # ⚔️ los duelos tampoco (29/10/2026): la lista va a `CLAVE_DUELOS` y la tabla lleva `du` para el Inicio
    _dk = {d['k']: d for d in (_due or [])}
    ok('duelos' not in p and isinstance(_due, list)
       and all(f['du'] == [_dk[f['k']]['g'], _dk[f['k']]['t']] for f in (p.get('tabla') or []) if f.get('k') in _dk),
       'los duelos no viajan en el lobby: van aparte, a `web:duelos`, y cada fila de la tabla trae su `du`  (%d con duelos)'
       % sum(1 for f in (p.get('tabla') or []) if f.get('du')))
    ok('ligas' not in p and not any('fechas' in x for x in (((_lgd or {}).get('lobby') or {}).get('ligas') or []))
       and (_lgd is None or (_lgd.get('lobby') is not None) == bool(_lgd.get('ligas') is not None)),
       'las ligas no viajan en el lobby: van aparte, a `web:ligas` (lo del Inicio en `lobby`, sin las fechas)')
    ok(isinstance(p.get('tabla'), list), 'arma la tabla  (%d)'
       % len(p.get('tabla') or []))
    # ▲▼ y «NUEVO» contra la foto del lunes (Dlx, 02/10/2026: «1. me gusta · 3. me gusta»)
    _g = [{'raw': 'Ana'}, {'raw': 'Beto'}, {'raw': 'Caro'}, {'raw': 'Dani'}]
    _t = [{'pos': 1}, {'pos': 2}, {'pos': None}, {'pos': 3}]
    movimientos(_t, _g, {'pos': {'Ana': 2, 'Beto': 1, 'Dani': 3}, 'o': {'Ana': 2, 'Beto': 1, 'Caro': 4, 'Dani': 3}})
    ok(_t[0].get('mv') == 1 and _t[1].get('mv') == -1 and 'mv' not in _t[2] and 'mv' not in _t[3],
       'las flechas: subió 1, bajó 1; sin número o sin cambio, nada')
    _dt0 = __import__('datetime')
    _vie = _dt0.datetime(2026, 10, 2, 18, 0, tzinfo=_dt0.timezone.utc)
    _pf = {'e': {'1': ['A', 'FFA', '2026-09-26T04:00:00Z'], '2': ['B', 'FFA', '2026-09-28T05:00:00Z'],
                 '3': ['C', 'FFA', '2026-09-28T03:00:00Z']},
           'p': {'ana': {'ev': [[1, 'Octavos', 1250], [2, 'Campeón', 10000]]}, 'beto': {'ev': [[2, 'Octavos', 1250]]},
                 'caro': {'ev': [[3, 'Octavos', 1250]]}}}
    _t4 = debutantes([{'k': 'ana'}, {'k': 'beto'}, {'k': 'caro'}, {'k': 'dani'}], _pf, ahora=_vie)
    ok([bool(f.get('nu')) for f in _t4] == [False, True, False, False],
       '«NUEVO» por el primer evento: del lunes 00:00 ET en adelante (el domingo 11 PM ET no)')
    # 🔴 cancelado con el anuncio en pie: le borraron la llave y no hubo otra (LA REDENCION, 03/10/2026)
    import llaves_web as _LWc
    _ms = lambda s: _dt0.datetime.fromisoformat(s).replace(tzinfo=_dt0.timezone.utc).timestamp() * 1000
    _ev = lambda i, n, sv, t, ll=0: {'t': t + 'Z', 'n': n, 'sv': sv, 'll': ll, 'jugado': 1 if ll else 0, 'fut': 0,
                                     'link': 'https://discord.com/channels/1/2/15560000000000000%02d' % i}
    _cc = [_ev(1, 'LA REDENCION', 'FFA', '2026-10-03T22:26:03'), _ev(2, 'TOKYO VOL 11', 'FFA', '2026-10-03T20:00:00'),
           _ev(3, 'COPA X', 'DDF', '2026-10-03T23:00:00', ll=7), _ev(4, 'NOCHE DE BARRAS', 'URBF', '2026-10-03T21:00:00'),
           _ev(5, 'LA REVANCHA', 'SR', '2026-10-03T21:00:00')]
    _b = lambda i, sv, pub, t, txt: {'id': str(i), 'sv': sv, 'pub': _ms(pub), 'ed': _ms(pub), 't': _ms(t), 'texto': txt}
    _vg = {'borradas': [_b(1, 'FFA', '2026-10-03T22:35:00', '2026-10-03T22:50:00', 'LA REDENCION 1VS1\nOCTAVOS\nA vs B'),
                        _b(2, 'FFA', '2026-10-03T20:10:00', '2026-10-03T20:30:00', 'TOKYO VOL 12\nOCTAVOS\nA vs B'),
                        _b(3, 'DDF', '2026-10-03T23:05:00', '2026-10-03T23:30:00', 'COPA X\nOCTAVOS\nA vs B'),
                        _b(4, 'URBF', '2026-10-03T21:05:00', '2026-10-03T21:20:00', 'NOCHE DE BARRAS\nOCTAVOS\nA vs B'),
                        _b(5, 'SR', '2026-10-03T21:05:00', '2026-10-04T00:55:00', 'LA REVANCHA\nOCTAVOS\nA vs B')],
           'llaves': [_b(9, 'URBF', '2026-10-03T21:25:00', '2026-10-03T21:25:00', 'NOCHE DE BARRAS\nOCTAVOS\nA vs B')]}
    _gd = {'eventos': {'15560000000000000099': {'n': 'VIEJO', 'sv': 'FFA', 't': '', 'auto': 1}}}
    _nc = _cancelados(_cc, _LWc, vigia=_vg, ahora_ms=_ms('2026-10-04T01:00:00'), guardados=_gd)
    ok([bool(c.get('can')) for c in _cc] == [True, False, False, False, False] and _nc == 1,
       'cancelado: la llave borrada sin otra sí; otra edición, la procesada, la vuelta a publicar y la de hace '
       '5 min no')
    _cm = [_ev(6, 'COPA CANCELADA', 'DDF', '2026-11-05T16:24:20'), _ev(7, 'COPA JUGADA', 'DDF', '2026-11-05T16:24:20', ll=9)]
    _nm = _cancelados(_cm, _LWc, ahora_ms=_ms('2026-11-05T17:00:00'), guardados={'eventos': {}},
                      vigia={'cancelados': [{'id': '1556000000000000006', 'por': 'mensaje'}, {'id': '1556000000000000007', 'por': 'mensaje'}]})
    ok([bool(c.get('can')) for c in _cm] == [True, False] and _nm == 1,
       'cancelado por un mensaje del organizador: sale «cancelado», salvo que su llave se haya procesado')
    _ct = [_ev(6, 'COMPE PANDILLAS', 'DDF', '2026-11-16T22:00:00'), _ev(7, 'OTRA', 'DDF', '2026-11-16T22:00:00')]
    _nt = _cancelados(_ct, _LWc, ahora_ms=_ms('2026-11-17T17:00:00'), guardados={'eventos': {}},
                      vigia={'estados': [{'id': '9', 'tipo': 'cancelado', 'evento': '1556000000000000006'},
                                         {'id': '8', 'tipo': 'pausado', 'evento': '1556000000000000007'}]})
    ok([bool(c.get('can')) for c in _ct] == [True, False] and _nt == 1,
       'y el «CANCELO COMPE» que llega después de la hora (está en `estados`, no en `cancelados`); el «en pausa» no')
    # ⚠️ LA SEMANA DEL ARRANQUE SALE DE `comun/temporada.py`, NO SE ESCRIBE. Este caso clavaba el 14/10, de cuando la
    # T1 arrancaba el 12/10; el 08/10 pasó a arrancar el 22/09 sin corte, `debutantes()` siguió a `FECHAS` y el chequeo
    # quedó rojo culpando al «NUEVO», que estaba bien (13/10/2026: los 5 de esa semana, iguales que a mano). Y la semana
    # siguiente SÍ marca: sin eso, esto pasaría también con un `debutantes()` que no marca a nadie.
    from comun import temporada as _TMP
    _d0 = _dt0.date.fromisoformat(_TMP.FECHAS[_TMP.ACTUAL][0])

    def _nu_el(d):
        a = _dt0.datetime(d.year, d.month, d.day, 18, 0, tzinfo=_dt0.timezone.utc)
        pf = {'e': {'9': ['X', 'FFA', (a - _dt0.timedelta(hours=1)).strftime('%Y-%m-%dT%H:%M:%SZ')]},
              'p': {'ana': {'ev': [[9, 'Octavos', 1250]]}}}
        return bool(debutantes([{'k': 'ana'}], pf, ahora=a)[0].get('nu'))
    ok(not _nu_el(_d0) and _nu_el(_d0 + _dt0.timedelta(days=7)),
       'y la semana del arranque (%s), a nadie: todos debutan en la temporada; la siguiente, sí'
       % _d0.strftime('%d/%m'))
    ok(_lunes(__import__('datetime').datetime(2026, 10, 5, 3, 59, tzinfo=__import__('datetime').timezone.utc)) == '2026-09-28'
       and _lunes(__import__('datetime').datetime(2026, 10, 5, 4, 1, tzinfo=__import__('datetime').timezone.utc)) == '2026-10-05',
       'la semana cambia el lunes a las 00:00 ET, no en UTC')
    # 🔑 LOS AKAS DE LA LLAVE EN VIVO (PARK JI SUNG -> Oasis): cada alias lleva
    # a alguien de la tabla, y ninguno es el nombre de otra persona
    from comun import respaldo as _rsp
    _ks = {f['k'] for f in p['tabla']}
    _ns = {_rsp._norm(f['n']) for f in p['tabla']}
    _al = p.get('alias') or {}
    ok(all(v in _ks for v in _al.values()) and not (set(_al) & _ns),
       'los alias llevan a un perfil y no pisan a nadie  (%d)' % len(_al))
    # 🔑 LOS LINKS VIEJOS: todas las llaves aparte, con su árbol, y ninguna
    # del lobby falta ahí
    ok(isinstance(todas, dict) and all(str(n) in todas for n in (p.get('llaves') or {})),
       'todas las llaves van aparte, para los links viejos  (%d)' % len(todas or {}))
    ok(all(all(len(b) >= 4 for R in (L.get('rondas') or []) for b in R.get('b') or [])
           for L in (todas or {}).values()),
       'y con el árbol que dibuja el cuadro')
    # 🔑 LA CLAVE DE LOS QUE SE LLAMAN IGUAL: cada fila que la trae lleva a
    # alguien de la tabla
    _kt = {f['k'] for f in p['tabla']}
    _fk = [f for L in (todas or {}).values() for f in (L.get('tabla') or []) if len(f) > 3]
    ok(all(f[3] in _kt for f in _fk),
       'las filas de los que se llaman igual llevan a un perfil  (%d)' % len(_fk))

    # 🔑 «VER LLAVES»: cada anuncio con `llave` tiene su llave en el
    # payload, y ninguna llave viaja sin un anuncio que la abra.
    _ll = p.get('llaves')
    _con = [x['llave'] for x in p.get('pasados') or [] if x.get('llave')]
    ok(isinstance(_ll, dict) and all(str(n) in _ll for n in _con),
       'las llaves de «Lo que pasó», una por anuncio  (%d)' % len(_con))
    ok(len(_ll) <= len(_con) + LLAVES_WEB,
       'y no más de %d aparte  (%d en total)' % (LLAVES_WEB, len(_ll)))
    ok(all(len(b) == 4 for L in _ll.values() for R in L['rondas'] for b in R['b']),
       'cada batalla trae de qué batallas viene (el árbol)')
    _cal = _calf if _calf is not None else (p.get('calendario') or [])
    ok(all(re_iso(c['t'][:19]) and c['t'].endswith('Z') for c in _cal),
       'el calendario viaja con instantes UTC  (%d)' % len(_cal))
    ok([c['t'] for c in _cal] == sorted(c['t'] for c in _cal),
       'y en orden')
    # ⚠️ EN EL PAYLOAD O EN `CLAVE_LLAVES`: desde el 27/09/2026 las viejas
    # no viajan en el lobby y la página las pide aparte (`llaveVieja()`)
    ok(all(str(c['ll']) in _ll or str(c['ll']) in (todas or {}) for c in _cal if c['ll']),
       'cada «ver llave» del calendario tiene su llave, en el payload o aparte')
    ok(p.get('eventos') == len(__import__('llaves_web').leer()),
       'los eventos son los procesados, no las participaciones  (%s)' % p.get('eventos'))

    # 🔑 LOS NUEVE SERVIDORES, con o sin gente en la T1, y cada uno con su
    # nombre y su logo. Ver `_servidores()`.
    _svs = {k: v for k, v in ((_json('datos', 'servidores.json') or {})
                              .get('servidores') or {}).items() if v.get('confirmado') and k not in _rec4()}
    _ps = {s['sv']: s for s in p.get('svs') or []}
    # 🚪 los de Tier 4: en su fila chica y sin nada de socio en la otra (26/12/2026)
    ok({x['sv'] for x in p.get('tambien') or []} == _rec4()
       and not [s for s in _rec4() if set(_ps.get(s) or {}) & {'tier', 'cu', 'redes', 'desc', 'miembros'} or (_ps.get(s) or {}).get('invita')],
       'los de Tier 4, sólo en «También los conocemos» (%d) y sin tier ni invitación' % len(_rec4()))
    ok(set(_svs) <= set(_ps), 'están los %d servidores confirmados  (%d)'
       % (len(_svs), len(_ps)))
    _de_mas = [s for s in _ps if s not in _svs and not _ps[s].get('n')]
    ok(not _de_mas, 'y ninguno sin confirmar que no tenga gente en la T1  %s'
       % (_de_mas or '—'))
    # 🪦 menos el que borraron de Discord (`ya_no_existe`, 02/01/2027): a ése no se le ofrece entrar
    ok(all(_ps[s].get('nombre') and bool(_ps[s].get('invita')) != bool(_svs[s].get('ya_no_existe')) for s in _svs if s in _ps),
       'cada uno con su nombre y su invitación, y sin ella el que ya no existe en Discord')
    _sin_logo = [s for s in _svs if s in _ps and not _ps[s].get('logo')]
    ok(not _sin_logo, 'y con su logo  %s' % (_sin_logo or '—'))
    # 🧭 el de un servidor del /setup, sin logo en el repo: su ícono de hoy (21/11/2026)
    _ic = {'NUE': '1300152346189496330/a_' + 'f' * 32, 'MAL': '13/abc'}
    ok(icono_cdn('NUE', iconos=_ic) == 'https://cdn.discordapp.com/icons/1300152346189496330/a_%s.png?size=256' % ('f' * 32)
       and icono_cdn('MAL', iconos=_ic) == '' and icono_cdn('OTRO', iconos=_ic) == '',
       'el logo de un servidor sin logo guardado es su ícono de Discord (y uno mal anotado, ninguno)')
    ok(all('miembros' not in s for s in p['svs']),
       'sin red no hay cantidad de miembros (sin dato no hay pieza)')
    # 🔢 `no` (18/11/2026): los que tienen número, por servidor y por país. Nunca más que `n`, y entre todos los países
    # (y entre todos los servidores) no pasan de `n_oficiales`, que es la misma cuenta para toda la Liga
    _no_mal = [x.get('sv') or x.get('cc') for x in (p.get('svs') or []) + (p.get('paises') or [])
               if not (isinstance(x.get('no'), int) and 0 <= x['no'] <= (x.get('n') or 0))]
    _no_of = p.get('n_oficiales') or 0
    ok(not _no_mal and sum(x['no'] for x in p.get('paises') or []) <= _no_of
       and sum(x['no'] for x in p.get('svs') or []) <= _no_of,
       'cada servidor y cada país dice cuántos tienen número (`no` <= `n`), y no suman más que `n_oficiales`  '
       '(%d en países, %d en servidores, de %d)  %s'
       % (sum(x.get('no') or 0 for x in p.get('paises') or []), sum(x.get('no') or 0 for x in p.get('svs') or []),
          _no_of, _no_mal or '—'))
    # 🏅 el tier de cada socio y qué le cuenta, igual que `datos/niveles.json` (Dlx, 13/11/2026)
    import tiers as _TT
    _nv = _json('datos', 'niveles.json') or {}
    _sc = _TT.sin('competitivo', _nv)
    _mal_tier = [s for s in _svs if s in _ps and (_nv.get('niveles') or {}).get(s) in (1, 2, 3)
                 and (_ps[s].get('tier') != _nv['niveles'][s] or _ps[s].get('cu', {}).get('c') != int(s not in _sc))]
    ok(not _mal_tier, 'cada socio con su tier y si cuenta para el Competitivo, como niveles.json  %s' % (_mal_tier or '—'))
    # 🎯 los eventos del Competitivo (`evc`) son un pedazo de los de la Temporada: nunca más, y sólo cuando difieren
    _evc_mal = [f['n'] for f in p['tabla'] if 'evc' in f and not (0 <= f['evc'] < (f['ev'] or 0))]
    ok(not _evc_mal, 'los eventos del Competitivo, menos que los de la Temporada cuando van  (%d con `evc`)  %s'
       % (sum(1 for f in p['tabla'] if 'evc' in f), _evc_mal or '—'))
    # y quien no está en el pool del Competitivo no jugó ninguno de Tier 1: 0, no sus eventos de Tier 3 (13/11/2026,
    # 75 personas de DDS, FDS y LKR). Contra el pool, no contra lo que hace `armar()`: así no se tapa con el mismo error
    _en_comp = {x.get('raw') for x in (_json('datos', 'competitivo_pool.json') or [])}
    _sin_t1 = [f for f in p['tabla'] if (f.get('ev') or 0) > 0 and f.get('n') not in _en_comp]
    _sin_t1_mal = [f['n'] for f in _sin_t1 if f.get('evc', f['ev']) != 0]
    ok(not _sin_t1_mal, 'sin fila en el Competitivo, 0 eventos de Tier 1 (%d en la tabla)  %s'
       % (len(_sin_t1), _sin_t1_mal[:5] or '—'))
    ok(len(p['tabla']) <= TOPE, 'y no pasa de %d filas' % TOPE)

    # 🔴 LA LETRA SIGUE LA MISMA PUERTA QUE LA CARTA. Si la web mostrara
    # el rango con 1 evento sería la cuarta pantalla diciendo otra cosa.
    con_letra = [f for f in p['tabla'] if f['rg']]
    flojos = [f for f in con_letra if (f['ev'] or 0) < 10]
    ok(not flojos, 'nadie con menos de 10 eventos trae letra  %s'
       % ([f['n'] for f in flojos][:4] or '—'))

    # 🔴 LA LETRA Y SU COLOR VAN JUNTOS, O NINGUNO. El color viaja en el
    # payload justamente para que `worker.js` no tenga su propia tabla de
    # rangos; si `rgc` se quedara vacío con `rg` puesto, la pastilla
    # saldría gris —o sea, el rango sin su color— y nadie se enteraría,
    # porque una pastilla gris se ve como una pastilla.
    sueltos = [f for f in p['tabla'] if bool(f.get('rg')) != bool(f.get('rgc'))]
    ok(not sueltos, 'cada letra viaja con su color  %s'
       % ([(f['n'], f.get('rg'), f.get('rgc')) for f in sueltos][:3] or '—'))
    # ⚠️ Y QUE EL SUBRANGO NO SE QUEDE SIN COLOR. `ACENTO` tiene ocho
    # claves y ningún `A+`: es la regla de `CLAUDE.md` —*«el signo cambia
    # la pastilla, no el color»*—. Un `.get('A+')` daría vacío justo para
    # los cuatro tramos que llevan signo.
    from comun.rangos import ACENTO as _AC
    malas = [r for r in ('A+', 'A', 'A−', 'B-', 'D+', 'SSS', 'E')
             if not _acento(r)]
    ok(not malas, 'los subrangos con signo también tienen color  %s'
       % (malas or '—'))
    ok(_acento('A+') == _AC['A'], 'y es el color de su tramo, no otro')
    ok(_acento('') == '', 'sin letra no hay color')

    # ⚠️ el orden es el `pos` del builder, no un segundo criterio
    pos = [f['pos'] for f in p['tabla'] if f['pos']]
    ok(pos == sorted(pos), 'la tabla va en orden de puesto')

    # 🔑 los próximos viajan como INSTANTE, no como «faltan N»
    ok(all(re_iso(x['cuando']) for x in p['proximos']),
       'los eventos viajan con su instante ISO  (%d)' % len(p['proximos']))

    # 🔴 QUE LOS PUNTOS SEAN LOS PUNTOS. La primera version pedia
    # `total`, que es **cuanta gente hay en el pool**, asi que la pagina
    # mostro a los 45 con «45 puntos» — todos iguales y ninguno cierto.
    # No fallaba: el campo existia y traia un numero.
    pool = _json('datos', 'temporada_pool.json') or []
    if pool and p['tabla']:
        # 🔴 EL #1 ES EL DE `pos`, QUE VA POR OVR, NO EL QUE MÁS PUNTOS TIENE (13/10/2026): esto comparaba contra el
        # máximo de puntos y andaba de casualidad mientras el primero en OVR era también el primero en puntos. A las
        # 10:37 PM Oasis pasó a ser #1 (OVR 95, 262.869) con Snow #2 (OVR 92, 277.483) y CI quedó rojo con la página
        # bien. Lo que se prueba sigue siendo lo mismo: que el campo son los PUNTOS de esa persona
        top = (min(pool, key=lambda x: x.get('pos') or 10 ** 9).get('pts') or 0)
        ok(p['tabla'][0]['pts'] == top,
           'el #1 trae los puntos del #1 del pool  (%s vs %s)'
           % (p['tabla'][0]['pts'], top))
        distintos = len({f['pts'] for f in p['tabla']})
        # ⚠️ con una sola persona no prueba nada, por eso el `if`
        if len(p['tabla']) > 3:
            ok(distintos > 1,
               'y no son todos el mismo numero (%d valores distintos)'
               % distintos)

    # 🎯 lo que lleva para la Competitiva son los eventos del Competitivo (Tier 1), no los de la Temporada (13/11/2026)
    _cev = {f['k']: f.get('evc', f.get('ev') or 0) for f in p['tabla']}
    _req_mal = [k for k, x in (perf.get('p') or {}).items() if k in _cev and (x.get('req') or {}).get('competitivo')
                and x['req']['competitivo'][0][0] != _cev[k]]
    ok(not _req_mal, 'la Competitiva cuenta los eventos de Tier 1 en el perfil, como el Competitivo  %s' % (_req_mal[:5] or '—'))
    # 🃏 ninguna camiseta de un servidor sin carta (15/11/2026: las de FFS, de antes de su Tier 3, seguían en R2 y se
    # mostraban en 132 perfiles). Contra `que_cambio.SERVIDORES`, la lista de los que tienen carta de Servidor
    import que_cambio as _QC2
    _svc_de = [s for x in (perf.get('p') or {}).values() if isinstance(x, dict)
               for s in (x.get('svc') or []) + ((x.get('f') or {}).get('svc') or [] if isinstance(x.get('f'), dict) else [])]
    _svc_mal = sorted({s for s in _svc_de if str(s).upper() not in _QC2.SERVIDORES})
    ok(not _svc_mal, 'las camisetas de cada perfil, sólo de servidores con carta (%d)  %s' % (len(_svc_de), _svc_mal or '—'))
    # 🔑 LOS PERFILES: uno por fila de la tabla, con sus requisitos, y desde el 13/10/2026 de TODOS los que jugaron (los de
    # más allá de la tabla, con su fila adentro: `_perfiles_extra()`)
    ok(set(perf.get('p') or {}) >= {f['k'] for f in p['tabla']} and len(perf.get('p') or {}) >= p['gente']
       and all(x.get('f') for k, x in (perf.get('p') or {}).items() if k not in {f['k'] for f in p['tabla']}),
       'un perfil por cada rapero que jugó, y el de afuera de la tabla con su fila  (%d de %d)'
       % (len(perf.get('p') or {}), p['gente']))
    ok(all(len(x['req'].get('pais') or []) == 3 for x in (perf.get('p') or {}).values() if 'req' in x),
       'y cada uno con las tres condiciones de País')
    _evs = {str(e[0]) for x in (perf.get('p') or {}).values() for e in x.get('ev') or []}
    ok(_evs <= set(perf.get('e') or {}), 'cada evento del historial tiene su nombre  (%d)'
       % len(_evs))
    # 🕐 cuándo se jugó cada evento (22/11/2026): el #435 se jugó el jueves 8/10 a las 8 PM ET y su llave salió a las
    # 12:01 AM del 9 (04:01Z). Manda el arranque del calendario si cae a un día del de la llave; si no, la llave
    _ms435 = 1791518498000   # 2026-10-09T04:01:38Z
    _jg = _jugados([{'ll': 435, 'jugado': 1, 't': '2026-10-09T00:00:00Z'}, {'ll': 9, 'jugado': 0, 't': '2026-10-01T00:00:00Z'},
                    {'ll': 7, 'jugado': 1, 't': 'mal'}])
    ok(_jg == {435: '2026-10-09T00:00:00Z'}
       and _cuando_ev(_ms435, '2026-10-08', _jg.get(435)) == '2026-10-09T00:00:00Z'
       and _cuando_ev(_ms435, '2026-10-08', None) == '2026-10-09T04:01:38Z'
       and _cuando_ev(_ms435, '2026-10-08', '2026-11-30T00:00:00Z') == '2026-10-09T04:01:38Z'
       and _cuando_ev(None, '', None) == '',
       'cada evento del perfil, por cuándo se jugó (el calendario) y no por cuándo se publicó la llave')
    _cal435 = [c for c in (p.get('calendario') or []) if c.get('ll') == 435]
    if _cal435 and '435' in (perf.get('e') or {}):
        ok(perf['e']['435'][2] == _cal435[0]['t'], 'y el #435 del perfil dice lo mismo que el calendario (%s)'
           % perf['e']['435'][2])
    ok('_perfiles' not in p, 'y no viajan en el lobby')
    ok(all('av' in f for f in p['tabla']) and not any(f['av'] for f in p['tabla']),
       'sin red nadie tiene avatar (la inicial)')
    ok(isinstance(p.get('actividad'), dict) and len(p['actividad'].get('dias') or []) == 14,
       'la actividad trae 14 días')
    ok(p.get('novedades') == [], 'sin red no hay novedades')
    ok(p.get('feed') == [], 'ni feed')
    _i = _ics([{'t': '2026-09-23T19:35:00Z', 'n': 'TOKYO; VOL, 11', 'sv': 'FFA', 'link': 'https://x'}])
    ok(_i.startswith('BEGIN:VCALENDAR\r\n') and 'DTSTART:20260923T193500Z' in _i and
       'TOKYO\\; VOL\\, 11' in _i and _i.endswith('END:VCALENDAR\r\n'),
       'el calendario .ics sale bien armado y escapado')
    ok(all(len(l.encode('utf-8')) <= 75 for l in _ics(_calf).split('\r\n')),
       'y ningún renglón pasa de 75 bytes (la regla de iCalendar)')
    ok(all(len(f.get('rch') or []) == 2 for f in p['tabla']), 'cada fila trae su racha actual/máxima')
    _rs = {'ʙʀᴏɴᴄᴇ ɪɪɪ 🥉': 'Bronce III', 'BRONCE': 'Bronce', '4': '', 'chill': '',
           'diamante tunesino a lo galatasaray': '',
           'Competencia De Ascenso Rango ᴘʟᴀᴛᴀ ɪɪɪ': 'Plata III · Ascenso'}
    ok(all(_rango_ev(a) == b for a, b in _rs.items()),
       'el rango del evento: los niveles sí, el texto suelto no  %s'
       % [(a, _rango_ev(a)) for a, b in _rs.items() if _rango_ev(a) != b])
    _sr = {'4': 'Rango 4', '3️⃣': 'Rango 3', 'RANGO 2': 'Rango 2', 'INSIGNIA': 'Rango Insignia',
           'chill': 'Chill', '7': '', 'rap': ''}
    ok(all(_rango_ev(a, 'SR') == b for a, b in _sr.items()),
       'y el de Snake Rap, que numera los suyos  %s'
       % [(a, _rango_ev(a, 'SR')) for a, b in _sr.items() if _rango_ev(a, 'SR') != b])
    _ks = [x['k'] for x in p['tabla']]
    ok(len(_ks) == len(set(_ks)), 'cada rapero de la tabla tiene su clave (%d repetidas)'
       % (len(_ks) - len(set(_ks))))
    _vk = sorted(x['k'] for x in p['tabla'] if x['n'].lower() == 'volk')
    # ⚠️ lo que importa es que no compartan clave: la tabla viaja cortada en 200 y uno de los dos puede quedar afuera
    # (pasó el 04/10/2026: sólo `volk-mx`, y con su sufijo, o sea separado)
    ok(len(_vk) <= 1 or len(set(_vk)) == len(_vk),
       'Volk y volk son dos: %s' % _vk)
    ok(_banderas('volk 🇨🇴') == ['co'] and _banderas('Snow') == [], 'las banderas de un nombre')
    _g = p.get('guia') or {}
    ok(len(_g.get('ovr') or []) == 5 and sum(w for _n, w in _g['ovr']) == 100,
       'la guía trae los cinco pesos del OVR, y suman 100')
    ok(len(_g.get('score') or []) == 5 and sum(x[3] for x in _g['score']) == 100,
       'y las cinco dimensiones del Score, con nombre (ninguna quedó sin explicar)')
    ok(_limpio_md('# 🏆 HOLA <:CorazonLleno:152933862521543> @everyone\n▬▬▬\n**chau**')
       == ['🏆 HOLA', 'chau'], 'el texto de Discord sale sin su formato')
    # 🕐 02/11/2026: el anuncio de los MES AWARDS salió con «<t:1793833200:R>» en crudo
    ok(_limpio_md('Cierra <t:1793833200:R>.\n> Cierra el <t:1793833200:F>')
       == ['Cierra el miércoles 4 de noviembre a las 6:00 PM (hora del este).',
           'Cierra el miércoles 4 de noviembre a las 6:00 PM (hora del este)'], 'y la hora de Discord, escrita en hora del este')
    ok(_org('@!    MMC.') == 'MMC.', 'y el organizador sin la arroba')
    # 👥 los organizadores de a uno (14/10/2026): viajan sólo si dicen otra cosa que `org`
    ok(_os({'organizador': 'FLENNZS LEWITO AX', 'orgs': [{'n': 'FLENNZS'}, {'n': 'LEWITO'}, {'n': 'AX'}]})
       == {'os': ['FLENNZS', 'LEWITO', 'AX']}
       and _os({'organizador': 'Kravitz', 'orgs': [{'n': 'Kravitz', 'id': '1'}]}) == {}
       and _os({'organizador': '', 'orgs': [{'n': 'Velatz', 'id': '5'}]}) == {'os': ['Velatz']} and _os({}) == {},
       'los organizadores de a uno: «FLENNZS + LEWITO + AX» son tres, y si es uno solo no se repite')
    # 📋 un nombre por formato, de la forma de la llave antes que del texto (Dlx, 14/10/2026)
    _b1 = {'r': 'Cuartos', 'b': [[['Ana', 'Beto'], 'Ana', '']]}
    _be = {'r': 'Cuartos', 'b': [[['Ana, Cami', 'Beto, Dani'], 'Ana, Cami', '']]}
    ok(formato_evento({'nombre': 'NAVE DE EXTERMINACION 1', 'rondas': [_b1]}) == 'Nave de funa'
       and formato_evento({'nombre': 'SNAKE ARENA', 'rondas': [{'r': '5 vidas', 'b': []}]}) == '5 vidas'
       and formato_evento({'nombre': 'X', 'rondas': [{'r': 'Llave de ganadores', 'b': []}]}) == 'Doble eliminación'
       and formato_evento({'nombre': 'LA REDENCIÓN', 'rondas': [_be]}, 'Pandillas · LA REDENCION VOL.4') == 'Pandillas'
       and formato_evento({'nombre': 'DESGRACIAS EN TOKYO VOL 18 2VS2', 'rondas': [_be]}) == '2 vs 2'
       and formato_evento({'nombre': 'COPA', 'rondas': [_b1]}, '1 🆚 1 · COPA') == '1 vs 1'
       and formato_evento({'nombre': 'COPA', 'rondas': [_b1]}, '⚔️  1v1 · COPA') == '1 vs 1'
       and formato_evento({'nombre': 'SNAKE INSIGNIA', 'rondas': [_b1]}, '4x4 3E Libre') == '1 vs 1'
       and formato_evento({'nombre': 'COPA', 'rondas': [_be]}) == 'Por equipos'
       and formato_evento({'nombre': 'COPA', 'rondas': [_b1]}, 'SURVIVAL  MULTIVERSE · X') == 'Survival multiverse',
       'los formatos: la nave, el 5 vidas y la doble eliminación por su forma; pandillas por su anuncio; «1 🆚 1» y '
       '«1v1» son el mismo, y «4x4» no es de equipos')
    # 🔑 LAS ENCUESTAS: qué se vota y hasta cuándo, SIN Discord IDs (esos van
    # sólo a KV, para el Worker: ver `main()` y `bot/encuestas.py`)
    _en = p.get('enc') or []
    ok(all(e.get('id') and e.get('hasta') and isinstance(e.get('op'), list) for e in _en),
       'las encuestas traen qué se vota y hasta cuándo  (%d)' % len(_en))
    # 🏟️ `sv` SÍ, COMO SIGLA: las de los MES AWARDS de un servidor lo llevan (`mes_awards.encuestas()`) y `para_kv()`
    # arma con ESTA lista quién vota cada una; sacarlo dejaría votar a cualquiera. Lo que no puede viajar es lo que
    # `sv` era hasta el 28/09 —de qué servidor era cada Discord ID, un mapa—. Contar `sv` como prohibido puso CI en
    # rojo el 02/11/2026, en cuanto volvieron a salir esas encuestas
    ok(not any('yo' in e for e in _en) and
       not any(isinstance(e.get('sv'), (dict, list)) or str(e.get('sv') or '').isdigit() for e in _en) and
       not any(str(o).isdigit() and len(str(o)) >= 15 for e in _en for o in e.get('op') or []),
       'y ningún Discord ID viaja en el payload (el `sv` de las de un servidor es su sigla)')
    ok(json.dumps(p, ensure_ascii=False) and True, 'el payload es JSON')
    # 📏 COMPACTO, COMO LO SUBE `subir()` (09/11/2026): esto medía con los espacios de `json.dumps` por defecto —«, » y
    # «: »— y a KV va con `separators=(',', ':')`, así que contaba ~0,8 KB comprimidos que nunca viajan
    crudo = json.dumps(p, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    tam = len(crudo)
    # ⚠️ KV admite 25 MB por valor; el problema no es ese sino que el
    # payload viaja entero en CADA visita.
    # 🔑 Y LO QUE VIAJA ES LO COMPRIMIDO (03/10/2026): Cloudflare lo manda en brotli, ~30 KB de los 150 de JSON. Este
    # chequeo medía el JSON sin comprimir contra 120 KB y estaba en rojo desde que la tabla pasó a 200 filas, sin que
    # cambiara nada para quien abre la página. Se mide con gzip (algo peor que brotli: el tope queda del lado seguro)
    import gzip
    comp = len(gzip.compress(crudo, 9))
    # ⚠️ 45.000 HASTA EL 14/10/2026, Y SE PASÓ POR 56 BYTES esa noche (44,0 KB): Ligas, el Writing y las misiones nuevas
    # entraron juntas, más los eventos de ese día. Se sube a 50.000, que es 1 KB más por visita. Si vuelve a pasarse, lo
    # que se muda primero es `ligas` (3,3 KB): ya tiene su ruta (`/api/ligas`, la KV `web:ligas`)
    # ⚠️ Y SE PASÓ OTRA VEZ EL 20/10/2026, por 73 bytes (48,9 KB): las llaves de los servidores que no suman (3.90) entran
    # al lobby para el calendario y «Ver llave». Se sube a 52.000 —2 KB más por visita— y ES LA ÚLTIMA VEZ: lo próximo es
    # mudar `ligas`, que lo leen ocho lugares de la página (perfil, ranking, salón, ligas, el título y el Dashboard)
    # ✅ Y SE MUDÓ EL 25/10/2026 (46,7 KB). ⚠️ SE PASÓ OTRA VEZ EL 29/10/2026 a las 8:45 PM ET (50,9 KB) y NO se subió:
    # se mudó `duelos` (4,7 KB, lo leían dos lugares). Lo que crece sin techo es el `calendario` —toda la temporada,
    # ~1,6 KB por semana—: si vuelve a pasarse, lo próximo es dejar en el lobby sólo sus últimas semanas
    # ✅ Y SE HIZO ESA MISMA NOCHE: el lobby trae el calendario desde `cal_desde` (`CAL_DIAS`) y la temporada entera va a
    # `web:calendario`. Con eso ya no queda ninguna clave que crezca sola con la temporada
    # 🔴 Y QUEDABA UNA: SE PASÓ OTRA VEZ EL 08/11/2026 (50,9 KB) y NO se subió. Medido contra `datos/` del 30/10 y el
    # 01/11: +6,2 KB `div`, porque el Ranking ELO (desde el 26/10) es de toda la temporada y suma a cada uno que juega
    # un 1v1 (397 personas). Se sacaron del lobby `div.v` (2,9 KB, nadie lo lee en modo ELO) y las últimas batallas de
    # cada fila (3,7 KB, van a `web:divisiones`), y esto pasó a medir compacto como se sube (0,8 KB): 51,0 → ~43,7 KB.
    # ⚠️ El costo del Worker NO es el tope: `/lobby?json=1` reenvía lo de KV sin parsear (telemetría del 08/11, 24 h:
    # 114 corridas, ninguna de 10 ms o más; en local, 1,3 ms a 243 KB y +0,25 ms cada 50 KB). Lo caro es la bajada de
    # quien mira, en cada visita: el lobby real (con caras y novedades) pesaba 68,3 KB en brotli. Lo que sigue creciendo
    # es la gente con ELO (~8 bytes por persona) y los eventos de 28 días a medida que entran servidores
    # 🔴 Y SE PASÓ EL 18/11/2026 (52.043 B, 50,8 KB) y NO se subió. No fue ningún commit de código: medido con el mismo
    # código en `82c56598b` (el último verde) el lobby ya pesaba 51.771 B, a 229 del tope, y los datos de los ciclos de
    # esa noche (+134 `llaves`, +104 `mis`, +43 `div`) lo pasaron. O sea que llevaba días sin holgura. Se mudó lo que la
    # página no dibuja: `mis.total` traía la suma de TODAS las personas (345, 2,4 KB comprimidos) y `Misiones` sólo
    # muestra las diez de arriba, así que ahora viaja con esas diez y sus empatados (`misiones.top_total()`):
    # 52.043 → 50.344 B, 1,6 KB de holgura, y una clave menos que crece con la gente.
    # ⚠️ NO SE TOCÓ `cv` (2,8 KB de `tabla`, el hash de las cuatro cartas de cada fila) aunque es lo más grande que
    # queda sin comprimir: es el `?v=` de cada carta y acortarlo hace que todos los navegadores bajen todas otra vez
    # (`_compactas()`). Tampoco `rivales` (2,2 KB: lo leen la diapositiva del Inicio y las batallas de una llave en vivo)
    # ni `LLAVES_WEB`, de la que dependen los campeones de hoy y «tus últimos» de Eventos. Si vuelve a pasarse y no hay
    # otra cosa que la página no dibuje, ahí hay que decidir; pero con 1,6 KB de holgura no es para esta semana
    # 🔴 Y SE PASÓ OTRA VEZ EL 21/11/2026 a las 3:36 PM ET (50,9 KB), con la CI roja en TODOS los commits de la tarde —y la
    # CI roja tapa las demás alarmas—. Ningún commit de código: entre el último verde (31d80bcb6, 3:03 PM) y el primero rojo
    # sólo entraron dos ciclos. Medido clave por clave: todo lo que pesa lo dibuja la página (`tabla` 20 KB, `llaves` 7,
    # `calendario` 6, `div` 4,6, `mw` 2,9, `rivales`, `svs`, `alias`, `insignias`…), así que no había nada que sacar sin
    # mudar dónde lo lee la página. Se subió a 54.000 un rato (la 7.66) y Dlx contestó *«dale»* a mudar: ✅ el catálogo de
    # `insignias` (1,6 KB) ya no viaja en el lobby, va con la página (`web/src/insignias_catalogo.json`), y el tope
    # vuelve a 52.000. Lo próximo que se puede mudar así, si se vuelve a pasar: `mw` (2,9 KB, lo leen el Ranking y la Tienda)
    # 🔴 Y OTRA VEZ EL 22/11/2026 a la 1:50 AM ET (51,4 KB), también sólo con ciclos de por medio (el último verde, db11fd278,
    # 8:47 PM). Se sube a 54.000 otro rato para que la CI vuelva a avisar de lo demás; lo que corresponde es mudar `mw`
    # como se mudaron las insignias (Dlx ya dijo «dale» a mudar)
    # 🎯 Y SE PASÓ POR TERCERA VEZ EL 23/11/2026 a las 6:50 PM ET (52,9 KB), otra vez sólo con ciclos de por medio. Medido:
    # `mw` lo lee el Inicio en ~12 lugares, así que no se muda entero; lo que crecía con cada evento era `mw.ce` (quién
    # cazó a quién en cada llave, 49 llaves, 0,75 KB) y sólo lo lee la vista de la llave: ✅ va adentro de cada llave
    # (ver el final de `armar()`). El tope se queda en 54.000; lo próximo, si vuelve a pasarse: `mw.caz` entero sólo para
    # el Ranking (el Inicio dibuja 5)
    ok('ce' not in (p.get('mw') or {}) and all(isinstance(L.get('mw', []), list) for L in (todas or {}).values()),
       'la caza de cada llave viaja en su llave (`mw`), no en el `mw` del lobby  (%d llaves con caza)'
       % sum(1 for L in (todas or {}).values() if L.get('mw')))
    _cz = (p.get('mw') or {}).get('caz') or []
    # (los enteros pueden no tener clave: quien cazó sin perfil en la Liga, «tambaggio»)
    ok(all((isinstance(c, list) and len(c) == 2 and c[0]) or (isinstance(c, dict) and c.get('n')) for c in _cz)
       and _caz_compacto({'k': 'a', 'n': 'A', 'cc': 'ar', 'sv': 'FFA', 'pts': 9, 'caz': 1}, {'k': 'a', 'n': 'A', 'cc': 'ar', 'sv': 'FFA', 'caz': 1}) == ['a', 9]
       and isinstance(_caz_compacto({'k': 'a', 'n': 'A', 'pts': 9, 'caz': 2}, {'k': 'a', 'n': 'A', 'caz': 1}), dict),
       'los cazadores de la tabla viajan [clave, cobrado] y los demás enteros  (%d de %d compactos)'
       % (sum(1 for c in _cz if isinstance(c, list)), len(_cz)))
    # 🔴 Y POR CUARTA VEZ EL 29/11/2026 a las 12:08 AM ET (52,8 KB = 54.067 bytes, 67 de más), otra vez sólo con ciclos de
    # por medio (los commits de esa noche no tocan el lobby). Medido clave por clave lo público: `tabla` 21,7 KB, `avs`
    # 12,6 (las caras de los que no están en la tabla: un ID y un hash cada una, que no se comprimen, y crecen con cada
    # persona nueva), `llaves` 6,5, `mis` 5,3, `div` 4,3, `calendario` 3,3. Se sube a 56.000 para que la CI vuelva a avisar
    # de lo demás; lo que corresponde es sacar `avs` del lobby: cambian poco, así que van en su propia ruta y la página las
    # guarda un día (liga.js y datos.js las leen al armar el mapa de caras)
    # ✅ Y SE SACÓ EL MISMO 29/11/2026 (`CLAVE_CARAS`, `/api/caras`)... ⚠️ PERO ESTE NÚMERO NO BAJA, Y NO ES QUE NO SIRVIÓ:
    # esto arma el lobby SIN RED (`_SIN_RED`), y sin red `_avatares()` no trae ninguna cara, así que `avs` acá siempre fue
    # `[]` —y las filas de la tabla, sin su `av`—. Los 12,6 KB eran del lobby publicado, que es el que pesa en cada visita y
    # el que sí bajó; lo que mide la CI es lo demás. Medido acá ese día: 53.923 bytes, `tabla` 15,2 KB, `llaves` 6,4, `mis`
    # 6,1, `div` 5,7, `calendario` 4,2. Por eso el tope se queda en 56.000 en vez de bajar a 50.000 (daría rojo hoy): si
    # vuelve a pasarse, hay que mudar una de ésas, no las caras
    ok(comp < 56000, 'y pesa poco: %.1f KB comprimido (%.1f KB de JSON)' % (comp / 1024.0, tam / 1024.0))
    # 📏 POR QUINTA VEZ, EL 01/01/2027 (56.0xx): los MES AWARDS de diciembre suman 27 encuestas (0,9 KB) del 1 al 10 de cada mes. No se
    # subió el número: se ordenaron `rivales` y `alias`, que dan lo mismo y pesan menos. Y el 02/01/2027, 12 bytes de más otra vez: se
    # sacaron los dos nombres repetidos adentro de cada rivalidad (1,5 KB; ver `_rivales()`)
    _rv = p.get('rivales') or {}
    ok(all(k.count('|') == 1 and isinstance(v, list) and len(v) == 2 and sum(v) >= 2 for k, v in _rv.items()),
       'cada rivalidad viaja como [ganados de uno, ganados del otro]  (%d)' % len(_rv))
    # 🪪 el nombre de antes lleva a la persona, como en la tabla; y el que no es alias de nadie, a sí mismo
    import rankings as _RK_
    _c0 = _RK_.canon
    try:
        _RK_.canon = lambda q: {'Mito': 'Lizeninn', 'Otro': 'NoEsta'}.get(q, q)
        _dq = _quien([{'raw': 'Lizeninn', 'full': 'Lizeninn 🇲🇽', 'cc': 'mx'}, {'raw': 'SOL', 'full': 'SOL🇵🇪', 'cc': 'pe'},
                      {'raw': 'Otro', 'full': 'Otro', 'cc': ''}])
        ok(_dq('Mito') == _dq('Lizeninn') == 'lizeninn' and _dq('Otro') == 'otro' and _dq('Nadie') is None and _dq('SOL🇵🇪') == 'sol',
           'los eventos guardados con el nombre de antes están en su perfil')
    finally:
        _RK_.canon = _c0
    ok(_compactas({'temporada': 'a1', 'pais': 'd4'}) == 'a1...d4' and _compactas({}) == '',
       'las versiones de las cartas viajan compactas, en el orden de `CARTAS`')
    # 🏆 el campeón de plaza, por el @ de «Mis redes» y nunca por el nombre
    _pf = {'p': {'a': {'redes': [['instagram', 'https://www.instagram.com/Ermi.SJL/', 'x']]},
                 'b': {'redes': [['instagram', 'https://instagram.com/p/abc']]}, 'c': {'n': 'Ermi'}}}
    _pz = {'plazas': [{'ig': 'rapstyle_sjl', 'nombre': 'Rap Style', 'ciudad': 'Lima', 'cc': 'pe'}],
           'campeones': {'ermi.sjl': [{'p': 'rapstyle_sjl', 'f': '2026-11-21'}, {'p': 'no_esta', 'f': '2026-11-30'}],
                         'abc': [{'p': 'rapstyle_sjl', 'f': '2026-11-01'}]}}
    ok(campeones_plaza(_pf, _pz) == 1 and _pf['p']['a'].get('plz') == [['Rap Style', 'Lima', 'pe', '2026-11-21', 'rapstyle_sjl']]
       and 'plz' not in _pf['p']['b'] and 'plz' not in _pf['p']['c'],
       'el campeón de plaza va a quien tiene ese @ en sus redes (un link a un post no es un @, el nombre no cuenta)')

    print('\n  %s\n' % ('todo ok' if not mal else '🔴 %d problema(s)' % mal))
    return 1 if mal else 0


def re_iso(s):
    import re
    return bool(re.match(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}', str(s or '')))


def main():
    if '--auto' in sys.argv:
        return _self_check()
    p = armar()
    perf = p.pop('_perfiles', None) or {}
    todas = p.pop('_llaves', None) or {}
    ligas_det = p.pop('_ligas', None)
    tags_det = p.pop('_tags', None)
    sem_det = p.pop('_semanas', None)
    due_det = p.pop('_duelos', None)
    cal_det = p.pop('_calendario', None)
    div_det = p.pop('_divisiones', None)
    caras_det = p.pop('_caras', None)
    redes_ok = _con_redes(perf) is not None
    if redes_ok:
        _con_campeones_plaza(perf)
    print('\n══ LO QUE VA A LA WEB ══\n')
    print('   temporada %s · %d en el padrón del pool' % (p['temporada'],
                                                          p['gente']))
    print('   %d fila(s) de ranking · %d evento(s) por venir'
          % (len(p['tabla']), len(p['proximos'])))
    for f in p['tabla'][:5]:
        print('      #%-3s %-16s %-5s %8s pts  %s'
              % (f['pos'], f['n'][:16], f['sv'], f['pts'], f['rg'] or '—'))
    for x in p['proximos']:
        print('      ⏳ %-30s %s' % (x['nombre'][:30], x['cuando']))
    tam = len(json.dumps(p, ensure_ascii=False).encode('utf-8'))
    print('\n   payload: %.1f KB' % (tam / 1024.0))
    if '--aplicar' not in sys.argv:
        print('\n   (simulacro: no subí nada — agregá `--aplicar`)\n')
        return 0
    okk = subir(p, solo_si_cambio='--siempre' not in sys.argv)
    if okk is None:
        print('\n   ✓ ya estaba igual arriba: no gasté una escritura')
    else:
        print('\n   %s' % ('✅ subido a KV como `%s`' % CLAVE if okk
                             else '🔴 no pude subirlo'))
    # 🔑 EL CALENDARIO PARA GOOGLE, tal cual: el Worker lo reenvía sin armarlo
    # ⚠️ con la temporada entera (`cal_det`), no con lo que viaja en el lobby: quien lo sumó a Google ve todo
    ok3 = _subir_crudo('web:ics', _ics(cal_det if cal_det is not None else p.get('calendario')))
    print('   %s' % ('✓ calendario .ics: igual' if ok3 is None else
                     '✅ calendario .ics subido' if ok3 else '🔴 no pude subir el .ics'))
    # 🔑 EL MURO DE PUBLICACIONES: lo que pasa en la Liga y los anuncios de
    # todos los servidores. Aparte del lobby, en `web:muro`; ver `bot/muro.py`
    try:
        import muro as _MR
        ok6, n6 = _MR.publicar(p, subir, perf)
        print('   %s' % ('✓ muro: igual (%d publicaciones)' % n6 if ok6 is None else
                         '✅ muro subido (%d publicaciones)' % n6 if ok6 else '🔴 no pude subir el muro'))
        # 📰 Y LAS DE CADA UNO, EN SU PERFIL (Dlx, 13/10/2026: «no todas claramente pero con la opción de ver todas»):
        # las de toda la temporada, adentro de los perfiles (`mu`), que ya se suben sólo si cambiaron
        if perf.get('p'):
            n7 = 0
            for k, xs in _MR.de_cada_uno(p).items():
                if k in perf['p']:
                    perf['p'][k]['mu'] = xs
                    n7 += 1
            print('   ✓ publicaciones en %d perfiles' % n7)
    except Exception as e:                               # noqa: BLE001
        print('   🔴 el muro: %s' % str(e)[:80])
    # 🔑 LAS ENCUESTAS PARA EL WORKER, que valida cada voto contra esto: qué
    # se vota, hasta cuándo, y de qué servidor es cada uno (la regla del ×2).
    # ⚠️ CON DISCORD IDs, por eso va sólo a KV y nunca al payload. Y aunque no
    # haya ninguna abierta: así lo que cerró deja de aceptar votos.
    try:
        import encuestas as _E
        ok5 = subir(_E.para_kv(lista=p.get('enc') or []), solo_si_cambio='--siempre' not in sys.argv,
                    clave=_E.CLAVE_KV)
        print('   %s' % ('✓ encuestas: iguales' if ok5 is None else '✅ encuestas subidas (%d abiertas)'
                         % len(p.get('enc') or []) if ok5 else '🔴 no pude subir las encuestas'))
    except Exception as e:                               # noqa: BLE001
        print('   🔴 las encuestas: %s' % str(e)[:80])
    # 🗳️ «¿QUIÉN GANA LA LIGA?» PARA EL WORKER (Dlx, 14/10/2026): qué ligas se votan, entre quiénes (su tabla) y hasta
    # cuándo. Sale de la misma `ligas` del payload, así la página y el Worker ven las mismas opciones. Sólo si cambió:
    # cambia cuando entra una batalla. Ver `ligas.para_kv()` y `validarVotoLiga()` en bot/avisos.js
    try:
        import ligas as _LG
        ok8 = subir(_LG.para_kv((ligas_det or {}).get('lobby')), solo_si_cambio='--siempre' not in sys.argv, clave=_LG.CLAVE_KV)
        print('   %s' % ('✓ quién gana las ligas: igual' if ok8 is None else '✅ quién gana las ligas, subido'
                         if ok8 else '🔴 no pude subir quién gana las ligas'))
        # 🔔 lo nuevo de cada liga, para quien la sigue (17/10/2026): aparte, para el vigía (`ligasSeguidas()`). Sólo si
        # cambió: cambia cuando entra un resultado o una fecha
        nov = ligas_det.pop('_nov', None) if ligas_det else None
        if nov is not None:
            ok10 = subir(_LG.para_nov({'nov': nov}), solo_si_cambio='--siempre' not in sys.argv, clave=_LG.CLAVE_NOV)
            print('   %s' % ('✓ lo nuevo de las ligas: igual' if ok10 is None else '✅ lo nuevo de las ligas, subido'
                             if ok10 else '🔴 no pude subir lo nuevo de las ligas'))
        # 🏟️ qué canales mira el vigía de las batallas (`ligasRonda()` en bot/avisos.js). Sólo si cambió: casi nunca
        vg = _LG.para_vigia()
        if vg['lista']:
            ok11 = subir(vg, solo_si_cambio='--siempre' not in sys.argv, clave=_LG.CLAVE_VIGIA)
            print('   %s' % ('✓ los canales de las ligas: igual' if ok11 is None else '✅ los canales de las ligas, subidos'
                             if ok11 else '🔴 no pude subir los canales de las ligas'))
        # 🏟️ Y EL DETALLE DE CADA LIGA (las fechas y el flyer), aparte del lobby: lo pide la página al abrir Ligas
        if ligas_det:
            ok9 = subir(ligas_det, solo_si_cambio='--siempre' not in sys.argv, clave=_LG.CLAVE_WEB)
            print('   %s' % ('✓ el detalle de las ligas: igual' if ok9 is None else '✅ el detalle de las ligas, subido'
                             if ok9 else '🔴 no pude subir el detalle de las ligas'))
    except Exception as e:                               # noqa: BLE001
        print('   🔴 las ligas: %s' % str(e)[:80])
    # 🛡️ DE QUÉ SERVIDOR ES CADA LLAVE (16/11/2026), `{n: SV}`: el Worker lo mira para que el staff de un servidor corrija
    # sólo SUS llaves (`socioLlave()` en bot/avisos.js). Sólo si cambió: cambia cuando entra una llave
    try:
        llsv = llaves_sv()
        if llsv:
            okl = subir(llsv, solo_si_cambio='--siempre' not in sys.argv, clave=CLAVE_LLAVES_SV)
            print('   %s' % ('✓ de qué servidor es cada llave: igual' if okl is None else '✅ de qué servidor es cada llave, subido'
                             if okl else '🔴 no pude subir de qué servidor es cada llave'))
    except Exception as e:                               # noqa: BLE001
        print('   🔴 de qué servidor es cada llave: %s' % str(e)[:80])
    # 🏷️ LOS TAGS DE CADA UNO, aparte del lobby (`_tags_de()`): sólo si cambió, que es cuando alguien cambia de TAG
    if tags_det:
        okt = subir({'de': tags_det}, solo_si_cambio='--siempre' not in sys.argv, clave=CLAVE_TAGS)
        print('   %s' % ('✓ los TAGs de cada uno: igual' if okt is None else '✅ los TAGs de cada uno, subidos'
                         if okt else '🔴 no pude subir los TAGs de cada uno'))
    # 🏆 LAS COMPETENCIAS DE LA SEMANA, aparte del lobby: cambian con cada evento y cada cierre de semana
    try:
        _cw = _competencias_web()
        if _cw:
            okc = subir(_cw, solo_si_cambio='--siempre' not in sys.argv, clave=CLAVE_COMPETENCIAS)
            print('   %s' % ('✓ las competencias: igual' if okc is None else '✅ las competencias, subidas'
                             if okc else '🔴 no pude subir las competencias'))
    except Exception as e:                               # noqa: BLE001
        print('   🔴 las competencias: %s' % str(e)[:80])
    # 📈 LAS SEMANAS DE CADA UNO, aparte del lobby (`_semanas_de()`): cambian con cada evento, como el lobby
    if sem_det:
        oks = subir(sem_det, solo_si_cambio='--siempre' not in sys.argv, clave=CLAVE_SEMANAS)
        print('   %s' % ('✓ las semanas de cada uno: igual' if oks is None else '✅ las semanas de cada uno, subidas'
                         if oks else '🔴 no pude subir las semanas de cada uno'))
    # 🧑 LAS CARAS DE FUERA DE LA TABLA, aparte del lobby (29/11/2026): sólo si cambió, que es cuando entra alguien nuevo o
    # alguien cambia su foto. `v` es la misma huella que viaja en el lobby (`caras_v`): la página la compara con la suya
    if caras_det is not None:
        okcr = subir({'v': p.get('caras_v') or _caras_v(caras_det), 'avs': caras_det},
                     solo_si_cambio='--siempre' not in sys.argv, clave=CLAVE_CARAS)
        print('   %s' % ('✓ las caras de fuera de la tabla: iguales' if okcr is None else
                         '✅ las caras de fuera de la tabla, subidas (%d)' % len(caras_det)
                         if okcr else '🔴 no pude subir las caras de fuera de la tabla'))
    # 📅 LA TEMPORADA ENTERA DEL CALENDARIO, aparte del lobby (que trae sólo desde `cal_desde`): sólo si cambió, que es
    # cuando entra o cambia un evento
    if cal_det is not None:
        okk2 = subir({'calendario': cal_det}, solo_si_cambio='--siempre' not in sys.argv, clave=CLAVE_CALENDARIO)
        print('   %s' % ('✓ el calendario entero: igual' if okk2 is None else '✅ el calendario entero, subido (%d)'
                         % len(cal_det) if okk2 else '🔴 no pude subir el calendario entero'))
    # ⚔️ EL RANKING DE DUELOS, aparte del lobby: sólo si cambió, que es cuando entra una llave con duelos. Aunque esté
    # vacío: así una lista que se vació no queda vieja arriba
    if due_det is not None:
        okd = subir({'duelos': due_det}, solo_si_cambio='--siempre' not in sys.argv, clave=CLAVE_DUELOS)
        print('   %s' % ('✓ los duelos: igual' if okd is None else '✅ los duelos, subidos (%d)' % len(due_det)
                         if okd else '🔴 no pude subir los duelos'))
    # ⚔️ LAS ÚLTIMAS BATALLAS DEL RANKING ELO, aparte del lobby (09/11/2026): sólo si cambió, que es cuando entra una
    # batalla 1v1. `None` fuera del modo ELO: ahí no se escribe nada
    # 🧪 Y LA PRUEBA EN SOMBRA DEL ELO NUEVO (20/11/2026), en la MISMA clave (`prueba`): sólo la mira la página con
    # `?prev=elo`. Cambia cuando entra un evento, igual que las batallas: no suma escrituras de KV ni rutas al Worker
    div_pr = _div_prueba()
    if div_det is not None or div_pr:
        val = {'b': div_det or {}}
        if div_pr:
            val['prueba'] = div_pr
        okb = subir(val, solo_si_cambio='--siempre' not in sys.argv, clave=CLAVE_DIVISIONES)
        pr_txt = ' · y la prueba del ELO nuevo' if div_pr else ''
        if okb is None:
            print('   ✓ las batallas del ELO%s: igual' % pr_txt)
        elif okb:
            print('   ✅ las batallas del ELO, subidas (%d)%s' % (len(div_det or {}), pr_txt))
        else:
            print('   🔴 no pude subir las batallas del ELO%s' % pr_txt)
    # 🔑 LOS PERFILES, CON EL MISMO DIFF-WRITER: cambian cuando entra una
    # llave, no en cada corrida. Si fallan, el lobby ya está arriba.
    ok2 = None
    if perf.get('p') and not redes_ok:
        print('   · perfiles: no los subo sin las redes (ver arriba)')
    elif perf.get('p'):
        ok2 = subir(perf, solo_si_cambio='--siempre' not in sys.argv, clave=CLAVE_PERFILES)
        print('   %s' % ('✓ perfiles: ya estaban iguales' if ok2 is None else
                         '✅ perfiles subidos (%d) a `%s`  %.1f KB'
                         % (len(perf['p']), CLAVE_PERFILES,
                            len(json.dumps(perf, ensure_ascii=False)) / 1024.0)
                         if ok2 else '🔴 no pude subir los perfiles'))
    # 🔑 TODAS LAS LLAVES, para los links viejos: cambian cuando entra un
    # evento, así que casi nunca gastan una escritura
    if todas:
        ok4 = subir(todas, solo_si_cambio='--siempre' not in sys.argv, clave=CLAVE_LLAVES)
        print('   %s' % ('✓ llaves: ya estaban iguales' if ok4 is None else
                         '✅ llaves subidas (%d) a `%s`  %.1f KB'
                         % (len(todas), CLAVE_LLAVES,
                            len(json.dumps(todas, ensure_ascii=False)) / 1024.0)
                         if ok4 else '🔴 no pude subir las llaves'))
        # 📦 y cada una suelta, para abrir una vieja sin bajarlas todas (ver `subir_llaves_sueltas`). Si falla, la
        # página cae a `/api/llaves`, que es lo de arriba: nada se rompe, sólo pesa más
        ls = subir_llaves_sueltas(todas)
        print('   %s' % ('🟡 las llaves sueltas: no pude leer R2 (la página usa la de todas)' if ls is None else
                         '✓ las llaves sueltas: iguales' if ls == (0, 0) else
                         '✅ las llaves sueltas: %d subida(s), %d borrada(s)' % ls))
    print('')
    return 0 if okk is not False else 1


if __name__ == '__main__':
    raise SystemExit(main() or 0)
