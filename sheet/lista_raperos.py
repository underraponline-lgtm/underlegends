# -*- coding: utf-8 -*-
"""LA LISTA DE RAPEROS: agregar a alguien, ponerle su ID y fusionar dobles.

    python sheet/lista_raperos.py --fusionar                 qué fusionaría
    python sheet/lista_raperos.py --fusionar --aplicar       lo hace
    python sheet/lista_raperos.py --fusionar --solo REAL [--aplicar]   sólo los dobles de esa persona
    python sheet/lista_raperos.py --agregar NOMBRE CC ID ["nota"] [--aplicar]
    python sheet/lista_raperos.py --id NOMBRE ID [--aplicar]
    python sheet/lista_raperos.py --cuenta-nueva NOMBRE ID "por qué" [--aplicar]
    python sheet/lista_raperos.py --quitar-id NOMBRE "por qué" [--aplicar]
    python sheet/lista_raperos.py --renombrar VIEJO NUEVO ["por qué"] [--aplicar]
    python sheet/lista_raperos.py --pais NOMBRE CC ["por qué"] [--aplicar]
    python sheet/lista_raperos.py --sacar-no-confundir A B [--aplicar]

Sin `--aplicar` no escribe nada: dice qué haría.

🔴 NACE DE LAS RESPUESTAS DE DLX DEL 25/09/2026, que piden tocar la Lista
de maneras que ningún script sabía hacer:

    #2   CJ es @cj_kloke_                  -> ponerle su Discord ID
    #5   Solar entra con su ID             -> una fila nueva
    #11  quien usa /card y no está, entra  -> una fila nueva, sola
    #12  «fusionalas, pero guarda las diferentes akas»

⚠️ NUNCA TOCA DE LA COLUMNA K PARA LA DERECHA. Ahí vive el panel
`📊 Totales` (ver `panel_padron.py`), pegado a las filas de datos: escribir
«la fila entera» lo pisaría. Todo va de A a J.

⚠️ RESPALDO ANTES DE ESCRIBIR, siempre, en `docs/respaldo_ids_lista_*.json`
—ignorado por git, porque trae Discord IDs de gente—. Y después se relee:
`escribir.poner()` comprueba lo que quedó, no confía en el 200.

⚠️ FUSIONAR NO BORRA EL ALIAS DE NINGUN LADO QUE IMPORTE. La fila doble es
doble justamente porque la hoja AKAs ya dice «X es Y»: esa línea se queda,
así que las llaves que escriban X siguen cayendo en Y. Lo que se va es la
segunda fila de la Lista —la que hacía contar a la misma persona dos
veces—, y antes de irse le pasa a la otra lo que ésta no tenía: el ID, el
país, la foto, la verificación y sus notas.

⚠️ DOS IDS DISTINTOS SE FUSIONAN SÓLO CON LA PRUEBA ANOTADA. Si la fila
doble y la real tienen cada una un Discord ID distinto, son dos cuentas: se
funden si el ID de la doble está en `cuentas` del real (`akas_a_mano.json`,
con su porqué en `_leeme`), y la fila queda con el ID del real. Si no está,
se avisa y se saltea. Hasta el 02/12/2026 esto «lo decidía Dlx»; Dlx: *«if
there's enough evidence to connect both of them go ahead do it. Do not
depend on me too many times»*.
"""
import io
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, SCR)

import construir_padron as PAD  # noqa: E402
from famosos import es_famoso as _es_famoso  # noqa: E402

HOJA = 'Lista de Raperos'
HOJA_AKAS = 'AKAs'
#: las columnas de la Lista que este script puede escribir, de A a J
COLUMNAS = ('Rapero', 'Bandera', 'SV', 'Verificado', 'Discord ID', 'Avatar',
            'Notas', 'Nombre', 'País', 'Crew')
#: de peor a mejor: una fusión se queda con la mejor de las dos
VERIFICADO = ('', '❌', '❓', '✅')


def _E():
    import escribir as E
    return E


def _ahora_et():
    import datetime as d
    import zoneinfo as z
    t = d.datetime.now(z.ZoneInfo('America/New_York'))
    return t.strftime('%d/%m/%Y ') + t.strftime('%I:%M %p').lstrip('0') + ' ET'


