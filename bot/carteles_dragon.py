# -*- coding: utf-8 -*-
"""🐉 LOS MENSAJES DE INFORMACIÓN DE DRA, CON EL DRAGÓN (22/12/2026).

    python bot/carteles_dragon.py                     el self-check, sin red
    python bot/carteles_dragon.py --subir <carpeta>   sube las piezas a R2 y los íconos al bot (una vez, o si se redibujan)

🔑 Dlx: *«rehagas todos los embeds, o bueno, de información principalmente»*, y al ver las muestras *«cambia los mensajes…
asegúrate que algunos tengan botones para saber más información»*. Cada mensaje es una portada, sus filas con ícono y botón,
y la cola del dragón que termina en el objeto del canal. Los botones `faq:` y `pse:` contestan sólo a quien toca
(bot/faq_dc.js y bot/pase_dc.js).

⚠️ LOS PONE Y LOS CUIDA `bot/paneles_dra.py` (`aplicar()`): editan el mensaje que ya estaba, nunca uno nuevo, y sólo si
cambió. Un canal que está acá NO va también en `CARTELES`: los dos escribirían el mismo mensaje.
⚠️ LAS IMÁGENES VIVEN EN R2 (`dragon/…`), no en el repo: la portada de Quiénes somos lleva fotos de gente de la Liga. La
dirección de cada una lleva la huella del archivo, así que redibujar una cambia la dirección y Discord no muestra la vieja.
⚠️ LOS NOMBRES LARGOS SE PARTEN EN EL CELULAR: el título de una fila con botón, hasta 18 letras.
"""
import hashlib
import io
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (BASE, SCR):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

WEB = 'https://underlegends.pages.dev/freestyle-rap'
DRA = 'https://discord.com/channels/841017460341604382/'
PIEZAS = os.path.join(BASE, 'datos', 'dragon_piezas.json')      # {img: {nombre: url}, emo: {nombre: id}}
PIEZAS_JS = os.path.join(SCR, 'dragon_piezas.js')               # lo mismo, para el Worker (bot/dragon.js)
V2 = 1 << 15


def _piezas():
    try:
        return json.load(io.open(PIEZAS, encoding='utf-8'))
    except (OSError, ValueError):
        return {'img': {}, 'emo': {}}


P = _piezas()


def _t(s):
    return {'type': 10, 'content': s}


def _im(nombre, que):
    return {'type': 12, 'items': [{'media': {'url': P['img'].get(nombre, '')}, 'description': que}]}


def _b(texto, a, estilo=2):
    """Un botón: link si `a` es una dirección; si no, uno que contesta el bot. `texto` empieza con su emoji («👀 Ver más»).
    🎨 El color dice qué hace: verde, haces algo · azul, lees más · gris, un link (Discord no deja pintarlos)."""
    emo, _, letra = texto.partition(' ')
    b = {'type': 2, 'style': 5, 'url': a} if a.startswith('https://') else {'type': 2, 'style': estilo, 'custom_id': a}
    return dict(b, label=letra, emoji={'name': emo})


def _fila(*b):
    return {'type': 1, 'components': list(b)}


def _r(ico, titulo, que, boton=None, palabras=()):
    """Una fila: su ícono, el título grande y qué es, con lo importante en negrita. `palabras` con emoji, sólo si
    son un dato (Dlx, 22/12/2026: «no todo tiene que tener mini tag»). Con `boton`, el botón va a la derecha."""
    s = '## <:dr_%s:%s> %s\n%s' % (ico, P['emo'].get(ico, '0'), titulo, que)
    if palabras:
        s += '\n**' + '**  **'.join(x.replace(' ', '\u00a0') for x in palabras) + '**'
    return {'type': 9, 'components': [_t(s)], 'accessory': boton} if boton else _t(s)


