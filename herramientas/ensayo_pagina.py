# -*- coding: utf-8 -*-
"""🔮 LA PÁGINA PUBLICADA, ABIERTA COMO SI YA FUERA OTRO DÍA (31/12/2026).

    python herramientas/ensayo_pagina.py                         diez minutos después de que cierre la temporada (o del mes que viene)
    python herramientas/ensayo_pagina.py --fecha 2027-01-04T05:10Z
    python herramientas/ensayo_pagina.py --recorrido             pasea por todas en la misma pestaña y mide si suelta la memoria
    ... --parte 0/3                                              un tercio de las páginas (para repartirlo en GitHub)
    python herramientas/ensayo_pagina.py --auto                  el self-check, sin navegador

`reloj_adelantado.py` corre las PRUEBAS con otra fecha; esto abre la página de verdad, sin cuenta, y muestra qué dice distinto. Lo que
cambia solo a la medianoche no lo mira nadie, y hasta hoy se ensayaba con un guion suelto.

Es ROJO si una página se cae, tira un error, queda casi vacía o muestra algo roto («NaN», «undefined», «Invalid Date», «-3 días»).
⚠️ Lo demás se LEE: con `+`, los renglones que sólo están en la fecha adelantada; con `=`, los que siguen iguales y hablan del cierre o de
los puntos (ahí se esconde lo que promete algo que ya pasó). Un renglón que ya salió en otra página no se repite. Y los datos son los de
hoy: lo que el ciclo escriba esa noche no está.
⚠️ Sólo se corre la fecha (`Date`); los tiempos de espera son los de verdad. No manda nada: sólo pide, y lo que no es GET se corta.
Corre en reloj.yml, no en la PC: tres navegadores a la vez necesitan unos 4 GB.
"""
import datetime as dt
import os
import re
import sys
import time

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [p for p in (AQUI, os.path.join(AQUI, 'herramientas')) if p not in sys.path]
sys.stdout.reconfigure(encoding='utf-8', errors='replace')

WEB = os.environ.get('LG_WEB_RAIZ') or 'https://underlegends.pages.dev'
L = '/freestyle-rap/'
RUTAS = ('|eventos|eventos/pro|ranking|ranking/global|ranking/actividad|ranking/paises|ranking/duelos|ligas|competencias|salon|mes|awards|'
         'pase|pase/misiones|pase/premium|tienda|crews|publicaciones|votar|comunidad|socios|videos|plazas|guia|tarjetas|r/makmah|sv/DRA|'
         'pais/MX|cambios|soporte|cuenta|colabora|postula|entrada|avisos').split('|')
POCO = 150
#: de lo que no cambió, lo que habla del cierre, de los puntos o de un plazo
PLAZO = re.compile(r'cierr[ae]|cerr[oó]|termin[ae]|qued[ae]n?\b|falta[n]?\b|domingo 3|semana|puntos de temporada|temporada 1|\bT1\b|\bsum[ae]n?\b|enero|lunes', re.I)
ROTO = re.compile(r'\bNaN\b|\bundefined\b|\[object |Invalid Date|\bnull\b|(?<![\d\w])-\d+ (?:d[ií]as?|horas?|min)', re.I)

#: todo el texto que se ve, también adentro de lo que está encapsulado, un renglón por pieza
TEXTO = r"""() => { const o = []; const v = (n) => {
  if (n.nodeType === 3) { const t = n.textContent.trim(); if (t) o.push(t); return; }
  if (n.nodeType !== 1 && n.nodeType !== 11) return;
  if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(n.nodeName) || n.id === 'carga' || n.id === 'lg-carga') return;
  if (n.shadowRoot) v(n.shadowRoot);
  const b = o.length; for (const c of n.childNodes) v(c);
  if (n.nodeType === 1 && /^(P|LI|H1|H2|H3|H4|BUTTON|A|DIV|SECTION|TR)$/.test(n.nodeName) && o.length > b) o.push('\n');
}; v(document.body); return o.join(' ').replace(/( *\n *)+/g, '\n'); }"""
RELOJ = """(() => { const D = Date, off = %d; if (off) { window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off); }
  static now() { return D.now() + off; } }; }
  try { localStorage.setItem('lg:visita', '1'); localStorage.setItem('lg:carga', String(Date.now())); } catch (e) {}
  const f = window.fetch; window.fetch = (u, o) => ((o && o.method && o.method.toUpperCase() !== 'GET') ? Promise.reject(new TypeError('ensayo')) : f(u, o));
  navigator.sendBeacon = () => true; })()"""


