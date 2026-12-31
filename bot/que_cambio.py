# -*- coding: utf-8 -*-
"""QUIEN CAMBIO EN EL POOL, Y QUE CARTA LE QUEDO VIEJA.

    python bot/que_cambio.py            quien y que carta
    python bot/que_cambio.py --lista    los nombres, para pasar a otro script
    python bot/que_cambio.py --sellar   marca el estado actual como dibujado

🔴 SIN ESTO, «MANTENERSE SOLO» CUESTA UNA HORA Y MEDIA POR EVENTO.

La regla de `docs/arquitectura.md` es **«redibujar solo lo que cambio»**:
son 2.000 minutos de Actions al mes y una tanda completa son ~26, asi que
redibujar todo despues de cada evento se come el 40 % del mes para que el
99 % de las cartas salga identica.

Pero «lo que cambio» no se sabia. `bot/rehacer.py --cambiaron` contesta
solo por la **foto** —mira `git status` sobre `_avatares/`— y no por los
datos: si a alguien le cambia el Score, su tarjeta queda vieja y nada lo
dice. Este modulo contesta por los datos.

NO ES «CAMBIO ALGO»: ES «QUE CARTA»
------------------------------------
Un cambio en `pts` **solo** afecta a la Temporada; uno en `score` afecta a
las cuatro. Eso no se adivina: esta medido en
`datos/campos_por_carta.json`, que genera
`herramientas/que_pide_cada_carta.py` envolviendo el pool en un dict que
anota cada clave que alguien le pide y **dibujando las cuatro cartas de
verdad**.

⚠️ SE USA LA MEDICION, NO UNA LISTA A MANO. Una lista escrita de «que
campo usa cada carta» se queda vieja el dia que un generador pide uno
nuevo, y el sintoma seria **una tarjeta que no se redibuja**: el error
mas silencioso posible en un pipeline cuyo trabajo es redibujar.

⚠️ Y SI EL CAMPO NO ESTA EN EL MAPA, SE REDIBUJAN LAS CUATRO. Un campo
que nadie midio puede ser uno nuevo; darlo por «no lo usa nadie» es
apostar a que la medicion esta al dia. Se prefiere trabajar de mas.

EL SELLO
--------
`datos/cartas_selladas.json` guarda **un hash por persona y por carta**,
del estado que tenia la ultima vez que esa carta se dibujo y subio.

⚠️ HASHES Y NO EL POOL ENTERO, POR DOS RAZONES. Va **commiteado** —si
Actions es quien dibuja, el sello tiene que sobrevivir entre corridas y
el repo es donde vive lo que sobrevive—, asi que guardar los dos pools
completos en cada corrida infla el historial para siempre: son ~200 KB
contra ~10. Y el diff de git pasa a ser legible: se ve **que persona y
que carta** cambio, que es exactamente la pregunta.

⚠️ SE SELLA DESPUES DE SUBIR, NO ANTES. Al reves, una corrida que falla
en el medio deja el sello diciendo que todo se dibujo y **los cambios se
pierden para siempre**: la proxima corrida no ve diferencia. Es el mismo
orden que `sheet/procesar_entrada.py` usa con el contador de eventos.

⚠️ Y SE PUEDE SELLAR SOLO LO QUE SE SUBIO: `--sellar konan axinu`. Una
tanda que redibuja a cuatro y sube tres no puede sellar las cuatro.
"""
import io
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, BASE)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

from comun import huella_codigo                           # noqa: E402

# ⚠️ NO EMPIEZA CON PUNTO Y VA COMMITEADO. Nacio como
# `datos/.pool_dibujado.json` y eso estaba mal por dos motivos: un
# archivo oculto que hay que versionar se pasa por alto —y si no viaja
# con el repo, Actions arranca sin sello y redibuja todo cada vez—, y
# guardaba los dos pools enteros, ~200 KB por corrida en el historial
# para siempre.
SELLO = os.path.join(BASE, 'datos', 'cartas_selladas.json')
MAPA = os.path.join(BASE, 'datos', 'campos_por_carta.json')

# como se llama cada carta en el mapa medido -> como se llama en R2
COMO_R2 = {'Temporada': 'temporada', 'Competitiva': 'competitivo',
           'Servidor': 'servidor', 'Pais': 'pais'}
TODAS = sorted(COMO_R2.values())

#: las camisetas de la Servidor —diez desde FFS, 28/09/2026; once desde DDF, 03/10; doce desde la ACADEMIA, 04/10—. Una sola lista:
#: `bot/pipeline.py` la importa de acá, porque el sello y el dibujo tienen que
#: ver las mismas.
#: 🔴 SIN FDS NI LKR (26/10/2026): son socios SIN carta de Servidor (`sinCarta` en bot/worker.js) y no tienen fondo en
#: `03_Servidor/disenos/todos_sv.DEFS`. Estaban acá desde que entraron (20/10), así que a quien juega en uno de los dos
#: el generador le moría con «no conozco el servidor "FDS"» y se llevaba puesta su Servidor ENTERA, en cada vuelta: la
#: vuelta del 26/10 a las 12:22 AM tuvo 36 fallas así. Un servidor sin carta no va en esta lista
#: 🔴 Y PASÓ OTRA VEZ CON DDS (Tier 3, sin carta): entró acá el 08/11/2026 con su alta (4.39) y desde esa tarde cada
#: `dibujar` tuvo 1 a 6 fallas, siempre la Servidor de la tanda entera; los de esa tanda no se sellaban y volvían a la cola
#: cada media hora (el 09/11, ~384 minutos de runner). Ahora el self-check compara esta lista con `todos_sv.DEFS`
#: 🃏 Y SIN FFS DESDE EL 15/11/2026: es Tier 3 (Dashboard, 20/10) y Dlx, a si su carta de Servidor se quedaba, «Sacarla».
#: Su fondo sigue en `todos_sv.DEFS`, sin usar. Esta lista es además la que deja pasar las camisetas que la gente ya tiene
#: en R2 (`svc` en `subir_datos.py` y `subir_web.py`): una de un servidor que salió de acá no se ofrece ni se muestra
#: 🎤 Y DDS VUELVE EL 02/12/2026, ahora CON carta: el dueño de DDS eligió la A, «el escenario» (`los_nueve.dds_def()`), y
#: su fondo está en `todos_sv.DEFS`. Entra con su escudo (`comun/escudos_cuad/sv_dds.png`) y sin `sinCarta` en el Worker
SERVIDORES = ('ACAD', 'CH', 'DDF', 'DDS', 'DRA', 'EFA', 'FFA', 'FRZ', 'FTN', 'FVS', 'SR', 'TFC', 'TWR', 'URBF')


def camisetas(quienes):
    """`{quien: [servidores]}`: las camisetas de la Servidor que alguien puede pedir.

    🔴 SE DIBUJABAN LAS NUEVE PARA TODOS, Y SE PIDEN CUATRO COMO MUCHO. `/card`
    abre la camiseta del servidor donde escribiste, y sólo se puede escribir
    donde está el bot (`datos/bot_en.json`: DRA, FFA, Snake Rap y Urban
    Freestyle) y donde está la persona (`datos/servidores_de.json`). Medido el
    25/09/2026: la Valen salió en las nueve estando en tres, y el redibujo de
    esa noche eran 382 personas × 10 pasadas. Las otras cinco camisetas no las
    podía abrir nadie.

    🔴 Y ENTRA AL SELLO DE LA SERVIDOR (`huellas()`). Si no, quien entra a un
    servidor —o el bot a uno nuevo— no tenía su camiseta nunca: el dibujo
    miraba esta lista y el sello no. Lo encontró la revisión del 25/09/2026.

    ⚠️ SIN LOS DOS ARCHIVOS SE DIBUJAN TODAS: sin saber dónde está cada uno,
    se dibuja de más antes que de menos. Y quien no figura en ningún lado se
    queda con la propia: `/card` cae en ésa si falta la camiseta.
    """
    bot_en, donde = _j('datos', 'bot_en.json'), _j('datos', 'servidores_de.json')
    if not bot_en or donde is None:
        return {q: list(SERVIDORES) for q in quienes}
    try:
        sys.path.insert(0, os.path.join(BASE, 'sheet'))
        import construir_padron as _PAD
        id_de = {p.get('raw'): str(p.get('discord_id') or '') for p in _PAD.cargar()}
    except Exception:                                    # noqa: BLE001
        return {q: list(SERVIDORES) for q in quienes}
    out = {}
    for q in quienes:
        suyos = set(donde.get(id_de.get(q, ''), []) or [])
        out[q] = [sv for sv in SERVIDORES if sv in bot_en and sv in suyos]
    return out


