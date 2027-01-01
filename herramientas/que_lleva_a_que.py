# -*- coding: utf-8 -*-
"""QUE LLEVA A QUE: de donde llega la gente, que hace despues de cada cosa y que va junto con competir o verificarse.

    python herramientas/que_lleva_a_que.py          los numeros, para leer
    python herramientas/que_lleva_a_que.py --json   lo mismo, crudo
    python herramientas/que_lleva_a_que.py --auto   el self-check, sin red

Dlx, 25/12/2026: *«necesitamos traquear todo, toda accion que lleve a otra accion, correlacion»*. Lo guarda `bot/pasos.js` en el
objeto y lo da `/avisos/pasos-ciclo` con la clave del ciclo: SOLO NUMEROS, nunca quien. El camino de una persona, con su nombre,
lo ve solo Dlx en el Dashboard.

⚠️ «VAN JUNTOS» NO ES «LO CAUSO». «Lo hizo» es que parte de los que hicieron esa accion logro la meta en los 7 dias siguientes, y
   «no» que parte de los que estuvieron activos y no la hicieron. Quien vota tambien es quien mas compite: para saber si algo
   CAUSA otra cosa hay que probarlo con unos si y otros no.
⚠️ El orden se guarda desde el 25/12/2026. Lo que va junto se lee de `acciones`, los ultimos 90 dias.
📚 El camino de cada persona dura la temporada; el resumen por grupos queda para siempre (`camino_sem`).
"""
import io
import json
import os
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

AQUI = os.path.dirname(os.path.abspath(__file__))
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'


def pc(n):
    return ('%s %%' % n).replace('.', ',')


def texto(r):
    """Las lineas del informe (pura)."""
    c = r['camino']
    out = ['%d pasos en %d dias: %d personas con cuenta y %d pestañas sin cuenta' % (c['pasos'], r['dias'], c['personas'], c['sin_cuenta'])]
    if r.get('grupos'):
        out.append('\nPOR GRUPO                          personas  vuelve  compite  drop')
        for g in r['grupos']:
            out.append('  %-32s %6d' % (g['nombre'], g['personas']) + ('  %6s  %7s  %5s  · %s' % (pc(g['vuelve']), '—' if g['compitio'] is None else pc(g['compitio']), pc(g['drop']),
                       ' · '.join('%s %s' % (q, pc(p)) for q, p in g['hacen'][:4])) if g.get('hacen') else '  (poca gente)'))
    out.append('\nDE DONDE LLEGAN            visitas  siguio  con cuenta  drop')
    out += ['  %-24s %7d  %6s  %10s  %5s' % (x['de'][:24], x['n'], pc(x['sigue']), pc(x['cuenta']), pc(x['drop'])) for x in c['llegan'][:15]]
    out.append('\nQUE HACEN JUSTO DESPUES')
    for x in c['siguen'][:20]:
        va = ' · '.join('%s %s' % (q, pc(p)) for q, _, p in x['va'][:3])
        out.append('  %-34s %4d  → %s · se va %s' % (x['que'][:34], x['personas'], va or '—', pc(x['fin_p'])))
    out.append('\nQUE VA JUNTO (%d dias)      lo logro / quien no lo hizo' % r['junto_dias'])
    for m in r['junto']:
        out.append('  ' + m['nombre'].upper())
        out += ['    %-28s %4d personas  %6s / %s' % (x['que'][:28], x['personas'], pc(x['si']), pc(x['no'])) for x in m['mas'][:8]] or ['    (falta gente)']
    if r.get('embudo'):
        out.append('\nLO MIRAN Y LO HACEN (%d dias)    vio  toco  compitio  lo logro   (hasta 7 dias despues de verlo; +N sin cuenta)' % r['junto_dias'])
        out += ['  %-28s %5d %5d %9d %9d   +%d' % (x['nombre'], x['vio'], x['toco'], x['compitio'], x['logro'], x['sin']) for x in r['embudo']]
    if r.get('chat'):
        out.append('\nDROPS DEL CHAT  ' + ' · '.join('%s %s' % (k, v) for k, v in r['chat'].items()))
    if r.get('avisos'):
        out.append('\nTRAS UN AVISO (24 h)')
        out += ['  %-20s %4d  %s' % (x['tipo'], x['n'], pc(x['hizo'])) for x in r['avisos']]
    return out


def bajar():
    import requests
    sys.path.insert(0, os.path.join(AQUI, '..', 'bot'))
    import clave_ciclo as CC
    import fotos as F
    r = requests.get(WORKER + '/avisos/pasos-ciclo', headers={'x-lg-ciclo': CC.clave(F.env('DISCORD_TOKEN'))}, timeout=60)
    r.raise_for_status()
    return r.json()


def _auto():
    r = {'dias': 7, 'junto_dias': 90, 'grupos': [{'nombre': 'Con tarjeta', 'personas': 9, 'vuelve': 50, 'compitio': None, 'drop': 10, 'hacen': [['ranking:· abre', 80]]}, {'nombre': 'Con Premium', 'personas': 2}], 'camino': {'pasos': 9, 'personas': 2, 'sin_cuenta': 1,
         'llegan': [{'de': 'instagram.com', 'n': 4, 'personas': 4, 'sigue': 75.0, 'cuenta': 25, 'drop': 0}],
         'siguen': [{'que': 'inicio:· abre', 'por': 'web', 'personas': 3, 'n': 4, 'va': [['ranking:· abre', 2, 50]], 'fin': 2, 'fin_p': 50}]},
         'junto': [{'meta': 'compitio', 'nombre': 'Competir', 'mas': [{'que': 'web:votar', 'personas': 20, 'si': 75, 'no': 25, 'veces': 3}], 'menos': []},
                   {'meta': 'drop', 'nombre': 'Abrir un Drop', 'mas': [], 'menos': []}],
         'embudo': [{'k': 'buscados', 'nombre': 'Los Buscados', 'vio': 12, 'sin': 7, 'toco': 5, 'compitio': 4, 'logro': 1}],
         'chat': {'cayeron': 3, 'reclamados': 2}, 'avisos': [{'tipo': 'drop', 'n': 5, 'hizo': 40, 'va': []}]}
    t = '\n'.join(texto(r))
    assert 'ranking:· abre 80 %' in t and '(poca gente)' in t, t
    assert '2 personas con cuenta y 1 pestañas' in t and 'instagram.com' in t and '75,0 %' in t, t
    assert 'ranking:· abre 50 %' in t and 'se va 50 %' in t and 'web:votar' in t and '(falta gente)' in t and 'cayeron 3' in t, t
    assert t.split('Los Buscados')[1].split('\n')[0].split() == ['12', '5', '4', '1', '+7'], t
    print('✅ que lleva a que: el informe se arma bien')


if __name__ == '__main__':
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
    if '--auto' in sys.argv:
        _auto()
    else:
        d = bajar()
        print(json.dumps(d, ensure_ascii=False, indent=1) if '--json' in sys.argv else '\n'.join(texto(d)))