def _rango(hoja, a1):
    return "'%s'!%s" % (hoja, a1)


def leer(hoja=HOJA):
    """Los valores de la hoja, como los ve la gente (texto formateado)."""
    E = _E()
    from urllib.parse import quote
    r = E._pedir('GET', '/values/%s' % quote(_rango(hoja, 'A1:J4000')))
    return r.get('values') or []


def mapa(v):
    """(índice de la cabecera, {columna: índice})."""
    i = PAD._cabecera(v)
    cab = [x.strip() for x in v[i]]
    return i, {c: cab.index(c) for c in COLUMNAS if c in cab}


def _celda(fila, j):
    return (fila[j] if j is not None and j < len(fila) else '').strip()


def filas_de(v, nombre):
    """[(número de fila, fila)] de quien se llama así (sin bandera ni tildes)."""
    i, col = mapa(v)
    n = PAD.norm(nombre)
    return [(k + 1, f) for k, f in enumerate(v) if k > i
            and PAD.norm(PAD.limpio(_celda(f, col['Rapero']))) == n]


def respaldar(v, que):
    import datetime as d
    import zoneinfo as z
    t = d.datetime.now(z.ZoneInfo('America/New_York')).strftime('%Y%m%d_%H%M')
    p = os.path.join(BASE, 'docs', 'respaldo_ids_lista_%s_%s.json' % (t, que))
    with io.open(p, 'w', encoding='utf-8') as f:
        json.dump(v, f, ensure_ascii=False)
    print('   respaldo -> %s' % os.path.relpath(p, BASE))


def _bandera(cc):
    cc = (cc or '').lower()
    if len(cc) != 2 or not cc.isalpha():
        return ''
    return chr(0x1F1E6 + ord(cc[0]) - 97) + chr(0x1F1E6 + ord(cc[1]) - 97)


def _pais_de(v, cc):
    """El nombre del país como lo escribe la Lista, sacado de la Lista."""
    i, col = mapa(v)
    for f in v[i + 1:]:
        if _celda(f, col.get('País')).lower() == cc.lower() and _celda(f, col.get('Bandera')):
            return _celda(f, col['Bandera'])
    return ''


def _nombre_pais(cc):
    """`'ve'` -> `'Venezuela'`, de `padron_t1.PAIS_ISO`: no se copia."""
    try:
        from padron_t1 import PAIS_ISO
    except Exception:                                    # noqa: BLE001
        return ''
    return next((n for n, c in PAIS_ISO.items() if c == (cc or '').lower()), '')


def _id_usado(v, did, salvo=None):
    i, col = mapa(v)
    for k, f in enumerate(v):
        if k > i and k + 1 != salvo and _celda(f, col.get('Discord ID')) == did:
            return k + 1, _celda(f, col['Rapero'])
    # 🪪 la OTRA cuenta de alguien (`cuentas` en datos/akas_a_mano.json) también es suya: el 12/11/2026 la otra cuenta de
    # Shadow entró como «VALLES-T» porque esto sólo miraba la columna del ID
    quien = _otra_cuenta_de(did)
    propia = salvo and 0 < salvo <= len(v) and PAD.norm(PAD.limpio(_celda(v[salvo - 1], col['Rapero']))) == PAD.norm(quien)
    if quien and not propia:
        return 0, '%s (otra cuenta suya, akas_a_mano.json)' % quien
    return None


def _otra_cuenta_de(did):
    """De quién es esa cuenta según `cuentas` de datos/akas_a_mano.json, o ''."""
    try:
        with io.open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'datos',
                                  'akas_a_mano.json'), encoding='utf-8') as f:
            cs = (json.load(f) or {}).get('cuentas') or {}
    except (OSError, ValueError):
        return ''
    return next((q for q, ds in cs.items() if str(did) in {str(x) for x in ds or []}), '')


# ── agregar ────────────────────────────────────────────────────────────
def _con_codigo(nombre):
    if os.path.join(BASE, 'bot') not in sys.path:
        sys.path.insert(0, os.path.join(BASE, 'bot'))
    from filtro_nombres import con_codigo
    return con_codigo(nombre)


