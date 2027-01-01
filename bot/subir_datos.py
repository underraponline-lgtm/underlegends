"""SUBIR A KV LO QUE EL WORKER NECESITA SABER.

    python bot/subir_datos.py            escribe todo
    python bot/subir_datos.py --ver      lee un par de claves, no escribe
    python bot/subir_datos.py --mismas-cartas
                                         escribe, y NO reescribe `meta` si lo
                                         único distinto es el sello: la corrida
                                         no subió cartas (ver pipeline.py)

⚠️ **UNA CLAVE POR PERSONA, NO UN BLOB.** Es la decisión de `CLAUDE.bot.md` y
el motivo es el límite que manda: **10 ms de CPU por request**. Esperar red no
gasta, pero **parsear sí**. Si el Worker se bajara un JSON con las 138 y le
hiciera `JSON.parse` en cada comando, se pasa — y el problema vuelve
disfrazado, porque "leer de KV" suena a que ya se respetó la regla.

Con `p:konan` lee un valor chico y parsea un objeto.

QUÉ SE ESCRIBE
--------------
    p:<nombre>        los datos de esa persona — EN EL DURABLE OBJECT, no en KV
    d:<discord_id>    a qué nombre corresponde ese ID
    meta              el sello de la corrida y cuántos hay

🧠 **`p:` VIVE EN EL OBJETO DESDE EL 06/10/2026** (`subir_personas()`). Era casi todo
el cupo de KV: unas 230 escrituras por corrida, porque los números del /versus se
miden contra el pool y se mueven con cada evento, y el 06/10 a las 7:57 PM iban 909
de 1.000. El objeto da 100.000 filas por día y escribe sólo lo que cambió. El Worker
la lee de ahí (`leerP()`) y, si el objeto no contesta, de KV, donde quedan las de
antes. **Si el objeto no la toma, esta corrida la escribe en KV como siempre**:
gastar cupo es mejor que dejar un /card viejo.

⚠️ **`d:` ES LO QUE HACE ANDAR `/card` SIN ESCRIBIR NADA.** La interacción trae
el ID de quien la usó; con este índice el bot sabe quién es. Hoy alcanza para
**101 de 138** — los que tienen el ID cargado en el Operativo.

⚠️ **LOS LÍMITES DE ESCRITURA DE KV SON 1.000 POR DÍA**, y por eso el reparto
es *el pipeline escribe, el Worker sólo lee*. Una corrida completa son ~240
escrituras: entra cómodo, pero no da para escribir desde el Worker.

⚠️ **EL VALOR ES CHICO A PROPÓSITO.** Cada campo que se agregue lo paga el
Worker en parseo, 138 veces por comando que se use. Lo que no decide qué
dibujar, no va.
"""
import io
import json
import os
import re
import sys
import time

import requests

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, os.path.join(BASE, 'sheet'))

CUENTA = 'a85733396fd158a8e9660b02e20f33c8'
KV = 'a87399a3a0b647b0803aa90509ccce56'
API = ('https://api.cloudflare.com/client/v4/accounts/%s/storage/kv/namespaces/%s'
       % (CUENTA, KV))

# El requisito de la Competitiva, que decide en qué carta abre `/card`.
# ⚠️ Vive en comun/requisitos.py; acá se lee de ahí y no se copia el número.
sys.path.insert(0, BASE)
from comun.requisitos import REQUISITOS  # noqa: E402
from comun.requisitos import falta as REQ_FALTA  # noqa: E402
from comun.rangos import UMBRAL, ACENTO  # noqa: E402
sys.path.insert(0, SCR)
import verificados as VERIF  # noqa: E402
import clave_ciclo as CC  # noqa: E402  la clave del ciclo, en un solo lugar
from que_cambio import SERVIDORES as _CAMISETAS  # noqa: E402  los servidores con carta de Servidor

# ⚠️ LOS SEIS TRAMOS VIEJOS DEL SHEET. No son una alternativa ni una opción:
# son lo que la columna `Rango` del Sheet y los roles de Discord dicen HOY,
# mientras las cartas usan los ocho de `comun/rangos.py`. Están acá para
# poder MEDIR el desfase en vez de recitarlo — ver `desfase_rangos()`.
UMBRAL_VIEJO = [('S', 65), ('A', 47), ('B', 36), ('C', 23), ('D', 17)]


def _letra(score, tabla):
    for r, t in tabla:
        if score >= t:
            return r
    return 'E'


def desfase_rangos(gente):
    """Cuántas personas llevan una letra en el Sheet y otra en su carta.

    ⚠️ SE CALCULA, NO SE ESCRIBE. CLAUDE.md dice «26 de 138», medido contra el
    Sheet en vivo el 16/09/2026. Ese número **envejece**: cambia con cada
    persona que entra y con cada Score que se mueve. Un `/owner` que lo
    recitara estaría mintiendo la primera vez que el pool se refresque.

    ⚠️ Y NO HACE FALTA LEER EL SHEET. Sus seis tramos son una función del
    Score y el Sheet **no calcula nada** —cero fórmulas, es una vitrina—, así
    que las dos letras salen del mismo número que ya está acá.
    """
    n = 0
    for x in gente:
        try:
            sc = float(x.get('score'))
        except (TypeError, ValueError):
            continue
        if _letra(sc, UMBRAL) != _letra(sc, UMBRAL_VIEJO):
            n += 1
    return n


def env(clave):
    for linea in io.open(os.path.join(BASE, '.env'), encoding='utf-8'):
        if linea.strip().startswith(clave + '='):
            return linea.split('=', 1)[1].strip().strip('"\'')
    sys.exit('falta %s en .env' % clave)


def sesion():
    s = requests.Session()
    s.headers['Authorization'] = 'Bearer ' + env('CLOUDFLARE_API_TOKEN')
    return s


def _ok(r, que):
    try:
        j = r.json()
    except Exception:
        print('  ⚠️ %s -> %d %s' % (que, r.status_code, r.text[:140]))
        return None
    if not j.get('success'):
        for e in j.get('errors') or []:
            print('  ⚠️ %s  [%s] %s' % (que, e.get('code'), str(e.get('message'))[:120]))
        return None
    return j.get('result')


def _n(x, dec=0):
    """Un número limpio, o None si no hay dato. `''` y 0 no son lo mismo."""
    if x is None or x == '':
        return None
    try:
        f = float(str(x).replace('%', '').replace(',', '').strip())
    except (TypeError, ValueError):
        return None
    return round(f, dec) if dec else int(round(f))


def versus_de(k, c, t, nac):
    """Los números que `/versus` compara, uno por categoría.

    ⚠️ **UNA CATEGORÍA SÓLO ENTRA SI TIENE SU NÚMERO CABEZA.** Sin Score no
    hay versus competitivo, y mandar el resto igual haría que el bot dibujara
    una tabla de sub-stats debajo de un veredicto que no puede dar. Es «sin
    dato no hay pieza» aplicado a esto.

    ⚠️ **LA SERVIDOR NO TIENE NÚMERO PROPIO Y POR ESO VA POR PUESTO.** Medido:
    `03_Servidor/generar.py:136` toma el `ovr` del pool de TEMPORADA — está
    comentado ahí mismo como «los cuatro prestados». O sea que un versus de
    Servidor por OVR daría exactamente lo mismo que uno de Temporada, y las
    dos categorías dejarían de medir cosas distintas. Lo que sí es de ese
    servidor es **tu puesto ahí**.
    """
    out = {}
    # ── Temporada: el OVR, y los cinco que lo componen ──────────────────────
    # PTS 36% · EVT 20% · WR 16% · POD 16% · CAZ 12%. Son los cinco de la
    # fórmula, no cinco elegidos a gusto: así la tabla explica el veredicto.
    ovr = _n(t.get('ovr'))
    if ovr:
        out['t'] = {'ovr': ovr, 'pts': _n(t.get('pts')), 'ev': _n(t.get('ev')),
                    'wr': _n(t.get('wr'), 1), 'pod': _n(t.get('pod')),
                    'caz': _n(t.get('caz'))}
    # ── Competitiva: el Score y las cinco dimensiones ───────────────────────
    sc = _n(c.get('score'), 1)
    if sc:
        out['c'] = {'sc': sc, 'ef': _n(c.get('E')), 'co': _n(c.get('C')),
                    'dm': _n(c.get('Dm')), 'te': _n(c.get('T')),
                    'di': _n(c.get('V'))}
        # 🔑 EL NÚMERO DEL RANKING COMPETITIVO, sólo de quien lo tiene (pasa la
        # puerta de 10 y es miembro: `pos` hasta `total`). Lo miraba `/numeral` (hoy `/apodo` lee `apodos`):
        # Dlx, 29/09/2026, el «#» del apodo es «ÚNICAMENTE» de ellos.
        try:
            if c.get('pos') and c.get('total') and int(c['pos']) <= int(c['total']):
                out['c']['n'] = int(c['pos'])
        except (TypeError, ValueError):
            pass
    # ── País: el OVR Nacional y tu puesto dentro del país ───────────────────
    # ⚠️ `None` Y NO 0 CUANDO NO HAY Score Selección. Ver comun/nacional.py.
    on = nac.get(c.get('raw'))
    if on:
        # ⚠️ `arc_pais` POR EL MISMO MOTIVO QUE `arc_sv`, abajo: «1/33» contra
        # «6/25» son puestos en paises de distinto tamaño. Konan es 1 de 33 en
        # Argentina y Bloody 6 de 25 en Colombia — el 1 y el 6 no se restan.
        out['p'] = {'ovr': on, 'pos': c.get('pos_pais') or '',
                    'arc': _n(c.get('arc_pais'))}
    # ── Servidor: el puesto, y el percentil para poder compararlos ──────────
    # ⚠️ `arc_sv` NO ES DECORACIÓN: «1/18» contra «3/26» son puestos en
    # poblaciones distintas y el más chico no es el mejor. El percentil los
    # pone en la misma escala; el puesto se manda igual porque es lo que la
    # persona reconoce de su carta.
    if c.get('pos_sv'):
        out['s'] = {'pos': c['pos_sv'], 'arc': _n(c.get('arc_sv')),
                    'ev': _n(c.get('ev'))}
    return out


# los dos prefijos que este script es dueño de escribir. Todo lo demás
# que vive en KV —`reg:`, `cfg:`, `foto:`, `pnick:`, `meta`— lo escribe
# otro y no se toca.
#
# ⚠️ `pnick:` EMPIEZA CON `p` Y NO ES NUESTRO. Por eso se compara el
# prefijo con los dos puntos y no la primera letra: `k.startswith('p')`
# habría borrado la configuración de apodos.
MIOS = ('p:', 'd:', 'dn:', 'dx:')


def cuentas_extra(gente, par_d, par_dn, cuentas=None, bajas=None):
    """Las `dx:<id>` de las cuentas EXTRA de cada uno (`cuentas` de `datos/akas_a_mano.json`): `[{key, value}]`.

    Sólo de quien está en `gente` (tiene carta) y sólo con un ID que no sea ya de nadie: una cuenta extra no le
    quita la llave a otro. Ver el comentario de `armar()`.

    🔴 `dx:` Y NO `dn:` (revisión del 04/10/2026). En `dn:` el Worker no distinguía la cuenta extra de la de la Lista:
    `/borrar-mis-datos` desde la segunda cuenta de Monet le borraba el perfil, las cartas y la foto a la primera, y
    `/card` le guardaba como foto de la carta el avatar de la segunda. Con su propia clave, la extra abre las cartas
    (`claveCarta()`) y nada más; si pide borrar, se borra sólo ella. Y respeta las bajas (`olvido:`): quien pidió salir
    desde esa cuenta no vuelve en la corrida siguiente."""
    if cuentas is None:
        try:
            with io.open(os.path.join(BASE, 'datos', 'akas_a_mano.json'), encoding='utf-8') as f:
                cuentas = (json.load(f) or {}).get('cuentas') or {}
        except (OSError, ValueError):
            cuentas = {}
    if bajas is None:
        try:
            import verificados as _VER
            bajas = set(_VER._olvidados())
        except Exception:                                # noqa: BLE001
            bajas = set()
    clave_de = {}
    for k, x in gente:
        clave_de.setdefault(str(x.get('raw') or '').lower(), k)
    out, vistos = [], set()
    for nombre, ids in cuentas.items():
        k = clave_de.get(str(nombre).lower())
        if not k:
            continue
        for did in ids or ():
            did = str(did).strip()
            if did.isdigit() and did not in par_d and did not in par_dn and did not in bajas and did not in vistos:
                vistos.add(did)
                out.append({'key': 'dx:' + did, 'value': k})
    return out


def protegidas(claves, esperando):
    """Las de `claves` que no se borran porque su reemplazo todavía no se escribió.

    🔑 Una cuenta que pasa de `dn:<id>` a `d:<id>` —se verificó— tiene la nueva esperando (gente nueva espera a la hora
    tranquila, `puede_esperar()`): borrar la vieja antes la dejaba sin /card hasta esa hora. Se cuida todo lo de ese
    Discord ID (`d:`, `dn:`, `dx:`) mientras alguna de sus claves espere."""
    ids = {k.split(':', 1)[1] for k in esperando if k.split(':', 1)[0] in ('d', 'dn', 'dx') and ':' in k}
    return {k for k in claves if ':' in k and k.split(':', 1)[0] in ('d', 'dn', 'dx') and k.split(':', 1)[1] in ids}


