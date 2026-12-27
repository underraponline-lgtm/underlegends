# -*- coding: utf-8 -*-
"""👂 LA MÁQUINA QUE OYE AL HOST EN VIVO (27/12/2026), para que «te toca» sepa a quién están llamando de verdad.

    python bot/oido_vivo.py --seguir           lo que corre .github/workflows/oido.yml mientras ULAYA graba
    python bot/oido_vivo.py --auto             el self-check, sin red ni modelo

El camino entero está en bot/oido_vivo.js. Acá: se piden las frases que mandó el grabador (cifradas; el Worker las borra al entregarlas), se
transcriben con nuestro propio programa (Whisper, en esta misma máquina), las lee `llamados()` de bot/oir_host.py contra las batallas que
faltan, y al Worker vuelven sólo HECHOS: qué batalla están llamando, a quién buscan y quién entra por quién.

🔒 LO QUE SE DICE NO SALE DE LA MEMORIA DE ESTA MÁQUINA: ni a un archivo, ni al registro (que es público), ni a otra empresa. El registro
lleva sólo cuentas: cuántas frases, cuánto tardó, cuántos llamados.

⏱️ UNA PASADA ES UNA VENTANA (27/12/2026). Whisper cobra por ventana de 30 s, no por segundo hablado: ~4,6 s cada una en esta máquina. Con
`WhisperModel.transcribe(word_timestamps=True, without_timestamps=True)` vuelve a empezar desde la última palabra oída, así que un solo paquete de
frases sueltas se leía muchas veces: ~50 s por pasada, 56 s de retraso. `BatchedInferencePipeline` con un solo tramo lee cada paquete UNA vez.

⏱️ LO VIEJO SE TIRA. Si se junta trabajo (dos eventos a la
vez, todos hablando), primero va lo de quien organiza y se tira lo de más de `VIEJA_S`: avisar tarde es peor que no avisar."""
import collections, hashlib, io, json, os, struct, sys, time

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQUI, os.path.dirname(AQUI)]
import oir_host as O                                       # noqa: E402

MODELO = 'large-v3-turbo'
SR = 16000
PISTA = 'Host de batallas de freestyle en Discord, en español. Tiempo. Réplica. Pasa a la siguiente ronda.'
#: cada cuánto se piden las frases y la llave (esto último es también el latido: LATIDO_VALE de oido_vivo.js son 90 s)
PIDE_S, LLAVE_S = 3, 30
#: cuánto audio entra en una pasada, lo que separa dos frases en ella, y lo más viejo que se escucha
RATO_S, AIRE_S, VIEJA_S = 27, .5, 45
#: lo más que puede escribir en una pasada: 27 s hablados rápido son ~150. Si se queda repitiendo, se corta acá y no a los 448 (el tope del modelo,
#: donde también entran los nombres: con más de ~190 podría pasarse y dar error)
TOPE_ESCRIBE = 180
#: cuánto se recuerda de lo dicho, para juntar un nombre con el de su rival (`MEMORIA_S` de oir_host.py son 25 s)
RECUERDA_S = 90
#: la misma batalla no se manda de nuevo antes de esto, salvo con más seguridad o si empiezan a buscar a alguien
REPITE_S = 20
#: sin nada grabándose en este rato, se va. Y el tope de un trabajo de Actions
QUIETO_S, TOPE_S = 10 * 60, 5 * 3600 + 45 * 60
CAMBIA_SEG = .7
VIGIA = 'https://liga-global-bot.liga-global-ul.workers.dev'


# ── lo que llega ─────────────────────────────────────────────────────────
def clave_oido(token):
    return hashlib.sha256(('lg-oido:' + (token or '')).encode('utf-8')).digest()


def trozos(cuerpo):
    """Los paquetes de `/avisos/oido-bajar`: `[largo u32][bytes]…`."""
    p, out = 0, []
    while p + 4 <= len(cuerpo):
        n, = struct.unpack('>I', cuerpo[p:p + 4])
        out.append(cuerpo[p + 4:p + 4 + n])
        p += 4 + n
    return out


