# -*- coding: utf-8 -*-
"""💼 LAS POSTULACIONES AL STAFF, DEL LADO DEL CICLO (29/11/2026). Lo que se ve y se toca vive en bot/postulaciones.js.

    python bot/postulaciones.py --sv           a qué servidores llega «a todos» (KV `postula:sv`), una vez por día
    python bot/postulaciones.py --sv --ver     la lista, sin escribir nada
    python bot/postulaciones.py --imagenes     la franja y el cartel del panel, a R2 (y su dirección a postulaciones.js)
    python bot/postulaciones.py --hilo         el hilo POSTULACIONES en reportes del staff (una vez)
    python bot/postulaciones.py --panel        publica o edita el panel en 💼˚┊postulaciones de DRA
    python bot/postulaciones.py --estado       lo que hay
    python bot/postulaciones.py --mudar        las fichas de DRA que quedaron en el canal público, al hilo (las viejas las borra Dlx)
    python bot/postulaciones.py --auto         el self-check, sin red

🌎 A QUIÉN LE LLEGA «A TODOS» (Dlx, 29/11/2026: «A y B, B por defecto»; «algunos servidores no tienen postulaciones
abiertas: no los incluyamos hasta que los activen»):
  · los servidores de la Liga (`datos/servidores.json`) donde está el bot, menos DRA;
  · si en su panel eligieron un canal (`cfg:<guild>.postulaciones`), ése; con «no», ninguno;
  · si no eligieron nada, su canal de postulaciones de siempre (el que se llama así: no el de «resultados»), SÓLO si
    tuvo un mensaje en los últimos `ACTIVO_DIAS` días. Uno quieto se toma por postulaciones cerradas.
La lista va a KV sólo si cambió (el cupo de escrituras es de 1.000 por día) y a `datos/postulaciones_sv.json` (los IDs
de canales y servidores no son secretos). Por pantalla, sólo números.
"""
import hashlib
import io
import json
import os
import re
import sys
import time
import unicodedata

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
DC = 'https://discord.com/api/v10'
GUILD_DRA = '841017460341604382'
KV_SV = 'postula:sv'
ACTIVO_DIAS = 60
SALIDA = os.path.join(RAIZ, 'datos', 'postulaciones_sv.json')
JS = os.path.join(AQUI, 'postulaciones.js')
#: el cartel y la franja del panel, con el estilo de los carteles de DRA (bot/paneles_dra.py, bot/buzon_img.py)
CARTEL = ('¿Quieres ser staff?', 'Postúlate', 'En el menú de abajo')
FRANJA = ('Centro de', 'Postulaciones', 'Únete al equipo')
EPOCA = 1420070400000


def _n(s):
    return ''.join(c for c in unicodedata.normalize('NFKD', str(s or '')).lower() if c.isalnum())


def fecha_de(snowflake):
    """Los milisegundos de un ID de Discord (0 si no es uno). Pura."""
    try:
        return (int(snowflake) >> 22) + EPOCA
    except (TypeError, ValueError):
        return 0


def canal_postulaciones(canales):
    """El canal de postulaciones de un servidor: texto o anuncios, con «postul» en el nombre y sin «resultado». Si hay
    varios, el que se llama más corto (`postulaciones` antes que `postulaciones-staff-viejas`). `None` si no hay. Pura."""
    xs = [c for c in canales or [] if c.get('type') in (0, 5) and 'postul' in _n(c.get('name')) and 'resultado' not in _n(c.get('name'))]
    return sorted(xs, key=lambda c: (len(_n(c.get('name'))), str(c.get('id'))))[0] if xs else None


