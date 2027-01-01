# -*- coding: utf-8 -*-
"""🔎 MÁS PRUEBAS PARA ✅ DECIDIR, con lo que ya se guarda (29/12/2026).

Dlx: *«la evidencia le falta como actualización, ya que hemos agregado nuevas cosas que dan más evidencia… la idea es que
sea cómodo para el staff web»*. Medido ese día sobre las 114 preguntas abiertas: 11 estaban contestadas o cargadas y seguían
abiertas, 11 eran de ligas que ya cerraron o siguieron, 20 llegaban cortadas y 7 traían «» donde iba el nombre.

Acá vive lo que se puede decir de una pregunta sin preguntarle nada a nadie: cómo se anota cada cuenta, si dos cuentas se
anotaron la misma noche, qué dice hoy el mensaje de la llave, si se le preguntó a quien organizó, y cuándo una pregunta ya no
hace falta. Todo son funciones puras sobre `datos/`; las llaman `decidir._pistas()`, `decidir.para_web()` y
`pendientes._resuelto_ya()`.

⚠️ SON HECHOS Y NO RESPUESTAS: quién es quién lo decide una persona. Y nunca sale el número de una cuenta suelto, ni quién
pidió no publicar sus batallas, ni un texto de un chat.

    python sheet/decidir_pruebas.py            # el self-check
"""
import collections
import datetime as dt
import difflib
import io
import json
import os
import sys
import re
from zoneinfo import ZoneInfo

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ET = ZoneInfo('America/New_York')
_C = {}


def _datos(nombre):
    if nombre not in _C:
        try:
            with io.open(os.path.join(BASE, 'datos', nombre + '.json'), encoding='utf-8') as f:
                _C[nombre] = json.load(f)
        except (OSError, ValueError):
            _C[nombre] = {}
    return _C[nombre]


def _filas():
    return (_datos('inscritos_hist') or {}).get('filas') or []


def cuando(snowflake):
    """El momento de un mensaje de Discord, en hora del este; `None` si no es un ID."""
    try:
        return dt.datetime.fromtimestamp(((int(snowflake) >> 22) + 1420070400000) / 1000, ET)
    except (TypeError, ValueError, OverflowError, OSError):
        return None


def _bandera(ccs):
    ccs = ccs if isinstance(ccs, str) else ''.join(ccs or ())
    return ''.join(chr(0x1F1E6 + ord(c) - 97) for c in ccs if 'a' <= c <= 'z') if len(ccs) % 2 == 0 else ''


def nombre_de_inscripcion(msg, filas=None):
    """Lo que escribió esa inscripción («blaxx 🇨🇱»), por el ID de su mensaje. `''` si no está guardada.

    🔑 El texto salió de `gente_eventos.json` el 19/12/2026 (es de la gente y el repo es público) y la pista «se anotaron y no
    aparecen» quedó diciendo «». El nombre, sin el resto del texto, está en `inscritos_hist.json`."""
    if filas is None:
        if 'por_msg' not in _C:
            _C['por_msg'] = {str(f[0]): f for f in _filas() if len(f) >= 4}
        f = _C['por_msg'].get(str(msg))
    else:
        f = next((x for x in filas if str(x[0]) == str(msg)), None)
    if not f or not f[3]:
        return ''
    b = _bandera(f[4]) if len(f) > 4 else ''
    return str(f[3]) + (' ' + b if b else '')


def _de_cuenta(did, filas=None):
    if filas is None:
        if 'por_cuenta' not in _C:
            m = _C['por_cuenta'] = {}
            for f in _filas():
                if len(f) >= 4 and f[3]:
                    m.setdefault(str(f[2]), []).append(f)
        return _C['por_cuenta'].get(str(did)) or []
    return [f for f in filas if str(f[2]) == str(did) and f[3]]


def se_anota(did, filas=None, tope=3):
    """«blaxx» 7 veces y «bla» 2, la última el 05/12 en FVS: con qué nombres se anotó esa cuenta en la temporada."""
    xs = _de_cuenta(did, filas)
    if not xs:
        return ''
    c = collections.Counter(str(f[3]) for f in xs)
    top = c.most_common(tope)
    dic = ['«%s» %s' % (n, 'una vez' if v == 1 else '%d veces' % v) for n, v in top]
    if len(c) > tope:
        dic.append('otros %d nombres' % (len(c) - tope) if len(c) - tope > 1 else 'otro nombre')
    u = max(xs, key=lambda f: int(f[0]))
    d = cuando(u[0])
    return (dic[0] if len(dic) == 1 else ', '.join(dic[:-1]) + ' y ' + dic[-1]) + (
        ', la última el %s en %s' % (d.strftime('%d/%m'), u[1]) if d else '')