def casa_sin_carta(quienes):
    """🏠 `{quien: camiseta}` de quienes VIVEN en un servidor sin carta (FDS, LKR; ver `SERVIDORES`): su carta propia no se
    puede dibujar, porque ese servidor no tiene fondo, y hace de propia la camiseta del servidor donde más jugó, o `None` si
    no tiene ninguna. El servidor de cada uno sale de donde lo saca `03_Servidor/generar.py`: el pool, y si no está,
    `datos/servidores_de.json`.

    🔴 POR QUÉ. `generar.py` dibuja a todos los de una llamada en un solo proceso, así que uno solo de éstos le revienta a
    todos con `KeyError: 'FDS'`. Del 26/10 al 04/11/2026: unas 40 cartas Servidor sin salir en cada vuelta, esas personas sin
    sellar y otra vez a la cola con todas sus cartas. Y el ciclo en verde: `corre()` lo anotaba y seguía."""
    pool = {c.get('raw'): c.get('sv') or '' for c in (_j('datos', 'competitivo_pool.json') or [])}
    donde = _j('datos', 'servidores_de.json') or {}
    try:
        sys.path.insert(0, os.path.join(BASE, 'sheet'))
        import construir_padron as _PAD
        id_de = {p.get('raw'): str(p.get('discord_id') or '') for p in _PAD.cargar()}
    except Exception:                                    # noqa: BLE001
        id_de = {}
    casa = {q: pool[q] if q in pool else (donde.get(id_de.get(q, ''), []) or [''])[0] for q in quienes}
    sin = [q for q, sv in casa.items() if sv and sv not in SERVIDORES]
    if not sin:
        return {}
    jugo = (_j('datos', 'por_servidor.json') or {}).get('gente') or {}
    cam = camisetas(sin)
    # a igual cantidad de eventos, DRA: es el centro de la Liga, y todo verificado está ahí
    return {q: max(cam.get(q) or [None], key=lambda s: ((jugo.get(q, {}).get(s) or {}).get('ev', 0), s == 'DRA')) for q in sin}


def _j(*p):
    ruta = os.path.join(BASE, *p)
    if not os.path.exists(ruta):
        return None
    with io.open(ruta, encoding='utf-8') as f:
        return json.load(f)


def estado():
    """{persona: {'c': {...}, 't': {...}}} — los DOS pools, por separado.

    🔴 LOS DOS, Y NO FUSIONADOS. La primera version juntaba los dos en un
    dict y copiaba **solo `seg` y `ter`** del de temporada. Eso dejaba sin
    vigilar `pts`, `oro`, `pod`, `racha`, `srv`, `sem`, `caz`, `czd` y
    `sob`, que viven **unicamente** ahi — o sea que un cambio de puntos no
    disparaba nada, y la carta que hay que redibujar cuando cambian los
    puntos es justo la Temporada.

    ⚠️ Y NO SE PUEDEN FUSIONAR: los dos pools tienen `score`, `ovr`,
    `pos`, `total`, `wr` y `rango` con **valores distintos** —uno es el de
    temporada y el otro el competitivo— asi que fusionar pisa uno con el
    otro y esconde la mitad de los cambios. Separados, un cambio en
    cualquiera de los dos se ve.
    """
    comp = _j('datos', 'competitivo_pool.json') or []
    temp = {x['raw']: x for x in (_j('datos', 'temporada_pool.json') or [])}
    out = {}
    for x in comp:
        # `av` se saca a proposito: cambia de hash sin que cambie la foto,
        # y quien sabe si la cara cambio es `bot/rehacer.py --cambiaron`,
        # que compara los BYTES. Dejarla aca redibujaria todo por nada.
        c = {k: v for k, v in x.items() if k != 'av'}
        t = {k: v for k, v in (temp.get(x['raw']) or {}).items() if k != 'av'}
        out[x['raw']] = {'c': c, 't': t}

    # 🔑 QUÉ CARTAS PUEDE TENER CADA UNO, carta por carta (`verificados.puede()`): se marca acá (`cartas`) y lo
    # lee `emitibles()`. Desde el 05/10/2026 (Dlx: «C», «B»): sin verificarse ninguna, la Temporada pide además el
    # nivel 1 del Pase, y quien ya las tenía las conserva hasta la T1. Reemplaza a «las LIBRES» del 29/09/2026.
    #
    # ⚠️ SIN `datos/verificados.json` NO SE MARCA A NADIE, la regla de
    # `verificados.cargar()`: sin saber quién pasa, no se filtra.
    try:
        import sys as _s
        for _d in ('bot', 'sheet'):
            if os.path.join(BASE, _d) not in _s.path:
                _s.path.insert(0, os.path.join(BASE, _d))
        import verificados as _V
        import construir_padron as _PAD
        verif, _c = _V.cargar()
        if verif is not None:
            idx = _PAD.por_nombre()
            for nom, ent in out.items():
                p = idx.get(_PAD.norm(nom)) or {}
                # 🔑 DESDE EL 05/10/2026, CARTA POR CARTA (`verificados.puede()`): sin verificarse ninguna, la
                # Temporada con el nivel 1 del Pase, y quien ya las tenía las conserva hasta la T1 (Dlx: «C», «B»)
                ent['cartas'] = [c for c in TODAS if _V.puede(p, verif, c)]
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude marcar qué cartas puede tener cada uno (%s)' % str(e)[:60])

    # 🔴 Y LOS QUE PASAN EL PORTON PERO NO ESTAN EN NINGUN POOL. Sin esto
    # el ciclo **no los ve existir**: `cambios()` compara contra este
    # dict, no los encuentra, y decide que no hay nada que dibujar.
    #
    # Medido el 22/09/2026, con el pool en cero por el reset: 319 pasan
    # el porton y **235 no tenian su carta de Servidor**, que es la que
    # el bot muestra por defecto y la unica sin requisito. El ciclo
    # informaba «nada cambió» todos los días, con razón desde su punto de
    # vista: para él no existía nadie.
    #
    # ⚠️ Es la cuarta vez que aparece la misma forma en un día —ver
    # `03_Servidor/generar._los_de_cero()`, `subir_datos.armar()` y el
    # inventario de R2—: **quién debe tener carta salía de una lista que
    # no es «quién debe tener carta»**. Acá la lista era el pool
    # competitivo, que mide desempeño, no identidad.
    #
    # ⚠️ PERO NO ENTRAN VACIOS, Y ESA ERA LA MITAD QUE FALTABA. La
    # primera versión los metía con `{'c': {}, 't': {}}`, y entonces
    # `huellas()` —que hashea los campos medidos de cada carta— les daba
    # a los 319 **el mismo hash**, porque todos los campos son `None`.
    # O sea: su carta se dibujaba una vez y después el sello no podía
    # ver **ningún** cambio. El día que a alguien le carguen el país, su
    # Servidor tiene que cambiar de bandera y no se enteraría.
    #
    # Sería una cache que no mira nada, que es exactamente lo que este
    # repo acaba de arreglar en las Bloqueadas.
    #
    # Entran con lo único que su carta sí dibuja: el país y en qué
    # servidores están — los dos campos que `_los_de_cero()` usa.
    try:
        import sys as _s
        _s.path.insert(0, os.path.join(BASE, 'bot'))
        _s.path.insert(0, os.path.join(BASE, 'sheet'))
        import verificados as _V
        import construir_padron as _PAD
        import subir_datos as _SD
        verif, _c = _V.cargar()
        donde = _j('datos', 'servidores_de.json') or {}
        if verif is not None:
            for p in _PAD.cargar():
                nom = p.get('raw') or ''
                if not nom or nom in out or not _V.pasa(p, verif):
                    continue
                svs = donde.get(str(p.get('discord_id') or '')) or []
                # 🎟️ y la Temporada «sin jugar» de quien llegó al nivel 1 del Pase sin haber jugado (Dlx, 05/10/2026:
                # «3. A»): la dibuja `01_Temporada/exportar_png.py` con «—» en los números
                # 👑 el dueño, las cuatro aunque no juegue (Dlx, 25/10/2026: «I should have all the cards»): la Competitiva y la de
                # País se dibujan «sin jugar» (`02_Competitivo/exportar_png._dueno_sin_jugar()`, `04_Pais/generar.cargar()`)
                _todas = TODAS if str(p.get('discord_id') or '') == _V.DUENO else ('servidor', 'temporada')
                out[nom] = {'fuera': 1, 't': {}, 'cartas': [c for c in _todas if _V.puede(p, verif, c)],
                            'c': {'raw': nom,
                                  'cc': _SD._cc_de(p.get('pais')),
                                  # ⚠️ el MISMO servidor que dibuja la Temporada «sin jugar»: el primero que no es DRA
                                  # (`_sin_jugar()` de 01_Temporada/exportar_png.py). Con `svs[0]` —casi siempre
                                  # DRA— cambiar de servidor no cambiaba el sello y la carta se quedaba con el escudo
                                  # viejo (revisión del 05/10/2026)
                                  'sv': next((x for x in svs if x != 'DRA'), svs[0] if svs else ''),
                                  'svs': ','.join(sorted(svs))}}
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude sumar los de fuera del pool (%s)' % str(e)[:60])
    return out


