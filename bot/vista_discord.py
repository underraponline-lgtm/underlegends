# -*- coding: utf-8 -*-
"""🖼️ CÓMO SE VE UN MENSAJE V2 EN DISCORD, SIN MANDARLO (28/11/2026): la vista previa de bot/regreso.py.

    import vista_discord as VD
    VD.png(msg, 'salida.png', ancho=390)          # el mensaje dibujado como Discord (tema oscuro), en ese ancho
    VD.desde_js('revancha', {...})                # el mensaje que arma bot/regreso.js, tal cual (lo corre Node)

Dibuja lo que trae el mensaje y nada más: el recuadro con su color, las galerías, los textos con el markdown de Discord
(títulos, `-#`, citas, **__negrita subrayada__**, menciones, `<t:…>`), los emojis propios de DRA (bajados del CDN de
Discord y embebidos; sin red, su unicode, como `deco.sin_propios()`), las secciones con su botón o su miniatura y las filas
de botones. Las menciones se ven con el nombre que se le pase (`nombres`), como Discord las muestra.
⚠️ Es una vista previa: la letra no es la de Discord (gg sans no es libre) y los anchos son los de la app de escritorio y
la del teléfono. Lo que importa medir —qué suena, qué botones hay, si algo no entra— está en el JSON del mensaje.
"""
import base64
import datetime as dt
import html
import io
import json
import os
import re
import subprocess
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (BASE, SCR):
    if _p not in sys.path:
        sys.path.insert(0, _p)
AVATAR = os.path.join(BASE, 'bot', 'paginas', 'ul.png')
_EMO = {}


def _emoji_src(eid, animado):
    """El emoji propio, embebido (una vez por corrida). Sin red, `''`."""
    if eid in _EMO:
        return _EMO[eid]
    src = ''
    try:
        import requests
        r = requests.get('https://cdn.discordapp.com/emojis/%s.%s?size=48' % (eid, 'gif' if animado else 'png'), timeout=10)
        if r.status_code == 200 and r.content:
            src = 'data:%s;base64,%s' % ('image/gif' if animado else 'image/png', base64.b64encode(r.content).decode())
    except Exception:                                    # noqa: BLE001
        src = ''
    _EMO[eid] = src
    return src


def _t(m):
    unix, f = int(m.group(1)), m.group(2) or 'f'
    try:
        from zoneinfo import ZoneInfo
        x = dt.datetime.fromtimestamp(unix, ZoneInfo('America/New_York'))
    except Exception:                                    # noqa: BLE001
        x = dt.datetime.utcfromtimestamp(unix)
    if f == 'R':
        d = (unix - dt.datetime.now().timestamp()) / 86400
        return 'en %d días' % round(d) if d >= 1 else 'en %d horas' % max(1, round(d * 24)) if d > 0 else 'hace un rato'
    return x.strftime('%d/%m/%Y %I:%M %p').lstrip('0')


