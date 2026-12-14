# -*- coding: utf-8 -*-
"""📊 QUÉ SE USA Y QUÉ NO, EN TODA LA LIGA: 30 días, cruzado contra TODO lo que existe.

    python herramientas/que_se_usa.py            el informe: comandos, botones, páginas, toques y notificaciones
    python herramientas/que_se_usa.py --nada     sólo lo que nadie usó en 30 días
    python herramientas/que_se_usa.py --json     lo crudo del objeto (`todo` de /avisos/uso-ciclo)
    python herramientas/que_se_usa.py --auto     el self-check, sin red

Dlx, 13/12/2026: *«asegúrate que cualquier cosa relacionada a la liga global sea trackeable para nosotros para sacar
datos de qué cosas son usadas, cuáles no, etc.»*.

DE DÓNDE SALE CADA NÚMERO (todo en el objeto, `bot/avisos.js`; nunca quién, salvo las personas distintas):
    personas   `acciones`: cuántas cuentas distintas tocaron cada comando (`cmd:`), botón (`btn:`), formulario (`mod:`)
               o acción de la página con cuenta (`web:`). Por PREFIJO del custom_id. Se guardan 35 días
    veces      `clics`: cuántas veces. La página manda cada toque («sección:etiqueta»), el bot cada interacción con su
               detalle (`discord:/crew ver`, `discord:btn bzn res`: `detalleDiscord()`, desde el 13/12/2026) y la
               notificación cada vez que se toca (`push:<adónde>`, bot/paginas/sw.js). Se guardan 90 días
    páginas    `secciones`: cada página, una vez por navegador y por día (la lista es `SECC_EV`)

LO QUE EXISTE sale del código, no de una lista a mano: los comandos de `bot/registrar.mjs`, los prefijos de botón que
atiende `bot/worker.js` (`que === 'xx'`) y las páginas de `SECC_EV`. Así un comando nuevo aparece solo en «nadie lo usó».

⚠️ LO QUE NO SE PUEDE MEDIR desde acá: las reacciones con emoji y los mensajes que la gente escribe en los canales (el
bot no lee el Gateway salvo en vivo), y los botones que son LINKS (Discord abre el link sin avisarle al bot: si llevan a
la página, se ven en las llegadas con `?de=`).
"""
import io
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, os.path.join(BASE, 'bot'))
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
#: qué es cada prefijo, para leer el informe (los que no están acá salen con el prefijo solo)
NOMBRE = {'ap': 'apuestas', 'apo': 'apodo', 'ar': 'antiraid', 'baja': 'baja de avisos', 'bb': 'busco batalla',
          'bvp': 'prueba Premium', 'bzn': 'buzón', 'c': 'carta de alguien', 'cfg': 'settings', 'cw': 'crews',
          'dd': 'drops', 'dt': 'drops', 'dud': 'dudas', 'ecr': 'impoescritas', 'eq': 'equipar', 'faq': 'FAQ',
          'fo': 'foros', 'hp': 'help', 'jm': 'jurado (comentario)', 'ju': 'jurado', 'jul': 'juegos de ULAYA',
          'mw': 'Most Wanted', 'ntf': 'notify', 'pos': 'postulaciones', 'pr': 'rol de aviso', 'prs': 'preséntate',
          'pse': 'panel del Pase', 'qg': 'quién gana', 'rcb': 'recibidor', 'rg': 'regreso', 'rsal': 'recibidor (salida)',
          'su': 'setup', 'sw': 'staff web', 'tk': 'tickets', 'vdc': 'verificar', 've': 'votar'}
#: los prefijos que son del staff o de prueba: no cuentan como «nadie lo usa»
NO_PUBLICOS = {'cfg', 'ar', 'su', 'sw', 'owner', 'setup', 'antiraid', 'settings', 'dashboard', 'ping'}


def _leer(*p):
    with io.open(os.path.join(BASE, *p), encoding='utf-8') as f:
        return f.read()


