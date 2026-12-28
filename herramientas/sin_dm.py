# -*- coding: utf-8 -*-
"""EL BOT NO LE MANDA DMs A NADIE MÁS QUE A DLX… SALVO A QUIEN LOS PIDE CON UN BOTÓN.

    python herramientas/sin_dm.py          dónde se abre un DM y a quién
    python herramientas/sin_dm.py --auto   lo mismo, y sale con 1 si hay uno a otra persona

🔑 Dlx, 25/09/2026: *«el bot no hace ningún DM en Discord, ¿no? Sólo a mí.
Eso de notificaciones sólo queremos que sea por la website y la
notificación. No quiero que haya riesgo de que nos baneen el bot»*.

Los DMs no pedidos son lo que Discord castiga como spam, y un bot baneado
se lleva puestos `/card`, el vigía de avisos y el ciclo entero. Por eso lo
de cada persona —«desbloqueaste tu tarjeta», «subiste de rango», el evento
que arranca— sale **sólo** como notificación de la página (Web Push, ver
`bot/avisos.js`), nunca por Discord.

⚠️ HOY SON DOS, Y LOS DOS SON A DLX:

- `bot/alertar.py` `dm()`: las alertas del ciclo, a `dueno()`, que lee la
  constante `DUENO` (de `bot/avisos.js` desde el 04/10/2026; antes vivía en worker.js).
- `bot/avisos.js` `avisarDueno()`: el resultado de SU «probando», a
  `this.dueno`, que es la misma `DUENO` pasada por el cron del vigía.

🔔 LA ÚNICA EXCEPCIÓN, DESDE EL 14/12/2026 (Dlx: *«me gusta más eso de los privados porque es una opción… así funcionan los
bots: el único requisito es que el usuario tiene que haber presionado eso»*): `bot/recordatorios.js`, los recordatorios
que cada uno pide con «🔔 Avísame». Sólo ESE archivo puede abrir un DM a otra persona, y el destinatario tiene que llamarse
`pidio` (sale de las filas que crea el botón). Cualquier otro DM a otra persona, en cualquier otro lado, sigue en rojo.

🔴 ES UNA REGLA, NO UNA LISTA: se busca en todo el código cada lugar que abre
un DM —`users/@me/channels`, el único endpoint de Discord que lo hace— y el
destinatario tiene que ser el dueño. Un DM nuevo a cualquier otra persona
pone rojo a CI (`.github/workflows/chequeos.yml`) antes de llegar al bot.
"""
import os
import re
import subprocess
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALTAR = ('.git', 'node_modules', '__pycache__', 'docs', 'salida', 'disenos')
#: lo único que puede ir como destinatario de un DM: el dueño
DUENO_OK = re.compile(r"recipient_id['\"]?\s*[:=]\s*(dueno\(\)|this\.dueno\b|DUENO\b)")
#: 🔔 la excepción: el recordatorio pedido, sólo en este archivo y sólo a `pidio`
PEDIDO_ARCHIVO = 'bot/recordatorios.js'
PEDIDO_OK = re.compile(r"recipient_id['\"]?\s*:\s*pidio\b")
#: 🤐 «Callar todo» (28/12/2026): estos tres nombran la dirección para RECONOCERLA y no abren ningún DM. Valen sólo mientras no
#: nombren a ningún destinatario en todo el archivo: sin `recipient_id`, Discord no abre nada
SOLO_RECONOCE = ('bot/callado/sitecustomize.py', 'bot/callado_prueba.py', 'bot/mando_prueba.mjs', 'grabador/mando_prueba.js')
YO = os.path.abspath(__file__)


def _carpetas():
    """`(raiz, archivos)` de todo lo que puede llegar al repo: lo que git ya sigue y lo nuevo que no está ignorado
    (22/12/2026: recorrer el disco entraba en copias de trabajo ignoradas y pasaba del minuto). Sin git, el disco entero."""
    r = None
    try:
        r = subprocess.run(['git', 'ls-files', '-z', '-co', '--exclude-standard'], cwd=BASE, capture_output=True, timeout=60)
    except (OSError, subprocess.SubprocessError):
        pass
    if r is None or r.returncode or not r.stdout:
        for raiz, dirs, arcs in os.walk(BASE):
            dirs[:] = [d for d in dirs if d not in SALTAR]
            yield raiz, arcs
        return
    for x in r.stdout.decode('utf-8', 'replace').split('\0'):
        if x and not set(x.split('/')[:-1]) & set(SALTAR):
            yield os.path.join(BASE, *x.split('/')[:-1]), [x.split('/')[-1]]


def lugares():
    """`[(ruta, línea, texto, ok)]` de cada DM que el código abre."""
    out = []
    for raiz, arcs in _carpetas():
        for a in arcs:
            if not a.endswith(('.py', '.js', '.mjs')):
                continue
            p = os.path.join(raiz, a)
            if os.path.abspath(p) == YO:
                continue
            try:
                with open(p, encoding='utf-8') as f:
                    ls = f.read().split('\n')
            except (OSError, UnicodeDecodeError):
                continue
            for i, l in enumerate(ls):
                if 'users/@me/channels' not in l:
                    continue
                # el destinatario va en esa línea o en las dos de abajo
                cerca = ' '.join(ls[i:i + 3])
                ruta = os.path.relpath(p, BASE).replace('\\', '/')
                bien = bool(DUENO_OK.search(cerca)) or (ruta == PEDIDO_ARCHIVO and bool(PEDIDO_OK.search(cerca)))
                bien = bien or (ruta in SOLO_RECONOCE and not any('recipient_id' in y for y in ls))
                out.append((ruta, i + 1, l.strip()[:90], bien))
    return out


def _self_check():
    mal = 0

    def ok(cond, que):
        nonlocal mal
        mal += not cond
        print('   %s %s' % ('✅' if cond else '🔴', que))

    print('\n  sin_dm.py — el bot no le manda DMs a nadie más que a Dlx\n')
    # la regla, sobre casos armados
    ok(DUENO_OK.search("data=json.dumps({'recipient_id': dueno()}))"), 'a `dueno()` vale')
    ok(DUENO_OK.search('body: JSON.stringify({ recipient_id: this.dueno }) });'), 'a `this.dueno` vale')
    ok(not DUENO_OK.search("json={'recipient_id': did}"), 'a cualquier otro ID, no')
    ok(not DUENO_OK.search('recipient_id: a.quien'), 'tampoco al de un aviso personal')
    ok(PEDIDO_OK.search('body: JSON.stringify({ recipient_id: pidio }) });') and not PEDIDO_OK.search('recipient_id: quien'),
       'el recordatorio pedido: sólo a `pidio` (y sólo en %s)' % PEDIDO_ARCHIVO)
    # y sobre el código de verdad
    ls = lugares()
    for ruta, n, _t, bien in ls:
        ok(bien, '%s:%d abre un DM %s' % (ruta, n, ('a quien lo pidió' if ruta == PEDIDO_ARCHIVO else 'al dueño') if bien else 'A OTRA PERSONA'))
    ok(len(ls) >= 3, 'encontró los tres de hoy (alertar.py, avisos.js y el recordatorio pedido): %d' % len(ls))
    print('\n  %s\n' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return mal


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        return 1 if _self_check() else 0
    for ruta, n, t, bien in lugares():
        print('%s %s:%d  %s' % ('✅' if bien else '🔴', ruta, n, t))
    return 0


if __name__ == '__main__':
    sys.exit(main())
