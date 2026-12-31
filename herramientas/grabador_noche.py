# -*- coding: utf-8 -*-
"""🌙 LAS MEJORAS DEL GRABADOR SE SUBEN SOLAS A LA MADRUGADA (Dlx, 19/12/2026: «que todas las mejoras del Railway las pongamos en la
madrugada… sin que la computadora esté prendida»).

    python herramientas/grabador_noche.py --guardar "mensaje"   desde la PC: lo que cambió en grabador/ queda esperando
    python herramientas/grabador_noche.py --ver                 qué hay esperando y si ahora se podría subir
    python herramientas/grabador_noche.py --subir               lo corre GitHub (.github/workflows/grabador_noche.yml)
    python herramientas/grabador_noche.py --auto                el self-check, sin red (CI)

Railway reinicia el grabador con cada cambio de grabador/ en `main`, y un reinicio corta la grabación del evento que esté en
vivo (25/11/2026: se perdió «Nocturna Style» de DDS mientras se mezclaba). Por eso:
  · los cambios se guardan en la rama `grabador-espera` (GitHub), nunca directo en main
  · el workflow prueba a las 5:30, 6:30, 7:30 y 8:30 AM ET. Sube sólo si está TODO quieto (`quieto()`): ningún evento en vivo,
    ULAYA afuera de todas las llamadas y la última grabación salida hace `REPOSO_MIN` minutos o más (la mezcla tarda ~20)
  · antes corre las pruebas del grabador: si fallan, no sube nada y el trabajo queda en rojo
  · si no hay nada esperando, no hace nada. Si ninguna hora sirvió, prueba de nuevo a la noche siguiente
⚠️ Ante la duda, no sube: si Discord o el Worker no contestan, se toma como que hay alguien.
"""
import os
import subprocess
import sys
import tempfile
import time

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'bot')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

RAMA = 'grabador-espera'
CARPETA = 'grabador'
REPOSO_MIN = 30
#: ⏳ cuánto vale la lista de lo que está en vivo. El vigía del Worker duerme de 3 a 11 AM ET: lo que estaba prendido a las 2:56 queda
#: escrito toda la madrugada, y con un evento de noche ninguna hora servía (26/12/2026: cuatro «hay un evento en vivo» de 5:52 a
#: 8:53 AM por uno de Snake Rap). Pasado esto decide sólo si ULAYA está en una llamada, que se le pregunta a Discord en el momento
LISTA_VALE_MIN = 270
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
API = 'https://discord.com/api/v10'
QUIEN = ['-c', 'user.name=underraponline-lgtm', '-c', 'user.email=underraponline-lgtm@users.noreply.github.com']
PRUEBAS = ('jurado_prueba.js', 'mencion_prueba.js', 'oyentes_prueba.js', 'ligas_prueba.js', 'voces_prueba.js',
           'prueba_mic_prueba.js', 'beat_colado_prueba.js', 'guardia_prueba.js',
           'cypher_prueba.js', 'oido_prueba.js', 'no_entro_prueba.js', 'check_insc_prueba.js', 'a_salvo_prueba.js')


def git(*a, env=None, ok=False):
    r = subprocess.run(['git', '-C', BASE, *a], capture_output=True, text=True, encoding='utf-8', env=env)
    if r.returncode and not ok:
        raise RuntimeError('git %s: %s' % (a[0], (r.stderr or r.stdout).strip()[:300]))
    return r.stdout.strip() if not r.returncode else None


def decidir(vivos, en_llamada, min_desde_la_ultima):
    """'' si se puede subir, o por qué no. None en cualquiera = no se supo, y no se sube. Pura."""
    if vivos is None or en_llamada is None:
        return 'no se pudo saber si hay algo en vivo'
    if vivos:
        return 'hay un evento en vivo'
    if en_llamada:
        return 'ULAYA está en una llamada'
    if min_desde_la_ultima is not None and min_desde_la_ultima < REPOSO_MIN:
        return 'salió de una llamada hace %d min (puede estar mezclando)' % min_desde_la_ultima
    return ''


def en_vivo(llamada, ahora):
    """Cuántos servidores hay en vivo según el vigía, o 0 si su lista ya venció (`LISTA_VALE_MIN`). Pura."""
    vivos = len((llamada or {}).get('vivos') or [])
    visto = (llamada or {}).get('mirado') or 0
    return 0 if vivos and visto and ahora - visto / 1000 > LISTA_VALE_MIN * 60 else vivos


