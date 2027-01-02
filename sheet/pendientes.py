# -*- coding: utf-8 -*-
"""LA COLA DE LO QUE UNA PERSONA TIENE QUE MIRAR. El unico paso no automatico.

    from sheet.pendientes import anotar
    anotar('Nombre desconocido', 'evento #349', 'Konnan', 'Konan')

    python sheet/pendientes.py            que hay pendiente
    python sheet/pendientes.py --probar   anota y borra uno de prueba

🔴 EL PIPELINE NO SE FRENA: DEJA LA DUDA ACA Y SIGUE.

Dlx, 20/09/2026: *«todo deberia ser automatico… lo pendiente esa hoja
seria lo unico semi automatico, pero ahi son casos extremos donde
requieres que un usuario chequee»*.

La hoja ya existia con la forma exacta que hace falta —`# · Tipo ·
Origen · Detalle · Posible match · Estado · Resolucion · Resuelto por`—
y su lista de tipos **ya tenia** `Nombre desconocido`, que es
literalmente el caso del nombre mal tipeado. O sea que la convencion
estaba acordada antes de que yo escribiera nada.

⚠️ **Y YO HABIA HECHO LO CONTRARIO.** `procesar_entrada.py` FRENABA la
corrida cuando un nombre no estaba en el padron. Frenar es correcto en
un flujo manual —alguien esta mirando la consola— y es **exactamente lo
que no sirve** cuando el que corre es un job: un evento entero se queda
sin cargar por una letra, y el error vive en un log que nadie lee.

LO QUE ESTA COLA HACE POSIBLE
------------------------------
Que el pipeline **siempre termine**. Lo que se pudo resolver entra; lo
que no, queda con su `Posible match` sugerido para que alguien decida en
cinco segundos. Es la diferencia entre «el evento no se cargo» y «el
evento se cargo y hay un nombre para confirmar».

⚠️ **ES IDEMPOTENTE POR (tipo, detalle).** El mismo job puede correr dos
veces —reintento de Actions, el mismo evento reprocesado— y la cola no
puede llenarse de la misma duda repetida: una cola con la misma fila
veinte veces se deja de leer, y entonces deja de existir.

🔁 Salvo un «Nombre desconocido» cuya pregunta se cerró por UN evento
—R21, o porque no estaba en `Resultados`— y que vuelve: ése se abre para
el evento que llega (`nombre_que_vuelve()`, 19/11/2026). Sigue habiendo
una sola fila abierta por nombre, y el mismo evento no se repite.

⚠️ **SOLO SE ESCRIBEN LAS COLUMNAS A:H.** A la derecha, en la J, viven
el panel `📊 Estado` y las `📖 Instrucciones` de la hoja. `Hoja.ancho`
da 10 porque cuenta hasta ahi, y escribir 10 columnas **pisa el panel** —
que es exactamente como se perdieron las `📖 Instrucciones` de `Config`
el 20/09/2026.
"""
import io
import json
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

import requests                                          # noqa: E402

from escribir import Hoja, token, API, id_operativo, _pedir   # noqa: E402

HOJA = 'Pendientes'
# A:H. La I esta vacia y la J es el panel de la hoja. Ver el docstring.
COLS = ['#', 'Tipo', 'Origen', 'Detalle', 'Posible match', 'Estado',
        'Resolución', 'Resuelto por']
ANCHO = len(COLS)
ULTIMA = chr(ord('A') + ANCHO - 1)          # 'H'

# Los tipos que se escriben en la cola. Eran los cinco de una columna
# `📋 Tipos` que la hoja ya no tiene —hoy es técnica y se contesta desde
# «✅ Decidir»—, y `registrar_ids.py` escribía además `alta`, `conflicto` y
# `ambiguo`: cada corrida avisaba «tipo 'alta' no está en la hoja» (5 de 8
# corridas del 25/09/2026, en la lectura de los logs) y la fila entraba
# igual. ⚠️ Son los de `decidir.GRUPO`, que dice cómo se pregunta cada uno:
# el self-check los compara.
TIPOS = ('Nombre desconocido', 'Alias posible', 'Evento dudoso',
         'Bracket incompleto', 'MW pendiente', 'Llave sin resolver',
         'Batalla sin ganador', 'Vidas cargado', 'alta', 'conflicto', 'ambiguo',
         'Reporte', 'Evento duplicado', 'Liga terminada', 'Dos llaves',
         'Segunda lectura', 'Tabla de liga')


def _segunda():
    """`bot/segunda_lectura.py`: la prueba de la IA. Se importa recién cuando hay una pregunta suya."""
    b = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'bot')
    if b not in sys.path:
        sys.path.append(b)
    import segunda_lectura
    return segunda_lectura


def _es_equipo_con_nombre(detalle):
    """¿`detalle` es un equipo que una llave nombra con UN nombre? Lo dice el
    lector en `datos/equipos_llaves.json` (`llaves_a_entrada.marcar_equipos()`)."""
    import unicodedata

    def _n(s):
        s = re.sub(r'\([^)]*\)', '', unicodedata.normalize('NFKD', str(s or '')))
        return ''.join(c for c in s if c.isalnum()).lower()
    try:
        with io.open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                                  'datos', 'equipos_llaves.json'), encoding='utf-8') as f:
            eqs = (json.load(f) or {}).get('equipos') or []
    except (OSError, ValueError):
        return False
    k = _n(detalle)
    return bool(k) and any(_n(e.get('equipo')) == k for e in eqs)


def _did(detalle):
    """El Discord ID de una fila de identidad («nombre = 1234…»), o `''`."""
    d = str(detalle).split(' = ')[-1].strip() if ' = ' in str(detalle) else ''
    return d if d.isdigit() else ''


def _hoja():
    return Hoja(HOJA)


def _filas(h):
    """Las filas de la TABLA (A:H), sin el panel de la derecha.

    🔴 UN 429 ERA «LA COLA ESTÁ VACÍA». Esto hacía `requests.get(…)
    .json().get('values', [])` sin mirar el código: con la cuota agotada
    la respuesta es un `{"error": …}`, no trae `values`, y la cola
    parecía vacía — así que `anotar()` no encontraba la duda y **la
    escribía otra vez**. Un error convertido en un dato plausible.

    ⚠️ Ahora pasa por `escribir._pedir()`, que reintenta el 429 y el 5xx
    y levanta todo lo demás. Una lectura que falla falla.
    """
    return [f for _n, f in _filas_con_n(h)]


def _filas_con_n(h):
    """`[(fila del Sheet, valores)]` de la tabla, sin las vacías.

    🔴 EL NÚMERO DE FILA SE GUARDA, NO SE RECALCULA. `barrer()` hacía
    `h.fila_datos + i` sobre la lista YA FILTRADA: con una fila vacía en
    el medio, todo lo que venía después se corría uno y el ciclo marcaba
    `Resuelto` la duda de al lado. No se veía porque la tabla todavía no
    tiene huecos — el día que alguien borre una fila a mano, sí.
    """
    d = _pedir('GET', '/values/%s' % requests.utils.quote(
        '%s!A%d:%s' % (HOJA, h.fila_datos, ULTIMA))).get('values', [])
    return [(h.fila_datos + i, f) for i, f in enumerate(d)
            if any(str(c).strip() for c in f)]


def leer():
    """[{col: valor}] de lo que hay en la cola."""
    h = _hoja()
    out = []
    for f in _filas(h):
        f = list(f) + [''] * ANCHO
        out.append({c: str(f[i]).strip() for i, c in enumerate(COLS)})
    return out


def anotar(tipo, origen, detalle, match='', dry=False):
    """Pone una duda en la cola. Devuelve True si la agrego.

    ⚠️ No levanta si el tipo no esta en `TIPOS`: avisa y lo anota igual.
    Perder la duda es peor que tener un tipo raro, y el pipeline que
    llama a esto **no se puede caer por esto** — es lo contrario de para
    lo que existe.

    ⚠️ PARA VARIAS DUDAS, `anotar_varios()`: esta lee la cola entera en
    cada llamada.
    """
    return anotar_varios([(tipo, origen, detalle, match)], dry=dry) == 1


def _num_de(origen):
    """El número de evento de un Origen («evento #587»), o `''`."""
    m = re.match(r'evento\s*#\s*(\d+)', str(origen or '').strip(), re.I)
    return m.group(1) if m else ''


def _cierre_de_nombre(f):
    """🔁 Por qué se cerró una fila de «Nombre desconocido» (valores A:H), para saber si el nombre vuelve a preguntarse
    cuando reaparece (`nombre_que_vuelve()`):

      · `'evento'`   algo de ESE evento y nada más: la contestó R21 —«Es X (en este evento)», `decidir.r21()`—, o R1 la
                     cerró porque el evento ya no existe —«Ya no hace falta — el #605 ya no está en Eventos Procesados»—;
      · `'ausente'`  la cerró el ciclo porque el nombre no estaba en `Resultados` —«ya no está en ningún resultado», «ya
                     no está en su evento» (`decidir.cierres_solos()`)—: no dice quién es, dice que en ese momento no
                     había a quién preguntarle. Es lo único que vuelve a abrirse EN SU MISMO EVENTO;
      · `'copia'`    «repetida de la fila N»: la decisión es la de la otra fila;
      · `''`         una decisión sobre el NOMBRE —nuevo, troll, alias de X, una cuenta, «el nombre ya resuelve»…—, o lo
                     que contestó una persona: vale en todos los eventos y no se vuelve a preguntar.

    ⚠️ SÓLO LO QUE CERRÓ «EL CICLO», como en `reabrir_batallas()`: lo que contestó Dlx no lo reabre nadie. ⚠️ Y el
    evento que R1 dio por sacado no se reabre en su mismo evento aunque quede algo suyo en `Resultados`: R1 la volvería a
    cerrar en la corrida siguiente, y así cada hora."""
    r, por = str(f[6]).strip(), str(f[7]).strip()
    if r.startswith('repetida de la fila'):
        return 'copia'
    # 🤖 y lo que contestó la IA (`decidir.POR_IA`): «Es X (en este evento)» vale sólo en ése
    if not por.startswith(('el ciclo', 'la IA (')):
        return ''
    rl = r.lower()
    if '(en este evento)' in rl.split(' — ')[0]:
        return 'evento'
    sin = rl[len('ya no hace falta — '):] if rl.startswith('ya no hace falta — ') else rl
    if sin.startswith(('ya no está en ningún resultado', 'ya no está en su evento')):
        return 'ausente'
    if rl.startswith('ya no hace falta'):
        return 'evento'
    return ''


def nombre_que_vuelve(filas, n):
    """🔁 «Nombre desconocido» del evento `n` cuando la cola YA TIENE filas con ese nombre: `('nueva', None)` abre una
    fila para ese evento, `('reabrir', fila)` vuelve a abrir la de ese mismo evento y `(None, None)` no hace nada. Pura.
    `filas`: `[(fila, valores A:H)]` con el mismo detalle.

    🔴 UN NOMBRE VOLVÍA DESPUÉS DE CERRADA SU PREGUNTA Y NADIE LO MIRABA (auditoría de los lectores, 19/11/2026). La cola
    no repite (tipo, detalle), tampoco lo resuelto, así que el evento siguiente del mismo nombre no se anotaba:
      · «dyzzcord🇨🇱» lo contestó R21 como Dyzz EN EL #574, y en el #587 (FFA, 07/11) siguió cobrando aparte: 2.500;
      · «LARRIX🇦🇷» lo contestó R21 como Terry en el #619 (LKR, 05/11), y el #620 —el mismo día, el mismo lote— quedó
        aparte, otros 2.500;
      · «Dm🇵🇪» lo contestó R21 como Dominick en el #415, y en el #428 (DDF, 27/09) sigue aparte: 2.000;
      · ocho que el ciclo cerró «ya no está en ningún resultado» volvieron a estar: Akutagawa #425, VEPG #462, BLUE BURKA
        #497, LUIS 🇦🇷 #504, LEITAN y Lamborguini #571 en su mismo evento, y Respawm (#599) y Dominic 🇲🇽 (#652) en otro.
    Lo que se abre, sólo con lo que no dice quién es el nombre (`_cierre_de_nombre()`):
      · un evento NUEVO, si todas las filas se cerraron por un evento (R21, R1) o por ausencia: una fila para ese evento,
        y R21 —que contesta preguntas de UN evento— vuelve a mirar la inscripción de ESE (la cuenta de Filozico también se
        anotó «larrix» en LKR, el 10 y el 11/11: copiar la respuesta de un evento a otro podía darle los puntos a otro);
      · el MISMO evento, si su fila se cerró por ausencia: ya no es cierto, el nombre está otra vez en `Resultados`.
    ⚠️ Lo que se cerró con «nuevo», «troll», «alias de X» o cualquier otra decisión sobre el nombre, no: vale en todos los
    eventos. ⚠️ Y CON UNA FILA ABIERTA, NADA: la cola tiene UNA pregunta abierta por nombre —✅ Decidir cierra la segunda
    como «repetida» (`decidir._abiertas_de_pendientes()`)—, y lo que conteste Dlx es del nombre, no de un evento. El
    evento siguiente se abre cuando ésa se cierre (`los_que_volvieron()` lo vuelve a mandar en cada barrida). La misma
    persona escrita de otra manera es otro detalle: la junta `decidir.armar()`, como siempre («Dm🇵🇪» del #428 entra en la
    pregunta abierta de «DM🇵🇪», #433).

    ⚠️ DOS CASOS CONOCIDOS DE ESA JUNTA (revisión del frente, 20/11/2026), los dos por lo mismo: la pregunta de ✅ Decidir
    lleva el id de la PRIMERA fila de sus grafías.
      · reabrir una fila que está MÁS ARRIBA que una abierta de otra grafía le cambiaría el id a esa pregunta, y una
        respuesta guardada con el de antes no la encontraría: `anotar_varios()` abre entonces una fila nueva al final;
      · una fila nueva que entra en una pregunta abierta de UN evento la deja con dos, y R21 —que contesta las de un
        evento— ya no la contesta: la contesta Dlx, que es lo seguro (la cuenta de una inscripción vale para su noche).
    Al 20/11 no pasa ninguna: en el `armar()` de hoy sólo cambia DM🇵🇪 (#433), que suma la fila del #428 y conserva su
    id, y R21 no contesta nada en el #415, el #428 ni el #433."""
    fs = [(fn, [str(x).strip() for x in list(f) + [''] * ANCHO]) for fn, f in filas]
    if not fs or any(f[5].lower() in ('', 'pendiente') for _fn, f in fs):
        return None, None
    cl = [(fn, _num_de(f[2]), _cierre_de_nombre(f)) for fn, f in fs]
    if any(c == '' for _fn, _m, c in cl) or all(c == 'copia' for _fn, _m, c in cl):
        return None, None
    n = str(n)
    if any(m == n for _fn, m, _c in cl):
        # el mismo evento: sólo si su última fila (que no sea una copia) se cerró por ausencia
        suyas = [(fn, c) for fn, m, c in cl if m == n and c != 'copia']
        return ('reabrir', suyas[-1][0]) if suyas and suyas[-1][1] == 'ausente' else (None, None)
    return 'nueva', None


def _grupo_de_nombre(det):
    """La clave con la que ✅ Decidir junta las grafías de un «Nombre desconocido» en una pregunta (`decidir.armar()`: el
    nombre sin adornos y sus banderas), o `None` (un fragmento de equipo no se junta). Ver `anotar_varios()`."""
    try:
        import decidir as _D
        if _D.es_fragmento(det):
            return None
        return (_D.norm(_D._sin_bandera(det)), ''.join(sorted(_D._BANDERA.findall(det))))
    except Exception:                                    # noqa: BLE001
        return None


def anotar_varios(dudas, dry=False, sin_fila=frozenset()):
    """Pone varias dudas en la cola con UNA lectura y UN pedido. Cuántas.

    🔴 UNA LECTURA POR DUDA AGOTABA LA CUOTA. Medido el 24/09/2026 en el
    ciclo de las 9:22 AM ET: 33 nombres desconocidos eran 33 `anotar()`,
    y cada uno leía la cabecera y la cola —unas 66 lecturas contra una
    cuota de 60 por minuto—. El reintento esperaba hasta 87 s por duda y
    **una se perdió igual** («no pude anotarlo … 429»). La cola existe
    para que nada se pierda, y la forma de escribir en ella perdía.

    `dudas` es `[(tipo, origen, detalle, match), …]`. Se descartan las
    que ya están en la hoja y las repetidas dentro del mismo lote.

    🔁 SALVO EL NOMBRE QUE VUELVE (19/11/2026): un «Nombre desconocido» que
    ya está en la hoja, cerrado por un evento (R21) o porque no estaba en
    `Resultados`, se abre para el evento que llega. Ver `nombre_que_vuelve()`.

    ♻️ `sin_fila`: `{(evento, nombre)}` que no cobran nada en ese evento, y por eso
    no van a `Resultados`. Una cerrada por ausencia NO se reabre por ellos
    (02/01/2027): «CHSE» le ganó a Chop en cuartos del #578 y la llave sigue con
    «Chase». Quien gana no cobra en esa ronda, así que «CHSE» nunca tiene fila; el
    cargador lo mandaba en cada ciclo, acá se reabría y `decidir.cierres_solos()`
    lo cerraba en la misma corrida. Cinco nombres, 562 vueltas cada uno.
    """
    # 🔁 `mismos`: TODAS las filas de cada nombre del lote, no sólo la primera: el #619 y el #620 de LKR llegaron juntos
    # con «LARRIX🇦🇷», y si la del #619 ya está cerrada por R21, la que tiene que abrirse es la del #620
    nuevas, vistas, mismos = [], set(), {}
    for tipo, origen, detalle, match in dudas:
        if tipo not in TIPOS:
            print('   ⚠️ tipo %r no está en la hoja (%s)'
                  % (tipo, ', '.join(TIPOS)))
        # ⚠️ SE COMPARA LO MISMO QUE SE ESCRIBE. Antes el lado de la hoja
        # iba con `.strip()` y el `detalle` recien llegado no, asi que un
        # nombre con un espacio de mas nunca coincidia consigo mismo y
        # entraba otra vez en cada corrida. Una cola con la misma duda
        # veinte veces se deja de leer, y entonces deja de existir.
        detalle = str(detalle).strip()
        # 🔴 EL ALTA ES DE UNA CUENTA, NO DE UN NOMBRE. Quien usa /card con
        # un apodo y después con otro entraba dos veces: el 25/09/2026 el ID
        # 554330098812059679 quedó en dos filas con dos nombres (10:55 y
        # 11:23 AM) y a las 11:53 entró solo a la Lista con un tercero.
        clave = (tipo, _did(detalle) or detalle) if tipo == 'alta' else (tipo, detalle)
        fila = ['', tipo, str(origen).strip(), detalle, str(match).strip(), 'Pendiente', '', '']
        if tipo == 'Nombre desconocido':
            mismos.setdefault(detalle, []).append(fila)
        if clave in vistas:
            continue
        vistas.add(clave)
        nuevas.append(fila)
    if not nuevas:
        return 0
    h = _hoja()
    con_n = _filas_con_n(h)
    hay = [f for _n, f in con_n]
    ya = {(str((list(f) + [''] * ANCHO)[1]).strip(),
           str((list(f) + [''] * ANCHO)[3]).strip()) for f in hay}
    # y un alta con ese ID que siga abierta, con el nombre que sea
    altas = {_did((list(f) + [''] * ANCHO)[3]) for f in hay
             if str((list(f) + [''] * ANCHO)[1]).strip() == 'alta'
             and str((list(f) + [''] * ANCHO)[5]).strip().lower() in ('', 'pendiente')}
    altas.discard('')
    # ↩️ LA BATALLA QUE VUELVE A LA LISTA SIN GANADOR, Y QUE EL CICLO HABÍA DADO POR RESUELTA (19/11/2026): no se repite
    # —la cola no duplica—, se reabre la que ya estaba. El #630 ELITE FESTIVAL (ACAD, 13/11) faltó de la lista en una
    # sola corrida, se cerró «la llave ya dice quién ganó», volvió a los 34 minutos y siguió cerrada. Las reglas, en
    # `reabrir_batallas()`: sólo lo que cerró el ciclo con esa razón y hoy no tiene prueba de que se resolvió
    # ⚠️ La lista del lector se relee: la escribe `llaves_a_entrada.py` justo antes de llamar acá. Y EN TRY: lo nuevo
    # de abajo se anota aunque esto falle
    _SG.pop('lista', None)
    try:
        reab = reabrir_batallas(con_n, _deshechas_filas(),
                                solo={f[3] for f in nuevas if f[1] == 'Batalla sin ganador' and (f[1], f[3]) in ya})
        if reab:
            match_de = {f[3]: f[4] for f in nuevas}
            for n, det, por in reab:
                print('   ↩️ %sse reabre f%d «%s»: %s' % ('[dry] ' if dry else '', n, det[:70], por))
            if not dry:
                _pedir('POST', '/values:batchUpdate', json={'valueInputOption': 'RAW', 'data': [
                    {'range': '%s!E%d:H%d' % (HOJA, n, n), 'values': [[match_de.get(det, ''), 'Pendiente', '', '']]}
                    for n, det, _por in reab]})
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude reabrir las batallas que volvieron sin ganador (%s)' % str(e)[:80])
    # 🔁 EL NOMBRE QUE VUELVE (auditoría de los lectores, 19/11/2026): ver `nombre_que_vuelve()`. De cada nombre que ya
    # está en la hoja, el evento del lote que lo reabre —primero el de su misma fila, que no agrega nada a la cola—, o si
    # no, el primero nuevo. ⚠️ EN TRY, como las batallas: si esto falla, el resto se anota igual que antes
    elegida, reab_n = {}, []
    try:
        por_det, abierta_g = {}, {}
        for fn, f in con_n:
            f = [str(x).strip() for x in list(f) + [''] * ANCHO]
            if f[1] == 'Nombre desconocido' and f[3] in mismos:
                por_det.setdefault(f[3], []).append((fn, f))
            # la fila abierta más arriba de cada grafía (`_grupo_de_nombre()`), para no cambiarle el id a su pregunta
            if f[1] == 'Nombre desconocido' and f[5].lower() in ('', 'pendiente'):
                gk = _grupo_de_nombre(f[3])
                if gk and (gk not in abierta_g or fn < abierta_g[gk]):
                    abierta_g[gk] = fn
        for det, cands in mismos.items():
            if ('Nombre desconocido', det) not in ya:
                continue
            hay_ = [(nombre_que_vuelve(por_det.get(det, []), _num_de(c[2])), c) for c in cands]
            # ♻️ «volvió» es que está en `Resultados`, lo mismo que mira el cierre: sin fila ahí, no volvió (`sin_fila`)
            hay_ = [a for a in hay_ if not (a[0][0] == 'reabrir' and (str(_num_de(a[1][2])), det) in sin_fila)]
            x = (next((a for a in hay_ if a[0][0] == 'reabrir'), None)
                 or next((a for a in hay_ if a[0][0] == 'nueva'), None))
            if not x:
                continue
            (que, fila), c = x
            # 🔢 SI LA QUE SE REABRE QUEDA ARRIBA DE UNA ABIERTA DE OTRA GRAFÍA, VA UNA FILA NUEVA AL FINAL (revisión del
            # frente, 20/11/2026): ✅ Decidir junta las grafías de una persona en una pregunta (`decidir.armar()`) y le da
            # el id de la PRIMERA fila en el orden de la hoja. Reabrir una fila más arriba le cambiaba el id a la pregunta
            # abierta, y una respuesta de Dlx guardada con el id de antes —en el Dashboard o en ✅ Decidir— dejaba de
            # encontrarla. Al final, la abierta sigue siendo la primera
            gk = _grupo_de_nombre(det)
            if que == 'reabrir' and gk in abierta_g and abierta_g[gk] > fila:
                que = 'nueva'
            if que == 'reabrir':
                reab_n.append((fila, det, c[2]))
            else:
                elegida[det] = c
        for fila, det, org in reab_n:
            print('   🔁 %sse reabre f%d «%s»: el nombre volvió a %s' % ('[dry] ' if dry else '', fila, det[:60], org))
        for det, c in elegida.items():
            print('   🔁 %s«%s» vuelve en el %s: fila nueva para ese evento' % ('[dry] ' if dry else '', det[:60],
                                                                              c[2].replace('evento ', '')))
        if reab_n and not dry:
            _pedir('POST', '/values:batchUpdate', json={'valueInputOption': 'RAW', 'data': [
                {'range': '%s!F%d:H%d' % (HOJA, fila, fila), 'values': [['Pendiente', '', '']]}
                for fila, _d, _o in reab_n]})
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude revisar los nombres que volvieron (%s)' % str(e)[:80])
        elegida = {}
    nuevas = [elegida[f[3]] if f[1] == 'Nombre desconocido' and f[3] in elegida else f for f in nuevas
              if (f[1] == 'Nombre desconocido' and f[3] in elegida)
              or ((f[1], f[3]) not in ya and not (f[1] == 'alta' and _did(f[3]) in altas))]
    if dry:
        for f in nuevas:
            print('   [dry] %s · %s · %s' % (f[1], f[2], f[3]))
        return len(nuevas)
    if nuevas:
        # ⚠️ NO INSERT_ROWS: insertar mete filas ENTERAS, y eso empujaba
        # para abajo todo lo que estaba a la derecha. Así se partió el panel
        # de instrucciones de esta hoja —pasos 1-3 en la fila 31 y 4-6 en la
        # 123—. Escribir en las filas vacías de abajo no mueve nada.
        #
        # 🔴 PERO «LAS DE ABAJO» LAS CALCULAMOS NOSOTROS, NO LA API. Era un
        # `append` sobre `Pendientes!A2` con `OVERWRITE`, y la API busca la
        # tabla empezando en esa celda: la columna A (`#`) está VACÍA en
        # todas las filas, así que no encontraba ninguna y escribía desde la
        # fila 2, PISANDO lo que había. Medido el 28/09/2026 en la corrida de
        # las 11:22 AM: el lector anotó las 11 «Batalla sin ganador» y
        # `procesar_entrada` las pisó siete segundos después con 35 nombres,
        # que de paso borraron las 7 preguntas de identidad de las filas
        # 27–33. Las de nombres volvían solas en la corrida siguiente, y por
        # eso nadie lo vio: se perdía justo lo que no se vuelve a generar.
        desde = (max(n for n, _f in con_n) + 1) if con_n else h.fila_datos
        _poner(desde, nuevas)
    return len(nuevas)


