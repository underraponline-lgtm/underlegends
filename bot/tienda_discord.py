# -*- coding: utf-8 -*-
"""🛍️ LA TIENDA EN EL CANAL DE DRA (28/11/2026): prenderla, apagarla y mirarla antes. Todo lo hace el objeto
(bot/tienda_dc.js) con el catálogo privado que ya tiene: este script sólo le pide, con la clave del ciclo.

    python bot/tienda_discord.py                       el estado: prendida o no, el canal y qué mensajes hay (sólo ids)
    python bot/tienda_discord.py --vista <carpeta>     los mensajes que saldrían HOY, sin publicar, a <carpeta>/tienda_dc.json
    python bot/tienda_discord.py --prender             la prende y publica ya la vitrina de hoy (sólo las que no vienen tapadas, con --tapar)
    python bot/tienda_discord.py --prender --tapar     igual, con las primeras piezas de la vitrina tapadas como en la página
    python bot/tienda_discord.py --ahora               una vuelta ya (edita lo que cambió), aunque no haya cambiado el día
    python bot/tienda_discord.py --apagar              la apaga: los mensajes quedan como están (borrarlos es a mano)

🔑 Dlx, 28/11/2026: *«en tienda pon las cosas que van rotando, o sea pon todo lo que hemos hecho hasta ahora»*.

🔒 LOS MENSAJES TRAEN EL CATÁLOGO (nombres, precios), que no va al repo público ni a un log de CI: este script nunca los
imprime, y `--vista` se niega a escribir adentro del repo. Correrlo desde la PC de Dlx, no desde un workflow.
⚠️ El Worker con `bot/tienda_dc.js` tiene que estar desplegado antes (`python bot/desplegar.py`): si no, la ruta da 404.
"""
import io
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, SCR)
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'


def _pedir(cuerpo):
    import requests
    import clave_ciclo as CC
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        print('sin DISCORD_TOKEN: no puedo pedir nada')
        return None
    r = requests.post(WORKER + '/avisos/tienda-discord', data=json.dumps(cuerpo).encode('utf-8'),
                      headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'}, timeout=60)
    try:
        return r.status_code, r.json()
    except ValueError:
        return r.status_code, {'error': r.content.decode('utf-8', 'replace')[:120]}


def _resumen(j):
    """sólo claves, ids y números: nada del catálogo"""
    print('prendida' if j.get('on') else 'APAGADA', '· canal', j.get('canal'), '· tapar' if j.get('tapar') else '')
    msgs = j.get('msgs') or {}
    for k in j.get('claves') or []:
        print('  %-8s %s' % (k, msgs.get(k) or '—'))
    u = j.get('ult') or {}
    if u:
        print('última vuelta:', u.get('pedidos'), 'pedidos ·', ', '.join('%s %s' % (h[0], h[1]) for h in u.get('hechos') or []) or 'nada cambió')
    v = j.get('vuelta')
    if v:
        print('esta vuelta:', json.dumps({k: v[k] for k in v if k != 'hechos'}),
              ', '.join('%s %s' % (h[0], h[1]) for h in v.get('hechos') or []))


def _dentro_del_repo(ruta):
    a, b = os.path.normcase(os.path.abspath(ruta)), os.path.normcase(BASE)
    return a == b or a.startswith(b + os.sep)


def main(argv):
    if '-h' in argv or '--help' in argv:
        print(__doc__)
        return 0
    if '--vista' in argv:
        i = argv.index('--vista')
        carpeta = argv[i + 1] if len(argv) > i + 1 and not argv[i + 1].startswith('--') else ''
        if not carpeta:
            import tempfile
            carpeta = os.path.join(tempfile.gettempdir(), 'tienda_discord')
        if _dentro_del_repo(carpeta):
            print('🔒 --vista no escribe adentro del repo (es público y los mensajes traen el catálogo): elige otra carpeta')
            return 2
        r = _pedir({'accion': 'vista', **({'tapar': True} if '--tapar' in argv else {})})
        if not r:
            return 1
        st, j = r
        if st != 200 or not j.get('ok'):
            print(st, j.get('error'))
            return 1
        os.makedirs(carpeta, exist_ok=True)
        ruta = os.path.join(carpeta, 'tienda_dc.json')
        with io.open(ruta, 'w', encoding='utf-8') as f:
            json.dump(j['mensajes'], f, ensure_ascii=False, indent=1)
        for x in j['mensajes']:
            md = x.get('medida') or {}
            print('  %-8s %2d componentes · %4d letras %s' % (x['k'], md.get('componentes', 0), md.get('letras', 0),
                                                            '· ' + '; '.join(md['problemas']) if md.get('problemas') else ''))
        print('→', ruta)
        return 0
    accion = 'prender' if '--prender' in argv else 'apagar' if '--apagar' in argv else 'ahora' if '--ahora' in argv else 'estado'
    cuerpo = {'accion': accion}
    if accion == 'prender' and '--tapar' in argv:
        cuerpo['tapar'] = True
    r = _pedir(cuerpo)
    if not r:
        return 1
    st, j = r
    if st != 200 or not j.get('ok'):
        print(st, j.get('error'))
        return 1
    _resumen(j)
    return 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except AttributeError:
        pass
    sys.exit(main(sys.argv[1:]))
