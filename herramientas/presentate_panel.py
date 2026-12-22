# -*- coding: utf-8 -*-
"""🙋 EL PANEL DE «PRESÉNTATE», en DRA (28/11/2026; con el dragón desde el 22/12/2026).

    python herramientas/presentate_panel.py              qué haría, sin tocar nada (el canal, si ya hay panel, el texto)
    python herramientas/presentate_panel.py --publicar   lo publica UNA vez y lo fija (o pone al día el que ya está), y pone al
                                                         día el de abajo, si está
    python herramientas/presentate_panel.py --auto       el self-check, sin red
    python herramientas/presentate_panel.py --abajo      arma grabador/presentate_panel.js: el panel que el grabador vuelve a
                                                         poner ABAJO de todo

📌 SIEMPRE ABAJO (28/11/2026, Dlx: «que sea un sticky message»). El fijado se queda; además el grabador (`PanelAbajo` de
grabador/presentate.js) pone el panel al final del canal después de cada presentación y borra el suyo de antes. Los dos son el
MISMO mensaje (`cuerpo()`). ⚠️ Corto a propósito: se repite debajo de cada presentación.

🐉 Dlx, 22/12/2026, al ver la muestra: «si dale, pon los cinco en DRA así». La portada, dos filas (presentarte y tu premio) y
la cola, con las piezas de bot/carteles_dragon.py. La plantilla para copiar ya no va escrita: quien prefiere escribir igual
puede, y el bot lo reconoce (`PLANTILLA` de bot/presentate.js, que es también el formulario).

🔎 El canal se busca POR NOMBRE (NFKD: «•「🙋」preséntate»), fuera del ARCHIVO. El panel que ya está se reconoce por
«Presentarme» (`prs:modal`): correrlo dos veces no deja dos.
⚠️ Sólo LEE de Discord salvo con `--publicar`. «Presentarme» lo contesta el Worker.
⚠️ `--abajo` escribe en grabador/, que NUNCA va directo a main: `herramientas/grabador_noche.py --guardar`.
"""
import io
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'bot')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

GUILD = '841017460341604382'
API = 'https://discord.com/api/v10'
JS = os.path.join(BASE, 'bot', 'presentate.js')
PANEL = 'presentate'
VERIFICAR = 'verificateaqui'
UA = 'DiscordBot (https://underlegends.pages.dev, 1)'
COLOR = 0xFF5A5F


def plantilla(ruta=JS):
    """La `PLANTILLA` de bot/presentate.js (JSON puro entre las dos marcas)."""
    s = io.open(ruta, encoding='utf-8', newline='').read().replace('\r\n', '\n')
    m = re.search(r'// PLANTILLA:inicio\nexport const PLANTILLA = (\{.*?\});\n// PLANTILLA:fin', s, re.S)
    if not m:
        raise SystemExit('no encuentro el bloque PLANTILLA en %s' % ruta)
    return json.loads(m.group(1))


def _n(s):
    import unicodedata
    return ''.join(c for c in unicodedata.normalize('NFKD', str(s or '')).lower() if c.isalnum())


def canal_de(canales, fin):
    """El canal de texto de DRA cuyo nombre (NFKD, sólo letras y números) termina en `fin`, fuera del ARCHIVO. `None` si no
    hay o hay dos. Pura."""
    cats = {c['id']: _n(c.get('name')) for c in canales if c.get('type') == 4}
    cand = [c for c in canales if c.get('type') in (0, 5) and _n(c.get('name')).endswith(fin)
            and 'archivo' not in cats.get(c.get('parent_id'), '')]
    return cand[0] if len(cand) == 1 else None


def id_boton(ruta=JS):
    """El custom_id de «Presentarme» (`ID_BOTON` de bot/presentate.js: el Worker contesta ése y ningún otro)."""
    s = io.open(ruta, encoding='utf-8').read()
    m = re.search(r"export const ID_BOTON = '([^']+)';", s)
    if not m:
        raise SystemExit('no encuentro ID_BOTON en %s' % ruta)
    return m.group(1)