#: hasta cuántos minutos entre dos inscripciones del mismo servidor es «la misma convocatoria»
MISMA_MIN = 120


def misma_noche(a, b, filas=None):
    """`(sv, dd/mm, minutos, nombre de a, nombre de b)` de la vez que las dos cuentas se anotaron más cerca una de otra en el
    mismo servidor, si fue la misma convocatoria (`MISMA_MIN`). Pesa en contra de que sean la misma persona; no lo prueba."""
    mejor = None
    for x in _de_cuenta(a, filas):
        tx = cuando(x[0])
        for y in _de_cuenta(b, filas):
            if x[1] != y[1]:
                continue
            m = abs((tx - cuando(y[0])).total_seconds()) / 60
            if m <= MISMA_MIN and (mejor is None or m < mejor[2]):
                mejor = (x[1], tx.strftime('%d/%m'), m, str(x[3]), str(y[3]))
    return mejor


def de_cuentas(pares, filas=None):
    """Las pistas de una pregunta de identidad. `pares`: `[(etiqueta, cuenta)]`, con la misma etiqueta que ya usa la pista de
    los servidores («La de «X»», «La que usó /card»): la página las junta en la misma columna."""
    out, pares = [], [(e, str(d)) for e, d in pares if str(d or '').isdigit()]
    for e, d in pares:
        s = se_anota(d, filas)
        out.append('🗓️ %s se anota: %s' % (e, s) if s else '🗓️ %s nunca se anotó en un evento' % e)
    if len(pares) == 2 and pares[0][1] != pares[1][1]:
        m = misma_noche(pares[0][1], pares[1][1], filas)
        if m:
            out.append('👥 Las dos cuentas se anotaron en %s el %s, con %s de diferencia, como «%s» y «%s»: parece que son dos '
                       'personas' % (m[0], m[1], '%d minutos' % round(m[2]) if round(m[2]) != 1 else 'un minuto', m[3], m[4]))
    return out


def parecidos_primero(xs, nombre, norm):
    """`[(texto, dueño)]` con los que más se parecen a `nombre` primero, y sin los vacíos: de quince que se anotaron y no
    salen en la llave, importa el que se escribe parecido."""
    k = norm(re.sub('[\U0001F1E6-\U0001F1FF]+', '', str(nombre or '')))
    f = lambda t: difflib.SequenceMatcher(None, k, norm(re.sub('[\U0001F1E6-\U0001F1FF]+', '', t))).ratio()  # noqa: E731
    return sorted((x for x in xs if str(x[0]).strip()), key=lambda x: -max([f(x[0])] + ([f(x[1])] if x[1] else [])))


def _msg(link):
    m = re.search(r'/channels/\d+/\d+/(\d+)', str(link or ''))
    return m.group(1) if m else ''


def _pelado(s):
    return re.sub(r'[\W_]+', '', re.sub('[\U0001F1E6-\U0001F1FF]+', '', str(s or '')).lower())


def de_la_llave(link, podios=None, finales=None, opciones=None):
    """Lo que dice HOY el mensaje de esa llave y si se le preguntó a quien la organizó. ⚠️ El podio es lo que escribió quien
    organiza: es una pista, y a veces el campeón no sale en la última ronda."""
    k = _msg(link)
    if not k:
        return []
    podios = (_datos('decidir_ia') or {}).get('podios') if podios is None else podios
    finales = _datos('finales') if finales is None else finales
    out, p, f = [], (podios or {}).get(k) or {}, (finales or {}).get(k) or {}
    if p.get('c'):
        # una sola letra o un número no es un nombre: es un pedazo que leyó mal
        s = str(p.get('s') or '').strip()
        # …y si ése no es una de las respuestas, se dice: el bot leyó la llave a medias (29/12/2026, «1200» de FVS)
        gan = [_pelado(o[5:]) for o in opciones or [] if re.match(r'gan[oó] ', o, re.I)]
        c = _pelado(p['c'])
        fuera = opciones is not None and c and not any(c in g or g in c for g in gan if g)
        out.append('🏆 Hoy el mensaje de la llave dice: campeón %s%s%s' % (
            str(p['c']).strip(), ', segundo %s' % s if len(s) > 2 else '',
            '. No está entre las respuestas porque el bot leyó la llave a medias: con «La completo en Discord» se arregla' if fuera else ''))
    if f:
        r = [str(v) for v in (f.get('respondidas') or {}).values() if v]
        d = re.match(r'\d{4}-(\d\d)-(\d\d)', str(f.get('preguntada') or ''))
        if f.get('sin_permiso'):
            out.append('📨 El bot no le pudo preguntar a quien organizó: no tiene permiso en ese canal')
        elif r:
            out.append('📨 Quien organizó contestó: %s' % ', '.join(r[:3]))
        elif d:
            out.append('📨 Se le preguntó a quien organizó el %s/%s y no contestó' % (d.group(2), d.group(1)))
    return out


