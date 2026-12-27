# -*- coding: utf-8 -*-
"""🃏 LA IMAGEN DE LA TARJETA DE CREW, PARA /card, LAS LISTAS Y «DESCARGAR» (27/12/2026).

    python bot/cartas_crew.py                          las que falten o hayan cambiado (el ciclo)
    python bot/cartas_crew.py --quienes "DLX,Oasis"    sólo ésas (el redibujo a pedido)
    python bot/cartas_crew.py --simulacro              las dibuja en salida_marcos/ y no sube nada
    python bot/cartas_crew.py --auto                   el self-check

Quien está en una crew con tarjeta puede mostrarla en el lugar de su Temporada (`carta_usar`, bot/crews.js). La página la
dibuja en vivo; Discord necesita una imagen. NO HAY UN SEGUNDO DIBUJO EN PYTHON: se le saca la foto a la misma pieza de la
página (`#/marco/<clave>/crew/-/-`, web/src/marco_solo.jsx), con la cámara de `bot/con_marco.py`.

⚠️ LAS CARAS LAS PONE ESTO (`window.__lgCaras`), no la página: en una tarjeta va la foto congelada de la temporada, y su
dirección en R2 lleva una parte secreta. Quien la ocultó va con su silueta, también si aparece en la tarjeta de otro.

🔏 EL SELLO SALE DE LO QUE SE DIBUJÓ, no de los datos: es la huella del SVG entero, así que ve el diseño del Líder, los números,
los compañeros y el código del dibujo sin una lista de campos que se quede corta. Son 10 letras: las 5 primeras, lo de esa
persona (el diseño, su OVR, sus seis, su foto); las otras 5, todo. Si cambió lo suyo se vuelve a sacar ya; si sólo se movió lo
de los demás (el puesto de la crew, un compañero, los días), espera `RESTO_H`: con cada evento se mueve algo de alguien.
Al final, una `i` si los estilos asoman a la izquierda (web/src/ancha.js) y una `m` si tiene además `<clave>/crew-m.webp`, que es
la que manda /card: la que se mueve, o la que lleva puesto el marco del Pase o el efecto de la Tienda (27/12/2026, Dlx: «los
efectos… y todo lo demás que va para las tarjetas de Temporada»). `<clave>/crew.webp` va siempre pelada: es la de las listas, y ahí
la página se los pone encima, como a la Temporada.

El sello vive en el objeto (`crew_img`, bot/crews.js), que es quien sabe si todavía vale: ningún archivo de estado nuevo.
"""
import hashlib
import json
import os
import re
import sys
import time

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE):
    if _p not in sys.path:
        sys.path.insert(0, _p)

#: cada cuánto se rehace la de alguien cuando lo único que se movió es de los demás
RESTO_H = 12
#: lo más que tarda una corrida sacando fotos (una animada puede llevar más de un minuto). Lo que no entra, en la próxima
TOPE_S = 480
#: si esto cambia, se rehacen todas (la foto cambió por algo que el SVG no dice: el tamaño, el recorte)
VERSION = 1


def huella(*xs):
    return hashlib.sha256(json.dumps(xs, ensure_ascii=False, sort_keys=True).encode('utf-8')).hexdigest()


def limpio(svg, caras):
    """El SVG sin lo que cambia de una carga a otra: los `id` que pone React y las fotos enteras (va su huella)."""
    for uri in sorted({u for u in caras.values() if u}, key=len, reverse=True):
        svg = svg.replace(uri, 'foto:' + huella(uri)[:12])
    ids = re.findall(r'\bid="(cc[A-Za-z0-9]+)"', svg)
    if ids:
        pre = os.path.commonprefix(ids) if len(set(ids)) > 1 else ids[0]
        svg = svg.replace(pre, 'CC')
    return svg


def sello_de(propio, svg, caras, k, lado):
    """Las 10 letras y la `i` de la izquierda. La `m` se agrega cuando se sabe si se mueve."""
    cara = huella(caras.get(k) or '')[:12]
    return huella(VERSION, propio, cara)[:5] + huella(VERSION, limpio(svg, caras))[:5] + ('i' if lado == 'izq' else '')


def hace_falta(nuevo, viejo, t, ahora):
    """¿Se vuelve a sacar? `viejo`: el sello que vale hoy ('' si no hay) y `t`, cuándo se sacó (ms)."""
    v = str(viejo or '').rstrip('m')
    if not v or v[:5] != nuevo[:5] or v[10:] != nuevo[10:]:
        return True
    return v != nuevo and ahora - (t or 0) >= RESTO_H * 3600 * 1000


