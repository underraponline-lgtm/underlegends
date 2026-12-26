# -*- coding: utf-8 -*-
"""📊 Los números de cada publicación del Instagram de Under Legends (Dlx, 12/12/2026: «fíjate cómo están las redes…
hay algunos que llegan a muchísimas vistas y otros no, ¿por qué?» → «Sí, Instagram»).

Lee de la Graph API todas las publicaciones de la cuenta (reels, carruseles, fotos) con lo que Instagram cuenta de cada
una: vistas, alcance, likes, comentarios, compartidos, guardados y, en los reels, cuánto se miró. Deja el detalle en R2
(`motor/ig_estadisticas.json`, junto al estado del calendario) para analizarlo desde la PC.

El token es el del secreto INSTAGRAM_TOKEN (usuario del sistema «Under Legends B», con `instagram_manage_insights`, el
mismo que lee las cuentas de los socios). Sólo LEE: no publica ni toca nada.

🔇 El registro del repo es público: imprime una sola línea con totales; el detalle va a R2.

Lo corre `.github/workflows/instagram.yml` con que=estadisticas.

🗓️ Y SOLO, UNA VEZ POR SEMANA (Dlx, 13/12/2026: «Me gusta todo», sobre «que el robot lea solo los números de Instagram y
diga si elige bien»): `--semanal` lo corre shorts.yml en cada vuelta y lee sólo si toca (`toca()`): el domingo desde las
11 AM ET, o cualquier día si la última lectura tiene 7 días o más. Nunca de madrugada (de 3 a 11 AM ET,
bot/madrugada.py). Así el resumen de los lunes sale con los números de la semana sin que nadie corra nada a mano; el
cruce con lo que el robot sabía de cada short lo hace el motor. Sólo lee: la fórmula no cambia sola.
  · para no gastar de más: lo publicado hace más de `REUSAR_DIAS` que ya tiene sus números los toma de la lectura
    anterior (a esa altura casi no se mueven) y no le pregunta a Instagram otra vez. Los likes y comentarios vienen
    igual con la lista

Uso: python bot/ig_estadisticas.py            lee y deja el detalle en R2
     python bot/ig_estadisticas.py --semanal  lo mismo, sólo si toca (ver arriba)
     python bot/ig_estadisticas.py --local    además lo escribe en salida/ig_estadisticas.json (para probar)
     python bot/ig_estadisticas.py --auto     el self-check, sin red"""
import datetime as dt, json, os, statistics, sys
import requests

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MOTOR = os.environ.get('MOTOR_DIR') or os.path.join(BASE, 'm')
sys.path.insert(0, MOTOR)

# las métricas que se piden, de más completa a más chica: si Instagram rechaza una (cambian de versión en versión), se
# prueba la lista siguiente en vez de quedarse sin nada
METRICAS = {
    'REELS': [
        'views,reach,likes,comments,shares,saved,total_interactions,ig_reels_avg_watch_time,ig_reels_video_view_total_time',
        'views,reach,likes,comments,shares,saved,total_interactions',
        'reach,likes,comments,shares,saved',
    ],
    'FEED': [
        'views,reach,likes,comments,shares,saved,total_interactions',
        'reach,likes,comments,shares,saved',
        'reach',
    ],
}
CAMPOS = 'id,caption,media_type,media_product_type,timestamp,like_count,comments_count,permalink'
TOPE = 500
CLAVE = 'motor/ig_estadisticas.json'
#: lo semanal: una lectura cada `SEMANA_DIAS`; el domingo (`DOMINGO`, lunes = 0) se adelanta si la última tiene `DOMINGO_MIN`
#: días o más, para que el resumen del lunes tenga la semana entera
SEMANA_DIAS, DOMINGO, DOMINGO_MIN = 7, 6, 2
#: lo publicado hace más de esto ya no se le pregunta otra vez a Instagram: se toma de la lectura anterior
REUSAR_DIAS = 28


def publicaciones(api, ig, tok):
    """todas las publicaciones de la cuenta, de la más nueva a la más vieja (la API pagina de a 50)"""
    out = []
    r = requests.get('%s/%s/media' % (api, ig), params={'fields': CAMPOS, 'limit': 50, 'access_token': tok}, timeout=60)
    while True:
        if r.status_code != 200:
            raise SystemExit('media %s' % r.status_code)
        j = r.json()
        out += j.get('data') or []
        siguiente = (j.get('paging') or {}).get('next')   # ya trae el token adentro
        if not siguiente or len(out) >= TOPE:
            return out
        r = requests.get(siguiente, timeout=60)