def mapa_viejo():
    """Generadores tocados DESPUES de medir el mapa. Lista de rutas.

    🔴 EL MAPA ES UNA CACHE Y SU FALLO ES EL MAS SILENCIOSO DE TODOS.
    `datos/campos_por_carta.json` dice que campo usa cada carta, y con
    eso este modulo decide **que redibujar**. Si un generador empieza a
    pedir un campo nuevo y el mapa no se volvio a medir, ese campo no
    dispara nada: la carta se queda vieja **para siempre** y el ciclo
    informa «nada cambio» todos los dias.

    ⚠️ No se avisa por antiguedad sino por **causa**: el mapa esta viejo
    exactamente cuando un generador cambio despues de medirlo. Un umbral
    de dias grita cuando no pasa nada y calla cuando si.

    🔴 Y LA CAUSA SE MIDE POR HUELLA, NO POR mtime. Hasta el 21/09/2026
    esto comparaba `os.path.getmtime` de cada `.py` contra el del JSON,
    y **un `git checkout` le pone a todos la hora del checkout**: en
    Actions, que es justamente donde corre el ciclo desatendido, esta
    funcion no detectaba nada nunca. La huella viaja dentro del JSON,
    asi que sobrevive al clone.

    ⚠️ ESTO NO ES LO MISMO QUE LA HUELLA DEL SELLO, aunque use la misma
    cuenta. El sello pregunta «¿hay que redibujar?» y ya se contesta
    solo. Esto pregunta «¿el mapa campo→carta se quedo corto?», que es
    peor y mas callado: si un generador empieza a pedir un campo nuevo y
    el mapa no lo sabe, **ese campo no dispara nada nunca mas**.

    🔴 Y ES UNA PISTA, NO LA RESPUESTA (04/11/2026). Mira TODO el codigo de la
    carta y `comun/` entera, asi que no dice si se pidio algo nuevo: del 19/10
    al 04/11 dio las cuatro en los 14 commits con codigo de cartas, y solo uno
    sumo un campo. Por eso ni CI ni el ciclo la usan: lo que avisa es medir
    (`herramientas/que_pide_cada_carta.py --auto`, `alertar.mapa_corto()`).

    Devuelve las cartas cuyo codigo cambio despues de medir el mapa.
    Se regenera con `python herramientas/que_pide_cada_carta.py`, y al
    pushearlo redibuja toda carta a la que le suma o le saca un campo.
    """
    m = _j('datos', 'campos_por_carta.json')
    if not m:
        return []
    antes = m.get('codigo')
    # ⚠️ UN MAPA SIN `codigo` ES DE ANTES DE ESTE CAMBIO, y no se puede
    # saber con que codigo se midio. Se avisa igual —una vez— en vez de
    # callar: callar es exactamente el fallo que esta funcion existe
    # para evitar.
    if not antes:
        return ['(el mapa no guarda con qué código se midió: regeneralo)']
    hoy = huella_codigo.todas()
    # (un mapa medido con la versión 1 de la huella sigue valiendo si el código no cambió: ver `migrar()`)
    viejo = huella_codigo.todas(huella_codigo.VERSION_VIEJA)
    return sorted(c for c in hoy if antes.get(c) not in (hoy[c], viejo[c]))


def por_campo():
    """{campo: {cartas que lo usan}} desde la medicion."""
    m = _j('datos', 'campos_por_carta.json')
    if not m:
        return None
    inv = {}
    for carta, campos in m['cartas'].items():
        for k in campos:
            inv.setdefault(k, set()).add(COMO_R2.get(carta, carta.lower()))
    return inv, m.get('medido', '?')


def _puestos_en_rango(comp, umbral=3):
    """{nombre: (puesto, total)} dentro de su letra, por Score.

    ⚠️ ES LA REGLA DE LAS DOS CARTAS QUE LO DIBUJAN, copiada a propósito:
    `04_Pais/generar.puestos_en_rango()` y `03_Servidor/generar.
    puestos_en_rango()`. Importarlas acá no se puede —los dos módulos se
    llaman `generar` y el segundo import devuelve el primero— y mudarlas a
    `comun/` redibuja las cuatro cartas de todo el pool. El self-check
    compara las tres sobre el pool de verdad y sobre uno armado: si una
    carta cambia la regla y ésta no, se pone rojo.
    """
    por = {}
    for x in comp:
        # sin letra no hay rango, y tampoco puesto dentro de él
        if x.get('rango'):
            por.setdefault(x['rango'], []).append(x)
    out = {}
    for lista in por.values():
        if len(lista) < umbral:
            continue
        orden = sorted(lista, key=lambda x: -x['score'])
        for n, x in enumerate(orden, 1):
            out[x['raw']] = (n, len(orden))
    return out


