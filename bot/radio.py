# -*- coding: utf-8 -*-
"""📻 LA LISTA DE LA RADIO (27/12/2026). Las reglas viven en `bot/radio.js`; los audios ya están en R2.

    python bot/radio.py                       qué suena ahora en cada canal y cuánto dura
    python bot/radio.py --lista estado.json   sube la lista: `{id: {que, t, q, s}}`, lo que escribe el programa que guarda los audios
    python bot/radio.py --quitar ID | --volver ID | --pasar canal | --prender | --apagar
    python bot/radio.py --auto                el self-check, sin red

⚠️ Sólo entra lo que de verdad está en R2: `--lista` pregunta por cada archivo antes de escribir. Una pista que no está deja a todos en silencio.
"""
import io
import json
import os
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

SCR = os.path.dirname(os.path.abspath(__file__))
if SCR not in sys.path:
    sys.path.insert(0, SCR)
CANALES = ('canciones', 'beats', 'rimas')


def mezclar(filas):
    """Que la misma persona no suene dos veces seguidas mientras se pueda: va siempre quien más pistas tiene sin sonar."""
    por = {}
    for f in filas:
        por.setdefault(f[2].lower(), []).append(f)
    out, antes = [], ''
    while any(por.values()):
        q = max((k for k in por if por[k] and (k != antes or sum(1 for v in por.values() if v) == 1)), key=lambda k: (len(por[k]), k))
        out.append(por[q].pop(0))
        antes = q
    return out


def armar(e):
    """`{canal: [[id, título, de quién, segundos]]}` desde `{id: {que, t, q, s}}`."""
    x = {c: [] for c in CANALES}
    for i, f in e.items():
        if f.get('que') in x and float(f.get('s') or 0) > 0:
            x[f['que']].append([i, f.get('t') or '', f.get('q') or '', round(float(f['s']), 2)])
    return {c: mezclar(v) if c != 'rimas' else v for c, v in x.items()}


def mando(cuerpo):
    import requests
    import ulaya_aprende as U
    r = requests.post(U._worker() + '/radio/mando', headers={'x-lg-ciclo': U._clave()}, json=cuerpo, timeout=60)
    try:
        return r.json()
    except ValueError:
        return {'error': 'contestó %d' % r.status_code}


def _kv():
    import subir_datos as SD
    return SD.sesion(), SD.API


def subir(ruta):
    import requests
    from concurrent.futures import ThreadPoolExecutor
    from requests.adapters import HTTPAdapter
    from urllib3.util import Retry
    r2 = requests.Session()   # un corte de la red en una de 120 preguntas no puede dejar una canción afuera
    r2.mount('https://', HTTPAdapter(max_retries=Retry(5, backoff_factor=1, status_forcelist=(429, 500, 502, 503)), pool_maxsize=4))
    with io.open(ruta, encoding='utf-8') as f:
        nueva = armar(json.load(f))
    est = mando({'accion': 'estado'})
    if est.get('error'):
        print('🔴 la radio no contesta:', est['error'])
        return 1
    hay = lambda c, i: r2.head('%s%s/%s.mp3' % (est['base'], c, i), timeout=20).status_code == 200  # noqa: E731
    with ThreadPoolExecutor(3) as ex:
        for c in CANALES:
            ok = list(ex.map(lambda f, c=c: hay(c, f[0]), nueva[c]))
            if ok.count(False):
                print('   ⚠️ %s: %d no están en R2 y no entran' % (c, ok.count(False)))
            nueva[c] = [f for f, b in zip(nueva[c], ok) if b]
    s, api = _kv()
    r = s.get('%s/values/radio' % api, timeout=30)
    vieja = r.json() if r.status_code == 200 else {}
    if {c: vieja.get(c) for c in CANALES} == nueva:
        print('📻 la lista ya es ésa')
        return 0
    r = s.put('%s/values/radio' % api, files={'value': (None, json.dumps(dict(nueva, v=1), ensure_ascii=False, separators=(',', ':'))), 'metadata': (None, '{}')}, timeout=60)
    if r.status_code != 200:
        print('🔴 KV contestó %d' % r.status_code)
        return 1
    if vieja:
        mando({'accion': 'lista', 'vieja': vieja, 'nueva': nueva})
    print('📻 ' + ' · '.join('%s: %d, %s' % (c, len(nueva[c]), dura(nueva[c])) for c in CANALES))
    return 0


def dura(xs):
    m = round(sum(x[3] for x in xs) / 60)
    return '%d h %02d' % (m // 60, m % 60)


def muestra(x):
    if x.get('error'):
        print('🔴', x['error'])
        return 1
    print('📻 %s' % ('prendida' if x['on'] else 'apagada'))
    for c in x['canales']:
        a = c.get('ahora')
        print('   %-10s %3d pistas · %s%s' % (c['c'], len(c['l']), dura(c['l']), ' · va «%s» de %s' % tuple(c['l'][a['n']][1:3]) if a else ''))
    if x['fuera']:
        print('   quitadas: ' + ' · '.join('%s (%s)' % (f[1], f[2]) for f in x['fuera']))
    return 0


def _self_check():
    e = {'a1': {'que': 'canciones', 't': 'Uno', 'q': 'Ana', 's': 60}, 'a2': {'que': 'canciones', 't': 'Dos', 'q': 'Ana', 's': 60}, 'b1': {'que': 'canciones', 't': 'Tres', 'q': 'Bea', 's': 60},
         'x': {'que': 'beats', 't': 'B', 'q': 'DJ', 's': 0}, 'r': {'que': 'rimas', 't': 'R', 'q': 'Final', 's': 9.123}}
    x = armar(e)
    muchas = mezclar([[str(i), '', 'AAAB'[i % 4] if i < 8 else 'C', 1] for i in range(12)])
    casos = [
        ('la misma persona no suena dos veces seguidas', [f[2] for f in x['canciones']] == ['Ana', 'Bea', 'Ana']),
        ('ni con listas disparejas', all(a[2] != b[2] for a, b in zip(muchas, muchas[1:])) and len(muchas) == 12),
        ('si sólo queda una persona, suena igual', len(mezclar([['1', '', 'A', 1], ['2', '', 'A', 1]])) == 2),
        ('sin duración no entra', x['beats'] == [] and x['rimas'] == [['r', 'R', 'Final', 9.12]]),
        ('lo que dura, en horas', dura([['', '', '', 11220]]) == '3 h 07'),
    ]
    for n, bien in casos:
        print('  %s %s' % ('✅' if bien else '❌', n))
    mal = sum(1 for _, b in casos if not b)
    print('✅ radio' if not mal else '❌ radio: %d' % mal)
    return 1 if mal else 0


def main(a):
    if '--auto' in a:
        return _self_check()
    if a and a[0] == '--lista' and len(a) > 1:
        return subir(a[1])
    d = {'accion': (a[0][2:] if a else 'estado')}
    if len(a) > 1:
        d['canal' if a[0] == '--pasar' else 'id'] = a[1]
    if d['accion'] not in ('estado', 'prender', 'apagar', 'pasar', 'quitar', 'volver'):
        print(__doc__)
        return 2
    return muestra(mando(d))


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
