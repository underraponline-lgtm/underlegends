# -*- coding: utf-8 -*-
"""UN ANUNCIO DEL BOT EN EL CANAL DE LA LIGA, EN DRA.

    python herramientas/anunciar.py MENSAJE.json               muestra lo que mandaría
    python herramientas/anunciar.py MENSAJE.json --publicar    lo publica
    python herramientas/anunciar.py MENSAJE.json --editar ID   reemplaza ese mensaje

    --servidor FFA   en el canal de novedades de ese servidor (`canales.FFA.novedades`)
    --canal ID       en ese canal (con `--servidor` para el link): uno suelto, como el chat general de un servidor
                     donde el bot no puede escribir en anuncios (02/11/2026). No se guarda en datos/servidores.json
    --everyone       menciona a todos. SÓLO si Dlx lo pide para ese anuncio
    --here           (sólo en DRA y FFA, igual que --everyone) menciona a los que están conectados: el de siempre (Dlx, 29/09/2026: «QUE SUELTES ESE HERE!!»)
    --fijar          además lo fija en el canal (pide el permiso de fijar)
    --usuarios       que suenen las <@ID> que escribe el mensaje (si no, se ven azules y no avisan)

🔑 Dlx, 25/09/2026: *«quiero que anuncies en DRA con el bot un mensaje así
decorado… en ranking global de DRA, sólo en ese servidor»*. El canal es
〢🌍〉rankings-liga-global (`canales.DRA.novedades` de
`datos/servidores.json`), el MISMO que lee «Novedades de la Liga» en la
página: lo que se publica acá aparece ahí solo, en la corrida siguiente
(`subir_web._novedades()`, que también lee los embeds).

⚠️ SIN PUBLICAR NADA POR DEFECTO: sin `--publicar` sólo muestra el mensaje.
Publicar en un servidor de 1.700 personas no se deshace: se puede editar, y
por eso existe `--editar` —Discord no vuelve a notificar un mensaje editado—.

⚠️ SIN MENCIONES SALVO `--everyone`: `allowed_mentions` va vacío aunque el
JSON diga otra cosa. Un @everyone lo decide Dlx —lo pidió para el anuncio de
la fase de prueba, el 25/09/2026— y va como flag de ESA corrida, no en el
JSON: así un reenvío o una edición no vuelve a sonar sin que nadie lo pida.
Y editar no notifica nunca: un @everyone agregado en una edición no suena.
"""
import io
import json
import os
import re
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(BASE, 'bot'))
API = 'https://discord.com/api/v10'


def canal(sv='DRA'):
    with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
        d = json.load(f)
    return ((d.get('canales') or {}).get(sv) or {}).get('novedades')


def guild(sv='DRA'):
    with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
        d = json.load(f)
    return ((d.get('servidores') or {}).get(sv) or {}).get('guild_id')


