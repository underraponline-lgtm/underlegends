# -*- coding: utf-8 -*-
"""☁️ Lo que el workflow `animar` lleva y trae de R2: `baja|sube|borra <qué> [archivo]`, del video que dice ID.

El nombre va firmado con el token del bot (el almacén se puede leer desde fuera) y nunca se imprime. `borra` sólo toca lo del
propio workflow: el paquete y los tramos, no el video terminado.
    python herramientas/nube_r2.py --auto      el self-check, sin red"""
import hashlib, hmac, os, re, sys, time

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def clave(id_, que, token):
    """La misma cuenta que `nube_lleva.py` del motor: si se cambia una, se cambia la otra."""
    if not re.fullmatch(r'[0-9a-f]{12}', id_ or '') or not re.fullmatch(r'paquete|video|tramo\d{1,2}', que or ''):
        sys.exit('✗ pedido mal escrito')
    return 'motor/nube/%s' % hmac.new(token.encode(), ('nube:%s:%s' % (id_, que)).encode(), hashlib.sha256).hexdigest()[:40]


def main(que, cual, archivo=None):
    sys.path[:0] = [RAIZ, os.path.join(RAIZ, 'bot')]
    import subir_cartas as SC
    s, k = SC.sesion(), clave(os.environ.get('ID'), cual, SC.env('DISCORD_TOKEN'))
    if que == 'borra' and cual == 'video': sys.exit('✗ el video terminado no se borra acá')
    for vez in range(4):
        try:
            u = '%s/objects/%s' % (SC.API, k)
            if que == 'baja': r = s.get(u, timeout=300)
            elif que == 'sube': r = s.put(u, data=open(archivo, 'rb'), headers={'Content-Type': 'application/octet-stream'}, timeout=300)
            else: r = s.delete(u, timeout=60)
            if r.ok: break
            mal = 'R2 contestó %d' % r.status_code
        except OSError as e:
            mal = type(e).__name__
        time.sleep(5 * (vez + 1))
    else:
        sys.exit('✗ %s %s: %s' % (que, cual, mal))
    if que == 'baja': open(archivo, 'wb').write(r.content)
    print('· %s %s%s' % (que, cual, ' · %.1f MB' % (os.path.getsize(archivo) / 1e6) if archivo else ''))


if __name__ == '__main__':
    if '--auto' in sys.argv:
        a = clave('0123456789ab', 'paquete', 't'); assert a.startswith('motor/nube/') and len(a) == 51 and a != clave('0123456789ab', 'video', 't')
        for m in (('x', 'video'), ('0123456789ab', '../x'), ('0123456789ab', 'tramo100')):
            try: clave(*m, 't')
            except SystemExit: continue
            raise AssertionError(m)
        print('ok · nube_r2')
    else:
        main(*sys.argv[1:])