def pendientes(pub, claves=None):
    """`[(crew, [claves que la eligieron])]` de las crews con la tarjeta a la vista (`crewPublica()` sólo la manda si lo está)."""
    out = []
    for c in (pub or {}).get('crews') or []:
        # 🪪 sin verificarse todavía (el cuarto lugar de `gente`) no: sin verificar no hay tarjeta
        gente = {g[0] for g in c.get('gente') or [] if g and not (len(g) > 3 and g[3])}
        ks = [k for k in c.get('ed') or [] if k in gente and (claves is None or k in claves)]
        if c.get('carta') and ks:
            out.append((c, ks))
    return out


def crews_publicas():
    """Lo público de las crews, del mismo lugar del que lo va a leer la página que se fotografía."""
    import requests
    import con_marco as CM
    r = requests.get('/'.join(CM.WEB.split('/')[:3]) + '/api/avisos/crews?r=1', timeout=30)
    r.raise_for_status()
    return r.json() or {}


def caras_de(crew, nombres):
    """`{clave: data:… | ''}` de toda la crew: en una tarjeta pueden aparecer los compañeros."""
    from comun import respaldo
    return {g[0]: respaldo.foto(nombres.get(g[0], g[0]), 'temporada') or '' for g in crew.get('gente') or [] if g}


JS_LO_QUE_DICE = """() => {
  const ms = document.querySelector('#inicio-nuevo').shadowRoot.querySelector('.ms'), e = ms.querySelector('.cce');
  return { k: ms.dataset.k, vestida: ms.dataset.vestida === '1', mal: Number(ms.dataset.mal), propio: e.dataset.propio, lado: e.dataset.est, svg: ms.querySelector('svg.crew-carta').outerHTML };
}"""


def vestida_quieta(pag, k):
    """La que lleva puesto un marco que no se mueve, en un PNG: con el mismo recorte que la foto con marco de las otras cartas."""
    import con_marco as CM
    ruta, caja = os.path.join(CM.SALIDA, k + '_crew-m.png'), CM.abrir(pag, k, 'crew-m', '', '')
    prop, cj = caja.pop('prop'), caja.pop('carta')
    pag.screenshot(path=ruta, clip=caja, omit_background=True)
    CM.recortar(ruta, prop, carta=[v * CM.ESCALA for v in cj])
    return ruta