def textos_v2(cs):
    """El texto de los componentes V2 (Text Display, tipo 10), en orden."""
    out = []
    for c in cs or []:
        if c.get('type') == 10:
            out.append(c.get('content') or '')
        out += textos_v2(c.get('components'))
    return out


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if not args:
        print(__doc__)
        return 2
    with io.open(args[0], encoding='utf-8') as f:
        msg = json.load(f)
    # los campos con `_` son notas nuestras (`_leeme`, `_publicado`): no van a Discord
    for k in [k for k in msg if k.startswith('_')]:
        msg.pop(k)
    sv = sys.argv[sys.argv.index('--servidor') + 1].upper() if '--servidor' in sys.argv else 'DRA'
    # 📣 @here y @everyone van por el mismo permiso de Discord (`parse: ['everyone']`); sin él, se ven azules y no suenan
    mencion = '@everyone' if '--everyone' in sys.argv else '@here' if '--here' in sys.argv else ''
    # 🤝 en un servidor que no es nuestro no suena nunca (Dlx, 27/12/2026: «eso es spam y molesta a la gente»)
    # 🏠 FFA y DRA son nuestros (Dlx, 30/12/2026: «FFA y DRA son parte nuestra, entonces no es spam, es mi dirección»)
    if mencion and sv not in ('DRA', 'FFA'):
        print('🔴 %s no es nuestro servidor: ahí no se manda con mención a todos. Sin %s.' % (sv, mencion))
        return 2
    everyone = bool(mencion)
    msg['allowed_mentions'] = {'parse': ['everyone'] if everyone else []}
    # 🎬 `--usuarios`: que suenen las <@ID> que el mensaje escribe (12/11/2026, el del video de la bienvenida: Dlx,
    # «menciona a todos los usuarios que participan en el video»). Sin el flag se ven azules y no avisan a nadie
    if '--usuarios' in sys.argv:
        ids = sorted(set(re.findall(r'<@!?(\d{15,21})>', json.dumps(msg))))[:100]
        msg['allowed_mentions']['users'] = ids
        print('menciona a %d personas' % len(ids))
    if everyone:
        # en un mensaje V2 no hay `content`: la mención va arriba del primer texto
        if int(msg.get('flags') or 0) & 32768:
            pila = list(msg.get('components') or [])
            while pila:
                c = pila.pop(0)
                if c.get('type') == 10:
                    c['content'] = mencion + '\n' + (c.get('content') or '')
                    break
                pila = list(c.get('components') or []) + pila
        else:
            msg['content'] = (mencion + ' ' + (msg.get('content') or '')).strip()
    suelto = sys.argv[sys.argv.index('--canal') + 1] if '--canal' in sys.argv else None
    ch = suelto or canal(sv)
    if not ch:
        print('  🔴 no hay canales.%s.novedades en datos/servidores.json' % sv)
        return 1
    print('canal: %s (%s)%s\n' % (ch, '--canal' if suelto else 'canales.%s.novedades' % sv,
                                  ' · CON ' + mencion if everyone else ''))
    for e in msg.get('embeds') or []:
        print('  ' + (e.get('title') or ''))
        for l in (e.get('description') or '').split('\n'):
            print('    ' + l)
        for c in e.get('fields') or []:
            print('  · %s: %s' % (c.get('name'), c.get('value')))
    if msg.get('content'):
        print('  texto: ' + msg['content'])
    # 🔑 COMPONENTES V2 (flags 32768): títulos con #, listas y citas, que es
    # lo que pidió Dlx para los anuncios (25/09/2026)
    for t in textos_v2(msg.get('components')):
        for l in t.split('\n'):
            print('    ' + l)
        print('')
    if '--publicar' not in sys.argv and '--editar' not in sys.argv:
        print('\n  (sin publicar: agregá --publicar, o --editar <id>)')
        return 0
    import requests
    import fotos as F
    h = {'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'Content-Type': 'application/json'}
    if '--editar' in sys.argv:
        mid = sys.argv[sys.argv.index('--editar') + 1]
        r = requests.patch('%s/channels/%s/messages/%s' % (API, ch, mid), headers=h,
                           data=json.dumps(msg), timeout=30)
    else:
        r = requests.post('%s/channels/%s/messages' % (API, ch), headers=h,
                          data=json.dumps(msg), timeout=30)
    if r.status_code not in (200, 201):
        print('\n  🔴 Discord contestó %s: %s' % (r.status_code, r.content.decode('utf-8', 'replace')[:300]))
        return 1
    m = r.json()
    # 🔑 «UN AVISO FIJO EN DRA» (Dlx, 25/09/2026, sobre pedir la tarjeta). El
    # endpoint de fijar cambió en 2025: se prueba el nuevo y, si no existe, el
    # de antes. Sin el permiso de fijar en ese canal, avisa y sigue.
    fijado = None
    if '--fijar' in sys.argv and m.get('id'):
        for ruta in ('%s/channels/%s/messages/pins/%s', '%s/channels/%s/pins/%s'):
            rp = requests.put(ruta % (API, ch, m['id']), headers=h, timeout=30)
            fijado = rp.status_code
            if rp.status_code not in (404, 405):
                break
    print('\n  ✅ %s: https://discord.com/channels/%s/%s/%s%s'
          % ('editado' if '--editar' in sys.argv else 'publicado', guild(sv), ch, m.get('id'),
             ' · menciona a todos: %s' % m.get('mention_everyone') if everyone else ''))
    if fijado is not None:
        print('  📌 %s' % ('fijado' if fijado in (200, 204) else
                          'no lo pude fijar (%s): hace falta el permiso de fijar mensajes '
                          'en ese canal' % fijado))
    return 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    sys.exit(main())