def reabrir_varios(dudas, dry=False):
    """🏆 Vuelve a abrir la pregunta de un «Bracket incompleto» cuyo campeón elegido ya no calza con la llave
    (`llaves_a_entrada.con_campeon()`: la llave creció o cambió). Cuántas.

    `anotar_varios()` no la repite —la cola no duplica (tipo, detalle), tampoco las resueltas— y el evento quedaba sin
    contar y sin preguntar (la revisión del 14/10/2026). ⚠️ SÓLO LA QUE SE CERRÓ CON «ganó X», la respuesta de Dlx que
    ya no calza; y el «Posible match» se cambia por el de ahora, que trae las batallas de esta llave. `dudas` es
    `[(tipo, origen, detalle, match)]`, como en `anotar_varios()`."""
    quiero = {(str(t).strip(), str(d).strip()): str(m).strip() for t, _o, d, m in dudas}
    if not quiero:
        return 0
    datos = []
    for n, f in _filas_con_n(_hoja()):
        f = [str(x).strip() for x in list(f) + [''] * ANCHO]
        if ((f[1], f[3]) in quiero and f[5].lower() == 'resuelto'
                and f[6].lower().startswith('ganó ') and 'campeón' in f[6]):
            datos.append({'range': '%s!E%d:H%d' % (HOJA, n, n),
                          'values': [[quiero[(f[1], f[3])], 'Pendiente', '', '']]})
    if dry:
        for x in datos:
            print('   [dry] se reabre %s' % x['range'])
        return len(datos)
    if datos:
        _pedir('POST', '/values:batchUpdate', json={'valueInputOption': 'RAW', 'data': datos})
    return len(datos)


