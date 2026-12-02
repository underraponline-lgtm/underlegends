# -*- coding: utf-8 -*-
"""GUARDAR UN EVENTO EN `Resultados` Y `1v1`. Lo que el bot va a llamar.

    from sheet.resultados import guardar
    guardar({
        'num': 349, 'fecha': '20/09', 'servidor': 'DRA', 'escala': '16+',
        'resultados': [{'rapero': 'Konan', 'posicion': 'Campeón',
                        'puntos': 10000}],
        'duelos': [{'ronda': 'Final', 'a': 'Konan', 'b': 'Axinu',
                    'ganador': 'Konan'}],
    }, dry=True)

    python sheet/resultados.py --estado      que hay en las dos hojas
    python sheet/resultados.py --probar      un evento de prueba, en simulacro

🔴 POR QUE ESTA PIEZA, Y NO ARREGLAR `procesarEvento`.

El motor del Apps Script **ya tiene** `escribirLogs()`, que hace justo
esto. Pero el `Log` del Operativo dice `Total entradas 0`: **nunca se
ejecuto**, y los 348 eventos de `Eventos Procesados` entraron por otro
camino. Dlx, 20/09: *«todo es automatico, lo del sheet es viejo»* — la
idea es que el bot lleve el registro.

⚠️ Y «automatico» NO era «el bot detecta solo»: Dlx lo aclaro el mismo
dia —*«mayormente los usuarios pondran las llaves y anunciaran los
eventos manualmente»*—, asi que lo legado es **el menu de la planilla**
y no la carga a mano. Quien llama a esto es
`sheet/procesar_entrada.py`, que lee lo que una persona pego en
`Entrada` y frena si un nombre no esta en el padron.

O sea que el camino que importa es este: Python, llamable desde GitHub
Actions o desde donde sea, sin depender del menu de la planilla.

LAS DOS HOJAS ESTAN VACIAS Y ESO CUESTA CARO
----------------------------------------------
`duel_t` y `duel_v` son **obligatorios en tres de las cuatro tarjetas** y
hoy son reales en **4 de 138**: el resto muestra `0/0`. Salen de `1v1` en
cuanto tenga filas. Y cruzando el ganador con el pais del padron salen
tambien `DNA` y `DIN`, las dos que la carta Pais dibuja como `—`.

⚠️ NO SE SIEMBRAN LAS VIEJAS. `datos/eventos.json` tiene los cinco eventos
insignia con sus participantes, y sembrarlos daria 72 filas de datos
reales... de **5 de 348 eventos**. Cualquier cuenta sobre eso —podios,
duelos, win rate— saldria mal **sin fallar**, que es peor que la hoja
vacia. La hoja vacia dice la verdad: todavia no hay registro.
"""
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, SCR)
sys.path.insert(0, BASE)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

from escribir import (Hoja, poner, id_operativo, API, token,   # noqa: E402
                      _pedir)

# ⚠️ EL ORDEN ES EL DE LA HOJA, no uno nuevo. Se verifica contra la
# cabecera antes de escribir: mandar de menos NO falla, entra corrido.
COLS_RES = ['Evento #', 'Fecha', 'Servidor', 'Escala', 'Rapero', 'País',
            'Posición', 'Puntos', 'MW pts', 'Puntos sin MW', 'Notas']
COLS_UNO = ['Evento #', 'Fecha', 'Servidor', 'Ronda', 'Rapero A', 'Rapero B',
            'Ganador', 'Perdedor', 'Notas']


def _pais_de():
    """{clave: iso} desde el padrón. Vacío si no responde."""
    try:
        from padron import seguro
        from comun.claves import clave
        return {k: d['cc'] for k, d in seguro().items() if d.get('cc')}, clave
    except Exception:                                # noqa: BLE001
        return {}, (lambda s: str(s).strip().lower())


