# -*- coding: utf-8 -*-
"""LA T1 ENTERA, VUELTA A LEER Y A PAGAR CON EL SISTEMA DE HOY — SIN ESCRIBIR NADA.

    python herramientas/recalcular_t1.py             # mide: quién sube, quién baja, qué evento entra o sale
    python herramientas/recalcular_t1.py --json X    # y deja el detalle en X
    python herramientas/recalcular_t1.py --informe X --aplicar --sin 405   # aplica todo menos el #405
    python herramientas/recalcular_t1.py --informe X --aplicar --solo 495,505   # aplica esos y nada más
    python herramientas/recalcular_t1.py --leer 495,505 --json X   # lee sólo esas llaves: segundos, no 31 minutos
    python herramientas/recalcular_t1.py --auto      # el self-check, sin Discord ni el Sheet

Dlx, 08/10/2026: *«recalcula todo con el sistema actual… antes había problemas porque el sistema antiguo aún
estaba»*. A «¿recalculo los 72 eventos con las reglas de hoy?», *«A»*: primero medirlo y mostrar quién cambia.

CÓMO
1. Una copia del repo (un worktree de HEAD) con `datos/` copiado: lo que el lector anota de paso —los canales, las
   fases, el OCR— queda en la copia y se borra con ella. Ni el repo de verdad ni el Sheet se tocan: el Sheet sólo
   se LEE (`Eventos Procesados`, `Resultados`, `Config`, el padrón).
2. El lector de hoy (`llaves_a_entrada.main()`, en simulacro) con la historia ENTERA de cada canal desde el inicio
   de la temporada. ⚠️ El ciclo mira los últimos 25 mensajes de cada canal (`escuchar.barrer()`), y en FFA eso es
   menos de una semana: acá se pide de a 100 con `before` hasta pasar `comun/temporada.INICIO`.
3. Cada evento, por el motor de hoy (`motor.procesar()`), con el número que ya tiene en `Eventos Procesados`.
4. Contra `Resultados`: por persona (los puntos de los eventos, sin el Most Wanted, que va aparte) y por evento.
   Un evento cambia si cambian sus puntos, el puesto de alguien o sus duelos en `1v1` (01/12/2026, el #633: ver
   `dif_duelos()`).

⚠️ LO QUE NO SE ENCUENTRA EN DISCORD NO «SALE»: una llave borrada, una cargada de #veredictos que ya no está o una
decidida a mano quedan como están. La lista los separa para no confundir «cambió» con «no la pude leer».
"""
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class _Resp:
    """Una respuesta armada con todos los mensajes juntos, como la que espera `escuchar.barrer()`."""
    status_code = 200

    def __init__(self, ms):
        self._ms = ms

    def json(self):
        return self._ms


class Paginador:
    """La sesión de Discord, pero los mensajes de un canal vienen TODOS desde `desde`, de a 100 con `before`."""

    def __init__(self, s, desde):
        self.s, self.desde, self.pedidos = s, desde, 0

    def __getattr__(self, k):
        return getattr(self.s, k)

    def _pedir(self, url, params=None, **k):
        r = None
        for _ in range(8):
            self.pedidos += 1
            r = self.s.get(url, params=params, **k)
            if r.status_code != 429:
                return r
            try:
                espera = float(r.json().get('retry_after', 1))
            except ValueError:
                espera = 1.0
            time.sleep(espera + 0.25)
        return r

    def get(self, url, params=None, **k):
        if not re.search(r'/channels/\d+/messages$', url) or not params or set(params) != {'limit'}:
            return self._pedir(url, params, **k)
        todos, antes = [], None
        while True:
            p = {'limit': 100}
            if antes:
                p['before'] = antes
            r = self._pedir(url, p, **k)
            if r.status_code != 200:
                return r if not todos else _Resp(todos)
            ms = r.json() or []
            todos += ms
            if len(ms) < 100 or str(ms[-1].get('timestamp') or '')[:19] < self.desde:
                return _Resp(todos)
            antes = ms[-1]['id']


class SoloMensajes:
    """La sesión de Discord, pero el canal de una llave contesta sólo los mensajes de esas llaves: ver `--leer`."""

    def __init__(self, s, por_canal):
        self.s, self.por_canal, self.pedidos = s, por_canal, 0

    def __getattr__(self, k):
        return getattr(self.s, k)

    def get(self, url, params=None, **k):
        m = re.search(r'/channels/(\d+)/messages$', url)
        if not m or m.group(1) not in self.por_canal:
            return self.s.get(url, params=params, **k)
        ms = []
        for mid in self.por_canal[m.group(1)]:
            self.pedidos += 1
            r = self.s.get('%s/%s' % (url, mid), **k)
            if r.status_code == 200:
                ms.append(r.json())
                self.pedidos += 1
                d = self.s.get(url, params={'limit': 50, 'after': mid}, **k)
                ms += partes_de(ms[-1], d.json() if d.status_code == 200 else [])
        # dos llaves pedidas del mismo canal pueden traer el mismo mensaje
        return _Resp(sorted({x['id']: x for x in ms}.values(), key=lambda x: int(x['id']), reverse=True))


def partes_de(m, despues):
    """🧩 Los otros mensajes de una llave que no entró en uno solo, con la regla del lector (`escuchar.unir_partidas()`).

    🔴 SNAKE INSIGNIA (#496, 26/12/2026): la llave son dos mensajes, el link guardado es el del primero, y la relectura
    traía ese y nada más: sin semifinales ni final salía «Bracket incompleto», cuando el ciclo la lee entera."""
    import escuchar as E
    b = next((x for x in E.unir_partidas([m] + list(despues or [])) if x['id'] == m['id']), None)
    ids = set((b or {}).get('_ids') or []) - {m['id']}
    return [x for x in despues or [] if x['id'] in ids]


