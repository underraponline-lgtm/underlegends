# -*- coding: utf-8 -*-
"""⚠️ LA LLAVE QUE CAMBIA DESPUÉS DE PAGARLA: un aviso en Logs, una vez por cambio.

    python bot/llaves_cambiadas.py --antes <llaves_t1 de antes>            qué cambió, sin anotar ni mandar
    python bot/llaves_cambiadas.py --antes <llaves_t1 de antes> --aplicar  lo anota y lo avisa (lo hace el ciclo)
    python bot/llaves_cambiadas.py --historia [días]                       qué habría avisado en los commits de git
    python bot/llaves_cambiadas.py --ver                                   lo que ya se avisó
    python bot/llaves_cambiadas.py --auto                                  el self-check

La revisión de salud de las llaves de la T1 (privado/llaves_t1/salud.md, clase 12 y mejora 8, 01/12/2026): 12 eventos se
editaron más de un día después de cargarlos —#520 RED BULL NACIONAL PERÚ (FDS) a los 48 días, DISCORD STYLE 15 a 19 de
DDS—. *«Hoy el ciclo las vuelve a leer y, si estaban recalculadas, las reabre sin avisar. Un renglón en Logs con "la
llave #N cambió después de pagar: cambia X" deja ver si es una corrección o una trampa.»*

CÓMO SE VE. El ciclo guarda la llave pagada de cada evento en `datos/llaves_t1.json` (la escribe `procesar_entrada`
con lo que quedó en `Resultados`). `bot/pipeline.py` copia ese archivo ANTES del lector (paso 1) y, después de
procesar, esto compara las dos: un evento que ya estaba pagado y ahora paga otra cosa (otra tabla o otro ganador en
una batalla) **y cuya llave de Discord cambió** —su último cambio es más nuevo que el de antes: la editaron, o llegó
otro mensaje que el lector junta al mismo evento—.

⚠️ LO SEGUNDO NO ES OPCIONAL. La paga de un evento cambia todos los días por cosas que no son la llave: una respuesta de
✅ Decidir, el organizador con los botones (`bot/finales.py`), una regla del ciclo (R24 a los 28 días), una corrección
del Dashboard. Ésas las decidió alguien y no son noticia. La señal de la llave sale de lo que ya se guarda: los links de
sus mensajes (el ID de Discord dice cuándo se publicó cada uno) y `ver.min`, los minutos de la primera publicación al
último cambio (`bot/verificar_llaves.minutos()`). Que la ventana del lector vea un mensaje menos no cuenta como cambio:
se compara el ÚLTIMO cambio, que sólo puede crecer si alguien tocó la llave.

⚠️ NO APLICA NADA, Y TAMPOCO LO FRENA. Cuando el ciclo relee una llave, ya la paga como está (`procesar_entrada` reusa
el número y reescribe sus filas): esto sólo lo dice. Para compararla con la llave entera, el aviso trae el recálculo
sin escribir, `gh workflow run recalcular.yml -f leer=<n>`; aplicarlo es de Dlx.

⚠️ AVISAR UNA VEZ, Y EDITAR. Cada cambio tiene su huella (lo que paga ahora); la misma huella no se vuelve a avisar. Si
el mismo evento cambia otra vez el mismo día, se EDITA su mensaje (Discord no notifica una edición); si pasó más de un
día, va un mensaje nuevo, porque es otra cosa. Lo avisado vive en `datos/llaves_cambiadas.json`, que `guardar.sh`
commitea: un dedup cuyo estado muere con el runner no es un dedup. Y si el mensaje no sale, queda pendiente y se
reintenta en la vuelta siguiente (la comparación de esa vuelta ya no lo vería).

Al canal de Logs y no por DM (Dlx, 25/09/2026: *«por DM a mí únicamente… si es algo normal avísalo en el canal»*): una
llave cambiada no traba nada. El título lleva ⚠️, así que también sale en el Dashboard («Lo que avisó Logs»), y la
lista entera, en «Llaves y fondos».
"""
import datetime as dt
import hashlib
import io
import json
import os
import subprocess
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
LLAVES = os.path.join(BASE, 'datos', 'llaves_t1.json')
ESTADO = os.path.join(BASE, 'datos', 'llaves_cambiadas.json')
#: lo que se compara contra la llave de antes: un minuto de tolerancia (`ver.min` va redondeado)
TOLERANCIA_MS = 60 * 1000
#: si el mismo evento cambia otra vez antes de esto, se edita el mensaje que ya está; después, va uno nuevo
EDITAR_H = 24
#: cuántos cambios de cada evento se guardan
GUARDA = 5
#: cuántos nombres y batallas entran en el aviso
MUESTRA = 8