def _filas_res(ev, paises, clave):
    out = []
    for r in ev.get('resultados', []):
        nom = str(r.get('rapero', '')).strip()
        if not nom:
            continue
        pts = r.get('puntos', 0) or 0
        mw = r.get('mw_pts', 0) or 0
        out.append([ev['num'], ev['fecha'], ev['servidor'], ev.get('escala', ''),
                    nom, paises.get(clave(nom), ''), r.get('posicion', ''),
                    pts, mw or '', pts - mw, str(r.get('notas', '')).strip()])
    return _una_por_persona(out, clave)


def _una_por_persona(filas, clave):
    """👯 UNA FILA POR PERSONA Y EVENTO, también por el alias (01/12/2026): la que más paga.

    `sin_adornos()` ya lo hacía con lo escrito, pero el ciclo relee las llaves recientes y las vuelve a escribir DESPUÉS:
    en la #731 sacaba la fila «TheOg» (octavos, 1.250; es OG) y la relectura la ponía otra vez, y la Temporada le sumaba
    las dos a OG. Al escribir ya no entra. Sin el mapa de alias, la clave sola."""
    try:
        import rankings as _RK
        canon = _RK.canon
    except Exception:  # noqa: BLE001
        canon = lambda n: n  # noqa: E731
    mejor, fuera = {}, set()
    for i, f in enumerate(filas):
        k = clave(canon(str(f[4]))) or clave(str(f[4]))
        if not k:
            continue
        if k in mejor:
            j = mejor[k]
            sale, queda = (i, j) if int(float(f[7] or 0)) <= int(float(filas[j][7] or 0)) else (j, i)
            print('      👯 #%s «%s» (%s) ya cobra como «%s» (%s): fuera'
                  % (f[0], filas[sale][4], filas[sale][6], filas[queda][4], filas[queda][6]))
            fuera.add(sale)
            mejor[k] = queda
        else:
            mejor[k] = i
    return [f for i, f in enumerate(filas) if i not in fuera]


def _filas_uno(ev):
    out = []
    # 🏆 un evento que suma sólo a la Temporada (T2 y T3, 26/10/2026) no escribe duelos: «para el ranking de temporada
    # únicamente» (Dlx). Ver `competitivo.solo_temporada()`
    from competitivo import solo_temporada
    if str(ev.get('servidor') or '') in solo_temporada():
        return out
    for b in ev.get('duelos', []):
        a, c = str(b.get('a', '')).strip(), str(b.get('b', '')).strip()
        g = str(b.get('ganador', '')).strip()
        if not (a and c and g):
            continue
        # ⚠️ SOLO 1v1 LIMPIOS. Un lado con coma es un equipo y una nota con
        # «triple» es otra cosa: mezclarlos con los duelos individuales
        # ensucia el win rate de las tarjetas. Es la misma regla que ya
        # tenia `escribirLogs` en el Apps Script.
        #
        # ✅ Y ES LA DEFINICION, NO UNA PERDIDA. Dlx, 21/09/2026:
        # *«que eso sea duelos individuales nada mas. No grupales. Solo
        # vale cuando el formato es 1v1, no 1v3 o 2v2»*.
        #
        # Lo habia anotado como un costo: medido sobre la llave de
        # prueba, Am peleo 2 y gano 1, pero como su derrota fue contra un
        # duo le queda **1/1 = 100 %**. Eso parecia inflado.
        #
        # ⚠️ NO LO ES, PORQUE `duel_t` NO ES «batallas»: es **duelos**, y
        # un 1v2 no es un duelo. Am tiene un duelo y lo gano. La misma
        # cifra que parecia un error es la respuesta correcta a la
        # pregunta que la columna hace.
        #
        # Queda escrito porque la lectura equivocada es facil de repetir:
        # el numero se ve raro si uno cree que cuenta batallas.
        # 🔴 Y ESTO MIRABA SOLO LA COMA, ASI QUE NO FILTRABA NADA. La
        # regla estaba bien escrita y el dato viene con `+`: el primer
        # evento por equipos de la T1 —#349, un 3v3— metio sus **4
        # batallas** en `1v1` como si fueran duelos individuales, entre
        # entidades como `sosa+papa+ bna🇯🇴` que no son personas.
        #
        # El separador vive ahora en `sheet/equipos.py`, junto con el que
        # usa `motor.equipo()` para repartir los puntos. Eran las dos
        # mitades de la misma regla de Dlx y las dos miraban la coma.
        # ⚠️ LA REGLA ENTERA VIVE EN `equipos.es_duelo()`: los dos lados de
        # una persona, y ni triples, ni el tercero que sale del PODIO (paga
        # puesto, no suma duelo), ni el pokémon (aparece y no peleó, §10.2).
        # La usa también el perfil de la página: tenerla en dos lados era
        # contar distinto en la carta y en el perfil.
        from equipos import es_duelo
        if not es_duelo(a, c, g, b.get('notas')):
            continue
        out.append([ev['num'], ev['fecha'], ev['servidor'], b.get('ronda', ''),
                    a, c, g, (c if g == a else a),
                    str(b.get('notas', '')).strip()])
    return out