def frases_de(trozo, clave):
    """`[{g, q, t, d, ogg}]` de un paquete cifrado del grabador (`paqueteDe()` de grabador/oido_vivo.js). `t` en segundos."""
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    b = AESGCM(clave).decrypt(trozo[:12], trozo[12:], None)
    n, = struct.unpack('>I', b[:4])
    cab, p, out = json.loads(b[4:4 + n].decode('utf-8')), 4 + n, []
    for f in cab['f']:
        out.append({'g': str(cab['g']), 'q': str(f['q']), 't': f['ms'] / 1000, 'd': f['d'] / 1000, 'ogg': b[p:p + f['n']]})
        p += f['n']
    return out


# ── qué se escucha ahora ─────────────────────────────────────────────────
def elegir(cola, ahora, hosts=()):
    """`(lo que va en esta pasada, lo que queda, cuántas se tiraron)`. Primero quien organiza, y de lo demás lo más nuevo; van en su orden. Pura."""
    hosts = {str(h) for h in hosts}
    vale = [f for f in cola if ahora - f['t'] - f['d'] <= VIEJA_S]
    van, largo = [], 0.0
    for f in sorted(vale, key=lambda f: (f['q'] not in hosts, -f['t'])):
        if largo and largo + f['d'] + AIRE_S > RATO_S:
            continue
        van.append(f)
        largo += f['d'] + AIRE_S
    ids = {id(f) for f in van}
    return sorted(van, key=lambda f: f['t']), [f for f in vale if id(f) not in ids], len(cola) - len(vale)


def pistas(ctx):
    """Los nombres de las batallas que siguen, para que Whisper los escriba bien. Sin banderas ni dibujitos."""
    out = []
    for b in ctx['pend'][:8]:
        for l in b['lados']:
            n = ' '.join(''.join(c if c.isalnum() or c in " .'-+&" else ' ' for c in l['n'] if ord(c) < 0x1F000).split())
            if n and n not in out:
                out.append(n)
    return ', '.join(out)[:400]


def escuchar(modelo, van, nombres, hosts=()):
    """Las palabras de las frases `van`, `[{w, i, f, q}]` con `i` en segundos de reloj. `modelo`: un `BatchedInferencePipeline`."""
    import numpy as np
    from faster_whisper.audio import decode_audio
    xs, donde, p = [], [], 0.0
    hosts = {str(h) for h in hosts}
    # quien organiza va adelante: si Whisper deja de escribir antes del final, lo que se pierde es lo de los demás
    for f in sorted(van, key=lambda f: (f['q'] not in hosts, f['t'])):
        try:
            y = decode_audio(io.BytesIO(f['ogg']), sampling_rate=SR)
        except Exception:                                   # noqa: BLE001 — una frase rota es una frase menos
            continue
        if len(y) < SR * .3 or np.percentile(np.abs(y), 99.8) < 2e-3:
            continue
        # cada uno a su volumen: el que habla bajito se oía como silencio al lado del que grita
        y = (y / max(3e-3, float(np.percentile(np.abs(y), 99.8))) * .7).clip(-1, 1).astype('float32')
        xs += [y, np.zeros(int(SR * AIRE_S), 'float32')]
        donde.append((p, p + len(y) / SR, f))
        p += len(y) / SR + AIRE_S
    if not xs:
        return []
    # 🔑 un solo tramo = una sola ventana (ver arriba). La misma llamada que oir_evento.py del motor
    ss, _ = modelo.transcribe(np.concatenate(xs[:-1]), language='es', word_timestamps=True, clip_timestamps=[{'start': 0, 'end': p - AIRE_S}], batch_size=1,
                              beam_size=1, temperature=0, no_speech_threshold=.8, without_timestamps=True, max_new_tokens=TOPE_ESCRIBE,
                              hotwords=nombres or None, initial_prompt=PISTA)
    out = []
    for s in ss:
        if s.no_speech_prob > .85 and s.avg_logprob < -.8:   # ruido: con varias ventanas lo descartaba el propio Whisper
            continue
        for w in s.words or []:
            m = (w.start + w.end) / 2
            a, _, f = min(donde, key=lambda z: 0 if z[0] <= m <= z[1] else min(abs(m - z[0]), abs(m - z[1])))
            out.append({'w': w.word.strip(), 'i': f['t'] + max(0.0, w.start - a), 'f': f['t'] + max(0.0, w.end - a), 'q': f['q']})
    return out