#: `clave (la misma de datos/dra_hub.json): (canal, color, [piezas])`
MENSAJES = {
    'somos': ('quienessomos', 0xE41373, [
        _im('p_quienes', 'Faltas tú: un dragón hecho con la gente de la Liga'), _im('t_quienes', 'Somos Under Legends'),
        _t('Armamos la **Liga Global de Freestyle en Español**. DRA es su casa 🏠'),
        _r('copa_d', 'Un ranking', 'Compites en **cualquier servidor socio** y todo suma.', _b('👀 Ver más', 'faq:puntos', 1)),
        _r('corazon_m', 'Todos de cero', 'Aquí se **aprende compitiendo**, lleves un día o diez años.', _b('👀 Ver más', 'faq:v2', 1)),
        _r('tilde_v', 'Voto limpio', 'El jurado vota **lo que oyó**. No se compra ni se regala.', _b('👀 Ver más', 'faq:v3', 1)),
        # la página, como una opción más. Aquí hubo un «¿Cómo llegas hoy?» con cinco botones: lo mismo que ya preguntan la
        # verificación («¿Planeas competir?») y Preséntate («¿Qué buscas?»). Dlx, 22/12/2026: «fíjate las cosas que ya tenemos»
        _r('brujula_a', 'La página', 'Tu **perfil**, el **ranking** y los **eventos de hoy**, en un solo lugar.', _b('🌐 Abrir', WEB)),
        _im('c_quienes', 'La cola del dragón')]),
    'guia': ('tutorialguia', 0x7CB518, [
        _im('p_tutorial', 'Cómo funciona'), _im('t_tutorial', 'La Liga en cinco pasos'),
        _r('choque_m', 'Compite', 'En cualquier servidor socio. **Cuanto más lejos llegas** en la llave, más puntos.', _b('👀 Ver más', 'faq:puntos', 1)),
        _r('cartas_a', 'Tu tarjeta', 'Son **cuatro**. La primera sale al verificarte; las otras se ganan.', _b('👀 Ver más', 'faq:cartas', 1)),
        _r('copa_d', 'Tu rango', 'Mide **qué tan bien** compites. De E a SSS, desde los 10 eventos.', _b('👀 Ver más', 'faq:rango', 1)),
        _r('estrella_p', 'Sube tu Pase', 'Cumple las **Tareas** del día, de la semana y de la temporada.', _b('⭐ Mi Pase', 'pse:pase', 3)),
        _r('moneda_v', 'Tus Puntos', 'Los gastas en **marcos, fondos y TAGs** para tu carta y tu perfil.', _b('👀 Ver más', 'faq:tienda', 1)),
        _im('c_tutorial', 'La cola del dragón'),
        _fila(_b('📖 Abrir la Guía', WEB + '/guia'), _b('🔥 Eventos de hoy', DRA + '1500690475089399858'),
              _b('🐣 Para los nuevos', DRA + '1516285712805265519')),
        _t('-# Pide tu tarjeta cuando quieras con `/card`.')]),
    'pase': ('paserapero', 0x6A35FF, [
        _im('p_pase', 'Pase rapero'), _im('t_pase', 'Sube de nivel rapeando'),
        _t('Cada nivel trae algo. Con el **nivel 1** sale tu tarjeta de Temporada 🃏'),
        _r('estrella_p', 'Tu nivel', 'Mira **dónde vas** y qué premio te toca.', _b('⭐ Mi Pase', 'pse:pase', 3)),
        _r('tilde_v', 'Tus Tareas', 'Las del **día**, la **semana** y la **temporada**. Cada una te sube.', _b('✅ Ver', 'pse:tareas', 3)),
        _r('brujula_a', 'El camino', '**Todos los niveles** y lo que trae cada uno.', _b('🗺️ Ver', 'pse:track', 1)),
        _im('c_pase', 'La cola del dragón'), _fila(_b('🎫 Abrir mi Pase', WEB + '/pase')),
        _t('-# Te contesto sólo a ti. Primero verifícate en {#verificateaqui}.')]),
    'dudas': ('dudas', 0xF0900C, [
        _im('p_dudas', 'Pregunta sin miedo'), _im('t_dudas', 'Escribe tu duda aquí'),
        _t('Te responden la comunidad o el staff. Lo de siempre **ya tiene respuesta**:'),
        _r('copa_d', 'Sumar puntos', 'Compitiendo en **cualquier servidor** de la Liga.', _b('👀 Ver', 'faq:puntos', 1)),
        _r('tilde_v', 'Verificarme', 'Eliges **tu país** y el bot te guía. Es lo primero.', _b('👀 Ver', 'faq:verif', 1)),
        _r('cartas_m', 'Mis tarjetas', 'La primera sale al verificarte. Mira cómo **ganar las otras**.', _b('👀 Ver', 'faq:cartas', 1)),
        _im('c_dudas', 'La cola del dragón'), _fila(_b('📖 La Guía', WEB + '/guia'), _b('🎟️ Abrir un ticket', DRA + '1498326838576156904')),
        _t('-# Las respuestas de los botones te llegan sólo a ti.')]),
    'estilos': ('objetivos', 0xC2185B, [
        _im('p_objetivos', 'Elige tu estilo'), _im('t_objetivos', 'Muestra cómo rapeas'),
        _t('Hay **18 estilos** y tu tarjeta Competitiva lleva hasta tres 🎭'),
        _r('mascara_m', 'Los 18 estilos', 'De **ataque**, de **foco** y de **cabeza**. Elige los que mejor te describen.', _b('👀 Ver', 'faq:estilos', 1)),
        _r('cartas_a', 'Los espacios', 'Cada uno se abre cuando llegas a sus eventos.', None, ('1️⃣ A los 10', '2️⃣ A los 20', '3️⃣ A los 40')),
        _r('copa_d', 'El nivel, del 1 al 3', 'Compite en los **eventos de estilo** de DRA: uno te da el 1 y tres te dan el 2. El podio te sube uno más.'),
        _im('c_objetivos', 'La cola del dragón'),
        _fila(_b('🎭 Elegir mi estilo', WEB + '/inventario/competitivo/juego'), _b('🔥 Los eventos', WEB + '/eventos'))]),
    'publicaciones': ('publicaciones', 0x2F7FD0, [
        _im('p_publicaciones', 'Lo que pasa hoy'), _im('t_publicaciones', 'El muro de la Liga'),
        _t('Sales solo, no hay que pedirlo: **sólo compite** 🎤'),
        _r('copa_d', 'Campeones', 'Quién ganó, en **qué evento** y en **qué servidor**.'),
        _r('huevo_m', 'Debuts', 'Los que compiten **por primera vez**. Felicítalos.'),
        _r('estrella_p', 'Rachas y crews', 'Los que **vienen subiendo**, solos o con su gente.'),
        _im('c_publicaciones', 'La cola del dragón'),
        _fila(_b('💡 ¿Cómo salgo aquí?', 'faq:muro', 1), _b('🌟 Ver Publicaciones', WEB + '/publicaciones'))]),
    'promo': ('promocionate', 0x00A6FB, [
        _im('p_promo', 'Que te oigan'), _im('t_promo', 'Comparte lo tuyo aquí'),
        _t('Tu **música** 🎵 tus **videos** 🎬 y tus **redes** 📱'),
        _r('mega_o', 'Que te vean', 'Consejos para que la Liga **te encuentre**.', _b('💡 ¿Cómo?', 'faq:promo', 1)),
        _r('corazon_m', 'Tus redes', 'En **tu perfil** las ve todo el que entra.', _b('🔗 Ponerlas', WEB + '/cuenta')),
        _r('micro_a', 'Sal en video', 'Los **mejores momentos** salen en nuestras redes.', _b('🎬 Ver', DRA + '1574674136167354470')),
        _im('c_promo', 'La cola del dragón')]),
    # 🛍️ la presentación de la Tienda; la vitrina de cada día y «Todo lo de la Tienda» son otros mensajes (bot/buzon_dc.py)
    'tienda': ('tienda', 0xE7B622, [
        _im('p_tienda', 'La Tienda'), _im('t_tienda', 'Ponle estilo a tu carta'),
        _t('Todos arrancan con **5.000 Puntos de Tienda** 🪙'),
        _r('huevo_m', 'Las tapadas', 'Destápalas **gratis**: puede salir algo sólo para ti.', _b('🥚 Mis ofertas', 'bzn:vit', 3)),
        _r('moneda_v', 'Tus Puntos', 'Cómo se **ganan** y en qué se **gastan**. No cambian tu ranking.', _b('👀 Ver más', 'faq:tienda', 1)),
        _r('cartas_a', 'Lo tuyo', 'Tus **marcos, fondos y TAGs**: póntelos cuando quieras.', _b('🎒 Inventario', WEB + '/inventario')),
        _im('c_tienda', 'La cola del dragón'), _fila(_b('🛍️ Abrir la Tienda', WEB + '/tienda')),
        _t('-# Abajo está la vitrina de hoy: cambia todos los días a las 12 AM ET.')]),
}