def _filas_crudas(h):
    """Las filas de la tabla con su valor de verdad: los números, números.

    🔴 `Hoja.filas()` DEVUELVE LO QUE SE VE, Y REESCRIBIRLO LO VUELVE TEXTO.
    El borrado de antes leía así y reescribía las filas que quedaban: cada
    evento reprocesado convertía los puntos y el `#` de todos los demás en
    texto. Por eso `Eventos Procesados` tenía el `#` como texto en seis de
    siete filas —la séptima, recién agregada, era número— y un `COUNT`
    daba 1. Medido el 24/09/2026.
    """
    import requests
    ult = chr(ord('A') + h.ancho - 1)
    d = _pedir('GET', '/values/%s!A%d:%s?valueRenderOption=UNFORMATTED_VALUE'
               % (requests.utils.quote(h.nombre), h.fila_datos, ult))
    return [f for f in d.get('values', []) if any(str(c).strip() for c in f)]


def _grilla(h):
    """Cuántas filas tiene la hoja: un rango más largo es un 400."""
    d = _pedir('GET', '?fields=sheets.properties(title,sheetId,gridProperties)')
    for s_ in d.get('sheets') or []:
        if s_['properties']['title'] == h.nombre:
            return (s_['properties']['sheetId'],
                    s_['properties']['gridProperties'].get('rowCount', 0))
    return None, 0