def pedir(traer, sirve=(200,), veces=4, esperar=time.sleep):
    """La respuesta de `traer()` cuando su código sirve. Un tropiezo (red caída, 5xx, 429) se reintenta; lo demás se corta ahí.
    31/12/2026: son 33 servidores por foto y uno solo que fallara una vez perdía la madrugada entera, sin decir cuál fue."""
    for i in range(veces):
        try:
            r = traer()
            if r.status_code in sirve:
                return r
            fallo, pausa = 'contestó %s' % r.status_code, 2 * (i + 1)
            if r.status_code == 429:
                pausa = float(r.json().get('retry_after', 1)) + .3
            elif r.status_code < 500:
                break
        except Exception as e:                           # noqa: BLE001
            fallo, pausa = type(e).__name__, 2 * (i + 1)
        if i < veces - 1:
            esperar(pausa)
    raise RuntimeError(fallo)


def quieto():
    import requests
    import fotos as F
    s = requests.Session()
    s.headers['Authorization'] = 'Bot ' + F.env('DISCORD_TOKEN')
    try:
        vivos = en_vivo(pedir(lambda: requests.get(WORKER + '/avisos/estado', timeout=30)).json()['llamada'], time.time())
    except Exception as e:                               # noqa: BLE001
        print('🌙 el Worker no dijo qué hay en vivo: %s %s' % (type(e).__name__, e))
        vivos = None
    en = 0
    try:
        for g in pedir(lambda: s.get(API + '/users/@me/guilds', timeout=30)).json():
            r = pedir(lambda: s.get('%s/guilds/%s/voice-states/@me' % (API, g['id']), timeout=30), (200, 404))
            if r.status_code == 200 and r.json().get('channel_id'):
                en += 1
    except Exception as e:                               # noqa: BLE001
        print('🌙 Discord no dijo si ULAYA está en una llamada: %s %s' % (type(e).__name__, e))
        en = None
    return vivos, en


def esperando():
    """Los archivos de grabador/ que cambiarían, o [] si no hay rama."""
    git('fetch', '-q', 'origin', 'main')
    if git('fetch', '-q', 'origin', '+%s:refs/remotes/origin/%s' % (RAMA, RAMA), ok=True) is None:
        return []
    base = git('merge-base', 'origin/main', 'origin/' + RAMA)
    return [x for x in (git('diff', '--name-only', base, 'origin/' + RAMA, '--', CARPETA) or '').splitlines() if x]


def guardar(mensaje):
    """Lo que cambió en grabador/ de esta carpeta, como un commit más de la rama (sin tocar main ni el resto)."""
    git('fetch', '-q', 'origin', 'main')
    hay = git('fetch', '-q', 'origin', '+%s:refs/remotes/origin/%s' % (RAMA, RAMA), ok=True) is not None
    # 🧩 sólo la diferencia contra el main de acá: así no se pisa lo que otra sesión subió a grabador/
    dif = subprocess.run(['git', '-C', BASE, 'diff', '--binary', 'HEAD', '--', CARPETA], capture_output=True).stdout
    nuevos = [x for x in (git('ls-files', '--others', '--exclude-standard', '--', CARPETA) or '').splitlines() if x]
    if not dif and not nuevos:
        print('no hay nada cambiado en grabador/')
        return 1
    padre = 'origin/' + RAMA if hay else 'origin/main'
    d = tempfile.mkdtemp()
    env = dict(os.environ, GIT_INDEX_FILE=os.path.join(d, 'idx'))
    git('read-tree', padre, env=env)
    if dif:
        p = os.path.join(d, 'p.diff')
        open(p, 'wb').write(dif)
        git('apply', '--cached', '--3way', p, env=env)
    for f in nuevos:
        git('add', '--', f, env=env)
    arbol = git('write-tree', env=env)
    c = git(*QUIEN, 'commit-tree', arbol, '-p', git('rev-parse', padre), '-m', mensaje)
    git('push', '-q', 'origin', '%s:refs/heads/%s' % (c, RAMA))
    print('🌙 guardado en %s (%s): se sube solo a la madrugada' % (RAMA, c[:9]))
    return 0


def empujar(veces=4):
    """Sube `main`. Si alguien publicó en el medio, suma lo suyo y prueba de nuevo: la corrida tarda unos 8 minutos y el ciclo
    publica cada media hora (26/12/2026: un commit de la página en ese rato tiró la subida entera). Sin forzar nada nunca.
    `False` si lo que entró tocó grabador/: esa mezcla no la probó nadie."""
    for i in range(veces):
        if git('push', '-q', 'origin', 'main', ok=True) is not None:
            return True
        antes = git('rev-parse', 'origin/main')
        git('fetch', '-q', 'origin', 'main')
        if git('rev-parse', 'origin/main') == antes:     # no fue por eso: que se vea el error de verdad
            git('push', '-q', 'origin', 'main')
            return True
        if git('diff', '--name-only', antes, 'origin/main', '--', CARPETA):
            return False
        git(*QUIEN, 'merge', '--no-edit', '-q', 'origin/main')
    git('push', '-q', 'origin', 'main')
    return True


