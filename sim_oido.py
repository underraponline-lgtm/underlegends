# -*- coding: utf-8 -*-
"""Prueba (sólo en la rama de prueba): un evento ya grabado pasa por bot/oido_vivo.py con el reloj corriendo. Imprime SÓLO cuentas."""
import collections, io, json, os, subprocess, sys, tempfile, time, wave
R = os.environ['GITHUB_WORKSPACE']; sys.path[:0] = [R + '/bot', R + '/m']; os.environ['UL_RAIZ'] = R
import numpy as np
import oir_host as O, oido_vivo as V, bajar_batallas as B, oir_evento as E1
from faster_whisper import BatchedInferencePipeline, WhisperModel
from faster_whisper.audio import decode_audio
ogg = subprocess.run(['node', '--input-type=module', '-e', "import {oggDe} from './grabador/oido_vivo.js'; process.stdout.write(oggDe(Array(100).fill(Buffer.from([0xfc,0xff,0xfe]))))"], cwd=R, capture_output=True, check=True).stdout
print('sim: el ogg del grabador se abre: %.2f s' % (len(decode_audio(io.BytesIO(ogg), sampling_rate=16000)) / 16000))
desde, TOPE = sys.argv[1], float(sys.argv[2]) * 60
Es = B.entregas(B.mensajes(B._token(), desde)); e, _ = B.la_de(Es, desde, '')
tmp = tempfile.mkdtemp()
def leer(a):
    f = os.path.join(tmp, a['id'] + '.json'); B.bajar(a['url'], f); return json.load(open(f, encoding='utf-8'))
habla = leer(e['habla']); bat = B.elegir(Es, e, leer)[0] or {}
fs = []
for i, a in enumerate(e['partes']):
    fs.append(os.path.join(tmp, '%03d.ogg' % i)); B.bajar(a['url'], fs[-1])
x = E1.audio(fs); akas = V._akas()
_, bs, gente, hosts, llave = O.entrada([], bat, habla, akas)
print('sim: %d batallas, %d host, %d min' % (len(bs), len(hosts), len(x) / 960000))
def wav(a, b):
    w = io.BytesIO(); z = wave.open(w, 'wb'); z.setnchannels(1); z.setsampwidth(2); z.setframerate(16000); z.writeframes(x[int(a * 16000):int(b * 16000)].tobytes()); z.close(); return w.getvalue()
F = []
for q, tr in (habla.get('habla') or {}).items():
    j = []
    for a, b in tr:
        if j and a - j[-1][1] <= 900: j[-1][1] = b
        else: j.append([a, b])
    for a, b in j:
        a, b = a / 1000, b / 1000
        rapea = any(z['desde'] <= a <= z['hasta'] for z in bs)
        c = a
        while c < b:
            d = min(b, c + 12)
            if rapea and b - a > 12: break
            if d - c >= .5: F.append({'g': 'g', 'q': str(q), 't': c, 'd': d - c, 'sale': d + .9})
            c = d
F.sort(key=lambda f: f['sale'])
m = BatchedInferencePipeline(WhisperModel(V.MODELO, device='cpu', compute_type='int8', cpu_threads=os.cpu_count() or 4))
pas, cubre = [], []
def ctx(t):
    pend, vistos = [], set()
    for k, b in enumerate(bs):
        if b['hasta'] <= t - 20: continue
        ks = {O.suena(l['n']) for l in b['lados']}
        if not ks & vistos: pend.append({'k': 'R:%d' % k, 'lados': [{'n': l['n'], 'ids': l['ids']} for l in b['lados']]})
        vistos |= ks
    return {'pend': pend, 'hosts': list(hosts), 'gente': {k: v[0] for k, v in gente.items() if v},
            'callar': [i for b in bs if b['desde'] + 15 < t < b['hasta'] for l in b['lados'] for i in l['ids']]}
s, cola, T, p, hs, tardo, n = V.Servidor(akas), [], 0.0, 0, [], [], collections.Counter()
real = time.time()
while T < min(TOPE, len(x) / 16000):
    while p < len(F) and F[p]['sale'] + 1.8 <= T: cola.append(F[p]); p += 1
    c = ctx(T); van, cola, ti = V.elegir(cola, T, hosts); n['tiradas'] += ti
    if not van: T += 3; continue
    for f in van: f['ogg'] = wav(f['t'], f['t'] + f['d'])
    t1 = time.time(); ws = V.escuchar(m, van, V.pistas(c), hosts); pas.append(time.time() - t1); T += pas[-1] + .5
    cubre.append(sum(any(f['t'] - .3 <= w['i'] <= f['t'] + f['d'] + .3 and w['q'] == f['q'] for w in ws) for f in van) / len(van))
    n['pasadas'] += 1; n['frases'] += len(van); tardo.append(T - van[-1]['t'] - van[-1]['d'])
    for h in s.entender(ws, c, T): hs.append((T, h))
tardo.sort()
print('sim: %s · retraso %.0f s la mitad, %.0f s nueve de cada diez · %.0f min de reloj' % (dict(n), tardo[len(tardo) // 2], tardo[int(len(tardo) * .9)], (time.time() - real) / 60))
pas.sort(); print('sim: cada pasada %.1f s la mitad, %.1f s nueve de cada diez · frases con alguna palabra: %.0f%%' % (pas[len(pas) // 2], pas[int(len(pas) * .9)], 100 * sum(cubre) / len(cubre)))
hasta = min(TOPE, len(x) / 16000)
print('sim: batallas en ese rato: %d · cambios dichos: %d · buscan a alguien: %d' % (sum(1 for b in bs if b['desde'] < hasta), sum(1 for _, h in hs if h.get('cambia')), sum(1 for _, h in hs if h['busca'])))
for M in (.54, .6, .65, .75):
    bien, mal, tarde, ya = [], [], [], set()
    for t, h in hs:
        k = int(h['k'][2:])
        if h['seg'] < M or h.get('cambia') or k in ya: continue
        ya.add(k); falta = round(bs[k]['desde'] - t)
        sig = next((j for j, b in enumerate(bs) if b['desde'] >= t - 40 and b['hasta'] > t), None)
        (tarde if bs[k]['desde'] < t - 40 else bien if k == sig else mal).append(falta)
    print('sim: seguridad %.2f · bien %d %s · mal %d %s · tarde %d' % (M, len(bien), sorted(bien), len(mal), sorted(mal), len(tarde)))