def reescribir(h, nums, nuevas, sacar_ajustes=False):
    """La tabla sin las filas de `nums` y con `nuevas` al final. Cuántas saca.

    ✋ EN `Resultados`, LOS AJUSTES DE ESOS EVENTOS SE QUEDAN (`sheet/ajustes_mano.py`, 01/12/2026): los puntos que Dlx sumó a
    mano desde «A mano» no salen de la llave, así que una relectura no los trae y se iban con ella. Quedan detrás de las
    filas nuevas de su evento. `sacar_ajustes`: se van también (el evento entero sale: «no cuenta»).

    🔴 UNA LECTURA Y UNA ESCRITURA POR HOJA, SEA CUAL SEA LA CANTIDAD DE
    EVENTOS. Esto era, por evento: leer la hoja para borrar, reescribirla,
    y leerla otra vez para saber dónde agregar —`Hoja.agregar()` cuenta las
    filas antes de escribir—. Tres hojas por evento: ~8 lecturas cada uno,
    y el ciclo reprocesa TODOS los eventos de la temporada. Con siete ya
    pasaba las 60 lecturas por minuto: el 24/09/2026 a las 11:52 AM ET
    `procesar_entrada.py` murió con un 429 a la mitad del #355. Con veinte
    eventos habría muerto en todas las corridas.

    🔴 Y EL BORRADO NO MIRABA SI HABÍA FUNCIONADO: era un `requests.put`
    sin fijarse la respuesta. Con un 429 las filas viejas quedaban, se
    contaban como borradas, y después se agregaban las nuevas: **el evento
    duplicado, o sea el doble de puntos**, sin un error. Ahora todo pasa
    por `escribir._pedir()`, que reintenta y levanta.

    ⚠️ El orden DENTRO de cada evento se conserva —`rankings.py` lee la
    racha en ese orden—; el evento reescrito queda al final, como antes.
    ⚠️ Lo que sobra abajo se BORRA, no se llena de `""`: una celda con
    `""` cuenta para `COUNTA` y aparenta datos.
    """
    import requests
    # 🗄️ etapa 3d: parte de datos/ (comparando con el Sheet mientras dura la prueba). Ver `espejo_t1.base_para_escribir()`
    import espejo_t1 as _EJ
    viejas = _EJ.base_para_escribir(h.nombre, lambda: _filas_crudas(h))
    nums = {str(n).strip() for n in nums}
    quedan = [list(f) + [''] * (h.ancho - len(f)) for f in viejas
              if str(f[0]).strip() not in nums]
    total = quedan + [list(f) for f in nuevas]
    if h.nombre == 'Resultados':
        import ajustes_mano as _AJ
        total = [list(f) + [''] * (h.ancho - len(f)) for f in
                 _AJ.reescribir_evento(viejas, nums, nuevas, sacar_ajustes=sacar_ajustes)]
    malas = [f for f in total if len(f) != h.ancho]
    if malas:
        raise RuntimeError(
            '%s tiene %d columnas y %d fila(s) traen otra cantidad. Mandar de '
            'menos NO falla: entra corrida.' % (h.nombre, h.ancho, len(malas)))
    # 🔴 SI QUEDA IGUAL, NO SE ESCRIBE. El ciclo relee las llaves en cada
    # corrida a propósito y reprocesa todos los eventos de la temporada, así
    # que esto reescribía la tabla entera sin que cambiara nada: 167 filas
    # por corrida el 25/09/2026, con 0 llaves nuevas (lo vio la lectura de
    # los logs de ese día). Se compara con el valor de verdad
    # (`_filas_crudas()`): un número que hoy es texto en la hoja NO da igual
    # y se reescribe, que es lo que tiene que pasar.
    if total == [list(f) + [''] * (h.ancho - len(f)) for f in viejas]:
        _al_archivo(h, total)
        return 0
    # 🛑 LA QUE YA NO VIVE EN EL SHEET (`espejo_t1.SIN_SHEET`, 11/11/2026): sólo su archivo
    if h.nombre in _EJ.SIN_SHEET:
        if _EJ.al_escribir(h.nombre, h.cabecera, total) is None:
            raise RuntimeError('%s: no pude dejarla en datos/ (ver arriba): no la doy por escrita' % h.nombre)
        return len(viejas) - len(quedan)
    ult = chr(ord('A') + h.ancho - 1)
    hasta = h.fila_datos + len(total) - 1
    if total:
        # la grilla sólo se pregunta si la tabla CRECE: si entra lo que
        # había, entra lo de ahora. Una lectura menos por hoja y corrida.
        sid, filas_grilla = (_grilla(h) if len(total) > len(viejas)
                             else (None, hasta))
        if hasta > filas_grilla and sid is not None:
            _pedir('POST', ':batchUpdate', json={'requests': [{'appendDimension': {
                'sheetId': sid, 'dimension': 'ROWS',
                'length': hasta - filas_grilla + 50}}]})
        _pedir('PUT', '/values/%s?valueInputOption=RAW' % requests.utils.quote(
            '%s!A%d:%s%d' % (h.nombre, h.fila_datos, ult, hasta)),
            json={'values': total})
    if len(viejas) > len(total):
        _pedir('POST', '/values/%s:clear' % requests.utils.quote(
            '%s!A%d:%s%d' % (h.nombre, hasta + 1, ult,
                             h.fila_datos + len(viejas) - 1)))
    _al_archivo(h, total)
    return len(viejas) - len(quedan)