# ── la llave: cuándo cambió por última vez y qué paga ────────────────────────────────────────────────────────────
def _ms_link(link):
    """El instante en que se publicó el mensaje de un link de Discord (su ID lo dice), en ms; o None."""
    try:
        return (int(str(link).rstrip('/').split('/')[-1]) >> 22) + 1420070400000
    except ValueError:
        return None


def publicada(v):
    """Cuándo se publicó el primer mensaje de la llave (ms), o None."""
    ts = [t for t in (_ms_link(l) for l in (v or {}).get('links') or ()) if t]
    return min(ts) if ts else None


def ultimo(v, con_min=True):
    """El último cambio que se le conoce a la llave (ms): el mensaje más nuevo, o la primera publicación más los
    minutos hasta su última edición (`ver.min`). None si no trae links."""
    ts = [t for t in (_ms_link(l) for l in (v or {}).get('links') or ()) if t]
    if not ts:
        return None
    m = ((v or {}).get('ver') or {}).get('min')
    return max(max(ts), min(ts) + int(m) * 60000 if con_min and isinstance(m, (int, float)) else 0)


def _clave(nombre):
    """El nombre sin banderas, espacios ni mayúsculas: «letrao🇨🇱» y «letrao» cobran lo mismo, y que la llave le saque
    la bandera no es noticia (pasó con ALL VALLEY, #609, el 12/11/2026)."""
    import unicodedata
    s = unicodedata.normalize('NFKD', str(nombre or ''))
    return ''.join(c for c in s.lower() if c.isalnum() and ord(c) < 0x2000)


def pagos(v, nombres=None):
    """`{clave: puntos}` de la tabla pagada; si se pasa `nombres`, le anota a cada clave cómo está escrita."""
    out = {}
    for f in (v or {}).get('tabla') or ():
        if isinstance(f, list) and len(f) >= 3 and f[0]:
            k = _clave(f[0]) or str(f[0])
            try:
                out[k] = out.get(k, 0) + int(round(float(f[2] or 0)))
            except (TypeError, ValueError):
                continue
            if nombres is not None:
                nombres.setdefault(k, str(f[0]))
    return out


def ganadores(v):
    """`{(ronda, lados): ganador}` de cada batalla de la llave pagada (los lados ordenados: el orden no es noticia)."""
    out = {}
    for r in (v or {}).get('rondas') or ():
        for b in r.get('b') or ():
            if isinstance(b, list) and b and isinstance(b[0], list):
                k = (str(r.get('r') or ''), tuple(sorted(_clave(x) for x in b[0])))
                out[k] = (' vs '.join(str(x) for x in b[0]), str(b[1] if len(b) > 1 else ''))
    return out