def agregar(nombre, cc, did, nota='', aplicar=False):
    """Una fila nueva al final de la Lista. Devuelve el número de fila o None."""
    if _con_codigo(nombre):
        print('   ⚠️ «%s» trae código adentro: no se agrega (filtro_nombres.con_codigo)' % nombre)
        return None
    v = leer()
    i, col = mapa(v)
    if filas_de(v, nombre):
        print('   ⚠️ «%s» ya está en la Lista (fila %d): no se agrega'
              % (nombre, filas_de(v, nombre)[0][0]))
        return None
    if did:
        otro = _id_usado(v, did)
        if otro:
            print('   ⚠️ el ID %s ya es de «%s» (fila %d): no se agrega'
                  % (did, otro[1], otro[0]))
            return None
    ultima = max(k + 1 for k, f in enumerate(v) if k > i and _celda(f, col['Rapero']))
    n = ultima + 1
    fila = [''] * len(COLUMNAS)
    pon = lambda c, x: fila.__setitem__(COLUMNAS.index(c), x)
    pon('Rapero', ('%s %s' % (nombre, _bandera(cc))).strip())
    # ⚠️ SI NADIE MÁS DE LA LISTA ES DE ESE PAÍS, `_pais_de` DA VACÍO, y una
    # `Bandera` vacía deja a la persona afuera del portón
    # (`verificados.pasa()` la lee). El nombre sale de `PAIS_ISO`.
    pon('Bandera', _pais_de(v, cc) or _nombre_pais(cc))
    pon('Verificado', '❓')
    pon('Discord ID', did or '')
    pon('Notas', nota)
    pon('Nombre', nombre)
    pon('País', (cc or '').lower())
    print('   fila %d  %s' % (n, ' | '.join(fila)))
    if not aplicar:
        return n
    respaldar(v, 'agregar')
    _E().poner(_rango(HOJA, 'A%d:J%d' % (n, n)), [fila])
    print('   ✅ agregado')
    return n


def agregar_varios(personas, aplicar=False):
    """Varias filas nuevas de una vez: `[(nombre, cc, did, nota)]`.

    Las mismas reglas que `agregar()` —no entra un nombre que ya está ni un
    Discord que ya es de otra fila—, con UNA lectura y UNA escritura para
    todos: ✅ Decidir agrega de a decenas (`decidir.por_discord()`), y de a
    una eran dos pedidos por persona contra una cuota de 60 por minuto.
    Devuelve `{did: número de fila}` de los que entran (o entrarían).
    """
    if not personas:
        return {}
    v = leer()
    i, col = mapa(v)
    ultima = max(k + 1 for k, f in enumerate(v) if k > i and _celda(f, col['Rapero']))
    filas, out, vistos_n, vistos_id = [], {}, set(), set()
    for nombre, cc, did, nota in personas:
        if filas_de(v, nombre) or PAD.norm(nombre) in vistos_n:
            print('   ⚠️ «%s» ya está en la Lista: no se agrega' % nombre)
            continue
        if did and (_id_usado(v, did) or did in vistos_id):
            print('   ⚠️ el ID %s ya está en la Lista: «%s» no se agrega' % (did, nombre))
            continue
        # 🎤 un nombre de famoso no entra solo (sheet/famosos.py): a mano, con `--agregar`, sí
        if _es_famoso(nombre):
            print('   ⚠️ «%s» es el nombre de un rapero famoso: no se agrega solo (sheet/famosos.py)' % nombre)
            continue
        if _con_codigo(nombre):
            print('   ⚠️ «%s» trae código adentro: no se agrega solo (filtro_nombres.con_codigo)' % nombre)
            continue
        fila = [''] * len(COLUMNAS)
        pon = lambda c, x, f=fila: f.__setitem__(COLUMNAS.index(c), x)
        pon('Rapero', ('%s %s' % (nombre, _bandera(cc))).strip())
        pon('Bandera', _pais_de(v, cc) or _nombre_pais(cc))
        pon('Verificado', '❓')
        pon('Discord ID', did or '')
        pon('Notas', nota)
        pon('Nombre', nombre)
        pon('País', (cc or '').lower())
        filas.append(fila)
        out[did] = ultima + len(filas)
        vistos_n.add(PAD.norm(nombre))
        vistos_id.add(did)
    for fila in filas:
        print('   + %s' % ' | '.join(x for x in fila if x))
    if not filas or not aplicar:
        return out
    respaldar(v, 'agregar_varios')
    _E().poner(_rango(HOJA, 'A%d:J%d' % (ultima + 1, ultima + len(filas))), filas)
    print('   ✅ %d agregado(s)' % len(filas))
    return out