def cuerpo_mw(archivo):
    """💀 El mensaje de arriba de Most Wanted: la portada, qué se puede hacer y, adentro, la imagen de los cazadores (`archivo`,
    que va adjunta y cambia con el ranking). ⚠️ No es un mensaje nuevo abajo: ahí va Se busca, que es lo primero que se ve
    al entrar (Dlx, 06/12/2026). 🌙 En pretemporada dice que descansa y cuándo vuelve, y no manda a cazar a nadie."""
    from comun import temporada as T
    pre = T.descanso()
    return {'flags': V2, 'content': None, 'embeds': [], 'attachments': [{'id': 0, 'filename': archivo}], 'allowed_mentions': {'parse': []},
            'components': [{'type': 17, 'accent_color': 0xC98A3A, 'components': [
                _im('p_mw', 'Se busca'), _im('t_mw', 'Los más buscados'),
                _t('El Most Wanted **descansa**. Vuelve con %s.' % T.vuelve() if pre else
                   'Cada semana hay nuevos. Le ganas a uno y te llevas su **recompensa** 💰'),
                _r('mira_m', 'Tu cacería', 'Cuánto **cobraste** en la temporada.', _b('🎯 Mi caza', 'mw:yo', 3)) if pre else
                _r('mira_m', '¿Te buscan?', 'Mira **tu precio** y a quién puedes cazar.', _b('🎯 Mi caza', 'mw:yo', 3)),
                _r('moneda_v', 'Ponle precio', 'Pon Puntos de Tienda sobre quien quieras, **en secreto**.', _b('🪙 Ir', WEB + '/tienda')),
                _r('copa_d', 'Los cazadores', 'Quién ha cobrado **más recompensas**.', _b('🏆 Ver', WEB + '/ranking/mw')),
                {'type': 12, 'items': [{'media': {'url': 'attachment://' + archivo}, 'description': 'Los cazadores'}]},
                _im('c_mw', 'La cola del dragón')]}]}


