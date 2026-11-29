# -*- coding: utf-8 -*-
"""🗓️ EL FLYER SEMANAL «ACTIVIDADES» DE DRA (28/11/2026).

    python bot/actividades_dra.py --vista [carpeta]   dibuja el de esta semana (lunes a domingo) y no publica nada
    python bot/actividades_dra.py --auto              el self-check, sin red ni navegador

Dlx, 28/11/2026, pasando los flyers de La Plaza («UR Actividades»), el calendario de Stelar Verses y los premios del Reto
del Dragón: marcó «Flyer semanal automático». Cada semana, una imagen vertical (1080×1350, la de Instagram) con lo que
pasa en DRA cada día, en el estilo de los carteles de DRA (negro, magenta y teal, el logo BLANCO de UL):

  · LA DINÁMICA DEL DÍA (bot/dinamicas.js): su nombre sale de ahí mismo, con Node, así no hay dos listas que se separen.
  · LAS ACTIVIDADES EN VIVO (`datos/actividades_dra.json`): hoy un BORRADOR armado de los flyers; los días, las horas, los
    hosts y el XP los decide Dlx.
  · LOS EVENTOS DE DRA de esa semana que ya estén anunciados (el `calendario` del lobby).

⚠️ Todo esto abre con DRA a los 3.000 (Dlx: «hasta que tengamos 3k miembros, que es cuando abriremos todo»): por ahora
sólo `--vista`. ⚠️ Las horas, en ET. ⚠️ Texto público en «tú», sin rayas largas.
"""
import datetime as dt
import io
import json
import os
import subprocess
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

DIAS = [('lun', 'Lunes'), ('mar', 'Martes'), ('mie', 'Miércoles'), ('jue', 'Jueves'), ('vie', 'Viernes'), ('sab', 'Sábado'),
        ('dom', 'Domingo')]
MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC']
ANCHO, ALTO = 1080, 1350


def lunes_de(hoy=None):
    """El lunes de la semana de `hoy` (fecha, en ET). Pura."""
    hoy = hoy or dt.datetime.now(dt.timezone(dt.timedelta(hours=-5))).date()
    return hoy - dt.timedelta(days=hoy.weekday())


def dinamicas(lunes):
    """`{fecha iso: {'t', 'emoji'}}` de los 7 días, de bot/dinamicas.js (la misma lista que publica el bot)."""
    ts = [int(dt.datetime(*(lunes + dt.timedelta(days=i)).timetuple()[:3], 17, 30, tzinfo=dt.timezone.utc).timestamp() * 1000)
          for i in range(7)]
    js = ("import('./bot/dinamicas.js').then((D) => console.log(JSON.stringify(%s.map((t) => { const x = D.deHoy(t); "
          "return [x.dia, x.t, x.emoji]; }))))" % json.dumps(ts))
    try:
        out = subprocess.run(['node', '-e', js], cwd=BASE, capture_output=True, text=True, encoding='utf-8', timeout=60).stdout
        return {d: {'t': t, 'emoji': e} for d, t, e in json.loads(out)}
    except Exception:                                      # noqa: BLE001
        return {}


