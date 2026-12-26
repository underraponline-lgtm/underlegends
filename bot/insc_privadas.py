# -*- coding: utf-8 -*-
"""🔒 LO QUE CADA UNO ESCRIBIÓ AL INSCRIBIRSE NO VA AL REPO, QUE ES PÚBLICO (19/12/2026).

    python bot/insc_privadas.py --abrir    los textos, de R2 a los archivos de esta copia (no se commitean así)
    python bot/insc_privadas.py --cerrar   lo nuevo a R2, y los archivos sin los textos (lo llama bot/ci/guardar.sh)
    python bot/insc_privadas.py            cómo está esta copia: abierta o cerrada (no toca nada)
    python bot/insc_privadas.py --auto     el self-check, sin red

Dlx, 19/12/2026, a que el repo público tenía los textos de las inscripciones con usuario e ID: se sacan.

QUÉ SALE. De `datos/anuncios.json`, el mensaje (`texto`) y el usuario (`quien`) de cada inscripción; de
`datos/gente_eventos.json`, lo que escribió cada anotado (`t`). En el repo quedan la cuenta, el servidor, el canal, la hora y el
id del mensaje; y en `inscritos_hist.json`, como siempre, el nombre anotado (en limpio) y la bandera.

🔑 NINGÚN LECTOR CAMBIA. Son más de veinte —`decidir`, `llaves_a_entrada`, `gente_evento`, `decidir_rasgos`, `quien_es`,
`reportes`…— y leen el texto entero: cómo se separa una pareja, la nota entre paréntesis, la bandera, con qué mayúsculas va el
nombre a la llave. Guardar un resumen les cambiaría los resultados. Por eso los archivos se ABREN al empezar (`abrir()`: cada fila
recupera lo suyo por el id del mensaje), todo corre igual que antes, y se CIERRAN antes de commitear.

DÓNDE VIVEN. Un json en R2 con el nombre firmado con el token del bot (`motor/insc/<firma>.json`), como las transcripciones del
motor: r2.dev no lista y el nombre no se puede adivinar ni se imprime. ⚠️ Si se cambia el token del bot cambia el nombre: hay que
correr `--abrir` ANTES de cambiarlo y `--cerrar` después.

⚠️ SI R2 NO CONTESTA AL ABRIR, EL CICLO NO SIGUE (`abrir(estricto=True)`): sin los textos, «Rey de Fuego» dejaría de ser quien
es en las llaves de esa noche. Vuelve a probar en media hora. Y SI NO CONTESTA AL CERRAR, los dos archivos vuelven a como estaban
en el repo: lo de esta corrida se lee de nuevo en la próxima (está en Discord y 3 días en el objeto).
⚠️ DOS TRABAJOS A LA VEZ: `dibujar` puede terminar una hora después que `escuchar`. Al cerrar se une con lo que haya en R2: lo que
otro sumó se queda, y lo que esta corrida tenía y ya no tiene —rotó, o alguien pidió salir— se va.
⚠️ EN UNA PC los archivos se cierran solos al terminar el programa que los abrió: abiertos, un `git add` los publicaría.
"""
import atexit
import hashlib
import hmac
import io
import json
import os
import subprocess
import sys
import time

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE):
    if _p not in sys.path:
        sys.path.insert(0, _p)

ANUNCIOS, GENTE = 'anuncios.json', 'gente_eventos.json'
DATOS = os.path.join(BASE, 'datos')
#: qué mensajes había en R2 al abrir: con eso se sabe si una fila la sumó otro trabajo o la sacó éste
MARCA = os.path.join(BASE, '.cache', 'insc_abiertas.json')
VACIO = {'v': 1, 'insc': {}, 'gente': {}}


# ── los archivos ────────────────────────────────────────────────────────────────────────────────────────────────────
def _leer(p):
    """`(texto del archivo, datos)`, o `('', None)`."""
    try:
        with io.open(p, encoding='utf-8') as f:
            t = f.read()
        return t, json.loads(t)
    except (OSError, ValueError):
        return '', None


def _filas_gente(G):
    for g in (G or {}).values():
        for x in (g.get('ins') or []) if isinstance(g, dict) else ():
            yield x