def cuerpo(p, verificar=''):
    """El mensaje del panel, en Components V2 y sin que suene nadie. Pura."""
    import carteles_dragon as CD
    et, emo = p['boton']
    ver = CD._b('✅ Verificarme', 'https://discord.com/channels/%s/%s' % (GUILD, verificar)) if verificar else None
    return {'flags': CD.V2, 'allowed_mentions': {'parse': []}, 'components': [{'type': 17, 'accent_color': COLOR, 'components': [
        CD._im('p_presentate', '¿Quién eres?'), CD._im('t_presentate', 'Cuéntanos de ti'),
        CD._r('gafete', 'Preséntate', 'Tu **AKA**, tu **país** y qué buscas. Es un formulario corto.', CD._b('%s %s' % (emo, et), id_boton(), 3)),
        CD._r('huevo_m', 'Premio', 'Un **Dragón Drop**, uno por cuenta. Se cobra **con la verificación**.', ver),
        CD._im('c_presentate', 'La cola del dragón')]}]}


#: el nombre de la versión que baja el grabador
MODO = 'dragon'
ABAJO_JS = os.path.join(BASE, 'grabador', 'presentate_panel.js')


def js_abajo(c):
    """`grabador/presentate_panel.js` (el grabador se despliega sólo con sus *.js: un .json no viaja). Pura."""
    return ('// 📌 GENERADO por `python herramientas/presentate_panel.py --abajo` (no se edita a mano): el panel de preséntate que\n'
            '// el grabador vuelve a poner abajo de todo (`PanelAbajo` de presentate.js).\n'
            'export const MODO = %s;\nexport const VERSIONES = %s;\n') % (json.dumps(MODO), json.dumps({MODO: c}, ensure_ascii=False, indent=1))


def el_panel(mensajes, bot_id):
    """El primero de `mensajes` que es el panel del bot (suyo, con «Presentarme»), o None. Pura."""
    return next((m for m in mensajes or [] if str((m.get('author') or {}).get('id')) == str(bot_id)
                 and '"%s"' % id_boton() in json.dumps(m.get('components') or [])), None)


def _token():
    tok = os.environ.get('DISCORD_TOKEN')
    if tok:
        return tok
    import fotos as F
    return F.env('DISCORD_TOKEN')


def _fijados(requests, cab, canal):
    r = requests.get('%s/channels/%s/pins' % (API, canal), headers=cab, timeout=20)
    if r.status_code == 200:
        return r.json()
    r = requests.get('%s/channels/%s/messages/pins' % (API, canal), headers=cab, timeout=20)
    return [x.get('message') or {} for x in (r.json() or {}).get('items') or []] if r.status_code == 200 else []


def main(publicar, abajo=False):
    import requests
    cab = {'Authorization': 'Bot ' + _token(), 'User-Agent': UA}
    r = requests.get('%s/guilds/%s/channels' % (API, GUILD), headers=cab, timeout=20)
    if r.status_code != 200:
        print('🔴 Discord no me dio los canales de DRA (%s)' % r.status_code)
        return 1
    panel, ver = canal_de(r.json(), PANEL), canal_de(r.json(), VERIFICAR)
    if not panel:
        print('🔴 no encuentro un único canal que termine en «%s»' % PANEL)
        return 1
    c = cuerpo(plantilla(), ver['id'] if ver else '')
    if abajo:
        io.open(ABAJO_JS, 'w', encoding='utf-8', newline='\n').write(js_abajo(c))
        print('✅ %s' % ABAJO_JS)
        return 0
    url = '%s/channels/%s' % (API, panel['id'])
    bot_id = (requests.get(API + '/users/@me', headers=cab, timeout=20).json() or {}).get('id', '')
    ya = el_panel(_fijados(requests, cab, panel['id']), bot_id)
    ult = requests.get(url + '/messages?limit=30', headers=cab, timeout=20)
    de_abajo = el_panel([m for m in (ult.json() if ult.status_code == 200 else []) if not m.get('pinned')], bot_id)
    print('🙋 #%s · verificación: %s' % (panel['name'], '#' + ver['name'] if ver else 'NO ENCONTRADO (sin ese botón)'))
    print('📌 fijado: %s · abajo: %s' % (ya['id'] if ya else 'no hay, se publica UNO', de_abajo['id'] if de_abajo else 'no hay (lo pone el grabador)'))
    if not publicar:
        print('(sin --publicar no toco nada)')
        return 0
    edita = dict(c, content=None, embeds=[], attachments=[])
    mal = 0
    for m in [x for x in (ya, de_abajo) if x]:
        rp = requests.patch('%s/messages/%s' % (url, m['id']), headers=cab, json=edita, timeout=60)
        mal += rp.status_code != 200
        print('%s %s' % ('✅ al día' if rp.status_code == 200 else '🔴 %s %s' % (rp.status_code, rp.text[:200]), m['id']))
    if not ya:
        rp = requests.post(url + '/messages', headers=cab, json=c, timeout=60)
        if rp.status_code not in (200, 201):
            print('🔴 Discord no lo dejó (%s): %s' % (rp.status_code, rp.text[:200]))
            return 1
        rf = requests.put('%s/pins/%s' % (url, rp.json()['id']), timeout=30,
                          headers=dict(cab, **{'X-Audit-Log-Reason': 'Liga Global: el panel de presentate (Dlx)'}))
        print('✅ publicado %s%s' % (rp.json()['id'], '' if rf.status_code in (200, 204) else ' · ⚠️ no lo pude fijar (%s)' % rf.status_code))
    return 1 if mal else 0