def _al_archivo(h, total):
    """🗄️ La tabla que quedó en el Sheet, también en `datos/` (etapa 1 de sacar el Sheet: `sheet/espejo_t1.py`).
    Va DESPUÉS de escribir: si el Sheet falla, levanta antes y el archivo no queda adelantado. Nunca levanta."""
    try:
        import espejo_t1
        espejo_t1.al_escribir(h.nombre, h.cabecera, total)
    except Exception as e:                                 # noqa: BLE001
        print('   ⚠️ %s no quedó en datos/ (%s): lo copia el paso 2g' % (h.nombre, str(e)[:80]))


def renombrar(num, viejo, nuevo, cc='', dry=True):
    """«viejo» pasa a ser «nuevo» en las filas de UN evento, en `Resultados` y `1v1`. `{hoja: celdas cambiadas}`.

    🔑 Dlx, 13/10/2026, a los reportes de la página (*«Sí, todas»*): «Agus» de la #464 era AGUSTÍN51K. La regla
    queda en `datos/decisiones.json` (`quien`) y el lector la aplica cada vez que relee esa llave, pero el ciclo relee
    sólo los últimos 25 mensajes de cada canal: un evento de hace una semana ya no vuelve a pasar por el lector, y
    sus filas se corrigen acá. Es un cambio de NOMBRE, no de resultado: los puestos y los puntos son los mismos.

    ⚠️ EN SU LUGAR, no con `reescribir()`: ése deja el evento al final de la tabla, y `rankings.py` lee la racha en
    el orden de las filas.
    ⚠️ Si el evento ya tiene a «nuevo» en `Resultados`, no se toca nada (`ValueError`): serían dos personas en una.
    ⚠️ Idempotente: con el nombre ya cambiado, cambia 0 celdas y no escribe.
    """
    return renombrar_varios([(num, viejo, nuevo, cc)], dry=dry)


def renombrar_varios(cambios, dry=True):
    """`renombrar()` de varios a la vez, `[(num, viejo, nuevo, cc)]`: UNA lectura y a lo sumo UNA escritura por hoja.

    🔁 Lo usa también `bot/reportes.reafirmar()`, que en cada corrida vuelve a aplicar las reglas `quien` sobre lo ya
    escrito: una corrida del ciclo que salió con el código de antes de la regla (la gemela que espera en la cola) la
    pisa al releer la llave, y esto la vuelve a poner (13/10/2026, la #423, la #429 y la #464 a las 7:52 PM). Un cambio
    que choca —el evento ya tiene a los dos— se saltea y se dice, sin frenar los otros."""
    import requests
    import ajustes_mano as _AJ
    from comun.claves import clave
    cs = []
    for num, viejo, nuevo, cc in cambios:
        kv, kn = clave(viejo), clave(nuevo)
        if not kv or not kn or kv == kn:
            raise ValueError('nombres vacíos o iguales: «%s» → «%s»' % (viejo, nuevo))
        cs.append((str(num).strip(), kv, kn, nuevo, cc))
    planes, choques = [], []
    for hoja, cols in (('Resultados', (4,)), ('1v1', (4, 5, 6, 7))):
        import espejo_t1 as _EJ
        h = _EJ.hoja(hoja)
        filas = [list(f) + [''] * (h.ancho - len(f)) for f in _EJ.base_para_escribir(hoja, lambda: _filas_crudas(h))]
        n = 0
        for num, kv, kn, nuevo, cc in cs:
            del_ev = [f for f in filas if str(f[0]).strip() == num]
            # ✋ un ajuste a mano (`sheet/ajustes_mano.py`) no es una persona más en el evento: no choca, se renombra con ella
            _jug = [f for f in del_ev if not _AJ.es_ajuste(f)]
            if hoja == 'Resultados' and any(clave(f[4]) == kn for f in _jug) and any(clave(f[4]) == kv for f in _jug):
                choques.append('el #%s ya tiene a «%s» y a «%s»: no los junto' % (num, nuevo, kv))
                continue
            for f in del_ev:
                for c in cols:
                    if clave(f[c]) == kv:
                        f[c] = nuevo
                        n += 1
                        if hoja == 'Resultados':
                            f[5] = cc or ''
        planes.append((h, filas, n))
    if choques and len(cs) == 1:
        raise ValueError(choques[0])
    for c in choques:
        print('      ⚠️ %s' % c)
    if not dry:
        for h, filas, n in planes:
            if not n:
                continue
            # 🛑 la que ya no vive en el Sheet: sólo su archivo (`espejo_t1.SIN_SHEET`)
            if h.nombre in _EJ.SIN_SHEET:
                if _EJ.al_escribir(h.nombre, h.cabecera, filas) is None:
                    raise RuntimeError('%s: no pude dejarla en datos/ (ver arriba)' % h.nombre)
                continue
            ult = chr(ord('A') + h.ancho - 1)
            _pedir('PUT', '/values/%s?valueInputOption=RAW' % requests.utils.quote(
                '%s!A%d:%s%d' % (h.nombre, h.fila_datos, ult, h.fila_datos + len(filas) - 1)),
                json={'values': filas})
            _al_archivo(h, filas)
    return {h.nombre: n for h, _f, n in planes}


