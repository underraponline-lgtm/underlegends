# -*- coding: utf-8 -*-
"""✍️ LA TABLA DE LA PLUMA Y LAS IMPOESCRITAS, DEL LADO DE LA CONSOLA (29/11/2026). Todo vive en bot/escritas.js.

    python bot/escritas.py --estado     prendidas o no, la cola, las escritas en curso
    python bot/escritas.py --prender    prende las impoescritas y publica (o pone al día) la tabla fijada
    python bot/escritas.py --apagar     las apaga (la tabla se queda, los puntos también)
    python bot/escritas.py --tabla      pone al día la tabla fijada
    python bot/escritas.py --auto       el self-check, sin red

· A, LA TABLA DE LA PLUMA: la dinámica del día suma puntos de la temporada (🥇 5 · 🥈 3 · 🥉 2, 1 por participar) y la
  tabla fijada en 🎯˚┊dinamicas-y-retos se edita sola.
· B, LAS IMPOESCRITAS: «Busco escrita» entra a la cola, el bot junta a los dos de nivel más parecido, abre un hilo y
  arbitra: turnos de 3 minutos, 2 rondas, 10 minutos de votación. Si alguien espera solo 10 minutos, los que escriben
  seguido se enteran por la campana (con tope por día).
· APAGADAS HASTA LOS 3.000 de DRA, como todo lo nuevo.
"""
import json
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
ACCIONES = {'--estado': 'estado', '--prender': 'prender', '--apagar': 'apagar', '--tabla': 'tabla'}


def _pedir(accion):
    import os
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import requests
    import clave_ciclo as CC
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    r = requests.post(WORKER + '/escritas', data=json.dumps({'accion': accion}).encode('utf-8'),
                      headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'}, timeout=60)
    try:
        return r.status_code, r.json()
    except ValueError:
        return r.status_code, {'error': r.content.decode('utf-8', 'replace')[:120]}


def resumen(r):
    """Una línea de lo que contestó el objeto. Pura."""
    if not isinstance(r, dict) or not r.get('ok'):
        return '🔴 %s' % ((r or {}).get('error') if isinstance(r, dict) else r)
    return '%s impoescritas %s · %d en la cola · %d en curso · %d en la tabla · tabla %s' % (
        '✅' if r.get('on') else '⏸️', 'prendidas' if r.get('on') else 'apagadas', int(r.get('cola') or 0),
        int(r.get('vivas') or 0), int(r.get('top') or 0), 'publicada' if r.get('tabla') else 'sin publicar')


def _self_check():
    fallas = []
    if '⏸️ impoescritas apagadas' not in resumen({'ok': True, 'on': False}):
        fallas.append('apagadas no se dice')
    if '2 en la cola' not in resumen({'ok': True, 'on': True, 'cola': 2, 'tabla': '1'}):
        fallas.append('la cola no se cuenta')
    if not resumen({'error': 'ruta'}).startswith('🔴'):
        fallas.append('un error no se ve')
    if set(ACCIONES.values()) != {'estado', 'prender', 'apagar', 'tabla'}:
        fallas.append('las acciones no son las del objeto')
    for f in fallas:
        print('  🔴 ' + f)
    print('  %s escritas.py: %d fallas' % ('🔴' if fallas else '✅', len(fallas)))
    return 1 if fallas else 0


def main():
    a = sys.argv[1:]
    if '--auto' in a:
        return _self_check()
    for k, acc in ACCIONES.items():
        if k in a:
            st, r = _pedir(acc)
            print('   ' + resumen(r) + ('' if st == 200 else ' (%s)' % st))
            return 0 if st == 200 and r.get('ok') else 1
    print(__doc__)
    return 0


if __name__ == '__main__':
    sys.exit(main())