def _hijo(salida):
    """Corre ADENTRO de la copia: lee, paga y compara."""
    raiz = os.getcwd()
    sys.path[:0] = [os.path.join(raiz, 'bot'), os.path.join(raiz, 'sheet'), raiz]
    from comun import temporada as TEMP
    import escuchar as E
    desde = TEMP.INICIO[:19]
    real = E.sesion
    pag = []

    def _sesion():
        p = Paginador(real(), desde)
        pag.append(p)
        return p

    E.sesion = _sesion
    _esc = E.escuchar
    E.escuchar = lambda s, forzar=None, por_canal=25: _esc(s, forzar=True, por_canal=100)
    # 🎯 `--leer 495,505`: sólo esas llaves, por sus links de `datos/llaves_t1.json` (05/11/2026). La historia entera son
    # 3.467 pedidos y 31 minutos, y cruza una corrida del ciclo aunque se arranque justo después de otra
    leer = os.environ.get('RECALCULAR_LEER')
    if leer:
        with io.open(os.path.join(raiz, 'datos', 'llaves_t1.json'), encoding='utf-8') as f:
            ll = json.load(f)
        mem = E.conocidos()
        por_canal, solo = {}, {}
        for n in leer.split(','):
            n = n.strip()
            # 🔗 Y UN LINK DE MENSAJE EN VEZ DEL NÚMERO (16/11/2026): el evento que nunca tuvo número —RAP SIN GROSERIAS
            # #6 (FDS, 13/11), que se dio por repetido de RANKED 2— y el que quedó cargado con el link de su #veredictos,
            # que no es una llave (el #632)
            if re.search(r'/channels/\d+/\d+/\d+', n):
                g = re.search(r'/channels/(\d+)/(\d+)/(\d+)', n)
                por_canal.setdefault(g.group(2), []).append(g.group(3))
                solo[g.group(2)] = dict((mem.get('canales') or {}).get(g.group(2))
                                        or {'servidor': '?', 'guild': g.group(1), 'canal': 'llaves'})
                continue
            e = ll.get(n) or {}
            for link in e.get('links') or []:
                g = re.search(r'/channels/(\d+)/(\d+)/(\d+)', str(link))
                if g:
                    por_canal.setdefault(g.group(2), []).append(g.group(3))
                    solo[g.group(2)] = {'servidor': e.get('sv') or '?', 'guild': g.group(1), 'canal': 'llaves'}

        def _sesion_solo():
            p = SoloMensajes(real(), por_canal)
            pag.append(p)
            return p

        def _escuchar_solo(s, forzar=None, por_canal=25):
            out, n_ch, n_msg = E.barrer(s, por_canal=100, solo=solo)
            info = {'completo': False, 'canales': n_ch, 'mensajes': n_msg}
            # ⚖️ Y #VEREDICTOS, COMO EL CICLO (16/11/2026): la llave «como se jugó» y el ganador de cada batalla que la
            # del organizador no dice. Sin esto, la relectura de una llave sola no es la del ciclo: el #6 de FDS tiene
            # siete ganadores que sólo están ahí. Los 5 vidas que trae no se suman: se pidieron estas llaves y no otras
            try:
                E.vidas(s, mem, E._guilds(s), False)
                info.update(ver_batallas=list(E._VER_BATALLAS[0]), ver_llaves=list(E._VER_LLAVES[0]))
            except Exception as e:                       # noqa: BLE001
                print('   ⚠️ no pude leer los veredictos (%s): la relectura va sin ellos' % str(e)[:80])
            return out, info

        E.sesion, E.escuchar = _sesion_solo, _escuchar_solo
    import insc_privadas
    insc_privadas.solo_lectura()
    import llaves_a_entrada as L
    # 🪓 LO QUE SE RELEE NO ESTÁ «YA CARGADO» CONTRA SÍ MISMO (18/11/2026, el #533). FRZ hizo tres IRLANDA FREESTYLE el
    # 27/10 —tres anuncios, tres llaves, tres campeones— y, con el mismo título el mismo día, cayeron en UN número:
    # Dynoco ganó dos y no cobró nada. Para partirlas se les da nombre propio (`datos/nombres_llaves.json`) y se
    # releen con el #533; pero `ya_cargada()` compara cada llave con `datos/llaves_t1.json`, donde el #533 todavía
    # tiene las batallas de las tres, y las dos nuevas se salteaban como «la misma, con otro nombre». Los eventos que
    # se piden por número se sacan de esa comparación: se están volviendo a leer, no están cargados. Lo que entra
    # sigue sin escribirse si no se nombra con `--entran`
    # ⚠️ Y EL NOMBRE DE LA LLAVE DEL LINK SÓLO SE CAMBIA ACÁ, EN EL RECÁLCULO (`--leer N`), NUNCA EN UNA CORRIDA DEL
    # CICLO (revisión del frente, 20/11/2026): desde el #651, la llave cuyo mensaje está en los `links` de un evento
    # cargado conserva el nombre cargado (`llaves_a_entrada.nombre_de_la_cargada()`), así que un nombre puesto a mano en
    # `datos/nombres_llaves.json` para ESA llave lo deshace sin avisar la primera corrida del ciclo que pase en el medio.
    # Va en la misma corrida que el `--leer`. Las llaves que se parten y NO son las del link (las dos nuevas del #533)
    # no tienen ese problema
    if leer:
        _nums = {n.strip() for n in leer.split(',') if n.strip().isdigit()}
        L._CARGADAS[0] = [x for x in L._cargadas() if str(x.get('n')) not in _nums]
        # 🔒 EL CANDADO DE `datos/recalculados.json` SÍ VALE ACÁ, a propósito (21/11/2026). No es sólo para que el
        # ciclo no pise lo que corrigió un recálculo: también protege lo que se cargó a mano como se jugó (la
        # Rempalago, #456). Sacarlo para lo que se pide por número dejaba que una relectura deshiciera eso. Lo que
        # cambió es el informe: dice cuál de los pedidos tiene candado (`_candados()`)
    sys.argv = ['llaves_a_entrada.py']
    L.main()
    U = L.ULTIMA
    filas = U.get('filas') or []

    import motor
    import procesar_entrada as PE
    from escribir import Hoja
    evs = PE.agrupar(filas)
    import espejo_t1 as _EJ
    ya = PE.numeros_por_evento(_EJ.hoja('Eventos Procesados'))
    tab, mods = motor.tablas(), motor.modificadores()
    resolver, _n = motor._resolvedor()
    import resultados as _RES
    nuevos = {}
    sin_numero = []
    for (nombre, sv, fecha), bs in evs.items():
        n = ya.get((nombre, sv, fecha))
        try:
            ev = motor.procesar(bs, num=n or 0, fecha=fecha, servidor=sv, tab=tab, mods=mods, resolver=resolver)
        except ValueError as e:
            sin_numero.append([nombre, sv, fecha, 'el motor no pudo: %s' % e])
            continue
        clave = str(n) if n else 'nuevo:%s|%s|%s' % (nombre, sv, fecha)
        # ⚔️ y los duelos que escribiría en `1v1`, con el mismo filtro que `resultados.guardar()` (ver `_duelo()`)
        uno = [_duelo(f[3], f[4], f[5], f[6]) for f in _RES._filas_uno(dict(ev, num=n or 0, fecha=fecha, servidor=sv))]
        nuevos[clave] = {'nombre': nombre, 'sv': sv, 'fecha': fecha, 'n': n, 'filas': bs,
                         'pts': {r['rapero']: int(r['puntos']) for r in ev['resultados']},
                         'pos': {r['rapero']: r['posicion'] for r in ev['resultados']},
                         'uno': uno, 'avisos': ev['avisos'], 'sin_resolver': ev['sin_resolver']}
    # lo de hoy: `Resultados` = [n, fecha, sv, escala, rapero, cc, posición, puntos, mw, total]
    hoy = {}
    import ajustes_mano as _AJ
    # ✋ sin los ajustes a mano (`sheet/ajustes_mano.py`): no salen de la llave, y la relectura los conserva aparte
    for f in _AJ.sin_ajustes(_EJ.hoja('Resultados').filas()):
        f = list(f) + [''] * 10
        n = str(f[0]).strip()
        if not n.isdigit():
            continue
        try:
            p = int(float(str(f[7]).replace(',', '.') or 0))
        except ValueError:
            p = 0
        d = hoy.setdefault(n, {'fecha': str(f[1]), 'sv': str(f[2]), 'pts': {}, 'pos': {}})
        d['pts'][str(f[4]).strip()] = d['pts'].get(str(f[4]).strip(), 0) + p
        d['pos'][str(f[4]).strip()] = str(f[6])
    # y lo de hoy en `1v1` = [n, fecha, sv, ronda, A, B, ganador, perdedor, notas]: sólo de los eventos que están en
    # `Resultados`, para no inventar uno que «no se pudo volver a leer»
    for _h in hoy.values():
        _h['uno'] = []
    for f in _EJ.hoja('1v1').filas():
        f = list(f) + [''] * 9
        n = str(f[0]).strip()
        if n in hoy:
            hoy[n]['uno'].append(_duelo(f[3], f[4], f[5], f[6]))
    nombres = {str(v): k for k, v in ya.items()}
    out = {'hoy': hoy, 'nuevos': nuevos, 'nombres': {k: list(v) for k, v in nombres.items()},
           # 🎯 los números que se pidieron con `--leer`, para que el informe separe «no se pudo» de «no se pidió»
           'leer': sorted({n.strip() for n in (leer or '').split(',') if n.strip().isdigit()}, key=int),
           'sin_numero': sin_numero, 'pedidos': sum(p.pedidos for p in pag),
           'en_curso': [list(x[:2]) for x in U.get('en_curso') or []],
           'incompletos': [list(x[:3]) for x in U.get('incompletos') or []],
           'ya_cargadas': [list(map(str, x[:4])) for x in U.get('ya_cargadas') or []],
           'descartados': [list(x[:3]) for x in U.get('descartados') or []],
           'retenidos': [list(map(str, x[:4])) for x in U.get('retenidos') or []],
           'dudas': len(U.get('dudas') or []),
           # 🔎 y CUÁLES (10/11/2026): con `--leer` se mira una llave sola, y «1 duda» sin decir de qué batalla obliga a
           # correr el lector a mano para saber si es la que cambia el resultado
           'dudas_detalle': [[str(y)[:160] for y in x[:5]] for x in U.get('dudas') or []]}
    with io.open(salida, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False)
    return 0


