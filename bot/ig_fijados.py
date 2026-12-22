# -*- coding: utf-8 -*-
"""📌 Publica en Instagram los posts para fijar de `datos/ig_fijados.json` (Dlx, 06/12/2026: «que los publique»).

Usa el carrusel del motor (`m/instagram_calendario.carrusel`, el mismo de «La semana en la Liga») y su token. Cada post
sale UNA vez: lo publicado queda en el estado del calendario en R2 (motor/ig_calendario.json, `fijados`), así volver a
correrlo no lo repite. Fijarlo en el perfil se hace a mano en la app (la API no deja).

⏰ `cuando` (22/12/2026, Dlx: «dale» al carrusel del dragón a las 5:30 PM): "AAAA-MM-DD HH:MM", hora ET. No sale antes, y si
pasaron más de `VENTANA_H` horas tampoco: un post para la tarde no aparece de madrugada. El que no lo trae sale sólo a mano.
🔒 El intento se anota ANTES de publicar (`fijados_intento`): si se corta justo después de publicar, no sale dos veces.

Lo corren `.github/workflows/instagram.yml` con que=fijados (a mano) y shorts.yml cada media hora con --turno (sólo los que
tienen hora). El registro es público: sólo cuentas.

Uso: python bot/ig_fijados.py           publica lo que falte
     python bot/ig_fijados.py --turno   sólo los que tienen hora, si ya es
     python bot/ig_fijados.py --ver     qué publicaría, sin publicar
     python bot/ig_fijados.py --auto    self-check"""
import datetime as dt, json, os, sys, zoneinfo

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MOTOR = os.environ.get('MOTOR_DIR') or os.path.join(BASE, 'm')
sys.path.insert(0, MOTOR)
ET = zoneinfo.ZoneInfo('America/New_York')
VENTANA_H = 5


def tocan(posts, E, ahora, turno):
    """Los que salen ahora: ni publicados ni a medio publicar, y con su hora cumplida (`turno`: sólo los que tienen hora)."""
    ya = set(E.get('fijados') or []) | set(E.get('fijados_intento') or [])
    out = []
    for p in posts:
        if p['id'] in ya or (turno and not p.get('cuando')):
            continue
        if p.get('cuando'):
            t = dt.datetime.strptime(p['cuando'], '%Y-%m-%d %H:%M').replace(tzinfo=ET)
            if not t <= ahora < t + dt.timedelta(hours=VENTANA_H):
                continue
        out.append(p)
    return out


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    posts = json.load(open(os.path.join(BASE, 'datos', 'ig_fijados.json'), encoding='utf-8'))['posts']
    ahora, turno = dt.datetime.now(ET), '--turno' in sys.argv
    if turno and not tocan(posts, {}, ahora, True):      # lo de casi siempre: ni una pregunta a R2
        return
    import instagram_calendario as C
    import shorts_instagram as SI
    SC, clave, E = C._estado()
    hechos, medio = E.setdefault('fijados', []), E.setdefault('fijados_intento', [])
    van = tocan(posts, E, ahora, turno)
    if '--ver' in sys.argv:
        print('fijados: %d para ahora, %d ya publicados, %d a medias' % (
            len(van), sum(p['id'] in hechos for p in posts), len(set(medio) - set(hechos))))
        return
    if not van:
        if not turno:
            print('fijados: nada para ahora')
        return
    tok = SI._token()
    n = 0
    for p in van:
        medio.append(p['id'])
        C._guardar(SC, clave, E)
        try:
            C.carrusel(p['imagenes'], p['texto'], tok)
        except SystemExit as e:                          # Instagram dijo que no: no salió, se puede volver a probar
            medio.remove(p['id'])
            C._guardar(SC, clave, E)
            print('fijados: uno no salió (%s)' % str(e).split(':')[0][:80])
            break
        medio.remove(p['id'])
        hechos.append(p['id'])
        C._guardar(SC, clave, E)       # después de cada uno: si el siguiente falla, éste no se repite
        n += 1
    print('fijados: %d publicado%s, %d ya estaban' % (n, '' if n == 1 else 's', len(hechos) - n))


def auto():
    h = lambda x: dt.datetime.strptime(x, '%Y-%m-%d %H:%M').replace(tzinfo=ET)
    P = [{'id': 'a'}, {'id': 'b', 'cuando': '2026-12-22 17:20'}]
    ids = lambda E, t, turno: [p['id'] for p in tocan(P, E, h(t), turno)]
    casos = [(ids({}, '2026-12-22 17:19', True), []), (ids({}, '2026-12-22 17:22', True), ['b']),
             (ids({'fijados': ['b']}, '2026-12-22 17:52', True), []),
             (ids({'fijados_intento': ['b']}, '2026-12-22 17:52', True), []),
             (ids({}, '2026-12-23 03:00', True), []), (ids({}, '2026-12-22 12:00', False), ['a'])]
    mal = [i for i, (x, y) in enumerate(casos) if x != y]
    for p in json.load(open(os.path.join(BASE, 'datos', 'ig_fijados.json'), encoding='utf-8'))['posts']:
        if p.get('cuando'):
            h(p['cuando'])
        if not 1 <= len(p['imagenes']) <= 10 or len(p['texto']) > 2200:
            mal.append(p['id'])
    print('ig_fijados: %s' % ('MAL %s' % mal if mal else 'ok (%d)' % len(casos)))
    return 1 if mal else 0


if __name__ == '__main__':
    sys.exit(auto() if '--auto' in sys.argv else main())