def textos_de(A, G):
    """`{'v', 'insc': {mensaje: [texto, usuario]}, 'gente': {mensaje: texto}}` de lo que está abierto. Pura."""
    return {'v': 1,
            'insc': {str(x['msg_id']): [x['texto'], x.get('quien') or ''] for x in (A or {}).get('inscripciones') or []
                     if x.get('msg_id') and 'texto' in x},
            'gente': {str(x['id']): x['t'] for x in _filas_gente(G) if x.get('id') and 't' in x}}


def poner(A, G, T):
    """🔓 A cada fila cerrada, lo suyo. Cambia `A` y `G`; devuelve cuántas quedaron sin texto."""
    faltan = 0
    for i, x in enumerate((A or {}).get('inscripciones') or []):
        if 'texto' in x:
            continue
        v = T['insc'].get(str(x.get('msg_id')))
        if v is None:
            faltan += 1
            continue
        # en el orden de siempre (`anuncios.leer()`): servidor, canal, texto, quien, discord_id, msg_id, cuando
        y = {}
        for k, z in x.items():
            if k == 'discord_id':
                y['texto'], y['quien'] = v
            y[k] = z
        A['inscripciones'][i] = y
    for x in _filas_gente(G):
        if 't' in x:
            continue
        v = T['gente'].get(str(x.get('id')))
        if v is None:
            v = (T['insc'].get(str(x.get('id'))) or [None])[0]
        if v is None:
            faltan += 1
            continue
        # en el orden en que lo escribe `gente_evento` (por clave)
        y = dict(sorted(dict(x, t=v).items()))
        x.clear()
        x.update(y)
    return faltan


def sacar(A, G):
    """🔒 Las filas sin lo que escribió cada uno. Cambia `A` y `G`; devuelve cuántas cerró."""
    n = 0
    for x in (A or {}).get('inscripciones') or []:
        if x.get('msg_id') and 'texto' in x:
            x.pop('texto')
            x.pop('quien', None)
            n += 1
    for x in _filas_gente(G):
        if x.get('id') and 't' in x:
            x.pop('t')
            n += 1
    return n


def unir(hay, mias, al_abrir, filas):
    """Lo que tiene que quedar en R2. `hay`: lo que hay ahora; `mias`: lo de esta corrida; `al_abrir`: los mensajes que había al
    abrir; `filas`: los mensajes que esta corrida tiene, con texto o sin él. Lo que no es mío y no estaba al abrir lo sumó otro
    trabajo, y se queda. Pura."""
    out = {'v': 1}
    for k in ('insc', 'gente'):
        viejos, quedan = set(al_abrir.get(k) or ()), set(filas.get(k) or ())
        d = {m: t for m, t in (hay.get(k) or {}).items() if m in quedan or m not in viejos}
        d.update(mias.get(k) or {})
        out[k] = dict(sorted(d.items()))
    return out


# ── R2 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
class _R2:
    def __init__(self):
        import subir_cartas as SC
        self.s = SC.sesion()
        firma = hmac.new(SC.env('DISCORD_TOKEN').encode(), b'inscripciones', hashlib.sha256).hexdigest()[:40]
        self.url = '%s/objects/motor/insc/%s.json' % (SC.API, firma)

    def _pedir(self, metodo, **kw):
        for i in range(4):
            if i:
                time.sleep(3 * i)
            try:
                r = self.s.request(metodo, self.url, timeout=60, **kw)
            except Exception:                            # noqa: BLE001
                continue
            if r.status_code in (200, 404):
                return r
        return None

    def leer(self):
        """Lo guardado, `VACIO` si nunca se guardó nada, o `None` si R2 no contestó."""
        r = self._pedir('GET')
        if r is None:
            return None
        if r.status_code == 404:
            return json.loads(json.dumps(VACIO))
        try:
            d = r.json()
            return d if isinstance(d.get('insc'), dict) and isinstance(d.get('gente'), dict) else None
        except (ValueError, AttributeError):
            return None

    def guardar(self, d):
        r = self._pedir('PUT', data=json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode('utf-8'),
                        headers={'Content-Type': 'application/json; charset=utf-8'})
        return r is not None and r.status_code == 200


