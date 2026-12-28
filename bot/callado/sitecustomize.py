# -*- coding: utf-8 -*-
"""🤐 «CALLAR TODO» EN EL CICLO (Dlx, 28/12/2026). Python carga este archivo solo al arrancar cuando la carpeta está en `PYTHONPATH`
(lo ponen los trabajos de `.github/workflows/`), así vale para los 96 programas que escriben en Discord sin tocar ninguno.

Antes del PRIMER mensaje nuevo a un canal (`POST channels/<id>/messages` o `/threads`) pregunta una vez los ajustes del Dashboard; si está
`bot_callado`, ese POST contesta 503 sin salir. Leer, editar y borrar siguen igual. Pasan los Logs y los mensajes privados a Dlx.
⚠️ Si no se pudo preguntar, se manda: un Worker caído no es «Dlx lo calló». Y nunca rompe un programa: todo va en su `try`."""
import os
import re
import sys

LOGS = '1504110449535483924'
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
RE = re.compile(r'^https://discord\.com/api/v\d+/channels/(\d+)/(messages|threads)(\?|$)')
RE_DM = re.compile(r'^https://discord\.com/api/v\d+/users/@me/channels$')
_e = {'callado': None, 'dm': set()}


def _token():
    p = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), '.env')
    if os.path.exists(p):
        with open(p, encoding='utf-8') as f:
            for x in f:
                if x.strip().startswith('DISCORD_TOKEN='):
                    return x.split('=', 1)[1].strip().strip('"\'')
    return os.environ.get('DISCORD_TOKEN') or ''


def callado(pedir):
    """Una vez por programa. `pedir(url, headers)` → la respuesta"""
    if _e['callado'] is None:
        _e['callado'] = False
        try:
            bot = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            if bot not in sys.path:
                sys.path.append(bot)
            import clave_ciclo
            r = pedir(WORKER + '/avisos/ajustes', {'x-lg-ciclo': clave_ciclo.clave(_token())})
            _e['callado'] = r.status_code == 200 and (r.json() or {}).get('bot_callado') is True
            if _e['callado']:
                print('🤐 el bot está callado desde el Dashboard: este programa no escribe en ningún servidor')
        except Exception:                                # noqa: BLE001
            pass
    return _e['callado']


def _poner(rq):
    real = rq.sessions.Session.request

    def request(self, method, url, *a, **k):
        u, m = str(url), str(method).upper()
        if m == 'POST':
            x = RE.match(u)
            if x and x.group(1) != LOGS and x.group(1) not in _e['dm'] \
                    and callado(lambda w, h: real(self, 'GET', w, headers=h, timeout=20)):
                r = rq.Response()
                r.status_code, r.url, r._content, r.encoding = 503, u, b'{"message": "callado", "code": 0}', 'utf-8'
                return r
        r = real(self, method, url, *a, **k)
        if m == 'POST' and RE_DM.match(u) and r.ok:
            try:
                _e['dm'].add(str(r.json().get('id')))
            except ValueError:
                pass
        return r
    rq.sessions.Session.request = request


class _Al:
    """Engancha `requests` recién cuando un programa lo importa: al que no lo usa no le cuesta nada"""
    def find_spec(self, nombre, path=None, target=None):
        if nombre != 'requests':
            return None
        sys.meta_path.remove(self)
        import importlib.util
        s = importlib.util.find_spec('requests')
        if s and s.loader:
            ej = s.loader.exec_module

            def exec_module(mod):
                ej(mod)
                try:
                    _poner(mod)
                except Exception:                        # noqa: BLE001
                    pass
            s.loader.exec_module = exec_module
        return s


sys.meta_path.insert(0, _Al())