def md(txt, nombres=None, canales=None):
    """El markdown de Discord, lo que usan nuestros mensajes, a HTML."""
    import deco
    nombres = nombres or {}
    canales = canales or {}
    out = []
    for linea in str(txt or '').split('\n'):
        cls = ''
        cita = False
        if linea.startswith('> '):
            cita, linea = True, linea[2:]
        elif linea == '>':
            cita, linea = True, ''
        m = re.match(r'^(#{1,3}) (.*)$', linea)
        if m:
            cls, linea = 'h%d' % len(m.group(1)), m.group(2)
        elif linea.startswith('-# '):
            cls, linea = 'chico', linea[3:]
        s = html.escape(linea, quote=False)

        def emo(mm):
            src = _emoji_src(mm.group(3), mm.group(1) == 'a')
            if src:
                return '<img class="emo" src="%s" alt="">' % src
            return html.escape(deco.unicode_de(mm.group(2)) or '')
        s = re.sub(r'&lt;(a?):([A-Za-z0-9_~]{2,32}):(\d{15,22})&gt;', emo, s)
        s = re.sub(r'&lt;@&amp;(\d+)&gt;', lambda mm: '<span class="men">@%s</span>' % html.escape(nombres.get(mm.group(1), 'rol')), s)
        s = re.sub(r'&lt;@!?(\d+)&gt;', lambda mm: '<span class="men">@%s</span>' % html.escape(nombres.get(mm.group(1), 'alguien')), s)
        s = re.sub(r'&lt;#(\d+)&gt;', lambda mm: '<span class="men">#%s</span>' % html.escape(canales.get(mm.group(1), 'canal')), s)
        s = re.sub(r'&lt;t:(\d+)(?::([tTdDfFR]))?&gt;', lambda mm: '<span class="ts">%s</span>' % _t(mm), s)
        s = re.sub(r'__\*\*\*(.+?)\*\*\*__', r'<u><b><i>\1</i></b></u>', s)
        s = re.sub(r'\*\*__(.+?)__\*\*', r'<b><u>\1</u></b>', s)
        s = re.sub(r'\*__(.+?)__\*', r'<i><u>\1</u></i>', s)
        s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
        s = re.sub(r'__(.+?)__', r'<u>\1</u>', s)
        s = re.sub(r'(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?!\w)', r'<i>\1</i>', s)
        s = re.sub(r'`([^`]+)`', r'<code>\1</code>', s)
        s = re.sub(r'\[([^\]]+)\]\((https?://[^)]+)\)', r'<a>\1</a>', s)
        if cita:
            out.append('<div class="cita %s">%s</div>' % (cls, s or '&nbsp;'))
        else:
            out.append('<div class="%s">%s</div>' % (cls, s or '&nbsp;'))
    return ''.join(out)


ESTILOS = {1: 'pri', 2: 'gris', 3: 'verde', 4: 'rojo', 5: 'link'}


def _boton(b):
    emo = ''
    e = b.get('emoji') or {}
    if e.get('id'):
        src = _emoji_src(e['id'], bool(e.get('animated')))
        emo = '<img class="emo" src="%s">' % src if src else ''
    elif e.get('name'):
        emo = '<span class="be">%s</span>' % html.escape(e['name'])
    flecha = ' <span class="ext">↗</span>' if b.get('style') == 5 else ''
    return '<span class="btn %s%s">%s%s%s</span>' % (ESTILOS.get(b.get('style'), 'gris'), ' off' if b.get('disabled') else '', emo,
                                                       html.escape(b.get('label') or ''), flecha)


def comp(c, ctx):
    ty = c.get('type')
    if ty == 17:
        col = c.get('accent_color')
        borde = ('#%06x' % col) if col is not None else 'transparent'
        return '<div class="caja" style="border-left-color:%s">%s</div>' % (borde, ''.join(comp(x, ctx) for x in c.get('components') or []))
    if ty == 10:
        return '<div class="txt">%s</div>' % md(c.get('content'), ctx['nombres'], ctx['canales'])
    if ty == 14:
        return '<hr>' if c.get('divider', True) else '<div style="height:%dpx"></div>' % (8 if c.get('spacing', 1) == 1 else 16)
    if ty == 12:
        its = c.get('items') or []
        imgs = ''.join('<img src="%s">' % html.escape(ctx['locales'].get(i['media']['url'], i['media']['url'])) for i in its)
        return '<div class="gal g%d">%s</div>' % (min(len(its), 4), imgs)
    if ty == 9:
        acc = c.get('accessory') or {}
        if acc.get('type') == 11:
            der = '<img class="th" src="%s">' % html.escape(ctx['locales'].get(acc['media']['url'], acc['media']['url']))
        elif acc.get('type') == 2:
            der = _boton(acc)
        else:
            der = ''
        return '<div class="sec"><div class="sect">%s</div><div class="acc">%s</div></div>' % (
            ''.join(comp(x, ctx) for x in c.get('components') or []), der)
    if ty == 1:
        return '<div class="fila">%s</div>' % ''.join(_boton(b) for b in c.get('components') or [] if b.get('type') == 2)
    return ''


