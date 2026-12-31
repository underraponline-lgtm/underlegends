# -*- coding: utf-8 -*-
"""🕰️ LAS PRUEBAS DE SIEMPRE, CON EL RELOJ ADELANTADO (31/12/2026, la víspera de Año Nuevo).

Lo que depende del mes, de la semana o del año no falla hoy: falla el día que cambia. Esto corre los mismos comandos de
`.github/workflows/chequeos.yml` creyendo que ya es otro día, y cuenta cuáles se rompen.

    python herramientas/reloj_adelantado.py 2027-01-01T01:30Z            # esta noche: en UTC ya es enero, en ET todavía es 31
    python herramientas/reloj_adelantado.py 2027-01-04T17:30Z --solo mes  # sólo los comandos que dicen «mes»
    python herramientas/reloj_adelantado.py --proximo 0                  # 0, 1 y 2: la noche anterior al mes que viene, su día 1 y
                                                                         # su primer lunes (.github/workflows/reloj.yml, el 27)
    python herramientas/reloj_adelantado.py --auto

Lo que falla se vuelve a correr con la hora de verdad: si también falla, no es cosa de la fecha. No usa secretos ni publica: son
las pruebas de CI. Aun así, CÓRRELO EN UNA COPIA (`git worktree add`): alguna prueba escribe archivos al lado.
⚠️ Un rojo puede ser de la prueba y no del código (una fecha de ejemplo que quedó vieja): hay que leerlo.
"""
import concurrent.futures as cf
import datetime as dt
import os
import re
import subprocess
import sys
import tempfile
import time

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FLUJO = os.path.join(AQUI, '.github', 'workflows', 'chequeos.yml')

#: se importa solo al arrancar Python (va en PYTHONPATH). El reloj sigue andando: sólo está corrido
PY = '''import os
_D = float(os.environ.get('UL_RELOJ_MAS') or 0)
if _D:
    import datetime as _d, time as _t
    _r, _R, _F = _t.time, _d.datetime, _d.date
    _t.time = lambda: _r() + _D
    class _M(type(_R)):
        def __instancecheck__(c, x): return isinstance(x, _R)
        def __subclasscheck__(c, x): return issubclass(x, _R)
    class datetime(_R, metaclass=_M):
        @classmethod
        def now(c, tz=None): return c.fromtimestamp(_t.time(), tz)
        @classmethod
        def today(c): return c.fromtimestamp(_t.time())
        @classmethod
        def utcnow(c): return c.fromtimestamp(_t.time(), _d.timezone.utc).replace(tzinfo=None)
    class _N(type(_F)):
        def __instancecheck__(c, x): return isinstance(x, _F)
        def __subclasscheck__(c, x): return issubclass(x, _F)
    class date(_F, metaclass=_N):
        @classmethod
        def today(c): return c.fromtimestamp(_t.time())
    _d.datetime, _d.date = datetime, date
    _g, _l, _s = _t.gmtime, _t.localtime, _t.strftime
    _t.gmtime = lambda s=None: _g(_t.time() if s is None else s)
    _t.localtime = lambda s=None: _l(_t.time() if s is None else s)
    _t.strftime = lambda f, x=None: _s(f, _t.localtime() if x is None else x)
'''
JS = '''const D = Math.round(Number(process.env.UL_RELOJ_MAS || 0) * 1000), R = Date, real = R.now.bind(R);
let ahora = () => real() + D;   // una prueba que pone su hora (Date.now = …) manda: sin esto se la corríamos y daba 22 rojos falsos
if (D) globalThis.Date = new Proxy(R, {
  construct: (T, a, N) => Reflect.construct(T, a.length ? a : [real() + D], N),
  apply: () => new R(real() + D).toString(),
  get: (T, k) => (k === 'now' ? ahora : T[k]),
  set: (T, k, v) => { if (k === 'now') ahora = v; else T[k] = v; return true; },
});
'''