def huellas():
    """{persona: {carta: '<datos>:<codigo>'}} del estado de AHORA.

    🔴 LAS DOS MITADES, Y LA SEGUNDA ES NUEVA. Hasta el 21/09/2026 esto
    hasheaba **solo los datos**, asi que un cambio en el codigo que
    dibuja no disparaba nada: los datos eran identicos, el sello no veia
    diferencia y la carta se quedaba vieja en silencio. Ya paso — la
    Competitiva *«tenia las fotos y dibujaba la inicial en 93 de 112»*
    fue un cambio de codigo puro con cero cambios en el pool. Ver
    `comun/huella_codigo.py`.

    ⚠️ VA PEGADO AL MISMO CAMPO A PROPOSITO, no en un bloque aparte. Asi
    `cambios()`, `sellar(solo=...)`, las tandas y el sello parcial
    siguen funcionando **sin tocar una linea**: comparan strings. Un
    bloque `codigo` global al lado habria necesitado su propia regla de
    «cuando se puede dar por saldado», y se saldaria despues de la
    primera tanda dejando a las otras 128 personas sin redibujar.

    ⚠️ Y ADEMAS EL DIFF DE GIT DICE **CUAL** DE LAS DOS CAMBIO, que es la
    primera pregunta cuando una corrida toca 138 personas de golpe.

    ⚠️ UN HASH POR CARTA, no un volcado del pool. El sello va commiteado
    —Actions lo necesita entre corridas— asi que los dos pools enteros
    serian ~200 KB por corrida en el historial para siempre; esto son
    ~10. Y el diff de git pasa a ser legible: se ve **que persona y que
    carta** cambio, que es exactamente la pregunta.

    ⚠️ SE HASHEA EL VALOR DE LOS DOS POOLS CUANDO EL CAMPO ESTA EN LOS
    DOS. `score`, `ovr`, `pos`, `total`, `wr` y `rango` existen en ambos
    con **valores distintos** —uno es el de temporada y el otro el
    competitivo—, asi que elegir uno esconderia la mitad de los cambios.
    Se meten los dos: se redibuja de mas antes que de menos.
    """
    import hashlib
    pc = por_campo()
    # 🔴 SIN EL MAPA, ESTO DEVOLVIA EL MISMO HASH PARA TODOS Y TODO.
    #
    # Con `mapa = {}` no hay campos que hashear, asi que las cuatro
    # cartas de las 138 personas daban `da39a3ee5e6b` —el sha1 de la
    # cadena vacia— y quedaban indistinguibles. Y `sellar()` **no
    # chequeaba el mapa**: sellar en ese estado guarda 552 hashes
    # identicos y a partir de ahi `cambios()` no encuentra nunca una
    # diferencia. El ciclo diria «nada cambio» todos los dias, para
    # siempre, sin un solo error.
    #
    # ⚠️ El chequeo va ACA y no en quien llama, porque el problema no es
    # de una ruta: es que **el resultado de esta funcion no significa
    # nada sin el mapa**. `main()` y `bot/pipeline.py` ya lo miraban;
    # `--sellar` no, y es justo el que deja el estado roto.
    if not pc:
        raise RuntimeError(
            'falta datos/campos_por_carta.json: sin el mapa campo→carta '
            'las huellas son todas iguales y el sello queda inservible. '
            'Corre `python herramientas/que_pide_cada_carta.py`.')
    mapa = pc[0]
    porcarta = {}
    for campo, cartas in mapa.items():
        for c in cartas:
            porcarta.setdefault(c, set()).add(campo)
    cod = huella_codigo.todas()
    est = estado()

    # 🔴 LA CARA ENTRA AL SELLO, Y HASTA HOY NO ENTRABA DE NINGUNA FORMA.
    # `estado()` saca `av` a propósito —esa URL cambia de hash sin que
    # cambie la foto— y no ponía nada en su lugar. Resultado: alguien usa
    # `/foto`, su cara queda guardada en R2 y **su carta no se redibuja
    # nunca**.
    #
    # ⚠️ Y EL MECANISMO QUE EL PROYECTO SEÑALABA PARA ESTO NO PODÍA VERLO.
    # `bot/rehacer.py --cambiaron` compara con `git status` sobre
    # `_avatares/`; las fotos de `/foto` llegan a **R2** y su espejo está
    # gitignoreado. Además `rehacer.py` no está en el ciclo.
    #
    # Lo que entra es el **etag** de R2, que es un hash del contenido: la
    # misma regla que `rehacer.py` ya tenía escrita —«pregunta por el
    # contenido, no por la fecha»— con la fuente correcta. Cuesta un
    # listado (443 fotos en 1,0 s) y no una descarga.
    #
    # ⚠️ VA EN LAS CUATRO CARTAS porque las cuatro dibujan la cara.
    #
    # ⚠️ Y SI R2 NO CONTESTA SE USA LO ÚLTIMO QUE SE SUPO, guardado en
    # `datos/fotos_etag.json`. Con `{}` todas las huellas cambiarían a la
    # vez y una caída de red costaría redibujar las 320.
    caras = {}
    try:
        import sys as _s2
        _s2.path.insert(0, os.path.join(BASE, 'bot'))
        import fotos as _FT
        import requests as _rq2
        _se = _rq2.Session()
        # ⚠️ `obligatorio=False`: sin token, `env()` hace `sys.exit` y el
        # `except` de abajo no lo ataja. Cortaba el proceso entero —el
        # self-check de `subir_web.py` en un clon sin `.env`, 13/10/2026—
        # en vez de usar las caras de antes, que es lo que dice arriba.
        _tk = _FT.env('CLOUDFLARE_API_TOKEN', obligatorio=False)
        if not _tk:
            raise RuntimeError('sin CLOUDFLARE_API_TOKEN')
        _se.headers['Authorization'] = 'Bearer ' + _tk
        caras = _FT.etags(_se)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude leer las caras de R2 (%s): uso las de antes'
              % str(e)[:50])
        try:
            import fotos as _FT2
            caras = _FT2.etags(None)
        except Exception:                                # noqa: BLE001
            caras = {}

    from comun.claves import clave as _CL
    from comun import tag_elegido as _TE
    # 🎭 los estilos de juego (`comun/estilos_juego.py`): los dibujan las cuatro desde el 22/12/2026. Si no se puede leer,
    # el sello sigue sin ellos y se avisa
    try:
        from comun import estilos_juego as _EJ
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude leer los estilos de juego (%s): el sello va sin ellos' % str(e)[:60])
        _EJ = None
    # 🙈 Y QUIEN OCULTÓ SU FOTO VA CON LA INICIAL (Dlx, 02/10/2026: «1. A»). Su cara en el sello es «oculta», así la
    # carta se vuelve a dibujar al ocultarla y al volver a mostrarla. La lista sale de KV (`fotos.ocultas()`), que
    # además deja la copia que leen los generadores (`comun/respaldo.oculta()`): por eso se pide acá, antes de dibujar
    try:
        import fotos as _FTo
        import requests as _rqo
        # ⚠️ `obligatorio=False`: sin token, `env()` corta el proceso entero (`sys.exit`), y eso no lo ataja un except
        _tko = _FTo.env('CLOUDFLARE_API_TOKEN', obligatorio=False)
        _so = None
        if _tko:
            _so = _rqo.Session()
            _so.headers['Authorization'] = 'Bearer ' + _tko
        _ocultas = _FTo.ocultas(_so)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude leer quién ocultó su foto (%s): uso la copia' % str(e)[:50])
        try:
            import fotos as _FTo2
            _ocultas = _FTo2.ocultas(None)
        except Exception:                                # noqa: BLE001
            _ocultas = {'ids': [], 'nombres': []}
    for _n in _ocultas.get('nombres') or []:
        caras[_CL(_n)] = 'oculta'
    # 🔴 LAS CAMISETAS, EN LA DE SERVIDOR: ver `camisetas()`
    camis = camisetas(list(est))

    # 🔴 EL OVR NACIONAL, EN LA DE PAÍS. Es el número grande de esa carta y
    # NO es un campo de la fila de nadie: sale de tu Score, del Score
    # Selección de tu país (sus cinco mejores) y de los dos mejores del pool
    # (`comun.nacional.tabla()`, lo mismo que usa `04_Pais/generar.py`). O
    # sea que se mueve cuando juega un compatriota o cuando cambia el
    # primero, y hasta el 28/09/2026 **tu carta no se enteraba**: el sello
    # miraba sólo tus campos. Anotado como pendiente desde el 25/09.
    #
    # ⚠️ Es un entero redondeado, así que el sello cambia sólo si cambia el
    # número que se ve. Y es un DATO, no dibujo: va en la primera parte y se
    # redibuja en el acto, como cualquier número de la carta.
    try:
        from comun.nacional import tabla as _tabla_nacional
        nac = _tabla_nacional(_j('datos', 'competitivo_pool.json') or [],
                              _j('datos', 'mundial.json'))
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude calcular el OVR Nacional (%s)' % str(e)[:60])
        nac = {}

    # 🔴 Y LA CREW, que tampoco es un campo de nadie: la identidad sale de
    # `datos/crews.json` (que no está en ninguna huella) y el puesto, de
    # `comun.crews.puestos()` sobre el pool competitivo —lo mismo que
    # dibujan la Competitiva y la Servidor; la de País dibuja sólo la
    # crew—. Sin esto, sumar a alguien a una crew o que un compañero lo
    # pase no redibujaba nada (28/09/2026).
    #
    # ⚠️ SÓLO SE AGREGA A QUIEN TIENE CREW: los demás conservan su huella,
    # así que el día que entró esto se redibujaron 24 personas, no 440.
    try:
        from comun import crews as _CW
        crew = _CW.puestos(_j('datos', 'competitivo_pool.json') or [])
        de_crew = _CW.DE_CADA_UNO
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude leer las crews (%s)' % str(e)[:60])
        crew, de_crew = {}, {}
    # 🔴 Y EL PUESTO DENTRO DE TU LETRA (País y Servidor), por lo mismo: se
    # mueve cuando alguien de tu letra sube o baja. Ver `_puestos_en_rango()`.
    # Como la crew, sólo a quien tiene puesto: el 28/09 no lo tenía nadie
    # (tres personas con letra, ninguna letra con tres).
    en_rango = _puestos_en_rango(_j('datos', 'competitivo_pool.json') or [])
    # 🔴 Y LO DE CADA SERVIDOR, en la de Servidor (03/10/2026): la carta de cada servidor dibuja lo que hiciste EN ESE
    # servidor (`rankings.por_servidor()`, `datos/por_servidor.json`), que no es un campo de tu fila. Sin esto, jugar
    # en otro servidor no redibujaba esa camiseta. Sólo a quien tiene algo: los demás conservan su huella
    psv = (_j('datos', 'por_servidor.json') or {}).get('gente') or {}
    # 🏠 Y EL SERVIDOR QUE ELEGISTE, en las tres personales (13/10/2026, Dlx: «erian es de urban… recuerda que quité
    # eso de los servidores para todos a menos que se lo pongan manualmente en la tarjeta»). Lo dibujan en vez del `sv`
    # del pool, y no es un campo de tu fila: sale de Mi cuenta (`comun/servidor_elegido.py`). `bajar()` deja además la
    # copia que leen los generadores, por eso se pide acá, antes de dibujar. Sólo a quien eligió: los demás conservan
    # su huella (el que no eligió pierde el escudo por el cambio de código, que espera a la madrugada)
    try:
        from comun import servidor_elegido as _SEL
        elegidos = _SEL.bajar()
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude leer los servidores elegidos (%s)' % str(e)[:60])
        elegidos = {}
    out = {}
    for quien, dos in est.items():
        h = {}
        cara = caras.get(_CL(quien), '')
        for carta in TODAS:
            campos = sorted(porcarta.get(carta, ()))
            crudo = []
            for k in campos:
                crudo.append('%s=%r|%r' % (k, dos['c'].get(k), dos['t'].get(k)))
            # ⚠️ La cara, en las cuatro. Ver el bloque de arriba. 📸 Y la propia de ESA carta, si se puso una
            # (`<clave>@<carta>` en R2, 13/10/2026): cambiar la foto de la Servidor redibuja sólo la Servidor
            propia = '' if cara == 'oculta' else caras.get(_CL(quien) + '@' + carta, '')
            crudo.append('cara=%s' % cara + (' propia=%s' % propia if propia else ''))
            # y el OVR Nacional, en la de País: ver arriba
            if carta == 'pais':
                crudo.append('nac=%r' % nac.get(quien))
            # y la crew, en las tres que la dibujan: ver arriba
            if carta in ('competitivo', 'servidor') and crew.get(_CL(quien)):
                crudo.append('crew=%r' % (tuple(crew[_CL(quien)]),))
            elif carta == 'pais' and de_crew.get(_CL(quien)):
                crudo.append('crew=%r' % de_crew[_CL(quien)])
            # y el puesto en la letra, en País y Servidor
            if carta in ('pais', 'servidor') and en_rango.get(quien):
                crudo.append('rg=%r' % (en_rango[quien],))
            # y el servidor que elegiste, en las tres personales: ver arriba
            if carta in ('temporada', 'competitivo', 'pais') and elegidos.get(_CL(quien)):
                crudo.append('sve=%s' % elegidos[_CL(quien)])
            # 🏷️ y el TAG que eligió de su inventario (25/10/2026, `comun/tag_elegido.py`): elegir otro la redibuja
            _te = _TE.para(carta, _CL(quien))
            if _te:
                crudo.append('tag=%r' % (_te,))
            # 🎭 y sus ESTILOS DE JUEGO, en las cuatro (en la Competitiva desde el 16/11/2026, en todas desde el 22/12): elegir
            # uno o subirlo de nivel las redibuja. Como el TAG, sólo a quien tiene: los demás conservan su huella
            if _EJ is not None:
                _ej = _EJ.sello(_CL(quien))
                if _ej:
                    crudo.append('est=%r' % (_ej,))
            # y lo de cada servidor, en la de Servidor: ver arriba
            if carta == 'servidor' and psv.get(quien):
                crudo.append('psv=%r' % (sorted((k, tuple(sorted(v.items()))) for k, v in psv[quien].items()),))
            h[carta] = '%s:%s' % (
                hashlib.sha1('\n'.join(crudo).encode('utf-8')).hexdigest()[:12],
                cod.get(carta, '?'))
            # 🔴 LAS CAMISETAS, COMO TERCERA PARTE DE LA SERVIDOR: `datos:
            # código:camisetas`. Ver `camisetas()`: sin esto, quien entra a
            # un servidor no tenía su camiseta nunca.
            #
            # ⚠️ Y NO EN LOS DATOS, A PROPÓSITO. Qué camisetas se dibujan es
            # una decisión de dibujo, no un número de la carta: como un cambio
            # de código, espera a la madrugada (`solo_dibujo()` compara sólo
            # la primera parte). Metida en los datos, el día que entró al
            # sello cambiaba la huella de las 382 Servidor y las redibujaba
            # esa misma tarde — con el naranja de Urban Freestyle que Dlx
            # había pedido para la madrugada.
            if carta == 'servidor':
                h[carta] += ':' + hashlib.sha1(','.join(camis.get(quien) or [])
                                               .encode('utf-8')).hexdigest()[:6]
            # 🏠 Y EL ÍCONO DEL SERVIDOR QUE ELIGIÓ, en las dos que lo dibujan (31/12/2026). Estaba en la parte del código,
            # la misma para todos: Urban cambió el suyo tres veces en una noche y se redibujaron 1.309 cartas para seis
            # personas. Como las camisetas, es dibujo: espera a la madrugada
            _ico = huella_codigo.icono(elegidos.get(_CL(quien)) or '') if carta in ('temporada', 'competitivo') else ''
            if _ico:
                h[carta] += ':' + hashlib.sha1(_ico.encode('utf-8')).hexdigest()[:6]
        out[quien] = h
    return out