# ── poner un Discord ID ────────────────────────────────────────────────
def poner_id(nombre, did, aplicar=False):
    v = leer()
    i, col = mapa(v)
    fs = filas_de(v, nombre)
    if len(fs) != 1:
        print('   ⚠️ «%s» está %d veces en la Lista: no sé a cuál ponerle el ID'
              % (nombre, len(fs)))
        return False
    n, f = fs[0]
    ya = _celda(f, col['Discord ID'])
    if ya == did:
        print('   ya tenía ese ID')
        return True
    if ya:
        print('   ⚠️ «%s» ya tiene otro ID (%s): eso lo decide Dlx' % (nombre, ya))
        return False
    otro = _id_usado(v, did, salvo=n)
    if otro:
        print('   ⚠️ el ID %s ya es de «%s» (fila %d)' % (did, otro[1], otro[0]))
        return False
    letra = chr(ord('A') + col['Discord ID'])
    print('   fila %d  %s  ->  %s%d = %s' % (n, _celda(f, col['Rapero']), letra, n, did))
    if aplicar:
        respaldar(v, 'id')
        _E().poner(_rango(HOJA, '%s%d' % (letra, n)), [[did]])
        print('   ✅ puesto')
    return True


# ── la cuenta nueva ─────────────────────────────────────────────────────
def cuenta_nueva(nombre, did, motivo, aplicar=False):
    """🔑 ALGUIEN PERDIÓ SU CUENTA DE DISCORD Y TIENE OTRA: la fila pasa a la cuenta nueva.

    Nace con Lvel, 17/10/2026 (Dlx: *«esta es la nueva cuenta de lven 1241407042195816459»*). `--id` no pisa un ID que
    ya está —eso lo decide Dlx—, y esto es justamente cuando Dlx lo decidió: por eso pide el motivo, que va a las Notas
    con la cuenta vieja. ⚠️ LA CUENTA VIEJA NO SE PIERDE: queda escrita en las Notas («cuenta anterior …»), para saber
    de quién eran lo que hizo con ella —su Tienda, su Pase— y para pasárselo a la nueva.
    """
    if not str(did).isdigit() or not motivo:
        print('   ⚠️ hace falta el ID nuevo (sólo números) y el motivo')
        return False
    v = leer()
    i, col = mapa(v)
    fs = filas_de(v, nombre)
    if len(fs) != 1:
        print('   ⚠️ «%s» está %d veces en la Lista: no sé a cuál' % (nombre, len(fs)))
        return False
    n, f = fs[0]
    ya = _celda(f, col['Discord ID'])
    if ya == did:
        print('   ya tenía esa cuenta')
        return True
    otro = _id_usado(v, did, salvo=n)
    if otro:
        print('   ⚠️ la cuenta %s ya es de «%s» (fila %d): eso lo decide Dlx' % (did, otro[1], otro[0]))
        return False
    nota = ('%s · cuenta anterior %s (%s)' % (_celda(f, col.get('Notas')), ya or 'ninguna',
                                             motivo)).lstrip(' ·')
    cambios = [('Discord ID', did), ('Notas', nota)]
    for c, x in cambios:
        print('   fila %d  %-10s %s  ->  %s' % (n, c, _celda(f, col.get(c)) or '—', x))
    if not aplicar:
        return True
    respaldar(v, 'cuenta')
    for c, x in cambios:
        _E().poner(_rango(HOJA, '%s%d' % (chr(ord('A') + col[c]), n)), [[x]])
    print('   ✅ la fila es de la cuenta nueva')
    return True