def sin_adornos(llaves, dry=True):
    """🧹 LO QUE YA SE ESCRIBIÓ CON UN «NOMBRE» QUE NO ERA NADIE, ARREGLADO (Dlx, 17/11/2026: *«arregla las filas
    viejas del #576 y #636 y todas las demás»*). El lector ya no los toma (`equipos.no_es_persona()`, `limpiar()`), pero
    los eventos cargados antes no se pueden volver a leer (sus llaves ya no están entre los mensajes que se releen). En
    `Resultados`:
      · la fila de un integrante que no es nadie («}», «<:logocypherhood:…>») se va, y sus puntos vuelven a sus
        compañeros de ESE lado de la llave (los del mismo puesto): el #636 le pagaba 1.250 al logo de Cypherhood y
        1.250 a j.nibbana, que jugó solo y cobra 2.500;
      · «@j.nibbana» queda «j.nibbana» (es la misma clave: sólo cambia lo que se lee).
    Y lo mismo en `1v1` (la arroba). Idempotente: con todo limpio no escribe nada. `{hoja: celdas}`; `nums`: los
    eventos que cambiaron, para rehacer su tabla en la llave de la página."""
    import equipos as EQ
    import espejo_t1 as _EJ
    from comun.claves import clave
    out, nums = {}, set()
    for hoja, cols in (('Resultados', (4,)), ('1v1', (4, 5, 6, 7))):
        h = _EJ.hoja(hoja)
        filas = [list(f) + [''] * (h.ancho - len(f)) for f in _EJ.base_para_escribir(hoja, lambda: _filas_crudas(h))]
        n = 0
        fuera = set()
        if hoja == 'Resultados':
            for i, f in enumerate(filas):
                if not str(f[4]).strip() or not EQ.no_es_persona(f[4]):
                    continue
                num, txt = str(f[0]).strip(), str(f[4]).strip()
                L = (llaves or {}).get(num) or {}
                # el lado de la llave donde estaba, y quiénes eran personas ahí
                lado = next((x for R in L.get('rondas') or [] for b in R.get('b') or [] for x in b[0] or []
                             if txt in [p.strip() for p in re.split(r'[,+&]', str(x))]), '')
                ks = {clave(EQ.limpiar(p)) for p in re.split(r'[,+&]', lado) if p.strip() and not EQ.no_es_persona(p)}
                team = [j for j, g in enumerate(filas) if str(g[0]).strip() == num and j != i and g[6] == f[6]
                        and not EQ.no_es_persona(g[4]) and clave(g[4]) in ks]
                # ⚠️ sin sus compañeros (la llave no está, o el lado no se encuentra) NO se borra: sus puntos se perderían
                # con la fila. Queda para mirarla a mano
                if not team and int(float(f[7] or 0)):
                    print('      ⚠️ #%s «%s» no es nadie, pero no encuentro con quién jugó: la dejo' % (num, txt))
                    continue
                if team:
                    tot = sum(int(float(filas[j][7] or 0)) for j in team) + int(float(f[7] or 0))
                    for j in team:
                        filas[j][7] = int(round(tot / float(len(team))))
                print('      🧹 #%s «%s» no es nadie: fuera%s' % (num, txt, (' · %s cobra %s' % (
                    ' y '.join(str(filas[j][4]) for j in team), filas[team[0]][7])) if team else ''))
                fuera.add(i)
                nums.add(num)
                n += 1 + len(team)
        # 👯 LA MISMA PERSONA DOS VECES EN UN EVENTO (17/11/2026): la #491 tenía «YIN-SON 🇺🇸» subcampeón (1.500) y
        # «YIN - SON 🇺🇸» cuartos (1.250), la misma clave escrita con y sin espacios, y cobraba las dos. Nadie juega dos
        # veces la misma llave: queda la fila que más paga y la otra se va. Era la única de la temporada
        # 🎤 Y POR EL ALIAS, no sólo por la clave (01/12/2026): «TheOg» es OG (`akas_a_mano.json`) y en el #571 y el #731
        # quedaban las dos filas, que `rankings.canon()` junta en una persona y SUMA (la #731: semifinal 1.750 como OG y
        # octavos 1.250 como «THE OG», que pierde la primera y sigue de refuerzo de Colesito). Medido sobre la T1 entera
        # con los alias de ese día: esos dos y ningún otro. Sin el mapa de alias, la clave sola, como antes
        if hoja == 'Resultados':
            try:
                import rankings as _RK
                _canon = _RK.canon
            except Exception:  # noqa: BLE001 — sin rankings se compara como antes
                _canon = lambda n: n  # noqa: E731
            mejor = {}
            import ajustes_mano as _AJ
            for i, f in enumerate(filas):
                # ✋ un ajuste a mano no cobra el evento otra vez: suma lo que se le debía (`sheet/ajustes_mano.py`)
                if i in fuera or not str(f[4]).strip() or _AJ.es_ajuste(f):
                    continue
                k = (str(f[0]).strip(), clave(_canon(str(f[4]).strip())) or clave(f[4]))
                if not k[1]:
                    continue
                if k in mejor:
                    j = mejor[k]
                    sale, queda = (i, j) if int(float(f[7] or 0)) <= int(float(filas[j][7] or 0)) else (j, i)
                    print('      🧹 #%s «%s» (%s) ya cobra como «%s» (%s): fuera' % (k[0], filas[sale][4], filas[sale][6],
                                                                              filas[queda][4], filas[queda][6]))
                    fuera.add(sale)
                    nums.add(k[0])
                    mejor[k] = queda
                    n += 1
                else:
                    mejor[k] = i
        for i, f in enumerate(filas):
            if i in fuera:
                continue
            for c in cols:
                s = str(f[c] or '')
                if s.strip().startswith('@') and EQ.limpiar(s) and EQ.limpiar(s) != s.strip():
                    print('      🧹 #%s «%s» → «%s»' % (str(f[0]).strip(), s.strip(), EQ.limpiar(s)))
                    f[c] = EQ.limpiar(s)
                    n += 1
                    if hoja == 'Resultados':
                        nums.add(str(f[0]).strip())
        filas = [f for i, f in enumerate(filas) if i not in fuera]
        out[hoja] = n
        if n and not dry:
            if h.nombre not in _EJ.SIN_SHEET:
                raise RuntimeError('%s todavía vive en el Sheet: esto escribe sólo el archivo' % h.nombre)
            if _EJ.al_escribir(h.nombre, h.cabecera, filas) is None:
                raise RuntimeError('%s: no pude dejarla en datos/ (ver arriba)' % h.nombre)
        if hoja == 'Resultados':
            out['_filas'] = filas
    return out, nums