def _deshechas_filas():
    """`{(fila, tipo)}` de lo que Dlx deshizo en el Dashboard («Lo que se resolvió solo» → Deshacer,
    `decidir.deshacer()`): `barrer()` no lo vuelve a cerrar. ⚠️ SÓLO LAS QUE DESHACER REABRIÓ DE VERDAD
    (`reabiertas`): las que no tocó —ya eran otra cosa— siguen como cualquiera. Sin el archivo, nada."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'decidir_solas.json'), encoding='utf-8') as f:
            d = json.load(f) or {}
    except (OSError, ValueError):
        return set()
    return {(int(n), str(x.get('tipo') or '')) for x in d.get('solas') or [] if x.get('deshecha')
            for n in x.get('reabiertas') or [] if str(n).isdigit()}


def _poner(desde, filas):
    """Escribe `filas` en A:H desde la fila `desde`. Si la grilla no alcanza,
    le agrega filas y vuelve a probar (un 400 «exceeds grid limits»)."""
    rng = '%s!A%d:%s%d' % (HOJA, desde, ULTIMA, desde + len(filas) - 1)
    try:
        _pedir('PUT', '/values/%s?valueInputOption=RAW' % requests.utils.quote(rng),
               json={'values': filas})
    except Exception as e:                               # noqa: BLE001
        if 'grid limits' not in str(e):
            raise
        props = _pedir('GET', '?fields=sheets.properties')
        sid = next(s_['properties']['sheetId'] for s_ in props.get('sheets') or []
                   if s_['properties']['title'] == HOJA)
        _pedir('POST', ':batchUpdate', json={'requests': [{'appendDimension': {
            'sheetId': sid, 'dimension': 'ROWS', 'length': len(filas) + 200}}]})
        _pedir('PUT', '/values/%s?valueInputOption=RAW' % requests.utils.quote(rng),
               json={'values': filas})


_CERRADOS = []


def _reportes_cerrados():
    """Los números de los reportes que Dlx decidió desde el Dashboard (`bot/reportes.cerrados()`), leídos una vez.
    Vacío si KV no contesta: entonces la fila sigue abierta, que es lo seguro."""
    if not _CERRADOS:
        try:
            bot = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'bot')
            if bot not in sys.path:
                sys.path.insert(0, bot)
            import reportes
            _CERRADOS.append(reportes.cerrados())
        except Exception:                                # noqa: BLE001
            _CERRADOS.append(set())
    return _CERRADOS[0]


#: ✅ cómo se cierra una «Batalla sin ganador» que el evento cargado ya tiene ganada. ⚠️ Hasta el 19/11/2026 era la
#: razón ENTERA de todas las que faltaban de la lista del lector, con prueba o sin ella: `reabrir_batallas()` busca
#: las que se cerraron así y su evento cargado sigue sin ganador
LLAVE_DICE = 'la llave ya dice quién ganó'
#: la ronda de una batalla de 5 vidas («5 vidas, batalla 3», `llaves_a_entrada.filas_vidas()`)
_ES_VIDAS = re.compile(r',\s*batalla\s+\d+\s*$', re.I)
#: el mensaje de la llave, del link que lleva la fila («… · https://discord.com/channels/<g>/<c>/<msg>»)
_MSG_LINK = re.compile(r'discord(?:app)?\.com/channels/\d+/\d+/(\d+)')
#: `{clave_batalla: {detalle}}` de las «Batalla sin ganador» abiertas: lo arma `barrer()` antes de mirar fila por fila
_ABIERTAS = {}
#: `{(sv, fecha): [(detalle, match)]}` de los «Bracket incompleto» abiertos, para `_su_propia_pregunta()`: también lo
#: arma `barrer()`
_BRACKETS = {}
#: lo que se lee una vez por corrida: `cargadas` (`datos/llaves_t1.json` y sus mensajes) y `lista` (la del lector)
_SG = {}


def _lista_sin_ganador():
    """El `set` de las batallas que el lector dejó sin ganador en ESTA corrida (`datos/batallas_sin_ganador.json`), o
    `None` si la lista no es de las últimas 3 horas o no está: una vieja cerraría preguntas que siguen abiertas."""
    if 'lista' not in _SG:
        try:
            import datetime
            with io.open(os.path.join(BASE, 'datos', 'batallas_sin_ganador.json'), encoding='utf-8') as f:
                d = json.load(f) or {}
            t = datetime.datetime.strptime(d.get('t', ''), '%Y-%m-%dT%H:%M:%SZ')
            # naive y en UTC, como `t`: `utcnow()` está deprecado desde 3.12
            ahora = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
            _SG['lista'] = set(d.get('batallas') or []) if (ahora - t).total_seconds() < 3 * 3600 else None
        except (OSError, ValueError, TypeError):
            _SG['lista'] = None
    return _SG['lista']


def _cargadas():
    """`({n: llave}, {msg_id: {n}})`: los eventos cargados de `datos/llaves_t1.json` y de qué mensajes salió cada uno
    (sus `links`). Una lectura por corrida; sin el archivo, nada (la fila se queda como está, que es lo seguro)."""
    if 'cargadas' not in _SG:
        try:
            with io.open(os.path.join(BASE, 'datos', 'llaves_t1.json'), encoding='utf-8') as f:
                ll = {str(k): v for k, v in (json.load(f) or {}).items() if isinstance(v, dict)}
        except (OSError, ValueError, AttributeError):
            ll = {}
        por_msg = {}
        for n, L in ll.items():
            for u in L.get('links') or []:
                m = _MSG_LINK.search(str(u))
                if m:
                    por_msg.setdefault(m.group(1), set()).add(n)
        _SG['cargadas'] = (ll, por_msg)
    return _SG['cargadas']


def lo_que_dice_la_cargada(detalle, match='', canon=None):
    """🔎 Qué dice el EVENTO CARGADO de la «Batalla sin ganador» `detalle`: `('ganador', n)`, `('sin ganador', n)` o
    `('', n o None)`. Es la prueba con la que `_resuelto_ya()` cierra y `reabrir_batallas()` reabre. `canon(nombre)` es
    el del ranking (`rankings.canon()`, el de siempre); el self-check pasa uno de mentira.

    ⚠️ EL EVENTO, POR EL MENSAJE DE LA LLAVE: el link que lleva la fila (`match`) contra los `links` de cada evento. Si
    ninguno lo tiene, por nombre, servidor y fecha, y sólo si es UNO y no es «(sin titulo)»: el 10/11 LKR tuvo cinco
    llaves sin título, y la batalla de una no prueba nada de otra.

    ⚠️ LA BATALLA, POR SUS LADOS COMO VENGAN: la que sigue sin ganador se guarda como se leyó («caliz 🇲🇽», #630) y la
    que tiene ganador, con el nombre del ranking («Richard» por «RICARD», #597). Se compara de las dos maneras —sin
    banderas ni tildes, y por `rankings.canon()`—, cada equipo integrante por integrante. Si el evento tiene la misma
    batalla dos veces (la copia del #415, «Erian vs CrisZJ» ganada y «erian 🇵🇦 vs CrisZJ🇵🇪» sin ganador), manda la
    ganada: es la copia que R4 ya sabe cerrar."""
    try:
        import decidir as _D
        x = _D.partes_batalla(detalle)
        if not x or len(x[4]) < 2:
            return '', None
        ev, sv, fe, ronda, lados = x
        ll, por_msg = _cargadas()
        m = _MSG_LINK.search(str(match or ''))
        ns = sorted(n for n in (por_msg.get(m.group(1)) or ()) if (ll.get(n) or {}).get('sv') == sv) if m else []
        if not ns:
            ns = [n for n, L in ll.items() if L.get('sv') == sv and L.get('fecha') == fe
                  and _D.norm(_D._limpio(L.get('nombre'))) == _D.norm(_D._limpio(ev))]
            if len(ns) != 1 or _D.norm(_D._limpio(ev)) == _D.norm('(sin titulo)'):
                return '', None
        if canon is None:
            try:
                import rankings as _RK
                canon = _RK.canon
            except Exception:                            # noqa: BLE001
                def canon(s):
                    return s

        def claves(lado, c):
            partes = [p for p in re.split(r'\s*[+,&]\s*', _D._sin_bandera(_D.lado_limpio(lado))) if p.strip()]
            return '+'.join(sorted(_D.norm(c(p.strip())) for p in partes)) or _D.clave_lado(lado)

        def igual(ls):
            if len(ls) != len(lados):
                return False
            return ({_D.clave_lado(a) for a in ls} == {_D.clave_lado(a) for a in lados}
                    or {claves(a, lambda s: s) for a in ls} == {claves(a, lambda s: s) for a in lados}
                    or {claves(a, canon) for a in ls} == {claves(a, canon) for a in lados})
        hay = {}
        for n in ns:
            for R in ll[n].get('rondas') or []:
                if _D.ronda_canon(R.get('r')) != _D.ronda_canon(ronda):
                    continue
                for b in R.get('b') or []:
                    if not b or not igual(list(b[0] or [])):
                        continue
                    nota = str(b[2] if len(b) > 2 else '').lower()
                    if 'sin ganador' in nota:
                        hay.setdefault('sin ganador', n)
                    elif len(b) > 1 and str(b[1] or '').strip() and 'nadie siguió' not in nota:
                        hay.setdefault('ganador', n)
        for que in ('ganador', 'sin ganador'):
            if que in hay:
                return que, hay[que]
        return '', ns[0]
    except Exception:                                    # noqa: BLE001
        return '', None


def no_cuenta_ya(detalle, match='', decisiones=None, cancelados=None, cargadas=None):
    """🚫 Por qué la «Batalla sin ganador» `detalle` ya no hace falta porque SU EVENTO NO CUENTA, o `''`. Es una prueba,
    como las de `lo_que_dice_la_cargada()`: lo dice un archivo, no que la batalla faltó de una lista.
      · Dlx dijo «no cuenta» de ese evento (`decidir.decision_evento()`): DENME MODERADOR LPM (URBF, 27/09), la llave de
        broma de «CAMPEÓN: MAMÁ ERIAN»;
      · se sacó (`sacar` de `datos/decisiones.json`, lo que lee `decidir.numeros_a_sacar()`) con ese nombre, servidor y
        fecha: COMPE CHILL (URBF, 12/10) es el #463, el pronóstico de Red Bull que se leyó como llave —el lector ya no
        lee esas imágenes (`escuchar.es_de_red_bull()`), así que sus 55 preguntas no vuelven nunca a la lista—.
        ⚠️ SÓLO SI NINGÚN EVENTO CARGADO SE LLAMA IGUAL ESE DÍA: el #534 se sacó por ser el #480 otra vez, y las
        batallas con esa clave son también las del #480, que sí cuenta;
      · su llave se borró o se canceló (`datos/cancelados.json`, el mensaje del link de la fila).
    ⚠️ NUNCA SI EL LINK DE LA FILA ES LA LLAVE DE UN EVENTO CARGADO: ése cuenta, se llame como se llame. «PRITTY FREE 3 ·
    FFA · 05/10» es «no cuenta» porque así se llamó el #417, la PRITTY FREE CLASIFICATORIA 3 (#412) cargada otra vez con
    el nombre cambiado; su «Zignos 🆚 six» lleva el link del #412, y lo que la cierra es que el #412 la tiene ganada.
    `decisiones`, `cancelados` y `cargadas` son para el self-check: sin ellos, los archivos de `datos/`."""
    try:
        import decidir as _D
        x = _D.partes_batalla(detalle)
        if not x:
            return ''
        ev, sv, fe = x[0], x[1], x[2]
        ll, por_msg = _cargadas() if cargadas is None else cargadas
        m = _MSG_LINK.search(str(match or ''))
        if m and any((ll.get(n) or {}).get('sv') == sv for n in por_msg.get(m.group(1)) or ()):
            return ''
        dec = _D._decisiones() if decisiones is None else decisiones
        if decisiones is None:
            de = _D.decision_evento(ev, sv, fe)
        else:
            de = (_D.entrada_evento(dec.get('eventos') or {}, '%s · %s · %s' % (ev, sv, fe), (ev, sv, fe))[1]
                  or {}).get('decision')
        if de == 'no cuenta':
            return 'su evento no cuenta (lo decidió Dlx: %s · %s · %s)' % (ev, sv, fe)
        k = _D.norm(_D._limpio(ev))
        if not any(L.get('sv') == sv and L.get('fecha') == fe and _D.norm(_D._limpio(L.get('nombre'))) == k
                   for L in ll.values()):
            for n, s in sorted((dec.get('sacar') or {}).items()):
                s = s or {}
                if s.get('sv') == sv and s.get('fecha') == fe and _D.norm(_D._limpio(s.get('nombre'))) == k:
                    return 'su evento se sacó: es el #%s%s' % (n, (', ' + str(s.get('por'))) if s.get('por') else '')
        if m:
            if cancelados is None:
                try:
                    with io.open(os.path.join(BASE, 'datos', 'cancelados.json'), encoding='utf-8') as f:
                        cancelados = json.load(f) or {}
                except (OSError, ValueError):
                    cancelados = {}
            for v in (cancelados.get('eventos') or {}).values():
                if str((v or {}).get('llave') or '') == m.group(1):
                    return 'su llave se canceló o se borró (`cancelados.json`: %s)' % ((v or {}).get('n') or '?')
    except Exception:                                    # noqa: BLE001
        pass
    return ''


def _copia_para_r4(detalle):
    """¿La ve R4 de ✅ Decidir como copia de una batalla ya resuelta (`decidir.copia_de()`)? Es la condición para dejarle
    a R4 una batalla que el evento cargado tiene ganada y el lector sigue trayendo (ver `_resuelto_ya()`). Con el canon
    de cada servidor, como R4 (`_SG[('canon', sv)]`, que el self-check pone de mentira)."""
    try:
        import decidir as _D
        x = _D.partes_batalla(detalle)
        if not x:
            return False
        sv = x[1]
        if ('canon', sv) not in _SG:
            _SG[('canon', sv)] = _D._canon(_D._dos_datos()[0], sv)
        return bool(_D.copia_de(detalle, _cargadas()[0], _SG[('canon', sv)]))
    except Exception:                                    # noqa: BLE001
        return False


#: `[(fila, detalle, por qué no)]`: lo que `reabrir_batallas()` no reabre por un motivo que Dlx tiene que ver (un lado
#: que no resuelve, una ronda mal leída). `main --barrer` lo muestra en la tabla
_NO_REABRE = []


def _por_que_no_reabrir(detalle, n_ev, resolver):
    """`''` si la «Batalla sin ganador» `detalle` (del evento cargado `n_ev`) se puede reabrir, o por qué no. Ver
    `reabrir_batallas()`: reabrir es una pregunta, pero la contesta sola una regla que ya aprobó Dlx (R22, R25), y lo
    que esa regla paga tiene que ser a personas."""
    try:
        import decidir as _D
        import motor
        x = _D.partes_batalla(detalle)
        if not x:
            return ''
        L = (_cargadas()[0].get(str(n_ev)) or {}) if n_ev else {}
        # 🔢 una FINAL con más de una batalla en su evento: el #562 Freestyle Master Series ZZZ (LKR, 02/11) tiene ocho
        # «finales», que son sus octavos mal leídos (la auditoría de los lectores, punto 7). Contestarle «Ganó» a una
        # armaba una final con campeón a partir de un octavo. Es el único evento cargado así al 20/11. ⚠️ SÓLO LA FINAL:
        # en las otras rondas caben de más por razones que no son una mala lectura —la «semifinal» de más que es el
        # tercer puesto (R23, siete eventos), la copia con los nombres crudos (R4, el #415), las filas de una batalla de
        # tres con «nadie siguió», una por lado (los octavos del #411, #468 y #569)—. Y cada batalla una vez, por su
        # gente: una copia de la final no es otra final
        if _D.ronda_canon(x[3]) == 'final':
            for R in L.get('rondas') or []:
                if _D.ronda_canon(R.get('r')) != 'final':
                    continue
                distintas = {frozenset(_D.clave_lado(a) for a in (b[0] or ())) for b in R.get('b') or [] if b}
                if len(distintas) > 1:
                    return ('la final del #%s tiene %d batallas distintas: está mal leída (son de otra ronda), y '
                            'contestarla armaría un campeón con un octavo' % (n_ev, len(distintas)))
        # 👥 un lado que el motor no sabe partir ni resolver: en el #527 2v2 2 (FDS, 23/10) «okam🇨🇷 -sosa🇺🇾» está en los
        # «Sin integrantes» del evento y «Scot 🇵🇪 - Sosa 🇺🇾 + mientras» se parte mal. R22 y R25 escriben «cobra:» con el
        # lado como viene, y el motor paga «cobra:» sin el JUNTOS ni el `equipo()` de ladoA y ladoB: 5.000 pts a tres
        # nombres que no son nadie, en vez de 7.500 a Millonari-O, LAST, Revo, Xubaru, Sin Limites y Vilca
        sin = {_D.norm(s) for s in L.get('sin') or []}
        fallo = getattr(resolver, 'fallo', None) if resolver is not None else None
        for lado in x[4]:
            if _D.norm(lado) in sin:
                return 'el lado «%s» está en los «Sin integrantes» del #%s' % (lado, n_ev)
            if fallo is None:
                continue
            for m in motor.equipo(lado) or [lado]:
                fallo.discard(m)
                antes = set(fallo)
                resolver(m)
                if set(fallo) - antes:
                    return 'el motor no sabe quién es «%s» (del lado «%s»)' % (m, lado)
    except Exception:                                    # noqa: BLE001
        pass
    return ''


def reabrir_batallas(filas, no=frozenset(), solo=None, resolver=None):
    """↩️ `[(n, detalle, por)]`: las «Batalla sin ganador» que el ciclo cerró con «la llave ya dice quién ganó» y que
    SIGUEN sin ganador. Ver la regla de `_resuelto_ya()` del 19/11/2026: hasta ese día una batalla que faltaba de la
    lista del lector se cerraba así, con prueba o sin ella, y no se reabría nunca (`anotar_varios()` no repite una
    pregunta resuelta).

    Se reabre sólo con la prueba al revés, la que dice que sigue sin ganador: su evento cargado la tiene «sin ganador»
    (`lo_que_dice_la_cargada()`), o la lista de ESTA corrida la trae otra vez con ese mismo texto. Y nunca:
      · lo que no cerró el ciclo con esa razón —lo contestado por Dlx o por una regla de ✅ Decidir no se toca—;
      · lo que Dlx deshizo en el Dashboard (`no`, como en `barrer()`);
      · lo que hoy SÍ tiene prueba de que se resolvió (una decisión, la batalla ganada en el evento cargado);
      · si la misma batalla ya tiene otra fila abierta (`decidir.clave_batalla()`): el #630 tiene la vieja cerrada y la
        nueva, «caliz 🇲🇽 🆚 erian 🇵🇦», abierta. De dos cerradas iguales vuelve una, la última.
    ⚠️ REABRIR ES UNA PREGUNTA, NO UN PAGO: lo que pague después es lo que ya decidió Dlx (R25, «nadie siguió» a los 28
    días, en ✅ Decidir). `filas` es `[(n, valores A:H)]`; `solo`, los detalles que se pueden reabrir (`anotar_varios()`
    pasa los que el lector acaba de anotar).

    🔴 PERO ESA REGLA LA CONTESTA SOLA, Y LO QUE PAGA TIENE QUE SER A PERSONAS (revisión del frente, 20/11/2026). Las
    tres de cuartos del #527 2v2 2 (FDS, 23/10) volvían, R22 contestaba dos en la misma corrida y R25 la tercera, y el
    motor pagaba 5.000 pts a «okam🇨🇷 -.SosaATR», «Scot 🇵🇪 - .SosaATR» y «mientras». Y las siete «finales» del #562
    (LKR, 02/11) son octavos mal leídos. Esas NO se reabren (`_por_que_no_reabrir()`): quedan en `_NO_REABRE`, que la
    barrida muestra para que las mire Dlx. `resolver` es el del motor (`barrer()` pasa el suyo); sin él, se arma uno."""
    if solo is not None and not solo:
        return []
    try:
        import decidir as _D
    except Exception:                                    # noqa: BLE001
        return []
    _NO_REABRE[:] = []
    filas = [(n, [str(x).strip() for x in list(f) + [''] * ANCHO]) for n, f in filas]
    abiertas = {_D.clave_batalla(f[3]) for _n, f in filas
                if f[1] == 'Batalla sin ganador' and f[5].lower() in ('', 'pendiente')}
    lista = _lista_sin_ganador()
    out = []
    for n, f in sorted(filas, key=lambda x: -x[0]):
        if (f[1] != 'Batalla sin ganador' or f[5].lower() != 'resuelto' or not f[6].startswith(LLAVE_DICE)
                or f[7] != 'el ciclo' or (n, f[1]) in no or (solo is not None and f[3] not in solo)):
            continue
        k = _D.clave_batalla(f[3])
        if k in abiertas:
            continue
        d = dict(zip(COLS, f), Estado='Pendiente')
        if _resuelto_ya(d, None):
            continue
        que, num = lo_que_dice_la_cargada(f[3], f[4])
        if que == 'sin ganador':
            por = 'el #%s cargado la tiene sin ganador' % num
        elif lista is not None and f[3] in lista:
            por = 'la llave volvió a traerla sin ganador'
        else:
            continue
        if resolver is None:
            try:
                import motor
                resolver = motor._resolvedor()[0]
            except Exception:                            # noqa: BLE001
                resolver = False
        nop = _por_que_no_reabrir(f[3], num, resolver or None)
        if nop:
            _NO_REABRE.append((n, f[3], nop))
            continue
        abiertas.add(k)
        out.append((n, f[3], por))
    return sorted(out)


def _su_propia_pregunta(detalle, match):
    """El detalle de OTRO «Bracket incompleto» abierto (`_BRACKETS`) del mismo servidor y día, de una llave sin título
    con nombre propio —«(sin titulo) 9:49 PM»— y la misma última ronda que `match`; o `''`.

    🔴 LA PREGUNTA VIEJA DE DOS LLAVES QUE COMPARTÍAN LA CLAVE (auditoría de los lectores, 19/11/2026). Las tres llaves
    incompletas de LKR del 10/11 tenían una sola fila, «(sin titulo) · LKR · 10/11», con la final SWEET P vs Rife y el
    link de otra llave —la #7 de ✅ Decidir, que colgaba del #601—; desde ese día cada una lleva su nombre
    (`llaves_a_entrada.choques_sin_titulo()`) y su pregunta. La vieja no se cerraba nunca: una «(sin titulo)» no se
    cierra por el campeón, porque el nombre no dice de qué evento es, y quedaban dos preguntas por la misma final.
    ⚠️ POR LA ÚLTIMA RONDA Y NO POR EL LINK: el de la vieja era el de la llave del #601."""
    try:
        import decidir as _D
        partes = [x.strip() for x in str(detalle or '').split(' · ')]
        if len(partes) != 3:
            return ''

        def bats(m):
            return sorted(tuple(sorted(_D.clave_lado(x) for x in lados)) for _r, lados, _p in _D.ultima_ronda(m)[1])
        mias = bats(match)
        if not mias:
            return ''
        st = norm_simple('(sin titulo)')
        for det, m in _BRACKETS.get((partes[1], partes[2]), ()):
            nom = det.split(' · ')[0].strip()
            if det != detalle and norm_simple(nom) != st and norm_simple(nom).startswith(st) and bats(m) == mias:
                return det
    except Exception:                                    # noqa: BLE001
        pass
    return ''


#: la ronda como la dice la razón de un cierre
_RONDA_DICHA = {'final': 'final', 'semifinal': 'semifinal', 'cuartos': 'ronda de cuartos', 'octavos': 'ronda de octavos'}


def final_ya_cargada(detalle, match, cargadas=None, canon=None):
    """🏆 `(n, ronda)` del EVENTO CARGADO que ya tiene la última ronda de un «Bracket incompleto» —el mismo mensaje de
    la llave que el link de la fila, cada batalla de esa ronda con su ganador y el evento con su campeón—, o `None`. Es
    la prueba con la que `_resuelto_ya()` lo cierra. `cargadas` es `(llaves, por_msg)` (`_cargadas()`); `canon(sv)`
    da el `f(lado)` de cada servidor (`decidir._canon()`).

    🔴 #651 (DDF, 15/11/2026, auditoría de los lectores del 19/11). La llave se cargó «(sin titulo)» y el organizador
    contestó con el botón que Walker ganó la final: el #651 paga a 16 personas. Quedaron dos preguntas: la #17,
    «(sin titulo) · DDF · 15/11», de antes de la respuesta —una «(sin titulo)» no se cerraba nunca por el campeón,
    porque el nombre no dice de qué evento es—, y la #34, «RED BULL INTERNACIONAL · DDF · 15/11», de cuando el ciclo le
    cambió el nombre a la llave ya cargada (`llaves_a_entrada.nombre_de_la_cargada()`), un evento que no está en
    `Eventos Procesados`. Las dos llevan el link del #651 y su final, «Walker🇨🇴 vs Carlos», es la de ese evento
    (Carlos es Carlosss en DDF). Un «No cuenta» en la #17 borraba el #651 —tiene su clave, y `decidir.borraria_otra()`
    no lo frena porque es la misma llave: medido el 20/11—, y el 13/12 R24 les iba a contestar «Sin campeón» a las dos
    (`decidir.SIN_CAMPEON_DIAS`).

    ⚠️ EL LINK SOLO NO ALCANZA: la #7 (LKR, 10/11) lleva el link de la llave del #601 y su final es SWEET P vs Rife,
    que el #601 no tiene (ahí la final fue Adriagner vs Calíz): era otra llave del mismo día con la misma clave. Por eso
    también la ronda, como R12 (`decidir.pedazo_de()`) pero con una sola batalla, porque el link ya dice de qué evento
    es. ⚠️ Y CON GANADOR: la misma final cargada sin ganador es justamente lo que la pregunta pregunta."""
    try:
        import decidir as _D
        partes = [x.strip() for x in str(detalle or '').split(' · ')]
        m = _MSG_LINK.search(str(match or ''))
        if len(partes) != 3 or not m:
            return None
        sv = partes[1]
        ll, por_msg = _cargadas() if cargadas is None else cargadas
        ns = sorted(n for n in (por_msg.get(m.group(1)) or ()) if (ll.get(n) or {}).get('sv') == sv)
        if len(ns) != 1:
            return None
        L = ll[ns[0]]
        if not any(len(t) > 1 and _es_campeon(t[1]) for t in L.get('tabla') or []):
            return None
        ult, segs = _D.ultima_ronda(match)
        if not segs:
            return None
        if canon is None:
            if ('canon', sv) not in _SG:
                _SG[('canon', sv)] = _D._canon(_D._dos_datos()[0], sv)
            c = _SG[('canon', sv)]
        else:
            c = canon(sv)
        # cada batalla con ganador del evento como (ronda, su gente); una triple viene en filas con el mismo ganador
        ganadas = []
        for R in L.get('rondas') or []:
            rc, por_g = _D.ronda_canon(R.get('r')), {}
            for b in R.get('b') or []:
                nota = str(b[2] if len(b) > 2 else '').lower()
                if len(b) < 2 or not str(b[1] or '').strip() or 'sin ganador' in nota:
                    continue
                gente = {c(p) for lado in b[0] or () for p in _D._personas(lado)}
                if 'triple' in nota:
                    por_g.setdefault(c(b[1]), set()).update(gente)
                else:
                    ganadas.append((rc, gente))
            ganadas += [(rc, g) for g in por_g.values()]
        for r, lados, _p in segs:
            gente = {c(p) for lado in lados for p in _D._personas(lado)}
            if not any(rc == r and g == gente for rc, g in ganadas):
                return None
        return ns[0], _RONDA_DICHA.get(ult, ult)
    except Exception:                                    # noqa: BLE001
        return None


#: una mención de Discord («<@425356695309516810>»): la llave la trae así y el evento cargado, con su nombre
_MENCION = re.compile(r'<@!?\d+>')
#: ⏱️ a cuántos días puede estar el evento cuya final sola cierra un bracket con su mismo nombre (`la_llave_cargada()`).
#: RANKED 1 (FDS) se publicó completa dos días después; ±1 la dejaba abierta, y R24 la pagaba dos veces
SOLA_FINAL_DIAS = 7


def la_llave_cargada(detalle, match, cargadas=None, canon=None):
    """🏆 `(n, cómo se sabe)` del EVENTO CARGADO que es ESTA llave —del mismo servidor y con su campeón—, o `None`. Es la
    prueba con la que `_resuelto_ya()` cierra un «Bracket incompleto» o un «Evento dudoso» con nombre. `cargadas` y
    `canon`, como en `final_ya_cargada()`.

    🔴 ERA EL NOMBRE SOLO (auditoría de los lectores, 19/11/2026). `_tiene_campeon()` buscaba un evento con ese nombre y
    un campeón, de cualquier servidor y de cualquier fecha: 11 cierres no tenían un evento que coincidiera en nombre,
    servidor y fecha, y cinco eran falsos:
      · RAP SIN GROSERIAS 1 · FDS · 11/10 (8 personas, final Mato yt vs Chop), por el #548, otra llave con ese nombre del
        26/10 cuya final fue Lucky vs Mc arepa. Con la pregunta abierta, R24 les pagaba desde el 08/11;
      · MINI COMPE LLAVES · DDS · 08/10 (9 personas), por el #606 del 20/10;
      · las dos ME QUISIERA MORIR PERO NO MULTIVERSE VOL.1 de CEU (26 y 27/10, «sale campeón de su propia llave»), por el
        #454, que es de FFA;
      · RED BULL BATALLA · CEU · 11/11 (la plantilla del organizador con nombres de broma), por el #649 del 15/11.
    ⚠️ «LA MISMA LLAVE LA DICEN LOS MENSAJES DE DISCORD, NO EL NOMBRE» (la verificación de llaves, 11/11/2026). Tres pruebas:
      1. EL MENSAJE: el del link de la fila está entre los `links` del evento, que se llama igual, y las batallas de su
         última ronda no lo contradicen —ninguna falta del evento en esa ronda—. Con dos llaves del mismo nombre, servidor
         y día, la fila lleva el link de la más nueva (`link_de`, `llaves_a_entrada.py`), que puede ser la otra: es la #7
         de LKR contra el #601. Una mención («<@…>») no contradice, porque el evento la tiene con su nombre (COMPE CHOP
         NUEVO CEO, #656, CH 13/11).
      2. LAS BATALLAS, para la llave reposteada en otro mensaje o renombrada: todas las de la fila están en el evento y en
         su ronda, como R12 (`decidir.pedazo_de()`). Tienen que ser dos o más, o una sola si es la final y el evento se
         llama igual y es de pocos días antes o después (`SOLA_FINAL_DIAS`). Una batalla de la fila que es parte de una
         TRIPLE del evento también está, si cada lado de la fila es otra banda: en Cuentas Pendientes V.1 (#435), «ALDRE
         vs Erian» es «Aldre, Ram, Erian». ⚠️ De una batalla de equipos, no: ahí dos de la fila pueden ser compañeros.
         ⚠️ SIN «±1 DÍA». RANKED 1 · FDS · 10/11 es el #627 del 12/11: la misma final, Dios vs Artezzy, publicada
         completa dos días después. Con ±1 quedaba abierta, y R24 la pagaba dos veces.
         ⚠️ LA FINAL SOLA NO ALCANZA SIN EL NOMBRE. En las 243 finales de uno contra uno cargadas al 20/11 hay 7 parejas
         repetidas en el mismo servidor (Oasis vs Snow es la final de cuatro eventos de FFA), y ninguna con el mismo
         nombre.
      3. SIN NADA QUE COMPARAR: la fila no trae batallas y el evento del mismo nombre, servidor y fecha no tiene `links`
         (Fecha Rempalago Vol. 64, #456). No hay un mensaje que diga que es otra llave.
    Si calzan dos eventos, ninguno: ante la duda, la pregunta queda. Un nombre «(sin titulo)…» no cuenta como nombre."""
    try:
        import decidir as _D
        partes = [x.strip() for x in str(detalle or '').split(' · ')]
        if len(partes) != 3 or not partes[0]:
            return None
        ev, sv, fe = partes
        ll, por_msg = _cargadas() if cargadas is None else cargadas
        if canon is None:
            if ('canon', sv) not in _SG:
                _SG[('canon', sv)] = _D._canon(_D._dos_datos()[0], sv)
            c = _SG[('canon', sv)]
        else:
            c = canon(sv)
        nombre = _D.norm(_D._limpio(ev))
        con_nombre = not norm_simple(ev).startswith(norm_simple('(sin titulo)'))
        evs = {n: L for n, L in ll.items()
               if L.get('sv') == sv and any(len(t) > 1 and _es_campeon(t[1]) for t in L.get('tabla') or [])}

        def mismo_nombre(L):
            return _D.norm(_D._limpio(L.get('nombre'))) == nombre

        def cerca(f, dias=SOLA_FINAL_DIAS):
            # ⏱️ la final sola con el mismo nombre, sólo de un evento a pocos días (revisión del frente, 20/11/2026): en
            # las cargadas del 20/11 hay 11 nombres repetidos en el mismo servidor —PRITTY FREE seis veces en FFA, LA
            # REDENCION cuatro, KISS OF SHINIGAMI y QCYO RAPEEN tres— y 7 finales repetidas, 5 de FFA y 4 de ésas con
            # Oasis. Hoy ninguna final se repite con el mismo nombre; el día que pase, a semanas, es otro evento
            import datetime as _dt

            def d(x):
                m = re.match(r'^\s*(\d{1,2})/(\d{1,2})', str(x or ''))
                try:
                    return _dt.date(2000, int(m.group(2)), int(m.group(1))) if m else None
                except ValueError:
                    return None
            a, b = d(f), d(fe)
            if a is None or b is None:
                return False
            k = abs((a - b).days)
            return min(k, 366 - k) <= dias

        def gente(lados):
            return frozenset(c(p) for lado in lados or () for p in _D._personas(lado))

        def batallas(L):
            # (ronda, su gente, sus bandas) de cada batalla del evento. Una triple viene en filas con el mismo ganador, y
            # sólo ella trae sus bandas —cada lado, una—: es la única donde una batalla de la fila puede ser un pedazo
            out = []
            for R in L.get('rondas') or []:
                rc, por_g, bandas = _D.ronda_canon(R.get('r')), {}, {}
                for b in R.get('b') or []:
                    if not b:
                        continue
                    if len(b) > 1 and str(b[1] or '').strip() and 'triple' in str(b[2] if len(b) > 2 else '').lower():
                        por_g.setdefault(c(b[1]), set()).update(gente(b[0]))
                        bandas.setdefault(c(b[1]), set()).update(gente([lado]) for lado in b[0] or ())
                    else:
                        out.append((rc, gente(b[0]), None))
                out += [(rc, frozenset(g), frozenset(bandas.get(k) or ())) for k, g in por_g.items()]
            return out

        def esta(bs, r, lados):
            # 🔴 LA FILA DENTRO DE UNA BATALLA MÁS GRANDE, SÓLO SI ES UNA TRIPLE Y CADA LADO ES OTRA BANDA (revisión del
            # frente, 20/11/2026). Era «cualquier batalla de más de dos personas que la contenga», sin mirar de qué lado
            # está cada uno: también las de equipos. DESGRACIAS CON TöKĪØ V.1 (FFA, 23/09) se cerraba en falso contra el
            # #349 EL RAP FECHA 5 (FFA, 22/09, un 3v3): «Hassan vs PichulaMc» está adentro de «Hassan, PichulaMc, Neo vs
            # .SosaATR, papa, BNA», y ahí son compañeros. Con la regla vieja, 18 pares de eventos distintos de FFA
            # compartían dos o más batallas; comparando exacto, 2. `pedazo_de()` (R12), el modelo, compara exacto
            g0 = gente(lados)
            if len(g0) < 2:
                return False

            def en_bandas(bandas):
                usadas = []
                for lado in lados:
                    gl = gente([lado])
                    b = next((x for x in bandas if gl and gl <= x and x not in usadas), None)
                    if b is None:
                        return False
                    usadas.append(b)
                return True
            return any((r not in _D.ORDEN_RONDAS or rc == r)
                       and (g == g0 or (bandas and len(g) > 2 and g0 <= g and en_bandas(bandas)))
                       for rc, g, bandas in bs)
        # 1. el mensaje
        m = _MSG_LINK.search(str(match or ''))
        if m:
            ns = sorted(n for n in por_msg.get(m.group(1)) or () if n in evs and mismo_nombre(evs[n]))
            if len(ns) == 1:
                bs = batallas(evs[ns[0]])
                if all(esta(bs, r, lados) for r, lados, _p in _D.ultima_ronda(match)[1]
                       if not any(_MENCION.search(str(x)) for x in lados)):
                    return ns[0], 'su link es un mensaje de esa llave'
        # 2. las batallas
        segs = _D.segmentos_llave(match)
        if segs:
            distintas = {(r, gente(lados)) for r, lados, _p in segs}
            sola_final = len(distintas) == 1 and next(iter(distintas))[0] == 'final'
            if len(distintas) < 2 and not (sola_final and con_nombre):
                return None
            ns = sorted(n for n, L in evs.items()
                        if (not sola_final or (mismo_nombre(L) and cerca(L.get('fecha'))))
                        and all(esta(batallas(L), r, lados) for r, lados, _p in segs))
            if len(ns) != 1:
                return None
            return ns[0], ('la misma final, con el mismo nombre' if sola_final
                           else 'sus %d batallas están ahí, cada una en su ronda' % len(distintas))
        # 3. sin nada que comparar
        ns = [n for n, L in evs.items() if con_nombre and L.get('fecha') == fe and mismo_nombre(L) and not L.get('links')]
        if len(ns) == 1:
            return ns[0], 'el mismo nombre, servidor y fecha, y el evento no tiene un link con qué comparar'
    except Exception:                                    # noqa: BLE001
        pass
    return None


def _resuelto_ya(fila, resolver):
    """Por qué esa fila ya no hace falta. `''` si todavía hace falta.

    🔴 UNA COLA LLENA DE COSAS YA ARREGLADAS SE DEJA DE LEER, y entonces
    deja de existir. Es la lección de las 188 alarmas falsas del `audit`
    y la misma que `avisar.py` aplica con los avisos: *«24 mensajes al
    día que entrenan a no mirar el canal»*.

    Medido el 23/09/2026: **35 filas**, y varias eran de antes de que
    `equipos.py` partiera los lados —`Sin límites 🇵🇪+Trot🇪🇸+Sonet`
    entero como si fuera una persona— o de antes de que el resolvedor
    consultara las AKAs. Ya no se podían reproducir: el motor resuelve
    los tres nombres.

    ⚠️ NO SE BORRA NADA: se marca `Resuelto`. Borrar una fila pierde de
    qué se dudaba, y eso es justamente lo que hace falta el día que el
    mismo nombre vuelva a fallar.
    """
    tipo, detalle = fila.get('Tipo', ''), fila.get('Detalle', '')
    if (fila.get('Estado') or '').strip().lower() not in ('', 'pendiente'):
        return ''                                    # ya lo tocó alguien
    if tipo == 'Reporte':
        # 📣 LO QUE DLX YA DECIDIÓ DESDE EL DASHBOARD (13/10/2026): el detalle termina en el número del reporte
        m = re.search(r'#(\d+)\s*$', detalle)
        if m and m.group(1) in _reportes_cerrados():
            return 'lo decidió Dlx desde el Dashboard'
        return ''
    if tipo == 'Nombre desconocido' and _es_equipo_con_nombre(detalle):
        # 🔑 «TEAM VENECIA» NO ES UNA PERSONA: es un equipo que la llave
        # nombra con un solo nombre (Dlx, 29/09/2026). No hay a quién buscar.
        return 'es un equipo, no una persona'
    if tipo == 'Nombre desconocido':
        # 🚫 «REPECHAJE», «WALKOVER», «BYE»: el lugar vacío de la llave
        # (`equipos.NADIE`). Desde el 20/11/2026 el motor no le paga ni lo
        # anota, pero la pregunta de antes —«Nombre desconocido · evento
        # #640 · REPECHAJE», PORNO MASCOTAS (CEU, 29/10)— no se cerraba
        # nunca: el resolvedor sigue sin encontrar a nadie con ese nombre,
        # y no lo va a encontrar, porque no es nadie.
        from equipos import no_es_nadie
        if no_es_nadie(detalle):
            return 'es el lugar vacío de la llave, no una persona'
    if tipo == 'Nombre desconocido':
        # ⚠️ SE PREGUNTA POR CADA INTEGRANTE. Las filas viejas traen el
        # lado entero —«A + B + C»— porque se anotaron antes de que se
        # partieran; hoy el motor resuelve los tres por separado, así
        # que la duda se cierra si **todos** resuelven.
        import motor
        ms = motor.equipo(detalle) or [detalle]
        # 🔴 `resolver.fallo` ES UN SET QUE **ACUMULA**, y eso hace que
        # cada fila contamine a la siguiente. Medido: la fila
        # `marto + erian + melomaniaco` deja `melomaniaco` en el set, y
        # dos filas más abajo la fila `melomaniaco` a secas ve su propio
        # nombre ya adentro, mide «no se agregó nada nuevo» y se cierra
        # **como resuelta**. Sin esto la barrida cerraba 12 filas de las
        # cuales al menos 3 seguían haciendo falta — o sea que el
        # limpiador de la cola le borraba trabajo de verdad.
        #
        # ⚠️ Se saca a estos nombres del set ANTES de medir, así cada
        # fila se pregunta sola. Es contar **efectos**, no respuestas,
        # que es la misma corrección que necesitó `kv_borrar()`.
        fallo = getattr(resolver, 'fallo', None)
        if fallo is None:
            return ''
        for m in ms:
            fallo.discard(m)
        antes = set(fallo)
        for m in ms:
            resolver(m)
        if not (set(fallo) - antes):
            return ('el nombre ya resuelve (%d integrante(s))' % len(ms)
                    if len(ms) > 1 else 'el nombre ya resuelve')
        return ''
    if tipo == 'Batalla sin ganador':
        # 🔑 SE CIERRA SI YA SE DECIDIÓ, O SI LA LLAVE YA DICE QUIÉN GANÓ.
        #
        # 🔴 Y «LA LLAVE YA DICE QUIÉN GANÓ» TIENE QUE ESTAR ESCRITO EN ALGÚN LADO (19/11/2026). Era «no está en la lista
        # que deja el lector» (`datos/batallas_sin_ganador.json`), y de esa lista una batalla sale por muchas razones que
        # no son un ganador: la llave no se leyó en esa corrida (los últimos 25 mensajes del canal), el evento pasó a «sin
        # campeón», ya estaba cargado con otro nombre o lo congeló el recálculo. 166 preguntas se cerraron así y 35 de
        # ésas siguen «sin ganador» en su evento cargado. Tres casos de la auditoría del 19/11/2026:
        #   · #630 ELITE FESTIVAL (ACAD, 13/11): «Calíz 🆚 erian 🆚 KRAVITZ» faltó en UNA corrida (c9a9bf205, 17/11
        #     3:34 PM ET), se cerró, volvió a la lista a las 4:08 PM y la pregunta siguió cerrada;
        #   · #387 MIDNIGHT MIAMI (DDF, 01/10): Miniboy y Nexuz, 49 días sin fila — con la pregunta abierta, R25 les
        #     pagaba la ronda a los 28;
        #   · #597 RED BULL COLOMBIA (LKR, 09/11): venció el veredicto de la final, la llave pasó a «sin campeón», sus dudas
        #     dejaron de salir y «Majiztral 🆚 RICARD» se cerró en esa misma corrida. Majiztral tiene 0.
        # Ahora cierra sólo una PRUEBA: una decisión, o el evento cargado (`datos/llaves_t1.json`) con esa batalla ganada.
        # Lo leído en la corrida llega ahí antes que esto: el paso 1 carga (`procesar_entrada`) y recién el 2d barre.
        # Sin prueba la pregunta se queda, y la de dieciseisavos, octavos o cuartos la cierra R25 a los 28 días (Dlx).
        try:
            import decidir as _D
            g = _D.decision_batalla(detalle)
            if g is not None:
                return 'decidido: %s' % (('ganó ' + g) if g else 'no se jugó')
            # 🚫 Y SU EVENTO NO CUENTA (revisión del frente, 20/11/2026): la regla vieja cerraba estas de casualidad —56
            # de las 166 cerradas por faltar de la lista eran de eventos que no cuentan o que no son eventos—, y con la
            # prueba nueva no se cerraban nunca. DENME MODERADOR LPM (URBF, 27/09) es «no cuenta» de Dlx y las 55 de
            # COMPE CHILL (URBF, 12/10) son el #463 sacado (el pronóstico de Red Bull mal leído). R25 cierra a los 28
            # días sólo dieciseisavos, octavos y cuartos: la final y las llaves de ganadores y perdedores se quedaban en
            # ✅ Decidir para siempre. Ver `no_cuenta_ya()`
            nc = no_cuenta_ya(detalle, fila.get('Posible match'))
            if nc:
                return nc
            lista = _lista_sin_ganador()
            que, n = lo_que_dice_la_cargada(detalle, fila.get('Posible match'))
            # ⚠️ SALVO QUE SEA LA COPIA QUE CIERRA R4: la batalla está ganada en el evento cargado y el lector la sigue
            # trayendo sin ganador con los nombres crudos (FVS UNDER, #461). R4 de ✅ Decidir la cierra escribiendo «No
            # se jugó»; cerrada acá, sin decisión, el lector la seguiría trayendo y se le preguntaría al organizador.
            # 🔴 PERO SÓLO SI R4 LA VE (revisión del frente, 20/11/2026): `decidir.copia_de()` busca el evento por nombre,
            # servidor y fecha, y no ve 11 de las 64 que esto da por ganadas —las de equipos y los eventos encontrados
            # por el link con otro nombre, como #412 PRITTY FREE 3, #489, #609 y #628—. Ésas quedaban abiertas con la
            # batalla ya cargada, y un «Ganó» la contaba dos veces: se cierran con la prueba. ⚠️ Y CON LA LISTA VIEJA
            # (`None`) TAMBIÉN se le deja a R4: `barrer` de auditoria.yml corre a las 8 AM ET, sin ciclo, y cerraba la
            # copia para que el ciclo siguiente la reabriera
            if que == 'ganador' and not ((lista is None or detalle in lista) and _copia_para_r4(detalle)):
                return '%s: está ganada en el #%s cargado' % (LLAVE_DICE, n)
            if lista is not None and detalle not in lista:
                # ⚠️ EL 5 VIDAS SÍ SE CIERRA CUANDO SALE DE LA LISTA: su evento espera entero esta respuesta mientras está
                # en la memoria de #veredictos (`escuchar.VER_DIAS`, 21 días), y cuando sale ya no se puede cargar. Lo
                # dice el comentario de `VER_DIAS`; la razón dice eso y no que la llave lo resolvió
                if _ES_VIDAS.search(str((_D.partes_batalla(detalle) or ('',) * 4)[3])):
                    return 'el 5 vidas ya no está entre las batallas sin ganador del lector (sale de la memoria de #veredictos)'
                # 🔤 y la misma batalla escrita de otra manera, que sigue abierta EN OTRA FILA y que el lector sí trae: el
                # #630 pasó de «Calíz 🇲🇽 🆚 erian» a «caliz 🇲🇽 🆚 erian 🇵🇦» y quedaron dos preguntas. Antes la vieja se
                # cerraba con la razón falsa; ahora con ésta, y sólo si la otra existe (`_ABIERTAS`, lo arma `barrer()`)
                otra = sorted(x for x in _ABIERTAS.get(_D.clave_batalla(detalle), ()) if x != detalle and x in lista)
                if otra:
                    return 'la misma batalla sigue abierta, escrita «%s»' % otra[0].rsplit(' · ', 1)[-1]
        except Exception:                                # noqa: BLE001
            pass
        return ''
    if tipo == 'Llave sin resolver':
        # 🔴 LA SEÑAL ES QUE EL EVENTO TENGA CAMPEON, no que se haya
        # cargado. Una llave leída a medias también se carga —es el
        # diseño: el pipeline nunca se frena— así que «está en
        # `Eventos Procesados`» no dice nada. Que haya un Campeón sí
        # dice que el lector llegó hasta la final, que es exactamente
        # lo que esta fila denuncia que no pasó.
        #
        # Medido el 23/09/2026: `EL RAP FECHA 5` quedó anotada cuando la
        # final se cortaba en `⌞makma 🇻🇪 + tam 🇻🇪 + agus🇦🇷⌝ vs ⌞Hassan…`.
        # Hoy el motor la resuelve entera —3 campeones y 3 subcampeones,
        # con los puntos repartidos— así que la duda ya no existe.
        #
        # 🔴 SALVO LA LLAVE SIN TÍTULO, CON O SIN HORA (revisión del frente, 20/11/2026): el detalle es sólo el nombre, y
        # `_tiene_campeon()` lo busca en todos los servidores y fechas. «(sin titulo)» no distingue un evento de otro, y
        # «(sin titulo) 9:49 PM» —la segunda sin título del mismo día, desde el 19/11— tampoco entre días: con hora al
        # minuto y muchas por noche en LKR, el choque es esperable en la temporada, y una fila cerrada no vuelve
        if norm_simple(detalle).startswith(norm_simple('(sin titulo)')):
            return ''
        return ('el evento ya tiene campeón' if _tiene_campeon(detalle)
                else '')
    if tipo == 'Bracket incompleto':
        # La misma señal, un paso después: `llaves_a_entrada.py` no suma
        # un evento sin campeón, así que si hoy tiene Campeón es que
        # alguien completó la final y el ciclo lo cargó entero.
        #
        # ⚠️ El detalle es `evento · servidor · fecha`. Se preguntaba por
        # el nombre, SALVO `(sin titulo)`: ese nombre no distingue un
        # evento de otro, y cerrar la fila por el campeón de OTRO evento
        # sin título esconde la duda, que es el peor daño para una cola.
        # Desde el 19/11/2026 tampoco se pregunta por el nombre cuando lo
        # tiene: ver abajo.
        nombre = detalle.split(' · ')[0].strip()
        # 🔴 Y POR EL LINK, TAMBIÉN LA «(sin titulo)», SI LA FINAL ESTÁ EN ESE EVENTO (19/11/2026, #651): ver
        # `final_ya_cargada()`. Antes que el nombre, que en el #651 no servía de ninguna de las dos maneras
        fc = final_ya_cargada(detalle, fila.get('Posible match', ''))
        if fc:
            return 'la %s ya está ganada en el #%s cargado, que es esta misma llave (su link)' % (fc[1], fc[0])
        if not nombre or nombre == '(sin titulo)':
            # 🔴 salvo la de una llave que desde el 19/11 tiene su propio nombre y su propia pregunta, con la misma final
            otra = _su_propia_pregunta(detalle, fila.get('Posible match', '')) if nombre else ''
            return ('esa llave ya tiene su propia pregunta, con la misma última ronda: «%s»' % otra) if otra else ''
        # 🔴 Y CON NOMBRE, TAMBIÉN POR LA LLAVE Y NO POR EL NOMBRE (auditoría de los lectores, 19/11/2026): RAP SIN
        # GROSERIAS 1 del 11/10 (FDS) se cerró por el #548 del 26/10, que se llama igual. Ver `la_llave_cargada()`
        ya = la_llave_cargada(detalle, fila.get('Posible match', ''))
        return ('el evento ya tiene campeón: es el #%s cargado (%s)' % ya) if ya else ''
    if tipo == 'alta':
        # 🔑 «USÓ /card Y NO ESTÁ EN LA LISTA» DEJA DE SER CIERTO cuando su
        # Discord ID está en la Lista: la pregunta era a qué fila ponérselo,
        # y ya está puesto —lo hizo alguien o `autoverificar.py`—. Se
        # reproduce, como un nombre que hoy resuelve. Se dice con qué nombre
        # quedó, así un alta que terminó en la fila equivocada se ve.
        did = _did(detalle)
        quien = _en_la_lista().get(did) if did else None
        return ('su Discord ya está en la Lista, como «%s»' % quien) if quien else ''
    if tipo == 'Evento dudoso':
        # 🔑 LA LLAVE RETENIDA QUE DESPUÉS SE CARGÓ. Una de broma se suelta
        # sola si su anuncio aparece en la corrida siguiente (ver
        # `llaves_a_entrada.llave_de_broma()`), y entonces la pregunta ya no
        # hace falta. La misma señal que `Bracket incompleto`: el evento tiene
        # Campeón. Una retenida por Interserver no se carga hasta el «Sí
        # cuenta», así que ésa sigue abierta.
        #
        # 🔴 PERO EL EVENTO TIENE QUE SER ESTA LLAVE, NO OTRO CON EL MISMO NOMBRE (auditoría de los lectores,
        # 19/11/2026). Las dos ME QUISIERA MORIR PERO NO MULTIVERSE VOL.1 de CEU (26 y 27/10), retenidas porque el que
        # las publicó sale campeón, se cerraron por el #454, que es de FFA: la pregunta «¿se jugó de verdad?» no le llegó
        # a Dlx. Y la copia de una llave cargada que se llama como la original («es casi la misma llave que la #625»,
        # - LIGA INMORTAL -, FRZ 12/11) se cerraba en la barrida siguiente, porque la original ya tiene campeón: es
        # justo la que la verificación de llaves quiere preguntar. Ver `la_llave_cargada()`: acá no hay batallas, así
        # que es su mensaje, o el nombre, el servidor y la fecha de un evento sin link
        # ⏸️ LA QUE ESPERABA A DLX Y YA SE CONTESTÓ (29/12/2026): ocho seguían abiertas con el evento ya corregido. Ver
        # `decidir_pruebas.espera_contestada()`
        import decidir as _D
        import decidir_pruebas as DP
        ya = DP.espera_contestada(fila.get('Origen'), detalle, _D.decision_evento)
        if ya:
            return ya
        if 'llaves' in (fila.get('Origen') or '').lower():
            nombre = detalle.split(' · ')[0].strip()
            ya = (la_llave_cargada(detalle, fila.get('Posible match', ''))
                  if nombre and nombre != '(sin titulo)' else None)
            return ('el evento ya se cargó: es el #%s (%s)' % ya) if ya else ''
        return _escala_ya_paga(fila)
    if tipo == 'Liga terminada':
        # 🏆 SU SERVIDOR YA DIJO QUIÉN GANÓ, QUEDÓ A MEDIAS O SIGUIÓ (29/12/2026): nada cerraba las ya escritas, y de 15
        # abiertas 10 eran así. Ver `decidir_pruebas.liga_contestada()`
        import decidir_pruebas as DP
        return DP.liga_contestada(detalle, *_ligas_hoy())
    if tipo == 'Tabla de liga':
        # 📋 la liga publicó otra que sí se leyó bien, o la dudosa ya no está (`bot/ligas_oficial.py`)
        _segunda()
        import ligas_oficial
        return ligas_oficial.ya_se_sabe(detalle)
    if tipo == 'Segunda lectura':
        # 🔬 la prueba de la IA (`bot/segunda_lectura.py`): cuando el lector ya lee esa llave, se sabe si la IA había acertado
        return _segunda().ya_se_sabe(detalle)
    if tipo == 'Dos llaves':
        # ⚖️ LA DEL ORGANIZADOR CONTRA LA DE #VEREDICTOS (19/11/2026): el evento no se carga hasta que Dlx elige
        # (`llaves_a_entrada.llave_de_veredictos_para()`). Si igual se cargó —el organizador o los jueces completaron la
        # suya y las dos ya coinciden—, la pregunta no hace falta: la misma señal que el «Evento dudoso»
        # 🔒 SALVO SI EL EVENTO YA ESTABA CARGADO cuando se preguntó (`llaves_a_entrada.ORIGEN_TRABADA`, 20/11/2026: #556
        # y #564, cargados con la de #veredictos): ése tiene campeón desde antes, y cerrarla así dejaba el evento retenido
        # para siempre sin preguntarle a nadie. Ésa la cierra Dlx
        if 'ya cargado' in (fila.get('Origen') or '').lower():
            return ''
        # ⚠️ Y CON EL SERVIDOR Y LA FECHA, no sólo el nombre: PRITTY FREE se jugó seis veces, y una «Dos llaves» de la
        # nueva se cerraba por el campeón de la vieja (20/11/2026)
        partes = [x.strip() for x in detalle.rsplit(' · ', 2)]
        nombre = partes[0] if partes else ''
        if (nombre and nombre != '(sin titulo)' and len(partes) == 3
                and _tiene_campeon(nombre, sv=partes[1], fecha=partes[2])):
            return 'el evento ya se cargó'
        return ''
    # 🔴 `Alias posible` NO SE CIERRA SOLO, Y LO INTENTE. La regla era
    # «si ese AKA ya está en el padrón, la duda se cerró» — y es
    # exactamente al revés: esas filas las escribe el **backfill** del
    # repo de sync y dicen *«AKA 'Shadow' (fila 237) ya tiene ID …»*, o
    # sea que existen **porque** el alias ya tiene dueño. Son dos filas
    # peleando por la misma identidad, y cuál gana lo decide una
    # persona.
    #
    # ⚠️ Mi regla las habría cerrado **las ocho**, que es el peor daño
    # posible para una cola: no deja rastro de que había un conflicto.
    # Y casi no se ve, porque un bug mío —leer `akas.json`, que es
    # anidado, como si fuera plano— dejaba la lista vacía y ninguna se
    # cerraba. Arreglar ESE bug habría destapado el otro.
    #
    # ⚠️ Lo que se puede cerrar solo es lo que se puede **reproducir**:
    # un nombre que hoy resuelve, una llave que hoy tiene campeón. Una
    # decisión de identidad no se reproduce, se toma.
    return ''


#: `ESCALA: la ronda «octavos» no tiene valor en la escala 8-15…`, de `motor.py`
_ESCALA = re.compile(r'^ESCALA: la ronda «([^»]+)» no tiene valor en la escala (\S+)')
#: `{'tablas': …, 'llaves': …}`, una lectura por corrida (y lo que pone el self-check)
_ESC = {}


_LIGAS_HOY = []


def _ligas_hoy():
    """`(ligas.para_web(), ¿ya se dijo cómo terminó?)`, una vez por corrida. Sin poder leerlas, ninguna se cierra."""
    if not _LIGAS_HOY:
        try:
            if os.path.join(BASE, 'bot') not in sys.path:
                sys.path.append(os.path.join(BASE, 'bot'))
            import ligas as LG
            import decidir as _D
            ds = _D._decisiones()
            _LIGAS_HOY.append((LG.para_web(), lambda lid, ult: bool(LG.fin_de(ds, lid, ult) or LG.sigue_de(ds, lid, ult))))
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ no pude mirar las ligas para cerrar preguntas (%s)' % str(e)[:60])
            _LIGAS_HOY.append(({}, None))
    return _LIGAS_HOY[0]


def _escala_ya_paga(fila):
    """Por qué un aviso de ESCALA ya no hace falta. `''` si todavía hace falta.

    🔑 SE REPRODUCE, COMO UN NOMBRE QUE HOY RESUELVE. COMPE DEL VACILE 1
    (#368, URBF, 28/09/2026) se cargó con 15 personas —escala 8-15, donde
    octavos no paga— y quedó la pregunta «¿está bien así?». Después
    `repetidos_en_la_primera()` lo contó como su formato, 16, y se volvió a
    cargar con 16+: los de octavos cobran 1.250 y la pregunta seguía abierta,
    pidiéndole a Dlx que revise algo que ya no pasa.

    ⚠️ SÓLO SI LA ESCALA CAMBIÓ Y ESA RONDA AHORA PAGA. Con la misma escala
    el aviso sigue siendo cierto —una CLASIFICATORIA que no paga en ninguna—
    y se queda. La escala es la del evento cargado (`datos/llaves_t1.json`,
    la misma con la que el motor pagó).
    """
    m = _ESCALA.match(fila.get('Detalle', '') or '')
    n = re.search(r'#\s*(\d+)', fila.get('Origen', '') or '')
    if not (m and n):
        return ''
    try:
        import motor
        if 'llaves' not in _ESC:
            import json
            with io.open(os.path.join(BASE, 'datos', 'llaves_t1.json'), encoding='utf-8') as f:
                _ESC['llaves'] = json.load(f) or {}
        esc = ((_ESC['llaves'].get(n.group(1)) or {}).get('escala') or '').strip()
        if not esc or esc == m.group(2):
            return ''
        if 'tablas' not in _ESC:
            _ESC['tablas'] = motor.tablas()
        puesto = dict(motor.CAIDA).get(motor.ronda_de(m.group(1)))
        paga = (_ESC['tablas'].get(esc) or {}).get(puesto) if puesto else None
        return ('la escala ya es %s y «%s» paga %s' % (esc, m.group(1), paga)) if paga else ''
    except Exception:                                    # noqa: BLE001
        return ''


_LISTA = {}


def _en_la_lista():
    """`{discord_id: nombre}` del padrón. Una lectura por corrida."""
    if 'd' not in _LISTA:
        try:
            import construir_padron as _PAD
            _LISTA['d'] = {str(x.get('discord_id') or ''): x.get('raw') or ''
                           for x in _PAD.cargar() if x.get('discord_id')}
        except Exception:                                # noqa: BLE001
            _LISTA['d'] = {}
    return _LISTA['d']


_HOJAS = {}


def _tiene_campeon(nombre_evento, sv=None, fecha=None):
    """`True` si ese evento ya dejó un Campeón en `Resultados`. Con `sv` y `fecha`, sólo el evento de ese servidor y
    esa fecha: 32 de los 298 eventos de la T1 comparten nombre (PRITTY FREE seis veces), y por el nombre solo una
    pregunta se cerraba por el campeón de OTRO evento (20/11/2026, «Dos llaves»). Las columnas son las de
    `procesar_entrada.numeros_por_evento()`: número, nombre, servidor, fecha.

    ⚠️ CRUZA POR EL NUMERO Y NO POR EL NOMBRE. `Resultados` guarda el
    número de evento y `Eventos Procesados` la pareja número↔nombre; el
    nombre en la cola viene como lo escribió quien anotó la duda. Dos
    hojas, una clave.

    ⚠️ Y NO LEVANTA: esto decide si se cierra una fila de una cola, no
    si se carga un evento. Si el Sheet no contesta, la fila se queda
    abierta, que es el lado seguro.

    🔴 DESDE EL 19/11/2026 SÓLO LA USA «Llave sin resolver». Un nombre
    vale para cualquier servidor y cualquier fecha: el «Bracket
    incompleto» y el «Evento dudoso» se cerraban por el campeón de otro
    evento que se llamaba igual, y van por `la_llave_cargada()`. Las 6
    «Llave sin resolver» que hay (FFA, 22 al 24/09, de antes de que una
    batalla sin ganador fuera su propia pregunta) tienen un solo evento
    con su nombre, y el detalle no trae servidor ni fecha.
    """
    try:
        objetivo = norm_simple(nombre_evento)
        # ⚠️ LAS DOS HOJAS, UNA VEZ POR CORRIDA: esto se pregunta por cada
        # llave incompleta de la cola, y eran dos lecturas por fila.
        if 'ep' not in _HOJAS:
            import espejo_t1 as EJ
            _HOJAS['ep'] = EJ.fuente('Eventos Procesados', 'pendientes')
            _HOJAS['res'] = EJ.fuente('Resultados', 'pendientes')
        nums = set()
        for f in _HOJAS['ep']:
            f = list(f) + [''] * 3
            if (norm_simple(f[1]) == objetivo and str(f[0]).strip().isdigit()
                    and (sv is None or str(f[2]).strip() == sv) and (fecha is None or str(f[3]).strip() == fecha)):
                nums.add(str(f[0]).strip())
        if not nums:
            return False
        for f in _HOJAS['res']:
            f = list(f) + [''] * 8
            if str(f[0]).strip() in nums and _es_campeon(f[6]):
                return True
    except Exception:                                    # noqa: BLE001
        pass
    return False


def _es_campeon(pos):
    """⚠️ `'campe' in pos` DA True PARA «Subcampeón». Pasó en `lobby.py` (borrado el 12/11/2026: está en el historial)."""
    import unicodedata
    s = unicodedata.normalize('NFD', str(pos or '').strip().lower())
    return ''.join(c for c in s
                   if unicodedata.category(c) != 'Mn') == 'campeon'


def norm_simple(s):
    """`'  Shä-dow!! '` -> `'shadow'`. Para comparar alias.

    ⚠️ LAS TILDES SE SACAN, y `isalnum()` sola NO las saca: `'ä'.isalnum()`
    es `True`, así que `Shädow` y `Shadow` quedaban como dos alias
    distintos y el de la cola no se cerraba nunca. Es la misma
    normalización que `rankings._norm()`, por el mismo motivo.
    """
    import unicodedata
    t = unicodedata.normalize('NFD', str(s or '').lower().strip())
    t = ''.join(c for c in t if unicodedata.category(c) != 'Mn')
    return ''.join(c for c in t if c.isalnum())


def barrer(dry=True):
    """Marca `Resuelto` lo que ya no se puede reproducir, y vuelve a `Pendiente` la batalla que el ciclo había cerrado
    sin prueba (`reabrir_batallas()`). `[(n, tipo, detalle, por)]`; lo que se reabre trae `por` con «se reabre: »."""
    import motor
    # ⚠️ devuelve `(resolver, cuantos)` — no la función sola
    resolver, _n = motor._resolvedor()
    # ⚠️ ACA SE LEIA `akas.json` PARA CERRAR LOS `Alias posible`, y esa
    # regla se retiró: ver `_resuelto_ya()`. Se saca el código en vez de
    # dejarlo apagado —«por si vuelve»— porque lo que codificaba era una
    # idea equivocada, y un lector lo tomaría por buena.
    h = _hoja()
    cierres = []
    # ↩️ lo que Dlx deshizo en el Dashboard lo decide él: un alta deshecha cuyo Discord ya está en la Lista se volvía a
    # cerrar acá en la corrida siguiente (la revisión del 14/10/2026)
    no = _deshechas_filas()
    con_n = list(_filas_con_n(h))
    # 🔤 las batallas abiertas, para la que sigue abierta escrita de otra manera (ver `_resuelto_ya()`)
    _ABIERTAS.clear()
    _BRACKETS.clear()
    try:
        import decidir as _D
        for _n, f in con_n:
            f = [str(x).strip() for x in list(f) + [''] * ANCHO]
            if f[1] == 'Batalla sin ganador' and f[5].lower() in ('', 'pendiente'):
                _ABIERTAS.setdefault(_D.clave_batalla(f[3]), set()).add(f[3])
            # 🏆 y los brackets abiertos, para la pregunta vieja de una llave que ya tiene la suya (`_su_propia_pregunta()`)
            _pb = [x.strip() for x in f[3].split(' · ')]
            if f[1] == 'Bracket incompleto' and f[5].lower() in ('', 'pendiente') and len(_pb) == 3:
                _BRACKETS.setdefault((_pb[1], _pb[2]), []).append((f[3], f[4]))
    except Exception:                                    # noqa: BLE001
        _ABIERTAS.clear()
        _BRACKETS.clear()
    for n, f in con_n:
        f = list(f) + [''] * ANCHO
        d = {c: str(f[j]).strip() for j, c in enumerate(COLS)}
        if (n, d['Tipo']) in no:
            continue
        por = _resuelto_ya(d, resolver)
        if por:
            cierres.append((n, d['Tipo'], d['Detalle'], por))
            # ⚠️ y la que se cierra ya no cuenta como abierta para las de abajo: dos grafías viejas no se cierran entre sí
            if d['Tipo'] == 'Batalla sin ganador':
                for v in _ABIERTAS.values():
                    v.discard(d['Detalle'])
    # ↩️ Y LO QUE EL CICLO CERRÓ SIN PRUEBA, DE VUELTA (19/11/2026): ver `reabrir_batallas()`. ⚠️ Después de los cierres
    # de esta pasada, para no reabrir una batalla que la misma pasada cerró por su otra grafía
    cerradas = {n for n, _t, _d, _p in cierres}
    reab = [x for x in reabrir_batallas(con_n, no, resolver=resolver) if x[0] not in cerradas]
    out = cierres + [(n, 'Batalla sin ganador', det, 'se reabre: ' + por) for n, det, por in reab]
    if dry or not out:
        return out
    # 🔴 UNA SOLA LLAMADA. La cuota de escritura son 60 por minuto y el
    # ciclo escribe en paralelo; veinte `PUT` sueltos la rozan solos.
    _pedir('POST', '/values:batchUpdate',
           json={'valueInputOption': 'RAW',
                 'data': [{'range': '%s!F%d:H%d' % (HOJA, n, n),
                           'values': [['Resuelto', por, 'el ciclo']]}
                          for n, _t, _d, por in cierres]
                 + [{'range': '%s!F%d:H%d' % (HOJA, n, n), 'values': [['Pendiente', '', '']]}
                    for n, _d, _p in reab]})
    return out


def los_que_volvieron(dry=True, resolver=None):
    """🔁 Los nombres que hoy están en `Resultados` y el motor no resuelve, otra vez a `anotar_varios()`. Cuántas filas
    nuevas.

    `anotar_varios()` sabe qué hacer con un nombre que vuelve (`nombre_que_vuelve()`), pero se entera sólo cuando
    `procesar_entrada.py` carga un evento. Así no le llegaban nunca lo que volvió antes de este arreglo —dyzzcord en el
    #587, Respawm en el #599, Akutagawa otra vez en el #425…— ni el segundo evento de un mismo lote: el #620 llegó junto al
    #619 con «LARRIX🇦🇷», y cuando R21 cerró la del #619 no había nada que volviera a mandar el #620. Esto se los manda en
    cada barrida, como los manda `procesar_entrada.py`: el nombre de la fila, «evento #N» y los parecidos.

    ⚠️ NO ABRE NADA QUE `anotar_varios()` NO ABRIRÍA: un nombre con su pregunta abierta, o cerrada con una decisión sobre
    el nombre, se queda como está, y lo que ya está en la cola con ese evento no se repite. ⚠️ Sin `Resultados`, nada."""
    import motor
    import espejo_t1 as EJ
    if resolver is None:
        resolver, _c = motor._resolvedor()
    fallo = getattr(resolver, 'fallo', None)
    if fallo is None:
        return 0
    dudas, vistas = [], set()
    for f in EJ.fuente('Resultados', 'pendientes') or []:
        f = [str(x).strip() for x in list(f) + [''] * 5]
        n, nom = f[0], f[4]
        if not n.isdigit() or not nom or (n, nom) in vistas:
            continue
        vistas.add((n, nom))
        # ⚠️ el set acumula: se saca el nombre antes de medir, como en `_resuelto_ya()`
        fallo.discard(nom)
        antes = set(fallo)
        resolver(nom)
        if set(fallo) - antes:
            dudas.append(('Nombre desconocido', 'evento #%s' % n, nom, ', '.join(motor.parecidos(nom, resolver))))
    return anotar_varios(dudas, dry=dry) if dudas else 0


def _self_check():
    print('\n  pendientes.py — self-check\n')
    mal = 0

    def ok(cond, que):
        nonlocal mal
        mal += not cond
        print('   %s %s' % ('ok' if cond else '🔴', que))

    # 🔴 EL SET QUE ACUMULA. Es el bug que la barrida tuvo en su primera
    # versión y que le habría cerrado 3 filas que seguían haciendo falta.
    # `resolver.fallo` junta los fallos de TODA la corrida, así que una
    # fila que ve su propio nombre ya adentro mide «no se agregó nada»
    # y se da por resuelta.
    class _R:
        def __init__(s):
            s.fallo = set()

        def __call__(s, n):
            if n not in ('Ana', 'Bea'):        # sólo esos dos existen
                s.fallo.add(n)
            return n
    r = _R()
    # la fila 1 mete «Zzz» en el set porque de verdad no resuelve
    uno = _resuelto_ya({'Tipo': 'Nombre desconocido', 'Detalle': 'Ana + Zzz',
                        'Estado': 'Pendiente'}, r)
    ok(uno == '', 'una fila con un integrante que NO resuelve queda abierta')
    # y la fila 2, que es justo «Zzz», tiene que seguir abierta igual
    dos = _resuelto_ya({'Tipo': 'Nombre desconocido', 'Detalle': 'Zzz',
                        'Estado': 'Pendiente'}, r)
    ok(dos == '', 'y la fila siguiente con ESE nombre no se cierra sola')
    tres = _resuelto_ya({'Tipo': 'Nombre desconocido', 'Detalle': 'Ana + Bea',
                         'Estado': 'Pendiente'}, r)
    ok(tres != '', 'una en la que todos resuelven sí se cierra   (%s)' % tres)
    # ⚠️ y lo que ya tocó una persona no se pisa
    cuatro = _resuelto_ya({'Tipo': 'Nombre desconocido', 'Detalle': 'Ana',
                           'Estado': 'Resuelto'}, r)
    ok(cuatro == '', 'lo que ya tiene Estado no se vuelve a tocar')
    # 🚫 el lugar vacío de la llave no es nadie: «Nombre desconocido · evento #640 · REPECHAJE» (PORNO MASCOTAS, CEU,
    # 29/10) se cierra sola (20/11/2026); un nombre que sólo lo contiene, no
    _rep = _resuelto_ya({'Tipo': 'Nombre desconocido', 'Origen': 'evento #640', 'Detalle': 'REPECHAJE',
                         'Estado': 'Pendiente'}, r)
    ok(_rep == 'es el lugar vacío de la llave, no una persona'
       and _resuelto_ya({'Tipo': 'Nombre desconocido', 'Detalle': 'WALKOVER', 'Estado': 'Pendiente'}, r) != ''
       and _resuelto_ya({'Tipo': 'Nombre desconocido', 'Detalle': 'Repechaje Kid', 'Estado': 'Pendiente'}, r) == '',
       '«REPECHAJE» (#640) y «WALKOVER» se cierran: son el lugar vacío; «Repechaje Kid» sigue abierta  (%s)' % _rep)

    # 🔴 «SUBCAMPEON» CONTIENE «CAMPEON». Es el error que ya costó una
    # vuelta en `lobby.py` (ya borrado): con `'campe' in pos` el subcampeón cierra la
    # fila como si hubiera ganado, y entonces una llave que se corta
    # JUSTO en la final —que es el caso que esta fila denuncia— se daría
    # por resuelta.
    ok(_es_campeon('Campeón') and _es_campeon('campeon'),
       'el campeón se reconoce con y sin tilde')
    ok(not _es_campeon('Subcampeón'), '«Subcampeón» NO cuenta como campeón')
    ok(not _es_campeon('') and not _es_campeon(None), 'y el vacío tampoco')

    ok(norm_simple('  Shä-dow!! ') == 'shadow', 'el alias se normaliza')

    # 🔴 UN CONFLICTO DE IDENTIDAD NO SE CIERRA SOLO. Esas filas las
    # escribe el backfill y dicen «AKA X ya tiene ID Y»: existen PORQUE
    # el alias ya tiene dueño, así que la regla obvia —«ya está en el
    # padrón, listo»— las cerraría todas y borraría el conflicto.
    for det in ("AKA 'Shadow' (fila 237) ya tiene ID 146143",
                "ID 1497026847504990218 ya pertenece a fila 197"):
        v = _resuelto_ya({'Tipo': 'Alias posible', 'Estado': '',
                          'Detalle': det}, r)
        ok(v == '', 'no se cierra solo: %s…' % det[:34])

    # ⚠️ EL BRACKET INCOMPLETO SIN TÍTULO NO SE CIERRA POR EL CAMPEÓN DE
    # OTRO. Se contesta sin tocar el Sheet: el `(sin titulo)` corta antes
    # de preguntarle a `Resultados`.
    v = _resuelto_ya({'Tipo': 'Bracket incompleto', 'Estado': '',
                      'Detalle': '(sin titulo) · FFA · 23/09'}, r)
    ok(v == '', 'un Bracket incompleto «(sin titulo)» no se cierra solo')
    # 🔴 SALVO LA VIEJA DE UNA LLAVE QUE YA TIENE SU NOMBRE Y SU PREGUNTA (LKR, 10/11/2026): la #7 de ✅ Decidir era
    # «(sin titulo) · LKR · 10/11» con la final SWEET P vs Rife y el link de la llave del #601. Ver `_su_propia_pregunta()`
    _inc = ('sin campeón y sin tocar hace 12 h o más: la guía (Parte 1) lo descarta y NO se sumó nada. Si cuenta, completa '
            'la final en la llave | final: %s · https://discord.com/channels/1558611504046153750/1/%s')
    _f7 = {'Tipo': 'Bracket incompleto', 'Estado': 'Pendiente', 'Detalle': '(sin titulo) · LKR · 10/11',
           'Posible match': _inc % ('SWEET P 🇪🇸 vs Rife 🇦🇷', '1569860821947777190')}
    _BRACKETS.clear()
    try:
        _BRACKETS[('LKR', '10/11')] = [(_f7['Detalle'], _f7['Posible match']),
                                       ('(sin titulo) 9:49 PM · LKR · 10/11', _inc % ('SWEET P 🇪🇸 vs Rife🇦🇷', '1569906887166529648')),
                                       ('(sin titulo) 8:02 PM · LKR · 10/11', _inc % ('Letra 🇻🇪 vs Replik 🇦🇷', '1569880063934201927'))]
        v7 = _resuelto_ya(_f7, r)
        _BRACKETS[('LKR', '10/11')] = [x for x in _BRACKETS[('LKR', '10/11')] if '9:49' not in x[0]]
        ok('«(sin titulo) 9:49 PM · LKR · 10/11»' in v7 and _resuelto_ya(_f7, r) == '',
           'la #7 se cierra cuando la llave de su final tiene su propia pregunta (la de las 9:49 PM), y si no, sigue')
    finally:
        _BRACKETS.clear()

    # 🔴 #651 (DDF, 15/11/2026, auditoría de los lectores del 19/11): la #17 «(sin titulo) · DDF · 15/11» y la #34
    # «RED BULL INTERNACIONAL · DDF · 15/11» llevan el link del #651 y su final, que Walker ya ganó (Carlos es Carlosss en
    # DDF); la #7 lleva el link del #601 y otra final. Ver `final_ya_cargada()`. Sin tocar los datos: lo cargado y el
    # canon van de mentira en `_SG`
    import decidir as _Dc
    _l651 = 'https://discord.com/channels/1469009547971526659/1571614058874933278/1571643167667916952'
    _l601 = 'https://discord.com/channels/1558611504046153750/1560645507095728278/1569860821947777190'
    _ll = {'651': {'n': 651, 'nombre': '(sin titulo)', 'sv': 'DDF', 'fecha': '15/11', 'links': [_l651],
                   'rondas': [{'r': 'Semifinales', 'b': [[['Walker', 'Miniboy'], 'Walker', ''],
                                                         [['Carlosss', 'Desio'], 'Carlosss', '']]},
                              {'r': 'Final', 'b': [[['Walker', 'Carlosss'], 'Walker', 'ganador: ✅ Decidir']]}],
                   'tabla': [['Walker', 'Campeón', 10000], ['Carlosss', 'Subcampeón', 7500]]},
           '601': {'n': 601, 'nombre': '(sin titulo)', 'sv': 'LKR', 'fecha': '10/11', 'links': [_l601],
                   'rondas': [{'r': 'Final', 'b': [[['Adriagner', 'Calíz'], 'Adriagner', 'ganador: ✅ Decidir']]}],
                   'tabla': [['Adriagner', 'Campeón', 7500], ['Calíz', 'Subcampeón', 5000]]}}

    def _pm(ll):
        out = {}
        for n, L in ll.items():
            for u in L['links']:
                out.setdefault(u.rsplit('/', 1)[-1], set()).add(n)
        return ll, out

    def _cn(sv):
        al = {'carlos': 'carlosss'} if sv == 'DDF' else {}
        return lambda x: (lambda k: al.get(k, k))(_Dc.norm(_Dc._sin_bandera(_Dc.lado_limpio(x))))
    _i651 = ('sin campeón y sin tocar hace 12 h o más: la guía (Parte 1) lo descarta y NO se sumó nada. Si cuenta, '
             'completa la final en la llave | final: %s · %s')
    _m651 = _i651 % ('Walker🇨🇴 vs Carlos', _l651)
    # (con y sin campeón en la tabla: cada prueba por separado)
    _sin = dict(_ll, **{'651': dict(_ll['651'], rondas=[
        {'r': 'Final', 'b': [[['Walker', 'Carlosss'], '', 'sin ganador: espera en ✅ Decidir']]}])})
    _sin_c = dict(_ll, **{'651': dict(_ll['651'], tabla=[['Walker', 'Finalista', 8750], ['Carlosss', 'Finalista', 8750]])})
    ok((final_ya_cargada('(sin titulo) · DDF · 15/11', _m651, _pm(_ll), _cn) or (0,))[0] == '651'
       and (final_ya_cargada('RED BULL INTERNACIONAL · DDF · 15/11', _m651, _pm(_ll), _cn) or (0,))[0] == '651',
       'la #17 y la #34 (#651, DDF): el link es el del #651 y su final ya está ganada ahí')
    ok(final_ya_cargada('(sin titulo) · LKR · 10/11', _i651 % ('SWEET P 🇪🇸 vs Rife 🇦🇷', _l601), _pm(_ll), _cn) is None,
       'la #7 (LKR, 10/11) no: el link es el del #601, pero su final es SWEET P vs Rife y la del #601, Adriagner vs Calíz')
    ok(final_ya_cargada('(sin titulo) · DDF · 15/11', _m651, _pm(_sin), _cn) is None
       and final_ya_cargada('(sin titulo) · DDF · 15/11', _m651, _pm(_sin_c), _cn) is None
       and final_ya_cargada('(sin titulo) · DDF · 15/11', _i651 % ('Walker🇨🇴 vs Carlos', _l601[:-3] + '000'),
                            _pm(_ll), _cn) is None
       and final_ya_cargada('(sin titulo) · DDF · 15/11', _m651, _pm(_ll), lambda sv: _cn('LKR')) is None,
       'ni la misma final cargada sin ganador, ni el evento sin campeón, ni con el link de otro mensaje, ni con otra '
       'gente')
    _viejo = {k: _SG[k] for k in ('cargadas', ('canon', 'DDF'), ('canon', 'LKR')) if k in _SG}
    try:
        _SG['cargadas'] = _pm(_ll)
        _SG[('canon', 'DDF')], _SG[('canon', 'LKR')] = _cn('DDF'), _cn('LKR')
        _f17 = {'Tipo': 'Bracket incompleto', 'Estado': 'Pendiente', 'Detalle': '(sin titulo) · DDF · 15/11',
                'Posible match': _m651}
        v17 = _resuelto_ya(_f17, r)
        v34 = _resuelto_ya(dict(_f17, Detalle='RED BULL INTERNACIONAL · DDF · 15/11'), r)
        _BRACKETS.clear()
        v7b = _resuelto_ya(dict(_f7, **{'Posible match': _i651 % ('SWEET P 🇪🇸 vs Rife 🇦🇷', _l601)}), r)
        ok('#651' in v17 and '#651' in v34 and v7b == '',
           'en la barrida: la #17 y la #34 se cierran («%s») y la #7 sigue abierta' % v17)
    finally:
        for k in ('cargadas', ('canon', 'DDF'), ('canon', 'LKR')):
            _SG.pop(k, None)
        _SG.update(_viejo)

    # 🔴 EL BRACKET Y EL EVENTO DUDOSO NO SE CIERRAN POR OTRO EVENTO QUE SE LLAMA IGUAL (auditoría de los lectores,
    # 19/11/2026). Ver `la_llave_cargada()`. Los eventos son los de `datos/llaves_t1.json` del 20/11, recortados; los
    # links y las batallas de las filas, los de `Pendientes`
    _dc = 'https://discord.com/channels/'
    _fds, _ffa, _ceu = _dc + '1489848581203689535/1500675902042931280/', _dc + '1468472442925092958/', \
        _dc + '1513624656538636459/1518202754294612028/'
    _b14 = ('sin campeón y sin tocar hace 12 h o más: la guía (Parte 1) lo descarta y NO se sumó nada. Si cuenta, completa '
            'la final en la llave | %s · %s')

    def _ev(nombre, sv, fecha, links, rondas, campeon):
        return {'nombre': nombre, 'sv': sv, 'fecha': fecha, 'links': links, 'tabla': [[campeon, 'Campeón', 7500]],
                'rondas': [{'r': r, 'b': [[list(l), g, n] for l, g, n in bs]} for r, bs in rondas]}
    _l14 = {
        '548': _ev('RAP SIN GROSERIAS 1', 'FDS', '26/10', [_fds + '1564459897188515963', _fds + '1564489599374463087'],
                   [('Semifinales', [(('Mc arepa', 'Sin Limites'), 'Mc arepa', ''), (('Lucky', 'AL3'), 'Lucky', '')]),
                    ('Final', [(('Lucky', 'Mc arepa'), 'Lucky', '')])], 'Lucky'),
        '606': _ev('MINI COMPE LLAVES', 'DDS', '20/10', [_dc + '1443770831598649528/1556751961431220266/1562251347020218479'],
                   [('Cuartos', [(('NXUZ', 'MaYeuTyK'), 'NXUZ', ''), (('Vilca', 'alejozz'), 'Vilca', '')]),
                    ('Semifinales', [(('NXUZ', 'Vilca'), 'NXUZ', '')]), ('Final', [(('NXUZ', 'Benji 🇵🇪'), 'NXUZ', '')])],
                   'NXUZ'),
        '454': _ev('ME QUISIERA MORIR PERO NO MULTIVERSE VOL.1', 'FFA', '12/10', [_ffa + '1487207377601040516/1559209586454700144'],
                   [('Final', [(('yinn, Provenza', 'ONZASS'), 'yinn, Provenza', '')])], 'yinn'),
        '649': _ev('RED BULL BATALLA', 'CEU', '15/11', [_ceu + '1571558610293760035'],
                   [('Semifinales', [(('Majiztral', 'ALFINPAPA'), 'Majiztral', ''), (('mats', 'Marcos'), 'mats', '')]),
                    ('Final', [(('mats', 'Majiztral'), 'mats', '')])], 'mats'),
        '627': _ev('RANKED 1', 'FDS', '12/11', [_fds + '1570597974667432037'],
                   [('Semifinales', [(('Dios', 'NXUZ'), 'Dios', ''), (('Artezzy', 'OKAM'), 'Artezzy', '')]),
                    ('Final', [(('Dios', 'Artezzy'), 'Dios', '')])], 'Dios'),
        '435': _ev('Cuentas Pendientes V.1', 'FFA', '08/10', [_ffa + '1487206164864438513/1557966243867271220'],
                   [('Cuartos', [(('Makmah', 'Tenor'), 'Makmah', ''), (('Aldre', 'Ram', 'Erian'), 'Aldre', 'triple (3 bandas)')]),
                    ('Final', [(('Aldre', 'Provenza'), 'Aldre', '')])], 'Aldre'),
        '633': _ev('KISS OF SHINIGAMI', 'FFA', '13/11', [_ffa + '1487207377601040516/1570927914487386304'],
                   [('Final', [(('Oasis', 'Snow'), 'Oasis', '')])], 'Oasis'),
        '656': _ev('COMPE CHOP NUEVO CEO', 'CH', '13/11', [_dc + '1074328197400887388/1222379620494741604/1571020068995866745',
                                                          _dc + '1074328197400887388/1222379620494741604/1571061445796302879'],
                   [('Final', [(('OG', 'Makmah'), 'OG', '')])], 'OG'),
        '378': _ev('ONE PIECE - REGRESO A SABAODY RANGO C', 'FFA', '30/09', [_ffa + '1487207377601040516/1554721194614333482'],
                   [('Final', [(('PRAISERIZA', 'PichulaMc'), 'PRAISERIZA', '')])], 'PRAISERIZA'),
        '456': _ev('Fecha Rempalago Vol. 64 compe express por plata', 'FFA', '11/10', [],
                   [('Final', [(('Verc, Snow, Makmah', 'Guess, BNA, Six, JJ'), 'Verc, Snow, Makmah', '')])], 'Makmah'),
        '625': _ev('- LIGA INMORTAL -', 'FRZ', '12/11', [_dc + '838593179187544064/838595860275003402/1570569149141221410'],
                   [('Final', [(('MTZ', 'Berrun'), 'MTZ', '')])], 'MTZ')}

    def _c14(sv):
        return lambda x: _Dc.norm(_Dc._sin_bandera(_Dc.lado_limpio(x)))

    def _lc(det, m, ll=None):
        return (la_llave_cargada(det, m, _pm(ll or _l14), _c14) or (None,))[0]
    _rsg1 = ('RAP SIN GROSERIAS 1 · FDS · 11/10', _b14 % ('final: Mato yt 🇵🇪🤡 vs Chop🇭🇳', _fds + '1558965596106793002'))
    _mini = ('MINI COMPE LLAVES · DDS · 08/10', _b14 % ('semifinales: Chop🇭🇳 vs abram | cuartos: nexus vs PIPAS 🇵🇪 | '
                                                       'cuartos: ozu vs xeuz | cuartos: rai vs Vilka🇵🇪',
                                                       _dc + '1443770831598649528/1556751961431220266/1557868348211994756'))
    _ceu27 = ('ME QUISIERA MORIR PERO NO MULTIVERSE VOL.1 · CEU · 27/10',
              'la publicó marcosq_14 y sale campeón de su propia llave (completa 48 min después de publicarla). Si se jugó '
              'de verdad, «Sí cuenta». NO se sumó nada. · ' + _ceu + '1564688565101666369')
    _rbb = ('RED BULL BATALLA · CEU · 11/11', _b14 % ('final: Medster vs PUTO NEGRO | semifinales: TEITO vs BABIPH | '
                                                     'semifinales: Lrs🇦🇷 vs Medster', _ceu + '1570154061720846410'))
    ok(_lc(*_rsg1) is None and _lc(*_mini) is None and _lc(*_ceu27) is None and _lc(*_rbb) is None,
       'RAP SIN GROSERIAS 1 del 11/10 (FDS) no es el #548 del 26/10, MINI COMPE LLAVES del 08/10 (DDS) no es el #606, la '
       'ME QUISIERA MORIR de CEU (27/10) no es el #454 de FFA y la RED BULL BATALLA de CEU del 11/11 no es el #649')
    ok(_lc(_ceu27[0], _ceu27[1], dict(_l14, **{'454': dict(_l14['454'], sv='CEU', fecha='27/10')})) is None,
       'ni aunque fuera de CEU y del mismo día: el #454 tiene sus links, y el de la fila es otro mensaje')
    _rk1 = ('RANKED 1 · FDS · 10/11', _b14 % ('final: Dios 🇲🇽 vs Artezzy 🇵🇪', _fds + '1569862472523980801'))
    ok(_lc(*_rk1) == '627', 'RANKED 1 del 10/11 (FDS) sí es el #627 del 12/11: la misma final, publicada completa dos días '
                            'después, y el mismo nombre. Sin «±1 día», que la dejaba abierta y R24 la pagaba dos veces')
    _dtk = ('DESGRACIAS EN TOKYO VOL 25 1v1 · FFA · 06/10', _b14 % ('final: Oasis vs Snow', _ffa + '1/1'))
    ok(_lc(*_dtk) is None, 'pero la final sola, sin el nombre, no: Oasis vs Snow es la final del #413 (DESGRACIAS EN '
                           'TOKYO VOL 25 1v1, 06/10) y la del #633 (KISS OF SHINIGAMI, 13/11), entre otras de FFA')
    _cp = ('Cuentas Pendientes V.1 · FFA · 09/10', _b14 % ('filtros: ⚔️ Cuartos: MAKMAH vs tenor | cuartos: ⚔️ Cuartos: '
                                                           'ALDRE vs Erian', _ffa + '1468472443843776659/1557978006977519657'))
    ok(_lc(*_cp) == '435', 'Cuentas Pendientes V.1 del 09/10 (FFA), reposteada, es el #435 del 08/10: sus dos cuartos están '
                           'ahí, y «ALDRE vs Erian» es la triple Aldre, Ram, Erian')
    _cch = ('COMPE CHOP NUEVO CEO · CH · 13/11', _b14 % ('final: <@425356695309516810> vs <@897942226955563068>',
                                                        _dc + '1074328197400887388/1222379620494741604/1571061445796302879'))
    ok(_lc(*_cch) == '656', 'COMPE CHOP NUEVO CEO (CH, 13/11): su link es un mensaje del #656, y la final con menciones no '
                            'lo contradice')
    ok(_lc('COMPE CHOP NUEVO CEO · CH · 13/11', _b14 % ('final: SWEET P 🇪🇸 vs Rife 🇦🇷', _cch[1].rsplit(' · ', 1)[-1]))
       is None, 'pero una final con nombres que el evento no tiene lo contradice, y no se cierra: el link puede ser de otra '
                'llave con la misma clave, como la #7 de LKR con el #601')
    # 🔴 (revisión del frente, 20/11/2026) LO QUE NINGÚN CASO DE ARRIBA PONÍA EN ROJO, cada condición sola:
    #   · el servidor: Cuentas Pendientes V.1 con «CEU» en el detalle no es el #435 de FFA (las de CEU contra el #454
    #     las frenaban también el link y la fecha);
    #   · dos eventos que calzan, ninguno; el evento sin campeón, ninguno; una sola batalla que no es la final, ninguno;
    #   · la final sola con el mismo nombre, a semanas, ninguno (`SOLA_FINAL_DIAS`): RANKED 1 del 10/11 sí es el #627 del
    #     12/11, pero no uno del 20/10;
    #   · la fila adentro de una batalla de equipos, ninguno: DESGRACIAS CON TöKĪØ V.1 (FFA, 23/09) contra el #349 EL
    #     RAP FECHA 5 (FFA, 22/09, un 3v3), donde «Hassan vs PichulaMc» son compañeros. La triple de Cuentas Pendientes
    #     V.1 sí sigue (arriba)
    ok(_lc(_cp[0].replace(' · FFA · ', ' · CEU · '), _cp[1]) is None,
       'Cuentas Pendientes V.1 con «CEU» no es el #435: es de FFA (sólo cambia el servidor)')
    ok(_lc(*_cp, ll=dict(_l14, **{'999': _l14['435']})) is None,
       'si dos eventos tienen esas batallas, ninguno: ante la duda, la pregunta queda')
    ok(_lc(*_cp, ll=dict(_l14, **{'435': dict(_l14['435'], tabla=[['Aldre', 'Subcampeón', 1]])})) is None,
       'ni un evento sin campeón: lo que la pregunta pregunta es justamente eso')
    ok(_lc('Cuentas Pendientes V.1 · FFA · 09/10', _b14 % ('cuartos: MAKMAH vs tenor', _ffa + '1/2')) is None,
       'una sola batalla que no es la final no alcanza: dos personas que se cruzaron en cuartos no son un evento')
    ok(_lc(_rk1[0].replace('10/11', '20/10'), _rk1[1]) is None,
       'la final sola con el mismo nombre, pero a 23 días (20/10 contra el #627 del 12/11): otro evento')
    _l349 = dict(_l14, **{'349': _ev('EL RAP FECHA 5', 'FFA', '22/09', [_ffa + '1487207377601040516/1553000000000000001'],
                                     [('Semifinales', [(('Hassan, PichulaMc, Neo', '.SosaATR, papa, BNA'), 'Hassan, PichulaMc, Neo', ''),
                                                       (('makma, tam, agus', 'yinn, Provenza, Six'), 'makma, tam, agus', '')]),
                                      ('Final', [(('makma, tam, agus', 'Hassan, PichulaMc, Neo'), 'makma, tam, agus', '')])],
                                     'makma')})
    _352 = ('DESGRACIAS CON TöKĪØ V.1 · FFA · 23/09', _b14 % ('semifinales: Hassan vs PichulaMc | semifinales: makma vs tam',
                                                             _ffa + '1/3'))
    ok(_lc(*_352, ll=_l349) is None,
       'DESGRACIAS CON TöKĪØ V.1 (FFA, 23/09) no es el #349 EL RAP FECHA 5 (22/09): «Hassan vs PichulaMc» está adentro de '
       'su 3v3, pero ahí son compañeros')
    # (y en una triple de equipos, dos de la misma banda tampoco: cada lado de la fila, otra banda)
    _t3 = 'triple (3 bandas)'
    _l800 = {'800': _ev('TRIPLES DE A DOS', 'FFA', '01/11', [], [('Cuartos', [
        (('Ana, Bea', 'Cid, Dan'), 'Ana, Bea', _t3), (('Ana, Bea', 'Eva, Fer'), 'Ana, Bea', _t3),
        (('Gus, Hal', 'Ivo, Jon'), 'Gus, Hal', _t3), (('Gus, Hal', 'Kim, Leo'), 'Gus, Hal', _t3)])], 'Ana')}
    ok(_lc('X · FFA · 01/11', _b14 % ('cuartos: Ana vs Cid | cuartos: Gus vs Ivo', _ffa + '1/4'), _l800) == '800'
       and _lc('X · FFA · 01/11', _b14 % ('cuartos: Ana vs Bea | cuartos: Gus vs Ivo', _ffa + '1/4'), _l800) is None,
       'en una triple de equipos, una fila con dos de bandas distintas está; con dos de la misma banda (compañeros), no')
    _op = ('ONE PIECE - REGRESO A SABAODY RANGO C · FFA · 30/09', 'la publicó luffy_0308, que nunca había publicado una '
           'llave. NO se sumó nada. · ' + _ffa + '1487207377601040516/1554721194614333482')
    _frp = ('Fecha Rempalago Vol. 64 compe express por plata · FFA · 11/10', 'la publicó colesito. NO se sumó nada. · '
            + _ffa + '1487207377601040516/1558963593406587072')
    _lin = ('- LIGA INMORTAL - · FRZ · 12/11', 'es casi la misma llave que la #625 (misma final o las mismas batallas, FRZ): '
            'parece la misma cargada dos veces. Si es otro evento, «Sí cuenta». NO se sumó nada. · '
            + _dc + '838593179187544064/838595860275003402/1570624328968699945')
    ok(_lc(*_op) == '378' and _lc(*_frp) == '456' and _lc(*_lin) is None,
       'el Evento dudoso: ONE PIECE (FFA, 30/09) es el #378 por su mensaje, Fecha Rempalago Vol. 64 (FFA, 11/10) el #456, '
       'que no tiene links con qué comparar, y la copia de - LIGA INMORTAL - (FRZ, 12/11) no es el #625: es otro mensaje')
    _viejo = {k: _SG[k] for k in list(_SG) if k == 'cargadas' or (isinstance(k, tuple) and k[0] == 'canon')}
    try:
        _SG['cargadas'] = _pm(_l14)
        for _sv in ('FDS', 'DDS', 'CEU', 'FFA', 'CH', 'FRZ'):
            _SG[('canon', _sv)] = _c14(_sv)
        _BRACKETS.clear()
        _vr = [_resuelto_ya({'Tipo': t, 'Estado': 'Pendiente', 'Origen': 'llaves de Discord', 'Detalle': d,
                             'Posible match': m}, r)
               for t, (d, m) in (('Bracket incompleto', _rsg1), ('Bracket incompleto', _mini), ('Evento dudoso', _ceu27),
                                 ('Bracket incompleto', _rbb), ('Bracket incompleto', _rk1), ('Evento dudoso', _op))]
        ok(_vr[:4] == ['', '', '', ''] and '#627' in _vr[4] and '#378' in _vr[5],
           'en la barrida: las cuatro siguen abiertas, y RANKED 1 y ONE PIECE se cierran  (%s | %s)' % (_vr[4], _vr[5]))
        # ⏰ LA SIN TÍTULO RENOMBRADA NO SE CIERRA POR EL CAMPEÓN DE OTRO DÍA (revisión del frente, 20/11/2026). «(sin
        # titulo) 9:49 PM · LKR · 10/11» es la de SWEET P; un «(sin titulo) 9:49 PM» de LKR del 02/12 con campeón no es
        # ella: ni por el link, ni por las batallas, ni por el nombre (no cuenta como nombre)
        _st949 = ('(sin titulo) 9:49 PM · LKR · 10/11',
                  _b14 % ('final: SWEET P 🇪🇸 vs Rife 🇦🇷 | semifinales: SWEET P 🇪🇸 vs LOBO E. | semifinales: RIFE vs '
                          'TEOREMA', _dc + '1558611504046153750/1560645507095728278/1569906887166529648'))
        _l949 = dict(_l14, **{'712': _ev('(sin titulo) 9:49 PM', 'LKR', '02/12', [], [('Final', [(('Mecha', '99'), 'Mecha', '')])],
                                         'Mecha')})
        _SG['cargadas'] = _pm(_l949)
        _SG[('canon', 'LKR')] = _c14('LKR')
        _HOJAS.update({'ep': [['712', '(sin titulo) 9:49 PM', 'LKR', '02/12']], 'res': [['712', '', '', '', 'Mecha', '', 'Campeón']]})
        ok(all(_resuelto_ya({'Tipo': t, 'Estado': 'Pendiente', 'Origen': 'llaves de Discord', 'Detalle': d,
                             'Posible match': m}, r) == ''
               for t, d, m in (('Bracket incompleto',) + _st949, ('Evento dudoso',) + _st949,
                               ('Llave sin resolver', '(sin titulo) 9:49 PM', ''), ('Llave sin resolver', '(sin titulo)', ''))),
           'la renombrada «(sin titulo) 9:49 PM» (LKR, 10/11) no se cierra por el campeón de otra con su nombre (02/12): ni '
           'el bracket, ni el evento dudoso, ni la «Llave sin resolver», que sólo trae el nombre')
        _HOJAS.clear()
    finally:
        for k in [k for k in list(_SG) if k == 'cargadas' or (isinstance(k, tuple) and k[0] == 'canon')]:
            _SG.pop(k, None)
        _SG.update(_viejo)

    # el alta, por Discord ID
    ok(_did('JOVEN E R E M I T A⚕️ = 1266639530291') == '1266639530291'
       and _did('sin id') == '', 'el Discord ID sale del detalle de un alta')
    _LISTA['d'] = {'554330098812059679': 'La Loquita [Uma Cryu]'}
    v = _resuelto_ya({'Tipo': 'alta', 'Estado': 'Pendiente',
                      'Detalle': 'Catarsis = 554330098812059679'}, r)
    ok('La Loquita' in v, 'un alta cuyo ID ya está en la Lista se cierra, y dice con qué nombre')
    ok(_resuelto_ya({'Tipo': 'alta', 'Estado': 'Pendiente',
                     'Detalle': 'Otro = 111222333444555666'}, r) == '',
       'y uno cuyo ID no está, sigue abierto')
    _LISTA.clear()

    # 🔑 el aviso de ESCALA que ya no pasa (COMPE DEL VACILE 1, 28/09/2026)
    _ESC.update({'llaves': {'368': {'escala': '16+'}, '370': {'escala': '8-15'}},
                 'tablas': {'16+': {'octavos': 1250}, '8-15': {'cuartos': 1250}}})
    av = 'ESCALA: la ronda «octavos» no tiene valor en la escala 8-15 y sus eliminados cobran 0 — revisar'
    v = _resuelto_ya({'Tipo': 'Evento dudoso', 'Estado': '', 'Origen': 'evento #368', 'Detalle': av}, r)
    ok('16+' in v and '1250' in v, 'un aviso de ESCALA se cierra si el evento se volvió a cargar con otra escala que sí paga  (%s)' % v)
    ok(_resuelto_ya({'Tipo': 'Evento dudoso', 'Estado': '', 'Origen': 'evento #370', 'Detalle': av}, r) == '',
       'y sigue abierto si la escala es la misma')
    ok(_resuelto_ya({'Tipo': 'Evento dudoso', 'Estado': '', 'Origen': 'evento #368',
                     'Detalle': 'SUMA: algo que no se reproduce'}, r) == '',
       'y los demás avisos del motor no se cierran solos')
    _ESC.clear()
    # ⚖️ «Dos llaves» (19/11/2026): se cierra sola sólo si el evento igual se cargó —las dos llaves pasaron a coincidir—
    _tc = globals()['_tiene_campeon']
    globals()['_tiene_campeon'] = lambda n, sv=None, fecha=None: n == 'DOS'
    try:
        _dl = {'Tipo': 'Dos llaves', 'Estado': '', 'Origen': 'llaves de Discord'}
        ok(_resuelto_ya(dict(_dl, Detalle='DOS · URBF · 03/11'), r) == 'el evento ya se cargó'
           and _resuelto_ya(dict(_dl, Detalle='OTRA · URBF · 03/11'), r) == ''
           and _resuelto_ya(dict(_dl, Detalle='(sin titulo) · URBF · 03/11'), r) == '',
           'dos llaves: la pregunta se cierra sola sólo si el evento ya se cargó (y nunca la de una llave sin título)')
        # 🔒 y la de un evento que YA estaba cargado cuando se preguntó (#556 y #564, 20/11/2026) no se cierra sola
        ok(_resuelto_ya(dict(_dl, Origen='llaves de Discord · ya cargado con #veredictos',
                             Detalle='DOS · URBF · 03/11'), r) == '',
           'dos llaves: la de un evento que ya estaba cargado (con la de #veredictos) no se cierra por tener campeón')
    finally:
        globals()['_tiene_campeon'] = _tc
    # ⚠️ y por nombre, servidor Y fecha (20/11/2026): PRITTY FREE se jugó seis veces en FFA. Con `Eventos Procesados` y
    # `Resultados` de mentira, la del 05/10 tiene campeón y la del 12/10 todavía no
    _hj = dict(_HOJAS)
    try:
        _HOJAS.clear()
        _HOJAS.update({'ep': [['402', 'PRITTY FREE', 'FFA', '05/10'], ['610', 'PRITTY FREE', 'FFA', '12/10']],
                       'res': [['402', '', '', '', '', 'Ana', 'Campeón', '']]})
        _dl = {'Tipo': 'Dos llaves', 'Estado': '', 'Origen': 'llaves de Discord'}
        ok(_resuelto_ya(dict(_dl, Detalle='PRITTY FREE · FFA · 05/10'), r) == 'el evento ya se cargó'
           and _resuelto_ya(dict(_dl, Detalle='PRITTY FREE · FFA · 12/10'), r) == ''
           and _resuelto_ya(dict(_dl, Detalle='PRITTY FREE · DDF · 05/10'), r) == '',
           'dos llaves: dos eventos con el mismo nombre y otra fecha (PRITTY FREE): se cierra sólo la que tiene campeón')
    finally:
        _HOJAS.clear()
        _HOJAS.update(_hj)
    try:
        import decidir as _DC
        ok(set(_DC.GRUPO) == set(TIPOS), 'los tipos son los mismos que pregunta ✅ Decidir')
    except Exception as e:                               # noqa: BLE001
        ok(False, 'no pude comparar con decidir.GRUPO (%s)' % str(e)[:50])

    # 🔴 LO NUEVO VA DEBAJO DE LA ÚLTIMA FILA, NUNCA ENCIMA. Una hoja de
    # mentira con la columna A vacía —como la de verdad— y un hueco.
    global _pedir, _hoja, _filas_con_n
    _p, _h, _f = _pedir, _hoja, _filas_con_n
    pedidos = []

    class _H(object):
        fila_datos = 2
    try:
        _pedir = lambda metodo, cola, **kw: pedidos.append((metodo, cola, kw)) or {}   # noqa: E731
        _hoja = lambda: _H()                                                           # noqa: E731
        _filas_con_n = lambda h: [(2, ['', 'Nombre desconocido', 'x', 'Ana']),         # noqa: E731
                                  (3, ['', 'Alias posible', 'backfill', 'AKA Bea']),
                                  (7, ['', 'alta', 'bot', 'Cyn = 1'])]
        n = anotar_varios([('Batalla sin ganador', 'llaves', 'E · FFA · 26/09 · octavos · A 🆚 B', ''),
                           ('Nombre desconocido', 'x', 'Ana', '')])
    finally:
        _pedir, _hoja, _filas_con_n = _p, _h, _f
    puts = [c for m, c, _kw in pedidos if m == 'PUT']
    ok(n == 1 and len(puts) == 1 and 'A8%3AH8' in puts[0].replace(':', '%3A'),
       'lo nuevo va debajo de la última fila con datos (la 8), aunque la columna A esté vacía')
    ok(not any(':append' in c for _m, c, _kw in pedidos),
       'y sin `append`: la API buscaba la tabla en la columna A, vacía, y escribía encima')

    # 🏆 la pregunta del campeón que ya no calza se reabre, sólo si se cerró con «ganó X…campeón» (14/10/2026)
    pedidos[:] = []
    try:
        _pedir = lambda metodo, cola, **kw: pedidos.append((metodo, cola, kw)) or {}   # noqa: E731
        _hoja = lambda: _H()                                                           # noqa: E731
        _filas_con_n = lambda h: [                                                     # noqa: E731
            (4, ['', 'Bracket incompleto', 'llaves', 'X · FFA · 22/09', 'viejo', 'Resuelto',
                 'ganó ANA: entra como campeón en la corrida siguiente', 'Dlx']),
            (5, ['', 'Bracket incompleto', 'llaves', 'Y · FFA · 22/09', 'viejo', 'Resuelto', 'evento: no cuenta', 'Dlx'])]
        n = reabrir_varios([('Bracket incompleto', 'llaves', 'X · FFA · 22/09', 'nuevo'),
                            ('Bracket incompleto', 'llaves', 'Y · FFA · 22/09', 'nuevo')])
    finally:
        _pedir, _hoja, _filas_con_n = _p, _h, _f
    ok(n == 1 and pedidos and pedidos[0][2]['json']['data'][0]['values'] == [['nuevo', 'Pendiente', '', '']],
       'la pregunta del campeón que ya no calza vuelve, con las batallas de ahora; la que se cerró con otra cosa, no')

    # 🔴 LA BATALLA SE CIERRA CON UNA PRUEBA, NO PORQUE FALTÓ DE LA LISTA (19/11/2026). Los casos de la auditoría, con
    # eventos cargados de mentira (los de verdad, recortados) y sin las decisiones de verdad: no cambian con el ciclo
    import decidir as _DC
    _db, _dev, _dds = _DC.decision_batalla, _DC.decision_evento, _DC._decisiones
    _sg, _cer = dict(_SG), list(_CERRADOS)
    _lk = 'no aparece nadie después · https://discord.com/channels/%s'
    _630 = 'ELITE FESTIVAL VOL. 1 · ACAD · 13/11 · octavos · caliz 🇲🇽 🆚 erian 🇵🇦 🆚 KRAVITZ 🇦🇷'
    _630v = 'ELITE FESTIVAL VOL. 1 · ACAD · 13/11 · octavos · Calíz 🇲🇽 🆚 erian 🆚 KRAVITZ 🇦🇷'
    _387 = 'MIDNIGHT MIAMI · DDF · 01/10 · cuartos · MINIBOY🇨🇱 🆚 NEXUZ🇵🇪'
    _415 = 'NOCHE DE BOOMBAP · DDF · 06/10 · semifinales · ERIAN🇱🇰 🆚 CrisZJ🇵🇪'
    _ll = {'630': {'nombre': 'ELITE FESTIVAL VOL. 1', 'sv': 'ACAD', 'fecha': '13/11',
                   'links': ['https://discord.com/channels/765045834647339038/1309234583023124531/1570917198128615515'],
                   'rondas': [{'r': 'Octavos', 'b': [[['caliz 🇲🇽', 'erian 🇵🇦', 'KRAVITZ 🇦🇷'], '',
                                                      'sin ganador: espera en ✅ Decidir']]}]},
           '387': {'nombre': 'MIDNIGHT MIAMI', 'sv': 'DDF', 'fecha': '01/10', 'links': [],
                   'rondas': [{'r': 'Cuartos', 'b': [[['MINIBOY🇨🇱', 'NEXUZ🇵🇪'], '', 'sin ganador: espera en ✅ Decidir']]}]},
           # la copia del #415: la misma semi ganada («Erian») y escrita otra vez sin ganador
           '415': {'nombre': 'NOCHE DE BOOMBAP', 'sv': 'DDF', 'fecha': '06/10', 'links': [],
                   'rondas': [{'r': 'Semifinales', 'b': [[['Erian', 'CrisZJ'], 'Erian', ''],
                                                          [['erian 🇵🇦', 'CrisZJ🇵🇪'], '', 'sin ganador: espera en ✅ Decidir']]}]}}
    try:
        _DC.decision_batalla = lambda det: None
        # (y sin las decisiones de evento de verdad: «no cuenta» y lo sacado, ver `no_cuenta_ya()`)
        _DC.decision_evento, _DC._decisiones = (lambda ev, sv, fe: None), (lambda: {})
        _SG['cargadas'] = (_ll, {'1570917198128615515': {'630'}})
        # la lista de c9a9bf205 (17/11, 3:34 PM ET): fresca y SIN la batalla del #630
        _SG['lista'] = {'COMPE CHOP NUEVO CEO · CH · 13/11 · octavos · Gocho 🆚 Eze'}
        _ABIERTAS.clear()
        v = _resuelto_ya({'Tipo': 'Batalla sin ganador', 'Estado': 'Pendiente', 'Detalle': _630,
                          'Posible match': _lk % '765045834647339038/1309234583023124531/1570917198128615515'}, r)
        ok(v == '', 'el #630 (ACAD, 13/11) faltó de la lista de UNA corrida y su evento cargado la tiene sin ganador: '
                    'sigue abierta (era «%s»)' % LLAVE_DICE)
        ok(_resuelto_ya({'Tipo': 'Batalla sin ganador', 'Estado': '', 'Detalle': _387, 'Posible match': ''}, r) == '',
           'el #387 MIDNIGHT MIAMI (DDF, 01/10): su llave ya no se lee, pero no ganó nadie — sigue abierta, y R25 la '
           'paga a los 28 días')
        ok(_resuelto_ya({'Tipo': 'Batalla sin ganador', 'Estado': '', 'Posible match': '',
                         'Detalle': 'X · FFA · 01/10 · octavos · A 🆚 B'}, r) == '',
           'ni la de un evento que no está cargado: faltar de la lista no es una prueba')
        v = _resuelto_ya({'Tipo': 'Batalla sin ganador', 'Estado': '', 'Detalle': _415, 'Posible match': ''}, r)
        ok(v.startswith(LLAVE_DICE) and '#415' in v,
           'la que el evento cargado tiene ganada (la copia del #415) sí se cierra, y dice dónde  (%s)' % v)
        _SG['lista'] = {_415}
        ok(_resuelto_ya({'Tipo': 'Batalla sin ganador', 'Estado': '', 'Detalle': _415, 'Posible match': ''}, r) == '',
           'salvo que el lector la siga trayendo sin ganador: esa copia la cierra R4 escribiendo «No se jugó»')
        _SG['lista'] = {'COMPE CHOP NUEVO CEO · CH · 13/11 · octavos · Gocho 🆚 Eze'}
        _DC.decision_batalla = lambda det: 'NEXUZ🇵🇪' if det == _387 else None
        ok(_resuelto_ya({'Tipo': 'Batalla sin ganador', 'Estado': '', 'Detalle': _387, 'Posible match': ''},
                        r).startswith('decidido'), 'y la decidida, como siempre')
        _DC.decision_batalla = lambda det: None
        # 🔤 la misma batalla escrita de otra manera: la vieja se cierra sólo si la nueva está abierta Y en la lista
        _SG['lista'] = {_630}
        _ABIERTAS.update({_DC.clave_batalla(_630): {_630, _630v}})
        v = _resuelto_ya({'Tipo': 'Batalla sin ganador', 'Estado': '', 'Detalle': _630v, 'Posible match': ''}, r)
        ok(v.startswith('la misma batalla sigue abierta'),
           'el #630 escrito «Calíz 🆚 erian» se cierra porque «caliz 🇲🇽 🆚 erian 🇵🇦» sigue abierta  (%s)' % v)
        ok(_resuelto_ya({'Tipo': 'Batalla sin ganador', 'Estado': '', 'Detalle': _630, 'Posible match': ''}, r) == '',
           'y la nueva, que el lector trae, no')
        _ABIERTAS.clear()
        ok(_resuelto_ya({'Tipo': 'Batalla sin ganador', 'Estado': '', 'Detalle': _630v, 'Posible match': ''}, r) == '',
           'sin la otra abierta, la vieja tampoco se cierra')
        # ❤️ el 5 vidas sale de la lista cuando sale de la memoria de #veredictos (`escuchar.VER_DIAS`): eso sí cierra
        ok(_resuelto_ya({'Tipo': 'Batalla sin ganador', 'Estado': '', 'Posible match': '',
                         'Detalle': 'MAÑANA DE LLUVIA · FFA · 07/10 · 5 vidas, batalla 3 · A 🆚 B'}, r).startswith('el 5 vidas'),
           'el 5 vidas que ya no está en la lista se cierra, y la razón no dice que la llave lo resolvió')

        # 🔁 R4 LA TIENE QUE VER (revisión del frente, 20/11/2026): la copia que el lector sigue trayendo se le deja a R4 sólo
        # si `decidir.copia_de()` la encuentra. El #412 PRITTY FREE CLASIFICATORIA 3 (FFA, 05/10) se encuentra por el link
        # y su pregunta se llama «PRITTY FREE 3»: R4, que busca por el nombre, no la ve, y un «Ganó» la contaba dos veces
        _SG[('canon', 'DDF')] = _SG[('canon', 'FFA')] = lambda x: _DC.norm(_DC._sin_bandera(_DC.lado_limpio(x)))
        _lpf = 'https://discord.com/channels/1468472442925092958/1487207377601040516/1556862363834253344'
        _412 = 'PRITTY FREE 3 · FFA · 05/10 · cuartos · Zignos 🆚 six'
        _ll['412'] = {'nombre': 'PRITTY FREE CLASIFICATORIA 3', 'sv': 'FFA', 'fecha': '05/10', 'links': [_lpf],
                      'rondas': [{'r': 'Cuartos', 'b': [[['Six', 'Zignos'], 'Six', '']]}]}
        _SG['cargadas'] = (_ll, {'1570917198128615515': {'630'}, _lpf.rsplit('/', 1)[-1]: {'412'}})
        _SG['lista'] = {_412, _415}
        ok(_resuelto_ya({'Tipo': 'Batalla sin ganador', 'Estado': '', 'Detalle': _412, 'Posible match': _lk % _lpf[29:]},
                        r).startswith(LLAVE_DICE),
           'la del #412 (FFA, 05/10), que el lector sigue trayendo y R4 no ve como copia, se cierra con la prueba')
        _SG['lista'] = None
        ok(_resuelto_ya({'Tipo': 'Batalla sin ganador', 'Estado': '', 'Detalle': _415, 'Posible match': ''}, r) == '',
           'y con la lista vieja (None), la copia del #415 que R4 sí ve se le deja a R4: barrer a las 8 AM ET no la cierra '
           'para que el ciclo la reabra')
        # 🔎 lo que dice el evento cargado, por el canon del ranking y sin otra «(sin titulo)»
        _l597 = 'https://discord.com/channels/1558611504046153750/1560645507095728278/1569438907714769002'
        _597 = 'RED BULL COLOMBIA · LKR · 09/11 · cuartos · Majiztral 🇨🇴 🆚 RICARD'
        _ll597 = {'597': {'nombre': 'RED BULL COLOMBIA', 'sv': 'LKR', 'fecha': '09/11', 'links': [_l597],
                          'rondas': [{'r': 'Cuartos', 'b': [[['Majiztral', 'Richard'], 'Richard', '']]}]}}
        _SG['cargadas'] = (_ll597, {_l597.rsplit('/', 1)[-1]: {'597'}})
        _ck = lambda s: {'ricard': 'richard'}.get(_DC.norm(s), _DC.norm(s))          # noqa: E731
        ok(lo_que_dice_la_cargada(_597, _lk % _l597[29:], canon=_ck) == ('ganador', '597')
           and lo_que_dice_la_cargada(_597, _lk % _l597[29:], canon=lambda s: s) == ('', '597'),
           '«Majiztral 🆚 RICARD» (#597, LKR, 09/11) está ganada en el evento cargado como «Majiztral vs Richard»: lo dice '
           'el canon del ranking (RICARD es Richard); sin el canon, no')
        _lst1 = 'https://discord.com/channels/1558611504046153750/1560645507095728278/1569906887166529648'
        _st = '(sin titulo) · LKR · 10/11 · semifinales · SWEET P 🇪🇸 🆚 Rife 🇦🇷'
        _SG['cargadas'] = ({'601': {'nombre': '(sin titulo)', 'sv': 'LKR', 'fecha': '10/11', 'links': [_l601],
                                    'rondas': [{'r': 'Semifinales', 'b': [[['SWEET P', 'Rife'], 'Rife', '']]}]}},
                           {_l601.rsplit('/', 1)[-1]: {'601'}})
        ok(lo_que_dice_la_cargada(_st, _lk % _lst1[29:], canon=_ck) == ('', None),
           'y una «(sin titulo)» de LKR del 10/11 con el link de otra llave no se prueba con el #601, aunque sea la única '
           'cargada ese día con ese nombre: el 10/11 LKR tuvo cinco llaves sin título')
        _SG['cargadas'] = (_ll, {'1570917198128615515': {'630'}, _lpf.rsplit('/', 1)[-1]: {'412'}})

        # 🚫 EL EVENTO QUE NO CUENTA (revisión del frente, 20/11/2026): ver `no_cuenta_ya()`
        _dnm = 'DENME MODERADOR LPM · URBF · 27/09 · cuartos · No quiero rapia 🇲🇽 🆚 Agustín 🇨🇱 🆚 Cinexfilo'
        _chl = 'COMPE CHILL · URBF · 12/10 · final · AXL EVANS 🆚 COLOSO'
        _ldn = 'https://discord.com/channels/1467763447117778989/1511963625793912892/1553957529648767098'
        _dec = {'eventos': {'DENME MODERADOR LPM · URBF · 27/09': {'decision': 'no cuenta'}},
                'sacar': {'463': {'es': None, 'nombre': 'COMPE CHILL', 'sv': 'URBF', 'fecha': '12/10',
                                  'por': 'Claude (no es un evento)'}}}
        _can = {'eventos': {'1': {'n': 'LA REDENCION', 'llave': _ldn.rsplit('/', 1)[-1]}}}
        _vacio = ({}, {})
        ok(no_cuenta_ya(_dnm, '', _dec, {}, _vacio).startswith('su evento no cuenta')
           and '#463' in no_cuenta_ya(_chl, '', _dec, {}, _vacio)
           and no_cuenta_ya('X · URBF · 27/09 · final · A 🆚 B', _lk % _ldn[29:], {}, _can, _vacio).startswith('su llave'),
           'DENME MODERADOR LPM (URBF, 27/09) no cuenta, COMPE CHILL (URBF, 12/10) es el #463 sacado, y la llave borrada '
           '(`cancelados.json`) tampoco: las tres se cierran')
        ok(no_cuenta_ya(_chl, '', _dec, {}, ({'480': {'nombre': 'COMPE CHILL', 'sv': 'URBF', 'fecha': '12/10'}}, {})) == ''
           and no_cuenta_ya(_412, _lk % _lpf[29:], {'eventos': {'PRITTY FREE 3 · FFA · 05/10': {'decision': 'no cuenta'}}},
                            {}, _SG['cargadas']) == '',
           'pero no si un evento cargado se llama igual ese día (el #534 sacado era el #480 otra vez), ni si el link es '
           'la llave de un evento cargado (PRITTY FREE 3 es el nombre del #417 sacado; su batalla, del #412)')
        _de0 = _DC.decision_evento
        try:
            _DC.decision_evento = lambda ev, sv, fe: 'no cuenta' if ev == 'DENME MODERADOR LPM' else None
            ok(_resuelto_ya({'Tipo': 'Batalla sin ganador', 'Estado': '', 'Detalle': _dnm,
                             'Posible match': _lk % _ldn[29:]}, r).startswith('su evento no cuenta'),
               'en la barrida: la de DENME MODERADOR LPM se cierra (era «» con la prueba nueva, y quedaba para siempre)')
        finally:
            _DC.decision_evento = _de0

        # ↩️ lo que se cerró sin prueba, de vuelta
        _SG['lista'] = set()
        _fl = [(250, ['', 'Batalla sin ganador', 'llaves de Discord', _387, 'x', 'Resuelto', LLAVE_DICE, 'el ciclo']),
               (251, ['', 'Batalla sin ganador', 'llaves de Discord', _387.replace('NEXUZ🇵🇪', 'Nexuz'), 'x', 'Resuelto',
                      LLAVE_DICE, 'el ciclo']),
               (386, ['', 'Batalla sin ganador', 'llaves de Discord', _415, 'x', 'Resuelto', LLAVE_DICE, 'el ciclo']),
               (1348, ['', 'Batalla sin ganador', 'llaves de Discord', _630v, 'x', 'Resuelto', LLAVE_DICE, 'el ciclo']),
               (1514, ['', 'Batalla sin ganador', 'llaves de Discord', _630, 'x', 'Pendiente', '', ''])]

        class _Todos(object):
            """un resolvedor que conoce a todos menos a los de `no`"""
            def __init__(s, no=()):
                s.fallo, s.no = set(), set(no)

            def __call__(s, x):
                if x in s.no:
                    s.fallo.add(x)
                return x
        rb = reabrir_batallas(_fl, resolver=_Todos())
        ok([x[0] for x in rb] == [251] and '#387' in rb[0][2],
           'el #387 vuelve a ✅ Decidir porque su evento cargado la tiene sin ganador, una vez aunque esté escrita dos '
           '(la última); el #415, que la tiene ganada, no; y el #630, que ya tiene la nueva abierta, tampoco  (%s)' % rb)
        ok(reabrir_batallas([(250, _fl[0][1][:6] + ['decidido: ganó X', 'el ciclo'])]) == []
           and reabrir_batallas([(250, _fl[0][1][:7] + ['Dlx'])]) == []
           and reabrir_batallas([_fl[0]], no={(250, 'Batalla sin ganador')}) == [],
           'lo que se cerró con otra razón, lo que contestó Dlx y lo que deshizo en el Dashboard no se reabren')
        _DC.decision_batalla = lambda det: '(nadie siguió)'
        ok(reabrir_batallas([_fl[0]]) == [], 'ni lo que hoy ya tiene decisión')
        _DC.decision_batalla = lambda det: None
        # 👥 PERO LO QUE PAGARÍA SOLA UNA REGLA TIENE QUE SER A PERSONAS (revisión del frente, 20/11/2026). El #527 2v2 2
        # (FDS, 23/10), recortado: «okam🇨🇷 -sosa🇺🇾» está en sus «Sin integrantes» y «Scot 🇵🇪 - Sosa 🇺🇾 + mientras» no
        # lo sabe partir el motor; R22 y R25 los contestaban y el motor les pagaba 5.000 pts como si fueran personas
        _527 = '2v2 2 · FDS · 23/10 · cuartos · %s'
        _b527 = {'ok': 'Millonari-O 🇵🇾 + Last 🇺🇾 🆚 Lrs🇦🇷 + Artezzy 🇵🇪', 'sin': 'Sin límites 🇵🇪 + Vilca🇵🇪 🆚 okam🇨🇷 -sosa🇺🇾',
                 'scot': 'Revo🇻🇪 + xubaru🇻🇪 🆚 Scot 🇵🇪 - Sosa 🇺🇾 + mientras'}
        _ll['527'] = {'nombre': '2v2 2', 'sv': 'FDS', 'fecha': '23/10', 'links': [], 'sin': ['okam🇨🇷 -sosa🇺🇾'],
                      'rondas': [{'r': 'Cuartos', 'b': [[b.split(' 🆚 '), '', 'sin ganador: espera en ✅ Decidir']
                                                        for b in _b527.values()]}]}
        # (el de la Liga no sabe quién es «Scot 🇵🇪 - Sosa 🇺🇾» ni «mientras»: medido el 20/11 con `motor._resolvedor()`)
        _r527 = _Todos(['Scot 🇵🇪 - Sosa 🇺🇾', 'mientras', 'okam🇨🇷 -sosa🇺🇾'])
        _f527 = [(856 + i, ['', 'Batalla sin ganador', 'llaves de Discord', _527 % b, 'x', 'Resuelto', LLAVE_DICE,
                            'el ciclo']) for i, b in enumerate((_b527['sin'], _b527['ok'], _b527['scot']))]
        rb = reabrir_batallas(_f527, resolver=_r527)
        ok([x[0] for x in rb] == [857] and sorted(x[0] for x in _NO_REABRE) == [856, 858]
           and 'Sin integrantes' in dict((x[0], x[2]) for x in _NO_REABRE)[856],
           'del #527 vuelve sólo «Millonari-O + Last 🆚 Lrs + Artezzy»: el lado «okam -sosa» está en sus «Sin '
           'integrantes» y «Scot - Sosa» no es nadie para el motor; esas dos quedan para que las mire Dlx  (%s | %s)'
           % ([x[0] for x in rb], [(x[0], x[2][:40]) for x in _NO_REABRE]))
        # 🔢 y la «final» del #562 Freestyle Master Series ZZZ (LKR, 02/11), que son sus octavos leídos como final
        _ll['562'] = {'nombre': 'Freestyle Master Series ZZZ', 'sv': 'LKR', 'fecha': '02/11', 'links': [],
                      'rondas': [{'r': 'Final', 'b': [[['Calíz', 'Leonart'], 'Calíz', 'Walk-in 1: Leonar-T 🇲🇽'],
                                                      [['Hirex🇨🇴', 'teito 🇨🇴'], '', 'sin ganador: espera en ✅ Decidir'],
                                                      [['Keish🇪🇸', 'Chop 🇭🇳'], '', 'sin ganador: espera en ✅ Decidir']]}]}
        _f562 = [(1026, ['', 'Batalla sin ganador', 'llaves de Discord',
                         'Freestyle Master Series ZZZ · LKR · 02/11 · final · Hirex🇨🇴 🆚 teito 🇨🇴', 'x', 'Resuelto',
                         LLAVE_DICE, 'el ciclo'])]
        ok(reabrir_batallas(_f562, resolver=_Todos()) == [] and 'final del #562' in (_NO_REABRE or [('', '', '')])[0][2],
           'ni una de las «finales» del #562 (LKR, 02/11): su final tiene tres batallas distintas, está mal leída')
        _ll['562']['rondas'][0]['b'] = _ll['562']['rondas'][0]['b'][1:2]
        ok([x[0] for x in reabrir_batallas(_f562, resolver=_Todos())] == [1026],
           'con una sola batalla en la final, sí')
        for _k in ('527', '562'):
            _ll.pop(_k, None)
        # y la que vuelve a la lista con el mismo texto, desde `anotar_varios()` (el #630 a las 4:08 PM del 17/11)
        _SG['lista'] = {_630v}
        pedidos[:] = []
        _pedir = lambda metodo, cola, **kw: pedidos.append((metodo, cola, kw)) or {}   # noqa: E731
        _hoja = lambda: _H()                                                           # noqa: E731
        # (una fila que no existe: `anotar_varios()` mira también lo que Dlx deshizo en el Dashboard, que es de verdad)
        _filas_con_n = lambda h: [(91348, _fl[3][1])]                                  # noqa: E731
        _lst = globals()['_lista_sin_ganador']
        import motor as _MO
        _rs = _MO._resolvedor
        try:
            # ⚠️ `anotar_varios()` relee la lista del archivo (la escribe el lector justo antes): acá, la de mentira. Y el
            # resolvedor del motor, uno que conoce a todos (el de verdad cambia con la Lista)
            globals()['_lista_sin_ganador'] = lambda: {_630v}
            _MO._resolvedor = lambda: (_Todos(), 0)
            n = anotar_varios([('Batalla sin ganador', 'llaves de Discord', _630v, 'no aparece nadie después · L')])
        finally:
            globals()['_lista_sin_ganador'] = _lst
            _MO._resolvedor = _rs
        ok(n == 0 and [x[2]['json']['data'] for x in pedidos if x[0] == 'POST']
           == [[{'range': 'Pendientes!E91348:H91348', 'values': [['no aparece nadie después · L', 'Pendiente', '', '']]}]],
           'la que vuelve a la lista sin ganador y el ciclo había cerrado se reabre, en su fila y con el link de hoy')
        # 🧹 y `barrer()`, en UNA escritura: cierra lo que tiene prueba y reabre lo que el ciclo cerró sin ella (el #387,
        # 49 días cerrado con su evento cargado sin ganador). Filas que no existen, como arriba
        pedidos[:] = []
        _SG['lista'] = set()
        _CERRADOS[:] = [set()]
        _filas_con_n = lambda h: [(90250, _fl[0][1]),                                 # noqa: E731
                                  (90386, ['', 'Batalla sin ganador', 'llaves de Discord', _415, '', 'Pendiente', '', ''])]
        try:
            _MO._resolvedor = lambda: (_Todos(), 0)
            bb = barrer(dry=False)
        finally:
            _MO._resolvedor = _rs
        _dat = [x[2]['json']['data'] for x in pedidos if x[0] == 'POST']
        ok([(x[0], x[3][:10]) for x in bb] == [(90386, LLAVE_DICE[:10]), (90250, 'se reabre:')]
           and _dat == [[{'range': 'Pendientes!F90386:H90386', 'values': [['Resuelto', bb[0][3], 'el ciclo']]},
                         {'range': 'Pendientes!F90250:H90250', 'values': [['Pendiente', '', '']]}]],
           'barrer cierra la copia del #415, que el evento cargado tiene ganada, y reabre el #387 en la misma escritura')
    finally:
        _pedir, _hoja, _filas_con_n = _p, _h, _f
        _DC.decision_batalla, _DC.decision_evento, _DC._decisiones = _db, _dev, _dds
        _NO_REABRE[:] = []
        _SG.clear()
        _SG.update(_sg)
        _CERRADOS[:] = _cer
        _ABIERTAS.clear()
    # ↩️ barrer saltea sólo las filas que deshacer reabrió de verdad
    import shutil
    import tempfile
    _tmp, _base = tempfile.mkdtemp(), globals()['BASE']
    try:
        os.makedirs(os.path.join(_tmp, 'datos'))
        with io.open(os.path.join(_tmp, 'datos', 'decidir_solas.json'), 'w', encoding='utf-8') as f:
            json.dump({'solas': [{'id': 'a', 'tipo': 'alta', 'filas': [5, 6], 'reabiertas': [5], 'deshecha': 1},
                                 {'id': 'b', 'tipo': 'alta', 'filas': [8], 'deshecha': 1},
                                 {'id': 'c', 'tipo': 'alta', 'filas': [9], 'reabiertas': [9]}]}, f)
        globals()['BASE'] = _tmp
        ok(_deshechas_filas() == {(5, 'alta')},
           'barrer saltea sólo lo que deshacer reabrió de verdad: las filas que no tocó siguen como cualquiera')
    finally:
        globals()['BASE'] = _base
        shutil.rmtree(_tmp, ignore_errors=True)

    # 🔁 EL NOMBRE QUE VUELVE DESPUÉS DE CERRADA SU PREGUNTA (auditoría de los lectores, 19/11/2026). Las filas son las de
    # `Pendientes` del 20/11, con su número y su resolución recortada. Ver `nombre_que_vuelve()`
    _nd, POR_DLX = 'Nombre desconocido', 'Dlx (✅ Decidir)'

    def _fp(n, det, res, por, estado='Resuelto'):
        return ['', _nd, 'evento #%s' % n, det, '', estado, res, por]
    _r21d = _fp(574, 'dyzzcord🇨🇱', 'Es Dyzz (en este evento) — la cuenta @dyzzmc · en la Lista: Dyzz se anotó como '
                '«dyzzcord» para ese evento', 'el ciclo (R21)')
    _r21l = _fp(619, 'LARRIX🇦🇷', 'Es Terry (en este evento) — la cuenta @terry_0053 · en la Lista: Terry se anotó como '
                '«LARRIX» para ese evento', 'el ciclo (R21)')
    _aku = _fp(425, 'Akutagawa🇹🇼', 'ya no está en ningún resultado: el lector lo lee distinto, o ya es alias de alguien',
               'el ciclo')
    _res = _fp(450, 'Respawm🇭🇳', 'Ya no hace falta — ya no está en ningún resultado: el lector lo lee distinto, o ya es '
               'alias de alguien', 'el ciclo (cierre)')
    _r1 = _fp(605, 'X', 'Ya no hace falta — el #605 ya no está en Eventos Procesados', 'el ciclo (R1)')
    _r11 = _fp(425, 'G8', 'Ya no hace falta — ya no está en su evento (#425): el lector lo lee distinto', 'el ciclo (R11)')
    ok([_cierre_de_nombre(f) for f in (_r21d, _aku, _res, _r11, _r1)] == ['evento', 'ausente', 'ausente', 'ausente', 'evento'],
       'por qué se cerró: R21 y R1 son de UN evento; «ya no está en ningún resultado / en su evento», por ausencia')
    _no = [_fp(356, 'Teito🇨🇴', 'nuevo: queda con este nombre', POR_DLX),
           _fp(357, 'PROVENZAL 🇦🇷', 'alias de Provenza', POR_DLX),
           _fp(350, 'TRRR', 'troll: no cuenta (ya decidido)', 'el ciclo'),
           _fp(504, 'Edd🇮🇹', 'Es Dominick — alias de Dominick: estaba en la llamada del evento con ese nombre',
               'el ciclo (su cuenta de Discord) (Discord)'),
           _fp(363, 'KIRITO', 'el nombre ya resuelve', 'el ciclo'),
           _fp(574, 'dyzzcord🇨🇱', 'Es Dyzz (en este evento)', POR_DLX)]
    ok(all(_cierre_de_nombre(f) == '' for f in _no) and _cierre_de_nombre(_fp(350, 'KIPMC 🇧🇷', 'repetida de la fila 6',
                                                                              'el ciclo')) == 'copia',
       'y «nuevo», un alias, «troll», «el nombre ya resuelve» o lo que contestó Dlx (aunque diga «en este evento») son '
       'del NOMBRE; «repetida de la fila N», una copia')
    ok(nombre_que_vuelve([(1116, _r21d)], 587) == ('nueva', None)
       and nombre_que_vuelve([(1293, _r21l)], '620') == ('nueva', None),
       'dyzzcord (R21, #574) vuelve en el #587 (FFA, 07/11) y LARRIX (R21, #619) en el #620 (LKR, 05/11): fila nueva, y '
       'R21 mira la inscripción de ESE evento')
    ok(nombre_que_vuelve([(1116, _r21d)], 574) == (None, None),
       'en el #574 mismo, no: R21 ya dijo quién es en ese evento')
    ok(nombre_que_vuelve([(420, _aku)], 425) == ('reabrir', 420) and nombre_que_vuelve([(718, _res)], 599) == ('nueva', None),
       'Akutagawa (#425) volvió a su mismo evento: se reabre su fila (la 420); Respawm, cerrado en el #450, volvió en el '
       '#599: fila nueva')
    ok(nombre_que_vuelve([(9, _r1)], 605) == (None, None) and nombre_que_vuelve([(9, _r1)], 606) == ('nueva', None),
       'el evento que R1 dio por sacado no se reabre en sí mismo (R1 la cerraría cada hora); en otro evento, sí')
    ok(all(nombre_que_vuelve([(1116, _r21d), (2000, f)], 600) == (None, None) for f in _no)
       and nombre_que_vuelve([(55, _fp(350, 'KIPMC 🇧🇷', 'repetida de la fila 6', 'el ciclo'))], 350) == (None, None),
       'con una decisión sobre el nombre en cualquiera de sus filas, nada; y con sólo una copia, tampoco')
    # (la abierta, vuelta a «Pendiente» a mano con la resolución vieja todavía escrita: sin mirar el Estado parecería
    # cerrada por ausencia)
    ok(nombre_que_vuelve([(1116, _r21d), (1200, _res[:5] + ['Pendiente'] + _res[6:])], 600) == (None, None)
       and nombre_que_vuelve([(1116, _r21d), (1200, _fp(563, 'dyzzcord🇨🇱', '', '', 'Pendiente'))], 600) == (None, None),
       'y con una fila abierta, nada: una pregunta abierta por nombre (✅ Decidir cierra la segunda como «repetida»)')

    # 🔁 y en `anotar_varios()`: el #619 y el #620 de LKR llegan en el mismo lote, y la del #619 ya está cerrada por R21
    pedidos[:] = []
    try:
        _pedir = lambda metodo, cola, **kw: pedidos.append((metodo, cola, kw)) or {}   # noqa: E731
        _hoja = lambda: _H()                                                           # noqa: E731
        _filas_con_n = lambda h: [(1116, _r21d), (1293, _r21l), (420, _aku), (1092, _no[0]),   # noqa: E731
                                  (1203, _fp(563, '0223 🇧🇧', '', '', 'Pendiente'))]
        n = anotar_varios([(_nd, 'evento #619', 'LARRIX🇦🇷', ''), (_nd, 'evento #620', 'LARRIX🇦🇷', ''),
                           (_nd, 'evento #574', 'dyzzcord🇨🇱', ''), (_nd, 'evento #587', 'dyzzcord🇨🇱', ''),
                           (_nd, 'evento #425', 'Akutagawa🇹🇼', ''), (_nd, 'evento #400', 'Teito🇨🇴', ''),
                           (_nd, 'evento #574', '0223 🇧🇧', 'Geoka'), (_nd, 'evento #660', '__otro__', '')])
    finally:
        _pedir, _hoja, _filas_con_n = _p, _h, _f
    _put = [kw['json']['values'] for m, c, kw in pedidos if m == 'PUT']
    _post = [kw['json']['data'] for m, c, kw in pedidos if m == 'POST']
    ok(n == 3 and _put and [(x[2], x[3]) for x in _put[0]] == [('evento #620', 'LARRIX🇦🇷'), ('evento #587', 'dyzzcord🇨🇱'),
                                                               ('evento #660', '__otro__')],
       'anotar_varios: LARRIX en el #620 (no otra vez en el #619), dyzzcord en el #587 y el nombre nuevo; Teito («nuevo») '
       'y 0223 (pregunta abierta) no  (%s)' % [(x[2], x[3]) for x in (_put or [[]])[0]])
    ok(_post == [[{'range': 'Pendientes!F420:H420', 'values': [['Pendiente', '', '']]}]],
       'y la de Akutagawa (#425) se reabre en su fila, en una escritura')
    # ♻️ (02/01/2027) y si en ese evento no cobra nada, no volvió: ni se reabre ni se escribe otra fila. En un evento NUEVO
    # sí va la suya, una vez, para que R21 mire esa inscripción
    for _n_ev, _sin, _va in ((425, {('425', 'Akutagawa🇹🇼')}, 0), (425, {('640', 'Akutagawa🇹🇼')}, 1), (700, {('700', 'Akutagawa🇹🇼')}, 1)):
        pedidos[:] = []
        try:
            _pedir = lambda metodo, cola, **kw: pedidos.append((metodo, cola, kw)) or {}   # noqa: E731
            _hoja = lambda: _H()                                                           # noqa: E731
            _filas_con_n = lambda h: [(420, _aku)]                                         # noqa: E731
            anotar_varios([(_nd, 'evento #%d' % _n_ev, 'Akutagawa🇹🇼', '')], sin_fila=_sin)
        finally:
            _pedir, _hoja, _filas_con_n = _p, _h, _f
        ok(len([1 for m, c, kw in pedidos if m in ('POST', 'PUT')]) == _va,
           'cerrada por ausencia, en el #%d y sin cobrar en %s: %s' % (_n_ev, sorted(_sin)[0][0], 'se pregunta' if _va else 'queda cerrada'))
    # 🔢 (revisión del frente, 20/11/2026) pero con una abierta de otra grafía MÁS ABAJO («AKUTAGAWA🇹🇼», fila 900), reabrir
    # la 420 le cambiaba el id a esa pregunta (✅ Decidir le da el de la primera fila): va una fila nueva al final
    pedidos[:] = []
    try:
        _pedir = lambda metodo, cola, **kw: pedidos.append((metodo, cola, kw)) or {}   # noqa: E731
        _hoja = lambda: _H()                                                           # noqa: E731
        _filas_con_n = lambda h: [(420, _aku), (900, _fp(430, 'AKUTAGAWA🇹🇼', '', '', 'Pendiente'))]   # noqa: E731
        n = anotar_varios([(_nd, 'evento #425', 'Akutagawa🇹🇼', '')])
    finally:
        _pedir, _hoja, _filas_con_n = _p, _h, _f
    _put = [kw['json']['values'] for m, c, kw in pedidos if m == 'PUT']
    ok(n == 1 and not [1 for m, c, kw in pedidos if m == 'POST'] and _put
       and [(x[2], x[3]) for x in _put[0]] == [('evento #425', 'Akutagawa🇹🇼')]
       and 'A901' in [c for m, c, kw in pedidos if m == 'PUT'][0],
       'con «AKUTAGAWA🇹🇼» abierta abajo (fila 900), la de Akutagawa (#425) no se reabre arriba: fila nueva al final, y la '
       'pregunta conserva su id')

    # 🔁 `los_que_volvieron()`: lo que `Resultados` no resuelve, como lo manda `procesar_entrada.py`
    import espejo_t1 as _EJ
    _fu, _av = _EJ.fuente, globals()['anotar_varios']
    _mandado = []

    class _RV(object):
        padron = {}

        def __init__(s):
            s.fallo = set()

        def __call__(s, x):
            if x != 'Dyzz':                     # sólo Dyzz está en la Lista
                s.fallo.add(x)
            return x
    try:
        # (dyzzcord en dos eventos, el #587 y el #574: el set del resolvedor acumula, y sin sacarlo antes de medir el
        # segundo no se mandaba)
        _EJ.fuente = lambda hoja, quien='': [[587, '07/11', 'FFA', '16+', 'dyzzcord🇨🇱', '', 'Cuartos', 2500],
                                            [587, '07/11', 'FFA', '16+', 'Dyzz', 'cl', 'Campeón', 10000],
                                            [587, '07/11', 'FFA', '16+', 'dyzzcord🇨🇱', '', 'Cuartos', 0],
                                            [574, '02/11', 'CH', '16+', 'dyzzcord🇨🇱', '', 'Octavos', 1250],
                                            [425, '07/10', 'FFA', '16+', 'Akutagawa🇹🇼', '', 'Octavos', 1250]]
        globals()['anotar_varios'] = lambda dudas, dry=False: _mandado.extend(dudas) or 0
        los_que_volvieron(dry=True, resolver=_RV())
    except Exception as e:                               # noqa: BLE001
        _mandado.append(('error', str(e)[:60]))
    finally:
        _EJ.fuente = _fu
        globals()['anotar_varios'] = _av
    ok([(d[1], d[2]) for d in _mandado] == [('evento #587', 'dyzzcord🇨🇱'), ('evento #574', 'dyzzcord🇨🇱'),
                                            ('evento #425', 'Akutagawa🇹🇼')],
       'los_que_volvieron manda lo que el motor no resuelve, una vez por evento y nombre, también el mismo nombre en dos '
       'eventos  (%s)' % _mandado)
    # 🔁 y `main --barrer` la llama (revisión del frente, 20/11/2026): sin esa llamada la regla sólo actuaba al cargar un
    # evento, y con `k = 0` en su lugar `--auto` seguía en verde
    _br, _lv, _argv = globals()['barrer'], globals()['los_que_volvieron'], list(sys.argv)
    _llamadas = []
    try:
        globals()['barrer'] = lambda dry=True: _llamadas.append(('barrer', dry)) or []
        globals()['los_que_volvieron'] = lambda dry=True, resolver=None: _llamadas.append(('volvieron', dry)) or 0
        sys.argv[:] = ['pendientes.py', '--barrer']
        main()
    finally:
        globals()['barrer'], globals()['los_que_volvieron'] = _br, _lv
        sys.argv[:] = _argv
    ok(_llamadas == [('barrer', True), ('volvieron', True)],
       '`--barrer` barre y después manda los nombres que volvieron, en seco si es en seco  (%s)' % _llamadas)

    print('\n  %s\n' % ('todo ok' if not mal else '🔴 %d problema(s)' % mal))
    return 1 if mal else 0


def main():
    if '--auto' in sys.argv:
        return _self_check()

    if '--barrer' in sys.argv:
        # 🔴 LIMPIA LO QUE YA SE ARREGLO SOLO. Una cola llena de cosas
        # hechas se deja de leer, y entonces deja de existir.
        dry = '--aplicar' not in sys.argv
        print('\n══ BARRER LA COLA ══\n')
        c = barrer(dry=dry)
        if not c:
            print('   nada que cerrar: todo lo que hay sigue haciendo '
                  'falta\n')
        for n, tipo, det, por in c:
            print('   f%-4d %-20s %-34s  %s'
                  % (n, tipo, str(det)[:34], por))
        if c:
            _r = sum(1 for x in c if x[3].startswith('se reabre: '))
            print('\n   %d fila(s): %d se cierran y %d se reabren%s\n'
                  % (len(c), len(c) - _r, _r, '' if not dry else '  (simulacro: --aplicar)'))
        # 👀 Y LAS QUE NO SE REABREN PORQUE LAS TIENE QUE MIRAR DLX (revisión del frente, 20/11/2026): un lado que no es
        # nadie, una ronda mal leída. Ver `reabrir_batallas()`
        if _NO_REABRE:
            print('   👀 %d batalla(s) sin ganador que el ciclo cerró sin prueba y NO se reabren (para Dlx):' % len(_NO_REABRE))
            for n, det, por in _NO_REABRE:
                print('   f%-4d %-60s  %s' % (n, str(det)[:60], por))
            print('')
        # 🔁 Y LOS NOMBRES QUE VOLVIERON (19/11/2026), después de los cierres: ver `los_que_volvieron()`. ⚠️ Antes de
        # ✅ Decidir, que corre después en el mismo paso (2d): R21 contesta en esta misma corrida la fila que se abre.
        # Y en try: esto no puede tumbar la barrida
        try:
            print('\n   🔁 los nombres de `Resultados` que la cola no pregunta:')
            k = los_que_volvieron(dry=dry)
            print('   %d fila(s) nueva(s)%s\n' % (k, '' if not dry else '  (simulacro: --aplicar)'))
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ no pude revisar los nombres que volvieron (%s)\n' % str(e)[:80])
        return 0

    if '--probar' in sys.argv:
        print('\n══ PRUEBA: anotar y sacar ══\n')
        antes = len(leer())
        puso = anotar('Nombre desconocido', 'prueba', '__PRUEBA__', 'Konan')
        print('   agregó: %s · ahora hay %d (antes %d)'
              % (puso, len(leer()), antes))
        rep = anotar('Nombre desconocido', 'prueba', '__PRUEBA__', 'Konan')
        print('   al repetir agregó: %s  ← tiene que ser False' % rep)
        # sacarla
        h = _hoja()
        quedan = [f for f in _filas(h)
                  if str((list(f) + [''] * ANCHO)[3]).strip() != '__PRUEBA__']
        quedan = [list(f) + [''] * (ANCHO - len(f)) for f in quedan]
        vacias = [[''] * ANCHO for _ in range(len(_filas(h)) - len(quedan))]
        # 🗄️ por `_pedir()` (12/11/2026): `Pendientes` vive en datos/ desde la etapa 6b de sacar el Sheet, y esto la
        # escribía directo a la API —`anotar()` ya escribe el archivo, así que la fila de prueba se habría sacado de la
        # hoja congelada y quedado en el archivo—
        _pedir('PUT', '/values/%s?valueInputOption=RAW'
               % requests.utils.quote('%s!A%d:%s%d' % (HOJA, h.fila_datos, ULTIMA, h.fila_datos + len(_filas(h)) - 1)),
               json={'values': quedan + vacias})
        print('   sacada · quedan %d\n' % len(leer()))
        return 0

    filas = leer()
    print('\n══ LO QUE ESPERA A QUE ALGUIEN MIRE ══\n')
    if not filas:
        print('   ✅ nada pendiente\n')
        return 0
    from collections import Counter
    c = Counter(f['Tipo'] for f in filas)
    for t, n in sorted(c.items(), key=lambda x: -x[1]):
        print('   %-22s %3d' % (t, n))
    abiertas = [f for f in filas if f['Estado'].lower().startswith('pend')]
    print('\n   %d en total · %d sin resolver\n' % (len(filas), len(abiertas)))
    print('   %-20s %-26s %s' % ('tipo', 'detalle', 'posible match'))
    for f in abiertas[:20]:
        print('   %-20s %-26s %s'
              % (f['Tipo'][:20], f['Detalle'][:26], f['Posible match'][:24]))
    print('')
    return 0


if __name__ == '__main__':
    sys.exit(main())