def quitar_id(nombre, motivo, aplicar=False):
    """🔑 LA CUENTA NO ERA DE ESA FILA: se le saca, y queda escrita en las Notas con el motivo.

    Nace con EGI 🇵🇦, 17/10/2026: su fila tenía la cuenta @franciscoegipto, que se anota como «francis 🇨🇷», «Egipto
    🇨🇷» y «Egi 🇨🇷», y Dlx: *«son dos; la cuenta es de francis»*. Para dársela a otro hay que sacarla primero —una
    cuenta es de una sola fila (`_id_usado()`)—.
    """
    if not motivo:
        print('   ⚠️ hace falta el motivo')
        return False
    v = leer()
    i, col = mapa(v)
    fs = filas_de(v, nombre)
    if len(fs) != 1:
        print('   ⚠️ «%s» está %d veces en la Lista: no sé a cuál' % (nombre, len(fs)))
        return False
    n, f = fs[0]
    ya = _celda(f, col['Discord ID'])
    if not ya:
        print('   no tenía cuenta')
        return True
    nota = ('%s · sin la cuenta %s (%s)' % (_celda(f, col.get('Notas')), ya, motivo)).lstrip(' ·')
    cambios = [('Discord ID', ''), ('Notas', nota)]
    for c, x in cambios:
        print('   fila %d  %-10s %s  ->  %s' % (n, c, _celda(f, col.get(c)) or '—', x or '—'))
    if not aplicar:
        return True
    respaldar(v, 'quitar_id')
    for c, x in cambios:
        _E().poner(_rango(HOJA, '%s%d' % (chr(ord('A') + col[c]), n)), [[x]])
    print('   ✅ sin cuenta')
    return True


# ── renombrar ──────────────────────────────────────────────────────────
def renombrar(viejo, nuevo, motivo='', aplicar=False):
    """Le cambia el nombre a una fila: `Rapero` (con su bandera) y `Nombre`.

    🔑 NACE DE VALEN, 25/09/2026. El alta automática lo cargó con su apodo
    de Urban Freestyle —«La Loquita [Uma Cryu]»— mientras en DRA se llama
    «Catarsis», y hubo que elegir. Ganó el de Urban Freestyle (Dlx: *«debería
    usar el de urban freestyle, es correcto»*), así que no se usó; pero
    ningún script sabía cambiar un nombre, y borrar la fila para volver a
    darla de alta le saca el ID, el país y la verificación.

    ⚠️ EL NOMBRE VIEJO QUEDA EN LAS NOTAS, no se pierde: si una llave lo
    escribe así, alguien tiene que poder saber quién era.

    🏳️ EL NOMBRE NUEVO VA SIN BANDERA (01/12/2026): la bandera la pone el
    país de la fila. Con `--renombrar "Makmah 🇦🇷" "Makmah 🇦🇷"` salía
    «Makmah 🇦🇷 🇻🇪» y el `Nombre` con la bandera adentro; ahora el nuevo se
    limpia, así que renombrar al mismo nombre sólo le arregla la bandera.
    """
    nuevo = PAD.limpio(nuevo)
    v = leer()
    i, col = mapa(v)
    fs = filas_de(v, viejo)
    if len(fs) != 1:
        print('   ⚠️ «%s» está %d veces en la Lista: no sé a cuál renombrar'
              % (viejo, len(fs)))
        return False
    n, f = fs[0]
    # ⚠️ la MISMA fila no cuenta como «ya está»: «@j.nibbana» → «j.nibbana» (17/11/2026) es la misma clave, y la
    # búsqueda por clave encontraba la fila que se iba a renombrar
    otra = [x for x in filas_de(v, nuevo) if x[0] != n]
    if otra:
        print('   ⚠️ «%s» ya está en la Lista (fila %d): no se renombra' % (nuevo, otra[0][0]))
        return False
    nota = ('%s · antes «%s» (%s)'
            % (_celda(f, col.get('Notas')), PAD.limpio(_celda(f, col['Rapero'])),
               motivo or _ahora_et())).lstrip(' ·')
    cambios = [('Rapero', ('%s %s' % (nuevo, _bandera(_celda(f, col.get('País'))))).strip()),
               ('Nombre', nuevo), ('Notas', nota)]
    for c, x in cambios:
        print('   fila %d  %-7s %s  ->  %s' % (n, c, _celda(f, col.get(c)) or '—', x))
    if not aplicar:
        return True
    respaldar(v, 'renombrar')
    for c, x in cambios:
        _E().poner(_rango(HOJA, '%s%d' % (chr(ord('A') + col[c]), n)), [[x]])
    print('   ✅ renombrado')
    return True