def _dia(f):
    """`'dd/mm'` -> número de día del año (para comparar fechas cercanas), o `None`."""
    try:
        dd, mm = str(f).split('/')[:2]
        return (int(mm) - 1) * 31 + int(dd)
    except ValueError:
        return None


def _lejos(f, g):
    """Cuántos días hay entre dos `'dd/mm'`, también con el cambio de año en el medio (del 30/12 al 1/1). 999 si falta una."""
    a, b = _dia(f), _dia(g)
    return 999 if a is None or b is None else min(abs(a - b), 372 - abs(a - b))


def _parecido(a, b):
    """Cuánta gente comparten dos eventos, sobre el más chico (0 a 1)."""
    a, b = set(a), set(b)
    return len(a & b) / max(1, min(len(a), len(b)))


def _duelo(ronda, a, b, g):
    """⚔️ Un duelo de `1v1` como se compara: `[ronda, a, b, ganador]`, con los lados en orden (A contra B y B contra A
    son el mismo duelo) y sin las notas, que cambian de texto sin cambiar el duelo («ganador: ✅ Decidir»)."""
    a, b = sorted([str(a or '').strip(), str(b or '').strip()], key=str.lower)
    return [str(ronda or '').strip(), a, b, str(g or '').strip()]


def dif_duelos(h, e):
    """⚔️ Los duelos de un evento que salen de `1v1` y los que entran, si se vuelve a escribir (01/12/2026, el #633).

    Hasta acá un evento «cambiaba» sólo si cambiaban sus PUNTOS. KISS OF SHINIGAMI (FFA, 13/11) tiene un `pokemon` en
    `datos/decisiones.json` (los refuerzos de la final no cobran y la final NO es un duelo 1v1) y los puntos no se
    mueven, así que releerlo no lo reescribía y «633 final Oasis vs Snow» se quedaba en `datos/t1_1v1.json`.
    `(None, None)` si alguno de los dos no trae duelos: un detalle guardado antes de esto (`--informe`) no los tiene,
    y sin el dato no se inventa un cambio."""
    if 'uno' not in h or 'uno' not in e:
        return None, None
    import collections
    antes = collections.Counter(tuple(x) for x in h['uno'])
    ahora = collections.Counter(tuple(x) for x in e['uno'])
    return sorted((antes - ahora).elements()), sorted((ahora - antes).elements())


