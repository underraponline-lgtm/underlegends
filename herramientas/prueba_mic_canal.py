# -*- coding: utf-8 -*-
"""🎙️ EL CANAL «PRUEBA TU MIC» DE DRA (22/12/2026), para grabador/prueba_mic.js.

    python herramientas/prueba_mic_canal.py             qué haría, sin tocar nada (sólo lee)
    python herramientas/prueba_mic_canal.py --aplicar   lo crea; si ya hay uno, no hace nada

Una llamada de voz normal (no un escenario) en «CYPHERS Y ENTRENAMIENTO», debajo de «cypher general». Nace CON CANDADO: la
ven todos y no entra nadie hasta que ULAYA lo abre, media hora antes de cada evento (`candado()` en grabador/prueba_mic.js).
Adentro sólo se habla: ni cámara, ni pantalla, ni escribir, ni comandos, ni juegos, ni sonidos (Dlx, 22/12/2026). Tope de `TOPE`
personas; ULAYA entra igual con el canal lleno. El grabador lo encuentra por el nombre: se le puede cambiar la decoración,
pero tiene que seguir diciendo «PRUEBA TU MIC». ⚠️ No borra ni cambia nada de lo que ya está.
"""
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [SCR, os.path.join(os.path.dirname(SCR), 'bot')]
from cyphers_area import API, CONECTAR, ESCRIBIR, G, HABLAR, HISTORIAL, VER, _n, _sesion  # noqa: E402

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

NOMBRE = '〘🎤〙prueba tu mic'
TOPE = 2        # ULAYA y quien prueba: el bot tambien ocupa un lugar (Dlx, 22/12/2026: «solo 1 persona»)
ULAYA = '1550026808404217926'
VAD = 1 << 25            # hablar sin tener que pulsar una tecla
#: lo que no se puede ahí adentro. Discord junta la cámara y la pantalla en un solo permiso (9)
NO = sum(1 << b for b in (
    9,                   # cámara y transmitir pantalla
    8,                   # voz prioritaria
    12, 35, 36, 38,      # mensajes leídos en voz alta, e hilos: crearlos y escribir en ellos
    6, 14, 15, 17, 18, 37, 46, 49,      # reacciones, links, archivos, @everyone, emojis y stickers de afuera, notas de voz, encuestas
    31, 50, 39,          # comandos de bots, apps de afuera y juegos (Actividades)
    42, 45,              # panel de sonidos
    48,                  # el estado debajo del nombre: lo pone ULAYA
))
#: ULAYA, con lo suyo en este canal: así sigue andando el día que se le saque el Administrador. 28 y 4: mover el candado
SUYO = VER | CONECTAR | HABLAR | VAD | ESCRIBIR | HISTORIAL | 1 << 14 | 1 << 13 | 1 << 28 | 1 << 4 | 1 << 48


def main(argv):
    s = _sesion()
    r = s.get('%s/guilds/%s/channels' % (API, G), timeout=30)
    r.raise_for_status()
    cs = r.json()
    ya = next((c for c in cs if c['type'] == 2 and 'pruebatumic' in _n(c['name'])), None)
    if ya:
        print('✅ ya está: «%s» (%s)' % (ya['name'], ya['id']))
        return 0
    cat = next((c for c in cs if c['type'] == 4 and 'cyphersyentrenamiento' in _n(c['name'])), None)
    if not cat:
        sys.exit('🔴 no encuentro la categoría «CYPHERS Y ENTRENAMIENTO»')
    general = next((c for c in cs if c['type'] == 2 and c.get('parent_id') == cat['id'] and 'cyphergeneral' in _n(c['name'])), None)
    cuerpo = {'name': NOMBRE, 'type': 2, 'parent_id': cat['id'], 'user_limit': TOPE, 'bitrate': 64000,
              'permission_overwrites': [{'id': G, 'type': 0, 'allow': str(VER | HABLAR | VAD | HISTORIAL),
                                         'deny': str(CONECTAR | ESCRIBIR | NO)},
                                        {'id': ULAYA, 'type': 1, 'allow': str(SUYO), 'deny': '0'}]}
    if general:
        cuerpo['position'] = general['position']         # la misma: a igual posición, el más nuevo va debajo
    print('%s en «%s»%s' % ('creo' if '--aplicar' in argv else 'crearía', cat['name'], ', debajo de «%s»' % general['name'] if general else ''))
    print(json.dumps(cuerpo, ensure_ascii=False, indent=1))
    if '--aplicar' not in argv:
        print('\n(sin --aplicar no toco nada)')
        return 0
    r = s.post('%s/guilds/%s/channels' % (API, G), data=json.dumps(cuerpo), timeout=30,
               headers={'X-Audit-Log-Reason': 'Prueba de micro antes de los eventos (Dlx, 22/12/2026)'})
    if r.status_code >= 300:
        sys.exit('🔴 Discord dijo %s: %s' % (r.status_code, r.text[:200]))
    print('✅ creado: %s' % r.json()['id'])
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