def por_que(antes, hoy, est=None):
    """De un sello viejo a uno nuevo: que cambio, si los datos o el codigo.

    ⚠️ ES DERIVADO, NO GUARDADO. Las dos mitades estan en el mismo campo,
    asi que esto no necesita ningun estado extra que pueda quedar
    desfasado del que decide. Devuelve {carta: (n_datos, codigo_cambio)}.

    🔴 CON `est`, SÓLO LAS CARTAS QUE SE LE PUEDEN EMITIR — las mismas que
    mira `cambios()`. Sin eso, cinco personas sin país con un sello de País
    viejo hacían decir «cambió el CÓDIGO de la pais: le toca a todo el
    pool» en TODAS las corridas del 28/09/2026, sin que se redibujara una
    sola carta de País. Una alarma que suena siempre tapa la vez que es de
    verdad.
    """
    out = {}
    emi = ({q: emitibles(q, est) for q in hoy} if est is not None else None)
    for carta in TODAS:
        n, codcam = 0, False
        for quien, h in hoy.items():
            if emi is not None and carta not in emi[quien]:
                continue
            v, a = h.get(carta), (antes.get(quien) or {}).get(carta)
            if a is None or v == a:
                continue
            d0, _, c0 = a.partition(':')
            d1, _, c1 = v.partition(':')
            if d0 != d1:
                n += 1
            # la segunda parte, sin las camisetas de la Servidor ni el ícono del servidor elegido
            if c0.partition(':')[0] != c1.partition(':')[0]:
                codcam = True
        out[carta] = (n, codcam)
    return out


def emitibles(quien, est=None):
    """Que cartas se le pueden emitir HOY a esa persona.

    🔴 SIN ESTO EL CICLO REINTENTA PARA SIEMPRE. Si alguien no tiene
    pais, `04_Pais/exportar_png.py` falla **con razon** —«sin dato no hay
    pieza»—, el pipeline lo cuenta como fallo, no lo sella, y la corrida
    siguiente lo vuelve a intentar. Todos los dias, sin avanzar nunca.

    ⚠️ Hoy no lo sufre nadie porque las 138 tienen pais, y por eso no
    aparecio probando. Pero el pool de la T1 sale del padron, donde
    **128 de 875 no tienen pais**: el dia que entre uno, el ciclo se
    queda con un fallo permanente que no dice por que.

    🔴 **Y SE FILTRA SOLO LO QUE NO SE PUEDE DIBUJAR, NO LO QUE EL BOT
    NO MUESTRA.** La primera version usaba `comun/requisitos.falta()`
    para las cuatro, y eso es otra cosa: `CLAUDE.md` dice que **el
    requisito bloquea la CARTA, no el DATO**. Los 22 que no llegan a 10
    eventos tienen su Competitiva dibujada y en R2 —el Worker les
    muestra la Bloqueada mirando `bl`/`cs`—, asi que filtrarla habria
    **dejado de refrescarles una carta que si existe**, en silencio.

    Lo unico que el exportador no puede producir es la de Pais de quien
    no tiene pais: «sin dato no hay pieza». Ese es el filtro, y nada mas.
    """
    est = est if est is not None else estado()
    ent = est.get(quien) or {}

    # 🔴 EL QUE NO ESTA EN NINGUN POOL SOLO PUEDE TENER LA SERVIDOR, y es
    # la única que no necesita datos de competencia: `03_Servidor` sabe
    # dibujarla en cero (`_los_de_cero()`). Las otras tres salen de los
    # pools, así que pedírselas al generador es pedirle que invente.
    #
    # ⚠️ NO ES EL REQUISITO OTRA VEZ. Las otras tres no se descartan
    # porque la persona no las **merezca** —para eso está la Bloqueada,
    # que el paso 5b del ciclo dibuja— sino porque el exportador **no
    # puede producirlas**. Es la misma razón por la que se descarta
    # `pais` de quien no tiene país: «sin dato no hay pieza».
    if ent.get('fuera'):
        # 👑 la Competitiva y la de País, sólo el dueño (`estado()` se las pone en `cartas`): las dos saben dibujarlo
        # «sin jugar». La de País, con país
        out = {'servidor'} | (set(ent.get('cartas') or ()) & {'temporada', 'competitivo', 'pais'})
        if not str((ent.get('c') or {}).get('cc') or '').strip():
            out.discard('pais')
        return out

    fila = ent.get('c') or {}
    out = set(TODAS)
    if fila and not str(fila.get('cc') or '').strip():
        out.discard('pais')
    # 🔑 CARTA POR CARTA, lo que dijo el portón en `estado()` (sin marca: no se sabe quién pasa, no se filtra)
    if ent.get('cartas') is not None:
        out &= set(ent['cartas'])
    return out


def inventario():
    """`datos/cartas_r2.json`: qué hay en R2 de cada uno (lo arma `subir_cartas.py`). Una función para el self-check."""
    return _j('datos', 'cartas_r2.json') or {}