def numeros(api, m, tok):
    tipo = 'REELS' if m.get('media_product_type') == 'REELS' else 'FEED'
    for lista in METRICAS[tipo]:
        r = requests.get('%s/%s/insights' % (api, m['id']), params={'metric': lista, 'access_token': tok}, timeout=60)
        if r.status_code == 200:
            return {d['name']: (d.get('values') or [{}])[0].get('value') for d in r.json().get('data') or []}
    return {}


#: 👤 lo de la CUENTA y no de un post (Dlx, 26/12/2026: «más de 100 personas visitaron nuestro perfil… otros le hicieron mucho clic a
#: nuestro link»). De a una: si Instagram cambia una, las demás siguen
PERFIL = ('profile_views', 'profile_links_taps', 'website_clicks', 'reach', 'views', 'accounts_engaged')
TRAMOS = {'d7': (7, 0), 'd7_antes': (14, 7), 'd28': (28, 0)}


def perfil(api, ig, tok, ahora, pide=requests.get):
    """{tramo: {métrica: número}}. Lo que no contesta no está: sin dato no es cero."""
    out = {}
    for t, (a, b) in TRAMOS.items():
        for m in PERFIL:
            try:
                r = pide('%s/%s/insights' % (api, ig), timeout=30, params={
                    'metric': m, 'period': 'day', 'metric_type': 'total_value', 'access_token': tok,
                    'since': int((ahora - dt.timedelta(days=a)).timestamp()), 'until': int((ahora - dt.timedelta(days=b)).timestamp())})
                v = ((r.json().get('data') or [{}])[0].get('total_value') or {}).get('value') if r.status_code == 200 else None
            except (requests.RequestException, ValueError):
                v = None
            if isinstance(v, int):
                out.setdefault(t, {})[m] = v
    return out


def _fecha(t):
    try:
        x = dt.datetime.fromisoformat(str(t).replace('Z', '+00:00').replace('+0000', '+00:00'))
    except ValueError:
        return None
    return x if x.tzinfo else x.replace(tzinfo=dt.timezone.utc)


def toca(leido, ahora):
    """(¿se lee ahora?, por qué no). `leido`: el ISO de la última lectura (None si no hay); `ahora` con zona."""
    sys.path.insert(0, os.path.join(BASE, 'bot'))
    import madrugada
    if madrugada.en_ventana(ahora):
        return False, 'de madrugada'
    t = _fecha(leido) if leido else None
    if t is None:
        return True, ''
    dias = (ahora - t).total_seconds() / 86400
    if dias >= SEMANA_DIAS:
        return True, ''
    if madrugada._este(ahora).weekday() == DOMINGO and dias >= DOMINGO_MIN:
        return True, ''
    return False, 'la última es de hace %.1f días' % dias