def dif_puestos(h, e):
    """🏅 `{rapero: (antes, ahora)}` de quien sigue en el evento con los mismos puntos y otro puesto (la ronda en
    `Resultados`). El que cambia de puntos ya sale con su puesto en la línea de los puntos."""
    hp, ep = h.get('pos') or {}, e.get('pos') or {}
    return {q: (str(hp[q]), str(ep[q])) for q in set(hp) & set(ep)
            if str(hp[q]).strip() != str(ep[q]).strip()
            and (h.get('pts') or {}).get(q, 0) == (e.get('pts') or {}).get(q, 0)}


def _txt_duelos(fuera, entran, cuantos=4):
    """`duelos: -1 (final Oasis vs Snow) · +1 (…)`, o `''` si no cambia ninguno."""
    def _l(xs, signo):
        if not xs:
            return ''
        txt = ', '.join('%s %s vs %s' % (r or '?', a, b) for r, a, b, _g in xs[:cuantos])
        return '%s%d (%s%s)' % (signo, len(xs), txt, ', …' if len(xs) > cuantos else '')
    partes = [p for p in (_l(fuera or [], '-'), _l(entran or [], '+')) if p]
    return 'duelos: %s' % ' · '.join(partes) if partes else ''


def emparejar(d):
    """🔴 LO LEÍDO CON OTRO NOMBRE O FECHA ES EL MISMO EVENTO, y lo cargado dos veces, un duplicado.

    La primera corrida dio «(sin título) FFA 06/10» como un evento que entraba —15 con puntos, PRAISERIZA +10.000—:
    era el #412 (PRITTY FREE CLASIFICATORIA 3, 05/10), que el ciclo nombró por su anuncio. Y el #397 (DESGRACIAS EN
    TOKYO VOL 22) «no se pudo volver a leer» porque es el MISMO que el #404 (VOL 22 pandillas): 11 de 13 en común y
    los mismos puntos, cargado dos veces. Por la clave (nombre, servidor, fecha) no se ve ninguna de las dos cosas;
    por la gente en común, sí. Mismo servidor, a menos de 3 días."""
    hoy, nuevos = d['hoy'], d['nuevos']
    usados = {k for k in nuevos if not k.startswith('nuevo:')}
    for k in [k for k in list(nuevos) if k.startswith('nuevo:')]:
        e = nuevos[k]
        cands = sorted(((_parecido(e['pts'], h['pts']), n) for n, h in hoy.items()
                        if n not in usados and h['sv'] == e['sv'] and _lejos(h['fecha'], e['fecha']) <= 3),
                       reverse=True)
        if cands and cands[0][0] >= 0.6:
            n = cands[0][1]
            nuevos[n] = dict(e, n=int(n), antes=k)
            del nuevos[k]
            usados.add(n)
    dups = {}
    for n in [n for n in hoy if n not in usados]:
        h = hoy[n]
        for m in usados:
            o = hoy.get(m)
            if (o and o['sv'] == h['sv'] and _lejos(o['fecha'], h['fecha']) <= 3 and _parecido(h['pts'], o['pts']) >= 0.8
                    and sorted(h['pts'].values()) == sorted(o['pts'].values())):
                dups[n] = m
                break
    d['duplicados'] = dups
    return d


def _candados():
    """🔒 `{número: 'dd/mm'}` de los eventos con candado en `datos/recalculados.json`, con su día en ET.

    El candado lo pone `--aplicar` (lo que corrigió un recálculo) y también protege lo que se cargó a mano como se
    jugó (la Rempalago, #456): `llaves_a_entrada.corregido_por_recalculo()` no lo vuelve a escribir mientras su llave
    no se edite después, tampoco cuando se pide con `--leer`."""
    import datetime as _dt
    from zoneinfo import ZoneInfo
    try:
        with io.open(os.path.join(BASE, 'datos', 'recalculados.json'), encoding='utf-8') as f:
            ev = (json.load(f) or {}).get('eventos') or {}
    except (OSError, ValueError):
        return {}
    out = {}
    for n, r in ev.items():
        try:
            t = _dt.datetime.fromisoformat(str((r or {}).get('cuando') or '').replace('Z', '+00:00'))
            if t.tzinfo is None:
                t = t.replace(tzinfo=_dt.timezone.utc)
            out[str(n)] = t.astimezone(ZoneInfo('America/New_York')).strftime('%d/%m')
        except (ValueError, AttributeError):
            out[str(n)] = '?'
    return out