def actividades(ruta=None):
    ruta = ruta or os.path.join(BASE, 'datos', 'actividades_dra.json')
    try:
        with io.open(ruta, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {'semana': {}}


def eventos_dra(lunes, cal=None):
    """`{fecha iso: [(hora, nombre)]}`: los eventos de DRA de esa semana ya anunciados (el calendario del lobby)."""
    if cal is None:
        try:
            import requests
            cal = requests.get('https://underlegends.pages.dev/api/lobby', timeout=30).json().get('calendario') or []
        except Exception:                                  # noqa: BLE001
            cal = []
    et = dt.timezone(dt.timedelta(hours=-5))
    out = {}
    for e in cal:
        if e.get('sv') != 'DRA' or not e.get('t'):
            continue
        t = dt.datetime.strptime(e['t'], '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=dt.timezone.utc).astimezone(et)
        if lunes <= t.date() < lunes + dt.timedelta(days=7):
            out.setdefault(t.date().isoformat(), []).append((hora(t.hour, t.minute), str(e.get('n') or 'Evento')))
    return out


def hora(h, m=0):
    """«9 PM», «12:30 PM». Pura."""
    return '%d%s %s' % (h % 12 or 12, ':%02d' % m if m else '', 'AM' if h < 12 else 'PM')


def datos(lunes=None, cal=None):
    """Lo que dibuja el flyer: `{desde, hasta, dias: [{nombre, fecha, filas: [(hora, qué, dónde)]}], xp, borrador}`."""
    lunes = lunes or lunes_de()
    din = dinamicas(lunes)
    act = actividades()
    ev = eventos_dra(lunes, cal)
    dias = []
    for i, (k, nombre) in enumerate(DIAS):
        f = lunes + dt.timedelta(days=i)
        filas = []
        d = din.get(f.isoformat())
        if d:
            filas.append(('12 PM', d['t'], 'dinámica del día · dinámicas y retos', 'ULAYA'))
        filas += [tuple((list(x) + ['', '', '', ''])[:4]) for x in (act.get('semana') or {}).get(k) or []]
        filas += [(h, n, 'evento de DRA', '') for h, n in ev.get(f.isoformat(), [])]
        dias.append({'nombre': nombre, 'fecha': '%02d-%s' % (f.day, MESES[f.month - 1]), 'filas': filas})
    # 📸 las fotos rotan cada semana (la de fondo y la del recuadro), de las de `fotos` (cuadros de batallas de la Liga, en R2)
    fotos = list(act.get('fotos') or [])
    n = lunes.isocalendar()[1]
    return {'desde': lunes, 'hasta': lunes + dt.timedelta(days=6), 'dias': dias, 'xp': act.get('xp') or 0,
            'premio': act.get('premio') or '', 'borrador': bool(act.get('borrador')),
            'fotos': [fotos[n % len(fotos)], fotos[(n + 3) % len(fotos)]] if len(fotos) > 1 else fotos}


def html(d):
    """El flyer: arriba la marca y «ACTIVIDADES» con su eco, la semana; los siete días en dos columnas (la pastilla
    magenta con el día y la fecha, y debajo cada cosa con su hora en teal); abajo «En vivo en DRA»."""
    import paneles_dra as PD
    e = PD._e
    logo = PD._logo_cartel()
    def dia(x):
        # 🤖 quién la hostea: «con ULAYA» (la lleva el bot) o «staff»; las abiertas, nada
        tag = lambda hs: ('<u class="ulaya">con ULAYA</u>' if hs == 'ULAYA' else '<u>staff</u>' if hs == 'staff' else '')
        filas = ''.join('<li><b>%s</b><span>%s%s</span>%s</li>' % (e(h), e(q), tag(hs), ('<i>%s</i>' % e(dd)) if dd else '')
                        for h, q, dd, hs in (tuple((list(f) + ['', ''])[:4]) for f in x['filas'])) or '<li class="nada"><span>Chat libre</span></li>'
        return ('<section class="dia"><div class="pill"><em>%s</em><strong>%s</strong></div><ul>%s</ul></section>'
                % (e(x['nombre']), e(x['fecha']), filas))
    ecos = ''.join('<span class="eco" style="top:%.2fem;opacity:%.2f">ACTIVIDADES</span>' % (0.13 * i, 1 - 0.25 * (i - 1)) for i in (3, 2, 1))
    sem = 'Del %d/%d al %d/%d' % (d['desde'].day, d['desde'].month, d['hasta'].day, d['hasta'].month)
    css = """
*{box-sizing:border-box;margin:0;padding:0}
body{background:%(n)s}
#c{position:relative;width:%(w)dpx;height:%(h)dpx;overflow:hidden;background:%(n)s;color:%(b)s;
  font-family:'UL Cartel','Archivo',sans-serif;font-weight:900;text-transform:uppercase}
.rayas{position:absolute;inset:0;width:100%%;height:100%%;opacity:.55}
.marca{position:absolute;top:44px;left:0;right:0;display:flex;justify-content:center;align-items:center;gap:18px;font-size:34px;font-stretch:125%%}
.marca img{height:64px}
.tit{position:absolute;top:122px;left:0;right:0;display:flex;justify-content:center;font-size:104px;line-height:1;font-stretch:112%%}
.tit .eco{position:absolute;left:50%%;transform:translateX(-50%%);color:transparent;-webkit-text-stroke:2px %(m)s}
.tit .solido{position:relative;color:%(v)s}
.sem{position:absolute;top:252px;left:0;right:0;text-align:center;font-size:34px;color:%(b)s;letter-spacing:.06em}
.dias{position:absolute;top:312px;left:50px;right:50px;bottom:196px;display:grid;grid-template-columns:1fr 1fr;
  grid-auto-rows:minmax(0,1fr);gap:14px 30px}
.dia{display:flex;flex-direction:column;gap:6px;min-height:0}
.pill{display:inline-flex;align-items:baseline;gap:12px;align-self:flex-start;background:%(m)s;padding:8px 18px 6px;
  clip-path:polygon(0 0,100%% 0,100%% 78%%,88%% 78%%,82%% 100%%,82%% 78%%,0 78%%);padding-bottom:22px}
.pill em{font-style:normal;font-size:30px;font-stretch:112%%}
.pill strong{font-size:26px;color:#FFE6F1}
ul{list-style:none;display:flex;flex-direction:column;gap:3px}
li{display:grid;grid-template-columns:88px 1fr;align-items:baseline;column-gap:8px;font-size:22px;line-height:1.08}
li b{color:%(v)s;font-size:20px}
li span{color:%(b)s}
li i{grid-column:2;font-style:normal;font-size:14px;color:#8A8A93;letter-spacing:.04em}
li.nada span{color:#55555E}
li u{display:inline-block;margin-left:10px;padding:2px 8px 1px;font-size:13px;text-decoration:none;vertical-align:3px;
  border:2px solid #8A8A93;color:#C4C4BE;letter-spacing:.06em}
li u.ulaya{border-color:%(v)s;color:%(v)s}
.fondo{position:absolute;inset:0;background-size:cover;background-position:center 35%%;
  filter:grayscale(1) contrast(1.3) brightness(1.2);opacity:.6}
.fondo::after{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at 50%% 30%%,rgba(3,3,4,.1),rgba(3,3,4,.75) 75%%)}
.tinte{position:absolute;inset:0;background:linear-gradient(160deg,%(m)s,%(n)s 55%%,%(v)s);mix-blend-mode:color;opacity:.6}
.foto{position:relative;min-height:0;border:4px solid %(m)s;box-shadow:8px 8px 0 %(v)s;overflow:hidden;margin:6px 10px 10px 0}
.foto img{width:100%%;height:100%%;object-fit:cover;filter:grayscale(1) contrast(1.2) brightness(.85);display:block}
.foto::after{content:'';position:absolute;inset:0;background:linear-gradient(140deg,%(m)s,%(v)s);mix-blend-mode:color;opacity:.75}
.foto .ul{position:absolute;right:14px;top:12px;z-index:2;height:54px;width:auto;filter:drop-shadow(0 2px 6px rgba(0,0,0,.7))}
.pie{position:absolute;left:0;right:0;bottom:34px;display:flex;flex-direction:column;align-items:center;gap:6px}
.pie small{font-size:24px;letter-spacing:.12em;color:#C4C4BE}
.pie strong{font-size:70px;line-height:1;font-stretch:125%%}
.pie strong u{text-decoration:none;color:%(m)s}
.pie em{font-style:normal;font-size:21px;color:%(v)s;letter-spacing:.04em;text-align:center;padding:0 60px;line-height:1.25}
.borr{position:absolute;top:22px;right:22px;font-size:20px;color:#000;background:#F5C542;padding:6px 12px}
""" % {'n': PD.NEGRO, 'b': PD.BLANCO, 'm': PD.MAGENTA, 'v': PD.VERDE, 'w': ANCHO, 'h': ALTO}
    xp = ' · '.join(x for x in [('+%d XP del Pase por participar' % d['xp']) if d.get('xp') else '', d.get('premio') or ''] if x) \
        or 'Under Legends · Liga Global'
    fotos = d.get('fotos') or []
    fondo = ('<div class="fondo" style="background-image:url(\'%s\')"></div><div class="tinte"></div>' % e(fotos[0])) if fotos else ''
    # (Dlx, 29/11/2026: «ese UL cuadrado… pon el logo de UL BLANCO simplemente»)
    recuadro = ('<figure class="foto"><img src="%s" alt="">%s</figure>' % (e(fotos[-1]), ('<img class="ul" src="%s" alt="">' % logo) if logo else '')) if fotos else ''
    cuerpo = (fondo + '<svg class="rayas" viewBox="0 0 1920 1080" preserveAspectRatio="none">%s</svg>' % PD._rayas()[len('<svg class="rayas" viewBox="0 0 1920 1080">'):-len('</svg>')]
              + '<div class="marca"><span>Under</span>%s<span>Legends</span></div>' % (('<img src="%s" alt="">' % logo) if logo else '')
              + '<div class="tit">%s<span class="solido">Actividades</span></div>' % ecos
              + '<div class="sem">%s · hora del este (ET)</div>' % e(sem)
              + '<div class="dias">%s%s</div>' % (''.join(dia(x) for x in d['dias']), recuadro)
              + '<div class="pie"><small>En vivo en</small><strong><u>DRA</u> · Discord</strong><em>%s</em></div>' % e(xp)
              + ('<div class="borr">BORRADOR</div>' if d.get('borrador') else ''))
    return ('<!doctype html><html><head><meta charset="utf-8"><style>%s%s</style></head><body><div id="c">%s</div></body></html>'
            % (PD._fuente_cartel(), css, cuerpo))


def foto(htm, ruta):
    import paneles_dra as PD
    old = (PD.ANCHO_PANEL, PD.ALTO_PANEL)
    PD.ANCHO_PANEL, PD.ALTO_PANEL = ANCHO, ALTO
    try:
        return PD.foto(htm, ruta)
    finally:
        PD.ANCHO_PANEL, PD.ALTO_PANEL = old


def _self_check():
    mal = 0

    def ok(c, que):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('✅' if c else '❌', que))
    ok(lunes_de(dt.date(2026, 11, 28)) == dt.date(2026, 11, 23) and lunes_de(dt.date(2026, 11, 30)) == dt.date(2026, 11, 30),
       'la semana arranca el lunes')
    ok(hora(21) == '9 PM' and hora(12, 30) == '12:30 PM' and hora(0) == '12 AM', 'las horas, como en el flyer')
    cal = [{'t': '2026-12-02T01:00:00Z', 'n': 'COPA DRA', 'sv': 'DRA'}, {'t': '2026-12-02T01:00:00Z', 'n': 'OTRA', 'sv': 'FFA'},
           {'t': '2026-12-20T01:00:00Z', 'n': 'LEJOS', 'sv': 'DRA'}]
    ev = eventos_dra(dt.date(2026, 11, 30), cal)
    ok(ev == {'2026-12-01': [('8 PM', 'COPA DRA')]}, 'los eventos: sólo DRA, sólo esa semana, en ET (el martes a las 8 PM)')
    a = actividades()
    ok(set((a.get('semana') or {})) <= {k for k, _ in DIAS} and all(len(x) in (3, 4) and (len(x) < 4 or x[3] in ('', 'ULAYA', 'staff'))
                                                                   for v in a['semana'].values() for x in v),
       'datos/actividades_dra.json: días válidos y cada actividad con su hora, su nombre y dónde')
    d = datos(dt.date(2026, 11, 30), [])
    ok(len(d['dias']) == 7 and d['dias'][0]['fecha'] == '30-NOV' and d['dias'][6]['fecha'] == '06-DIC', 'los siete días con su fecha')
    h = html(d)
    ok('ACTIVIDADES' in h.upper() and '—' not in h and ('BORRADOR' in h) == d['borrador'], 'el flyer: su título, sin rayas largas y marcado BORRADOR sólo si lo es')
    ok(len(d['fotos']) == 2 and d['fotos'][0] != d['fotos'][1] and all(f in h for f in d['fotos']), 'dos fotos (fondo y recuadro), distintas, que rotan por semana')
    ok('con ULAYA' in h, 'lo que hostea el bot dice «con ULAYA»')
    print('   todo bien' if not mal else '   %d mal' % mal)
    return mal


if __name__ == '__main__':
    if '--auto' in sys.argv:
        sys.exit(1 if _self_check() else 0)
    if '--vista' in sys.argv:
        i = sys.argv.index('--vista')
        carpeta = sys.argv[i + 1] if len(sys.argv) > i + 1 else os.path.join(BASE, 'salida', 'actividades')
        os.makedirs(carpeta, exist_ok=True)
        d = datos()
        print('semana del %s al %s' % (d['desde'], d['hasta']))
        for x in d['dias']:
            print('  %-10s %s  %s' % (x['nombre'], x['fecha'], ' · '.join('%s %s%s' % (f[0], f[1], ' (' + f[3] + ')' if len(f) > 3 and f[3] else '') for f in x['filas'])))
        print('→', foto(html(d), os.path.join(carpeta, 'actividades.png')))
        sys.exit(0)
    print(__doc__)