def sacar(todo, nombres, ahora=None):
    """Abre cada una, mira si cambió y le saca la foto. Devuelve `{clave: {crew, sello, png, anim}}` y cuántas quedaron afuera
    por el tiempo."""
    from playwright.sync_api import sync_playwright
    import con_marco as CM
    os.makedirs(CM.SALIDA, exist_ok=True)
    ahora, fin, out, faltan = ahora or time.time() * 1000, time.time() + TOPE_S, {}, 0
    with sync_playwright() as pw:
        nav = pw.chromium.launch()
        for c, ks in todo:
            caras, im, imt = caras_de(c, nombres), c.get('im') or {}, c.get('imt') or {}
            # una página por crew: lo que se le inyecta al arrancar se acumula y no se puede sacar
            poner = 'window.__lgCaras = %s;' % json.dumps(caras)
            pag = nav.new_page(viewport=CM.VISTA, device_scale_factor=CM.ESCALA)
            pag.add_init_script(poner)
            cine = horno = None
            for k in ks:
                if time.time() > fin:
                    faltan += 1
                    continue
                try:
                    caja = CM.abrir(pag, k, 'crew', '', '')
                    if not caja:
                        print('   · %s: la página todavía no la muestra' % k)
                        continue
                    d = pag.evaluate(JS_LO_QUE_DICE)
                    if d['k'] != k or d['mal'] != 0:
                        raise ValueError('es la de %s' % d['k'] if d['k'] != k else '%s imagen(es) no cargaron' % d['mal'])
                    sello = sello_de(d['propio'], d['svg'], caras, k, d['lado'])
                    if not hace_falta(sello, im.get(k), imt.get(k), ahora):
                        continue
                    for x in ('prop', 'carta', 'justo'):
                        caja.pop(x, None)
                    # 🎞️ la quieta, congelada en el primer cuadro: es la de la página y la que se baja si no se mueve
                    mueve = bool(pag.evaluate(CM.JS_QUIETAS))
                    png, anim = os.path.join(CM.SALIDA, k + '_crew.png'), ''
                    pag.screenshot(path=png, clip=caja, omit_background=True)
                    if mueve or d['vestida']:
                        if not cine:
                            cine, horno = (nav.new_page(viewport=CM.VISTA, device_scale_factor=CM.ESCALA_ANIM) for _ in range(2))
                            cine.add_init_script(poner)
                            horno.add_init_script(poner)
                        ruta, cual = os.path.join(CM.SALIDA, k + '_crew.webp'), 'crew-m' if d['vestida'] else 'crew'
                        if CM.filmar_carta(cine, k, cual, '', '', None, ruta, horno if d['vestida'] else None):
                            anim = ruta
                        elif d['vestida']:
                            anim = vestida_quieta(pag, k)
                    out[k] = {'crew': c['id'], 'sello': sello + ('m' if anim else ''), 'png': png, 'anim': anim}
                    print('   ✅ %s · %s%s' % (k, c.get('nombre') or c['id'], ' · %s, %d KB' % ('animada' if anim.endswith('.webp') else 'con lo suyo puesto', os.path.getsize(anim) // 1024) if anim else ''))
                except Exception as e:                   # noqa: BLE001 — una que falla no frena a las demás
                    print('   ⚠️ %s: %s' % (k, str(e)[:110]))
            pag.close()
            for p in (cine, horno):
                if p:
                    p.close()
        nav.close()
    return out, faltan


def subir(hechas):
    """Sube `<clave>/crew.webp` con su chica y, si se mueve o lleva algo puesto, `<clave>/crew-m.webp`. Devuelve `{clave: {crew, sello}}` de las que
    subieron enteras: el objeto no se entera de una a medias y /card sigue con la de antes."""
    import con_marco as CM
    import subir_cartas as SC
    s, ok = SC.sesion(), {}
    for k, x in hechas.items():
        r = SC.subir(s, x['png'], k + '/crew.webp')
        if r[0] and x['anim']:
            r = (CM.subir_animada if x['anim'].endswith('.webp') else SC.subir)(s, x['anim'], k + '/crew-m.webp')
        if r[0]:
            ok[k] = {'crew': x['crew'], 'sello': x['sello']}
        else:
            print('   ⚠️ %s no subió: %s' % (k, r[1]))
    return ok


def avisar(crews):
    """Le dice al objeto qué imágenes hay (`redibujoListo()` de bot/avisos.js → `crewImagenes()` de bot/crews.js)."""
    import requests
    import fotos as F
    import clave_ciclo as CC
    from alertar import WORKER
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        return False
    r = requests.post(WORKER + '/avisos/redibujo-listo', headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'},
                      data=json.dumps({'quienes': [], 'crews': crews}, ensure_ascii=False).encode('utf-8'), timeout=25)
    return r.status_code == 200


def correr(quienes=None, simulacro=False):
    """`quienes`: nombres, o `None` para todas. Devuelve 0 si no hubo nada mal."""
    from comun.claves import clave
    try:
        pub = crews_publicas()
    except (OSError, ValueError) as e:                   # sin red o una página de error: quedan las imágenes de antes
        print('   ⚠️ no pude leer las crews (%s): quedan las imágenes que hay' % str(e)[:80])
        return 1
    todo = pendientes(pub, None if quienes is None else {clave(q) for q in quienes})
    if not todo:
        print('   🃏 nadie muestra la tarjeta de su crew')
        return 0
    print('   🃏 %d persona(s) de %d crew(s) muestran la tarjeta de su crew' % (sum(len(ks) for _, ks in todo), len(todo)))
    if not simulacro:
        # las mismas dos cosas que prepara el ciclo antes de dibujar: las caras de R2 y quién ocultó la suya
        import requests
        import fotos as F
        import pipeline
        pipeline.bajar_las_caras()
        if not pipeline._CARAS_COMPLETAS[0]:
            print('   ⚠️ faltan caras del espejo: no saco ninguna, alguien quedaría con la silueta')
            return 1
        s = requests.Session()
        s.headers['Authorization'] = 'Bearer ' + F.env('CLOUDFLARE_API_TOKEN')
        F.ocultas(s)
    import navegador
    from crews_vivas import nombres_por_clave
    navegador.hace_falta()                               # Chromium, sólo si hay algo que sacar
    hechas, faltan = sacar(todo, nombres_por_clave())
    print('   🃏 %d nueva(s)%s' % (len(hechas), ' · %d para la próxima corrida' % faltan if faltan else ''))
    if simulacro or not hechas:
        return 0
    ok = subir(hechas)
    if ok and not avisar(ok):
        print('   ⚠️ el objeto no se enteró: la próxima corrida las vuelve a sacar')
        return 1
    return 0 if len(ok) == len(hechas) else 1


def _self_check():
    mal = 0

    def ok(c, t):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('✅' if c else '🔴', t))

    print('\n══ LA IMAGEN DE LA TARJETA DE CREW ══\n')
    A, B = 'data:image/webp;base64,AAAA', 'data:image/webp;base64,BBBB'
    svg = '<svg><clipPath id="cc%sf"/><g id="cc%ss"/><image href="%s"/><i style="animation:cc%sgiro"/><b>%s</b></svg>'
    una, otra = svg % ('r1', 'r1', A, 'r1', '7'), svg % ('r9b', 'r9b', A, 'r9b', '7')
    c1 = {'ana': A, 'beto': B}
    ok(limpio(una, c1) == limpio(otra, c1) and A not in limpio(una, c1), 'dos cargas de la misma tarjeta dan lo mismo, y sin la foto adentro')
    s = sello_de('p', una, c1, 'ana', 'der')
    ok(re.match(r'^[0-9a-f]{10}$', s) and s == sello_de('p', otra, c1, 'ana', ''), 'el sello: 10 letras, y no cambia solo')
    ok(sello_de('p', una, c1, 'ana', 'izq') == s + 'i', 'con los estilos a la izquierda termina en «i»')
    ajeno = sello_de('p', svg % ('r1', 'r1', A, 'r1', '8'), c1, 'ana', '')
    ok(ajeno[:5] == s[:5] and ajeno != s, 'lo de los demás mueve sólo la segunda mitad')
    ok(sello_de('q', una, c1, 'ana', '')[:5] != s[:5] and sello_de('p', una, {'ana': B, 'beto': B}, 'ana', '')[:5] != s[:5],
       'lo suyo (el diseño, sus números, su foto) mueve la primera')
    H = 3600 * 1000
    ok(hace_falta(s, '', 0, 0) and not hace_falta(s, s, 0, 99 * H) and not hace_falta(s, s + 'm', 0, 99 * H), 'sin imagen, se saca; igual, no')
    ok(not hace_falta(ajeno, s, 0, (RESTO_H - 1) * H) and hace_falta(ajeno, s, 0, RESTO_H * H), 'lo de los demás espera %d horas' % RESTO_H)
    ok(hace_falta(s + 'i', s, 0, 0) and hace_falta('0' * 10, s, 0, 0), 'si cambió lo suyo o el lado, no espera')
    pub = {'crews': [{'id': 'A', 'carta': {'v': 1}, 'gente': [['ana', 'lider', 1], ['beto', 'miembro', 1, 9], ['cira', 'miembro', 1]], 'ed': ['ana', 'beto', 'nadie']},
                     {'id': 'B', 'gente': [['dino', 'lider', 1]], 'ed': ['dino']}]}
    ok([(c['id'], ks) for c, ks in pendientes(pub)] == [('A', ['ana'])] and pendientes(pub, {'cira'}) == [],
       'sólo quien la eligió, está verificado y es de una crew con la tarjeta a la vista')
    # 🔗 el formato del sello es un contrato con el objeto y con /card: si uno lo cambia solo, la imagen nunca se usa
    for f, txt in (('crews.js', '/^[0-9a-f]{10}i?m?$/'), ('worker.js', '/^[0-9a-f]{10}i?m?$/')):
        with open(os.path.join(SCR, f), encoding='utf-8') as h:
            ok(txt in h.read(), '%s acepta este sello' % f)
    print('\n   %s' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return 1 if mal else 0


def main():
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    if '--auto' in sys.argv:
        return _self_check()
    q = None
    if '--quienes' in sys.argv:
        from redibujo import nombres
        q = nombres(sys.argv[sys.argv.index('--quienes') + 1])
    return correr(q, '--simulacro' in sys.argv)


if __name__ == '__main__':
    sys.exit(main())