CSS = """
*{box-sizing:border-box}
body{margin:0;background:#313338;color:#dbdee1;font:16px/1.375 "gg sans","Segoe UI","Noto Sans",Helvetica,Arial,sans-serif;
  -webkit-font-smoothing:antialiased}
.barra{height:48px;display:flex;align-items:center;gap:8px;padding:0 16px;border-bottom:1px solid #26272b;color:#f2f3f5;font-weight:600}
.barra span{color:#80848e;font-size:22px;font-weight:400}
.msg{display:flex;gap:16px;padding:16px 16px 18px}
.msg.m390{gap:12px;padding:14px 12px}
.av{width:40px;height:40px;border-radius:50%;flex:none;background:#1e1f22 center/cover}
.cuerpo{min-width:0;flex:1}
.quien{display:flex;align-items:center;gap:6px;margin-bottom:4px}
.quien b{color:#f2f3f5;font-weight:600}
.tag{background:#5865f2;color:#fff;font-size:10px;font-weight:700;border-radius:4px;padding:0 4px;line-height:15px}
.quien small{color:#949ba4;font-size:12px}
.caja{background:#2b2d31;border:1px solid #3f4147;border-left:4px solid;border-radius:8px;padding:16px;max-width:600px;margin:4px 0}
.m390 .caja{padding:12px}
.txt{margin:2px 0}
.txt .h1{font-size:24px;font-weight:700;color:#f2f3f5;line-height:1.3;margin:4px 0}
.txt .h2{font-size:20px;font-weight:700;color:#f2f3f5;line-height:1.3;margin:4px 0}
.txt .h3{font-size:16px;font-weight:700;color:#f2f3f5;margin:4px 0}
.txt .chico{font-size:13px;color:#949ba4}
.cita{border-left:4px solid #4e5058;padding-left:12px}
b{color:#f2f3f5}
.men{background:rgba(88,101,242,.3);color:#c9cdfb;border-radius:3px;padding:0 2px;font-weight:500}
.ts{background:rgba(255,255,255,.06);border-radius:3px;padding:0 2px}
code{background:#1e1f22;border-radius:4px;padding:0 3px;font-size:14px}
.emo{width:22px;height:22px;vertical-align:-5px;object-fit:contain}
hr{border:0;border-top:1px solid #3f4147;margin:10px 0}
.gal{display:grid;gap:4px;margin:4px 0 8px;border-radius:8px;overflow:hidden}
.gal img{width:100%;display:block}
.gal.g2{grid-template-columns:1fr 1fr}
.sec{display:flex;gap:12px;align-items:center;justify-content:space-between;margin:6px 0}
.sect{min-width:0;flex:1}
.acc{flex:none}
.th{width:84px;height:84px;border-radius:8px;object-fit:cover}
.fila{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 2px}
.btn{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 14px;border-radius:8px;font-size:14px;font-weight:500;color:#fff;
  white-space:nowrap}
.btn .be{font-size:16px}
.btn.pri{background:#5865f2}.btn.gris,.btn.link{background:#4e5058}.btn.verde{background:#248046}.btn.rojo{background:#da373c}
.btn.off{opacity:.5}
.ext{opacity:.8;font-size:12px}
.solo{font-size:12px;color:#949ba4;margin-top:6px}
.solo i{color:#00a8fc;font-style:normal}
"""


def html_de(msg, ancho=600, canal='', nombres=None, canales=None, locales=None, efimero=False, hora='Hoy a las 7:00 PM'):
    ctx = {'nombres': nombres or {}, 'canales': canales or {}, 'locales': locales or {}}
    try:
        av = 'data:image/png;base64,' + base64.b64encode(open(AVATAR, 'rb').read()).decode()
    except OSError:
        av = ''
    cuerpo = ''.join(comp(c, ctx) for c in msg.get('components') or [])
    solo = '<div class="solo">👁 Sólo tú puedes ver esto · <i>Descartar mensaje</i></div>' if efimero else ''
    return ('<!doctype html><html><head><meta charset="utf-8"><style>%s</style></head><body style="width:%dpx">'
            '%s<div class="msg%s"><div class="av" style="background-image:url(%s)"></div><div class="cuerpo">'
            '<div class="quien"><b>Under Legends</b><span class="tag">✓ APP</span><small>%s</small></div>%s%s</div></div>'
            '</body></html>') % (CSS, ancho, ('<div class="barra"><span>#</span>%s</div>' % html.escape(canal)) if canal else '',
                                 ' m390' if ancho < 500 else '', av, hora, cuerpo, solo)