def _self_check():
    fallas = 0

    def ok(c, que):
        nonlocal fallas
        print(('  ✅ ' if c else '  ❌ ') + que)
        fallas += 0 if c else 1
    p = plantilla()
    ok([c[0] for c in p['campos']] == ['aka', 'pais', 'busca', 'mas'],
       'la plantilla sencilla de bot/presentate.js: AKA, País, ¿Qué buscas? y «Algo más de ti» (Dlx: «algo sencillo»)')
    ok(p['campos'][2][1].endswith('(competir, aprender, cypher, comunidad)') and 'opcional' in p['campos'][3][1],
       '«¿Qué buscas?» con sus cuatro opciones, y lo último dice que es opcional')
    c = cuerpo(p, '1506094409438199988')
    t = json.dumps(c, ensure_ascii=False)
    ok('"url": ""' not in t and ':0>' not in t, 'cada imagen y cada ícono está subido')
    ok(t.count('"prs:modal"') == 1 and '"Presentarme"' in t and t.count('/1506094409438199988"') == 1 and c['allowed_mentions'] == {'parse': []},
       '«Presentarme» (abre el formulario) y «Verificarme», una vez cada uno, y no suena nadie')
    ok('Verificarme' not in json.dumps(cuerpo(p, '')) and '"prs:modal"' in json.dumps(cuerpo(p, '')), 'sin el canal de verificación: sin ese botón')
    ok('—' not in t and not re.search(r"\b(tenés|podés|querés|sabés|entrá|mirá|anotate|verificate|jugá|elegí|sumate|vos)\b(?!-)", t, re.I),
       'sin rayas largas y en «tú»')
    md = p['modal']
    ok(len(md) <= 5 and len(p['modal_titulo']) <= 45 and all(len(x[1]) <= 45 and len(x[2]) <= 100 and len(x[3]) <= 100 for x in md)
       and [x[0] for x in md] == [c[0] for c in p['campos']] and [o[0] for o in p['opciones']] == ['competir', 'aprender', 'cypher', 'comunidad']
       and [x[0] for x in md if x[6]] == ['aka', 'pais', 'busca'],
       'el formulario: las mismas preguntas que la plantilla (cinco como mucho), lo que entra en Discord, y obligatorias las tres que cuentan')
    cs = [{'id': '1', 'type': 4, 'name': '📦 ╣ ARCHIVO ═════'}, {'id': '2', 'type': 4, 'name': '👋 ╣ LOBBY ════════'},
          {'id': '10', 'type': 0, 'name': 'presentate', 'parent_id': '1'},
          {'id': '11', 'type': 0, 'name': '•「🙋」preséntate', 'parent_id': '2'}, {'id': '12', 'type': 2, 'name': 'presentate-voz'}]
    ok((canal_de(cs, PANEL) or {}).get('id') == '11', 'el canal por cómo termina (NFKD), y el del ARCHIVO no cuenta')
    ok(canal_de(cs + [{'id': '13', 'type': 0, 'name': 'otro-presentate', 'parent_id': '2'}], PANEL) is None, 'con dos posibles, ninguno')
    ms = [{'id': '1', 'author': {'id': '9'}, 'components': c['components']}, {'id': '2', 'author': {'id': '5'}, 'components': []},
          {'id': '3', 'author': {'id': '5'}, 'components': c['components']}]
    ok((el_panel(ms, '5') or {}).get('id') == '3' and el_panel(ms[:2], '5') is None, 'el panel que ya está: el DEL BOT, con «Presentarme»')
    ok(js_abajo(c).count('"prs:modal"') == 1 and 'export const MODO = "%s";' % MODO in js_abajo(c), 'el de abajo es el mismo mensaje')
    print('todo ok' if not fallas else '%d fallas' % fallas)
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(_self_check() if '--auto' in sys.argv else main('--publicar' in sys.argv, '--abajo' in sys.argv))
