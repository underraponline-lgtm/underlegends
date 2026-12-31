# -*- coding: utf-8 -*-
"""📋 LA LLAVE QUE ALGUIEN COPIÓ, de un servidor donde el bot no está (31/12/2026).

Cypherhood sacó el bot el 29/12 y Dlx: *«como es etapa final sigue contando Cypherhood para la temporada 1, sea que lo metan
el bot o no»*. Lo ya cargado cuenta; lo que jueguen sin el bot no lo lee nadie. Con el enlace del mensaje y su texto copiado
entra por el mismo lector: el enlace trae el servidor, el canal, el mensaje y, en su número, la hora en que se publicó.

⚠️ Se copia con «Copiar texto» (el menú ⋯ del mensaje). Seleccionando a mano se pierden los títulos, y un emoji propio
(`<a:vs:123>`) queda `:vs:`; el lector busca el primero: `como_vino()` lo devuelve.
Si el bot vuelve y lee ese mensaje, manda el de verdad.

Uso: python bot/llaves_copiadas.py <enlace del mensaje> <archivo.txt>             cómo se lee, sin guardar
     python bot/llaves_copiadas.py <enlace del mensaje> <archivo.txt> --aplicar   la guarda: entra en el ciclo que viene
       … --autor <id de quien la publicó>   si se sabe: una llave de alguien que nunca publicó una se revisa en ✅ Decidir
     python bot/llaves_copiadas.py --auto"""
import datetime as dt
import io
import json
import os
import re
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(AQUI)
RUTA = os.path.join(BASE, 'datos', 'llaves_copiadas.json')
EPOCA = 1420070400000
_ENLACE = re.compile(r'discord(?:app)?\.com/channels/(\d{15,21})/(\d{15,21})/(\d{15,21})')


def leer(ruta=None):
    try:
        with io.open(ruta or RUTA, encoding='utf-8') as f:
            return json.load(f) or {}
    except (OSError, ValueError):
        return {}


def como_vino(texto):
    """El texto copiado, con los emojis propios como los manda Discord: `:vs:` → `<:vs:1>`."""
    return re.sub(r'(<a?:\w+:\d+>)|:(\w*[A-Za-z_]\w*):', lambda m: m.group(1) or '<:%s:1>' % m.group(2),
                  texto.replace('\r\n', '\n'))


def de_enlace(enlace):
    """(servidor, canal, mensaje, cuándo se publicó) o None."""
    m = _ENLACE.search(str(enlace or ''))
    if not m:
        return None
    t = dt.datetime.fromtimestamp(((int(m.group(3)) >> 22) + EPOCA) / 1000, dt.timezone.utc)
    return m.group(1), m.group(2), m.group(3), t.isoformat(timespec='milliseconds')


def hallazgos(ya=(), guardadas=None):
    """Las copiadas, con la forma que devuelve `escuchar.barrer()`. `ya`: los mensajes que el bot leyó de verdad."""
    import escuchar as E
    out = []
    for mid, x in sorted((leer() if guardadas is None else guardadas).items()):
        texto = E.traducir(E.plano(como_vino(x.get('texto') or '')))
        if mid in ya or not (E.es_llave(texto) or E.es_cypher(texto)):
            continue
        out.append({'servidor': x.get('servidor') or '', 'guild': x['guild'], 'canal': x.get('canal') or '', 'canal_id': x['canal_id'],
                    'msg_id': mid, 'autor': x.get('autor') or '', 'autor_id': str(x.get('autor_id') or ''), 'cuando': x['cuando'],
                    'editado': '', 'texto': texto, 'crudo': como_vino(x.get('texto') or ''), 'imagen': False, 'partes': 1,
                    'menciones': {}})
    return out