def _informe(d, detalle=None):
    d = emparejar(d)
    hoy, nuevos = d['hoy'], d['nuevos']
    nombres = d['nombres']
    dups = d.get('duplicados') or {}
    print('\n══ LA T1, VUELTA A PAGAR CON EL SISTEMA DE HOY (nada se escribió) ══\n')
    print('   %d pedidos a Discord · %d evento(s) hoy en `Resultados` · %d leídos de nuevo'
          % (d['pedidos'], len(hoy), len(nuevos)))
    # por persona
    tot_h, tot_n = {}, {}
    for n, e in hoy.items():
        for q, p in e['pts'].items():
            tot_h[q] = tot_h.get(q, 0) + p
    leidos = {k for k in nuevos if not k.startswith('nuevo:')}
    no_leidos = sorted((n for n in hoy if n not in leidos and n not in dups), key=int)
    for k, e in nuevos.items():
        for q, p in e['pts'].items():
            tot_n[q] = tot_n.get(q, 0) + p
    # lo que no se pudo volver a leer queda como está; el duplicado sale
    for n in no_leidos:
        for q, p in hoy[n]['pts'].items():
            tot_n[q] = tot_n.get(q, 0) + p
    cambios = sorted(((tot_n.get(q, 0) - tot_h.get(q, 0), q) for q in set(tot_h) | set(tot_n)
                      if tot_n.get(q, 0) != tot_h.get(q, 0)), key=lambda x: (-abs(x[0]), x[1]))
    # por evento
    # ⚔️ UN EVENTO TAMBIÉN CAMBIA SI CAMBIAN SUS DUELOS O SUS PUESTOS, con los mismos puntos (01/12/2026, el #633: ver
    # `dif_duelos()`). Los puntos de cada uno no se tocan: se cuentan igual que antes
    ev_cambian, otros = [], {}
    for k, e in sorted(nuevos.items(), key=lambda kv: (kv[0].startswith('nuevo:'), kv[0])):
        if k.startswith('nuevo:'):
            continue
        h = hoy.get(k, {'pts': {}})
        fuera, entran_d = dif_duelos(h, e)
        puestos = dif_puestos(h, e)
        if h['pts'] != e['pts'] or fuera or entran_d or puestos:
            mas = {q: e['pts'].get(q, 0) - h['pts'].get(q, 0) for q in set(h['pts']) | set(e['pts'])
                   if e['pts'].get(q, 0) != h['pts'].get(q, 0)}
            ev_cambian.append((k, e, mas))
            otros[k] = {'duelos': _txt_duelos(fuera, entran_d), 'puestos': puestos}
    d['_otros'] = {k: {'duelos': v['duelos'], 'puestos': {q: list(p) for q, p in v['puestos'].items()}}
                   for k, v in otros.items()}
    entran = [(k, e) for k, e in nuevos.items() if k.startswith('nuevo:')]
    # 🚫 `--sin 405,423`: los que NO se aplican. Hace falta acá y no editando el JSON: este informe vuelve a calcular la
    # lista, y el 15/10/2026 un #405 sacado a mano del archivo entró igual (cargó el nombre de un equipo como persona)
    sin = set(sys.argv[sys.argv.index('--sin') + 1].split(',')) if '--sin' in sys.argv else set()
    if sin:
        ev_cambian = [x for x in ev_cambian if x[0] not in sin]
        print('   (sin %s, como se pidió)' % ', '.join('#' + x for x in sorted(sin)))
    # 🎯 `--solo 495,505`: esos y nada más (05/11/2026, las dos 19 CUP FUTCARD). Lo demás se mide y no se toca: tampoco los
    # duplicados, que `aplicar()` manda a `sacar` sin mirar la lista de eventos
    solo = set(sys.argv[sys.argv.index('--solo') + 1].split(',')) if '--solo' in sys.argv else None
    if solo is not None:
        ev_cambian = [x for x in ev_cambian if x[0] in solo]
        d['duplicados'] = {}
        print('   (sólo %s, como se pidió)' % ', '.join('#' + x for x in sorted(solo)))
    # ⏸️ Y EL QUE CAMBIA PORQUE UNA BATALLA ESPERA ✅ DECIDIR NO SE APLICA (10/11/2026, la #471: Teito contra Geoka, sin
    # nadie en cuartos). El lector de hoy la saca de las filas y la pregunta; aplicarlo le quitaba la ronda a Geoka
    # por una pregunta, no por una lectura mejor. Queda como está hasta que se conteste
    _esp = {}
    for x in d.get('dudas_detalle') or []:
        _esp.setdefault(str(x[0]), []).append('%s: %s' % (str(x[1]).lower(), x[4] if len(x) > 4 else x[2]))
    esperan = [(k, e, _esp[e['nombre']]) for k, e, _m in ev_cambian if e['nombre'] in _esp]
    ev_cambian = [x for x in ev_cambian if x[1]['nombre'] not in _esp]
    # y sus puntos quedan como hoy también en la cuenta por persona, o el total diría que Geoka baja
    for k, e, _b in esperan:
        for q, p in e['pts'].items():
            tot_n[q] = tot_n.get(q, 0) - p
        for q, p in hoy.get(k, {}).get('pts', {}).items():
            tot_n[q] = tot_n.get(q, 0) + p
    if esperan:
        cambios = sorted(((tot_n.get(q, 0) - tot_h.get(q, 0), q) for q in set(tot_h) | set(tot_n)
                          if tot_n.get(q, 0) != tot_h.get(q, 0)), key=lambda x: (-abs(x[0]), x[1]))
    d['_cambian'] = [k for k, _e, _m in ev_cambian]
    # 🎯 CON `--leer`, «NO SE PUDO» ES SÓLO DE LO QUE SE PIDIÓ (21/11/2026): con leer=380,517,528 la lista traía los
    # 300 eventos de la temporada, y los dos que importaban había que buscarlos a mano. Los otros quedan como están
    # igual (cuentan en los totales de arriba): no se pidieron
    pedidos_leer = [str(x) for x in d.get('leer') or []]
    lista = [n for n in no_leidos if n in pedidos_leer] if pedidos_leer else no_leidos
    cand = _candados() if lista else {}
    if pedidos_leer:
        nolei = '%d de %d pedido(s) no se pudieron volver a leer' % (len(lista), len(pedidos_leer))
    else:
        nolei = '%d no se pudieron volver a leer' % len(no_leidos)
    print('   %d persona(s) cambian · %d evento(s) cambian · %d entran · %d duplicado(s) · %s\n'
          % (len(cambios), len(ev_cambian), len(entran), len(dups), nolei))
    if dups:
        print('   -- cargados dos veces: el primero sale --')
        for n, m in sorted(dups.items(), key=lambda x: int(x[0])):
            a, b = nombres.get(n) or ['?'], nombres.get(m) or ['?']
            print('   #%-4s %-30s es el #%s %s · %d con puntos'
                  % (n, str(a[0])[:30], m, str(b[0])[:30], len(hoy[n]['pts'])))
        print('')
    if ev_cambian:
        print('   -- los eventos que cambian --')
        for k, e, mas in ev_cambian:
            print('   #%-4s %-30s %-5s %s' % (k, e['nombre'][:30], e['sv'], e['fecha']))
            for q, v in sorted(mas.items(), key=lambda x: -abs(x[1]))[:8]:
                print('          %-22s %+7d   %s → %s' % (q[:22], v, hoy.get(k, {}).get('pos', {}).get(q, '—'),
                                                         e['pos'].get(q, '—')))
            if len(mas) > 8:
                print('          … y %d más' % (len(mas) - 8))
            ot = otros.get(k) or {}
            pu = sorted((ot.get('puestos') or {}).items())
            for q, (a, b) in pu[:8]:
                print('          %-22s %7s   %s → %s' % (q[:22], 'puesto', a, b))
            if len(pu) > 8:
                print('          … y %d puesto(s) más' % (len(pu) - 8))
            if ot.get('duelos'):
                print('          %s' % ot['duelos'][:160])
    if esperan:
        print('\n   -- cambian por una batalla que espera ✅ Decidir: NO se aplican --')
        for k, e, bs in esperan:
            print('   #%-4s %-30s %-5s %s' % (k, e['nombre'][:30], e['sv'], e['fecha']))
            for x in bs:
                print('          ⏸️ %s' % x[:110])
    if entran:
        print('\n   -- eventos que hoy no están y entrarían --')
        for k, e in entran:
            print('   %-36s %-5s %s  · %d con puntos' % (e['nombre'][:36], e['sv'], e['fecha'], len(e['pts'])))
    if lista:
        print('\n   -- no se pudieron volver a leer (quedan como están) --')
        for n in lista:
            nm = nombres.get(n) or ['?', hoy[n]['sv'], hoy[n]['fecha']]
            print('   #%-4s %-30s %-5s %s%s' % (n, str(nm[0])[:30], nm[1], nm[2],
                                            '   🔒 candado del %s' % cand[n] if n in cand else ''))
        # 🔒 y por qué: el #517 decía sólo «no se pudo», igual que el #528, que tiene la llave borrada (21/11/2026)
        if any(n in cand for n in lista):
            print('   🔒 = con candado en datos/recalculados.json: lo corrigió un recálculo o se cargó a mano, y el '
                  'lector no lo vuelve a escribir mientras su llave no se edite. Para releerlo a propósito se saca '
                  'de ahí antes, sabiendo por qué estaba')
    if cambios:
        print('\n   -- por persona: los puntos de los eventos (sin Most Wanted) --')
        for v, q in cambios[:40]:
            print('   %-24s %+8d   (%d → %d)' % (q[:24], v, tot_h.get(q, 0), tot_n.get(q, 0)))
        if len(cambios) > 40:
            print('   … y %d más' % (len(cambios) - 40))
    for k, t in (('en_curso', 'en curso, sin campeón'), ('incompletos', 'incompletos: van a Pendientes'),
                 ('ya_cargadas', 'ya cargadas con otro nombre'), ('descartados', 'Dlx dijo que no cuentan'),
                 ('retenidos', 'retenidos por la guía')):
        if d.get(k):
            print('\n   -- %s --' % t)
            for x in d[k]:
                print('   %s' % ' · '.join(str(y) for y in x))
    if detalle:
        with io.open(detalle, 'w', encoding='utf-8') as f:
            json.dump(d, f, ensure_ascii=False, indent=1)
        print('\n   el detalle, en %s' % detalle)
    print('')