def faltan_en_r2(quien, est, inv, emi=None):
    """Las cartas de `quien` que se le pueden emitir, que hoy SE VERÍAN y que no están en R2 (`inv`).

    🔴 EL SELLO DICE «YA SE DIBUJÓ», NO «ESTÁ ARRIBA» (revisión del 05/10/2026). Una carta que se borra de R2 —el reloj
    de `bot/fuera.py`, la limpieza de las que nadie podía abrir— y después vuelve a corresponder sin que cambie un solo
    dato de su hash, no se redibujaba nunca: la de País se destraba cuando le asignan el país a un RIVAL (`dna_t`,
    `din_t` no están en su hash), y la persona quedaba sin carta y sin Bloqueada. Lo que se ve es lo mismo que pregunta
    `subir_datos.armar()` para `cs`: la Temporada, con `puede()` (que ya es `emitibles()`); la Competitiva y la de País,
    con su requisito. ⚠️ La Servidor no: alguien en servidores donde no hay camiseta que dibujar la pediría en cada
    corrida sin que salga nada."""
    from comun.claves import clave as _CL
    from comun.requisitos import falta as _FALTA
    emi = emitibles(quien, est) if emi is None else emi
    tiene = (inv or {}).get(_CL(quien)) or {}
    ent = (est or {}).get(quien) or {}
    out = set()
    for c in ('temporada', 'competitivo', 'pais'):
        if c not in emi or c in tiene:
            continue
        if c == 'temporada':
            out.add(c)
            continue
        fila = dict(ent.get('t') or {})
        fila.update(ent.get('c') or {})
        try:
            if _FALTA(c, fila) is None:
                out.add(c)
        except Exception:                                # noqa: BLE001
            pass
    return out


def migrar(antes, viejo=None, nuevo=None):
    """🔀 Los sellos de antes de la versión 2 de la huella del código (19/10/2026, `comun/huella_codigo.py`).

    Cambiar CÓMO se calcula la huella la mueve para todos, y eso redibujaría el pool entero por un cambio que no dibuja
    —justo lo que la versión 2 existe para evitar—. Un sello cuya parte de código es la huella VIEJA del código de HOY
    no vio ningún cambio según las reglas de antes: se traduce a la nueva. ⚠️ Si además cambió algo de verdad, la vieja
    no coincide y se redibuja como siempre. `viejo` y `nuevo` (`{carta: huella}`) son para las pruebas.
    """
    if not antes:
        return antes
    viejo = huella_codigo.todas(huella_codigo.VERSION_VIEJA) if viejo is None else viejo
    nuevo = huella_codigo.todas() if nuevo is None else nuevo
    cambia = {c: (viejo[c], nuevo[c]) for c in nuevo if viejo.get(c) and viejo[c] != nuevo[c]}
    if not cambia:
        return antes
    out = {}
    for quien, cs in antes.items():
        fila = {}
        for c, v in (cs or {}).items():
            if c in cambia and isinstance(v, str):
                d, s1, resto = v.partition(':')
                cod, s2, cam = resto.partition(':')
                if s1 and cod == cambia[c][0]:
                    v = d + ':' + cambia[c][1] + (s2 + cam if s2 else '')
            fila[c] = v
        out[quien] = fila
    return out


def solo_dibujo(antes, hoy):
    """¿Cambió el código y NO los datos? `antes` y `hoy`, dos huellas.

    ⚠️ UNA CARTA SIN SELLO NO ES «SÓLO DIBUJO»: nunca se dibujó, así que
    lo que le falta es la primera, no un redibujo.
    """
    if not antes or not hoy or antes == hoy:
        return False
    return antes.partition(':')[0] == hoy.partition(':')[0]


def cambios(motivos=None, ahora=None):
    """(dict {persona: set(cartas)}, nuevas, idas, hay_sello).

    ⚠️ `motivos` es una lista que se LLENA, no un parametro que cambia
    lo que hace. Quien la pasa recibe el `por_que()` del mismo par de
    sellos que se comparo aca — asi el informe no puede discrepar del
    calculo, que es la forma de bug que este archivo mas repite. Y
    después, `{carta: cuántas esperan a la madrugada}`: ver abajo.

    🌙 LO QUE CAMBIÓ SÓLO DE DIBUJO ESPERA A LA MADRUGADA. Dlx,
    25/09/2026, sobre el naranja de Urban Freestyle: *«prográmalo para la
    madrugada, ya que no hay muchas cosas»*. Un cambio de código le toca a
    todo el pool con los mismos datos —50 minutos que no mueven un número—
    y de día eso atrasa lo que sí importa. Fuera de
    `madrugada.REDIBUJO` esas cartas no se piden, **no se sellan**, y la
    primera corrida de la noche las encuentra solas.

    ⚠️ QUIEN CAMBIÓ DE DATOS SE REDIBUJA IGUAL, y con el código nuevo: la
    regla mira carta por carta y frena sólo las que tienen en R2 los
    mismos datos de hoy.
    """
    hoy = huellas()
    antes = None
    if os.path.exists(SELLO):
        with io.open(SELLO, encoding='utf-8') as f:
            antes = migrar((json.load(f) or {}).get('cartas'))
    if antes is None:
        return {}, sorted(hoy), [], False
    est = estado()
    if motivos is not None:
        motivos.append(por_que(antes, hoy, est))

    import madrugada as _MD
    ya = _MD.es_hora_de_redibujar(ahora)
    esperan = {}
    viejas, nuevas = set(antes), set(hoy)
    out = {}
    inv = inventario()
    for quien in sorted(nuevas & viejas):
        d = {c for c in TODAS if antes[quien].get(c) != hoy[quien].get(c)}
        # ⚠️ SOLO LAS QUE SE LE PUEDEN EMITIR. Ver `emitibles()`: pedir
        # una que no se puede es un fallo permanente que se reintenta
        # todos los dias sin avanzar.
        emi = emitibles(quien, est)
        d &= emi
        # 🔴 y las que hoy se VERÍAN y no están en R2, aunque el sello diga que ya se dibujaron (ver `faltan_en_r2()`)
        d |= faltan_en_r2(quien, est, inv, emi)
        # 🌙 y las que cambiaron sólo de dibujo, de madrugada
        if not ya:
            for c in sorted(d):
                if solo_dibujo(antes[quien].get(c), hoy[quien].get(c)):
                    d.discard(c)
                    esperan[c] = esperan.get(c, 0) + 1
        if d:
            out[quien] = d
    if motivos is not None:
        motivos.append(esperan)
    return out, sorted(nuevas - viejas), sorted(viejas - nuevas), True


def sellar(solo=None):
    """Guarda el estado actual como ya dibujado.

    ⚠️ `solo` LIMITA A UNAS PERSONAS. Una tanda que dibuja cuatro y sube
    tres no puede sellar las cuatro: la que falto se perderia.

    🔴 Y A UNAS CARTAS: `{quien: {cartas}}`. Con una lista se sellaba a la
    persona entera, y desde que lo que cambia sólo de dibujo espera a la
    madrugada eso PIERDE redibujos: si de día le cambiaban los datos de la
    Competitiva, se dibujaba ésa y se sellaban las cuatro —también la
    Servidor que esperaba el naranja de Urban Freestyle—, y a la noche
    `cambios()` ya no la encontraba. Reproducido por la revisión del
    25/09/2026. Una lista sigue valiendo, y sella las cuatro.
    """
    h = huellas()

    # 🔴 NO SE SELLA UNA CARTA QUE NO SE PUEDE DIBUJAR. `huellas()`
    # calcula las cuatro para todo el mundo, y eso está bien —es un
    # hash, no una promesa—; guardarlas todas **sí** es una promesa: el
    # sello significa «esto ya está dibujado».
    #
    # ⚠️ ES UNA TRAMPA QUE SE ARMA SOLA. Hoy los 319 están fuera del pool
    # y sólo pueden tener la Servidor, así que sellar las otras tres no
    # se nota: nadie las consulta. Pero el día que uno entre al pool,
    # `emitibles()` pasa a devolver las cuatro, encuentra el sello puesto
    # y decide que ya están dibujadas — **y sus tres cartas nuevas no se
    # dibujan nunca**, sin un error.
    #
    # Es la misma forma que este repo se comió cuatro veces hoy: un paso
    # que da por hecho algo que nunca pasó. Acá se corta en el único
    # lugar donde «ya está dibujado» se escribe.
    est = estado()
    h = {quien: {c: v for c, v in cartas.items()
                 if c in emitibles(quien, est)}
         for quien, cartas in h.items()}

    previo = {}
    if os.path.exists(SELLO):
        with io.open(SELLO, encoding='utf-8') as f:
            previo = migrar((json.load(f) or {}).get('cartas') or {})
    if solo is not None:
        if not isinstance(solo, dict):
            solo = {q: None for q in solo}
        nuevo = {q: dict(v) for q, v in previo.items()}
        for quien, cs in solo.items():
            if quien not in h:
                continue
            if cs is None:
                nuevo[quien] = h[quien]
                continue
            fila = nuevo.setdefault(quien, {})
            for c in cs:
                if c in h[quien]:
                    fila[c] = h[quien][c]
        # los que ya no estan en el pool salen del sello
        for quien in list(nuevo):
            if quien not in h:
                del nuevo[quien]
            # 🔴 Y LAS CARTAS QUE YA NO SE LE PUEDEN EMITIR, también. La
            # fila se arrastra de `previo`, así que la País de quien perdió
            # el país se quedaba sellada para siempre con el código de ese
            # día —ver `por_que()`—. Sacarla sólo puede pedir un redibujo el
            # día que vuelva a tener país, que es la dirección segura.
            else:
                nuevo[quien] = {c: v for c, v in nuevo[quien].items()
                                if c in h[quien]}
    else:
        nuevo = h
    from datetime import datetime, timezone
    # ⚠️ EN UTC Y CON EL DESFASE ESCRITO: `subir_datos.py` lo compara contra
    # `meta.sello`, que es UTC. Con `now()` a secas era la hora de la
    # máquina —UTC en Actions, la del este acá— y la comparación daba
    # distinto según dónde corriera.
    with io.open(SELLO, 'w', encoding='utf-8') as f:
        json.dump({'cuando': datetime.now(timezone.utc).isoformat(timespec='seconds'),
                   'cartas': nuevo}, f, ensure_ascii=False,
                  indent=0, sort_keys=True)
    return SELLO