def guardar_varios(evs, dry=True):
    """Escribe varios eventos en las dos hojas. `{num: (resultados, duelos)}`.

    Idempotente por `num`: reescribir un evento reemplaza sus filas.
    """
    paises, clave = _pais_de()
    res, uno, cuentas = [], [], {}
    for ev in evs:
        for c in ('num', 'fecha', 'servidor'):
            if c not in ev:
                raise ValueError('al evento le falta %r' % c)
        r, u = _filas_res(ev, paises, clave), _filas_uno(ev)
        res += r
        uno += u
        cuentas[ev['num']] = (len(r), len(u))

    import espejo_t1 as _EJ
    hr, hu = _EJ.hoja('Resultados'), _EJ.hoja('1v1')
    for h, cols in ((hr, COLS_RES), (hu, COLS_UNO)):
        if h.cabecera[:len(cols)] != cols:
            raise RuntimeError(
                '%s no tiene las columnas esperadas.\n  hoja: %s\n  '
                'esperaba: %s' % (h.nombre, h.cabecera, cols))

    if dry:
        for ev in evs:
            n1, n2 = cuentas[ev['num']]
            print('   [dry] #%s %s %s → %d resultado(s) y %d duelo(s)'
                  % (ev['num'], ev['servidor'], ev['fecha'], n1, n2))
        sin_pais = [r[4] for r in res if not r[5]]
        if sin_pais:
            print('         ⚠️ %d sin país en el padrón: %s'
                  % (len(sin_pais), ', '.join(sin_pais[:6])))
        return {n: (0, 0) for n in cuentas}

    nums = [ev['num'] for ev in evs]
    borradas = reescribir(hr, nums, res) + reescribir(hu, nums, uno)
    if borradas:
        print('   (reescribiendo: saqué %d fila(s) viejas de %d evento(s))'
              % (borradas, len(evs)))
    return cuentas