# ── abrir y cerrar ──────────────────────────────────────────────────────────────────────────────────────────────────
def _escribir(p, crudo, d):
    import bajas
    bajas._escribir(p, crudo, d)


def abrir(estricto=False, r2=None, datos=None, marca=None):
    """🔓 Los textos, a los archivos de esta copia. `True` si quedaron (o ya estaban) abiertos. Con `estricto`, si R2 no
    contesta se termina el programa."""
    datos, marca = datos or DATOS, marca or MARCA
    (ca, A), (cg, G) = _leer(os.path.join(datos, ANUNCIOS)), _leer(os.path.join(datos, GENTE))
    cerradas = [1 for x in (A or {}).get('inscripciones') or [] if 'texto' not in x] + [1 for x in _filas_gente(G) if 't' not in x]
    if not cerradas:
        return True
    try:
        T = (r2 or _R2()).leer()
    except BaseException:                                # noqa: BLE001  (subir_cartas.env() hace sys.exit)
        T = None
    if T is None:
        print('   🔒 no pude traer los textos de las inscripciones de R2')
        if estricto:
            sys.exit('sin los textos de las inscripciones no se leen las llaves: se vuelve a probar en la próxima corrida')
        return False
    faltan = poner(A, G, T)
    _escribir(os.path.join(datos, ANUNCIOS), ca, A)
    if G is not None:
        _escribir(os.path.join(datos, GENTE), cg, G)
    os.makedirs(os.path.dirname(marca), exist_ok=True)
    with io.open(marca, 'w', encoding='utf-8') as f:
        json.dump({'insc': sorted(T['insc']), 'gente': sorted(T['gente'])}, f)
    if faltan:
        print('   🔒 %d inscripción(es) sin su texto en R2' % faltan)
    # en la nube las cierra guardar.sh, con lo que la corrida haya sumado; en una PC, este mismo programa al terminar
    if datos == DATOS and not os.environ.get('GITHUB_ACTIONS'):
        atexit.register(cerrar)
    return True


def solo_lectura(datos=None):
    """👀 Para una herramienta que LEE las llaves y no escribe inscripciones (`comparar_lector`, `recalcular_t1`): al terminar,
    los archivos vuelven a como estaban y A R2 NO VA NADA. Se llama antes de `abrir()`.

    🔴 `abrir()` deja anotado `cerrar()` para el final, que vuelve a guardar en R2: con un árbol atrasado, `unir()` saca de R2
    los textos de las inscripciones que ese árbol todavía no tiene. `comparar_lector` lo evitaba desde el 22/12/2026 y
    `recalcular_t1 --leer` no: el 25/12 se llevó cuatro."""
    datos = datos or DATOS
    antes = {}
    for p in (os.path.join(datos, ANUNCIOS), os.path.join(datos, GENTE)):
        if os.path.exists(p):
            with io.open(p, 'rb') as f:
                antes[p] = f.read()

    def como_estaban(*_a, **_k):
        for p, b in antes.items():
            with io.open(p, 'wb') as f:
                f.write(b)
        return True
    globals()['cerrar'] = como_estaban
    return como_estaban


def _de_head(nombre):
    r = subprocess.run(['git', 'show', 'HEAD:datos/%s' % nombre], cwd=BASE, capture_output=True)
    return r.stdout if r.returncode == 0 else None