def cuerpo(clave, menciones=lambda x: x):
    """El mensaje entero, para editar el que ya está: `content`, `embeds` y `attachments` vacíos, que es lo que pide Discord
    para pasar un mensaje de los de antes a éstos."""
    _, color, piezas = MENSAJES[clave]
    m = {'flags': V2, 'content': None, 'embeds': [], 'attachments': [], 'allowed_mentions': {'parse': []},
         'components': [{'type': 17, 'accent_color': color, 'components': piezas}]}
    import origen as OR
    return OR.marcar(json.loads(menciones(json.dumps(m, ensure_ascii=False))), clave)


def firma(c):
    return hashlib.sha256(json.dumps(c, ensure_ascii=False, sort_keys=True).encode('utf-8')).hexdigest()[:16]


def faltan_piezas():
    """Los nombres de imagen o de ícono que usa algún mensaje y no están subidos. Sin esto saldría un mensaje roto."""
    s = json.dumps([x[2] for x in MENSAJES.values()], ensure_ascii=False)
    return sorted(set(re.findall(r'<:dr_(\w+):0>', s))) + (['una imagen'] if '"url": ""' in s else [])


def js_de(d):
    """Las piezas para el Worker. Pura."""
    return ('// 🐉 LO ESCRIBE `python bot/carteles_dragon.py --subir <carpeta>` (no se edita a mano): las imágenes y los íconos de los\n'
            '// mensajes del dragón. Lo usa bot/dragon.js\n'
            'export const IMG = %s;\nexport const EMO = %s;\n') % tuple(json.dumps(d[k], ensure_ascii=False, indent=1, sort_keys=True) for k in ('img', 'emo'))