def aplicar(d):
    """Lo medido, a las hojas. Dlx, 08/10/2026, al informe: *«1. A»* —todo, también el #359—.

    · LOS QUE CAMBIAN: sus filas a `Entrada`, con el nombre, el servidor y la fecha con que ya están cargados —así
      conservan su número y `procesar_entrada.py` los REEMPLAZA en vez de sumar otro—, y se procesan como en el ciclo
      (`--aplicar --limpiar`).
    · LOS CARGADOS DOS VECES: a `sacar` de `datos/decisiones.json`, como cuando Dlx contesta «es el mismo evento»
      en ✅ Decidir (`decidir.numeros_a_sacar()`): el ciclo los saca en la corrida siguiente.
    · LO QUE ENTRARÍA (un evento que no está): no se toca acá. Si es de verdad, el ciclo lo carga.

    ⚠️ NO A LAS :22 NI A LAS :52: el ciclo escribe las mismas hojas y `datos/`."""
    sys.path[:0] = [os.path.join(BASE, 'bot'), os.path.join(BASE, 'sheet'), BASE]
    # 🖊️ un solo escritor (etapa 3c, 11/11/2026): desde una PC, no. Ver `espejo_t1.un_escritor()` y
    # `.github/workflows/recalcular.yml`
    import espejo_t1 as _EJ
    _EJ.un_escritor('recalcular_t1.py --aplicar')
    import decidir as DEC
    filas = []
    for n in d.get('_cambian') or []:
        nom, sv, fe = (d['nombres'].get(n) or [None, None, None])[:3]
        e = d['nuevos'].get(n) or {}
        if not nom or not e.get('filas'):
            print('   ⚠️ #%s: no sé con qué nombre está cargado, no lo toco' % n)
            continue
        filas += [dict(f, evento=nom, servidor=sv, fecha=fe) for f in e['filas']]
    # 🆕 LO QUE ENTRA, SÓLO NOMBRADO: `--entran "CIUDAD GOTICA"`. CIUDAD GÓTICA (DDF, 27/09) quedó afuera de los
    # últimos 25 mensajes de su canal, así que el ciclo no la vuelve a leer aunque el lector ya la entienda; el
    # recálculo, que lee la historia entera, sí. Nunca todo lo que entra: ahí cae también lo que el ciclo NO carga a
    # propósito (una llave sin título que ya está con el nombre de su anuncio)
    pedidos = [x.strip().upper() for x in d.get('_entran') or [] if x.strip()]
    n_ent = 0
    for k, e in (d.get('nuevos') or {}).items():
        if k.startswith('nuevo:') and e.get('filas') and str(e.get('nombre') or '').strip().upper() in pedidos:
            filas += e['filas']
            n_ent += 1
            print('   🆕 entra %s · %s · %s (%d con puntos)' % (e['nombre'], e['sv'], e['fecha'], len(e['pts'])))
    if pedidos and n_ent < len(pedidos):
        print('   ⚠️ pediste %d evento(s) que entran y encontré %d: mirá los nombres' % (len(pedidos), n_ent))
    if filas:
        # 📬 al buzón de ESTA máquina, no a la hoja `Entrada` que el ciclo también leía (el choque del 11/11/2026)
        import procesar_entrada as _PE
        _PE.dejar_en_buzon(filas)
        print('   ✅ %d fila(s) de %d evento(s) en el buzón' % (len(filas), len(d.get('_cambian') or [])))
    dups = d.get('duplicados') or {}
    if dups:
        dd = DEC._decisiones()
        for n, m in dups.items():
            nom, sv, fe = (d['nombres'].get(n) or ['', '', ''])[:3]
            dd.setdefault('sacar', {})[str(n)] = {'es': int(m), 'nombre': nom, 'sv': sv, 'fecha': fe,
                                                  'cuando': DEC._ahora_et(), 'por': 'Dlx (chat)',
                                                  'nota': 'el recálculo de la T1 (08/10/2026, «1. A»): es el #%s '
                                                          'otra vez, con la misma gente y los mismos puntos' % m}
        with io.open(DEC.DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(dd, f, ensure_ascii=False, indent=1)
            f.write('\n')
        print('   ✅ %d duplicado(s) a `sacar` (datos/decisiones.json): salen en la corrida siguiente' % len(dups))
    if filas:
        r = subprocess.run([sys.executable, os.path.join(BASE, 'sheet', 'procesar_entrada.py'), '--aplicar', '--limpiar']
                           + (['--desde-aca'] if '--desde-aca' in sys.argv else []),
                           cwd=BASE, env=dict(os.environ, PYTHONIOENCODING='utf-8'))
        if r.returncode != 0:
            raise SystemExit('   🔴 procesar_entrada.py no terminó bien: mirá datos/entrada_buzon.json')
        # 🔒 y queda anotado qué se corrigió, para que el ciclo no lo vuelva a pisar con su lectura de los últimos 25
        # mensajes (Dlx, 12/10/2026, «1. dale»): ver `llaves_a_entrada.corregido_por_recalculo()`
        import datetime as _dt
        ruta = os.path.join(BASE, 'datos', 'recalculados.json')
        try:
            with io.open(ruta, encoding='utf-8') as f:
                rec = json.load(f) or {}
        except (OSError, ValueError):
            rec = {}
        ev = rec.setdefault('eventos', {})
        ahora = _dt.datetime.now(_dt.timezone.utc).isoformat(timespec='seconds')
        for n in d.get('_cambian') or []:
            nom, sv, fe = (d['nombres'].get(n) or [None, None, None])[:3]
            if nom:
                ev[str(n)] = {'nombre': nom, 'sv': sv, 'fecha': fe, 'cuando': ahora}
        for k, e in (d.get('nuevos') or {}).items():
            if k.startswith('nuevo:') and e.get('filas') and str(e.get('nombre') or '').strip().upper() in pedidos:
                ev[k] = {'nombre': e['nombre'], 'sv': e['sv'], 'fecha': e['fecha'], 'cuando': ahora}
        rec['_leeme'] = ('Los eventos que corrigió herramientas/recalcular_t1.py --aplicar, con cuándo: el ciclo no los '
                         'vuelve a escribir mientras su llave no se edite después (llaves_a_entrada.'
                         'corregido_por_recalculo). Dlx, 12/10/2026.')
        with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(rec, f, ensure_ascii=False, indent=1, sort_keys=True)
            f.write('\n')


def _auto():
    """El self-check, sin Discord ni el Sheet: un informe sobre eventos inventados (`--auto`)."""
    import contextlib
    fallas = []

    def ok(nombre, cond, det=''):
        print('   %s %s%s' % ('✅' if cond else '❌', nombre, ('  · %s' % det) if det and not cond else ''))
        if not cond:
            fallas.append(nombre)

    pts = {'Oasis': 10000, 'Snow': 3750, 'Molusco': 5250}
    pos = {'Oasis': 'Campeón', 'Snow': 'Subcampeón', 'Molusco': 'Semifinal'}
    semi = _duelo('semifinales', 'Snow', 'Molusco', 'Snow')
    final = _duelo('final', 'Oasis', 'Snow', 'Oasis')
    ev = lambda n, uno=None, p=None: dict({'nombre': 'EV %s' % n, 'sv': 'FFA', 'fecha': '13/11', 'n': int(n),
                                           'filas': [{}], 'pts': dict(pts), 'pos': dict(p or pos)},
                                          **({'uno': uno} if uno is not None else {}))
    hoy = {n: {'fecha': '13/11', 'sv': 'FFA', 'pts': dict(pts), 'pos': dict(pos), 'uno': [semi, final]}
           for n in ('90001', '90002', '90003', '90004', '90005')}
    hoy['90002']['uno'] = [_duelo('final', 'Snow', 'Oasis', 'Oasis'), semi]
    # el que no se relee: otro día y otra gente, o `emparejar()` lo toma por un duplicado
    hoy['90005'] = {'fecha': '01/11', 'sv': 'FFA', 'pts': {'Hades': 2500}, 'pos': {'Hades': 'Cuartos'}, 'uno': []}   # el mismo duelo, al revés y en otro orden
    nuevos = {'90001': ev('90001', [semi]),                                     # los mismos puntos y sin la final
              '90002': ev('90002', [semi, final]),                              # igual: no cambia
              '90003': ev('90003'),                                             # un detalle viejo, sin duelos
              '90004': ev('90004', [semi, final], dict(pos, Snow='Semifinal'))}  # sólo el puesto
    d = {'hoy': hoy, 'nuevos': nuevos, 'pedidos': 0,
         'nombres': {n: ['EV %s' % n, 'FFA', '13/11'] for n in hoy}}
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        _informe(d)
    txt = buf.getvalue()
    ok('los mismos puntos y un duelo menos: el evento cambia', '90001' in d['_cambian'], d['_cambian'])
    ok('y lo dice: «duelos: -1 (final Oasis vs Snow)»', 'duelos: -1 (final Oasis vs Snow)' in txt, txt[-600:])
    ok('el mismo duelo con los lados al revés no es un cambio', '90002' not in d['_cambian'], d['_cambian'])
    ok('un detalle sin duelos (guardado antes) no inventa un cambio', '90003' not in d['_cambian'], d['_cambian'])
    ok('el mismo puntaje con otro puesto cambia, y se ve', '90004' in d['_cambian']
       and 'Subcampeón → Semifinal' in txt, txt[-600:])
    ok('lo que no se pudo volver a leer sigue igual: queda como está',
       '1 no se pudieron volver a leer' in txt and '#90005' in txt and '90005' not in d['_cambian'], txt[:600])
    ok('y los puntos por persona no se mueven', 'persona(s) cambian' in txt and txt.count('0 persona(s) cambian') == 1,
       txt[:300])
    a, b = dif_duelos({'uno': [semi, semi]}, {'uno': [semi]})
    # 🧩 la llave en dos mensajes (#496): viene la segunda mitad, y no la llave de otro ni la que empieza de nuevo
    sys.path[:0] = [os.path.join(BASE, 'bot'), os.path.join(BASE, 'sheet'), BASE]
    t0 = 1562572657474412687

    def msj(minutos, autor, texto):
        return {'id': str(t0 + (minutos * 60000 << 22)), 'author': {'id': autor}, 'content': texto}
    m1 = msj(0, '7', '# INSIGNIA\nCUARTOS\n[ROAD] vs [GUS]\n[MASINO] vs [NUEVE]\n[AGUS] vs [FAZER]\n[OVER] vs [MCO]')
    m2 = msj(1, '7', 'SEMIFINAL\n[ROAD] vs [MASINO]\n[AGUS] vs [OVER]\nFINAL\n[AGUS] vs [MASINO]')
    m3 = msj(2, '8', '# OTRA\nCUARTOS\n[A1] vs [B1]\n[C1] vs [D1]\n[E1] vs [F1]\n[G1] vs [H1]')
    ok('la llave en dos mensajes se relee entera, y la de otro no entra', partes_de(m1, [m3, m2]) == [m2],
       [x['id'] for x in partes_de(m1, [m3, m2])])
    ok('y la de un solo mensaje no trae nada', partes_de(m3, []) == [] and partes_de(m2, [m3]) == [])
    ok('del 30/12 al 1/1 hay 2 días, no 370', (_lejos('30/12', '01/01'), _lejos('01/11', '13/11'), _lejos('', '1/1')) == (2, 12, 999))
    ok('un duelo repetido se cuenta dos veces', a == [tuple(semi)] and not b, '%s %s' % (a, b))
    print('\n   recalcular_t1: %s' % ('todo bien' if not fallas else '%d falla(s)' % len(fallas)))
    return 1 if fallas else 0


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        return _auto()
    if '--hijo' in sys.argv:
        return _hijo(sys.argv[sys.argv.index('--hijo') + 1])
    # 🔒 los textos de las inscripciones viven en R2 (bot/insc_privadas.py); adentro del ciclo ya están abiertos
    if os.path.join(BASE, 'bot') not in sys.path:
        sys.path.append(os.path.join(BASE, 'bot'))
    import insc_privadas
    insc_privadas.solo_lectura()      # un recálculo no escribe inscripciones: a R2 no va nada
    insc_privadas.abrir()
    detalle = sys.argv[sys.argv.index('--json') + 1] if '--json' in sys.argv else None
    # el informe otra vez, de un detalle ya guardado: sin volver a leer Discord (tarda y son ~1.500 pedidos)
    if '--informe' in sys.argv:
        with io.open(sys.argv[sys.argv.index('--informe') + 1], encoding='utf-8') as f:
            d = json.load(f)
        _informe(d)
        if '--aplicar' in sys.argv:
            if '--entran' in sys.argv:
                d['_entran'] = sys.argv[sys.argv.index('--entran') + 1].split(',')
            aplicar(d)
        return 0
    tmp = tempfile.mkdtemp(prefix='recalcular_t1_')
    copia = os.path.join(tmp, 'copia')
    salida = os.path.join(tmp, 'salida.json')
    try:
        subprocess.run(['git', 'worktree', 'add', '--detach', '-q', copia, 'HEAD'], cwd=BASE, check=True)
        # lo que no está commiteado todavía (el código de esta misma corrida), y los `datos/` de ahora
        dif = subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=BASE, capture_output=True, text=True).stdout
        for rel in [x for x in dif.split('\n') if x.strip() and not x.startswith('datos/')] + ['herramientas/recalcular_t1.py']:
            src = os.path.join(BASE, rel)
            if os.path.isfile(src):
                shutil.copy(src, os.path.join(copia, rel))
        shutil.rmtree(os.path.join(copia, 'datos'), ignore_errors=True)
        shutil.copytree(os.path.join(BASE, 'datos'), os.path.join(copia, 'datos'))
        for x in ('creds.json', '.env', 'oauth_token.json', '.cache'):
            if os.path.exists(os.path.join(BASE, x)):
                if os.path.isdir(os.path.join(BASE, x)):
                    shutil.copytree(os.path.join(BASE, x), os.path.join(copia, x))
                else:
                    shutil.copy(os.path.join(BASE, x), os.path.join(copia, x))
        entorno = dict(os.environ, PYTHONIOENCODING='utf-8')
        if '--leer' in sys.argv:
            entorno['RECALCULAR_LEER'] = sys.argv[sys.argv.index('--leer') + 1]
        r = subprocess.run([sys.executable, os.path.join(copia, 'herramientas', 'recalcular_t1.py'), '--hijo', salida],
                           cwd=copia, capture_output=True, text=True, encoding='utf-8', errors='replace', env=entorno)
        if r.returncode != 0 or not os.path.exists(salida):
            print(r.stdout[-3000:])
            print(r.stderr[-3000:])
            raise SystemExit('   🔴 el recálculo no terminó')
        with io.open(salida, encoding='utf-8') as f:
            d = json.load(f)
        _informe(d, detalle)
        if '--aplicar' in sys.argv:
            aplicar(d)
    finally:
        subprocess.run(['git', 'worktree', 'remove', '--force', copia], cwd=BASE, capture_output=True)
        shutil.rmtree(tmp, ignore_errors=True)
    return 0


if __name__ == '__main__':
    sys.exit(main())