def _de_quien(guild, canal):
    """El nombre del servidor y del canal, de la memoria del lector (`datos/canales_llaves.json`)."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'canales_llaves.json'), encoding='utf-8') as f:
            mem = json.load(f) or {}
    except (OSError, ValueError):
        mem = {}
    c = (mem.get('canales') or {}).get(canal) or {}
    return c.get('servidor') or (mem.get('guilds') or {}).get(guild) or '', c.get('canal') or ''


def main(argv):
    x = de_enlace(argv[0]) if argv else None
    if not x or len(argv) < 2:
        print(__doc__)
        return 1
    import escuchar as E
    guild, canal, mid, cuando = x
    with io.open(argv[1], encoding='utf-8-sig') as f:
        texto = f.read().strip()
    serv, can = _de_quien(guild, canal)
    fila = {'guild': guild, 'servidor': serv, 'canal_id': canal, 'canal': can, 'cuando': cuando, 'autor': '',
            'autor_id': argv[argv.index('--autor') + 1] if '--autor' in argv[:-1] else '',
            'copiada': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%d'), 'texto': texto}
    hs = hallazgos((), {mid: fila})
    if not hs:
        print('🔴 no parece una llave: no la guardo')
        return 1
    print('%s · %s · publicada %s' % (serv or guild, can or canal, cuando))
    for r in E.resolver(hs[0]['texto']):
        print('  ', r)
    if '--aplicar' not in argv:
        print('(sin guardar: falta --aplicar)')
        return 0
    todas = leer()
    todas[mid] = fila
    with io.open(RUTA, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(todas, f, ensure_ascii=False, indent=1, sort_keys=True)
    print('-> datos/llaves_copiadas.json: %d' % len(todas))
    return 0


def _auto():
    import escuchar as E
    mal = 0

    def ok(c, que):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('✅' if c else '🔴', que))
    print('\n══ LLAVES COPIADAS ══\n')
    url = 'https://discord.com/channels/1074328197400887388/1222379620494741604/1586544222113112256'
    ok(de_enlace(url)[:3] == ('1074328197400887388', '1222379620494741604', '1586544222113112256')
       and de_enlace(url)[3].startswith('2026-12-27T00:40') and de_enlace('hola') is None, 'el enlace trae servidor, canal, mensaje y hora')
    ok(como_vino('[A] :vs: [B]:f::g: 21:30:45 <:x:9> <a:y:8>') == '[A] <:vs:1> [B]<:f:1><:g:1> 21:30:45 <:x:9> <a:y:8>',
       'el emoji copiado vuelve a su forma, también pegado; una hora y uno entero no se tocan')
    with io.open(os.path.join(AQUI, 'llaves_casos.json'), encoding='utf-8') as f:
        casos = json.load(f)['casos']

    def copiar(t, a_mano=False):                         # lo que deja Discord al copiar un mensaje
        t = re.sub(r'<a?:(\w+):\d+>', r':\1:', t)
        return re.sub(r'(?m)^#{1,3} |^-# |\*\*|__', '', t) if a_mano else t
    n, dif, dif_mano = 0, [], 0
    for c in casos:
        t = c.get('texto') or ''
        a = E.traducir(E.plano(t))
        if not E.es_llave(a):
            continue
        n += 1
        bien = E.resolver(a)
        if bien != E.resolver(E.traducir(E.plano(como_vino(copiar(t))))):
            dif.append(c.get('que'))
        dif_mano += bien != E.resolver(E.traducir(E.plano(como_vino(copiar(t, True)))))
    # la que falta es ambigua al copiarla: «:SNOW:COLOMBIA:» (un «:» suelto antes del nombre). Por eso se mira antes de guardar
    ok(n > 100 and len(dif) <= 1, 'copiadas se leen igual que en Discord: %d de %d %s' % (n - len(dif), n, dif or ''))
    print('        (seleccionando a mano, sin los títulos: %d de %d)' % (n - dif_mano, n))
    llave = '`[ OCTAVOS ]`\n[A] :vs: [B]\n[C] :vs: [D]\n`[ FINAL ]`\n[A] :vs: [C]'
    f1 = {'9': {'guild': '1', 'canal_id': '2', 'cuando': '2026-12-31T01:00:00+00:00', 'texto': llave}, '8': {'guild': '1', 'canal_id': '2',
          'cuando': '', 'texto': 'hola, mañana hay evento'}}
    ok([h['msg_id'] for h in hallazgos((), f1)] == ['9'] and hallazgos({'9'}, f1) == [],
       'entra la que es una llave, y si el bot ya leyó ese mensaje, ninguna')
    print('\n   %s\n' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return 1 if mal else 0


if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    sys.path.insert(0, AQUI)
    sys.exit(_auto() if '--auto' in sys.argv else main(sys.argv[1:]))
