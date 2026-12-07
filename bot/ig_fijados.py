# -*- coding: utf-8 -*-
"""📌 Publica en Instagram los posts para fijar de `datos/ig_fijados.json` (Dlx, 06/12/2026: «que los publique»).

Usa el carrusel del motor (`m/instagram_calendario.carrusel`, el mismo de «La semana en la Liga») y su token. Cada post
sale UNA vez: lo publicado queda en el estado del calendario en R2 (motor/ig_calendario.json, `fijados`), así volver a
correrlo no lo repite. Fijarlo en el perfil se hace a mano en la app (la API no deja).

Lo corre `.github/workflows/instagram.yml` con que=fijados. El registro es público: sólo cuentas.

Uso: python bot/ig_fijados.py           publica lo que falte
     python bot/ig_fijados.py --ver     qué publicaría, sin publicar"""
import json, os, sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MOTOR = os.environ.get('MOTOR_DIR') or os.path.join(BASE, 'm')
sys.path.insert(0, MOTOR)


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    posts = json.load(open(os.path.join(BASE, 'datos', 'ig_fijados.json'), encoding='utf-8'))['posts']
    import instagram_calendario as C
    import shorts_instagram as SI
    SC, clave, E = C._estado()
    hechos = E.setdefault('fijados', [])
    faltan = [p for p in posts if p['id'] not in hechos]
    if '--ver' in sys.argv:
        print('fijados: %d por publicar, %d ya publicados' % (len(faltan), len(posts) - len(faltan)))
        return
    tok = SI._token()
    n = 0
    for p in faltan:
        try:
            C.carrusel(p['imagenes'], p['texto'], tok)
        except SystemExit as e:
            print('fijados: uno no salió (%s)' % str(e).split(':')[0][:80])
            break
        hechos.append(p['id'])
        C._guardar(SC, clave, E)       # después de cada uno: si el siguiente falla, éste no se repite
        n += 1
    print('fijados: %d publicado%s, %d ya estaban' % (n, '' if n == 1 else 's', len(posts) - len(faltan)))


if __name__ == '__main__':
    main()