def png(msg, ruta, ancho=600, **kw):
    """El mensaje dibujado, a `ruta` (PNG, del alto que haga falta). Devuelve la ruta."""
    htm = html_de(msg, ancho=ancho, **kw)
    with io.open(ruta[:-4] + '.html', 'w', encoding='utf-8') as f:
        f.write(htm)
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--allow-file-access-from-files'])
        try:
            pg = b.new_page(viewport={'width': ancho, 'height': 600}, device_scale_factor=2)
            from comun import candado as CANDADO   # la página que dibuja no abre nada más (comun/candado.py)
            CANDADO.pon(pg)
            pg.goto('file:///' + os.path.abspath(ruta[:-4] + '.html').replace('\\', '/'), wait_until='load', timeout=60000)
            pg.wait_for_timeout(400)
            pg.screenshot(path=ruta, full_page=True)
        finally:
            b.close()
    return ruta


def desde_js(tipo, d):
    """El mensaje que arma bot/regreso.js, corriendo el módulo de verdad (Node): `tipo` 'revancha' | 'crew' | 'panel'.
    'panel' es «Mis revanchas» de quien está en `d['quien']`, con `d['rev']` y `d['crew']` como los deja el ciclo."""
    import regreso as RP
    D = RP.datos()
    nom = lambda x: RP._limpio(D['nombre_de'].get(x, ''))  # noqa: E731
    if tipo == 'revancha':
        x = {'tipo': 'rev', 'de': d['de'], 'a': d['a'], 'evento': d.get('evento'), 'll': d.get('ll'), 'dia': d.get('dia'), 'ronda': d.get('ronda')}
        js = 'R.msgLlamado(X)'
    elif tipo == 'crew':
        x = {'tipo': 'crew', 'de': d['de'], 'a': d['a'], 'crew': d.get('crew'), 'dias': d.get('dias')}
        js = 'R.msgLlamado(X)'
    else:
        cr = d.get('crew')
        x = {'ok': True, 'on': {'revancha': True, 'crew': True}, 'quedan': 2,
             'rev': [{'a': r[0], 'nombre': nom(r[0]), 'evento': r[1], 'll': r[2], 'dia': r[3], 'ronda': r[4], 'ya': False} for r in d.get('rev') or []],
             'crew': {'id': cr[0], 'nombre': cr[1], 'gente': [{'a': g[0], 'nombre': nom(g[0]), 'dias': g[1], 'ya': False} for g in cr[3]]} if cr else None}
        js = 'R.panelMsg(X)'
    url = 'file:///' + os.path.join(SCR, 'regreso.js').replace('\\', '/')
    prog = "import * as R from '%s'; const X = JSON.parse(process.argv[1]); console.log(JSON.stringify(%s));" % (url, js)
    r = subprocess.run(['node', '--input-type=module', '-e', prog, json.dumps(x, ensure_ascii=False)], capture_output=True,
                       text=True, encoding='utf-8', cwd=BASE, timeout=60)
    if r.returncode:
        raise SystemExit('node: ' + (r.stderr or '')[-400:])
    return json.loads(r.stdout)


def buzon(x, nombre=''):
    """📬 El aviso `[did, clave, título, cuerpo, url]` (bot/regreso.py `avisos_nostalgia()`) como lo arma el buzón en el hilo
    privado de DRA (`mensajeHilo()` de bot/buzon_vista.js, el de verdad, con Node)."""
    import time as _time
    it = {'clave': x[1], 't': int(_time.time() * 1000), 'tipo': 'nostalgia', 'titulo': x[2], 'cuerpo': x[3], 'url': x[4], 'visto': 0}
    url = 'file:///' + os.path.join(SCR, 'buzon_vista.js').replace(os.sep, '/')
    prog = ("import * as B from '%s'; const X = JSON.parse(process.argv[1]); "
            "console.log(JSON.stringify(B.mensajeHilo(X.q, [X.it], { g: '841017460341604382' })));" % url)
    r = subprocess.run(['node', '--input-type=module', '-e', prog, json.dumps({'q': x[0], 'it': it}, ensure_ascii=False)],
                       capture_output=True, text=True, encoding='utf-8', cwd=BASE, timeout=60)
    if r.returncode:
        raise SystemExit('node: ' + (r.stderr or '')[-400:])
    return json.loads(r.stdout)