def cuando(ahora):
    """Diez minutos después del cierre si es en menos de 40 días; si no, del día 1 del mes que viene (hora del este). Pura salvo `FECHAS`"""
    from comun import temporada as T
    f = T.instante(T.fin())
    if not (f and dt.timedelta(0) < f - ahora < dt.timedelta(days=40)):
        a, m = (ahora.year + 1, 1) if ahora.month == 12 else (ahora.year, ahora.month + 1)
        f = dt.datetime(a, m, 1, 5, tzinfo=dt.timezone.utc)
    return f + dt.timedelta(minutes=10)


def igualar(r):
    """Un renglón sin lo que cambia porque sí: los números y el «hace…». Pura"""
    return re.sub(r'\bhace \S+ \S+', 'hace', re.sub(r'\d+', '#', r)).strip().lower()


def nuevos(hoy, luego):
    """Los renglones que sólo están en la fecha adelantada. Pura"""
    h = {igualar(x) for x in hoy.split('\n')}
    out = []
    for x in luego.split('\n'):
        if len(x.strip()) > 3 and igualar(x) not in h and x.strip() not in out:
            out.append(x.strip())
    return out


def iguales(hoy, luego):
    """Los renglones que siguen igual y hablan de un plazo. Pura"""
    h, out = {igualar(x) for x in hoy.split('\n')}, []
    for x in luego.split('\n'):
        if PLAZO.search(x) and igualar(x) in h and x.strip() not in out:
            out.append(x.strip())
    return out


def fallas(t, errores):
    """Lo que está mal en el texto de una página. Pura"""
    out = ['casi vacía (%d letras)' % len(t)] if len(t) < POCO else []
    m = ROTO.search(t)
    if m:
        out.append('muestra «%s»' % t[max(0, m.start() - 30):m.end() + 20].replace('\n', ' / '))
    return out + ['error: ' + e for e in errores[:3]]


def leer(ctx, ruta):
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    try:
        pg.goto(WEB + L + ruta, wait_until='domcontentloaded', timeout=30000)
        t, ant = '', -1
        for i in range(24):
            pg.wait_for_timeout(400)
            t = pg.evaluate(TEXTO)
            if i > 4 and len(t) > 500 and len(t) == ant:
                break
            ant = len(t)
        return t, errs
    except Exception as e:   # noqa: BLE001 — lo que sea que la tumbó es la falla
        return '', ['no abrió: ' + str(e)[:140]]
    finally:
        pg.close()


def navegador(p):
    return p.chromium.launch(args=['--mute-audio', '--enable-precise-memory-info'])


def contexto(br, mas):
    ctx = br.new_context(viewport={'width': 1280, 'height': 900}, locale='es-US', timezone_id='America/New_York', service_workers='block',
                         reduced_motion='reduce')
    ctx.add_init_script(RELOJ % mas)
    return ctx


def ensayo(fecha, rutas):
    from playwright.sync_api import sync_playwright
    mas, malos, ya = int((fecha - dt.datetime.now(dt.timezone.utc)).total_seconds() * 1000), 0, set()
    print('🔮 como si fuera %s UTC\n' % fecha.strftime('%d/%m/%Y %H:%M'))
    with sync_playwright() as p:
        br = navegador(p)
        hoy, luego = contexto(br, 0), contexto(br, mas)
        for r in rutas:
            (a, _), (b, e) = leer(hoy, r), leer(luego, r)
            f = fallas(b, e)
            if f:
                (b, e) = leer(luego, r)
                f = fallas(b, e)
            malos += bool(f)
            print('%s %s  (%d letras)%s' % ('🔴' if f else '✅', r or 'lobby', len(b), '  ' + ' · '.join(f) if f else ''))
            for signo, xs in (('+', nuevos(a, b)), ('=', iguales(a, b))):
                for x in [x for x in xs if x not in ya and not x.startswith('Instala la') and '1% 2% 3%' not in x][:40]:
                    ya.add(x)
                    print('      %s %s' % (signo, x[:300]))
        br.close()
    return malos