def subir():
    cambia = esperando()
    if not cambia:
        print('🌙 grabador: nada esperando')
        return 0
    por = decidir(*quieto(), None)
    if not por:
        time.sleep(90)                                   # dos fotos separadas: que no sea el hueco entre dos batallas
        por = decidir(*quieto(), None)
    if por:
        print('🌙 grabador: %d archivos esperando, hoy no a esta hora: %s' % (len(cambia), por))
        return 0
    git('checkout', '-q', '-B', 'main', 'origin/main')
    git(*QUIEN, 'merge', '--no-ff', '-q', '-m', 'Grabador: las mejoras que esperaban la madrugada', 'origin/' + RAMA)
    for p in PRUEBAS:
        if os.path.exists(os.path.join(BASE, CARPETA, p)):
            r = subprocess.run(['node', os.path.join(CARPETA, p)], cwd=BASE, capture_output=True, text=True, encoding='utf-8')
            if r.returncode:
                print('🔴 grabador: %s falla, no se sube' % p)
                print('\n'.join((r.stdout + r.stderr).splitlines()[-12:]))
                return 1
    por = decidir(*quieto(), None)                       # la última mirada, pegada al push
    if por:
        print('🌙 grabador: se prendió algo mientras probaba: %s' % por)
        return 0
    if not empujar():
        print('🌙 grabador: main cambió en grabador/ mientras probaba: lo probado ya no es lo que subiría. Sigue esperando')
        return 0
    git('push', '-q', 'origin', '--delete', RAMA, ok=True)
    print('🌙 grabador: %d archivos subidos, Railway lo reinicia ahora' % len(cambia))
    return 0


def _self_check():
    mal = []
    ok = lambda c, t: None if c else mal.append(t)
    ok(decidir(0, 0, None) == '' and decidir(0, 0, 45) == '', 'todo quieto: sube')
    ok('vivo' in decidir(1, 0, None) and 'llamada' in decidir(0, 1, None), 'con un evento o con ULAYA adentro, no')
    ok('mezclando' in decidir(0, 0, 10), 'recién salida de una llamada, no')
    ok(decidir(None, 0, None) and decidir(0, None, None), 'si no se sabe, no')
    t = 1798271773
    lista = {'vivos': ['SR'], 'mirado': t * 1000}
    ok(en_vivo(lista, t + 3 * 3600) == 1, 'en vivo hace 3 h: todavía cuenta')
    ok(en_vivo(lista, t + 5 * 3600) == 0, 'la lista congelada de las 2:56 no cuenta a las 7:56')
    ok(en_vivo({'vivos': ['SR']}, t) == 1 and en_vivo({'vivos': [], 'mirado': 1}, t) == 0, 'sin la hora, se le cree')

    class R:                                             # una respuesta de mentira
        def __init__(self, c): self.status_code = c
        def json(self): return {'retry_after': 0}

    def prueba(codigos):
        cola, usados = list(codigos), []

        def traer():
            c = cola.pop(0)
            usados.append(c)
            if c == 0:
                raise OSError('sin red')
            return R(c)
        try:
            return pedir(traer, (200, 404), esperar=lambda _: None).status_code, len(usados)
        except RuntimeError as e:
            return str(e), len(usados)
    ok(prueba([503, 0, 429, 404]) == (404, 4), 'un tropiezo pasajero se reintenta')
    ok(prueba([502] * 4) == ('contestó 502', 4), 'si no se recupera, no se sube y dice por qué')
    ok(prueba([401, 200]) == ('contestó 401', 1), 'sin permiso no se insiste')
    print('  🔴 grabador de madrugada: ' + ', '.join(mal) if mal else '  ✅ grabador de madrugada: todo bien')
    return 1 if mal else 0


def main(a):
    if '--auto' in a:
        return _self_check()
    if '--guardar' in a:
        return guardar(a[a.index('--guardar') + 1])
    if '--subir' in a:
        return subir()
    x = esperando()
    print('esperando: %s' % (', '.join(x) or 'nada'))
    print('ahora: %s' % (decidir(*quieto(), None) or 'se podría subir'))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