def limpiar_huerfanas(s, pares, esperando=()):
    """Borra de KV las `p:`/`d:` que esta corrida ya no escribe.

    🔴 SIN ESTO EL PORTON NO FILTRA NADA. `subir_datos` sólo escribía, y
    una clave que deja de escribirse **se queda en KV con su valor
    viejo**: el bot la sigue leyendo y sigue sirviendo esa carta. O sea
    que sacar a alguien del conjunto no lo sacaba del bot.

    Medido el 22/09, aplicando el portón de identidad: KV tenía 469
    `p:` y la corrida escribía 312. Las **157** restantes habrían
    seguido contestando como si nada, y el filtro habría sido decorado.

    ⚠️ ES LA MISMA FORMA QUE ESTE REPO DOCUMENTA UNA Y OTRA VEZ —lo
    viejo dado por bueno— pero en el único lugar donde no se ve: lo que
    no se escribe no deja rastro en el log de lo que sí.

    ⚠️ Y UN BUILD VACIO NO PUEDE VACIAR KV. Si `armar()` sale mal y
    devuelve dos personas, esto borraría las otras 310 y el bot se
    quedaría sin nada que servir. Por eso frena si tendría que borrar
    más de la mitad: es el mismo guardián que el de los pools, por el
    mismo motivo.
    """
    quedan = {p['key'] for p in pares}
    claves, cursor = [], ''
    while True:
        r = s.get('%s/keys' % API,
                  params={'limit': 1000, 'cursor': cursor}, timeout=40).json()
        if not r.get('success'):
            print('  ⚠️ no pude listar KV: no limpio nada')
            return 0
        claves += [k['name'] for k in (r.get('result') or [])]
        cursor = (r.get('result_info') or {}).get('cursor') or ''
        if not cursor:
            break
    cuidar = protegidas(claves, esperando)
    sobran = [k for k in claves
              if k.startswith(MIOS) and k not in quedan and k not in cuidar]
    if not sobran:
        print('  ✅ no sobra ninguna clave vieja en KV')
        return 0
    nuestras = [k for k in claves if k.startswith(MIOS)]
    if len(sobran) > len(nuestras) / 2:
        print('  🔴 borraría %d de %d claves: eso no parece un cambio real.'
              % (len(sobran), len(nuestras)))
        print('     No limpio nada. Mirá `armar()` antes de insistir.')
        return 0
    print('  %d clave(s) vieja(s) que ya no corresponden: las borro'
          % len(sobran))
    for i in range(0, len(sobran), 1000):
        lote = sobran[i:i + 1000]
        if _ok(s.delete(API + '/bulk', json=lote), 'borrar %d' % i) is None:
            print('  ⚠️ no pude borrar la tanda %d' % (i // 1000 + 1))
            return i
    # ⚠️ SE VERIFICA VOLVIENDO A PREGUNTAR, como todo lo demás del repo:
    # un 200 dice que la API aceptó el pedido, no que la clave se fue.
    r = s.get('%s/keys' % API, params={'limit': 1000}, timeout=40).json()
    vivas = {k['name'] for k in (r.get('result') or [])}
    qued = [k for k in sobran if k in vivas]
    print('  %s %d borrada(s)%s'
          % ('✅' if not qued else '🔴', len(sobran) - len(qued),
             '' if not qued else ' · %d siguen ahí' % len(qued)))
    return len(sobran)


def _canales_llaves():
    """`[{id, sv, g}]`: los canales «llaves» conocidos de los servidores de la Liga.

    ⚠️ SÓLO LOS QUE SE LLAMAN «LLAVE…»: el lector del ciclo también conoce
    canales de plantillas, donde hay llaves vacías de ejemplo. Y sólo de los
    servidores confirmados: LIVONIA tiene llaves y no es de la Liga.

    🔑 MÁS LOS QUE CADA SERVIDOR ELIGIÓ EN SU /setup (21/11/2026): ése lo dijo su admin, así que entra aunque no se llame
    así y aunque todavía no haya tenido una llave. ⚠️ LOS YA VALIDADOS (`setup_ll` de la memoria, que deja
    `escuchar.validar_llaves_setup()`), no los crudos de `servidores.json`: uno en una categoría que el servidor declara
    afuera (una liga) no se lee como llave, tampoco en vivo.
    """
    import unicodedata
    try:
        with io.open(os.path.join(BASE, 'datos', 'canales_llaves.json'), encoding='utf-8') as f:
            mem = json.load(f) or {}
    except (OSError, ValueError):
        mem = {}
    can = mem.get('canales') or {}
    elegidos = mem.get('setup_ll') or {}
    por_guild = {str(v.get('guild_id')): k for k, v in _de_la_liga().items()}
    out = []
    for cid, x in can.items():
        sv = por_guild.get(str(x.get('guild') or ''))
        nom = unicodedata.normalize('NFKD', str(x.get('canal') or '')).lower()
        if sv and 'llave' in nom:
            out.append({'id': str(cid), 'sv': sv, 'g': str(x.get('guild') or '')})
    ya = {c['id'] for c in out}
    for cid, x in sorted(elegidos.items()):
        sv = por_guild.get(str(x.get('guild') or ''))
        if sv and re.match(r'^\d{15,22}$', str(cid)) and str(cid) not in ya:
            out.append({'id': str(cid), 'sv': sv, 'g': str(x.get('guild') or '')})
            ya.add(str(cid))
    # 🎙️ Y DONDE YA HUBO UNA LLAVE DE VERDAD (25/11/2026, Dlx: «que el bot grabe bien cuando deba»). DANGER WORLD publica sus
    # llaves en «「🥊」𝗕𝗥𝗔𝗖𝗞𝗘𝗧𝗦»: no dice «llave», así que el bot en vivo no lo leía, ninguna llave de DW figuraba «en
    # juego» y ULAYA no entró a sus dos eventos (22/11 y 24/11), aunque el ciclo después las cargó bien. Un canal de donde
    # salió una llave cargada (`datos/llaves_t1.json`, sus `links`) en los últimos `VIVO_LLAVE_DIAS` es un canal de llaves,
    # se llame como se llame. Sólo de servidores confirmados y del mismo guild que dice el link
    for cid, g in _canales_de_llaves_cargadas():
        sv = por_guild.get(g)
        if sv and cid not in ya:
            out.append({'id': cid, 'sv': sv, 'g': g})
            ya.add(cid)
    return sorted(out, key=lambda c: (c['sv'], c['id']))


#: cuántos días atrás mira `_canales_de_llaves_cargadas()`: un canal que dejó de usarse sale solo
VIVO_LLAVE_DIAS = 45


def _canales_de_llaves_cargadas(hoy=None, llaves=None):
    """`[(canal, guild)]` de donde salieron las llaves cargadas de los últimos `VIVO_LLAVE_DIAS` (por sus `links`)."""
    if llaves is None:
        try:
            with io.open(os.path.join(BASE, 'datos', 'llaves_t1.json'), encoding='utf-8') as f:
                llaves = json.load(f) or {}
        except (OSError, ValueError):
            llaves = {}
    import datetime as dt
    hoy = hoy or dt.date.today()
    desde = (hoy - dt.timedelta(days=VIVO_LLAVE_DIAS)).isoformat()
    out = []
    for x in (llaves.values() if isinstance(llaves, dict) else []):
        if not isinstance(x, dict) or str(x.get('dia') or '') < desde:
            continue
        ls = x.get('links') or []
        for l in (ls if isinstance(ls, list) else [ls]):
            m = re.search(r'/channels/(\d{15,22})/(\d{15,22})/\d{15,22}', str(l))
            if m and (m.group(2), m.group(1)) not in out:
                out.append((m.group(2), m.group(1)))
    return out


def _porton(padron):
    """El portón del ciclo, en datos, para el `/verificar` del Worker.

    ⚠️ `revisa` SON DISCORD IDs Y NO NOMBRES: el Worker sólo conoce el ID de
    quien escribe el comando. `autoverificar._saltear()` mezcla IDs y nombres
    normalizados, así que los nombres se traducen por el padrón.
    """
    out = {'guild': VERIF.GUILD_DRA, 'rol': VERIF.ROL_MIEMBRO, 'paises': {}, 'revisa': []}
    # el Invitado, que se saca al dar el Miembro (`darMiembro()` del Worker, como `autoverificar.dar_miembro()`)
    try:
        with open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
            inv = ((json.load(f).get('canales') or {}).get('DRA') or {}).get('rol_invitado') or ''
        if inv:
            out['invitado'] = str(inv)
    except (OSError, ValueError) as e:
        print('  ⚠️ /verificar sin el rol de Invitado (%s)' % str(e)[:60])
    try:
        import pais_por_rol as PR
        out['paises'] = dict(PR.ROLES)
    except Exception as e:                                # noqa: BLE001
        print('  ⚠️ /verificar sin los roles de país (%s)' % str(e)[:60])
    try:
        import autoverificar as AV
        sal = AV._saltear()
        ids = {str(p.get('discord_id')) for p in padron or []
               if p.get('discord_id') and (str(p.get('discord_id')) in sal
                                           or AV.norm(p.get('raw')) in sal)}
        ids |= {x for x in sal if str(x).isdigit() and len(str(x)) >= 15}
        out['revisa'] = sorted(ids)
    except Exception as e:                                # noqa: BLE001
        print('  ⚠️ /verificar sin la lista de revisión (%s)' % str(e)[:60])
    return out


def _cartas_liga():
    """🏟️ `{clave: [[liga, nombre de la liga, sello, ovr, puesto], …]}` con la mejor primero (el OVR de liga más alto; a
    igual OVR, el mejor puesto): `datos/cartas_liga.json` (de `05_Liga/ciclo.py`) con el nombre de `datos/ligas.json`."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'cartas_liga.json'), encoding='utf-8') as f:
            cl = json.load(f).get('cartas') or {}
        with io.open(os.path.join(BASE, 'datos', 'ligas.json'), encoding='utf-8') as f:
            lg = json.load(f).get('ligas') or {}
        nom = {lid: (L.get('n') or lid) for lid, L in lg.items()}
    except (OSError, ValueError):
        return {}

    def nombre(lid):
        # 🏆 la de una temporada terminada (`<liga>~<día>`, 11/11/2026): el nombre de su liga y cuál fue
        if lid in nom or '~' not in lid:
            return nom.get(lid, lid)
        base, dia = lid.split('~', 1)
        lt = next((c.get('n') for c in (lg.get(base) or {}).get('temps') or [] if str(c.get('desde') or '')[:10] == dia), None)
        return '%s · %s' % (nom.get(base, base), ('T%s' % lt) if lt else 'desde el %s/%s' % (dia[8:10], dia[5:7]))
    por = {}
    for lid, v in cl.items():
        for k, (sello, ovr, puesto) in v.items():
            por.setdefault(k, []).append([lid, nombre(lid), sello, ovr, puesto])
    for k in por:
        por[k].sort(key=lambda c: (-c[3], c[4], c[0]))
    return por


_LIGA_CARTAS = {}


def sellos_img(hoy=None, est=None):
    """🖼️ `{clave: 'hoy.hecha.hoy.hecha'}`: los sellos de las imágenes de /perfil y /vitrina (20/11/2026). El de HOY, el que
    calculó la página en esta corrida (`salida_og/sellos_img.json`, de `og_links.correr_img()`), y el de la imagen que HAY en
    R2 (`datos/og_links.json`). Así el Worker sabe, sin preguntarle a R2, si la imagen existe y si es la de hoy (ver
    `sellosImg()` en bot/worker.js). Sin los de hoy (la página no pudo), se toma la que hay como la de hoy: pedir de más
    gasta Actions, y la imagen que hay es la mejor que se tiene. `hoy` y `est` son para el self-check."""
    def leer(ruta):
        try:
            with io.open(ruta, encoding='utf-8') as f:
                d = json.load(f)
            return d if isinstance(d, dict) else {}
        except (OSError, ValueError):
            return {}
    if hoy is None:
        hoy = leer(os.path.join(BASE, 'salida_og', 'sellos_img.json'))
    if est is None:
        est = leer(os.path.join(BASE, 'datos', 'og_links.json'))
    ok = lambda x: x if isinstance(x, str) and re.match(r'^[0-9a-f]{10}$', x) else ''   # noqa: E731
    hecha = lambda tipo, k: ok(((est.get(tipo) or {}).get(k) or [''])[0])             # noqa: E731
    out = {}
    if hoy:
        for k, x in hoy.items():
            if isinstance(x, list) and len(x) == 4:
                out[k] = '.'.join(ok(y) for y in x)
    else:
        for k in set((est.get('perfil-img') or {})) | set((est.get('vitrina-img') or {})):
            hp, hv = hecha('perfil-img', k), hecha('vitrina-img', k)
            out[k] = '.'.join((hp, hp, hv, hv))
    return {k: v for k, v in out.items() if v.strip('.')}


_SELLOS_IMG = {}


def sin_hoy():
    """¿Esta corrida todavía no calculó los sellos de hoy? (la subida de antes de dibujar, `--sin-dibujar`). El objeto se
    queda entonces con los que tenía: ver `conSellosDe()` en bot/avisos.js."""
    return not os.path.exists(os.path.join(BASE, 'salida_og', 'sellos_img.json'))


def armar():
    import construir_padron as PAD
    _LIGA_CARTAS.clear()
    _LIGA_CARTAS.update(_cartas_liga())
    _SELLOS_IMG.clear()
    _SELLOS_IMG.update(sellos_img())
    with open(os.path.join(BASE, 'datos', 'competitivo_pool.json'),
              encoding='utf-8') as f:
        comp = json.load(f)
    with open(os.path.join(BASE, 'datos', 'temporada_pool.json'),
              encoding='utf-8') as f:
        temp = {x['raw']: x for x in json.load(f)}
    idx = PAD.por_nombre()

    # ⚠️ EL OVR NACIONAL SE PIDE, NO SE CALCULA ACÁ. Vive en
    # `comun/nacional.py` junto con sus dos máximos, que salen del pool y se
    # mueven cuando el pool cambia: calcularlo en dos lugares daría dos
    # números distintos para la misma persona el día que uno de los dos se
    # quede con un máximo viejo. Es el mismo archivo que lee `04_Pais`.
    from comun.nacional import tabla as tabla_nacional
    mundial = {}
    pm = os.path.join(BASE, 'datos', 'mundial.json')
    if os.path.exists(pm):
        with open(pm, encoding='utf-8') as f:
            mundial = json.load(f)
    nac = tabla_nacional(comp, mundial)

    inventario = leer_inventario()
    donde = servidores_de()

    # ⚠️ LA GENTE YA NO SON LOS 138 DEL POOL. Dlx, 19/09/2026: la Servidor va
    # desbloqueada para todos, y «todos» es la Lista de Raperos. Lil Drako
    # tenia su carta dibujada y subida a R2 y el bot le contestaba «todavia no
    # esta en la Liga», porque este script solo recorria el pool competitivo.
    # Ahora recorre TODO EL QUE TIENE ALGUNA CARTA EN R2 — que es exactamente
    # la pregunta que el bot hace— y el pool solo aporta los numeros de los que
    # compitieron.
    # 🔴 EL PORTON DE IDENTIDAD, Y ESTE ES EL UNICO LUGAR DONDE SE
    # APLICA. Dlx, 22/09/2026: *«el requisito para tener una tarjeta,
    # cualquier tarjeta, es estar verificado en DRA — o sea ID y
    # bandera»*, que repite lo del 19/09. Son tres condiciones:
    # `discord_id`, pais, y el rol Miembro de DRA.
    #
    # ⚠️ ESTABA MEDIDO DESDE EL 19/09 Y NO LO APLICABA NADIE.
    # `herramientas/en_dra.py` lo calculaba e imprimia, y ahi moria.
    # Medido el 22/09: R2 tiene cartas de **469** personas y el porton
    # deja **319** — o sea 150 con carta que no deberian tenerla. Un
    # requisito que se mide y no se aplica es una estadistica.
    #
    # ⚠️ VA ACA Y NO EN `comun/requisitos.py` porque alla se mide
    # desempeño —sale del Sheet, se contesta con una resta— y esto se
    # le pregunta a Discord. Y va en **este** paso porque KV es lo que
    # decide qué sirve el bot: filtrar antes de dibujar ahorraria
    # dibujos, pero filtrar acá es lo que hace que la regla valga.
    #
    # ⚠️ A LOS QUE QUEDAN AFUERA NO HAY QUE DECIRLES NADA NUEVO: al
    # salir de KV, `/card` cae en la rama de «todavia no estas» y manda
    # el mensaje con los dos botones —entrar a DRA y verificarse—, que
    # es exactamente lo que Dlx pidio.
    verif, cuando_ver = VERIF.cargar()
    if verif is None:
        # 🔴 `None` NO ES UN CONJUNTO VACIO. Sin el archivo no se sabe
        # quien esta verificado, y filtrar por un conjunto vacio dejaria
        # a las 319 sin carta. No saber no puede costar mas caro que
        # saber que no.
        print('  ⚠️ falta datos/verificados.json: NO filtro por identidad.'
              '\n     Corré `python bot/verificados.py`.')
    else:
        print('  el portón de identidad: %d verificados (%s)'
              % (len(verif), cuando_ver[:16]))

    por_pool = {PAD.norm(x['raw']): x for x in comp}

    # 🔴 EL INVENTARIO DE R2 **UNION** LOS QUE PASAN EL PORTON, no solo el
    # inventario. Hasta el 22/09/2026 esto recorria `sorted(inventario)` y
    # nada mas, o sea que para entrar a KV habia que **ya tener una carta
    # subida**.
    #
    # Es el mismo huevo y gallina que tenia `03_Servidor/generar.py`, y se
    # nota con el unico caso que importa durante una prueba: **quien se
    # verifica hoy**. Medido ese dia: 319 pasan el porton y se escribian
    # **312**. Los siete que faltaban tenian Discord ID, pais y el rol
    # Miembro; su unica falta era no tener todavia una carta en R2. El bot
    # les contestaba «todavia no estas verificado» — la respuesta
    # equivocada con la cara de la correcta.
    #
    # ⚠️ NO ALCANZABA CON ARREGLAR EL GENERADOR. Aunque ahora se les
    # dibuje, el primer ciclo sube la carta **despues** de armar KV, asi
    # que sin esta union entrarian recien al ciclo siguiente: una hora de
    # «no estas verificado» para alguien que acaba de verificarse.
    #
    # La union no afloja el porton: el filtro de abajo sigue siendo el
    # mismo para todos. Lo que cambia es de donde sale la lista de
    # candidatos — de quien PUEDE tener carta, no de quien YA la tiene.
    _padron = PAD.cargar()
    del_porton = {PAD.norm(p['raw']) for p in _padron
                  if verif is not None and VERIF.pasa(p, verif)}
    # 🔑 LAS LIBRES (Dlx, 29/09/2026, «Dale»): quien jugó la T1 y está en la
    # Lista tiene su Temporada y su Servidor aunque no pase el portón. Entra
    # con `nv` y sólo esas dos; a la Competitiva y la de País el bot le
    # contesta «verificate». Los de `no_verificar` y los trolls no entran
    # (`verificados.puede()`).
    # 🔑 Y DESDE EL 05/10/2026 (Dlx: «sin verificarse, ninguna tarjeta», «B»): sin el portón entra sólo quien
    # CONSERVA las suyas hasta la T1 (`verificados._conservan()`), y con esas nomás. Lo pregunta `puede()`
    jugaron = {PAD.norm(r) for r in temp}
    libres = {PAD.norm(p['raw']) for p in _padron
              if verif is not None and p.get('raw') and PAD.norm(p['raw']) in jugaron
              and not VERIF.pasa(p, verif)
              and any(VERIF.puede(p, verif, c) for c in VERIF.LIBRES)}
    # 🔴 LOS QUE YA ESTAN CARGADOS Y NO PASAN. Ver el comentario de
    # `cargados` en `meta`, mas abajo: sin esto el Worker les promete una
    # carga que ya esta hecha. Se arma acá, donde el porton ya se
    # pregunto, en vez de volver a recorrer el padron.
    cargados_sin_carta = {
        str(p.get('discord_id')) for p in _padron
        if str(p.get('discord_id') or '')
        and not (verif is not None and VERIF.pasa(p, verif))
        and PAD.norm(p.get('raw') or '') not in libres}
    candidatos = sorted(set(inventario) | del_porton | libres)
    nuevos = len(del_porton - set(inventario))
    if nuevos:
        print('  %d pasan el portón y todavía no tienen carta en R2: '
              'igual van a KV' % nuevos)

    gente, fuera = [], 0
    for k in candidatos:
        p_id = idx.get(k, {})
        if verif is not None and not VERIF.pasa(p_id, verif) and k not in libres:
            fuera += 1
            continue
        x = por_pool.get(k)
        if x is None:
            p = p_id
            if not p:
                continue                  # esta en R2 y no en el padron: se salta
            x = {'raw': p.get('raw') or k, 'sv': '', 'cc': '', 'ev': 0}
        gente.append((k, x))
    if fuera:
        print('  %d con carta en R2 que NO pasan el portón: no van a KV'
              % fuera)

    pares, con_id = [], 0
    por_id, dup_id = {}, []
    # la entrada `d:<id>` de cada ID, para poder corregirla en su lugar
    par_d = {}
    par_dn = {}                     # y la `dn:<id>` de los que tienen sólo las libres
    for k, x in gente:
        p = idx.get(k, {})
        t = temp.get(x['raw'], {})
        ev = int(t.get('ev') or x.get('ev') or 0)
        # 🔴 EN QUE SERVIDORES ESTA, PREGUNTADO A DISCORD. El `sv` del pool es
        # el argmax de siete columnas de puntos, no un servidor: por eso a Dlx
        # —«yo soy de DRA»— le salia TWR, y a Lil Drako, Fontana. Si Discord
        # sabe donde esta, se usa eso; si no lo sabe, se cae al del pool, que
        # es lo unico que queda.
        svs = donde.get(p.get('discord_id') or '', [])
        # 🔴 LA FILA CON LA QUE SE PREGUNTA EL REQUISITO, ARMADA UNA VEZ.
        # Tiene que traer lo de los TRES lados o el requisito contesta mal:
        # el padrón aporta `pais` —que es como `tiene_pais()` reconoce a los
        # 303 que entraron por `paises_nuevos.py`, porque su fila sintética
        # tiene `cc` vacío—, la temporada aporta `mw` —que `actividad()`
        # suma— y el competitivo el resto. `ev` va resuelto al final porque
        # los dos pools lo traen con valores distintos.
        #
        # ⚠️ Preguntar con la fila cruda le sacaba la carta de País a esos
        # 303. Probado antes de aplicarlo.
        req_fila = dict(p)
        req_fila.update(t)
        req_fila.update(x)
        req_fila['ev'] = ev
        valor = {
            'n': x['raw'],                       # como se escribe el nombre
            # ⚠️ `sv` ES EL DEFAULT PARA CUANDO NO HAY SERVIDOR EN EL PAYLOAD,
            # o sea los mensajes directos. Es el primero de `svs`, que vienen
            # ordenados por prioridad con DRA adelante.
            'sv': (svs[0] if svs else (x.get('sv') or t.get('sv') or '')),
            # 🔴 `svp` ES EL SERVIDOR DEL POOL, Y NO ES LO MISMO QUE `sv`.
            # `sv` pasó a ser dónde ESTÁS (Discord); `svp` es el argmax de las
            # 7 columnas de puntos, que es el único servidor donde tu `pos_sv`
            # existe. La carta `<n>/servidor.webp` lleva ese puesto y las
            # `sv-<codigo>` lo tiran a cero —ver `con_camiseta()` en
            # 03_Servidor/generar.py—, asi que hay que saber cuál es cuál o el
            # Worker sirve la carta sin puesto a quien sí lo tiene. Medido:
            # los 138 del pool lo perdieron cuando `sv` cambió de significado.
            'svp': (x.get('sv') or t.get('sv') or ''),
            # 🔴 Y SI NO LO TRAE NINGUNO DE LOS DOS, SE DEDUCE DEL PAIS.
            # El padrón guarda el país por **nombre** (`pais`) y no tiene
            # columna `cc`, así que `p.get('cc')` es siempre `None`: el
            # único que traía el código era el pool. Con el pool vacío
            # —o para quien no está en él— **todas las claves salían con
            # `cc: ''`**, o sea sin bandera, teniendo el país cargado.
            # Medido el 22/09 sobre `p:konan`: país Argentina en el
            # padrón, `cc` vacío en KV.
            #
            # `_CC_DE_PAIS` es la misma tabla que usa la Bloqueada, y
            # sale de cruzar el pool contra el padrón en vez de estar
            # escrita a mano — para que no discrepen.
            'cc': (x.get('cc') or p.get('cc')
                   or _cc_de(p.get('pais')) or ''),
            'ev': ev,
            # ⚠️ No se guarda "competitiva: true": se guarda `ev` y el Worker
            # compara contra el requisito. Si el 10 cambia, cambia en un lugar
            # y no hay que reescribir las 138 claves.
            #
            # ⚠️ `cs` ES LA EXCEPCION A ESO, Y ES POR UN AGUJERO MEDIDO.
            # No todas las personas tienen las cuatro cartas: **Mark no tiene
            # Pais** porque no tiene pais, y «sin dato no hay pieza» — su
            # carta no se emite, a proposito, lo dice CLAUDE.md. El Worker
            # construye la URL con el nombre y no consulta nada, asi que le
            # dibujaba igual el boton de Pais y al apretarlo salia un hueco.
            # Discord no avisa de una imagen que no carga.
            #
            # Esto NO se puede derivar de otro campo: es lo que hay en R2, y
            # lo unico que lo sabe es el inventario de la ultima subida. Es la
            # forma de siempre — el dato estaba y el pipeline no iba a
            # buscarlo — aplicada al bot.
            # ⚠️ «TIENE SERVIDOR» NO ES «TIENE `servidor.webp`». Los 331 que
            # entraron con la Servidor desbloqueada no tienen esa clave: tienen
            # `sv-dra` y `sv-ffa`, que son cartas de servidor igual. Mirando
            # sólo `ORDEN_CARTAS`, a Lil Drako le salía `cs: []` — o sea CERO
            # botones, la carta que sí tiene escondida detrás de una lista
            # vacía. Es la forma de siempre: el dato estaba y la pregunta no
            # iba a buscarlo.
            # 🔴 Y DESDE EL 21/09/2026, TAMBIÉN EL REQUISITO. Estar en R2 y
            # estar ganada son dos cosas: medido ese día, **21 de los 22**
            # que no llegan a los 10 eventos tenían su Competitiva normal
            # arriba y el bot se la servía. `comun/requisitos.py` lo
            # implementa, tiene self-check, y `CLAUDE.md` dice «22 pierden
            # la carta» — no lo aplicaba ningún eslabón de la cadena.
            #
            # ⚠️ EL FILTRO VA ACÁ Y NO EN EL WORKER. La regla vive en
            # Python; en JS habría que reescribir `falta()`, o sea una
            # segunda copia de los umbrales — exactamente lo que este
            # proyecto documenta que se queda viejo. El comentario de acá
            # arriba decía que *«el Worker compara `ev` contra el
            # requisito»*: no lo hace, `g.ev` sólo se imprime.
            #
            # ⚠️ Y AL SALIR DE `cs` ENTRA EN `bl`: `bloqueada()` del Worker
            # es «está en bl y NO en cs», así que la persona no pierde el
            # botón, le lleva a la Bloqueada que dice cuánto le falta.
            # 🎟️ LA TEMPORADA NO PIDE DATOS DESDE EL 05/10/2026: es la recompensa del nivel 1 del Pase, y quien
            # llega sin haber jugado la tiene con «—» (Dlx: «C», «3. A»). La decide el portón, no el requisito
            'cs': [c for c in ORDEN_CARTAS
                   if (c in inventario.get(k, {})
                       or (c == 'servidor' and any(x.startswith('sv-')
                                                   for x in inventario.get(k, {}))))
                   and ((verif is None or VERIF.puede(p, verif, c)) if c == 'temporada'
                        # 👑 el dueño, sin requisito: tiene las cuatro aunque no juegue (Dlx, 25/10/2026)
                        else (REQ_FALTA(c, req_fila) is None or str(p.get('discord_id') or '') == VERIF.DUENO))],
            # 🔴 QUE CARTAS DE SERVIDOR TIENE **ESTA** PERSONA, no cuáles hay
            # para todos. Antes esto vivía en `meta.svs`, que es la
            # INTERSECCIÓN: un servidor entraba sólo si lo tenían las 138. Con
            # 469 personas la intersección se vacía —los 331 nuevos tienen DRA
            # y FFA y nada más— y el menú quedaría con los nueve bloqueados
            # para todo el mundo. Es por persona porque el dato es por persona.
            #
            # 🔴 Y SÓLO LAS DE DONDE ESTÁ, no todas las que hay en R2. El ciclo
            # dibujó las nueve para todos hasta el 25/09/2026, así que el menú
            # de /card las mostraba abiertas y el «🔒 BLOQUEADA · no está en
            # X» que pidió Dlx el 19/09 no le salía a nadie: Valen tenía las
            # nueve estando en tres. Desde ese día el ciclo dibuja sólo las
            # que se pueden pedir (`pipeline.camisetas()`), y las viejas que
            # quedan en R2 ya no se ofrecen: dejaron de actualizarse.
            #
            # ⚠️ SI NO SE SABE DÓNDE ESTÁ (`svs` vacío) SE OFRECE LO QUE HAY, como
            # antes: esconder una carta que existe es peor que mostrarla.
            # 🃏 y sólo de servidores que TIENEN carta (`que_cambio.SERVIDORES`, 15/11/2026): las de FFS siguen en R2
            # desde antes de que pasara a Tier 3, y sin esto `/card` las seguía abriendo dentro de su servidor
            'svc': sorted(c[3:].upper() for c in inventario.get(k, {})
                          if c.startswith('sv-') and c[3:].upper() in _CAMISETAS
                          and (not svs or c[3:].upper() in svs)),
        }
        # 🔗 LA LETRA DEL RANGO, para los roles vinculados de Discord (19/10/2026, `cuentaRol()` en worker.js): de
        # `comun.rangos.letra_de()`, el único lugar que la calcula —con la puerta de 10 eventos—. Sólo quien la tiene:
        # escribirla en el Worker sería el sexto lugar donde vive el rango
        try:
            from comun.rangos import letra_de as _letra
            _rg = _letra(x['raw'])
            if _rg:
                valor['rg'] = _rg
        except Exception:                                # noqa: BLE001
            pass
        # 🔑 LAS LIBRES: sin el portón, sólo la Temporada y la Servidor. `nv`
        # le dice al Worker que la Competitiva y la de País no le faltan por
        # jugar sino por verificarse.
        nv = k in libres
        if nv:
            valor['nv'] = 1
            valor['cs'] = [c for c in valor['cs'] if c in VERIF.LIBRES and VERIF.puede(p, verif, c)]
        # 🔴 LAS BLOQUEADAS QUE TIENE SUBIDAS. Sin esto el Worker no puede
        # distinguir «no existe» de «todavía no», y las dos hacen desaparecer
        # el botón: a Lil Drako le salía UNO solo. Con `bl` el botón va y
        # lleva a una carta que dice cuánto le falta.
        # 🎟️ SIN LA BLOQUEADA DE LA TEMPORADA desde el 05/10/2026: a quien no la tiene, /card le dice cómo se
        # consigue (verificarse y el nivel 1 del Pase) en vez de una carta gris (Dlx: «C»)
        # y sólo a los que ya juegan: muestran un progreso, y quien nunca jugó no tiene ninguno (`bot/bloqueadas.py`)
        bl = sorted(c[5:] for c in inventario.get(k, {}) if c.startswith('bloq-') and c != 'bloq-temporada'
                    and k in jugaron and (not nv or c[5:] in VERIF.LIBRES))
        if bl:
            valor['bl'] = bl
        # ⚠️ `svs` SOLO SI SE SABE. Una lista vacía y «no lo averigüé» son
        # cosas distintas, y el Worker tiene que poder distinguirlas para
        # caer al comportamiento viejo en vez de decidir sobre nada.
        if svs:
            valor['svs'] = svs
        # 🏟️ SUS CARTAS DE LIGA (`05_Liga/ciclo.py`, 27/10/2026), la mejor primero: el botón «Liga» de `/card` sale sólo
        # si hay alguna, y con más de una, el menú (Dlx, 26/10/2026: «únicamente ellos… les aparezca el botón», «un
        # dropdown… por default verían la mejor»). `[[liga, nombre, sello, ovr, puesto]]`
        if _LIGA_CARTAS.get(k):
            valor['lg'] = _LIGA_CARTAS[k]
        # 🖼️ los sellos de /perfil y /vitrina (20/11/2026): ver `sellos_img()`. Van al objeto, como todo `p:`: no gasta KV
        if _SELLOS_IMG.get(k):
            valor['im'] = _SELLOS_IMG[k]
        # 🔴 LOS NÚMEROS QUE COMPARA `/versus`. Dlx, 20/09/2026: *«la idea es
        # que no muestre las tarjetas. La cosa es hacer quién gana»*.
        #
        # ⚠️ UNO POR CATEGORÍA, Y CADA UNO EL DE **SU** CARTA. Es la primera
        # regla del proyecto —«el número de cada carta mide lo que esa carta
        # mide»— y es también el motivo por el que Dlx pidió que no se pueda
        # cruzar Competitiva contra Temporada: son escalas distintas.
        #
        # ⚠️ Y SALEN DE DONDE LAS SACA LA CARTA, no de una cuenta nueva acá.
        # Si el bot dijera «Konan 99» y la carta dibujara otra cosa, el que
        # mira las dos juntas no sabría cuál creer — y ninguna fallaría. Por
        # eso el OVR Nacional viene de `comun/nacional.py`, que es de donde
        # ahora lo lee también `04_Pais/generar.py`.
        v = versus_de(k, x, temp.get(x['raw'], {}), nac)
        if v and nv:
            v = {c: n for c, n in v.items() if c in ('t', 's')}    # sin Competitiva ni País
        if v:
            valor['vs'] = v
        pares.append({'key': 'p:' + k, 'value': json.dumps(valor, ensure_ascii=False)})
        did = p.get('discord_id')
        if did and nv:
            # 🔑 `dn:` Y NO `d:`. `d:<id>` es la llave de TODO lo de la cuenta
            # —/foto, Mis redes, seguir, los avisos personales— y eso sigue
            # siendo de los verificados; `dn:` lo lee sólo `/card`. Cuando se
            # verifique pasa a `d:` solo, y `limpiar_huerfanas()` borra ésta.
            # ⚠️ Y UNA SOLA POR ID, como `d:`: si dos filas comparten el ID
            # (pasa: 979878… figura como Oasis y como Fullylo4ded), dos
            # entradas iguales se turnarían en KV corrida a corrida.
            if did in par_dn:
                if not _es_alias_de(k, par_dn[did]['value']):
                    par_dn[did]['value'] = k
                continue
            par_dn[did] = {'key': 'dn:' + did, 'value': k}
            pares.append(par_dn[did])
            con_id += 1
            continue
        if did:
            # 🔴 DOS PERSONAS CON EL MISMO ID ES UNA QUE SE QUEDA SIN
            # CARTA, Y EN SILENCIO. La clave `d:<id>` es un mapa: el
            # segundo pisa al primero en KV y el dueño de esa cuenta
            # recibe la carta del otro. Medido el 21/09/2026 sobre el
            # padrón: **1 de 498** —`979878316846768139` figura como
            # Oasis y como Fullylo4ded—.
            #
            # ⚠️ NO SE ELIGE ACÁ CUÁL ES. Cuál de los dos es realmente
            # esa cuenta es identidad, o sea del padrón y de quien lo
            # escribe. Lo que sí es de este paso es **no pisar sin
            # avisar**: se reporta y el que quedó afuera queda dicho.
            #
            # 🔴 PERO SI LOS AKAs YA LO DICEN, MANDAN ELLOS, y no el orden de
            # las filas. Medido el 24/09/2026: de tres IDs repetidos, dos
            # salían bien de casualidad y uno al revés — «luzzano se queda
            # sin carta, gana lzz», con `lzz -> Luzzano` en los AKAs. Los
            # puntos se cargan con el nombre real, así que el día que
            # compita su `/card` abriría la fila vacía.
            if did in por_id:
                otro = por_id[did]
                dup_id.append((did, otro, k))
                con_id += 1
                if _es_alias_de(k, otro):
                    continue
                # 🔴 UNA SOLA ENTRADA POR CLAVE, O LAS DOS SE TURNAN. Esto
                # agregaba un segundo `d:<id>` al lado del primero, y
                # `solo_las_que_cambiaron()` compara cada entrada contra
                # lo que hay en KV: la que no coincidía se escribía, así
                # que **cada corrida escribía la otra**. Medido en los
                # logs del 24/09/2026: `krt`/`krtman` y `geekto`/
                # `presagio` —dos IDs— reescritos en TODAS las corridas,
                # y el `/card` de esas dos cuentas cambiando de perfil
                # cada media hora. El aviso de abajo decía «el segundo
                # pisa al primero», y era verdad una corrida de cada dos.
                #
                # ⚠️ Se corrige la entrada que ya estaba, y así gana el
                # segundo SIEMPRE, que es lo que el aviso promete.
                por_id[did] = k
                par_d[did]['value'] = k
                continue
            por_id[did] = k
            par_d[did] = {'key': 'd:' + did, 'value': k}
            pares.append(par_d[did])
            con_id += 1

    # 🔑 LA OTRA CUENTA DE ALGUIEN ABRE SUS CARTAS. Dlx, 03/10/2026 («11. A» y
    # «A»): Monet se anota desde @monet_x. y en la Lista está @monet_oficial;
    # `/card` desde la segunda le decía que no estaba. Las cuentas extra viven
    # en `cuentas` de `datos/akas_a_mano.json` y van en `dx:`, que lee sólo
    # `claveCarta()` del Worker: abren las cartas, nada más. Lo de la cuenta
    # —/foto, Mis redes, seguir, los avisos— sigue siendo de la de la Lista.
    # ⚠️ Un ID que ya es de alguien (en `d:` o en `dn:`) no se pisa.
    pares += cuentas_extra(gente, par_d, par_dn)

    # 🔴 ¿ARRANCÓ LA TEMPORADA? Dlx, 22/09/2026: *«cuando el plazo está
    # abierto no hay necesidad de que el usuario necesite el rol especial
    # en DRA, pero cuando la temporada haya iniciado sí es necesario»*.
    # Es de `/foto`: mientras no arrancó, cambiar la cara es libre; después
    # vale una por temporada y el rol es lo que saltea el límite.
    #
    # ⚠️ SE DERIVA, NO SE ESCRIBE. Un booleano a mano es una fecha más que
    # alguien tiene que acordarse de mover —y este repo ya se comió tres
    # veces la forma «la decisión está en un lado y el código la lee de
    # otro»—. «Arrancó» quiere decir que **alguien compitió**, que es
    # exactamente tener gente en el pool de temporada. El día del primer
    # evento esto se da vuelta solo.
    #
    # ⚠️ Y NO ES `gente`: ése cuenta a quien puede TENER carta —320 hoy con
    # el pool en 0—. Lo que decide es haber competido.
    arrancada = bool(temp)
    pares.append({'key': 'meta', 'value': json.dumps({
        # ⚠️ EN UTC Y DICHO, no «la hora de esta máquina». Es un `?v=` para
        # romper la caché de Discord —nadie lo lee como hora, por eso no va
        # en hora del este—, pero `verificar.py` lo compara contra la última
        # subida a R2: en Actions las dos eran UTC y en esta PC una sería
        # hora del este. Un chequeo que da verde según dónde corre no chequea.
        'sello': time.strftime('%Y%m%d%H%M', time.gmtime()),
        'arrancada': arrancada,
        # cuántos tienen carta, no cuántos compitieron. Ver el comentario del
        # `return` de esta función.
        'gente': len(gente),
        'con_id': con_id,
        # 📈 los servidores que tienen ranking de ascenso con sus reglas cargadas (`datos/ascenso_reglas.json`): lo lee
        # `/settings` para decir si ahí se puede prender (17/10/2026). `{sv: [a qué liga se asciende, su id en la página]}`
        'asc': _ascensos(),
        # 🎨 LA TARJETA DE `eventos-hoy` (Dlx, 11/11/2026: «Toda, y que bueno cada sv tenga un banner…»): el color, el
        # ícono y el banner de cada servidor, y la semana (multiplicadores y dorado). Lo lee `visualRed()` de
        # bot/avisos.js, así ningún color vive en el Worker. ~1,5 KB, y cambia con el sorteo de los lunes
        'eh': _eventos_hoy(),
        # 🔴 QUIEN YA ESTA CARGADO EN EL PADRON Y AUN ASI NO TIENE CARTA.
        # Son los que tienen Discord ID en el padron y no entran a KV —hoy
        # 184: 156 que no se verificaron en DRA y 28 sin bandera—. El
        # Worker no los distingue de un desconocido, porque los dos estan
        # igual de ausentes de KV, y les contestaba lo mismo: *«Ya te
        # anoté ✍️ — un admin te va a cargar»*.
        #
        # ⚠️ ESO ES PROMETER ALGO YA HECHO. A esa persona no le falta que
        # un admin la cargue: ya está cargada. Le falta **verificarse**,
        # que es una accion suya. Medido el 22/09/2026 con Xclusivo, el
        # unico que quedaba en la cola `reg:` despues de vaciarla: ID y
        # pais en el padron, sin el rol de DRA, esperando a alguien que
        # no tenia nada que hacer.
        #
        # ⚠️ VA UNA LISTA EN `meta` Y NO UNA CLAVE POR PERSONA. Serian
        # 184 escrituras por corrida contra un presupuesto de 1.000 al
        # dia, o sea que el ciclo solo entraria cinco veces. Asi son
        # ~4 KB dentro de un valor que hoy pesa 0,4.
        'cargados': sorted(cargados_sin_carta),
        # 🔑 EL PORTÓN, PARA `/verificar`. El Worker mira en vivo lo mismo
        # que el ciclo, y para eso necesita el servidor, el rol de Miembro,
        # los roles de país y a quién revisa un admin. Viven en
        # `bot/verificados.py`, `sheet/pais_por_rol.py` y
        # `bot/autoverificar.py`: publicarlos acá es lo que evita escribir una
        # copia en el Worker que se desincronice. ~1,5 KB.
        'porton': _porton(_padron),
        # 🔑 LOS SERVIDORES DE LA LIGA, para que el vigía de avisos escuche sólo
        # ésos (Dlx, 25/09/2026: «Olvida TFC, ya te dije que no está»). La
        # marca es `confirmado` de `datos/servidores.json`; acá sólo viaja.
        'liga': sorted(_de_la_liga()),
        # 🚪 Y LOS DE TIER 4, sólo si hay (26/12/2026): el vigía los lee callado —para saber quién estuvo y quién se anotó— y
        # no sale nada de ellos: ni campana, ni eventos-hoy, ni calendario. Sin ninguno, `meta` queda igual que siempre
        **({'reconocidos': sorted(_rec4())} if _rec4() else {}),
        # 🧭 Y LOS QUE ENTRARON SIN PASAR POR EL CÓDIGO (/setup o el alta del Dashboard, 19/11/2026): su guild y su
        # nombre, porque `SERVIDORES` de worker.js está escrito a mano y sin esto el vigía no sabe dónde leerlos.
        # El Worker los suma al final y lo escrito gana (`conNuevos()` de avisos.js). ~70 bytes por servidor
        'nuevos': _nuevos(_json_servidores()),
        # 🔑 Y LAS CATEGORÍAS QUE CADA UNO DECLARA AFUERA: las ligas regionales
        # de FFS (Dlx, 28/09/2026: «más adelante, al ranking de ligas»). El
        # vigía las salta igual que las de staff. Ver `escuchar.categorias_fuera()`.
        'fuera': {k: [str(i) for i in ((v.get('categorias_fuera') or {}).get('ids') or [])]
                  for k, v in ((_json_servidores().get('servidores') or {}).items())
                  if v.get('confirmado') and (v.get('categorias_fuera') or {}).get('ids')},
        # 🔑 «INSCRIBITE YA» (Dlx, 03/10/2026: «1. a»): las invitaciones a los canales de inscripciones, con su
        # categoría, y la del servidor para quien no tiene ninguna. Las crea `bot/invitaciones.py --inscripciones`;
        # el vigía elige la del evento con `invitacionPara()` de `bot/avisos.js`. ~1 KB.
        'inscribir': {k: [[str(i.get('canal_id')), str(i.get('categoria_id') or ''), i.get('codigo')]
                          for i in (v.get('invitaciones_inscripcion') or []) if i.get('codigo')]
                      for k, v in _de_la_liga().items() if v.get('invitaciones_inscripcion')},
        'invita': {k: v.get('invitacion') for k, v in _de_la_liga().items() if v.get('invitacion')},
        # 🔑 LOS CANALES DE LLAVES DE LA LIGA, para las llaves en vivo del vigía
        # (27/09/2026). Salen de `datos/canales_llaves.json`, que arma el lector
        # del ciclo buscando llaves por contenido: el vigía no busca, lee ésos.
        'llaves': _canales_llaves(),
        # ⚠️ ACÁ HABÍA UN `req_competitivo` SUELTO Y NO LO LEÍA NADIE. Era de
        # antes de que viajaran los cuatro, y quedó al lado de `req` diciendo
        # lo mismo con otro nombre. No podía discrepar —los dos salen de
        # `REQUISITOS`— pero un campo que parece la fuente y no lo es es de
        # dónde salen las copias: el próximo que lo lea va a creer que ahí
        # vive el número. El de competitivo está en `req.competitivo.n`.
        #
        # 🔴 LOS CUATRO REQUISITOS VIAJAN A KV PARA QUE `/help` NO MIENTA.
        # Un texto de ayuda escrito a mano en el Worker se desactualiza el día
        # que cambia una regla, y no avisa: el 19/09 la Temporada pasó de «2
        # eventos» a «1 participación» y el País dejó de pedir eventos. Un
        # `/help` hardcodeado ya estaría diciendo lo viejo. Saliendo de
        # `comun/requisitos.py` —que es la fuente— el help se corrige solo en
        # la próxima corrida del pipeline.
        # 🔴 VIAJAN **TODAS** LAS CONDICIONES, Y ANTES VIAJABA UNA.
        # Hasta el 22/09/2026 iba `cs[0]` —la primera declarada— con el
        # argumento de que `/help` muestra una linea por carta. El
        # problema es cual quedaba: la primera de Pais es **la bandera**,
        # asi que el help decia *«País — 1 bandera asignada»* cuando la
        # carta pide bandera **y** 3 duelos nacionales **y** 3
        # internacionales. Alguien con bandera leia que le alcanzaba,
        # tiraba `/card` y le salia una Bloqueada pidiendo duelos.
        #
        # ⚠️ Es exactamente lo que el comentario de arriba dice que hay
        # que evitar —«un help a mano se desactualiza y no avisa»— pero
        # un piso mas abajo: la fuente estaba bien y lo que se mandaba
        # era un recorte suyo. Un dato correcto recortado miente igual
        # que uno viejo, y encima parece recien traido.
        #
        # ⚠️ `n` Y `que` SE QUEDAN AUNQUE YA NO SE USEN. El Worker
        # desplegado hoy los lee; si `meta` se actualiza antes que el
        # Worker —y se actualiza cada hora, mientras el Worker se
        # despliega a mano— `/help` se quedaria sin requisitos. Los dos
        # campos viejos cuestan 40 bytes y hacen que el orden de los dos
        # despliegues deje de importar.
        'req': {c: {'n': cs[0][0],
                    'que': cs[0][2][0 if cs[0][0] == 1 else 1],
                    'todos': [[n, et[0 if n == 1 else 1]]
                              for n, _campo, et in cs]}
                for c, cs in REQUISITOS.items() if cs and cs[0][0]},
        # 🔴 LOS OCHO TRAMOS, PARA QUE `/owner` NO LOS TENGA ESCRITOS.
        # Mismo motivo que `req`: el rango es **la** regla del proyecto —una
        # sola letra por persona, igual en sus cuatro cartas— y el único lugar
        # donde vive de verdad es `comun/rangos.py`. Un `/owner rangos` con la
        # tabla a mano en el Worker sería la quinta copia, y este repo ya se
        # comió esa forma tres veces en un día.
        #
        # ⚠️ `desfase` ES EL NÚMERO QUE HAY QUE MIRAR, y se vuelve a medir en
        # cada corrida: cuántos ven una letra en el ranking y otra en su
        # carta. El día que el Sheet adopte los ocho, baja solo a cero — y si
        # alguien lo rompe, sube solo. No hay que acordarse de actualizarlo.
        'rangos': {
            'umbral': UMBRAL,
            'viejo': UMBRAL_VIEJO,
            # 🎨 el color de cada letra, para el recuadro de los mensajes del bot (20/11/2026, Dlx: «el de tu rango en lo
            # tuyo»): sale de acá y no se escribe en el Worker, que sería el sexto lugar donde vive el rango
            'color': dict(ACENTO),
            'desfase': desfase_rangos([x for _, x in gente]),
        },
        # ⚠️ QUE SERVIDORES TIENEN SU CARTA ARRIBA. Se MIDE contra el
        # inventario de R2 en vez de escribirse a mano: el Worker no puede
        # preguntarle a R2 si un objeto existe —serian 10 ms y una consulta
        # por boton—, asi que pregunta esto.
        'svs': servidores_listos(),
        # ⚠️ EN QUÉ SERVIDORES ES MIEMBRO EL BOT. Es lo que deja que el menú
        # diga «no estás en FFA» cuando lo sabe y «el bot todavía no está en
        # TWR» cuando no puede saberlo. Sin esto las dos salían como «no tiene
        # carta», que es el síntoma que ve el bot y no la causa.
        'bot_en': bot_en(),
    })})
    # 🔴 ACÁ SE DEVOLVÍA `len(comp)`, O SEA 138, Y SE IMPRIMÍA COMO «138
    # personas». Pero desde el 19/09 la gente son TODOS LOS QUE TIENEN ALGUNA
    # CARTA EN R2 —469— y el pool competitivo es sólo quien además compitió.
    # Las claves escritas eran las 469 correctas; el número impreso decía 138.
    #
    # ⚠️ NO ERA COSMÉTICO: la corrida de hoy imprimió «138 personas» justo
    # después de que el pipeline pasara de 138 a 469, o sea que se leía como
    # que se habían perdido 331. Hubo que ir a preguntarle a KV para ver que
    # estaban. Un contador que mide otra cosa que la que dice es una alarma
    # falsa, y una alarma falsa gasta lo mismo que una de verdad.
    if dup_id:
        # ⚠️ SE DICE QUIÉN GANÓ DE VERDAD: con los AKAs de por medio ya no
        # es siempre «el segundo». Y los que decidieron los AKAs son un
        # aviso, no una alarma: la cuenta llega a la carta correcta, lo
        # que sobra es una fila repetida en el padrón.
        por_alias = [(d, a, b) for d, a, b in dup_id if _es_alias_de(b, a)]
        print('  %s %d Discord ID repetido(s) en el padrón%s'
              % ('⚠️' if len(por_alias) == len(dup_id) else '🔴',
                 len(dup_id), ' — los AKAs deciden %d' % len(por_alias)
                 if por_alias else ': el segundo pisa al primero en KV'))
        for did, antes, ahora in dup_id[:6]:
            if _es_alias_de(ahora, antes):
                print('     %-20s gana %s: los AKAs dicen que %s es él'
                      % (did, antes, ahora))
            else:
                print('     %-20s %s se queda sin carta, gana %s'
                      % (did, antes, ahora))
    return pares, len(gente), con_id


# El orden en que el bot dibuja los botones. Vive tambien en `worker.js`.
ORDEN_CARTAS = ('temporada', 'competitivo', 'servidor', 'pais')


def servidores_de():
    """{discord_id -> [servidores donde está]}, medido contra Discord.

    ⚠️ SI FALTA, SE SIGUE SIN ÉL Y SE AVISA. Lo escribe
    `herramientas/servidores_de.py --json`, que pide el token; sin el archivo
    cada persona se queda con el `sv` del pool, que es el comportamiento
    anterior. Lo que no se hace es fallar en silencio y subir 469 claves con
    el servidor equivocado.
    """
    p = os.path.join(BASE, 'datos', 'servidores_de.json')
    if not os.path.exists(p):
        print('  ⚠️ falta datos/servidores_de.json — el `sv` sale del pool')
        print('     (lo arma: python herramientas/servidores_de.py --json)')
        return {}
    with io.open(p, encoding='utf-8') as f:
        return json.load(f)


def bot_en():
    """Los servidores donde el bot es miembro. Lo mide servidores_de.py.

    ⚠️ SI FALTA, SE DEVUELVE VACÍO Y EL WORKER ASUME QUE ESTÁ EN TODOS — que
    es como se comportaba antes de que esto existiera. Una lista vacía diría
    «no está en ninguno» y le pondría el cartel de «el bot no está acá» hasta
    a DRA, que es donde vive.
    """
    p = os.path.join(BASE, 'datos', 'bot_en.json')
    if not os.path.exists(p):
        return []
    with io.open(p, encoding='utf-8') as f:
        return json.load(f)


_CC_CACHE = {}


_ALIAS = {}


def _es_alias_de(a, b):
    """¿Los AKAs dicen que `a` es otro nombre de `b`? Claves de KV."""
    if not _ALIAS:
        try:
            with io.open(os.path.join(BASE, 'datos', 'akas.json'),
                         encoding='utf-8') as f:
                _ALIAS.update({_llave(k): _llave(v) for k, v in
                               (json.load(f).get('alias') or {}).items()})
        except (OSError, ValueError):
            _ALIAS['_'] = ''
    # ⚠️ LA CADENA ENTERA: `gekto -> geekto -> Presagio`
    visto, x = set(), _llave(a)
    while x in _ALIAS and x not in visto:
        visto.add(x)
        x = _ALIAS[x]
        if x == _llave(b):
            return True
    return False


def _llave(s):
    """Un nombre como clave de comparación: sólo letras y números."""
    import unicodedata
    s = unicodedata.normalize('NFKD', str(s or ''))
    return ''.join(c for c in s if c.isalnum()).lower()


#: 🖼️ los banners de cada servidor para `eventos-hoy` (`herramientas/banners_eventos.py`); Pages los sirve en /banners/
BANNERS = os.path.join(BASE, 'bot', 'paginas', 'banners')
HUB = 'https://underlegends.pages.dev'


def _eventos_hoy(ahora=None):
    """🎨 `{col, ico, ban, sem}` de los servidores de la Liga, para la tarjeta de `eventos-hoy` (`visualRed()` en
    bot/avisos.js). `col` sale de `datos/colores_sv_marca.json`, `ico` de `datos/iconos_sv.json` (lo escribe
    `subir_web.py`), `ban` de los archivos de `bot/paginas/banners/` —con `?v=` del contenido, para que Discord no se quede
    con uno viejo— y `sem` de la semana en curso de `datos/multiplicadores.json`: los que valen más de ×1, y el dorado
    mientras no se jugó (`n`)."""
    import datetime as _dt
    import hashlib

    def _j(n):
        try:
            with io.open(os.path.join(BASE, 'datos', n), encoding='utf-8') as f:
                return json.load(f) or {}
        except (OSError, ValueError):
            return {}

    liga = sorted(_de_la_liga())
    col = _j('colores_sv_marca.json').get('usar') or {}
    ico = _j('iconos_sv.json').get('iconos') or {}

    def _visible(h):
        """🎨 la barra de color va sobre el gris oscuro de Discord: un color casi negro (FFA, #26045B, luz 0,01) no se ve.
        Se aclara hacia el blanco, como hace `kit.camiseta()` con los acentos oscuros; los demás quedan como son."""
        try:
            r, g, b = (int(h.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4))
        except ValueError:
            return ''
        lin = [((x / 255) / 12.92 if x / 255 <= 0.04045 else (((x / 255) + 0.055) / 1.055) ** 2.4) for x in (r, g, b)]
        if 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2] >= 0.05:
            return '#%02X%02X%02X' % (r, g, b)
        return '#%02X%02X%02X' % tuple(round(x + (255 - x) * 0.45) for x in (r, g, b))

    out = {'col': {s: _visible(col[s]) for s in liga if col.get(s) and _visible(col[s])},
           'ico': {s: ico[s] for s in liga if ico.get(s)}, 'ban': {}}
    for s in liga:
        p = os.path.join(BANNERS, s.lower() + '.jpg')
        if os.path.exists(p):
            with open(p, 'rb') as f:
                out['ban'][s] = '%s/banners/%s.jpg?v=%s' % (HUB, s.lower(), hashlib.sha1(f.read()).hexdigest()[:8])
    ahora = ahora or _dt.datetime.now(_dt.timezone.utc)

    def _t(x):
        try:
            return _dt.datetime.fromisoformat(str(x).replace('Z', '+00:00'))
        except ValueError:
            return None
    # 🌙 en pretemporada un multiplicador no suma nada: la tarjeta no lo dice, y la última semana llega hasta el cierre
    from comun import temporada as _T
    cierre = _t(_T.fin())
    for sem in [] if _T.descanso(ahora.isoformat()) else reversed(_j('multiplicadores.json').get('semanas') or []):
        ini, fin = _t(sem.get('inicio')), _t(sem.get('fin'))
        if ini and fin and cierre and ini < cierre < fin:
            fin = cierre
            sem = dict(sem, fin=_T.fin())
        if not ini or not fin or not ini <= ahora < fin:
            continue
        out['sem'] = {'desde': sem['inicio'], 'hasta': sem['fin'],
                      'mult': {k: v for k, v in (sem.get('sv') or {}).items() if isinstance(v, (int, float)) and v > 1}}
        d = sem.get('dorado') or {}
        if d.get('sv') and not d.get('n'):
            out['sem']['dorado'] = {'sv': d['sv'], 'desde': d.get('desde') or sem['inicio']}
        break
    return out


def _ascensos():
    """`{sv: [nombre de la liga, su id]}` de los servidores con ascenso (`bot/ascenso.py`), o `{}`."""
    try:
        import ascenso as _AS
        return {sv: [R.get('n', ''), R.get('destino', '')] for sv, R in _AS.reglas().items()}
    except Exception:                                    # noqa: BLE001
        return {}


def _cc_de(pais):
    """El código de 2 letras de ese país, o `''`.

    ⚠️ LA TABLA NO SE ESCRIBE A MANO: sale de cruzar el `cc` del pool con
    el nombre del padrón, que es lo que ya hace `bot/bloqueadas.cc_de_pais()`.
    Dos tablas escritas a mano en dos archivos discrepan; ésta no puede.

    ⚠️ Y SI EL POOL ESTÁ VACÍO la tabla sale vacía, que es honesto: sin un
    solo cruce no hay de dónde deducir el código. `pais_por_rol` la completa
    con los que sí conoce.
    """
    if not pais:
        return ''
    if not _CC_CACHE:
        try:
            import bloqueadas as _BQ
            _CC_CACHE.update(_BQ.cc_de_pais())
        except Exception:                                # noqa: BLE001
            _CC_CACHE['_'] = ''
    return _CC_CACHE.get(str(pais).strip(), '')


def leer_inventario():
    p = os.path.join(BASE, 'datos', 'cartas_r2.json')
    if not os.path.exists(p):
        return {}
    with io.open(p, encoding='utf-8') as f:
        return json.load(f)


def servidores_listos():
    """Los codigos de servidor cuya carta esta en R2 PARA TODAS las personas.

    ⚠️ ES UNA LISTA Y NO UN BOOLEANO, Y ESO COSTO UNA VUELTA. Primero fue
    `por_servidor: true/false`. No sirve: las tandas se suben de a un servidor,
    asi que con FFA subido y TWR no, el booleano tiene que decir False —o el
    menu manda a una URL que no esta— y entonces FFA tampoco anda, que era
    justo lo que habia que arreglar.

    ⚠️ Y ES INTERSECCION, NO UNION. Un servidor entra solo si lo tienen TODAS:
    si a uno le falta, ese uno ve un hueco. Discord no avisa de una imagen que
    no carga, asi que el error se ve recien cuando lo reporta una persona.

    ⚠️ SE PREGUNTA POR EL DATO, NO POR LA INTENCION. `datos/cartas_r2.json` es
    lo que dejo la ultima subida.
    """
    mapa = leer_inventario()
    if not mapa:
        return []
    comun = None
    for cartas in mapa.values():
        suyos = {c[3:].upper() for c in cartas if c.startswith('sv-')}
        comun = suyos if comun is None else (comun & suyos)
        if not comun:
            return []
    return sorted(comun)


#: hasta dónde escribe este script en un día. Lo que queda hasta 1.000 es
#: la reserva de la web (`web:lobby`, una escritura por corrida que cambia)
TOPE_DIA = 850
#: si no se puede saber cuánto se usó hoy, cuánto escribe una corrida
SIN_DATO = 300


#: 🔑 LO QUE PUEDE ESPERAR (Dlx, 05/10/2026: «después de cada evento se actualice la tarjeta de los afectados
#: únicamente… los que no fueron afectados se hace en cualquier otro momento, si es que no participan en un evento
#: próximo» y «sólo los que jugaron; los nuevos que se verifican no tienen que ser al instante»). Los números de `vs`
#: que dependen de los demás —tu puesto en el servidor y en el país, tu percentil, el OVR (que se mide contra el
#: primero) y tu «#N»— se mueven cuando juega otro: medido el 05/10, 143 de las 207 claves pendientes cambiaban sólo
#: por eso. Esas, la gente nueva y los índices por Discord ID van en la hora tranquila (`TRANQUILA`), con lo que sobre.
RELATIVOS = (('vs', 's', 'pos'), ('vs', 's', 'arc'), ('vs', 't', 'ovr'), ('vs', 'p', 'pos'), ('vs', 'p', 'arc'),
             ('vs', 'p', 'ovr'), ('vs', 'c', 'n'))
#: de qué hora a qué hora (ET) se escribe lo que esperó: después de los eventos de la noche y antes de los de la tarde
TRANQUILA = (11, 17)
#: lo que se le deja a los que jueguen a la tarde, del cupo del día, cuando se escribe lo que esperó
RESERVA_TARDE = 150
#: las claves que `solo_las_que_cambiaron()` marcó como «puede esperar» en esta corrida
_ESPERAN = set()


def _sin_relativos(o):
    """Una copia de `o` sin los números que dependen de los demás (`RELATIVOS`)."""
    o = json.loads(json.dumps(o))
    for ruta in RELATIVOS:
        x = o
        for k in ruta[:-1]:
            x = x.get(k) if isinstance(x, dict) else None
        if isinstance(x, dict):
            x.pop(ruta[-1], None)
    return o


def puede_esperar(key, arriba, nuevo):
    """¿Este cambio puede esperar a la hora tranquila? No: `meta`, lo de quien jugó (cualquier cambio que no sea sólo
    de `RELATIVOS`) y los índices por Discord ID (`d:`, `dn:`, `dx:`). Sí: lo que cambió sólo porque jugó otro y la
    gente nueva (`arriba` vacío) — las dos, sólo de `p:`, que va a KV únicamente si el objeto no la tomó.

    🔴 LOS ÍNDICES ESPERABAN, Y QUIEN SE VERIFICABA A LA NOCHE NO TENÍA /card HASTA LAS 11 AM (06/10/2026). Velatz
    recibió Miembro de DRA en la corrida de las 8:52 PM y su `d:` quedó «para la hora tranquila» con otros 22: /card y
    la página lo seguían tratando como no verificado (`dn:`, cuidado por `protegidas()`). Esperaban para cuidar el cupo
    cuando las `p:` de todos estaban en KV; desde que viven en el objeto, en KV quedan los índices y `meta`, unas
    decenas de cambios por día, y el que espera es justo el que hace que /card encuentre a alguien."""
    if key == 'meta' or not key.startswith('p:'):
        return False
    if arriba is None:
        return True
    try:
        return _sin_relativos(json.loads(arriba)) == _sin_relativos(json.loads(nuevo))
    except (ValueError, TypeError):
        return False


def _hora_et():
    import datetime as _dt
    from zoneinfo import ZoneInfo
    return _dt.datetime.now(ZoneInfo('America/New_York')).hour


def presupuesto(s, pares, usadas=None, hora=None):
    """`(las que se escriben ahora, cuántas quedan para después)`.

    🔴 EL 24/09/2026 LA CUOTA SE AGOTÓ Y EL HUB SE QUEDÓ CONGELADO. 1.117
    escrituras de 1.000: sumar y sacar a 104 personas del portón fueron
    ~400 de golpe, y a las 7:52 PM ET la web —una sola clave— no pudo
    subirse. El diff-writer ya existía: lo que faltaba era que una corrida
    no pudiera gastar lo que el resto del día necesita.

    ⚠️ LO QUE NO ENTRA NO SE PIERDE: sigue siendo distinto de lo que hay
    arriba, así que la corrida siguiente lo vuelve a encontrar. Un cambio
    grande se reparte en varias corridas en vez de congelar la web.

    ⚠️ `meta` VA PRIMERO: es el sello con el que Discord sirve las cartas
    nuevas, y sin él lo demás no se ve.

    🔑 Y DESDE EL 05/10/2026, LO QUE PUEDE ESPERAR ESPERA (`puede_esperar()`,
    que marca `solo_las_que_cambiaron()` en `_ESPERAN`): sólo se escribe en la
    hora tranquila (`TRANQUILA`, ET) y con lo que sobre después de guardarle
    `RESERVA_TARDE` a los que jueguen a la tarde. Lo de quien jugó va siempre
    primero. `hora` es para el self-check.
    """
    if usadas is None:
        try:
            from cuotas import kv_hoy
            usadas = kv_hoy(s).get('write')
        except Exception:                                # noqa: BLE001
            usadas = None
    libre = (TOPE_DIA - usadas) if usadas is not None else SIN_DATO
    libre = max(libre, 1)          # `meta` entra siempre
    hora = _hora_et() if hora is None else hora
    ya = [p for p in pares if p['key'] not in _ESPERAN]
    esperan = [p for p in pares if p['key'] in _ESPERAN]
    ya.sort(key=lambda p: p['key'] != 'meta')
    ahora = ya[:libre]
    tranquila = TRANQUILA[0] <= hora < TRANQUILA[1]
    lugar = max(0, libre - len(ahora) - RESERVA_TARDE) if tranquila else 0
    ahora += esperan[:lugar]
    despues = len(pares) - len(ahora)
    usadas_txt = '%d usadas' % usadas if usadas is not None else 'no sé cuántas'
    if esperan:
        print('  🕐 %d cambio(s) pueden esperar (sólo se movió un puesto por lo que jugó otro, o es gente nueva): '
              '%s' % (len(esperan), ('escribo %d en la hora tranquila' % min(lugar, len(esperan))) if tranquila
                      else 'van en la hora tranquila (%d a %d ET)' % TRANQUILA))
    if not despues:
        if usadas is not None:
            print('  presupuesto de KV: %s hoy, %d libres para este script' % (usadas_txt, TOPE_DIA - usadas))
        return ahora, 0
    print('  ⚠️ presupuesto de KV: %s hoy; escribo %d y dejo %d para las corridas siguientes'
          % (usadas_txt, len(ahora), despues))
    return ahora, despues


def _ultima_sellada():
    """`AAAAMMDDHHMM` en UTC de la última tanda de cartas sellada, o `''`.

    Sale de `datos/cartas_selladas.json` (`que_cambio.sellar()`), que se
    escribe después de subir. Los de antes del 25/09/2026 no traen desfase
    y se escribían en el runner, que es UTC.
    """
    import datetime as _dt
    try:
        with io.open(os.path.join(BASE, 'datos', 'cartas_selladas.json'),
                     encoding='utf-8') as f:
            c = (json.load(f) or {}).get('cuando') or ''
        t = _dt.datetime.fromisoformat(c)
    except (OSError, ValueError, TypeError):
        return ''
    if t.tzinfo is None:
        t = t.replace(tzinfo=_dt.timezone.utc)
    return t.astimezone(_dt.timezone.utc).strftime('%Y%m%d%H%M')


def _json_servidores():
    try:
        with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
            return json.load(f) or {}
    except (OSError, ValueError):
        return {}


def _rec4():
    """🚪 Los servidores en Tier 4 (`tiers.reconocidos()`, 26/12/2026); vacío si no se puede leer."""
    try:
        import tiers as TI
        return TI.reconocidos()
    except Exception:                                    # noqa: BLE001
        return set()


def _de_la_liga(d=None):
    """`{sv: ficha}` de los servidores de la Liga HACIA AFUERA: los confirmados, sin los de Tier 4. De acá salen los que
    escucha el vigía en voz alta, las invitaciones y los canales de llaves en vivo."""
    rec4 = _rec4()
    return {k: v for k, v in ((d if d is not None else _json_servidores()).get('servidores') or {}).items()
            if v.get('confirmado') and k not in rec4}


def _nuevos(d):
    """🧭 `{sv: [guild, nombre, sigla]}` de los servidores confirmados que entraron con `/setup` o con el alta del
    Dashboard (`alta`), para `meta.nuevos`: el Worker los suma a su lista escrita a mano (`conNuevos()` de avisos.js)."""
    out = {}
    for k, v in ((d or {}).get('servidores') or {}).items():
        if not isinstance(v, dict) or not v.get('confirmado') or v.get('en_la_liga') is False:
            continue
        if v.get('alta') not in ('setup', 'dashboard'):
            continue
        g = str(v.get('guild_id') or '')
        if re.match(r'^\d{15,22}$', g) and re.match(r'^[A-Z]{2,6}$', str(k)):
            out[k] = [g, str(v.get('nombre') or k)[:60], str(v.get('sigla') or k)[:6]]
    return out


WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'


def _clave_ciclo():
    """La clave del ciclo (la misma de `bot/pase.py`), o `None` sin el token del bot."""
    tok = os.environ.get('DISCORD_TOKEN') or ''
    if not tok:
        try:
            import fotos as F
            tok = F.env('DISCORD_TOKEN', obligatorio=False) or ''
        except Exception:                                # noqa: BLE001
            tok = ''
    return CC.clave(tok) if tok else None


def subir_personas(pares_p):
    """🧠 Las `p:` al Durable Object, todas en un pedido: el objeto escribe sólo lo que cambió y borra a quien ya no
    está (`completo`, con su freno). `{ok, escritas, borradas, total}`, o `None` si no las tomó."""
    k = _clave_ciclo()
    if not k:
        print('  ⚠️ sin DISCORD_TOKEN: las personas no van al objeto')
        return None
    cuerpo = json.dumps({'pares': [[p['key'], p['value']] for p in pares_p], 'completo': True,
                         'sin_hoy': sin_hoy()}, ensure_ascii=False)
    try:
        r = requests.post(WORKER + '/avisos/personas-ciclo', data=cuerpo.encode('utf-8'),
                          headers={'x-lg-ciclo': k, 'content-type': 'application/json'}, timeout=60)
        x = r.json() if r.content else {}
    except (OSError, ValueError) as e:
        print('  ⚠️ el objeto no tomó las personas (%s)' % str(e)[:80])
        return None
    if not r.ok or not x.get('ok'):
        print('  ⚠️ el objeto no tomó las personas: %s %s' % (r.status_code, json.dumps(x, ensure_ascii=False)[:120]))
        return None
    return x


def _avisar_objeto(ok):
    """El aviso a Dlx si el objeto no toma las personas (una vez cada 6 h, `alertar.alertar()`), y que volvió."""
    try:
        import alertar as AL
        if ok:
            AL.resuelto('objeto_personas', 'Los datos de cada persona vuelven a subirse al objeto: /card está al día.')
        else:
            AL.alertar('objeto_personas', 'Los datos de cada persona no se subieron al objeto: /card muestra los de la '
                                          'corrida anterior hasta que la próxima lo logre. El motivo, en el log del ciclo '
                                          '(subir_datos).')
    except Exception as e:                               # noqa: BLE001
        print('  ⚠️ no pude avisar (%s)' % str(e)[:60])


def leer_personas(ks):
    """🧠 `{k: valor}` de las `p:` que tiene el objeto (para las auditorías: `bot/verificar.py`), o `None`."""
    k = _clave_ciclo()
    if not k or not ks:
        return None
    out = {}
    try:
        for i in range(0, len(ks), 100):
            r = requests.get(WORKER + '/avisos/personas-leer', params=[('k', x) for x in ks[i:i + 100]],
                             headers={'x-lg-ciclo': k}, timeout=30)
            if not r.ok:
                return None
            out.update((r.json() or {}).get('personas') or {})
    except (OSError, ValueError):
        return None
    return out


def repartir(pares):
    """`(las p:, lo demás)`: las personas van al objeto y lo demás a KV."""
    return ([p for p in pares if p['key'].startswith('p:')], [p for p in pares if not p['key'].startswith('p:')])


def solo_las_que_cambiaron(s, pares):
    """De las 241, las que KV todavia no tiene igual.

    🔴 ESTO EXISTE PORQUE LA CUOTA SE ACABO DE VERDAD. El 17/09/2026 la API
    contesto `[10048] your account has reached the free usage limit for this
    operation for today`: 1.209 escrituras sobre un limite de 1.000. El sello
    no se escribio, y sin sello nuevo Discord sigue sirviendo las cartas
    viejas de su cache — o sea que 276 cartas recien subidas quedaron
    invisibles por UNA clave que no entro.

    ⚠️ Y LA CULPA NO ERA DEL VOLUMEN, ERA DE REESCRIBIR LO QUE YA ESTABA.
    Cada corrida mandaba las 241 aunque no hubiera cambiado ninguna. Dos
    refrescos en un dia son 482 escrituras para, casi siempre, cero cambios.

    ⚠️ LAS LECTURAS SON OTRA CUOTA Y SOBRAN: 100.000 por dia contra 1.000 de
    escritura, y hoy se usaron 1.712. O sea que leer las 241 para no escribir
    ninguna sale practicamente gratis. Cambiar escrituras por lecturas es el
    intercambio que este limite pide.

    `--todas` fuerza la escritura completa, para cuando se sospecha que KV
    quedo raro.
    """

    # 🔴 POR `bulk/get` Y NO POR `/values/<clave>`, y este modulo ya
    # tenia medido por que: el endpoint de a una **da el valor viejo**
    # justo despues de escribir. Esta escrito treinta lineas mas abajo
    # —«imprimio el sello VIEJO un segundo despues»— y sin embargo esta
    # funcion, que es la que decide QUE SE ESCRIBE, seguia leyendo por
    # ahi.
    #
    # ⚠️ Y LA DIRECCION DEL ERROR ES LA MALA. Si la lectura vieja
    # coincide con lo que se iba a escribir, la clave se da por igual y
    # **no se escribe** — el dato se queda viejo y la corrida informa
    # «nada cambio». Es el mismo modo de falla que el sello del ciclo.
    #
    # ⚠️ Y ADEMAS SON 7 REQUESTS EN VEZ DE 625. `bulk/get` acepta 100
    # claves por llamada, asi que el hilo de 12 obreros deja de hacer
    # falta.
    def _lote(ks):
        r = s.post('%s/bulk/get' % API, json={'keys': ks}, timeout=40)
        try:
            v = (r.json().get('result') or {}).get('values') or {}
        except ValueError:
            return {}
        return {k: (x.get('value') if isinstance(x, dict) else x)
                for k, x in v.items()}

    arriba_de = {}
    for i in range(0, len(pares), 100):
        arriba_de.update(_lote([p['key'] for p in pares[i:i + 100]]))

    # 🔴 `meta.sello` ES LA HORA DE AHORA, así que `meta` se escribía en
    # TODAS las corridas —~34 escrituras por día— aunque no hubiera ni una
    # carta nueva. El sello existe para romper la caché de Discord (`?v=`),
    # y eso sólo hace falta cuando se subió una carta: con las mismas
    # cartas, el sello viejo sigue siendo posterior a la última subida,
    # que es lo que `verificar.py` pide.
    #
    # ⚠️ LO DICE QUIEN LLAMA, no se adivina acá: sólo el pipeline sabe si
    # esta corrida subió algo. Sin el flag, se compara todo, como siempre.
    # Y si cambió cualquier otro campo de `meta`, se escribe entera con el
    # sello nuevo — un sello más nuevo nunca rompe nada.
    mismas_cartas = '--mismas-cartas' in sys.argv
    # ⚠️ PERO NUNCA CON UN SELLO QUE QUEDÓ DETRÁS DE LA ÚLTIMA TANDA. Si el
    # trabajo de dibujar se cortó entre subir una tanda y escribir `meta`
    # —el tope es de 120 min—, la corrida siguiente no tiene nada que
    # dibujar y llegaría acá con el flag: el sello viejo quedaría para
    # siempre antes de esas cartas, y Discord seguiría mostrando las de
    # antes. Se sella DESPUÉS de subir, así que la hora del sello de las
    # cartas es una cota de la última subida. Sin poder leerla, se escribe.
    ultima = _ultima_sellada() if mismas_cartas else ''

    def _sin(o, k):
        if not (k == 'meta' and mismas_cartas and ultima and isinstance(o, dict)):
            return o
        if str((json.loads(arriba_de.get('meta') or '{}') or {}).get('sello', '')) < ultima:
            return o
        return {x: y for x, y in o.items() if x != 'sello'}

    distintas = []
    _ESPERAN.clear()
    for par, arriba in ((p, arriba_de.get(p['key'])) for p in pares):
            # ⚠️ Se comparan los OBJETOS, no las cadenas: json.dumps puede
            # cambiar el orden de las claves entre versiones de Python y
            # entonces "todo cambio" sin que cambiara nada.
            try:
                igual = arriba is not None and (_sin(json.loads(arriba), par['key'])
                                                == _sin(json.loads(par['value']), par['key']))
            except (ValueError, TypeError):
                igual = arriba == par['value']      # `d:<id>` guarda texto pelado
            if not igual:
                distintas.append(par)
                # 🕐 ¿puede esperar a la hora tranquila? Ver `puede_esperar()` y `presupuesto()`
                if puede_esperar(par['key'], arriba, par['value']):
                    _ESPERAN.add(par['key'])
    return distintas


def main():
    s = sesion()

    if '--ver' in sys.argv:
        # 🔴 ESTO LEÍA POR `/values/<clave>` Y ESE ENDPOINT MIENTE. Lo dice el
        # comentario de la comprobación de más abajo, en este mismo archivo:
        # sirve una copia cacheada. O sea que el modo que existe para MIRAR
        # qué hay en KV era el único que quedó leyendo del lugar equivocado.
        #
        # Medido hoy: recién escrito el sello `202609200020`, `--ver` seguía
        # mostrando `202609192350` y el `req_competitivo` que ya se había
        # borrado, mientras `bulk/get` sobre las mismas claves devolvía lo
        # nuevo. Es el mismo rato perdido que el comentario de abajo cuenta,
        # repetido porque el arreglo llegó a un camino y no al otro.
        claves = ['meta', 'p:konan', 'p:bloody']
        r = s.post('%s/bulk/get' % API, json={'keys': claves}, timeout=30)
        vals = ((r.json().get('result') or {}).get('values') or {}) if r.ok else {}
        for k in claves:
            v = vals.get(k)
            print('  %-12s %s' % (k, (json.dumps(v, ensure_ascii=False)
                                      if not isinstance(v, str) else v)[:150]
                                  if v is not None else '— no está'))
        return

    pares, n, con_id = armar()

    # ⚠️ `--solo-meta` NO ES UN ATAJO: ES EL PRESUPUESTO DE KV. Son 1.000
    # escrituras por dia y una corrida completa son 240. Subir una tanda de
    # cartas no cambia los datos de nadie — cambia QUE SERVIDORES ESTAN LISTOS,
    # que es una sola clave. Con nueve tandas, la diferencia es 2.160
    # escrituras contra 9.
    # 🔴 `--solo-meta` NO LIMPIA HUERFANAS, Y ESTO NO ES UN DETALLE.
    #
    # `limpiar_huerfanas()` borra de KV toda clave que no este en la lista
    # que se le pasa. En este modo la lista es **una sola clave**, `meta`,
    # asi que pasarsela significaria «las otras 912 sobran». No llegaria a
    # pasar —el guardian de la mitad lo frena— pero frenar en el guardian
    # no es funcionar: es que el ultimo cable no se corto.
    #
    # ⚠️ Y HASTA HOY NI SIQUIERA LLEGABA AHI: `todas_las_claves` se asigna
    # en la rama de abajo, asi que este modo reventaba con
    # `UnboundLocalError` en la ultima linea. Medido el 22/09: la tanda de
    # DRA dibujo y subio sus **311 cartas**, y despues murio en este
    # llamado — con lo cual `meta` no se escribio y la tanda de FFA
    # nunca arranco. El trabajo estaba hecho y una variable lo tiro.
    #
    # El modo escribe una clave; su autoridad es esa clave. `None` dice
    # «no se cuales son todas», que es la verdad.
    solo_meta = '--solo-meta' in sys.argv
    todas_las_claves = None
    esperando = []
    if solo_meta:
        pares = [p for p in pares if p['key'] == 'meta']
        print('ESCRIBIENDO SOLO `meta`\n')
        print('  %s\n' % pares[0]['value'])
    else:
        print('ESCRIBIENDO EN KV\n')
        print('  %d personas  +  %d indices de Discord ID  +  meta' % (n, con_id))
        pedidas = len(pares)
        # 🔴 LAS CLAVES QUE **CORRESPONDEN**, no las que se escriben.
        # `limpiar_huerfanas()` borra lo que no está en este conjunto, y
        # pasarle la lista ya filtrada por `solo_las_que_cambiaron()`
        # significaría «todo lo que no cambió sobra». Medido el 22/09:
        # con la lista filtrada quería borrar **600 de 912** —incluidas
        # las 312 personas válidas que simplemente no habían cambiado—.
        # Lo frenó el guardián de la mitad, que existe justo para esto.
        todas_las_claves = list(pares)
        # 🧠 LAS PERSONAS, AL OBJETO (06/10/2026): ver el docstring. `todas_las_claves` las sigue nombrando, así que
        # `limpiar_huerfanas()` no borra de KV las de quien sigue —son el respaldo del Worker— y sí las de quien se fue
        pares_p, pares = repartir(pares)
        en_objeto = subir_personas(pares_p) if pares_p else None
        if pares_p and not en_objeto:
            # ⏳ un segundo intento: justo después de desplegar, el Worker viejo contesta unos segundos más
            import time as _t
            _t.sleep(8)
            en_objeto = subir_personas(pares_p)
        if en_objeto:
            print('  🧠 %d personas al objeto: %d cambiaron, %d se fueron (KV no gasta nada en ellas)\n'
                  % (en_objeto.get('total', 0), en_objeto.get('escritas', 0), en_objeto.get('borradas', 0)))
            # ⚠️ el objeto descarta en silencio una clave mal armada o un valor de más de 20.000 caracteres
            fuera = len(pares_p) - int(en_objeto.get('total') or 0)
            if fuera > 0:
                print('  ⚠️ el objeto descartó %d persona(s) (clave mal armada o demasiado larga)\n' % fuera)
            _avisar_objeto(True)
        elif pares_p:
            # 🔴 YA NO VAN A KV (revisión del 06/10/2026, los dos revisores). Antes, si el objeto no las tomaba, se
            # escribían en KV «como antes»: el Worker lee primero el objeto (`leerP()`), así que nadie las veía; se
            # comparaban contra la copia de KV de las 8:35 PM de ese día —vieja a propósito, es el respaldo—, así que se
            # escribía casi todo; y como iban antes que los índices, en un día justo se comían el cupo del `d:` de quien
            # se acababa de verificar. Ahora se avisa y la corrida siguiente vuelve a intentar
            print('  ⚠️ el objeto no tomó las %d personas: /card sigue con lo de la corrida anterior, y la próxima '
                  'corrida vuelve a intentar. No van a KV: el Worker las lee del objeto\n' % len(pares_p))
            _avisar_objeto(False)
        pedidas = len(pares)
        if '--todas' not in sys.argv:
            pares = solo_las_que_cambiaron(s, pares)
        print('  %d de %d claves cambiaron  ->  %d escritura(s) de las 1.000 diarias\n'
              % (len(pares), pedidas, len(pares)))
        if not pares:
            print('  nada que escribir: KV ya dice lo mismo.\n')
            # 🧹 Y LAS HUÉRFANAS IGUAL (revisión del 06/10/2026). Desde que las `p:` viven en el objeto casi todas las
            # corridas tranquilas terminaban acá, y quien perdía el portón seguía con su `d:` hasta que cambiara otra
            # cosa. Borrar no gasta escrituras (ver abajo)
            limpiar_huerfanas(s, todas_las_claves, [])
            return
        cambiaron = [p['key'] for p in pares]
        pares, diferidas = presupuesto(s, pares)
        # 🔴 LAS HUÉRFANAS SE LIMPIAN IGUAL, aunque algo espere (revisión del 05/10/2026). Antes, con una sola clave
        # diferida no se limpiaba nada —«borrar también gasta escrituras»—, y desde que lo que puede esperar espera a la
        # hora tranquila eso era casi todas las corridas: quien perdía el Miembro de DRA seguía con /card medio día, y en
        # la T1 las claves de los que conservaban sus cartas hasta ese día iban a seguir sirviéndolas. Borrar NO gasta
        # escrituras: KV cuenta los borrados aparte (1.000 por día cada uno). Lo único que se cuida es la cuenta de
        # quien tiene su clave nueva esperando (`protegidas()`)
        escritas = {p['key'] for p in pares}
        esperando = [k for k in cambiaron if k not in escritas]

    # La API acepta hasta 10.000 por tanda; se manda de a 1.000 para que un
    # error diga en qué tanda pasó.
    subidas = 0
    for i in range(0, len(pares), 1000):
        lote = pares[i:i + 1000]
        if _ok(s.put(API + '/bulk', json=lote), 'bulk %d' % i) is None:
            sys.exit(1)
        subidas += len(lote)
        print('  tanda %-3d  %d claves' % (i // 1000 + 1, len(lote)))

    print('\n  ✅ %d claves escritas' % subidas)
    if todas_las_claves is None:
        print('  (no limpio huérfanas: esta corrida no vio todas las claves)')
    else:
        limpiar_huerfanas(s, todas_las_claves, esperando)

    # ⚠️ Se comprueba LEYENDO, no confiando en el 200 de la escritura.
    #
    # 🔴 Y SE LEE POR `bulk/get`, NO POR `/values/<clave>`. El endpoint de a
    # una sirve una copia CACHEADA: el 19/09/2026 esta comprobación mostró a
    # Konan con su `sv` viejo —TWR— justo después de escribirle DRA, y el
    # escritor por diferencia, que lee por el mismo camino, decía que ya estaba
    # bien. Dos lecturas de la misma clave contestando distinto es lo que hace
    # perder media hora buscando una escritura que nunca falló. `bulk/get`
    # devuelve el valor de verdad.
    # ⚠️ Y AUN ASÍ PUEDE TARDAR UN INSTANTE. El 20/09 esta comprobación,
    # corriendo con `bulk/get`, imprimió el sello VIEJO un segundo después de
    # una escritura que sí había entrado — la misma clave leída de nuevo a los
    # pocos segundos ya traía el nuevo. O sea que `bulk/get` da el valor real
    # y no el de la caché de `/values/`, pero **no es de lectura inmediata**.
    # Si lo de abajo se ve viejo, volver a leer antes de dar nada por perdido.
    print('\ncomprobando...')
    r = s.post('%s/bulk/get' % API, json={'keys': ['meta']}, timeout=30)
    vals = ((r.json().get('result') or {}).get('values') or {}) if r.ok else {}
    print('  %-10s %s' % ('meta', str(vals.get('meta', '— no está'))[:140]))
    # 🧠 una persona, del objeto: es de donde la lee /card
    una = leer_personas([todas_las_claves[0]['key']] if todas_las_claves and
                        todas_las_claves[0]['key'].startswith('p:') else ['p:konan']) or {}
    for k, v in list(una.items())[:1]:
        print('  %-10s %s  (del objeto)' % (k, str(v)[:120]))


def _self_check():
    """Lo que puede esperar y el reparto del cupo (05/10/2026). Sin red ni KV: `presupuesto()` recibe `usadas` y
    `hora`, y `_ESPERAN` se arma a mano como lo arma `solo_las_que_cambiaron()`."""
    print('\n══ SUBIR DATOS: LO QUE PUEDE ESPERAR ══\n')
    _p, _r = repartir([{'key': 'p:ana', 'value': '{}'}, {'key': 'd:1', 'value': 'ana'}, {'key': 'meta', 'value': '{}'}])
    print('   %s las personas van al objeto y lo demás a KV' % ('✅' if [x['key'] for x in _p] == ['p:ana']
                                                              and [x['key'] for x in _r] == ['d:1', 'meta'] else '🔴'))
    mal = 0

    def ok(c, q):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('✅' if c else '🔴', q))

    # 🎙️ el canal de donde salió una llave cargada se lee en vivo, se llame como se llame (DW: «𝗕𝗥𝗔𝗖𝗞𝗘𝗧𝗦», 25/11/2026)
    import datetime as _dt
    _ll = {'1': {'dia': '2026-11-22', 'links': ['https://discord.com/channels/111111111111111111/222222222222222222/333333333333333333']},
           '2': {'dia': '2026-08-01', 'links': ['https://discord.com/channels/111111111111111111/444444444444444444/555555555555555555']},
           '3': {'dia': '2026-11-24', 'links': 'https://discord.com/channels/111111111111111111/222222222222222222/666666666666666666'}}
    ok(_canales_de_llaves_cargadas(_dt.date(2026, 11, 25), _ll) == [('222222222222222222', '111111111111111111')],
       'el canal de una llave cargada entra al bot en vivo (una vez), y uno de hace más de %d días no' % VIVO_LLAVE_DIAS)
    viejo = {'n': 'Ana', 'ev': 3, 'vs': {'t': {'ovr': 70, 'pts': 900, 'ev': 3}, 's': {'pos': '4/20', 'arc': 80},
                                          'p': {'pos': '2/9', 'arc': 70, 'ovr': 71}, 'c': {'sc': 40, 'n': 12}}}
    corrido = json.loads(json.dumps(viejo))
    corrido['vs']['t']['ovr'] = 68
    corrido['vs']['s']['pos'] = '5/20'
    corrido['vs']['c']['n'] = 13
    jugo = json.loads(json.dumps(corrido))
    jugo['ev'] = 4
    jugo['vs']['t']['pts'] = 1500
    J = lambda o: json.dumps(o)  # noqa: E731
    ok(puede_esperar('p:ana', J(viejo), J(corrido)), 'sólo se le movieron el puesto y el OVR porque jugó otro: espera')
    ok(not puede_esperar('p:ana', J(viejo), J(jugo)), 'jugó (más eventos y puntos): va al instante')
    ok(puede_esperar('p:nuevo', None, J(viejo)), 'la gente nueva espera (su `p:`, si el objeto no la tomó)')
    ok(not puede_esperar('d:123', None, 'ana') and not puede_esperar('d:123', 'ana', 'ana2')
       and not puede_esperar('dn:123', None, 'ana'),
       'los índices por Discord ID no esperan: el `d:` de quien se acaba de verificar es su /card')
    ok(not puede_esperar('meta', '{}', '{"sello": 1}'), '`meta` nunca espera')
    # 🖼️ los sellos de /perfil y /vitrina en el `p:` (20/11/2026): el de hoy y el de la imagen que hay
    a, b, c = 'a' * 10, 'b' * 10, 'c' * 10
    est = {'perfil-img': {'ana': [a, '2026-11-20']}, 'vitrina-img': {'ana': [c, '2026-11-19'], 'bo': [b, '2026-11-20']}}
    ok(sellos_img(hoy={'ana': [b, a, c, c], 'cy': [a, '', b, '']}, est=est) == {'ana': '.'.join((b, a, c, c)), 'cy': a + '..' + b + '.'},
       'con los de hoy: «hoy.hecha.hoy.hecha» (quien nunca tuvo imagen, con la hecha vacía)')
    ok(sellos_img(hoy={}, est=est) == {'ana': '.'.join((a, a, c, c)), 'bo': '..' + b + '.' + b},
       'sin los de hoy (la página no pudo): la que hay vale por la de hoy, para no pedir de más')
    ok(sellos_img(hoy={'x': ['malo', 'x', '', '']}, est={}) == {} and sellos_img(hoy={}, est={}) == {},
       'un sello raro no pasa; sin nada, nada')
    pares = [{'key': 'meta', 'value': '{}'}] + [{'key': 'p:j%d' % i, 'value': '{}'} for i in range(5)] \
        + [{'key': 'p:e%d' % i, 'value': '{}'} for i in range(700)]
    _ESPERAN.clear()
    _ESPERAN.update('p:e%d' % i for i in range(700))
    a, d = presupuesto(None, pares, usadas=100, hora=22)
    ok(len(a) == 6 and d == 700, 'a la noche (10 PM): sólo `meta` y los que jugaron; los 700 esperan')
    a, d = presupuesto(None, pares, usadas=100, hora=13)
    ok(len(a) == 6 + (TOPE_DIA - 100 - 6 - RESERVA_TARDE) and d == 700 - (TOPE_DIA - 100 - 6 - RESERVA_TARDE)
       and a[0]['key'] == 'meta',
       'en la hora tranquila (1 PM): los que esperaban, con lo que sobra después de la reserva de la tarde')
    a, d = presupuesto(None, pares, usadas=TOPE_DIA - 3, hora=13)
    ok(len(a) == 3 and a[0]['key'] == 'meta' and all(p['key'].startswith('p:j') for p in a[1:]),
       'con el cupo casi gastado: primero `meta` y los que jugaron, y nada de lo que espera')
    _ESPERAN.clear()
    # 🔴 las huérfanas se limpian aunque algo espere, menos la cuenta de quien tiene su clave nueva esperando
    cl = ['p:ana', 'dn:111', 'dx:111', 'd:222', 'dn:333', 'p:viejo']
    ok(protegidas(cl, ['d:111', 'p:bea']) == {'dn:111', 'dx:111'} and protegidas(cl, []) == set(),
       'se verificó y su `d:` espera: su `dn:` no se borra todavía; lo demás de la limpieza, sí')
    # 🎨 la tarjeta de `eventos-hoy`: el color de cada servidor se ve sobre el gris de Discord, y la semana es la de hoy
    import datetime as _dt
    eh = _eventos_hoy(_dt.datetime(2026, 11, 12, 12, tzinfo=_dt.timezone.utc))
    ok(set(eh) >= {'col', 'ico', 'ban'} and all(len(v) == 7 and v.startswith('#') for v in eh['col'].values())
       and eh['col'].get('FFA', '#8875A5') != '#26045B',
       'eventos-hoy: un color por servidor, y el casi negro de FFA aclarado para que la barra se vea')
    ok(all(u.startswith(HUB + '/banners/') and '?v=' in u for u in eh['ban'].values()),
       'eventos-hoy: los banners son de la página y llevan la huella del archivo')
    sem = eh.get('sem')
    ok(sem is None or (sem['desde'] < sem['hasta'] and all(v > 1 for v in sem['mult'].values())),
       'eventos-hoy: la semana en curso, sólo los multiplicadores de más de ×1')
    # 🧭 `meta.nuevos` (19/11/2026): sólo los confirmados que entraron sin pasar por el código, nunca uno de afuera
    nu = _nuevos({'servidores': {
        'FFA': {'confirmado': True, 'guild_id': '1468472442925092958'},
        'LKR': {'confirmado': True, 'guild_id': '1558611504046153750', 'alta': 'dashboard', 'nombre': 'LATÍN KING RAP', 'sigla': 'LKR'},
        'FNC': {'confirmado': True, 'guild_id': '555555555555555555', 'alta': 'setup', 'nombre': 'Nuevo'},
        'TFC': {'confirmado': True, 'en_la_liga': False, 'guild_id': '1043611686524944404', 'alta': 'setup'},
        'SIN': {'confirmado': False, 'guild_id': '666666666666666666', 'alta': 'setup'},
        'mal': {'confirmado': True, 'guild_id': '777777777777777777', 'alta': 'setup'}}})
    ok(nu == {'LKR': ['1558611504046153750', 'LATÍN KING RAP', 'LKR'], 'FNC': ['555555555555555555', 'Nuevo', 'FNC']},
       'meta.nuevos: los del /setup y del Dashboard confirmados; ni los de siempre, ni los de afuera, ni una sigla mal')
    print('\n  %s\n' % ('todo ok' if not mal else '🔴 %d problema(s)' % mal))
    return 1 if mal else 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass
    if '--auto' in sys.argv:
        sys.exit(_self_check())
    main()
