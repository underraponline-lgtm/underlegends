# -*- coding: utf-8 -*-
"""👥 LA LISTA DE MIEMBROS DE UN SERVIDOR, UNA VEZ POR CORRIDA (31/12/2026).

    python bot/miembros.py --auto    el self-check, sin red

Medido en la corrida de las 2:52 PM ET del 31/12: `escuchar` tarda 12 minutos y baja la MISMA lista de DRA nueve veces, y la de los
diecinueve servidores dos veces seguidas (45 s en «en qué servidores está cada uno» y 40 s en los apodos). Cada paso es un
proceso aparte y ninguno sabía lo del otro.

`pagina(s, gid, after)` contesta lo mismo que `s.get('…/guilds/<gid>/members')`: la respuesta de Discord, o la copia de esta
corrida. Quien la llama sigue igual (paginado, 429, errores): sólo cambia la línea del pedido.

⚠️ LA COPIA EXISTE SÓLO DENTRO DE UNA CORRIDA. La carpeta la pone `bot/pipeline.py` en `UL_MIEMBROS`, en el temporal del runner; sin
esa variable —a mano, el bot, una prueba— se le pregunta a Discord siempre. Vence a los `VENCE_S`: es de hace minutos, no de ayer.
⚠️ SÓLO SE GUARDA UN 200. Un 429 o un 403 no se copian: el que sigue pregunta de nuevo.
⚠️ Un paso que ve roles que OTRO paso puso en esta misma corrida los ve en la siguiente, media hora después.
🤐 Trae cuentas y apodos: vive en el temporal, nunca en `datos/`.
"""
import json
import os
import sys
import time

API = 'https://discord.com/api/v10'
VENCE_S = 20 * 60


class Copia:
    """Lo que usa quien pide: `status_code`, `ok`, `text`, `headers` y `json()`."""
    status_code, ok, text, headers = 200, True, '', {}

    def __init__(self, filas):
        self._filas = filas

    def json(self):
        return self._filas


def _donde(gid, after, limite):
    d = os.environ.get('UL_MIEMBROS')
    if not d or not (str(gid).isdigit() and str(after).isdigit()):
        return None
    return os.path.join(d, '%s_%s_%d.json' % (gid, after, limite))


def pagina(s, gid, after='0', limite=1000, timeout=60, ahora=None):
    """Una página de miembros, como la contesta Discord. Ver el encabezado."""
    p = _donde(gid, after, limite)
    if p:
        try:
            if (ahora or time.time()) - os.path.getmtime(p) < VENCE_S:
                with open(p, encoding='utf-8') as f:
                    return Copia(json.load(f))
        except (OSError, ValueError):
            pass
    r = s.get('%s/guilds/%s/members' % (API, gid), params={'limit': limite, 'after': after}, timeout=timeout)
    if p and r.status_code == 200:
        try:
            filas = r.json()
            if isinstance(filas, list):
                os.makedirs(os.path.dirname(p), exist_ok=True)
                with open(p + '.%d' % os.getpid(), 'w', encoding='utf-8') as f:
                    json.dump(filas, f)
                os.replace(p + '.%d' % os.getpid(), p)       # dos pasos a la vez no dejan una copia a medias
        except (OSError, ValueError):
            pass
    return r


def _self_check():
    import tempfile
    mal = []

    def ok(c, q):
        print('   %s %s' % ('ok' if c else '🔴', q))
        if not c:
            mal.append(q)

    class R:
        def __init__(self, st, d):
            self.status_code, self.d = st, d

        def json(self):
            return self.d

    class S:
        def __init__(self, *rs):
            self.rs, self.n = list(rs), 0

        def get(self, u, params=None, timeout=None):
            self.n += 1
            self.u, self.p = u, params
            return self.rs.pop(0)
    antes = os.environ.pop('UL_MIEMBROS', None)
    try:
        s = S(R(200, [1]), R(200, [2]))
        ok(pagina(s, '10', '0').json() == [1] and pagina(s, '10', '0').json() == [2] and s.n == 2, 'sin la carpeta, siempre a Discord')
        ok(s.u.endswith('/guilds/10/members') and s.p == {'limit': 1000, 'after': '0'}, 'el pedido es el de siempre')
        with tempfile.TemporaryDirectory() as d:
            os.environ['UL_MIEMBROS'] = os.path.join(d, 'm')
            s = S(R(429, {'retry_after': 1}), R(200, [{'user': {'id': '7'}}]), R(200, ['otra']), R(200, ['nueva']))
            ok(pagina(s, '10').status_code == 429, 'un 429 llega como está')
            a, b = pagina(s, '10'), pagina(s, '10')
            ok(a.json() == b.json() == [{'user': {'id': '7'}}] and b.status_code == 200 and b.ok and s.n == 2, 'la segunda vez, la copia')
            ok(pagina(s, '10', '7').json() == ['otra'] and s.n == 3, 'otra página es otra copia')
            ok(pagina(s, '10', ahora=time.time() + VENCE_S + 5).json() == ['nueva'] and s.n == 4, 'vencida, se pide de nuevo')
            ok(_donde('../x', '0', 1000) is None, 'un ID que no es un número no nombra un archivo')
    finally:
        os.environ.pop('UL_MIEMBROS', None)
        if antes is not None:
            os.environ['UL_MIEMBROS'] = antes
    print('\n   %s\n' % ('🔴 %d mal' % len(mal) if mal else 'todo bien'))
    return len(mal)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.exit(1 if _self_check() else 0)
