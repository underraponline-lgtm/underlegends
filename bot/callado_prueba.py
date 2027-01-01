# -*- coding: utf-8 -*-
"""🤐 El self-check de «Callar todo» en el ciclo, sin red: python bot/callado_prueba.py --auto"""
import os
import re
import subprocess
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
COD = r'''
import sys, json, os
import requests, sitecustomize as S

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass
os.environ['DISCORD_TOKEN'] = 'de-prueba'
van = []
def falso(self, req, **k):
    van.append((req.method, req.url))
    r = requests.Response(); r.status_code = 200; r.url = req.url; r.request = req; r.encoding = 'utf-8'
    r._content = json.dumps({'bot_callado': CALLA} if '/avisos/ajustes' in req.url else {'id': '777'}).encode()
    return r
requests.sessions.Session.send = falso
D = 'https://discord.com/api/v10'
a = requests.post(D + '/channels/111/messages', json={}).status_code
b = requests.post(D + '/channels/' + S.LOGS + '/messages', json={}).status_code
requests.post(D + '/users/@me/channels', json={})
c = requests.post(D + '/channels/777/messages', json={}).status_code
d = requests.get(D + '/channels/111/messages').status_code
e = requests.patch(D + '/channels/111/messages/5', json={}).status_code
f = requests.post(D + '/channels/111/threads', json={}).status_code
preg = sum('/avisos/ajustes' in u for _, u in van)
print(json.dumps([a, b, c, d, e, f, preg]))
'''


def corre(calla):
    r = subprocess.run([sys.executable, '-c', 'CALLA = %s\n' % calla + COD], capture_output=True, text=True, encoding='utf-8',
                       env=dict(os.environ, PYTHONPATH=os.path.join(AQUI, 'callado'), PYTHONIOENCODING='utf-8'))
    return (r.stdout.strip().splitlines() or [r.stderr[-400:]])[-1]


if __name__ == '__main__':
    si, no = corre(True), corre(False)
    # la dirección del Worker tiene que ser la de alertar.py: con otra, el ciclo nunca se entera de que está callado
    lee = lambda f: re.search(r"^WORKER = '([^']+)'", open(os.path.join(AQUI, *f), encoding='utf-8').read(), re.M).group(1)
    misma = lee(['alertar.py']) == lee(['callado', 'sitecustomize.py'])
    ok = misma and si == '[503, 200, 200, 200, 200, 503, 1]' and no == '[200, 200, 200, 200, 200, 200, 1]'
    print('🤐 callar todo en el ciclo: ' + ('ok' if ok else '🔴 callado %s · hablando %s' % (si, no)))
    sys.exit(0 if ok else 1)