# ── lo que se entiende ───────────────────────────────────────────────────
def con_alias(pend, akas):
    """Las batallas que faltan, con los otros nombres de cada uno (`datos/t1_akas.json`)."""
    out = []
    for b in pend:
        ls = []
        for l in b['lados']:
            al = []
            for n in [l['n']] + [p for p in O.re.split(r'\s*(?:&|\+|/)\s*', l['n']) if p]:
                al += [a for a in (akas or {}).get(O.suena(n)) or [] if a not in al]
                if n != l['n'] and n not in al:
                    al.append(n)
            ls.append(dict(l, alias=al))
        out.append(dict(b, lados=ls))
    return out


class Servidor:
    """Lo que se viene diciendo en una llamada y lo que ya se mandó."""

    def __init__(self, akas=None):
        self.palabras, self.ya, self.akas = [], {}, akas or {}

    def entender(self, nuevas, ctx, ahora):
        """Suma las palabras y devuelve los hechos nuevos, `[{k, t (ms), seg, de, busca, cambia?}]`."""
        desde = min((w['i'] for w in nuevas), default=ahora)
        self.palabras = sorted([w for w in self.palabras if ahora - w['i'] <= RECUERDA_S] + nuevas, key=lambda w: w['i'])
        if not nuevas or not ctx['pend']:
            return []
        base = self.palabras[0]['i']
        ws = [dict(w, i=w['i'] - base, f=w['f'] - base) for w in self.palabras]
        pend = con_alias(ctx['pend'], self.akas)
        out = []
        # ⏱️ lo que se sumó pudo completar una frase de antes: se miran los llamados desde un poco antes de lo nuevo
        for e in O.llamados(ws, pend, ctx.get('hosts') or (), ctx.get('callar') or ()):
            t = base + e['i']
            if t < desde - 8 or not self.toca(e['k'], t, e['seg'], bool(e['busca'])):
                continue
            out.append({'k': e['k'], 't': int(t * 1000), 'seg': e['seg'], 'de': e['de'], 'busca': e['busca']})
        for c in self.cambios(ws, pend, ctx):
            t = base + c['i']
            if t >= desde - 8 and self.ya.get(('cambia', c['k'], c['entra'])) is None:
                self.ya[('cambia', c['k'], c['entra'])] = t
                out.append({'k': c['k'], 't': int(t * 1000), 'seg': c['seg'], 'de': 'host', 'busca': [], 'cambia': {'sale': c['sale'], 'entra': c['entra']}})
        return out

    def toca(self, k, t, seg, busca):
        a = self.ya.get(k)
        if a and t - a[0] < REPITE_S and seg <= a[1] and (a[2] or not busca):
            return False
        self.ya[k] = (t, max(seg, a[1]) if a and t - a[0] < REPITE_S else seg, busca or bool(a and a[2] and t - a[0] < REPITE_S))
        return True

    def cambios(self, ws, pend, ctx):
        """«Entra X por Y», dicho por quien organiza, con los dos reconocidos: Y en una sola batalla y X con su cuenta en la llamada."""
        hosts = {str(h) for h in ctx.get('hosts') or ()}
        gente = {str(q): [n] for q, n in (ctx.get('gente') or {}).items()}
        suyas = [w for w in ws if w['q'] in hosts]
        if not suyas or not gente:
            return []
        lados = collections.defaultdict(list)
        for b in pend:
            for j, l in enumerate(b['lados']):
                lados[l['n']].append((b['k'], j, set(l.get('ids') or [])))
        out = []
        for x in O.hechos(suyas, (), gente, hosts, list(lados)):
            if x['t'] != 'reemplazo' or x['seg'] < CAMBIA_SEG or x.get('duda') or not x.get('a') or not x.get('b'):
                continue
            q = [i for i, ns in gente.items() if O.suena(ns[0]) == O.suena(x['a'])]
            s = [z for n, zs in lados.items() if O.suena(n) == O.suena(x['b']) for z in zs]
            if len(q) == 1 and len(s) == 1 and q[0] not in s[0][2]:
                out.append({'k': s[0][0], 'sale': s[0][1], 'entra': q[0], 'seg': x['seg'], 'i': x['min'] * 60})
        return out


# ── el trabajo ───────────────────────────────────────────────────────────
def _akas():
    try:
        return O.akas(json.load(open(os.path.join(os.path.dirname(AQUI), 'datos', 't1_akas.json'), encoding='utf-8')).get('grilla'))
    except Exception:                                       # noqa: BLE001
        return {}