#: lo que va último: no es una prueba, es lo que ULAYA todavía espera
_AL_FINAL = ('👁️',)
_ID = re.compile(r'(?<![/\d])\d{17,20}(?!\d)')


def sin_ids(texto, por_id=None):
    """El texto sin números de cuenta sueltos: el que tiene dueño dice su nombre. Los de un link se quedan."""
    return _ID.sub(lambda m: (por_id or {}).get(m.group(0)) or 'una cuenta', str(texto or ''))


def para_leer(texto, por_id=None):
    """Las pistas en el orden en que ayudan —lo que falta esperar, al final— y sin números de cuenta sueltos: el que tiene
    dueño dice su nombre."""
    ls = [x for x in str(texto or '').split('\n') if x.strip() and x.strip() != '—']
    ls = [x for x in ls if not x.startswith(_AL_FINAL)] + [x for x in ls if x.startswith(_AL_FINAL)]
    return sin_ids('\n'.join(ls), por_id)


# ── cuándo ya no hace falta preguntar ────────────────────────────────────

def espera_contestada(origen, detalle, decision_evento):
    """⏸️ La que esperaba a Dlx (`llaves_a_entrada.ORIGEN_ESPERA`) y ya tiene su decisión. `''` si sigue haciendo falta.

    🔴 OCHO QUEDARON ABIERTAS (medido el 29/12/2026): el evento se cargó corregido el 02/12 y el 27/12, y la pregunta seguía
    diciendo «queda como está hasta que contestes». El lector las suelta con esta misma decisión (`espera_a_dlx()`), así que
    contestarlas ya no cambiaba nada."""
    if str(origen or '').strip().lower() != 'lector: espera a dlx':
        return ''
    ps = [x.strip() for x in str(detalle or '').rsplit(' · ', 2)]
    d = decision_evento(*ps) if len(ps) == 3 else None
    return {'cuenta': 'ya se contestó: el evento quedó corregido',
            'no cuenta': 'ya se contestó: el evento no cuenta'}.get(d, '')


_LIGA = re.compile(r'^LIGA TERMINADA: (\S+) · (.+) · sin batallas desde el (\d{4}-\d\d-\d\d)$')


def liga_contestada(detalle, web, fin_de=None):
    """🏆 La «Liga terminada» que ya no hace falta: su servidor anunció al campeón, ya se dijo cómo terminó, o hubo batallas
    después del día por el que se preguntó. `''` si sigue haciendo falta.

    ⚠️ Que el servidor haya vuelto a hablar de ella NO la cierra: una pregunta cerrada no vuelve, y si para otra vez con la
    misma última batalla nadie preguntaría. `fin_de(liga, día)`: si `decisiones.json` ya dice cómo terminó."""
    m = _LIGA.match(str(detalle or ''))
    if not m:
        return ''
    lid, n, ult = m.groups()
    if fin_de and fin_de(lid, ult):
        return 'ya se dijo cómo terminó %s' % n
    L = next((x for x in (web or {}).get('ligas') or [] if str(x.get('id')) == lid), None)
    if not L:
        return ''
    f = L.get('fin')
    if f:
        c = (f.get('campeon') or f.get('c')) if isinstance(f, dict) else ''
        return 'su servidor ya anunció que la ganó %s' % c if c else '%s ya terminó' % n
    if L.get('cancelada'):
        return '%s quedó a medias: no tiene campeón' % n
    hoy = str(L.get('ult_t') or '')[:10]
    if hoy > ult:
        return '%s siguió: tuvo batallas el %s/%s' % (n, hoy[8:10], hoy[5:7])
    return ''