def cerrar(r2=None, datos=None, marca=None, de_head=_de_head):
    """🔒 Lo nuevo a R2 y los archivos sin los textos. `True` si quedaron cerrados."""
    datos, marca = datos or DATOS, marca or MARCA
    pa, pg = os.path.join(datos, ANUNCIOS), os.path.join(datos, GENTE)
    (ca, A), (cg, G) = _leer(pa), _leer(pg)
    mias = textos_de(A, G)
    if not mias['insc'] and not mias['gente']:
        return True
    _c, al_abrir = _leer(marca)
    al_abrir = al_abrir or {'insc': [], 'gente': []}
    filas = {'insc': {str(x.get('msg_id')) for x in (A or {}).get('inscripciones') or []},
             'gente': {str(x.get('id')) for x in _filas_gente(G)}}
    ok = False
    try:
        r2 = r2 or _R2()
        hay = r2.leer()
        if hay is not None:
            queda = unir(hay, mias, al_abrir, filas)
            ok = queda == hay or r2.guardar(queda)
    except BaseException as e:                           # noqa: BLE001
        print('   🔒 %s' % str(e)[:80])
    if ok:
        sacar(A, G)
        _escribir(pa, ca, A)
        if G is not None:
            _escribir(pg, cg, G)
        try:
            os.remove(marca)
        except OSError:
            pass
        print('   🔒 los textos de las inscripciones, en R2 (%d); en el repo, sin ellos' % (len(queda['insc'])))
        return True
    print('   ⚠️ no pude guardar los textos en R2: %s y %s quedan como estaban en el repo' % (ANUNCIOS, GENTE))
    for n, p in ((ANUNCIOS, pa), (GENTE, pg)):
        b = de_head(n)
        if b is not None:
            with io.open(p, 'wb') as f:
                f.write(b)
    return False