def diferencia(viejo, nuevo):
    """Qué cambió en lo que paga: `{gana: [(nombre, +pts)], pierde: [(nombre, -pts)], bat: [(ronda, lados, antes,
    ahora)]}`, o None si paga lo mismo."""
    nombres = {}
    pn, pv = pagos(nuevo, nombres), pagos(viejo, nombres)
    ds = [(nombres.get(n, n), pn.get(n, 0) - pv.get(n, 0)) for n in sorted(set(pv) | set(pn))]
    gana = sorted([x for x in ds if x[1] > 0], key=lambda x: -x[1])
    pierde = sorted([x for x in ds if x[1] < 0], key=lambda x: x[1])
    gv, gn = ganadores(viejo), ganadores(nuevo)
    bat = [(k[0], gn[k][0], gv[k][1], gn[k][1]) for k in gn if k in gv and _clave(gv[k][1]) != _clave(gn[k][1])]
    if not (gana or pierde or bat):
        return None
    return {'gana': gana, 'pierde': pierde, 'bat': bat}


def cambios(antes, despues):
    """`[{n, nombre, sv, fecha, edit, pub, link, dif}]`: los eventos que YA estaban pagados en `antes`, pagan otra cosa
    en `despues` y cuya llave de Discord cambió entre una y otra (ver el docstring del módulo). Pura."""
    out = []
    for k, nv in sorted((despues or {}).items(), key=lambda x: int(x[0]) if str(x[0]).isdigit() else 0):
        vv = (antes or {}).get(k)
        if not isinstance(vv, dict) or not isinstance(nv, dict):
            continue
        # `ver.min` sólo si las dos lo traen: el día que una llave vieja recibe su primera verificación no es un cambio
        con = isinstance((vv.get('ver') or {}).get('min'), (int, float)) and \
            isinstance((nv.get('ver') or {}).get('min'), (int, float))
        uv, un = ultimo(vv, con), ultimo(nv, con)
        if uv is None or un is None or un <= uv + TOLERANCIA_MS:
            continue
        dif = diferencia(vv, nv)
        if not dif:
            continue
        nuevos = sorted(set(nv.get('links') or ()) - set(vv.get('links') or ()))
        out.append({'n': int(nv.get('n') or k), 'nombre': nv.get('nombre') or '', 'sv': nv.get('sv') or '',
                    'fecha': nv.get('fecha') or '', 'edit': un, 'pub': publicada(nv),
                    'otro_mensaje': bool(nuevos), 'link': (nuevos or list(nv.get('links') or ()) or [''])[-1],
                    'dif': dif})
    return out


def huella(c):
    return hashlib.sha1(json.dumps([c['dif'], c['edit']], ensure_ascii=False, sort_keys=True).encode('utf-8')).hexdigest()[:12]


# ── lo avisado ─────────────────────────────────────────────────────────────────────────────────────────────────────
def leer(ruta=None):
    try:
        with io.open(ruta or ESTADO, encoding='utf-8') as f:
            d = json.load(f) or {}
    except (OSError, ValueError):
        d = {}
    d.setdefault('eventos', {})
    return d