def _self_check():
    mal = []

    def ok(c, que):
        if not c:
            mal.append(que)
            print('   ✗ ' + que)

    def sf(y, mo, d, h, mi):
        return str((int(dt.datetime(y, mo, d, h, mi, tzinfo=ET).timestamp() * 1000) - 1420070400000) << 22)
    a, b, c = '100000000000000001', '100000000000000002', '100000000000000003'
    fs = [[sf(2026, 12, 5, 20, 0), 'FVS', a, 'blaxx', 'cl'], [sf(2026, 12, 5, 20, 41), 'FVS', b, 'blas', ''],
          [sf(2026, 11, 1, 20, 0), 'FFA', a, 'blaxx', 'cl'], [sf(2026, 11, 2, 20, 0), 'FFA', c, 'otro', 'ar']]
    ok(nombre_de_inscripcion(fs[0][0], fs) == 'blaxx 🇨🇱' and nombre_de_inscripcion('5', fs) == '', 'el nombre de una inscripción, con su bandera')
    ok(se_anota(a, fs) == '«blaxx» 2 veces, la última el 05/12 en FVS', 'con qué nombre se anota: %r' % se_anota(a, fs))
    p = de_cuentas([('La de «Blaxx»', a), ('La de Blas', b)], fs)
    ok(len(p) == 3 and '41 minutos' in p[2] and p[0].startswith('🗓️ La de «Blaxx» se anota: '), 'las dos la misma noche: %r' % p)
    ok(misma_noche(a, c, fs) is None, 'otro día no es la misma noche')
    ok('nunca se anotó' in de_cuentas([('Su cuenta', '100000000000000009')], fs)[0], 'la que nunca se anotó se dice')
    n = lambda s: re.sub(r'[^a-z0-9]', '', str(s).lower())  # noqa: E731
    ok([x[0] for x in parecidos_primero([('zeta', ''), ('', 'X'), ('lowensr', ''), ('b', 'Lowen')], 'Lowen 🇨🇱', n)] == ['b', 'lowensr', 'zeta'],
       'primero el que se parece, y sin los vacíos')
    lk = 'https://discord.com/channels/1/2/3'
    ok(de_la_llave(lk, {'3': {'c': 'panchok', 's': '7'}}, {'3': {'sin_permiso': True}}) ==
       ['🏆 Hoy el mensaje de la llave dice: campeón panchok', '📨 El bot no le pudo preguntar a quien organizó: no tiene permiso en ese canal'],
       'lo que dice el mensaje, y que no se pudo preguntar')
    ok(de_la_llave(lk, {}, {'3': {'preguntada': '2026-10-12 11:32 AM ET'}}) == ['📨 Se le preguntó a quien organizó el 12/10 y no contestó'], 'que no contestó')
    ok(de_la_llave('', {}, {}) == [], 'sin link no hay nada que decir')
    pod = {'3': {'c': 'Motera🇪🇸', 's': ''}}
    ok('No está' not in de_la_llave(lk, pod, {}, ['Ganó motera 🇪🇸  + medster', 'No cuenta'])[0] and 'No está' in de_la_llave(lk, pod, {}, ['Ganó Ana', 'No cuenta'])[0],
       'el campeón que no está entre las respuestas se avisa')
    t = para_leer('👁️ En vigilancia\nLa de 123456789012345678 · https://discord.com/users/123456789012345678\n✍️ algo', {'123456789012345678': 'Ana'})
    ok(t.split('\n') == ['La de Ana · https://discord.com/users/123456789012345678', '✍️ algo', '👁️ En vigilancia'], 'el orden y los números: %r' % t)
    de = lambda e, s, f: {'A': 'cuenta', 'B': 'no cuenta'}.get(e)  # noqa: E731
    ok(espera_contestada('lector: espera a Dlx', 'A · FFA · 01/12', de) and espera_contestada('lector: espera a Dlx', 'B · FFA · 01/12', de)
       and not espera_contestada('lector: espera a Dlx', 'C · FFA · 01/12', de) and not espera_contestada('llaves', 'A · FFA · 01/12', de),
       'la que esperaba se cierra sólo con su decisión')
    det = 'LIGA TERMINADA: fzl · FZ League · sin batallas desde el 2026-11-20'
    w = lambda **k: {'ligas': [dict({'id': 'fzl', 'ult_t': '2026-11-20T10:00:00Z'}, **k)]}  # noqa: E731
    ok(liga_contestada(det, w()) == '' and liga_contestada(det, w(anu='2026-12-20')) == '' and liga_contestada(det, {'ligas': []}) == '',
       'la que paró de verdad sigue abierta, también si su servidor volvió a hablar')
    ok('siguió' in liga_contestada(det, w(ult_t='2026-12-27T17:52:43Z')) and 'MCO' in liga_contestada(det, w(fin={'campeon': 'MCO'}))
       and 'a medias' in liga_contestada(det, w(cancelada=True)) and 'cómo terminó' in liga_contestada(det, w(), lambda *x: True),
       'la que siguió, la que tiene campeón, la que quedó a medias y la contestada se cierran')
    print('decidir_pruebas: %s' % ('%d mal' % len(mal) if mal else 'todo bien'))
    return len(mal)


if __name__ == '__main__':
    raise SystemExit(1 if _self_check() else 0)