def comandos(txt=None):
    """Los comandos de primer nivel de `COMANDOS` (bot/registrar.mjs): `name` a cuatro espacios. Pura con `txt`"""
    txt = _leer('bot', 'registrar.mjs') if txt is None else txt
    ini = txt.find('const COMANDOS = [')
    fin = txt.find('\n];', ini)
    bloque = txt[ini:fin] if ini >= 0 else ''
    # los de varias líneas (`name` a cuatro espacios) y los de una (`  { name: 'drops', type: 1, …`)
    n = re.findall(r"^    name: '([^']+)'", bloque, re.M) + re.findall(r"^  \{ name: '([^']+)'", bloque, re.M)
    return sorted({m.lower() for m in n})


def prefijos(txt=None):
    """Los prefijos de custom_id que atiende el Worker (`que === 'xx'`). Pura con `txt`"""
    txt = _leer('bot', 'worker.js') if txt is None else txt
    # los prefijos son cortos (`bzn`, `rsal`); `que === 'salir'` y compañía son subacciones de adentro de un módulo
    return sorted(set(re.findall(r"\bque === '([a-z_]{1,4})'", txt)) - {'link', 'si'})


def paginas(txt=None):
    """Las páginas que se cuentan (`SECC_EV` de bot/avisos.js), sin los bloques del Inicio. Pura con `txt`"""
    txt = _leer('bot', 'avisos.js') if txt is None else txt
    m = re.search(r'export const SECC_EV = new Set\(\[(.*?)\]\);', txt, re.S)
    return sorted(x for x in re.findall(r"'([a-z0-9-]+)'", m.group(1) if m else '') if not re.match(r'^[ip]-', x))


def cruzar(todo, cmds, pres, pags):
    """`{area: [(nombre, personas, veces)]}` con todo lo que existe, usado o no. Pura"""
    per = {q: p for q, p, _d in todo.get('acciones') or []}
    veces = {k: n for k, n, _d in todo.get('clics') or []}
    secc = dict(todo.get('secc') or [])
    det_cmd = {}
    for k, n in veces.items():
        if k.startswith('discord:/'):
            raiz = k[len('discord:/'):].split(' ')[0]
            det_cmd[raiz] = det_cmd.get(raiz, 0) + n
    det_btn = {}
    for k, n in veces.items():
        m = re.match(r'^discord:(?:btn|mod) ([a-z0-9_-]+)', k)
        if m:
            det_btn[m.group(1)] = det_btn.get(m.group(1), 0) + n
    out = {
        'comandos': [(c, per.get('cmd:' + re.sub(r'[^a-z0-9_-]', '', c), 0), det_cmd.get(c, 0)) for c in cmds],
        'botones': [(p, per.get('btn:' + p, 0) + per.get('mod:' + p, 0), det_btn.get(p, 0)) for p in pres],
        'paginas': [(s, None, secc.get(s, 0)) for s in pags],
    }
    for area in out:
        out[area].sort(key=lambda f: (-(f[2] or 0), -(f[1] or 0), f[0]))
    return out


def detalle(todo, pre):
    """Las etiquetas de `clics` que empiezan con `pre`, de más a menos. Pura"""
    return sorted(((k[len(pre):], n) for k, n, _d in todo.get('clics') or [] if k.startswith(pre)), key=lambda x: -x[1])


def _auto():
    reg = ("const COMANDOS = [\n  {\n    name: 'card',\n    options: [{\n      name: 'quien' }],\n  },\n  {\n    name: 'Carta',\n  },\n"
           "  { name: 'drops', type: 1 },\n];\n")
    assert comandos(reg) == ['card', 'carta', 'drops'], comandos(reg)
    assert prefijos("if (que === 'bzn') {} if (que === 'tk') {}") == ['bzn', 'tk']
    assert paginas("export const SECC_EV = new Set(['inicio', 'plazas', 'i-reels', 'p-pase']);") == ['inicio', 'plazas']
    todo = {'acciones': [['cmd:card', 7, 3], ['btn:bzn', 2, 2]],
            'clics': [['discord:/card', 20, 3], ['discord:btn bzn res', 5, 2], ['push:eventos', 4, 2]], 'secc': [['inicio', 90]]}
    c = cruzar(todo, ['card', 'crew'], ['bzn', 'tk'], ['inicio', 'plazas'])
    assert c['comandos'][0] == ('card', 7, 20) and c['comandos'][1] == ('crew', 0, 0), c
    assert c['botones'][0] == ('bzn', 2, 5) and c['paginas'][1] == ('plazas', None, 0), c
    assert detalle(todo, 'push:') == [('eventos', 4)]
    # y sobre el código de verdad: que haya qué cruzar
    assert len(comandos()) >= 15 and len(prefijos()) >= 15 and 'plazas' in paginas(), (comandos(), prefijos(), paginas())
    print('   ✅ comandos, prefijos y páginas salen del código (%d, %d, %d)' % (len(comandos()), len(prefijos()), len(paginas())))
    print('   ✅ el cruce pone en cero lo que nadie usó')
    print('   todo bien')