def reusable(m, antes, ahora):
    """Los números de la lectura anterior de esta publicación si es vieja (más de `REUSAR_DIAS`) y ya los tenía; si no, None.
    Sin `likes` ni `comments`: ésos llegan frescos con la lista (`like_count`, `comments_count`), que se pide igual."""
    a = (antes or {}).get(m.get('id'))
    t = _fecha(m.get('timestamp'))
    if not a or not a.get('metricas') or t is None or (ahora - t).days <= REUSAR_DIAS:
        return None
    pedidas = {x for l in METRICAS.values() for x in l[0].split(',')} - {'likes', 'comments'}
    return {k: v for k, v in a.items() if k in pedidas} or None


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    sys.path.insert(0, os.path.join(BASE, 'bot'))
    import subir_cartas as SC
    ahora = dt.datetime.now(dt.timezone.utc)
    antes = {}
    if '--semanal' in sys.argv:
        r = SC.sesion().get('%s/objects/%s' % (SC.API, CLAVE), timeout=60)
        previo = r.json() if r.status_code == 200 else {}
        si, por = toca(previo.get('leido'), ahora)
        if not si:
            print('estadisticas: no toca (%s)' % por)
            return
        antes = {p.get('id'): p for p in previo.get('posts') or []}
    import shorts_instagram as SI
    tok = SI._token()
    r = requests.get('%s/%s' % (SI.API, SI.IG), params={'fields': 'username,followers_count,follows_count,media_count',
                                                         'access_token': tok}, timeout=60)
    cuenta = r.json() if r.status_code == 200 else {}
    pf = perfil(SI.API, SI.IG, tok, ahora)
    filas, reusadas = [], 0
    for m in publicaciones(SI.API, SI.IG, tok):
        n = reusable(m, antes, ahora)
        if n:
            reusadas += 1
        else:
            n = numeros(SI.API, m, tok)
        filas.append(dict({
            'id': m['id'], 't': m.get('timestamp'), 'tipo': m.get('media_product_type') or m.get('media_type'),
            'formato': m.get('media_type'), 'link': m.get('permalink'), 'texto': (m.get('caption') or '')[:300],
            'likes': m.get('like_count'), 'comentarios': m.get('comments_count'), 'metricas': bool(n)}, **n))
    datos = {'leido': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'), 'cuenta': cuenta, 'perfil': pf, 'posts': filas}

    SC.sesion().put('%s/objects/%s' % (SC.API, CLAVE), data=json.dumps(datos, ensure_ascii=False).encode(),
                    headers={'Content-Type': 'application/json'}, timeout=60)
    if '--local' in sys.argv:
        os.makedirs(os.path.join(BASE, 'salida'), exist_ok=True)
        with open(os.path.join(BASE, 'salida', 'ig_estadisticas.json'), 'w', encoding='utf-8') as f:
            json.dump(datos, f, ensure_ascii=False, indent=1)

    vistas = [f['views'] for f in filas if isinstance(f.get('views'), int)]
    print('estadisticas: %d publicaciones (%d reels) · %s seguidores · vistas: total %d, mediana %s · %d con métricas%s' % (
        len(filas), sum(1 for f in filas if f['tipo'] == 'REELS'), cuenta.get('followers_count', '?'), sum(vistas),
        int(statistics.median(vistas)) if vistas else '?', sum(1 for f in filas if f['metricas']),
        (' (%d de la lectura anterior)' % reusadas) if reusadas else '') + (' · con el perfil' if pf else ' · sin el perfil'))


def _auto():
    import zoneinfo
    et = zoneinfo.ZoneInfo('America/New_York')
    dom = dt.datetime(2026, 12, 13, 14, 0, tzinfo=et)                    # domingo 2 PM ET
    iso = lambda t: t.astimezone(dt.timezone.utc).isoformat(timespec='seconds')
    assert toca(None, dom) == (True, '')
    assert toca(iso(dom - dt.timedelta(days=3)), dom)[0]                 # domingo, 3 días: se adelanta
    assert not toca(iso(dom - dt.timedelta(days=1)), dom)[0]             # domingo, pero leído ayer
    lun = dom + dt.timedelta(days=1)
    assert not toca(iso(lun - dt.timedelta(days=4)), lun)[0]             # lunes con 4 días: espera
    assert toca(iso(lun - dt.timedelta(days=7, hours=1)), lun)[0]        # 7 días: cualquier día
    assert toca(None, dt.datetime(2026, 12, 13, 4, 0, tzinfo=et)) == (False, 'de madrugada')
    assert toca('2026-12-12T18:33:48+00:00', dom)[0] is False             # lo leído a mano el sábado 12/12
    # lo viejo con números se reusa; lo nuevo, o sin números, se vuelve a pedir
    antes = {'a': {'id': 'a', 'metricas': True, 'views': 80, 'reach': 70, 'texto': 'x', 'likes': 3},
             'b': {'id': 'b', 'metricas': False}}
    viejo = {'id': 'a', 'timestamp': iso(dom - dt.timedelta(days=40))}
    assert reusable(viejo, antes, dom) == {'views': 80, 'reach': 70}, reusable(viejo, antes, dom)
    assert reusable(dict(viejo, timestamp=iso(dom - dt.timedelta(days=5))), antes, dom) is None
    assert reusable({'id': 'b', 'timestamp': viejo['timestamp']}, antes, dom) is None
    assert reusable(viejo, {}, dom) is None
    class R:
        def __init__(self, c, v): self.status_code, self.v = c, v
        def json(self): return {'data': [{'total_value': {'value': self.v}}]}
    dice = lambda u, params, timeout: R(400, None) if params['metric'] == 'website_clicks' else R(200, (params['until'] - params['since']) // 86400)
    q = perfil('x', '1', 't', dom, dice)
    assert q['d7']['profile_views'] == 7 and q['d28']['reach'] == 28 and q['d7_antes']['views'] == 7 and 'website_clicks' not in q['d7'], q
    assert perfil('x', '1', 't', dom, lambda *a, **k: R(500, None)) == {}
    print('ok · ig_estadisticas')


if __name__ == '__main__':
    if '--auto' in sys.argv:
        _auto()
    else:
        main()
