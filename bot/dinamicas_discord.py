# -*- coding: utf-8 -*-
"""🎯 LA DINÁMICA DEL DÍA EN DRA (28/11/2026): mirarla, prenderla y apagarla. Todo lo hace el objeto (bot/dinamicas.js);
este script sólo le pide, con la clave del ciclo.

    python bot/dinamicas_discord.py              el estado: prendida o no, la de hoy y la última que cerró (sólo ids y números)
    python bot/dinamicas_discord.py --vista      la de hoy y las consignas de la semana, sin publicar nada
    python bot/dinamicas_discord.py --prender    la prende (abre la de hoy a las 12 PM ET, o ya si son más de las 12)
    python bot/dinamicas_discord.py --ahora      abre la de hoy ya (o cierra la de ayer), aunque no sea la hora
    python bot/dinamicas_discord.py --apagar     la apaga: lo publicado queda como está
    python bot/dinamicas_discord.py --auto       el self-check, sin red

Dlx, 28/11/2026: «la idea es que haya una dinámica así cada día» y «cambia el canal de contenido rap a dinámicas y retos».
⚠️ El Worker con bot/dinamicas.js tiene que estar desplegado antes (`python bot/desplegar.py`): si no, la ruta da 404.
"""
import io
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCR)
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass


def _pedir(cuerpo):
    import requests
    import clave_ciclo as CC
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        print('sin DISCORD_TOKEN: no puedo pedir nada')
        return None
    r = requests.post(WORKER + '/avisos/dinamica-dc', data=json.dumps(cuerpo).encode('utf-8'),
                      headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'}, timeout=120)
    try:
        return r.status_code, r.json()
    except ValueError:
        return r.status_code, {'error': r.content.decode('utf-8', 'replace')[:120]}


def _resumen(j):
    print('prendida' if j.get('on') else 'APAGADA', '· canal', j.get('canal'))
    a = j.get('actual') or {}
    if a:
        print('la de ahora: %s (%s) · mensaje %s · hilo %s · %s' % (a.get('dia'), a.get('k'), a.get('msg'), a.get('hilo') or '—',
                                                                  'cerrada' if a.get('cerrada') else 'abierta'))
    u = j.get('ult') or {}
    if u:
        print('la última que cerró: %s (%s) · %s rimas · ganó %s con %s 🔥 · premio %s' % (
            u.get('dia'), u.get('k'), u.get('rimas'), u.get('ganador') or 'nadie', u.get('fuegos'), u.get('pago') or '—'))
    if j.get('vuelta'):
        print('esta vuelta:', json.dumps(j['vuelta'], ensure_ascii=False))


def main(argv):
    if '-h' in argv or '--help' in argv:
        print(__doc__)
        return 0
    if '--auto' in argv:
        ok = 'dinamicas.js' in io.open(os.path.join(SCR, 'desplegar.py'), encoding='utf-8').read()
        print(('  ✅' if ok else '  ❌') + ' bot/dinamicas.js está entre los módulos que se despliegan')
        return 0 if ok else 1
    accion = next((a[2:] for a in argv if a in ('--vista', '--prender', '--apagar', '--ahora')), 'estado')
    r = _pedir({'accion': accion})
    if not r:
        return 1
    st, j = r
    if st != 200 or not j.get('ok'):
        print('🔴 el Worker contestó %s: %s' % (st, j.get('error')))
        return 1
    if accion == 'vista':
        h = j.get('hoy') or {}
        print('HOY %s · %s %s\n  %s\n  %s' % (h.get('dia'), h.get('emoji'), h.get('t'), h.get('que'), h.get('consigna')))
        print('medida: %s' % json.dumps(j.get('medida'), ensure_ascii=False))
        print('\nLA SEMANA:')
        for x in j.get('semana') or []:
            print('  %s  %-18s %s' % (x.get('dia'), x.get('t'), x.get('consigna')))
        return 0
    _resumen(j)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