def destino(cfg, canales, ahora_ms, activo_dias=ACTIVO_DIAS):
    """`(canal, motivo)` de un servidor. `cfg`: su `cfg:<guild>` (o {}); `canales`: su lista de Discord. Pura.
    · `postulaciones = 'no'` → (None, 'apagado'); un id de los suyos → (ese, 'elegido');
    · vacío → su canal de postulaciones si tuvo un mensaje en `activo_dias`; si no, (None, 'quieto' | 'sin canal')."""
    v = str((cfg or {}).get('postulaciones') or '')
    ids = {str(c.get('id')) for c in canales or []}
    if v == 'no':
        return None, 'apagado'
    if v and v in ids:
        return v, 'elegido'
    c = canal_postulaciones(canales)
    if not c:
        return None, 'sin canal'
    ult = fecha_de(c.get('last_message_id'))
    if not ult or ahora_ms - ult > activo_dias * 86400000:
        return None, 'quieto'
    return str(c['id']), 'su canal'


def _token():
    import fotos as F
    return F.env('DISCORD_TOKEN', obligatorio=False)


def _get(s, url, H):
    import requests
    for _ in range(4):
        r = s.get(url, headers=H, timeout=30)
        if r.status_code == 429:
            time.sleep(float((r.json() or {}).get('retry_after', 1)) + 0.2)
            continue
        return r
    return r


def armar(ahora_ms=None):
    """La lista `[{g, n, canal, motivo}]` de hoy y el conteo por motivo. Lee Discord y KV; no escribe nada."""
    import requests
    import subir_datos as SD
    import siglas
    tok = _token()
    if not tok:
        raise SystemExit('sin DISCORD_TOKEN')
    H = {'Authorization': 'Bot ' + tok}
    s = requests.Session()
    kv = SD.sesion()
    ahora_ms = ahora_ms or int(time.time() * 1000)
    S = json.load(io.open(os.path.join(RAIZ, 'datos', 'servidores.json'), encoding='utf-8'))['servidores']
    lista, motivos = [], {}
    for cod, v in sorted(S.items()):
        g = str((v or {}).get('guild_id') or '')
        if not re.fullmatch(r'\d{15,22}', g) or g == GUILD_DRA:
            continue
        r = _get(s, '%s/guilds/%s/channels' % (DC, g), H)
        if not r.ok:
            motivos['sin el bot'] = motivos.get('sin el bot', 0) + 1
            continue
        cfg = {}
        try:
            rc = kv.get('%s/values/cfg:%s' % (SD.API, g), timeout=20)
            cfg = rc.json() if rc.status_code == 200 else {}
        except Exception:
            cfg = {}
        canal, motivo = destino(cfg if isinstance(cfg, dict) else {}, r.json(), ahora_ms)
        motivos[motivo] = motivos.get(motivo, 0) + 1
        if canal:
            lista.append({'g': g, 'n': siglas.sigla(cod), 'canal': canal, 'motivo': motivo})
    return lista, motivos


def sv(ver=False):
    lista, motivos = armar()
    print('   💼 postulaciones «a todos»: %d servidores (%s)' % (len(lista), ', '.join('%s %d' % kv for kv in sorted(motivos.items()))))
    if ver:
        for x in lista:
            print('      %s · %s' % (x['n'], x['motivo']))
        return 0
    import subir_datos as SD
    para_kv = json.dumps([{k: x[k] for k in ('g', 'n', 'canal')} for x in lista], ensure_ascii=False, separators=(',', ':'))
    kv = SD.sesion()
    antes = kv.get('%s/values/%s' % (SD.API, KV_SV), timeout=20)
    if antes.status_code == 200 and antes.content.decode('utf-8') == para_kv:
        print('      igual que antes: KV sin tocar')
    else:
        r = kv.put('%s/values/%s' % (SD.API, KV_SV), data=para_kv.encode('utf-8'), timeout=30)
        print('      %s KV' % ('✅' if r.ok else '🔴 no se pudo escribir'))
    with io.open(SALIDA, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'_leeme': 'A qué servidores llega una postulación «a todos» (bot/postulaciones.py --sv): su canal, '
                   'y por qué ése. Lo lee el Worker de KV (`postula:sv`).', 'servidores': lista, 'motivos': motivos},
                  f, ensure_ascii=False, indent=1)
        f.write('\n')
    return 0