def _token():
    if os.environ.get('DISCORD_TOKEN'):
        return os.environ['DISCORD_TOKEN']
    for l in open(os.path.join(os.path.dirname(AQUI), '.env'), encoding='utf-8'):
        if l.startswith('DISCORD_TOKEN='):
            return l.split('=', 1)[1].strip().strip('"\'')
    return ''


def seguir():
    import requests
    from faster_whisper import BatchedInferencePipeline, WhisperModel
    from clave_ciclo import clave
    token = _token()
    s, cab, cl = requests.Session(), {'x-lg-ciclo': clave(token)}, clave_oido(token)
    modelo = BatchedInferencePipeline(WhisperModel(MODELO, device='cpu', compute_type='int8', cpu_threads=os.cpu_count() or 4))
    akas, t0 = _akas(), time.time()
    ctx, ctx_t, movio = {}, 0, time.time()
    colas, svs = collections.defaultdict(list), {}
    n, contado, tardo, pasada = collections.Counter(), time.time(), [], []
    print('👂 lista: el programa cargó en %.0f s' % (time.time() - t0), flush=True)
    while time.time() - t0 < TOPE_S:
        ahora = time.time()
        if ahora - ctx_t >= LLAVE_S:
            ctx_t = ahora
            try:
                d = s.get(VIGIA + '/avisos/oido-ctx', headers=cab, timeout=10).json()
                ctx = {str(x['g']): x for x in d.get('g') or []}
                if d.get('v'):
                    movio = ahora
            except Exception as e:                          # noqa: BLE001
                n['sin_llave'] += 1
                if n['sin_llave'] % 20 == 1:
                    print('⚠️ el Worker no dio la llave:', type(e).__name__, flush=True)
        if ahora - movio > QUIETO_S:
            print('👋 hace %d min que no se graba nada' % (QUIETO_S // 60))
            break
        try:
            r = s.get(VIGIA + '/avisos/oido-bajar', headers=cab, timeout=15)
            for t in trozos(r.content) if r.status_code == 200 else []:
                try:
                    for f in frases_de(t, cl):
                        colas[f['g']].append(f)
                        n['frases'] += 1
                except Exception:                           # noqa: BLE001 — con otra clave o cortado: no es para nosotros
                    n['rotos'] += 1
        except Exception:                                   # noqa: BLE001
            n['fallas'] += 1
        # sin llave de ese servidor no hay a quién buscar: lo que se habló ahí ni se escucha
        for g in [g for g in colas if g not in ctx or not colas[g]]:
            n['sin_batallas'] += len(colas.pop(g))
        if colas:
            g = min(colas, key=lambda g: min(f['t'] for f in colas[g]))
            van, colas[g], tiradas = elegir(colas[g], time.time(), ctx[g].get('hosts') or ())
            n['tiradas'] += tiradas
            if van:
                t1 = time.time()
                ws = escuchar(modelo, van, pistas(ctx[g]), ctx[g].get('hosts') or ())
                pasada.append(time.time() - t1)
                hs = svs.setdefault(g, Servidor(akas)).entender(ws, ctx[g], time.time())
                n['pasadas'] += 1
                tardo.append(time.time() - van[-1]['t'] - van[-1]['d'])
                if hs:
                    n['llamados'] += len(hs)
                    try:
                        r = s.post(VIGIA + '/avisos/oido-hechos', headers=cab, json={'g': g, 'llave': ctx[g]['llave'], 'hechos': hs}, timeout=20)
                        if r.status_code != 200:
                            n['no_entraron'] += len(hs)
                    except Exception:                       # noqa: BLE001
                        n['no_entraron'] += len(hs)
        else:
            time.sleep(PIDE_S)
        if time.time() - contado > 600:
            contado = time.time()
            med = sorted(tardo)[len(tardo) // 2] if tardo else 0
            print('👂 %s · del que habla a entenderlo: %.0f s (la mitad) · cada pasada: %.0f s' % (dict(n), med, sorted(pasada)[len(pasada) // 2] if pasada else 0), flush=True)
            tardo, pasada = [], []
    print('👂 fin: %s' % dict(n))


# ── el self-check ────────────────────────────────────────────────────────
def _self_check():
    malas = []

    def ok(c, que, extra=''):
        print(('  ✅ ' if c else '  ❌ ') + que + ('' if c else '   ' + str(extra)[:300]))
        if not c:
            malas.append(que)
    print('\n👂 oido_vivo: lo que dice el host, en vivo\n')
    ok(trozos(struct.pack('>I', 3) + b'abc' + struct.pack('>I', 1) + b'z') == [b'abc', b'z'] and trozos(b'') == [], 'los paquetes se separan')
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        c = json.dumps({'g': '9', 'f': [{'q': '1', 'ms': 5000, 'd': 900, 'n': 2}, {'q': '2', 'ms': 7000, 'd': 800, 'n': 3}]}).encode()
        z = b'\0' * 12 + AESGCM(clave_oido('tok')).encrypt(b'\0' * 12, struct.pack('>I', len(c)) + c + b'aabbb', None)
        f = frases_de(z, clave_oido('tok'))
        ok([x['ogg'] for x in f] == [b'aa', b'bbb'] and f[1]['t'] == 7 and f[0]['q'] == '1', 'cada frase con su dueño, su hora y su audio', f)
        try:
            frases_de(z, clave_oido('otro'))
            ok(False, '🔒 con otra clave no se abre')
        except Exception:                                   # noqa: BLE001
            ok(True, '🔒 con otra clave no se abre')
    except ImportError:
        print('  ⓘ sin cryptography: el cifrado no se prueba')
    F = lambda q, t, d=3: {'g': '9', 'q': q, 't': t, 'd': d, 'ogg': b''}
    van, quedan, tir = elegir([F('1', 0), F('1', 60, 12), F('2', 75, 12), F('h', 80, 10)], 95, ['h'])
    ok([f['q'] for f in van] == ['2', 'h'] and [f['t'] for f in quedan] == [60] and tir == 1, 'si no entra todo: quien organiza, lo más nuevo, y lo viejo se tira', (van, quedan, tir))
    P = [{'k': 'Cuartos:0', 'lados': [{'n': 'Makmar 🇻🇪', 'ids': ['1']}, {'n': 'Nunber', 'ids': ['2']}]},
         {'k': 'Cuartos:1', 'lados': [{'n': 'Kilo', 'ids': ['3']}, {'n': 'Zafra', 'ids': ['4']}]}]
    C = {'pend': P, 'hosts': ['9'], 'gente': {'1': 'Makmar', '5': 'Molusko', '9': 'El Host'}, 'callar': []}
    ok('Makmar' in pistas(C) and '🇻' not in pistas(C), 'a Whisper se le pasan los nombres, sin banderas', pistas(C))
    s, W, T = Servidor(), O._w, 1.8e9
    h = s.entender(W('siguiente batalla Kilo contra Zafra', T, '9'), C, T + 8)
    ok(len(h) == 1 and h[0]['k'] == 'Cuartos:1' and h[0]['de'] == 'host' and h[0]['seg'] >= .75 and abs(h[0]['t'] / 1000 - T) < 5, 'el host llama a una batalla: un hecho, con su hora', h)
    ok(s.entender(W('Kilo contra Zafra', T + 10, '9'), C, T + 16) == [], 'lo repite enseguida: no se manda otra vez')
    h = s.entender(W('Zafra estas', T + 18, '9'), C, T + 24)
    ok(len(h) == 1 and h[0]['busca'] == [1], 'y si empieza a buscar a uno, sí', h)
    ok(s.entender(W('Makmar contra Nunber siguiente', T + 90, '1'), dict(C, callar=['1']), T + 95) == [], 'lo de quien está rapeando no llama a nadie')
    s = Servidor()
    h = s.entender(W('Cambia Nunber por Molusko, hermano.', T, '9'), C, T + 8)
    c = [x for x in h if x.get('cambia')]
    ok(len(c) == 1 and c[0]['k'] == 'Cuartos:0' and c[0]['cambia'] == {'sale': 1, 'entra': '5'}, '«cambia Y por X»: quién sale y quién entra', h)
    ok(not [x for x in Servidor().entender(W('Cambia Nunber por Molusko, hermano.', T, '1'), C, T + 8) if x.get('cambia')], 'pero sólo si lo dice quien organiza')
    ok(all('txt' not in x and 'w' not in x for x in h), '🔒 lo que se dijo no sale: sólo hechos')
    print('\n%s\n' % ('✅ todo bien' if not malas else '❌ %d mal' % len(malas)))
    return 1 if malas else 0


if __name__ == '__main__':
    if '--auto' in sys.argv:
        sys.exit(_self_check())
    if '--seguir' in sys.argv:
        seguir()
    else:
        print(__doc__)
