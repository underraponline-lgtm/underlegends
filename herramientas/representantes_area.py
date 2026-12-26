# -*- coding: utf-8 -*-
"""🏳️ LA CATEGORÍA DE LOS REPRESENTANTES DE CADA SERVIDOR, EN DRA (26/12/2026).

    python herramientas/representantes_area.py                    qué haría, sin tocar nada
    python herramientas/representantes_area.py --aplicar          la crea CERRADA: sólo la ve la Directiva
    python herramientas/representantes_area.py --aplicar --abrir  además la ven los del rol 「🏳️」Representante

Dlx, 26/12/2026: *«si puedes haz una categoría de eso con todos los canales necesarios»* y *«necesito a los
representantes»*: es para quien habla por su servidor, sea o no el dueño. El rol ya existía.
Se puede correr de nuevo: lo que ya está, no se repite. ⚠️ No borra nada ni le da o le saca un rol a nadie.
"""
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCR)
import nuevos_area as NA  # noqa: E402

G, DIRECTIVA, REP = NA.G, NA.DIRECTIVA, '1483943208882016398'
CATEGORIA = '🏳️ ╣ REPRESENTANTES ════════'
HILOS = (1 << 38) | (1 << 34)      # escribir en hilos y abrirlos: sin esto nadie contesta en el foro
EQUIPO = NA.EQUIPO | HILOS
#: (nombre, tipo, sólo leer, qué es)
CANALES = (
    ('╏📌╏empieza-aqui', 0, True, 'Qué es este espacio y cómo funciona.'),
    ('╏💬╏chat-representantes', 0, False, 'Para hablar entre los que llevan cada servidor.'),
    ('╏📅╏fechas', 0, False, 'Qué día y a qué hora compite cada servidor, para no chocar.'),
    ('╏💡╏propuestas', 15, False, 'Un tema por idea, problema o duda del bot. Ponle su etiqueta para encontrarlo después.'),
    ('🔊 Reunión representantes', 2, False, None),
)
ETIQUETAS = (('Idea', '💡'), ('Problema', '🐛'), ('Duda del bot', '🛠️'), ('Hecho', '✅'))


def permisos(leer, abrir):
    si = (NA.VER | NA.HISTORIAL) if leer else EQUIPO
    no = (NA.ESCRIBIR | HILOS) if leer else 0
    return [{'id': G, 'type': 0, 'allow': '0', 'deny': str(NA.VER)}] + [
        {'id': r, 'type': 0, 'allow': str(si), 'deny': str(no)} for r in ((DIRECTIVA, REP) if abrir else (DIRECTIVA,))]


def main(argv):
    aplicar, abrir = '--aplicar' in argv, '--abrir' in argv
    s = NA._sesion()

    def pedir(que, metodo, ruta, d):
        print(('  ✅ ' if aplicar else '  · ') + que)
        if not aplicar:
            return {'id': '(nueva)'}
        r = s.request(metodo, NA.API + ruta, data=json.dumps(d), timeout=30)
        if r.status_code >= 300:
            sys.exit('  🔴 Discord dijo %s: %s' % (r.status_code, r.text[:300]))
        return r.json() if r.text else {}

    canales = s.get('%s/guilds/%s/channels' % (NA.API, G), timeout=30).json()
    cat = next((c for c in canales if c['type'] == 4 and NA._n(c['name']) == 'representantes'), None)
    central = next((c for c in canales if c['type'] == 4 and NA._n(c['name']).endswith('central')), {})
    ya = {(c['type'], NA._n(c['name'])): c for c in canales if cat and c.get('parent_id') == cat['id']}
    if not cat:
        cat = pedir('la categoría «%s»%s' % (CATEGORIA, '' if abrir else ' (cerrada)'), 'POST', '/guilds/%s/channels' % G, {
            'name': CATEGORIA, 'type': 4, 'permission_overwrites': permisos(False, abrir), 'position': central.get('position', 0) + 1})
    elif abrir:
        pedir('la categoría se abre a los representantes', 'PATCH', '/channels/' + cat['id'], {'permission_overwrites': permisos(False, True)})
    for nombre, tipo, leer, que in CANALES:
        c = ya.get((tipo, NA._n(nombre)))
        if c:
            if abrir:
                pedir('«%s» se abre' % nombre, 'PATCH', '/channels/' + c['id'], {'permission_overwrites': permisos(leer, True)})
            continue
        d = {'name': nombre, 'type': tipo, 'parent_id': cat['id'], 'permission_overwrites': permisos(leer, abrir)}
        if que:
            d['topic'] = que
        if tipo == 15:
            d['available_tags'] = [{'name': n, 'emoji_name': e, 'moderated': n == 'Hecho'} for n, e in ETIQUETAS]
        pedir('el canal «%s»' % nombre, 'POST', '/guilds/%s/channels' % G, d)
    if not aplicar:
        print('\n(sin --aplicar no toco nada)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