def subir(carpeta):
    """`p_*.png`, `c_*.png` y `o_*.png` a R2 en WebP; los `p_*.webp` (las portadas que se mueven) y `valor-*.webp`, tal cual;
    y `k_*.png` como emojis del bot. Deja las direcciones en `PIEZAS` y en `PIEZAS_JS`."""
    import base64
    import glob
    from concurrent.futures import ThreadPoolExecutor
    from PIL import Image
    import alertar as A
    import kit
    d = {'_leeme': 'Las piezas de los mensajes del dragón (bot/carteles_dragon.py): las imágenes viven en R2 y los íconos son '
                   'emojis del bot. Lo escribe `python bot/carteles_dragon.py --subir <carpeta>`.', 'img': dict(P['img']), 'emo': dict(P['emo'])}
    tmp = os.path.join(carpeta, '_webp')
    os.makedirs(tmp, exist_ok=True)

    def una(f):
        n = os.path.splitext(os.path.basename(f))[0]
        r = f if f.endswith('.webp') else os.path.join(tmp, n + '.webp')
        if r != f:
            Image.open(f).save(r, quality=88, method=5)
        h = hashlib.sha256(open(r, 'rb').read()).hexdigest()[:8]
        return n, kit.subir(r, 'dragon/%s-%s.webp' % (n, h), 'image/webp')
    fs = [f for g in ('p_*.png', 'p_*.webp', 't_*.png', 'c_*.png', 'o_*.png') for f in glob.glob(os.path.join(carpeta, g))]
    with ThreadPoolExecutor(4) as ex:
        for n, u in ex.map(una, fs):
            d['img'][n] = u
    for f in glob.glob(os.path.join(carpeta, 'valor-*.webp')):
        print('   ', kit.subir(f, 'dragon/' + os.path.basename(f), 'image/webp'))
    s = A._discord()
    app = s.get(A.API + '/oauth2/applications/@me', timeout=20).json()['id']
    ya = {e['name']: e['id'] for e in s.get('%s/applications/%s/emojis' % (A.API, app), timeout=20).json().get('items', [])}
    for f in sorted(glob.glob(os.path.join(carpeta, 'k_*.png'))):
        k = os.path.basename(f)[2:-4]
        if 'dr_' + k not in ya:
            r = s.post('%s/applications/%s/emojis' % (A.API, app), timeout=30, json={
                'name': 'dr_' + k, 'image': 'data:image/png;base64,' + base64.b64encode(open(f, 'rb').read()).decode()})
            if r.status_code not in (200, 201):
                print('   ✗', k, r.status_code, r.text[:140])
                continue
            ya['dr_' + k] = r.json()['id']
        d['emo'][k] = ya['dr_' + k]
    with io.open(PIEZAS, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(d, fh, ensure_ascii=False, indent=1, sort_keys=True)
        fh.write('\n')
    io.open(PIEZAS_JS, 'w', encoding='utf-8', newline='\n').write(js_de(d))
    print('   %d imágenes y %d íconos' % (len(d['img']), len(d['emo'])))
    return 0


def _self_check():
    mal = 0

    def ok(c, que):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('ok' if c else '🔴', que))

    def todas(x, tipo):
        if isinstance(x, dict):
            return ([x] if x.get('type') == tipo and ('label' in x or tipo != 2) else []) + [y for v in x.values() for y in todas(v, tipo)]
        return [y for v in x for y in todas(v, tipo)] if isinstance(x, list) else []

    def cuenta(c):
        return 1 + sum(cuenta(x) for x in c.get('components', [])) + (1 if c.get('accessory') else 0)
    print('\n  carteles_dragon.py — self-check, sin red\n')
    js = io.open(os.path.join(SCR, 'faq_dc.js'), encoding='utf-8').read()
    pjs = io.open(os.path.join(SCR, 'pase_dc.js'), encoding='utf-8').read()
    sabe = set(re.findall(r"'(faq:\w+)'", js[js.index('export const ACCIONES'):js.index('const TXT')])) | \
        set(re.findall(r"'(pse:\w+)'", pjs[pjs.index('export const ACCIONES'):][:200])) | {'bzn:vit'}
    ok(io.open(PIEZAS_JS, encoding='utf-8').read() == js_de(P), 'las piezas del Worker (dragon_piezas.js) son las mismas')
    ok(not faltan_piezas(), 'cada imagen y cada ícono está subido %s' % (faltan_piezas() or ''))
    ok('"url": ""' not in json.dumps(cuerpo_mw('x.png')) and sum(cuenta(x) for x in cuerpo_mw('x.png')['components']) <= 40, 'Most Wanted: con todas sus piezas y dentro de los topes')
    for k in MENSAJES:
        c = cuerpo(k)
        bs = todas(c, 2)
        ids = [b['custom_id'] for b in bs if 'custom_id' in b]
        ok(sum(cuenta(x) for x in c['components']) <= 40 and len(set(ids)) == len(ids) and set(ids) <= sabe
           and all(len(f['components']) <= 5 for f in todas(c, 1)),
           '%s: entra en 40 piezas, y sus %d botones los contesta el bot sin repetirse' % (k, len(ids)))
    largos = [m for x in MENSAJES.values() for y in x[2] if y['type'] == 9
              for m in re.findall(r'## <:\w+:\d+> (.+)', y['components'][0]['content']) if len(m) > 15]
    ok(not largos, 'los títulos de las filas con botón entran en el celular %s' % (largos or ''))
    import paneles_dra as PD
    ok(not set(MENSAJES) & {x[0] for x in PD.CARTELES}, 'ninguno está también en CARTELES (los dos escribirían el mismo mensaje)')
    ok(all(not PD.re_vos(y['content']) for x in MENSAJES.values() for y in todas(x[2], 10)) and not PD.re_vos(js.replace('verificate-aqui', '')), 'en tú, no en vos')
    sys.path.insert(0, os.path.join(BASE, 'comun'))
    import rangos
    rg = js[js.index('  rango: {'):js.index('  tienda: {')]
    ok(all('**%s** desde %d' % (r, u) in rg for r, u in rangos.UMBRAL), 'los cortes del rango son los de comun/rangos.py')
    es = js[js.index('  estilos: {'):js.index('  muro: {')]
    nom = [x[1] for x in json.load(io.open(os.path.join(BASE, 'web', 'src', 'estilos_juego.json'), encoding='utf-8'))['estilos']]
    ok(len(nom) == 18 and all(x in es for x in nom), 'los 18 estilos son los de la página')
    import juegos
    ok(tuple(juegos.LUGAR_EVENTOS) == (10, 20, 40) and juegos.JUGAR_PARA_2 == 3, 'los espacios (10, 20 y 40) y el nivel 2 (tres eventos) no cambiaron')
    print('\n   %s\n' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return 1 if mal else 0


if __name__ == '__main__':
    sys.exit(subir(sys.argv[sys.argv.index('--subir') + 1]) if '--subir' in sys.argv else _self_check())