def guardar(ev, dry=True):
    """Escribe un evento. Ver `guardar_varios()`, que es lo que hay que usar."""
    return guardar_varios([ev], dry=dry)[ev['num']]


def estado():
    for n in ('Resultados', '1v1'):
        h = Hoja(n)
        fs = h.filas()
        evs = sorted({str(f[0]).strip() for f in fs if f and str(f[0]).strip()})
        print('   %-12s %4d filas · %d evento(s)%s'
              % (n, len(fs), len(evs),
                 '  (#%s … #%s)' % (evs[0], evs[-1]) if evs else ''))


def main():
    print('\n══ EL REGISTRO CRUDO ══\n')
    estado()
    if '--probar' not in sys.argv:
        print('')
        return 0
    print('\n   un evento de prueba, en simulacro:')
    guardar({
        'num': 9999, 'fecha': '20/09', 'servidor': 'DRA', 'escala': '16+',
        'resultados': [
            {'rapero': 'Konan', 'posicion': 'Campeón', 'puntos': 10000},
            {'rapero': 'Axinu', 'posicion': 'Subcampeón', 'puntos': 7500},
            {'rapero': 'NoExisteNadie', 'posicion': 'Cuartos', 'puntos': 2500},
        ],
        'duelos': [
            {'ronda': 'Final', 'a': 'Konan', 'b': 'Axinu', 'ganador': 'Konan'},
            {'ronda': 'SF', 'a': 'Konan, Bloody', 'b': 'Val', 'ganador': 'Val'},
        ],
    }, dry=True)
    print('\n   ⚠️ el duelo con coma es un EQUIPO y queda afuera a propósito:')
    print('      mezclarlo con los 1v1 ensucia el win rate de las tarjetas.')
    print('')
    return 0


if __name__ == '__main__':
    sys.exit(main())