def comandos(texto):
    """`[(carpeta, comando)]`: cada línea `python …` o `node …` del flujo, con la carpeta donde corre."""
    xs, carpeta, lista = [], '', []
    for ln in re.sub(r'\\\n\s*', ' ', texto).splitlines():
        m = re.match(r'\s*for f in (.+); do$', ln)
        lista = m.group(1).split() if m else lista
        m = re.match(r'\s*(?:if ! )?python "\$f" ([^;]*?)(?:; then)?$', ln)
        if m:                                             # el bucle de los self-checks: uno por archivo
            xs += [x for x in ((carpeta, 'python %s %s' % (f, m.group(1))) for f in lista) if x not in xs]
            continue
        if re.match(r'\s*- (name|uses|run):', ln):
            carpeta = ''
        m = re.match(r'\s*working-directory:\s*(\S+)', ln)
        if m:
            carpeta = m.group(1)
        m = re.match(r'\s*(?:- )?(?:run:\s*)?((?:python|node) [^|>&;`$]+)$', ln)
        if m and 'compileall' not in ln and (carpeta, m.group(1).strip()) not in xs:
            xs.append((carpeta, m.group(1).strip()))
    return xs


def entorno(carpeta, mas):
    e = dict(os.environ, PYTHONUTF8='1', PYTHONIOENCODING='utf-8', UL_RELOJ_MAS=str(mas))
    if mas:
        e['PYTHONPATH'] = carpeta + os.pathsep + e.get('PYTHONPATH', '')
        e['NODE_OPTIONS'] = '--import file:///' + os.path.join(carpeta, 'reloj.mjs').replace(os.sep, '/').lstrip('/')
    return e


def corre(x, carpeta, mas, tope=240):
    donde, c = x
    t = time.time()
    partes = [sys.executable if p == 'python' and i == 0 else p for i, p in enumerate(c.split())]
    try:
        r = subprocess.run(partes, cwd=os.path.join(AQUI, donde), env=entorno(carpeta, mas), capture_output=True, text=True,
                           encoding='utf-8', errors='replace', timeout=tope)
        return x, r.returncode, (r.stdout or '') + (r.stderr or ''), time.time() - t
    except subprocess.TimeoutExpired:
        return x, 'tardó más de %d s' % tope, '', time.time() - t
    except OSError as e:
        return x, 'no arrancó: %s' % e, '', time.time() - t


def con_reloj(tmp):
    with open(os.path.join(tmp, 'sitecustomize.py'), 'w', encoding='utf-8') as h:
        h.write(PY)
    with open(os.path.join(tmp, 'reloj.mjs'), 'w', encoding='utf-8') as h:
        h.write(JS)
    return tmp


def proximos(ahora):
    """Los tres momentos donde se rompe un cambio de mes: la última noche (en UTC ya es el mes nuevo), el día 1 y el primer lunes."""
    y, m = ahora.year + (ahora.month == 12), ahora.month % 12 + 1
    uno = dt.date(y, m, 1)
    lunes = uno + dt.timedelta(days=(7 - uno.weekday()) % 7)
    return ['%sT01:30Z' % uno, '%sT17:30Z' % uno, '%sT17:30Z' % lunes]


def cuanto(cuando, ahora=None):
    t = dt.datetime.fromisoformat(cuando.replace('Z', '+00:00'))
    return (t if t.tzinfo else t.replace(tzinfo=dt.timezone.utc)).timestamp() - (ahora or time.time())