def recorrido(vueltas=3):
    """La misma pestaña por todas las páginas, varias veces: si la memoria sube en cada vuelta, algo no se suelta"""
    from playwright.sync_api import sync_playwright
    fin = []
    with sync_playwright() as p:
        br = navegador(p)
        ctx = contexto(br, 0)
        pg = ctx.new_page()
        cdp = ctx.new_cdp_session(pg)
        pg.goto(WEB + L, wait_until='domcontentloaded', timeout=30000)
        pg.wait_for_timeout(4000)
        for v in range(vueltas):
            for r in RUTAS:
                try:
                    pg.evaluate("(u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }", L + r)
                    pg.wait_for_timeout(1300)
                except Exception as e:   # noqa: BLE001
                    print('🔴 vuelta %d, %s: se cayó · %s' % (v + 1, r or 'lobby', str(e)[:120]))
                    return 1
                if v == 0:
                    print('   %-18s %5.0f MB  %6d piezas' % ((r or 'lobby',) + medir(cdp)))
            fin.append(medir(cdp))
            print('vuelta %d: %.0f MB, %d piezas' % ((v + 1,) + fin[-1]))
        br.close()
    sube = fin[-1][0] - fin[0][0]
    print('%s después de la primera vuelta sube %.0f MB en %d vueltas' % ('🔴' if sube > 60 else '✅', sube, vueltas - 1))
    return int(sube > 60)


def medir(cdp):
    cdp.send('HeapProfiler.collectGarbage')
    time.sleep(.1)
    return cdp.send('Runtime.getHeapUsage')['usedSize'] / 1048576, cdp.send('Memory.getDOMCounters')['nodes']


def _self_check():
    z = dt.timezone.utc
    assert cuando(dt.datetime(2030, 5, 27, tzinfo=z)) == dt.datetime(2030, 6, 1, 5, 10, tzinfo=z)
    assert cuando(dt.datetime(2030, 12, 27, tzinfo=z)) == dt.datetime(2031, 1, 1, 5, 10, tzinfo=z)
    assert nuevos('Hola\nCierra en 3 días\nhace 2 horas', 'Hola\nCierra en 1 días\nhace 5 días\nEmpezó la pretemporada') == ['Empezó la pretemporada']
    assert iguales('Cierra el domingo\nHola a todos', 'Cierra el domingo\nHola a todos') == ['Cierra el domingo']
    assert fallas('x' * 500, []) == [] and fallas('x' * 20, []) and fallas('x' * 500, ['y'])
    assert all(fallas('a ' * 300 + b, []) for b in ('NaN', 'undefined', 'quedan -3 días', 'Invalid Date'))
    assert not fallas('a ' * 300 + 'perdió 3-1 días antes, T1-2 min, Annulla', [])


if __name__ == '__main__':
    _self_check()
    a = sys.argv[1:]
    if '--auto' in a:
        print('✅ todo bien')
        sys.exit(0)
    if '--recorrido' in a:
        sys.exit(recorrido())
    f = a[a.index('--fecha') + 1] if '--fecha' in a else ''
    n, m = map(int, (a[a.index('--parte') + 1] if '--parte' in a else '0/1').split('/'))
    f = dt.datetime.fromisoformat(f.replace('Z', '+00:00')) if f else cuando(dt.datetime.now(dt.timezone.utc))
    sys.exit(1 if ensayo(f, RUTAS[n::m]) else 0)