def main():
    if '--auto' in sys.argv:
        return _auto()
    import requests
    import clave_ciclo as CC
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        sys.exit('falta DISCORD_TOKEN en .env')
    r = requests.get(WORKER + '/avisos/uso-ciclo', headers={'x-lg-ciclo': CC.clave(tok)}, timeout=60)
    r.raise_for_status()
    todo = r.json().get('todo')
    if not todo:
        sys.exit('el Worker desplegado todavía no trae `todo`: corre `python bot/desplegar.py`')
    if '--json' in sys.argv:
        return print(json.dumps(todo, ensure_ascii=False, indent=1))
    c = cruzar(todo, comandos(), prefijos(), paginas())
    print('📊 Qué se usa en la Liga · desde %s (30 días)' % todo.get('d30'))
    print('   personas = cuentas distintas (desde %s) · veces = toques (desde %s)\n' % (
        (todo.get('desde') or {}).get('acciones'), (todo.get('desde') or {}).get('clics')))
    nombres = {'comandos': '⌨️  COMANDOS DE DISCORD', 'botones': '🔘 BOTONES Y FORMULARIOS (por prefijo)', 'paginas': '🌐 PÁGINAS DE LA WEB'}
    solo_nada = '--nada' in sys.argv
    for area, filas in c.items():
        usados = [f for f in filas if (f[1] or 0) or (f[2] or 0)]
        nada = [f[0] for f in filas if not ((f[1] or 0) or (f[2] or 0)) and f[0] not in NO_PUBLICOS]
        print(nombres[area] + '  ·  %d usados, %d sin uso' % (len(usados), len(nada)))
        if not solo_nada:
            for n, p, v in usados:
                print('   %-30s %s%6s veces' % ((n + ' · ' + NOMBRE[n]) if area == 'botones' and n in NOMBRE else n, '' if p is None else '%4d personas ' % p, v or '—'))
        if nada:
            print('   ❌ nadie: ' + ', '.join(NOMBRE.get(x, x) if area == 'botones' else x for x in nada))
        print()
    if solo_nada:
        return
    for pre, titulo in (('discord:', '🔎 DISCORD, EL DETALLE (subcomando o botón exacto)'),
                        ('push:', '🔔 NOTIFICACIONES TOCADAS, por adónde llevan')):
        d = detalle(todo, pre)
        print(titulo + ('' if d else '  ·  todavía nada (se cuenta desde el 13/12/2026)'))
        for k, n in d[:60]:
            print('   %-34s %6d' % (k, n))
        print()
    web = [(k, n) for k, n, _d in todo.get('clics') or [] if not k.startswith(('discord:', 'push:', 'buzon:'))]
    web.sort(key=lambda x: -x[1])
    print('👆 LO MÁS TOCADO EN LA PÁGINA (de %d etiquetas)' % len(web))
    for k, n in web[:40]:
        print('   %-40s %6d' % (k, n))
    raros = [(q, p) for q, p, _d in todo.get('acciones') or [] if q.startswith('web:')]
    raros.sort(key=lambda x: -x[1])
    print('\n🧾 ACCIONES DE LA PÁGINA CON CUENTA (personas)')
    for q, p in raros[:40]:
        print('   %-40s %4d' % (q[4:], p))


if __name__ == '__main__':
    main()