def _auto():
    mal = 0

    def ok(b, que, det=''):
        nonlocal mal
        mal += not b
        print(('   ✅ ' if b else '   🔴 ') + que + ('' if b else '   · ' + str(det)[:300]))
    xs = comandos('  - name: a\n    working-directory: web\n    run: |\n      npm ci\n      node uno.mjs\n  - name: b\n'
                  '    run: python bot/dos.py --auto\n  - run: python -m compileall -q bot\n  - run: |\n      echo hola | python x.py\n'
                  '      for f in a.py b.py \\\n               c.py; do\n        if ! python "$f" --auto; then\n')
    ok(xs == [('web', 'node uno.mjs'), ('', 'python bot/dos.py --auto')] + [('', 'python %s.py --auto' % x) for x in 'abc'],
       'saca los comandos, los del bucle también, y la carpeta de cada uno', xs)
    ok(proximos(dt.date(2026, 12, 27)) == ['2027-01-01T01:30Z', '2027-01-01T17:30Z', '2027-01-04T17:30Z']
       and proximos(dt.date(2027, 1, 27))[2] == '2027-02-01T17:30Z', 'los tres momentos del mes que viene')
    with open(FLUJO, encoding='utf-8') as h:
        n = len(comandos(h.read()))
    ok(n > 250, 'del flujo de verdad salen más de doscientos cincuenta', n)
    with tempfile.TemporaryDirectory() as tmp:
        con_reloj(tmp)
        e = entorno(tmp, cuanto('2027-01-01T01:30Z'))
        c = ("import datetime as d,time,zoneinfo as z;a=d.datetime.now(d.timezone.utc);print(a.year,a.astimezone(z.ZoneInfo('America/New_York')).year,"
             "d.datetime.utcnow().year,time.strftime('%Y',time.gmtime()),isinstance(a-d.timedelta(days=1),d.datetime),isinstance(d.datetime(2026,1,1).date(),d.date))")
        r = subprocess.run([sys.executable, '-c', c], env=e, capture_output=True, text=True).stdout.split()
        ok(r == ['2027', '2026', '2027', '2027', 'True', 'True'], 'Python cree que es la noche del 31: 2027 en UTC y 2026 en el este', r)
        c = "const a=new Date();console.log(a.getUTCFullYear(),new Date(Date.now()).getUTCMonth(),new Date(0).getUTCFullYear(),a instanceof Date,Date.UTC(2020,0,1),(Date.now=()=>5,Date.now()))"
        r = subprocess.run(['node', '-e', c], env=e, capture_output=True, text=True).stdout.split()
        ok(r == ['2027', '0', '1970', 'true', '1577836800000', '5'], 'y Node también, sin tocar las fechas que se le dan ni la hora que pone una prueba', r)
    return 1 if mal else 0


def main():
    a = sys.argv[1:]
    if '--auto' in a:
        return _auto()
    if '--proximo' in a:
        a[:0] = [proximos(dt.datetime.now(dt.timezone.utc))[int(a[a.index('--proximo') + 1])]]
    if not a or a[0].startswith('-'):
        print(__doc__)
        return 2
    mas = cuanto(a[0])
    solo = a[a.index('--solo') + 1] if '--solo' in a else ''
    with open(FLUJO, encoding='utf-8') as h:
        xs = [x for x in comandos(h.read()) if solo in x[1] and 'reloj_adelantado' not in x[1]]
    t = time.time()
    with tempfile.TemporaryDirectory() as tmp, cf.ThreadPoolExecutor(int(os.environ.get('HILOS', 4))) as p:
        con_reloj(tmp)
        rojos = [r for r in p.map(lambda x: corre(x, tmp, mas), xs) if r[1] != 0]
        hoy = {r[0]: r[1] for r in p.map(lambda r: corre(r[0], tmp, 0), rojos)}
    suyos = [r for r in rojos if hoy[r[0]] == 0]
    print('%s: %d pruebas en %d s · %d se rompen por la fecha · %d ya fallaban acá con la hora de verdad'
          % (a[0], len(xs), time.time() - t, len(suyos), len(rojos) - len(suyos)))
    for (d, c), cod, sal, _s in suyos:
        ls = [ln.strip() for ln in sal.splitlines() if re.search(r'🔴|❌|Error|error:|✗|FALL', ln)] or sal.strip().splitlines()[-3:]
        print('\n🔴 %s%s  (%s)' % (d + '/' if d else '', c, cod))
        for ln in ls[:6]:
            print('      ' + ln[:260])
    for r in rojos:
        if hoy[r[0]] != 0:
            print('   · (sin contar) %s' % r[0][1])
    return 1 if suyos else 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    sys.exit(main())
