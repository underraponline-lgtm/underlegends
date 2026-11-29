# -*- coding: utf-8 -*-
"""🎯 «BUSCO BATALLA», DEL LADO DE LA CONSOLA (29/11/2026). Todo vive en bot/busco.js.

    python bot/busco.py --estado     prendido o no, cuántos en cada cola, batallas de la semana
    python bot/busco.py --prender    lo prende y publica (o pone al día) el panel fijado en 【🎯】buscar-batalla
    python bot/busco.py --apagar     lo apaga (la página deja de mostrarlo)
    python bot/busco.py --panel      vuelve a dibujar el panel
    python bot/busco.py --auto       el self-check, sin red

· UNA SOLA COLA para Discord (el panel de buscar-batalla) y la página (Eventos): 🎙️ de voz, con hilo y cypher por nivel,
  o ✍️ escrita (la cola de las impoescritas, bot/escritas.js). La de voz es amistosa y trae la hoja de puntuación de
  Under Legends (la página de Krish) para quien juzgue.
· APAGADO HASTA LOS 3.000 de DRA, como todo lo nuevo.
"""
import json
import os
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
ACCIONES = {'--estado': 'estado', '--prender': 'prender', '--apagar': 'apagar', '--panel': 'panel'}


def _pedir(accion):
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import requests
    import clave_ciclo as CC
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    r = requests.post(WORKER + '/busco/ciclo', data=json.dumps({'accion': accion}).encode('utf-8'),
                      headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'}, timeout=60)
    try:
        return r.status_code, r.json()
    except ValueError:
        return r.status_code, {'error': r.content.decode('utf-8', 'replace')[:120]}


def resumen(r):
    """Una línea de lo que contestó el objeto. Pura."""
    if not isinstance(r, dict) or not r.get('ok'):
        return '🔴 %s' % ((r or {}).get('error') if isinstance(r, dict) else r)
    return '%s busco batalla %s · %d en voz · %d en escrita · %d batallas en 7 días · panel %s' % (
        '✅' if r.get('on') else '⏸️', 'prendido' if r.get('on') else 'apagado', int(r.get('voz') or 0),
        int(r.get('escrita') or 0), int(r.get('batallas') or 0), 'publicado' if r.get('panel') else 'sin publicar')


def _self_check():
    fallas = []
    if '⏸️ busco batalla apagado' not in resumen({'ok': True, 'on': False}):
        fallas.append('apagado no se dice')
    if '2 en voz' not in resumen({'ok': True, 'on': True, 'voz': 2, 'panel': '1'}):
        fallas.append('la cola no se cuenta')
    if not resumen({'error': 'ruta'}).startswith('🔴'):
        fallas.append('un error no se ve')
    for f in fallas:
        print('  🔴 ' + f)
    print('  %s busco.py: %d fallas' % ('🔴' if fallas else '✅', len(fallas)))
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