# ── el self-check ───────────────────────────────────────────────────────────────────────────────────────────────────
def _self_check():
    import copy
    import shutil
    import tempfile
    mal = [0]

    def ok(c, t):
        mal[0] += not c
        print('   %s %s' % ('✅' if c else '🔴', t))

    class R2:
        def __init__(self, d=None, anda=True):
            self.d, self.anda, self.n = copy.deepcopy(d or VACIO), anda, 0

        def leer(self):
            return copy.deepcopy(self.d) if self.anda else None

        def guardar(self, d):
            if self.anda:
                self.d, self.n = copy.deepcopy(d), self.n + 1
            return self.anda

    print('\n══ LOS TEXTOS DE LAS INSCRIPCIONES, FUERA DEL REPO ══\n')
    tmp = tempfile.mkdtemp()
    marca = os.path.join(tmp, 'c', 'marca.json')
    ins = lambda i, t: {'servidor': 'FFA', 'canal': 'c', 'texto': t, 'quien': 'u%s' % i, 'discord_id': '9%s' % i, 'msg_id': str(i), 'cuando': 'x'}   # noqa: E731
    A = {'cuando': 'x', 'anuncios': [{'t': 1}], 'inscripciones': [ins(1, 'Rey de Fuego 🇨🇱 (soy yo)'), ins(2, 'Ana 🇵🇪 + Bea 🇵🇪')]}
    G = {'9': {'ins': [{'c': 'x', 'cuenta': '91', 'es': 'Makma', 'id': '1', 't': 'Rey de Fuego 🇨🇱 (soy yo)'}, {'c': 'x', 'cuenta': '97', 'id': '7', 't': 'Una vieja'}]}, '8': {'an': '1'}}
    pa, pg = os.path.join(tmp, ANUNCIOS), os.path.join(tmp, GENTE)

    def escribir(a, g):
        with io.open(pa, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(a, f, ensure_ascii=False, indent=1)
        with io.open(pg, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(g, f, ensure_ascii=False, separators=(',', ':'))
    crudo = lambda: (io.open(pa, encoding='utf-8').read(), io.open(pg, encoding='utf-8').read())   # noqa: E731
    try:
        escribir(A, G)
        antes, r2 = crudo(), R2()
        ok(abrir(r2=r2, datos=tmp, marca=marca) and crudo() == antes, 'abrir lo que ya está abierto no toca nada')
        ok(cerrar(r2, tmp, marca), 'la primera vez: los textos del repo suben a R2')
        c = crudo()
        ok(not any(x in ''.join(c) for x in ('Rey de Fuego', 'Bea', 'Una vieja', '"u1"', '"texto"', '"quien"')), 'y en los archivos no queda ni el texto ni el usuario')
        ok(json.loads(c[0])['inscripciones'][0] == {'servidor': 'FFA', 'canal': 'c', 'discord_id': '91', 'msg_id': '1', 'cuando': 'x'}
           and json.loads(c[1])['9']['ins'][0] == {'id': '1', 'c': 'x', 'cuenta': '91', 'es': 'Makma'}, 'quedan la cuenta, el servidor, la hora y el mensaje')
        ok(abrir(r2=r2, datos=tmp, marca=marca) and crudo() == antes, 'y al abrir vuelven IGUALES, letra por letra: ningún lector nota la diferencia')
        n = r2.n
        ok(cerrar(r2, tmp, marca) and crudo() == c and r2.n == n, 'cerrar sin cambios no escribe en R2 y deja el archivo como en el repo')
        # otro trabajo sumó la 3 mientras éste tenía abierto; éste sumó la 4 y la 2 se fue (rotó o pidió salir)
        abrir(r2=r2, datos=tmp, marca=marca)
        r2.d['insc']['3'] = ['De otro trabajo', 'u3']
        a, g = json.loads(crudo()[0]), json.loads(crudo()[1])
        a['inscripciones'] = [ins(4, 'Nueva 🇦🇷'), a['inscripciones'][0]]
        escribir(a, g)
        cerrar(r2, tmp, marca)
        ok(set(r2.d['insc']) == {'1', '3', '4'} and r2.d['insc']['4'] == ['Nueva 🇦🇷', 'u4'], 'al unir: lo de otro trabajo queda, lo nuevo entra y lo que se sacó se va', )
        # R2 caído
        c = crudo()
        malo = R2(r2.d, anda=False)
        ok(not abrir(r2=malo, datos=tmp, marca=marca) and crudo() == c, 'con R2 caído no se abre, y no se rompe nada')
        try:
            abrir(estricto=True, r2=malo, datos=tmp, marca=marca)
            ok(False, 'el ciclo no sigue sin los textos')
        except SystemExit:
            ok(True, 'el ciclo no sigue sin los textos')
        abrir(r2=r2, datos=tmp, marca=marca)
        ok(not cerrar(malo, tmp, marca, de_head=lambda x: c[0 if x == ANUNCIOS else 1].encode('utf-8')) and crudo() == c,
           'y si R2 cae al cerrar, los archivos vuelven a como estaban en el repo: nunca se publican abiertos')
        # 👀 una herramienta que sólo lee, con un árbol atrasado: sus archivos vuelven a como estaban y R2 ni se toca
        c, n, de_verdad = crudo(), r2.n, globals()['cerrar']
        try:
            fin = solo_lectura(tmp)
            abrir(r2=r2, datos=tmp, marca=marca)
            ok(globals()['cerrar'] is fin and crudo() != c and fin() and crudo() == c and r2.n == n,
               'un recálculo o una comparación: abre los textos, los deja como estaban y no escribe en R2')
        finally:
            globals()['cerrar'] = de_verdad
        with io.open(os.path.join(BASE, 'bot', 'ci', 'guardar.sh'), encoding='utf-8') as f:
            sh = f.read()
        ok(0 < sh.find('bot/bajas.py --datos') < sh.find('bot/insc_privadas.py --cerrar') < sh.find('if ! hay_cambios; then'),
           'guardar.sh: primero las bajas, después se cierra, y recién ahí se mira qué cambió')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print('\n%s\n' % ('todo bien' if not mal[0] else '🔴 %d mal' % mal[0]))
    return 1 if mal[0] else 0


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:                                    # noqa: BLE001
        pass
    if '--auto' in sys.argv:
        return _self_check()
    if '--abrir' in sys.argv:
        r = abrir()
        atexit.unregister(cerrar)                        # a pedido: queda abierta hasta `--cerrar`
        return 0 if r else 1
    if '--cerrar' in sys.argv:
        return 0 if cerrar() else 1
    (_x, A), (_y, G) = _leer(os.path.join(DATOS, ANUNCIOS)), _leer(os.path.join(DATOS, GENTE))
    T = textos_de(A, G)
    print('🔒 cerrada: el repo no tiene textos' if not T['insc'] and not T['gente']
          else '🔓 abierta: %d inscripciones y %d anotados con su texto. `--cerrar` antes de commitear' % (len(T['insc']), len(T['gente'])))
    return 0


if __name__ == '__main__':
    sys.exit(main())
