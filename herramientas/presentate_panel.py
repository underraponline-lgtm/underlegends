# -*- coding: utf-8 -*-
"""🙋 EL PANEL DE «PRESÉNTATE», en DRA (28/11/2026).

    python herramientas/presentate_panel.py                  qué haría, sin tocar nada (el canal, si ya hay panel, el texto)
    python herramientas/presentate_panel.py --vista CARPETA  además dibuja el cartel y deja el texto ahí, sin tocar Discord
    python herramientas/presentate_panel.py --publicar       lo publica UNA vez y lo fija (o pone al día el que ya está)
    python herramientas/presentate_panel.py --auto           el self-check, sin red ni navegador
    python herramientas/presentate_panel.py --abajo          arma grabador/presentate_panel.js: el panel que el grabador
                                                             vuelve a poner ABAJO de todo (sube el cartel a R2)

📌 SIEMPRE ABAJO (28/11/2026, Dlx: «que sea un sticky message, y no pongas la imagen o borra el texto, estoy pensando en
cuál»). El fijado se queda; además el grabador (`PanelAbajo` de grabador/presentate.js) pone el panel al final del canal
después de cada presentación y borra el suyo de antes. Lleva DOS versiones, `sin_imagen` (el texto y los botones) y
`sin_texto` (el cartel y los botones), y `MODO` dice cuál sale: se cambia acá y se vuelve a correr `--abajo`.

Por qué: en •「🙋」preséntate la gente escribe quién es y nadie le contesta. El panel fijado trae la plantilla corta para
copiar (🔽 sencilla desde la tarde del 28/11/2026: AKA · País · ¿Qué buscas? y «Algo más de ti» opcional), el botón
«🙋 Presentarme» (la segunda manera: el formulario) y dice el premio: un Dragón Drop,
uno por cuenta, para los verificados. Lo que pasa cuando alguien se presenta vive en bot/presentate.js (el Worker) y en
grabador/presentate.js (el que escucha).

QUÉ HACE, Y NADA MÁS
--------------------
· 🔎 busca en DRA el canal que termina en «presentate» POR NOMBRE (NFKD: «•「🙋」preséntate»), fuera del ARCHIVO, y el
  de verificación (para el botón y la mención).
· 📌 con `--publicar`: si entre los FIJADOS de ese canal hay un panel del bot (su adjunto se llama `presentate.png`), lo
  EDITA; si no, publica UNO y lo fija. Correrlo dos veces no deja dos paneles, y no hace falta guardar nada en `datos/`.
· 🪧 el cartel es el de los carteles de DRA (`html_cartel()` de bot/paneles_dra.py: negro, magenta y teal, con el logo
  BLANCO de UL), como ADJUNTO y no en un embed (la regla de `FORMA` de paneles_dra).

⚠️ LA PLANTILLA SE LEE DE bot/presentate.js (`PLANTILLA`, entre `PLANTILLA:inicio` y `PLANTILLA:fin`): la misma que manda el
bot cuando alguien escribe «hola soy nuevo». Si se escribiera acá también, serían dos copias que se separan.
⚠️ Sólo LEE de Discord salvo con `--publicar`. El Worker que contesta las presentaciones tiene que estar desplegado ANTES
(si no, el panel promete una respuesta que no llega), y el grabador con `PRESENTATE=1`.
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
ADJUNTO = 'presentate.png'
UA = 'DiscordBot (https://underlegends.pages.dev, 1)'
#: lo que dice el cartel (arriba en magenta, grande en teal, la línea en blanco entre chevrones)
CARTEL = ('Cuéntanos quién eres', 'Preséntate', 'Y gana un Dragón Drop')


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


def texto(p, verificar=''):
    """El texto del panel (con los emojis de DRA): el título, para qué es, la plantilla para copiar y el premio. Pura."""
    import deco as D
    plant = '```\n' + '\n'.join(c[1] for c in p['campos']) + '\n```'
    premio = p['premio']
    if verificar:
        premio = premio.replace('después de verificarte', 'después de verificarte en <#%s>' % verificar)
    return '\n'.join([
        D.titulo(p['titulo'], GUILD, emoji=D.e('usuario', GUILD), nivel=2),
        D.punto(p['intro'], GUILD),
        plant,
        D.punto('🎁 ' + premio.replace('un Dragón Drop', 'un ' + D.fuerte('Dragón Drop')), GUILD),
        '-# ' + p['pie'],
    ])


def id_boton(ruta=JS):
    """El custom_id de «Presentarme» (`ID_BOTON` de bot/presentate.js: el Worker contesta ése y ningún otro)."""
    s = io.open(ruta, encoding='utf-8').read()
    m = re.search(r"export const ID_BOTON = '([^']+)';", s)
    if not m:
        raise SystemExit('no encuentro ID_BOTON en %s' % ruta)
    return m.group(1)


def cuerpo(p, verificar=''):
    """El mensaje del panel, sin la imagen (va como adjunto, `files[0]`): el texto, SIN EMBED, y los botones: «🙋 Presentarme»
    (la segunda manera, Dlx 28/11/2026: «q hayan esas 2 maneras»: abre el formulario, lo contesta el Worker), verificarse y
    la Guía. ⚠️ «Presentarme» lo contesta el Worker: se despliega ANTES de publicar o el clic da «Esta interacción falló»."""
    et, emo = p['boton']
    bots = [{'type': 2, 'style': 1, 'label': et, 'custom_id': id_boton(), 'emoji': {'name': emo}}]
    if verificar:
        bots.append({'type': 2, 'style': 5, 'label': 'Verificarme', 'url': 'https://discord.com/channels/%s/%s' % (GUILD, verificar),
                     'emoji': {'name': '✅'}})
    bots.append({'type': 2, 'style': 5, 'label': 'La Guía', 'url': 'https://underlegends.pages.dev/freestyle-rap/guia',
                 'emoji': {'name': '📖'}})
    return {'content': texto(p, verificar), 'embeds': [], 'attachments': [{'id': 0, 'filename': ADJUNTO}],
            'allowed_mentions': {'parse': []}, 'components': [{'type': 1, 'components': bots}]}


#: 📌 cuál versión baja el grabador: 'sin_imagen' (el texto y los botones) o 'sin_texto' (el cartel y los botones). Dlx elige
MODO = 'sin_imagen'
ABAJO_JS = os.path.join(BASE, 'grabador', 'presentate_panel.js')


def abajo(p, verificar='', cartel_url=''):
    """Las dos versiones del panel de abajo, en Components V2 (la imagen va por URL: el grabador no dibuja). Pura."""
    bots = cuerpo(p, verificar)['components']
    v2 = 1 << 15
    out = {'sin_imagen': {'flags': v2, 'allowed_mentions': {'parse': []},
                          'components': [{'type': 10, 'content': texto(p, verificar)}] + bots}}
    if cartel_url:
        out['sin_texto'] = {'flags': v2, 'allowed_mentions': {'parse': []},
                            'components': [{'type': 12, 'items': [{'media': {'url': cartel_url}, 'description': 'Preséntate y gana un Dragón Drop'}]}] + bots}
    return out


def escribir_abajo(versiones, modo=MODO, ruta=ABAJO_JS):
    """`grabador/presentate_panel.js` (el grabador se despliega sólo con sus *.js: un .json no viaja)."""
    if modo not in versiones:
        raise SystemExit('🔴 no hay versión «%s» (hay: %s)' % (modo, ', '.join(versiones)))
    txt = ('// 📌 GENERADO por `python herramientas/presentate_panel.py --abajo` (no se edita a mano): el panel de preséntate que\n'
           '// el grabador vuelve a poner abajo de todo (`PanelAbajo` de presentate.js). `MODO` lo elige Dlx.\n'
           'export const MODO = %s;\n'
           'export const VERSIONES = %s;\n') % (json.dumps(modo), json.dumps(versiones, ensure_ascii=False, indent=1))
    with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
        f.write(txt)
    return ruta


def armar_abajo():
    """Busca el canal de verificación, sube el cartel a R2 (con su huella en el nombre) y escribe las dos versiones."""
    import hashlib
    import tempfile
    import requests
    cab = {'Authorization': 'Bot ' + _token(), 'User-Agent': UA}
    r = requests.get('%s/guilds/%s/channels' % (API, GUILD), headers=cab, timeout=20)
    if r.status_code != 200:
        print('🔴 Discord no me dio los canales de DRA (%s)' % r.status_code)
        return 1
    ver = canal_de(r.json(), VERIFICAR)
    import subir_cartas as SC
    png = open(cartel(os.path.join(tempfile.mkdtemp(), ADJUNTO)), 'rb').read()
    clave = 'paneles/presentate-%s.png' % hashlib.sha1(png).hexdigest()[:10]
    url = '%s/%s' % (SC.PUBLICA, clave)
    if requests.head(url, timeout=20).status_code != 200:
        rr = SC.sesion().put('%s/objects/%s' % (SC.API, clave), data=png, headers={'Content-Type': 'image/png'}, timeout=60)
        if SC._ok(rr, clave) is None:
            print('🔴 el cartel no subió a R2')
            return 1
    print('✅ %s (modo %s · cartel %s)' % (escribir_abajo(abajo(plantilla(), ver['id'] if ver else '', url)), MODO, clave))
    return 0


def el_panel(fijados, bot_id):
    """Entre los fijados del canal, el panel del bot (su adjunto se llama `presentate.png`), o None. Pura."""
    for m in fijados or []:
        if str((m.get('author') or {}).get('id')) != str(bot_id):
            continue
        if any(a.get('filename') == ADJUNTO for a in m.get('attachments') or []):
            return m
    return None


def cartel(ruta):
    """El PNG del cartel (bot/paneles_dra.py: el mismo dibujo y la misma foto que los de los otros canales de DRA)."""
    import paneles_dra as PD
    return PD.foto(PD.html_cartel(*CARTEL), ruta)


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


def main(publicar, vista=''):
    import requests
    tok = _token()
    cab = {'Authorization': 'Bot ' + tok, 'User-Agent': UA}
    r = requests.get('%s/guilds/%s/channels' % (API, GUILD), headers=cab, timeout=20)
    if r.status_code != 200:
        print('🔴 Discord no me dio los canales de DRA (%s)' % r.status_code)
        return 1
    canales = r.json()
    panel = canal_de(canales, PANEL)
    ver = canal_de(canales, VERIFICAR)
    if not panel:
        print('🔴 no encuentro un único canal que termine en «%s»' % PANEL)
        return 1
    print('🙋 el panel va en  #%s (%s) · modo lento %s s' % (panel['name'], panel['id'], panel.get('rate_limit_per_user') or 0))
    print('✅ verificación:    %s' % ('#%s (%s)' % (ver['name'], ver['id']) if ver else 'NO ENCONTRADO (el panel va sin ese botón)'))
    p = plantilla()
    c = cuerpo(p, ver['id'] if ver else '')
    bot_id = (requests.get(API + '/users/@me', headers=cab, timeout=20).json() or {}).get('id', '')
    ya = el_panel(_fijados(requests, cab, panel['id']), bot_id)
    print('📌 %s' % ('ya hay un panel fijado (mensaje %s): se EDITA, no se publica otro' % ya['id'] if ya else 'no hay panel fijado: se publica UNO y se fija'))
    print('\n' + c['content'] + '\n')
    print('botones: %s' % ' | '.join('%s → %s' % (b['label'], b.get('url') or b.get('custom_id')) for b in c['components'][0]['components']))
    if len(c['content']) > 2000:
        print('🔴 el texto se pasa de 2.000 letras (%d)' % len(c['content']))
        return 1
    if vista:
        os.makedirs(vista, exist_ok=True)
        print('🪧 el cartel: %s' % cartel(os.path.join(vista, ADJUNTO)))
        with io.open(os.path.join(vista, 'panel.json'), 'w', encoding='utf-8') as f:
            json.dump(c, f, ensure_ascii=False, indent=1)
    if not publicar:
        print('\n(sin --publicar no toco nada)')
        return 0
    import tempfile
    ruta = cartel(os.path.join(tempfile.mkdtemp(), ADJUNTO))
    with open(ruta, 'rb') as fh:
        archivos = {'files[0]': (ADJUNTO, fh, 'image/png')}
        datos = {'payload_json': json.dumps(c)}
        if ya:
            rp = requests.patch('%s/channels/%s/messages/%s' % (API, panel['id'], ya['id']), headers=cab, data=datos, files=archivos, timeout=60)
        else:
            rp = requests.post('%s/channels/%s/messages' % (API, panel['id']), headers=cab, data=datos, files=archivos, timeout=60)
    if rp.status_code not in (200, 201):
        print('🔴 Discord no lo dejó (%s): %s' % (rp.status_code, rp.text[:200]))
        return 1
    msg = rp.json().get('id')
    if not ya:
        rf = requests.put('%s/channels/%s/pins/%s' % (API, panel['id'], msg), timeout=30,
                          headers=dict(cab, **{'X-Audit-Log-Reason': 'Liga Global: el panel de preséntate (Dlx)'}))
        if rf.status_code not in (200, 204):
            print('⚠️ publicado pero no lo pude fijar (%s): fíjalo a mano' % rf.status_code)
    print('✅ %s · https://discord.com/channels/%s/%s/%s' % ('puesto al día' if ya else 'publicado y fijado', GUILD, panel['id'], msg))
    return 0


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
    ok('10 segundos' in p['intro'] and len(texto(p, '1506094409438199988')) < 900, 'el panel es corto: «Preséntate en 10 segundos…»')
    c = cuerpo(p, '1506094409438199988')
    t = c['content']
    ok(len(t) <= 2000 and all(x[1] in t for x in p['campos']) and '```' in t, 'el texto entra en 2.000 letras y trae la plantilla para copiar')
    ok('<#1506094409438199988>' in t and c['components'][0]['components'][1]['url'].endswith('/1506094409438199988'),
       'con el canal de verificación: la mención y el botón')
    ok('—' not in t and not re.search(r"\b(tenés|podés|querés|sabés|entrá|mirá|anotate|verificate|jugá|elegí|sumate|vos)\b(?!-)", t, re.I),
       'sin rayas largas y en «tú»')
    ok(c['embeds'] == [] and c['attachments'][0]['filename'] == ADJUNTO and c['allowed_mentions'] == {'parse': []},
       'el cartel va como adjunto (sin embed) y no suena nadie')
    c2 = cuerpo(p, '')
    ok([b['label'] for b in c2['components'][0]['components']] == ['Presentarme', 'La Guía'], 'sin el canal de verificación: sin ese botón')
    pr = c['components'][0]['components'][0]
    ok(pr['style'] == 1 and pr['custom_id'] == 'prs:modal' and pr['label'] == p['boton'][0] and pr['emoji']['name'] == '🙋',
       'las dos maneras: «🙋 Presentarme» primero (azul, abre el formulario, `prs:modal` de bot/presentate.js)')
    ok('Presentarme' in t and 'escribe estas 3 cosas' in t, 'el texto dice las dos maneras: el botón y la plantilla escrita')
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
    fij = [{'id': '1', 'author': {'id': '9'}, 'attachments': [{'filename': ADJUNTO}]},
           {'id': '2', 'author': {'id': '5'}, 'attachments': [{'filename': 'otra.png'}]},
           {'id': '3', 'author': {'id': '5'}, 'attachments': [{'filename': ADJUNTO}]}]
    ok((el_panel(fij, '5') or {}).get('id') == '3' and el_panel(fij[:2], '5') is None,
       'el panel que ya está: el fijado DEL BOT con su adjunto (no el de otro, ni otro del bot)')
    ab = abajo(p, '1506094409438199988', 'https://x.r2.dev/paneles/presentate-1.png')
    ok(set(ab) == {'sin_imagen', 'sin_texto'} and MODO in ab, 'el panel de abajo: las dos versiones (sin la imagen, sin el texto) y `MODO` es una')
    ok(not any(c['type'] == 12 for c in ab['sin_imagen']['components']) and not any(c['type'] == 10 for c in ab['sin_texto']['components'])
       and all(json.dumps(v).count('prs:modal') == 1 for v in ab.values()) and all(v['allowed_mentions'] == {'parse': []} for v in ab.values()),
       'sin_imagen no trae el cartel, sin_texto no trae el texto; las dos con «Presentarme» y sin que suene nadie')
    ok(set(abajo(p, '', '')) == {'sin_imagen'}, 'sin el cartel en R2, sólo la de texto (sin dato no hay pieza)')
    if os.path.exists(ABAJO_JS):
        s = io.open(ABAJO_JS, encoding='utf-8').read()
        ok('export const MODO = "%s";' % MODO in s, 'grabador/presentate_panel.js está con el MODO de acá (si no: --abajo)')
    print('todo ok' if not fallas else '%d fallas' % fallas)
    return 1 if fallas else 0


if __name__ == '__main__':
    if '--auto' in sys.argv:
        sys.exit(_self_check())
    if '--abajo' in sys.argv:
        sys.exit(armar_abajo())
    v = ''
    if '--vista' in sys.argv:
        i = sys.argv.index('--vista')
        v = sys.argv[i + 1] if i + 1 < len(sys.argv) else os.path.join(BASE, 'salida', 'presentate')
    sys.exit(main('--publicar' in sys.argv, vista=v))