def poner_pais(nombre, cc, motivo='', aplicar=False):
    """Le cambia el país a una fila: `País` (el código), `Bandera` (el nombre, como lo escribe la Lista) y la
    bandera pegada al `Rapero`.

    🔑 NACE DE NXUZ, 04/10/2026. La Lista decía «Nexus 🇨🇱 · Chile» y su cuenta (elinzano1009) tiene rol de Perú
    en SNK, URB y LIVONIA, y en DDF lo escriben 🇵🇪 siempre; ninguna de las tres cuentas «Nexus» tiene Chile. Dlx:
    *«VA»*. `autoverificar.py` no lo arreglaba porque sólo escribe el país de quien no tiene (`❓` o vacío), a
    propósito: un país escrito a mano gana. Éste es el «a mano».

    ⚠️ EL PAÍS VIEJO QUEDA EN LAS NOTAS, como en `renombrar()`.
    """
    v = leer()
    i, col = mapa(v)
    fs = filas_de(v, nombre)
    if len(fs) != 1:
        print('   ⚠️ «%s» está %d veces en la Lista: no sé a cuál cambiarle el país' % (nombre, len(fs)))
        return False
    cc = (cc or '').lower()
    pais = _pais_de(v, cc) or _nombre_pais(cc)
    if not _bandera(cc) or not pais:
        print('   ⚠️ «%s» no es un código de país que la Lista conozca' % cc)
        return False
    n, f = fs[0]
    nombre_vis = PAD.limpio(_celda(f, col['Rapero']))
    antes = '%s %s' % (_celda(f, col.get('Bandera')) or '—', _celda(f, col.get('País')) or '')
    nota = ('%s · antes %s (%s)' % (_celda(f, col.get('Notas')), antes.strip(), motivo or _ahora_et())).lstrip(' ·')
    cambios = [('Rapero', ('%s %s' % (nombre_vis, _bandera(cc))).strip()), ('Bandera', pais), ('País', cc),
               ('Notas', nota)]
    for c, x in cambios:
        print('   fila %d  %-7s %s  ->  %s' % (n, c, _celda(f, col.get(c)) or '—', x))
    if not aplicar:
        return True
    respaldar(v, 'pais')
    for c, x in cambios:
        _E().poner(_rango(HOJA, '%s%d' % (chr(ord('A') + col[c]), n)), [[x]])
    print('   ✅ país cambiado')
    return True


# ── fusionar dobles ────────────────────────────────────────────────────
def dobles():
    """[(alias, real)] como los cuenta `construir_akas.py` en cada corrida."""
    with io.open(os.path.join(BASE, 'datos', 'akas.json'), encoding='utf-8') as f:
        alias = json.load(f).get('alias') or {}
    padron = PAD.cargar()
    nombres = {PAD.norm(p['raw']) for p in padron}
    return [(p['raw'], alias[PAD.norm(p['raw'])]) for p in padron
            if PAD.norm(p['raw']) in alias
            and PAD.norm(alias[PAD.norm(p['raw'])]) in nombres
            and PAD.norm(alias[PAD.norm(p['raw'])]) != PAD.norm(p['raw'])]