def _iso(ms):
    return dt.datetime.fromtimestamp(ms / 1000.0, dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ') if ms else ''


def anotar(cs, est, ahora=None):
    """Suma a `est` los cambios nuevos (los que no tienen ya su huella) y los deja pendientes de avisar. Devuelve los
    números de evento que entraron. Pura."""
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    nuevos = []
    for c in cs:
        e = est['eventos'].setdefault(str(c['n']), {'cambios': []})
        h = huella(c)
        if any(x.get('huella') == h for x in e['cambios']):
            continue
        e.update({'nombre': c['nombre'], 'sv': c['sv'], 'fecha': c['fecha'], 'link': c['link'] or e.get('link', ''),
                  'pend': True})
        e['cambios'] = (e['cambios'] + [{'huella': h, 't': ahora.strftime('%Y-%m-%dT%H:%M:%SZ'),
                                         'edit': _iso(c['edit']), 'pub': _iso(c['pub']),
                                         'otro_mensaje': c['otro_mensaje'], 'gana': c['dif']['gana'],
                                         'pierde': c['dif']['pierde'], 'bat': c['dif']['bat']}])[-GUARDA:]
        nuevos.append(c['n'])
    return nuevos


def _pts(n):
    return '{:,}'.format(abs(int(n))).replace(',', '.')


def _desde(cb):
    """«12 días después de publicarla», «5 horas después…», o ''."""
    try:
        a = dt.datetime.fromisoformat(cb['pub'].replace('Z', '+00:00'))
        b = dt.datetime.fromisoformat(cb['edit'].replace('Z', '+00:00'))
    except (KeyError, ValueError, AttributeError):
        return ''
    h = (b - a).total_seconds() / 3600
    if h >= 48:
        return '%d días después de publicarla' % round(h / 24)
    return '%d horas después de publicarla' % max(1, round(h))


def texto(n, e):
    """`(título, líneas)` del aviso de un evento: el cambio más nuevo arriba y, si hubo, los de antes en una línea."""
    cb = e['cambios'][-1]
    titulo = '⚠️ La llave #%s cambió después de pagarla' % n
    como = 'llegó otro mensaje de la llave' if cb.get('otro_mensaje') else 'la editaron'
    cuando = _desde(cb)
    ls = ['**%s** (%s, %s): %s%s.' % (e.get('nombre') or '(sin titulo)', e.get('sv') or '?', e.get('fecha') or '?', como,
                                       ', ' + cuando if cuando else ''),
          'El ciclo la volvió a leer y ya paga lo nuevo:']
    if cb.get('gana'):
        ls.append('• Ganan: ' + ', '.join('%s +%s' % (x, _pts(p)) for x, p in cb['gana'][:MUESTRA])
                  + (' y %d más' % (len(cb['gana']) - MUESTRA) if len(cb['gana']) > MUESTRA else ''))
    if cb.get('pierde'):
        ls.append('• Pierden: ' + ', '.join('%s -%s' % (x, _pts(p)) for x, p in cb['pierde'][:MUESTRA])
                  + (' y %d más' % (len(cb['pierde']) - MUESTRA) if len(cb['pierde']) > MUESTRA else ''))
    for r, lados, a, b in (cb.get('bat') or [])[:MUESTRA]:
        ls.append('• %s, %s: ganaba %s, ahora %s' % (r, lados, a or 'nadie', b or 'nadie'))
    if len(e['cambios']) > 1:
        ls.append('Ya había cambiado antes: ' + ', '.join(x['t'][:10] for x in e['cambios'][:-1]) + '.')
    ls.append('Si es una corrección, no hay que hacer nada. Si parece trampa, sácala en el Dashboard (Llaves y fondos) '
              'o márcala en ✅ Decidir.')
    ls.append('Para compararla con la llave entera, sin escribir nada: `gh workflow run recalcular.yml -f leer=%s`' % n)
    if e.get('link'):
        ls.append(e['link'])
    return titulo, ls


def avisar(est, mandar=None, ahora=None):
    """Manda (o edita) el aviso de cada evento pendiente. Se marca avisado sólo si salió. Devuelve cuántos salieron."""
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    if mandar is None:
        sys.path.insert(0, SCR)
        import avisar as AV

        def mandar(t, ls, editar=None):
            return AV.mandar(t, ls, color=AV.AMBAR, canal=AV.CANAL, editar=editar)
    salieron = 0
    for n, e in sorted(est['eventos'].items(), key=lambda x: int(x[0]) if x[0].isdigit() else 0):
        if not e.get('pend'):
            continue
        msg, msg_t = e.get('msg') or '', e.get('msg_t') or ''
        try:
            fresco = msg and (ahora - dt.datetime.fromisoformat(msg_t.replace('Z', '+00:00'))).total_seconds() < EDITAR_H * 3600
        except ValueError:
            fresco = False
        t, ls = texto(n, e)
        r = mandar(t, ls, editar=msg if fresco else None)
        if not r:
            print('   ⚠️ el aviso de la llave #%s no salió: se reintenta en la próxima' % n)
            continue
        if isinstance(r, str):
            e['msg'], e['msg_t'] = r, ahora.strftime('%Y-%m-%dT%H:%M:%SZ')
        e['pend'] = False
        salieron += 1
        print('   ⚠️ avisé que la llave #%s cambió después de pagarla' % n)
    return salieron


def guardar(est, ruta=None):
    est['_leeme'] = ('Las llaves que cambiaron después de pagarlas (bot/llaves_cambiadas.py): por número de evento, los '
                     'últimos cambios —quién gana y quién pierde, qué batalla cambió de ganador—, el mensaje de Logs que '
                     'los avisó (msg) y si falta avisar (pend). Lo lee el Dashboard, en «Llaves y fondos».')
    with io.open(ruta or ESTADO, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(est, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')


def correr(antes, despues=None, aplicar=False, mandar=None, ruta=None, ahora=None):
    """La vuelta del ciclo: compara, anota y avisa. Escribe el estado sólo si algo cambió."""
    if despues is None:
        try:
            with io.open(LLAVES, encoding='utf-8') as f:
                despues = json.load(f) or {}
        except (OSError, ValueError):
            despues = {}
    cs = cambios(antes, despues)
    for c in cs:
        print('   ⚠️ #%s %s (%s, %s): la llave cambió después de pagarla · ganan %d, pierden %d, %d batalla(s)'
              % (c['n'], c['nombre'][:40], c['sv'], c['fecha'], len(c['dif']['gana']), len(c['dif']['pierde']),
                 len(c['dif']['bat'])))
    if not aplicar:
        return cs
    est = leer(ruta)
    previo = json.dumps(est, sort_keys=True, ensure_ascii=False)
    anotar(cs, est, ahora)
    if any(e.get('pend') for e in est['eventos'].values()):
        avisar(est, mandar, ahora)
    if json.dumps(est, sort_keys=True, ensure_ascii=False) != previo:
        guardar(est, ruta)
    return cs


def historia(dias=30):
    """Lo que habría avisado en cada commit de `datos/llaves_t1.json` de los últimos `dias` días (sólo lee git)."""
    hs = subprocess.run(['git', 'log', '--since=%d days ago' % dias, '--reverse', '--format=%H %cI', '--',
                         'datos/llaves_t1.json'], cwd=BASE, capture_output=True, text=True, encoding='utf-8').stdout.split()
    pares = list(zip(hs[0::2], hs[1::2]))
    print('   %d commits de datos/llaves_t1.json en %d días' % (len(pares), dias))

    def version(h):
        r = subprocess.run(['git', 'show', '%s:datos/llaves_t1.json' % h], cwd=BASE, capture_output=True)
        try:
            return json.loads(r.stdout.decode('utf-8'))
        except ValueError:
            return {}
    import zoneinfo
    vistos, ant = {}, None
    for h, t in pares:
        t = dt.datetime.fromisoformat(t).astimezone(zoneinfo.ZoneInfo('America/New_York')).strftime('%d/%m %I:%M %p')
        d = version(h)
        if ant is not None:
            for c in cambios(ant, d):
                vistos.setdefault(c['n'], []).append((t, c))
        ant = d
    for n, xs in sorted(vistos.items()):
        for t, c in xs:
            dif = c['dif']
            print('   #%s %s (%s, %s) · %s ET · %s · ganan %s · pierden %s · %d batalla(s)'
                  % (n, c['nombre'][:36], c['sv'], c['fecha'], t, 'otro mensaje' if c['otro_mensaje'] else 'editada',
                     ', '.join('%s +%d' % x for x in dif['gana'][:3]) or '—',
                     ', '.join('%s %d' % x for x in dif['pierde'][:3]) or '—', len(dif['bat'])))
    print('   %d evento(s) habrían avisado' % len(vistos))
    return vistos


# ── self-check ─────────────────────────────────────────────────────────────────────────────────────────────────────
def _link(ms):
    """Un link de Discord cuyo ID dice que se publicó en `ms`."""
    return 'https://discord.com/channels/1/2/%d' % ((ms - 1420070400000) << 22)


def _self_check():
    import tempfile
    malos = []
    t0 = 1_760_000_000_000                                 # 09/10/2025, un instante cualquiera
    base = {'n': 520, 'nombre': 'RED BULL', 'sv': 'FDS', 'fecha': '14/10', 'links': [_link(t0)], 'ver': {'min': 30},
            'tabla': [['Ana', 'Campeón', 7500], ['Beto', 'Subcampeón', 2500]],
            'rondas': [{'r': 'Final', 'b': [[['Ana', 'Beto'], 'Ana', '']]}]}
    if abs(ultimo(base) - (t0 + 30 * 60000)) > 1 or publicada(base) is None or abs(publicada(base) - t0) > 1:
        malos.append('el último cambio sale de los links y de ver.min: %s' % ultimo(base))
    editada = dict(base, ver={'min': 48 * 24 * 60}, tabla=[['Beto', 'Campeón', 7500], ['Ana', 'Subcampeón', 2500]],
                   rondas=[{'r': 'Final', 'b': [[['Beto', 'Ana'], 'Beto', '']]}])
    cs = cambios({'520': base}, {'520': editada})
    if len(cs) != 1 or cs[0]['dif']['gana'] != [('Beto', 5000)] or cs[0]['dif']['pierde'] != [('Ana', -5000)] \
            or cs[0]['dif']['bat'] != [('Final', 'Beto vs Ana', 'Ana', 'Beto')]:
        malos.append('la llave editada que cambia el campeón: %s' % cs)
    # lo que decidió alguien (✅ Decidir, el organizador, una regla) cambia la paga SIN tocar la llave: no es noticia
    decidido = dict(editada, ver={'min': 30})
    if cambios({'520': base}, {'520': decidido}):
        malos.append('una paga que cambia sin que cambie la llave no se avisa')
    # la llave editada que paga lo mismo (un emoji, el título de una ronda) tampoco
    if cambios({'520': base}, {'520': dict(base, ver={'min': 600})}):
        malos.append('una edición que paga lo mismo no se avisa')
    # la ventana del lector ve un mensaje menos: el último cambio no crece
    dos = dict(base, links=[_link(t0), _link(t0 + 3600000)], ver={'min': 70})
    if cambios({'520': dos}, {'520': dict(decidido, links=[_link(t0 + 3600000)], ver={'min': 10})}):
        malos.append('un mensaje que salió de la ventana del lector no es un cambio')
    # otro mensaje de la llave, un día después, que cambia el ganador
    otro = dict(editada, links=[_link(t0), _link(t0 + 86400000)], ver={'min': 30})
    c2 = cambios({'520': base}, {'520': otro})
    if len(c2) != 1 or not c2[0]['otro_mensaje'] or not c2[0]['link'].endswith(str((t0 + 86400000 - 1420070400000) << 22)):
        malos.append('otro mensaje que cambia el ganador se avisa con su link: %s' % c2)
    # la primera verificación de una llave vieja no es un cambio
    if cambios({'520': dict(base, ver={})}, {'520': dict(editada)}):
        malos.append('ver.min que aparece por primera vez no es una edición')
    # un evento nuevo (no estaba pagado antes) no es un cambio
    if cambios({}, {'520': editada}):
        malos.append('un evento que entra por primera vez no es un cambio')
    # avisar una vez, editar el mismo día, mensaje nuevo después, reintentar lo que no salió
    ruta = os.path.join(tempfile.mkdtemp(), 'c.json')
    mandados = []

    def mandar(t, ls, editar=None):
        mandados.append((t, editar, '\n'.join(ls)))
        return True if editar else 'm%d' % len(mandados)
    ahora = dt.datetime(2026, 12, 1, 15, tzinfo=dt.timezone.utc)
    correr({'520': base}, {'520': editada}, True, mandar, ruta, ahora)
    correr({'520': base}, {'520': editada}, True, mandar, ruta, ahora + dt.timedelta(hours=1))   # la misma huella
    if len(mandados) != 1 or mandados[0][1] is not None or 'recalcular.yml -f leer=520' not in mandados[0][2] \
            or 'Beto +5.000' not in mandados[0][2] or 'Ana -5.000' not in mandados[0][2] \
            or '48 días después de publicarla' not in mandados[0][2] or not mandados[0][0].startswith('⚠️'):
        malos.append('el primer aviso, una sola vez y con el comando del recálculo: %s' % mandados)
    otra = dict(editada, ver={'min': 49 * 24 * 60}, tabla=[['Beto', 'Campeón', 7500], ['Ana', 'Subcampeón', 2000]])
    correr({'520': editada}, {'520': otra}, True, mandar, ruta, ahora + dt.timedelta(hours=2))
    if len(mandados) != 2 or mandados[1][1] != 'm1' or 'Ya había cambiado antes' not in mandados[1][2]:
        malos.append('otro cambio el mismo día edita el mismo mensaje: %s' % mandados[1:])
    otra2 = dict(otra, ver={'min': 51 * 24 * 60}, tabla=[['Beto', 'Campeón', 7000], ['Ana', 'Subcampeón', 2000]])
    correr({'520': otra}, {'520': otra2}, True, mandar, ruta, ahora + dt.timedelta(days=2))
    if len(mandados) != 3 or mandados[2][1] is not None:
        malos.append('un cambio días después va en un mensaje nuevo: %s' % mandados[2:])
    otra3 = dict(otra2, ver={'min': 52 * 24 * 60}, tabla=[['Beto', 'Campeón', 6000], ['Ana', 'Subcampeón', 2000]])
    correr({'520': otra2}, {'520': otra3}, True, lambda *a, **k: False, ruta, ahora + dt.timedelta(days=3))
    est = leer(ruta)
    if not est['eventos']['520'].get('pend') or len(est['eventos']['520']['cambios']) != 4:
        malos.append('el que no salió queda pendiente: %s' % est['eventos']['520'])
    correr({'520': otra3}, {'520': otra3}, True, mandar, ruta, ahora + dt.timedelta(days=3, hours=1))
    if len(mandados) != 4 or leer(ruta)['eventos']['520'].get('pend'):
        malos.append('y sale en la vuelta siguiente, sin que la comparación lo vuelva a ver')
    for m in malos:
        print('   ❌ %s' % m)
    print('   %s la llave que cambia después de pagarla' % ('❌' if malos else '✅'))
    return bool(malos)


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    a = sys.argv[1:]
    if '--auto' in a:
        return 1 if _self_check() else 0
    if '--historia' in a:
        i = a.index('--historia')
        historia(int(a[i + 1]) if len(a) > i + 1 and a[i + 1].isdigit() else 30)
        return 0
    if '--ver' in a:
        for n, e in sorted(leer()['eventos'].items()):
            print('   #%s %s (%s, %s): %d cambio(s)%s' % (n, e.get('nombre'), e.get('sv'), e.get('fecha'),
                                                       len(e.get('cambios') or ()), ' · sin avisar' if e.get('pend') else ''))
        return 0
    if '--antes' in a:
        i = a.index('--antes')
        try:
            with io.open(a[i + 1], encoding='utf-8') as f:
                antes = json.load(f) or {}
        except (IndexError, OSError, ValueError) as e:
            print('   ⚠️ no pude leer la llave de antes (%s): no comparo nada' % str(e)[:60])
            return 0
        try:
            correr(antes, aplicar='--aplicar' in a)
        except Exception as e:                           # noqa: BLE001
            # ⚠️ nunca frena el ciclo: un aviso que tumba lo que vigila es peor que no tenerlo
            print('   ⚠️ no pude mirar las llaves cambiadas (%s)' % str(e)[:80])
        return 0
    print(__doc__)
    return 0


if __name__ == '__main__':
    sys.exit(main())
