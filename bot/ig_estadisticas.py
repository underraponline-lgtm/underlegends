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

Uso: python bot/ig_estadisticas.py            lee y deja el detalle en R2
     python bot/ig_estadisticas.py --local    además lo escribe en salida/ig_estadisticas.json (para probar)"""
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


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    import shorts_instagram as SI
    tok = SI._token()
    r = requests.get('%s/%s' % (SI.API, SI.IG), params={'fields': 'username,followers_count,follows_count,media_count',
                                                         'access_token': tok}, timeout=60)
    cuenta = r.json() if r.status_code == 200 else {}
    filas = []
    for m in publicaciones(SI.API, SI.IG, tok):
        n = numeros(SI.API, m, tok)
        filas.append(dict({
            'id': m['id'], 't': m.get('timestamp'), 'tipo': m.get('media_product_type') or m.get('media_type'),
            'formato': m.get('media_type'), 'link': m.get('permalink'), 'texto': (m.get('caption') or '')[:300],
            'likes': m.get('like_count'), 'comentarios': m.get('comments_count'), 'metricas': bool(n)}, **n))
    datos = {'leido': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'), 'cuenta': cuenta, 'posts': filas}

    sys.path.insert(0, os.path.join(BASE, 'bot'))
    import subir_cartas as SC
    SC.sesion().put('%s/objects/motor/ig_estadisticas.json' % SC.API, data=json.dumps(datos, ensure_ascii=False).encode(),
                    headers={'Content-Type': 'application/json'}, timeout=60)
    if '--local' in sys.argv:
        os.makedirs(os.path.join(BASE, 'salida'), exist_ok=True)
        with open(os.path.join(BASE, 'salida', 'ig_estadisticas.json'), 'w', encoding='utf-8') as f:
            json.dump(datos, f, ensure_ascii=False, indent=1)

    vistas = [f['views'] for f in filas if isinstance(f.get('views'), int)]
    print('estadisticas: %d publicaciones (%d reels) · %s seguidores · vistas: total %d, mediana %s · %d con métricas' % (
        len(filas), sum(1 for f in filas if f['tipo'] == 'REELS'), cuenta.get('followers_count', '?'), sum(vistas),
        int(statistics.median(vistas)) if vistas else '?', sum(1 for f in filas if f['metricas'])))


if __name__ == '__main__':
    main()