def _otras_cuentas(real):
    """Los Discord ID que `datos/akas_a_mano.json` (`cuentas`) declara como OTRAS cuentas de `real`."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'akas_a_mano.json'), encoding='utf-8') as f:
            cu = (json.load(f) or {}).get('cuentas') or {}
    except (OSError, ValueError):
        return set()
    return {str(x) for k, ids in cu.items() if PAD.norm(k) == PAD.norm(real) for x in (ids or [])}


def _mezcla(real, doble, col, alias_full, otras=()):
    """La fila real con lo que la doble tenía y ella no. None si chocan IDs.

    🔑 DOS IDS DISTINTOS SÍ SE FUNDEN si el de la doble ya está declarado como OTRA cuenta del real (`cuentas` de
    `akas_a_mano.json`). Dlx, 02/12/2026: *«if there's enough evidence to connect both of them go ahead do it»*: la
    prueba se anota en `cuentas` (con su porqué en `_leeme`) y la fila queda con el ID del real."""
    out = list(real) + [''] * (len(COLUMNAS) - len(real))
    out = out[:len(COLUMNAS)]
    for c in ('Bandera', 'SV', 'Discord ID', 'Avatar', 'País', 'Crew'):
        j = col.get(c)
        if j is None:
            continue
        a, b = _celda(real, j), _celda(doble, j)
        if c == 'Discord ID' and a and b and a != b:
            if b not in otras:
                return None
            continue
        if not a and b:
            out[j] = b
    j = col.get('Verificado')
    if j is not None:
        a, b = _celda(real, j), _celda(doble, j)
        ra = VERIFICADO.index(a) if a in VERIFICADO else 0
        rb = VERIFICADO.index(b) if b in VERIFICADO else 0
        out[j] = b if rb > ra else a
    j = col.get('Notas')
    if j is not None:
        partes = [x for x in (_celda(real, j), _celda(doble, j)) if x]
        partes.append('fusionada con «%s» (Dlx, %s)' % (alias_full, _ahora_et()))
        vistas = []
        for x in partes:
            if x not in vistas:
                vistas.append(x)
        out[j] = ' · '.join(vistas)[:480]
    return out


def fusionar(aplicar=False, solo=None):
    """`solo`: el nombre REAL de la Lista cuyos dobles se fusionan, y ningún otro (10/11/2026: Dlx decidió ZTR → Shadow
    y `--fusionar` quería hacer también siete pares de antes que nadie había mandado a fusionar en esa tanda)."""
    v = leer()
    i, col = mapa(v)
    plan, cambios, borrar = [], [], []
    # 🔴 POR REAL, NO POR PAR. Dos alias del mismo rapero daban dos cambios
    # sobre la misma fila y el segundo pisaba la mezcla del primero; y si
    # la segunda fila de un alias chocaba de ID, la primera ya estaba en
    # `borrar` sin haberse mezclado (auditoría del 25/09/2026). Ahora cada
    # real junta todos sus alias sobre UNA fila, y un alias se borra sólo
    # si TODAS sus filas se mezclaron.
    por_real = {}
    for a, r in dobles():
        if solo is None or PAD.norm(r) == PAD.norm(solo):
            por_real.setdefault(r, []).append(a)
    for r, alias in por_real.items():
        fr = filas_de(v, r)
        if len(fr) != 1:
            print('   ⚠️ %s: %d fila(s) del real; se saltea' % (r, len(fr)))
            continue
        nr, fila = fr[0]
        tocada = False
        for a in alias:
            fa = filas_de(v, a)
            if not fa:
                print('   ⚠️ %s -> %s: el alias no tiene fila; se saltea' % (a, r))
                continue
            prueba, suyas = fila, []
            for na, doble in fa:
                m = _mezcla(prueba, doble, col, _celda(doble, col['Rapero']), _otras_cuentas(r))
                if m is None:
                    print('   ⚠️ %s -> %s: tienen DOS Discord ID distintos y el de %s no está en `cuentas` de %s '
                          '(akas_a_mano.json); se saltea' % (a, r, a, r))
                    break
                prueba = m
                suyas.append(na)
            else:
                fila, tocada = prueba, True
                borrar += suyas
                plan.append((a, r, nr, suyas))
        if tocada:
            cambios.append((nr, fila))
    for a, r, nr, ns in plan:
        print('   %-12s -> %-12s  queda la fila %d, se va la %s'
              % (a, r, nr, ', '.join(str(x) for x in ns)))
    for nr, fila in cambios:
        print('      fila %d: %s' % (nr, ' | '.join(fila[:8])[:150]))
    if not aplicar or not plan:
        print('\n   %d fusión(es)%s' % (len(plan), '' if aplicar else ' — nada escrito (falta --aplicar)'))
        return plan
    respaldar(v, 'fusion')
    E = _E()
    # 1 · primero las filas reales, con lo que heredan (antes de borrar:
    # borrar corre los números de las filas de abajo)
    E._pedir('POST', '/values:batchUpdate', json={
        'valueInputOption': 'RAW',
        'data': [{'range': _rango(HOJA, 'A%d:J%d' % (nr, nr)), 'values': [fila]}
                 for nr, fila in cambios]})
    # 2 · después las dobles, de abajo para arriba en un solo pedido
    meta = E._pedir('GET', '?fields=sheets.properties')
    sid = next(s['properties']['sheetId'] for s in meta['sheets']
               if s['properties']['title'] == HOJA)
    E._pedir('POST', ':batchUpdate', json={'requests': [
        {'deleteDimension': {'range': {'sheetId': sid, 'dimension': 'ROWS',
                                       'startIndex': n - 1, 'endIndex': n}}}
        for n in sorted(set(borrar), reverse=True)]})
    # 3 · y se relee: cada alias tiene que haber desaparecido y cada real seguir
    v2 = leer()
    mal = [a for a, r, _, _ in plan if filas_de(v2, a) or len(filas_de(v2, r)) != 1]
    if mal:
        print('   🔴 después de fusionar no cierra: %s' % mal)
    else:
        print('   ✅ %d fusionada(s); la Lista quedó con %d fila(s) menos'
              % (len(plan), len(set(borrar))))
    return plan


# ── la hoja AKAs ───────────────────────────────────────────────────────
def sacar_no_confundir(a, b, aplicar=False):
    """Borra de AKAs el par «NO CONFUNDIR» a/b (y su motivo). Sólo esas celdas."""
    v = leer(HOJA_AKAS)
    par = {PAD.norm(PAD.limpio(a)), PAD.norm(PAD.limpio(b))}
    for k, f in enumerate(v):
        for j in range(len(f) - 1):
            if {PAD.norm(PAD.limpio(f[j])), PAD.norm(PAD.limpio(f[j + 1]))} == par \
                    and all(PAD.limpio(x) for x in f[j:j + 2]):
                letra = chr(ord('A') + j)
                fin = chr(ord('A') + j + 2)
                print('   AKAs fila %d  %s:%s  %s' % (k + 1, letra, fin, f[j:j + 3]))
                if aplicar:
                    respaldar(v, 'akas')
                    _E().poner(_rango(HOJA_AKAS, '%s%d:%s%d' % (letra, k + 1, fin, k + 1)),
                               [['', '', '']])
                    print('   ✅ sacado')
                return True
    print('   no encontré el par %s / %s en AKAs' % (a, b))
    return False


def main():
    # ⚠️ `--desde-aca` es del permiso de escribir desde una PC (`espejo_t1.un_escritor()`), no un argumento: sin
    # sacarlo, los comandos de largo fijo (`--cuenta-nueva`, `--id`) mostraban la ayuda (17/11/2026, con Deko)
    args = [a for a in sys.argv[1:] if a not in ('--aplicar', '--desde-aca')]
    aplicar = '--aplicar' in sys.argv
    if not args or args[0] == '--fusionar':
        fusionar(aplicar, args[args.index('--solo') + 1] if '--solo' in args and args.index('--solo') + 1 < len(args) else None)
    elif args[0] == '--agregar' and len(args) >= 4:
        agregar(args[1], args[2], args[3], args[4] if len(args) > 4 else '', aplicar)
    elif args[0] == '--id' and len(args) == 3:
        poner_id(args[1], args[2], aplicar)
    elif args[0] == '--cuenta-nueva' and len(args) == 4:
        cuenta_nueva(args[1], args[2], args[3], aplicar)
    elif args[0] == '--quitar-id' and len(args) == 3:
        quitar_id(args[1], args[2], aplicar)
    elif args[0] == '--renombrar' and len(args) >= 3:
        renombrar(args[1], args[2], args[3] if len(args) > 3 else '', aplicar)
    elif args[0] == '--pais' and len(args) >= 3:
        poner_pais(args[1], args[2], args[3] if len(args) > 3 else '', aplicar)
    elif args[0] == '--sacar-no-confundir' and len(args) == 3:
        sacar_no_confundir(args[1], args[2], aplicar)
    else:
        print(__doc__)


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    main()