def _self_check():
    """Lo que espera a la madrugada no se pierde al sellar de día. Sin red.

    ⚠️ CORRE `cambios()` Y `sellar()` DE VERDAD, con `huellas()`, `estado()`
    y `emitibles()` cambiados por unos fijos y el sello en una carpeta
    temporal: es la composición la que perdía el redibujo, no una pieza.
    """
    import tempfile
    from datetime import datetime, timezone
    mal = 0

    def ok(cond, que):
        nonlocal mal
        mal += not cond
        print('   %s %s' % ('✅' if cond else '🔴', que))

    print('')
    print('  que_cambio.py — el sello por carta, sin red')
    print('')
    # 🔀 la versión 2 de la huella no redibuja nada que no cambió (19/10/2026, `migrar()`)
    viejo, nuevo = {'temporada': 'v1aaa', 'servidor': 'v1sss'}, {'temporada': 'v2aaa', 'servidor': 'v2sss'}
    m = migrar({'ana': {'temporada': 'd1:v1aaa', 'servidor': 'd2:v1sss:cam9'}, 'bea': {'temporada': 'd3:otro1'}},
               viejo, nuevo)
    ok(m['ana'] == {'temporada': 'd1:v2aaa', 'servidor': 'd2:v2sss:cam9'} and m['bea'] == {'temporada': 'd3:otro1'},
       'el sello viejo pasa a la huella nueva si el código no cambió (con las camisetas); si cambió de verdad, no')
    g = globals()
    orig = {k: g[k] for k in ('huellas', 'estado', 'emitibles', 'SELLO', 'inventario')}
    ya = os.environ.pop('REDIBUJAR_YA', None)
    try:
        g['SELLO'] = os.path.join(tempfile.mkdtemp(), 'sello.json')
        # a K le cambiaron los datos de la Competitiva y el código de las cuatro
        antes = {'K': {c: 'd1:c1' for c in TODAS}}
        hoy = {'K': {c: 'd1:c2' for c in TODAS}}
        hoy['K']['competitivo'] = 'd2:c2'
        g['huellas'] = lambda: {q: dict(v) for q, v in hoy.items()}
        g['estado'] = lambda: {'K': {'c': {'cc': 'ar'}, 't': {}}}
        g['emitibles'] = lambda quien, est=None: set(TODAS)
        # K tiene las cuatro arriba (ver `faltan_en_r2()`: eso se prueba aparte, más abajo)
        g['inventario'] = lambda: {'k': {c: 'u' for c in TODAS}, 'p': {c: 'u' for c in TODAS}}
        with io.open(SELLO, 'w', encoding='utf-8') as f:
            json.dump({'cartas': antes}, f)
        dia = datetime(2026, 9, 25, 18, 0, tzinfo=timezone.utc)      # 2 PM ET
        noche = datetime(2026, 9, 26, 5, 22, tzinfo=timezone.utc)    # 1:22 AM ET
        cam = cambios(ahora=dia)[0]
        ok(cam == {'K': {'competitivo'}},
           'de día se dibuja sólo lo que cambió de datos: %s' % cam)
        sellar({'K': cam.get('K', set())})
        cam = cambios(ahora=noche)[0]
        ok(cam.get('K') == set(TODAS) - {'competitivo'},
           'y a la noche las otras tres siguen esperando: %s' % sorted(cam.get('K', ())))
        sellar({'K': cam.get('K', set())})
        ok(not cambios(ahora=noche)[0], 'selladas las cuatro, ya no queda nada')
        # una lista, como antes, sella a la persona entera
        with io.open(SELLO, 'w', encoding='utf-8') as f:
            json.dump({'cartas': antes}, f)
        sellar(['K'])
        ok(not cambios(ahora=noche)[0], 'una lista sella las cuatro, como antes')
        # quien salió del pool sale del sello; el resto no se toca
        with io.open(SELLO, 'w', encoding='utf-8') as f:
            json.dump({'cartas': dict(antes, Z={'servidor': 'x:y'})}, f)
        sellar({'K': {'temporada'}})
        with io.open(SELLO, encoding='utf-8') as f:
            s2 = json.load(f)['cartas']
        ok('Z' not in s2 and s2['K']['temporada'] == 'd1:c2' and s2['K']['servidor'] == 'd1:c1',
           'sella sólo la carta pedida, y el que se fue sale')
        # una camiseta nueva (tercera parte de la Servidor) espera a la noche
        antes = {'K': {c: 'd1:c1' for c in TODAS}}
        antes['K']['servidor'] = 'd1:c1:aaaaaa'
        hoy = {'K': dict(antes['K'], servidor='d1:c1:bbbbbb')}
        with io.open(SELLO, 'w', encoding='utf-8') as f:
            json.dump({'cartas': antes}, f)
        ok(not cambios(ahora=dia)[0] and cambios(ahora=noche)[0] == {'K': {'servidor'}},
           'una camiseta nueva espera a la madrugada, y ahí se dibuja')
        ok(por_que(antes, hoy)['servidor'] == (0, False),
           'y no se informa como un cambio de código')
        # 🔴 una carta que no se puede emitir no es «cambió el código», y
        # sale del sello en vez de arrastrarse (28/09/2026)
        g['emitibles'] = (lambda quien, est=None:
                          set(TODAS) - ({'pais'} if quien == 'P' else set()))
        antes = {q: {c: 'd1:c1' for c in TODAS} for q in ('K', 'P')}
        hoy = {'K': dict(antes['K']), 'P': dict(antes['P'], pais='d1:c2')}
        ok(por_que(antes, hoy, {})['pais'] == (0, False),
           'la País que no se puede emitir no se informa como cambio de código')
        ok(por_que(antes, hoy)['pais'] == (0, True), 'sin `est`, como antes')
        with io.open(SELLO, 'w', encoding='utf-8') as f:
            json.dump({'cartas': antes}, f)
        sellar({'K': {'temporada'}})
        with io.open(SELLO, encoding='utf-8') as f:
            s3 = json.load(f)['cartas']
        ok('pais' not in s3['P'] and s3['P']['servidor'] == 'd1:c1',
           'y sale del sello: la fila no la arrastra')
        # 🔴 lo que hoy se vería y no está en R2 se dibuja aunque el sello diga que sí (revisión del 05/10/2026)
        g['emitibles'] = lambda quien, est=None: set(TODAS)
        est_r = {'K': {'c': {'cc': 'ar', 'ev': 12}, 't': {'ev': 12}}, 'B': {'c': {'cc': 'ar', 'ev': 2}, 't': {'ev': 2}}}
        inv_r = {'k': {'servidor': 'u', 'temporada': 'u'}, 'b': {'servidor': 'u'}}
        fk, fb = faltan_en_r2('K', est_r, inv_r), faltan_en_r2('B', est_r, inv_r)
        ok('competitivo' in fk and 'servidor' not in fk and 'temporada' not in fk,
           'con 12 eventos y sin su Competitiva en R2: se dibuja (%s)' % sorted(fk))
        ok('competitivo' not in fb and 'temporada' in fb,
           'con 2 eventos su Competitiva no se vería: no; su Temporada emitible y faltante, sí (%s)' % sorted(fb))
    finally:
        g.update(orig)
        if ya is not None:
            os.environ['REDIBUJAR_YA'] = ya

    # 🔴 el puesto en la letra: la copia de acá contra las dos cartas que lo
    # dibujan. Ver `_puestos_en_rango()`. Se cargan con otro nombre porque
    # los dos módulos se llaman `generar`.
    try:
        import importlib.util as _ilu

        def _carta(nombre, rel):
            ruta = os.path.join(BASE, rel)
            if os.path.dirname(ruta) not in sys.path:
                sys.path.insert(0, os.path.dirname(ruta))
            spec = _ilu.spec_from_file_location(nombre, ruta)
            m = _ilu.module_from_spec(spec)
            spec.loader.exec_module(m)
            return m
        _P = _carta('_qc_pais', os.path.join('04_Pais', 'generar.py'))
        _S = _carta('_qc_servidor', os.path.join('03_Servidor', 'generar.py'))
        armado = [{'raw': r, 'rango': g, 'score': s} for r, g, s in (
            ('a', 'A', 50), ('b', 'A', 55), ('c', 'A', 49), ('d', 'B', 40),
            ('e', 'B', 41), ('f', 'C', 30), ('g', 'C', 31), ('h', 'C', 29),
            ('i', 'C', 35), ('j', '', 90))]
        for que, pool in (('uno armado', armado),
                          ('el de hoy', _j('datos', 'competitivo_pool.json') or [])):
            q = _puestos_en_rango(pool)
            ok(q == _S.puestos_en_rango(pool)
               and {k: v[0] for k, v in q.items()} == _P.puestos_en_rango(pool),
               'el puesto en la letra da lo mismo que las dos cartas (%s, %d)'
               % (que, len(q)))
    except Exception as e:                               # noqa: BLE001
        ok(False, 'no pude comparar el puesto en la letra con las cartas (%s)'
           % str(e)[:60])
    # 🃏 cada servidor de la lista tiene su fondo para dibujarse: uno que no lo tiene tumba a toda su llamada (FDS y LKR el
    # 26/10, DDS el 08/11/2026)
    try:
        _sin_fondo = [sv for sv in SERVIDORES if sv not in _S.TS.DEFS]
        ok(not _sin_fondo, 'cada servidor de SERVIDORES tiene su fondo en todos_sv.DEFS%s'
           % (': falta ' + ', '.join(_sin_fondo) if _sin_fondo else ''))
    except Exception as e:                               # noqa: BLE001
        ok(False, 'no pude comparar SERVIDORES con todos_sv.DEFS (%s)' % str(e)[:60])
    # 🏠 los que viven en un servidor sin carta
    _pool = [c for c in (_j('datos', 'competitivo_pool.json') or []) if c.get('raw')]
    _casa = casa_sin_carta([c['raw'] for c in _pool])
    ok(all(v is None or v in SERVIDORES for v in _casa.values()), 'quien vive en un servidor sin carta usa una camiseta que sí existe, o ninguna')
    # dos personas con el mismo nombre y sin verificar (Force de FVS y Force 🇲🇽 de UFLUC, 19/12/2026) no tienen carta
    _dos = {c['raw'] for c in _pool if sum(d['raw'] == c['raw'] for d in _pool) > 1}
    ok(not [c['raw'] for c in _pool if c['raw'] in _casa and c.get('sv') in SERVIDORES and c['raw'] not in _dos], 'y quien tiene carta propia no entra ahí')
    ok(not [c['raw'] for c in _pool if c.get('sv') and c.get('sv') not in SERVIDORES and c['raw'] not in _casa], 'y no se escapa nadie: uno solo tumba a toda su llamada')
    print('')
    print('   %s' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return mal


def main():
    if '--auto' in sys.argv:
        return 1 if _self_check() else 0
    if '--sellar' in sys.argv:
        quienes = [a for a in sys.argv[1:] if not a.startswith('-')]
        p = sellar(quienes or None)
        print('\n   ✅ sellado: %s\n' % os.path.relpath(p, BASE))
        return 0

    pc = por_campo()
    if not pc:
        print('\n   🔴 falta `datos/campos_por_carta.json`.')
        print('      Corré `python herramientas/que_pide_cada_carta.py`.\n')
        return 1

    mot = []
    cam, nuevas, idas, hay = cambios(mot)
    esperan = mot[1] if len(mot) > 1 else {}

    if '--lista' in sys.argv:
        for quien in sorted(set(cam) | set(nuevas)):
            print(quien)
        return 0

    print('\n══ QUÉ QUEDÓ VIEJO ══\n')
    print('   el mapa campo→carta es del %s' % pc[1])
    viejos = mapa_viejo()
    if viejos:
        print('   🔴 el código de %d carta(s) cambió DESPUÉS de medir el '
              'mapa:' % len(viejos))
        for v in viejos:
            print('      %s' % v)
        print('      Si alguna pide un campo nuevo, ese campo no dispara')
        print('      nada y su carta se queda vieja en silencio.')
        # 🔴 Y CON LOS POOLS EN 0 NO SE PUEDE REGENERAR. El mapa se mide
        # **dibujando**: `que_pide_cada_carta.py` corre las cuatro cartas
        # con un pool espiado y anota que campo toca cada una. Sin gente
        # en el pool no toca ninguno, asi que no hay nada que medir.
        #
        # ⚠️ MANDAR A CORRERLO IGUAL ES MANDAR A UN CALLEJON. Desde el
        # reset de la T1 este aviso sale en cada corrida del ciclo con un
        # comando al lado que no puede funcionar, y un aviso asi enseña a
        # saltearse el aviso — que es justo lo contrario de lo que hace
        # falta el dia que la T1 tenga datos y el mapa SI haya que rehacer.
        hay_pool = False
        for n in ('temporada_pool.json', 'competitivo_pool.json'):
            try:
                with io.open(os.path.join(BASE, 'datos', n),
                             encoding='utf-8') as f:
                    hay_pool = hay_pool or bool(json.load(f))
            except (OSError, ValueError):
                pass
        if hay_pool:
            # 🔴 YA NO MANDA A VOLVER A MEDIR (04/11/2026): eso reescribe el
            # mapa, y al pushearlo redibuja toda carta a la que le suma un
            # campo. Primero se pregunta si falta algo, que no toca nada.
            print('      Para saber si falta algún dato, sin tocar nada:')
            print('      python herramientas/que_pide_cada_carta.py --auto')
        else:
            print('      ⚠️ pero los pools están en 0: el mapa se mide')
            print('      dibujando, así que HOY no se puede rehacer. Queda')
            print('      pendiente para cuando la T1 tenga datos.')
    print('')
    if not hay:
        print('   no hay sello anterior: es la primera corrida.')
        print('   `--sellar` marca el estado de ahora como ya dibujado,')
        print('   y desde la próxima se comparan los cambios.\n')
        return 0

    if esperan:
        import madrugada as _MD
        print('   🌙 %d carta(s) cambiaron sólo de dibujo y esperan a la '
              'madrugada (de 12 a %d AM ET): %s'
              % (sum(esperan.values()), _MD.REDIBUJO[1],
                 ', '.join('%s %d' % kv for kv in sorted(esperan.items()))))
        print('      REDIBUJAR_YA=true las adelanta.')
        print('')
    if not (cam or nuevas or idas):
        print('   ✅ nada cambió: no hay que redibujar nada\n')
        return 0

    if nuevas:
        print('   %d persona(s) NUEVA(s) — las cuatro cartas:' % len(nuevas))
        print('      %s\n' % ', '.join(nuevas[:12]))
    if idas:
        print('   %d ya no está(n) en el pool — su carta sigue en R2:'
              % len(idas))
        print('      %s\n' % ', '.join(idas[:12]))
    if cam:
        porcarta = {}
        for quien, cs in cam.items():
            for c in cs:
                porcarta.setdefault(c, []).append(quien)
        print('   %d persona(s) con datos distintos:\n' % len(cam))
        for c in TODAS:
            q = porcarta.get(c, [])
            print('      %-12s %3d   %s'
                  % (c, len(q), ', '.join(sorted(q)[:6]) +
                     (' …' if len(q) > 6 else '')))
    total = len(set(cam) | set(nuevas))
    print('\n   %d de %d personas para redibujar (%.0f %%)'
          % (total, len(estado()), 100.0 * total / max(1, len(estado()))))
    print('')
    return 0


if __name__ == '__main__':
    sys.exit(main())