def _ciclo_sv():
    """Una vez por día (desde las 12 PM ET): el ciclo corre cada media hora y esto no cambia tan seguido."""
    import datetime
    import zoneinfo
    hoy = datetime.datetime.now(zoneinfo.ZoneInfo('America/New_York'))
    try:
        dia = json.load(io.open(SALIDA, encoding='utf-8')).get('dia')
    except Exception:
        dia = None
    if dia == hoy.strftime('%Y-%m-%d') or hoy.hour < 12:
        print('   💼 postulaciones: ya se miró hoy')
        return 0
    sv()
    d = json.load(io.open(SALIDA, encoding='utf-8'))
    d['dia'] = hoy.strftime('%Y-%m-%d')
    with io.open(SALIDA, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
        f.write('\n')
    return 0


def imagenes():
    """La franja y el cartel, a R2 con su huella en el nombre (Discord guarda por dirección), y las direcciones a
    `IMG` de bot/postulaciones.js."""
    import tempfile
    import requests
    import paneles_dra as PD
    import buzon_img as BI
    import subir_cartas as SC
    s = SC.sesion()
    urls = {}
    with tempfile.TemporaryDirectory() as tmp:
        hechos = {'franja': BI.foto(BI.html_franja(*FRANJA), os.path.join(tmp, 'f.png')),
                  'cartel': PD.foto(PD.html_cartel(*CARTEL), os.path.join(tmp, 'c.png'))}
        for k, ruta in hechos.items():
            with open(ruta, 'rb') as f:
                png = f.read()
            clave = 'paneles/postula-%s-%s.png' % (k, hashlib.sha256(png).hexdigest()[:10])
            url = '%s/%s' % (SC.PUBLICA, clave)
            if requests.head(url, timeout=20).status_code != 200:
                r = s.put('%s/objects/%s' % (SC.API, clave), data=png, headers={'Content-Type': 'image/png'}, timeout=60)
                if SC._ok(r, clave) is None:
                    raise SystemExit('🔴 no subió a R2: %s' % clave)
            urls[k] = url
    js = io.open(JS, encoding='utf-8').read()
    nuevo = re.sub(r"export const IMG = \{[^\n]*\};", "export const IMG = { franja: '%s', cartel: '%s' };" % (urls['franja'], urls['cartel']), js, count=1)
    with io.open(JS, 'w', encoding='utf-8', newline='\n') as f:
        f.write(nuevo)
    print('   🖼️ franja y cartel en R2; IMG de postulaciones.js %s' % ('al día' if nuevo != js else 'igual'))
    return 0


def _pedir(cuerpo):
    import requests
    import clave_ciclo as CC
    tok = _token()
    r = requests.post(WORKER + '/postulaciones', data=json.dumps(cuerpo).encode('utf-8'),
                      headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'}, timeout=60)
    try:
        return r.status_code, r.json()
    except ValueError:
        return r.status_code, {'error': r.content.decode('utf-8', 'replace')[:120]}


def _self_check():
    fallas = []

    def ok(c, t):
        if not c:
            fallas.append(t)
    ahora = 1764460800000
    reciente = str(((ahora - 5 * 86400000 - EPOCA) << 22))
    viejo = str(((ahora - 200 * 86400000 - EPOCA) << 22))
    cs = [{'id': '111111111111111111', 'type': 0, 'name': '「📮」𝙋𝙤𝙨𝙩𝙪𝙡𝙖𝙘𝙞𝙤𝙣𝙚𝙨', 'last_message_id': reciente},
          {'id': '111111111111111112', 'type': 0, 'name': '「📑」𝙍𝙚𝙨𝙪𝙡𝙩𝙖𝙙𝙤𝙨-𝙋𝙤𝙨𝙩𝙪𝙡𝙖𝙘𝙞𝙤𝙣𝙚𝙨', 'last_message_id': reciente},
          {'id': '111111111111111113', 'type': 0, 'name': 'staff', 'last_message_id': reciente}]
    ok(canal_postulaciones(cs)['id'] == '111111111111111111', 'el canal de postulaciones, no el de resultados (en letra de adorno)')
    ok(destino({}, cs, ahora) == ('111111111111111111', 'su canal'), 'sin elegir nada: su canal, si está activo')
    ok(destino({'postulaciones': 'no'}, cs, ahora) == (None, 'apagado'), '«no» en su panel: ninguno')
    ok(destino({'postulaciones': '111111111111111113'}, cs, ahora) == ('111111111111111113', 'elegido'), 'el que eligió en su panel')
    ok(destino({'postulaciones': '999999999999999999'}, cs, ahora)[1] == 'su canal', 'uno que no es suyo no cuenta: el de siempre')
    quieto = [dict(cs[0], last_message_id=viejo)]
    ok(destino({}, quieto, ahora) == (None, 'quieto'), 'un canal quieto hace 200 días: cerradas, no se incluye')
    ok(destino({}, [], ahora) == (None, 'sin canal'), 'sin canal de postulaciones: no se incluye')
    ok(abs(fecha_de(reciente) - (ahora - 5 * 86400000)) < 1000, 'la fecha de un ID de Discord')
    js = io.open(JS, encoding='utf-8').read()
    ok(re.search(r"export const KV_SV = '%s'" % KV_SV, js) is not None, 'la misma clave de KV que bot/postulaciones.js')
    ok(re.search(r"export const GUILD_DRA = '%s'" % GUILD_DRA, js) is not None, 'el mismo DRA que bot/postulaciones.js')
    for f in fallas:
        print('  🔴 ' + f)
    print('  %s postulaciones.py: %d fallas' % ('🔴' if fallas else '✅', len(fallas)))
    return 1 if fallas else 0


def main():
    a = sys.argv[1:]
    if '--auto' in a:
        return _self_check()
    if '--sv' in a:
        return sv(ver='--ver' in a)
    if '--ciclo' in a:
        return _ciclo_sv()
    if '--imagenes' in a:
        return imagenes()
    if '--borrar' in a:
        # la postulación de alguien (de prueba): `--borrar <discord id> [puesto]`; los mensajes de las fichas, Dlx
        quien = next((x for x in a if x.isdigit()), '')
        puesto = next((x for x in a if x in ('org', 'jur', 'host', 'dj', 'web')), '')
        st, r = _pedir({'accion': 'borrar', 'quien': quien, 'puesto': puesto})
        print('   %s %s borradas: %s' % ('✅' if st == 200 and r.get('ok') else '🔴', st, r.get('borradas', r.get('error'))))
        for f in r.get('fichas') or []:
            if f.get('canal') and f.get('msg'):
                print('      python herramientas\\borrar_mensaje.py %s %s' % (f['canal'], f['msg']))
        return 0 if st == 200 else 1
    for k in ('panel', 'hilo', 'estado', 'mudar'):
        if '--' + k in a:
            st, r = _pedir({'accion': k})
            print('   %s %s %s' % ('✅' if st == 200 and r.get('ok') else '🔴', st,
                                   json.dumps({x: r.get(x) for x in ('msg', 'hilo', 'nuevo', 'ya', 'error') if r.get(x) is not None}, ensure_ascii=False)))
            if k == 'mudar' and r.get('viejas'):
                # borrar lo hace Dlx (herramientas/borrar_mensaje.py): acá sólo el comando
                for m in r['viejas']:
                    print('      python herramientas\\borrar_mensaje.py %s %s' % (r.get('canal'), m))
            if k == 'estado':
                print('      %d servidores en «a todos»' % len(r.get('destinos') or []))
            return 0 if st == 200 else 1
    print(__doc__)
    return 0


if __name__ == '__main__':
    sys.exit(main())
