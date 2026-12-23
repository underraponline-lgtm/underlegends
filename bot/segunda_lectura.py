# -*- coding: utf-8 -*-
"""🔬 LA SEGUNDA LECTURA: donde el lector de llaves duda, una IA copia la llave y ✅ Decidir pregunta si la leyó bien.

    python bot/segunda_lectura.py --auto       el self-check, sin red
    python bot/segunda_lectura.py --resumen    cuántas propuso y cuántas estaban bien (sin nombres ni textos)

Dlx, 22/12/2026: «¿no sería más fácil si una IA revisara esas llaves?». 🔬 ES UNA PRUEBA, EN SOMBRA: el lector manda. Lo que
dice la IA no entra a `Entrada`, ni a los puntos, ni a ninguna decisión: sale como una pregunta más en ✅ Decidir, que sólo ve
Dlx, y su respuesta sirve para CONTAR ACIERTOS. A las 3 o 4 semanas, `--resumen` dice si vale la pena darle más lugar.

🔌 EL INTERRUPTOR es `PRENDIDA`, acá abajo. `False` y no se pregunta nada más (o `SEGUNDA_LECTURA=0` en una corrida suelta).

CUÁNDO SE LE PREGUNTA (`toca()`), y son las tres cosas:
  · la llave TERMINÓ: su final tiene ganador, su podio dice un campeón, o lleva `QUIETA_H` horas sin cambios;
  · el texto CAMBIÓ desde la última vez que se le preguntó (la huella `t` de cada una, en la memoria);
  · el propio código ve algo raro (`llave_ia.dudas()`: un renglón con un «vs» que no quedó en ninguna batalla, un campeón
    escrito que la final no tiene…). Eso no gasta nada. Un título o un nombre raro solos no alcanzan: la IA no bautiza a nadie.

⚠️ GASTA POCO: `TOPE_DIA` pedidos por día y `TOPE_CORRIDA` por corrida, a Cloudflare Workers AI (el mismo de ULAYA, con el
token que ya usa el ciclo). Cada uno, unas 11 de las 10.000 neuronas gratis del día. Groq no: es de los videos.

⚠️ NO FRENA NADA. Si Cloudflare no contesta o devuelve algo que no es un JSON, el lector sigue igual y se prueba en otra
corrida, hasta `INTENTOS` veces por texto.

🔒 LO QUE VIAJA A LA IA es el texto de la llave, que es público, con cada mención como `@M1`. EL REPO ES PÚBLICO: la memoria
(`datos/segunda_lectura.json`) guarda el mensaje, huellas y contadores, nunca un nombre ni un renglón, y el log dice cuántas.
"""
import datetime
import hashlib
import io
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, os.path.join(BASE, 'herramientas'), os.path.join(BASE, 'sheet'), BASE):
    if _p not in sys.path:
        sys.path.append(_p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

#: 🔌 el interruptor
PRENDIDA = True
MEMORIA = os.path.join(BASE, 'datos', 'segunda_lectura.json')
#: el tipo de la pregunta en `Pendientes` y ✅ Decidir, y su origen (sin «llaves»: con esa palabra se lee como una retenida)
TIPO = 'Segunda lectura'
ORIGEN = 'lector: segunda lectura (prueba)'
TOPE_DIA = 15
TOPE_CORRIDA = 4
#: segundos que se espera cada respuesta, e intentos por texto si falla
ESPERA = 40
INTENTOS = 3
#: horas sin cambios para darla por terminada aunque no diga campeón, y días hacia atrás que se miran
QUIETA_H = 12
DIAS = 7
#: las señales de `llave_ia.dudas()` que la IA puede contestar. Un nombre raro («Por definir», «MC1») no: es un lugar vacío, y
#: con llaves de verdad gastó pedidos sin proponer nada
SIRVEN = {'no_leida', 'renglon', 'campeon', 'ganador'}
#: las respuestas de ✅ Decidir -> cómo se cuenta
RESPUESTAS = {'Sí, la leyó bien': 'bien', 'No, la leyó mal': 'mal', 'Sólo en parte': 'parte'}


# ── la memoria ───────────────────────────────────────────────────────────
def leer(ruta=None):
    try:
        with io.open(ruta or MEMORIA, encoding='utf-8') as f:
            d = json.load(f)
    except (OSError, ValueError):
        d = {}
    d = d if isinstance(d, dict) else {}
    d.setdefault('uso', {})
    d.setdefault('llaves', {})
    return d


def guardar(d, ruta=None):
    with io.open(ruta or MEMORIA, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(d, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')


def _h(*xs):
    return hashlib.sha1('|'.join(str(x) for x in xs).encode('utf-8')).hexdigest()[:12]


def _ahora():
    return datetime.datetime.now(datetime.timezone.utc)


def _dia_et(ahora):
    """El día de la hora del este: el tope se renueva a la medianoche de la Liga."""
    try:
        from zoneinfo import ZoneInfo
        return ahora.astimezone(ZoneInfo('America/New_York')).strftime('%Y-%m-%d')
    except Exception:                                    # noqa: BLE001
        return (ahora - datetime.timedelta(hours=5)).strftime('%Y-%m-%d')


def _hace_h(h, ahora):
    """Horas desde la última vez que se tocó el mensaje, o `None` si no se sabe."""
    try:
        t = datetime.datetime.fromisoformat(str(h.get('editado') or h.get('cuando') or '').replace('Z', '+00:00'))
    except ValueError:
        return None
    return (ahora - (t if t.tzinfo else t.replace(tzinfo=datetime.timezone.utc))).total_seconds() / 3600


# ── cuándo ───────────────────────────────────────────────────────────────
def terminada(bats, texto, horas):
    """¿La llave ya terminó? La final con ganador, el podio con un nombre, o quieta. Pura."""
    import llave_ia as IA
    if any(b[0] == 'FINAL' and b[2] for b in bats) or (horas is not None and horas >= QUIETA_H):
        return True
    R = IA._renglones(texto)
    gente = {m for _r, ls, _g in bats for l in ls for m in IA.miembros(l) if len(m) >= 3 and not IA.CUPO.match(m)}
    return any(IA._en_podio(m, R, IA._CAMP, IA._SUB) for m in gente)


def toca(h, mem, ahora, leido=None):
    """`(señales, texto, huella, batallas)` si a esta llave hay que preguntarle ahora, o `None`. No gasta nada."""
    import llave_ia as IA
    crudo, mid = h.get('crudo'), str(h.get('msg_id') or '')
    if not crudo or not mid or h.get('imagen') or h.get('vidas') or h.get('fase_previa'):
        return None
    horas = _hace_h(h, ahora)
    if horas is None or horas > DIAS * 24:
        return None
    texto, _ids = IA.limpio(crudo)
    t, x = _h(texto), mem['llaves'].get(mid) or {}
    if x.get('t') == t and (x.get('que') != 'fallo' or x.get('intentos', 0) >= INTENTOS):
        return None
    leido = leido or IA.con_reglas(crudo)
    sen = sorted({s for s, _d in IA.dudas(crudo, leido) if s in SIRVEN})
    return (sen, texto, t, leido[1]) if sen and terminada(leido[1], texto, horas) else None


# ── qué propone, en palabras ─────────────────────────────────────────────
def _llano(s):
    """Un renglón o un nombre para leer: sin marcas de Discord ni emojis propios."""
    s = re.sub(r'@M\d+', 'una mención', re.sub(r':(\w+):', lambda m: ' vs ' if re.search('vs', m.group(1), re.I) else ' · ', str(s or '')))
    return re.sub(r'\s+', ' ', re.sub(r'[*_`~|>#]+', '', s)).strip(' ·-')


def original(lados, texto):
    """Lo que dice el mensaje en ese lugar: el renglón (o los renglones) donde están esos nombres."""
    import llave_ia as IA
    R = IA._renglones(texto)
    j = IA._juntos(lados, R)
    return ' / '.join(x for x in (_llano(l) for l, _k in (R[j[0]:j[0] + j[1] + 1] if j else [])) if x)[:140]


def propone(j, texto):
    """`[(clave de la batalla, clave de quién pasó, «el mensaje dice», «la IA entiende»)]` de lo que agrega `llave_ia.juntar()`."""
    out = []
    for nom, lados, ganan, _vez in j['suma']:
        g = ganan[0] if len(ganan) == 1 else ''
        out.append((_batalla(lados), _lado(g), original(lados, texto),
                    '%s%s' % (' vs '.join(_llano(l) for l in lados), ', y %s %s' % (_paso(nom), _llano(g)) if g else '')))
    for nom, lados, g, _por in j['ganador']:
        out.append((_batalla(lados), _lado(g), original(lados, texto), '%s, y %s %s' % (' vs '.join(_llano(l) for l in lados), _paso(nom), _llano(g))))
    if j['campeon'] and not out:
        out.append(('campeon', _lado(j['campeon']), del_podio(j['campeon'], texto), 'el campeón es %s' % _llano(j['campeon'])))
    return out


def _paso(ronda):
    return 'ganó' if ronda == 'FINAL' else 'pasó'


def del_podio(quien, texto):
    """El renglón del mensaje que dice que ése es el campeón, o `''`."""
    import llave_ia as IA
    return next((_llano(l)[:140] for l, k in IA._renglones(texto) if IA._en_podio(quien, [(l, k)], IA._CAMP, IA._SUB)), '')


def _lado(l):
    import llave_ia as IA
    return _h(*sorted(IA.miembros(l))) if l else ''


def _batalla(lados):
    return _h(*sorted(_lado(l) for l in lados))


def pregunta(nombre, cosas):
    """Lo que se lee en ✅ Decidir. Corto, en «tú» y sin palabras de programa."""
    vis = cosas[:3]
    p = ['%s entiende: «%s»' % ('El mensaje dice: «%s». La IA' % o if o else 'La IA', e) for _b, _g, o, e in vis]
    return ('Prueba: no cambia puntos. En esta llave el lector %s. %s%s. ¿La IA lo leyó bien?' % (
        'no encontró al campeón' if cosas[0][0] == 'campeon' else 'no entendió un renglón' if len(cosas) == 1 else 'no entendió %d renglones' % len(cosas), '. '.join(p),
        '. Y %d más' % (len(cosas) - 3) if len(cosas) > 3 else ''))


# ── si estaba bien ───────────────────────────────────────────────────────
def juicio(x, bats):
    """⚖️ `'bien'`, `'mal'` o `''` (todavía no se sabe) para lo que se propuso, contra lo que el lector lee HOY. Pura.

    Después de la propuesta la llave se corrige o al lector se le enseña ese formato. Si ahora lee las mismas batallas con los
    mismos que pasan, la IA tenía razón; si en alguna dice que pasó otro, no."""
    hoy = {_batalla(ls): _lado(g) for _r, ls, g in bats if g}
    hoy['campeon'] = next((_lado(g) for r, _ls, g in bats if r == 'FINAL' and g), '')
    cosas = x.get('cosas') or []
    if any(b in hoy and hoy[b] and g and hoy[b] != g for b, g in cosas):
        return 'mal'
    return 'bien' if cosas and all(hoy.get(b) and (not g or hoy[b] == g) for b, g in cosas) else ''


def contestada(ids, respuesta, ruta=None):
    """Lo que Dlx contestó en ✅ Decidir, a la memoria. Lo llama `decidir.aplicar()`. Su respuesta manda sobre la del lector."""
    d = leer(ruta)
    n = 0
    for x in d['llaves'].values():
        if x.get('id') in ids:
            x.update(juicio=RESPUESTAS[respuesta], por='Dlx')
            n += 1
    if n:
        guardar(d, ruta)
    return n


def id_de(detalle):
    """El id que lleva el detalle de la pregunta: «EVENTO · SV · 16/12 · lectura 1a2b3c4d5e6f»."""
    m = re.search(r' · lectura ([0-9a-f]{12})$', str(detalle or ''))
    return m.group(1) if m else ''


def ya_se_sabe(detalle, ruta=None):
    """Por qué esa pregunta ya no hace falta, o `''`. Lo lee `pendientes._resuelto_ya()`."""
    i = id_de(detalle)
    x = next((x for x in leer(ruta)['llaves'].values() if i and x.get('id') == i), None)
    return 'el lector ya lee esa llave: la IA la había leído %s' % x['juicio'] if x and x.get('por') == 'el lector' else ''


# ── una corrida ──────────────────────────────────────────────────────────
def correr(llaves, anotar=None, ruta=None, pedir=None, ahora=None):
    """🔬 Una corrida. Devuelve lo que anotó, `[(tipo, origen, detalle, texto)]`. Nunca levanta un error por la IA.

    `anotar` es `pendientes.anotar_varios`: si falla, esa llave se vuelve a preguntar en otra corrida.

    `llaves`: `[(hallazgo, evento, servidor, fecha, link)]`. `pedir(texto)` -> `(json | None, info)`."""
    if not PRENDIDA or os.environ.get('SEGUNDA_LECTURA') == '0':
        print('   🔬 segunda lectura: apagada')
        return []
    import llave_ia as IA
    ahora, d = ahora or _ahora(), leer(ruta)
    antes = json.dumps(d, sort_keys=True)
    pedir = pedir or (lambda t: IA.preguntar(t, 'cf', espera=ESPERA))
    dia, out, hechos, fallos, juzgadas = _dia_et(ahora), [], 0, 0, 0
    for h, ev, sv, fecha, link in llaves:
        mid = str(h.get('msg_id') or '')
        for x in [x for k, x in d['llaves'].items() if k.split(':')[0] == mid and x.get('que') == 'propuso' and not x.get('juicio')
                  and h.get('crudo')]:
            j = juicio(x, IA.con_reglas(h['crudo'])[1])
            if j:
                x.update(juicio=j, por='el lector')
                juzgadas += 1
        q = toca(h, d, ahora)
        # dos fallos seguidos: Cloudflare no está. No se espera más en esta corrida
        if not q or fallos >= 2 or hechos >= TOPE_CORRIDA or d['uso'].get(dia, 0) >= TOPE_DIA:
            continue
        sen, texto, t, bats = q
        hechos += 1
        d['uso'][dia] = d['uso'].get(dia, 0) + 1
        try:
            ia, info = pedir(texto)
        except (Exception, SystemExit):                  # noqa: BLE001  (sin el token, `subir_cartas.env()` sale con SystemExit)
            ia, info = None, {}
        viejo = d['llaves'].get(mid) or {}
        # 🔁 la llave cambió y se vuelve a preguntar: lo que se propuso antes se guarda aparte, o se perdería de la cuenta
        if viejo.get('que') == 'propuso':
            d['llaves']['%s:%s' % (mid, viejo['t'])] = viejo
        nuevo = {'t': t, 'dia': dia, 'sv': sv, 'senal': sen}
        if ia is None:
            fallos += 1
            nuevo.update(que='fallo', intentos=(viejo.get('intentos', 0) if viejo.get('t') == t else 0) + 1,
                         estado=(info or {}).get('estado') or 0)
            d['llaves'][mid] = nuevo
            continue
        try:
            j = IA.juntar(bats, IA.validar(ia, texto))
            cosas = propone(j, texto)
        except Exception:                                # noqa: BLE001  (un JSON válido con una forma que no es la pedida)
            fallos += 1
            nuevo.update(que='fallo', intentos=INTENTOS, estado=-1)
            d['llaves'][mid] = nuevo
            continue
        nuevo.update(que='propuso' if cosas else 'choca' if j['choca'] else 'nada')
        if cosas:
            nuevo.update(id=_h(mid, t), cosas=[[b, g] for b, g, _o, _e in cosas])
            out.append((TIPO, ORIGEN, '%s · %s · %s · lectura %s' % (ev, sv, fecha, nuevo['id']),
                        pregunta(ev, cosas) + (' · %s' % link if link else '')))
        d['llaves'][mid] = nuevo
    if out and anotar:
        try:
            anotar(out)
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ la segunda lectura no pudo anotar su pregunta (%s)' % type(e).__name__)
            for x in d['llaves'].values():
                if any(x.get('id') and x['id'] == id_de(q[2]) for q in out):
                    x.pop('cosas', None)
                    x.update(que='fallo', intentos=x.get('intentos', 0) + 1)
            out = []
    for k in sorted(d['uso'])[:-30]:
        del d['uso'][k]
    if json.dumps(d, sort_keys=True) != antes:
        guardar(d, ruta)
    if hechos or juzgadas:
        print('   🔬 segunda lectura: %d pedido(s) (%d hoy, de %d), %d propuesta(s), %d sin respuesta útil · %d que ahora se saben'
              % (hechos, d['uso'].get(dia, 0), TOPE_DIA, len(out), fallos, juzgadas))
    return out


def resumen(d=None):
    """Los aciertos, sin nombres: `{propuestas, bien, mal, parte, sin_saber, nada, choca, fallo, por_senal}`."""
    xs = list((d or leer())['llaves'].values())
    pr = [x for x in xs if x.get('que') == 'propuso']
    r = {'preguntadas': len(xs), 'propuestas': len(pr)}
    for k in ('bien', 'mal', 'parte'):
        r[k] = sum(x.get('juicio') == k for x in pr)
    r['sin_saber'] = sum(not x.get('juicio') for x in pr)
    for k in ('nada', 'choca', 'fallo'):
        r[k] = sum(x.get('que') == k for x in xs)
    r['por_senal'] = {s: [sum(x.get('juicio') == 'bien' for x in pr if s in x['senal']), sum(bool(x.get('juicio')) for x in pr if s in x['senal'])]
                      for s in sorted({s for x in pr for s in x['senal']})}
    return r


# ── self-check ───────────────────────────────────────────────────────────
def _self_check():
    import contextlib
    import tempfile
    import llave_ia as IA
    mal = []

    def ok(cond, que):
        print('   %s %s' % ('✅' if cond else '🔴', que))
        if not cond:
            mal.append(que)
    print('\n  segunda_lectura.py — self-check\n')
    tmp = os.path.join(tempfile.mkdtemp(), 'm.json')
    ahora = datetime.datetime(2026, 12, 23, 15, 0, tzinfo=datetime.timezone.utc)
    # «contra» no lo lee el lector de reglas: el renglón de Joel se pierde
    T = ('# CUARTOS\n[Ana] vs [Beto]\nJoel contra Diersis\n[Luz] vs [Teo]\n[Kai] vs [Mia]\n# SEMIFINALES\n[Ana] vs [Joel]\n[Luz] vs [Kai]\n'
         '# FINAL\n[Ana] vs [Luz]\n🥇 CAMPEÓN: Ana\nOrganiza <@123456789012345678>')
    H = {'crudo': T, 'msg_id': '777', 'cuando': '2026-12-23T12:00:00+00:00'}
    ok((toca(H, leer(tmp), ahora) or [0])[0] == ['renglon'], 'el renglón que el lector no puso en ninguna batalla da la señal')
    abierta = dict(H, crudo=T.split('# FINAL')[0])
    ok(toca(abierta, leer(tmp), ahora) is None, 'una llave sin terminar no se pregunta')
    ok(toca(dict(abierta, cuando='2026-12-22T12:00:00+00:00'), leer(tmp), ahora) is not None, 'quieta más de 12 horas, sí')
    ok(toca(dict(H, cuando='2026-12-01T12:00:00+00:00'), leer(tmp), ahora) is None, 'la de hace más de una semana, no')
    ok(toca(dict(H, crudo=T.replace(' contra ', ' vs ')), leer(tmp), ahora) is None, 'sin señal de duda, no')
    B = lambda *l, g: {'l': list(l), 'g': [g]}                                                                    # noqa: E731
    bien = {'rondas': [{'r': 'CUARTOS', 'b': [B('Ana', 'Beto', g='Ana'), B('Joel', 'Diersis', g='Joel'), B('Luz', 'Teo', g='Luz'), B('Kai', 'Mia', g='Kai')]},
                       {'r': 'SEMIFINALES', 'b': [B('Ana', 'Joel', g='Ana'), B('Luz', 'Kai', g='Luz')]}, {'r': 'FINAL', 'b': [B('Ana', 'Luz', g='Ana')]}],
            'campeon': 'Ana', 'sub': 'Luz'}
    visto, sal = [], io.StringIO()

    def pide(resp):
        return lambda t: (visto.append(t), (resp, {'estado': 200}))[1]

    def corre(h, resp, m=None, **k):
        with contextlib.redirect_stdout(sal):
            return correr([(h, 'COPA X', 'WOF', '23/12', 'https://discord.com/channels/1/2/777')], k.get('anotar'), m or tmp, pedir=pide(resp), ahora=k.get('ahora', ahora))
    q = corre(H, bien)
    ok(len(q) == 1 and q[0][0] == TIPO and 'Joel contra Diersis' in q[0][3] and 'Joel vs Diersis, y pasó Joel' in q[0][3]
       and 'no cambia puntos' in q[0][3] and q[0][3].endswith('/777') and id_de(q[0][2]),
       'la pregunta trae el renglón del mensaje, lo que entendió la IA y el link:  %s' % (q[0][3] if q else q))
    ok('123456789012345678' not in visto[0] and '@M1' in visto[0], 'a la IA no va ninguna cuenta')
    crudo = io.open(tmp, encoding='utf-8').read()
    ok(not re.search(r'(?i)joel|diersis|copa x', crudo + sal.getvalue()), 'ni la memoria ni el log dicen un nombre')
    ok(corre(H, bien) == [] and len(visto) == 1, 'el mismo texto no se pregunta dos veces')
    ok(juicio(leer(tmp)['llaves']['777'], IA.con_reglas(T.replace(' contra ', ' vs '))[1]) == 'bien'
       and juicio(leer(tmp)['llaves']['777'], IA.con_reglas(T)[1]) == ''
       and juicio(leer(tmp)['llaves']['777'], [('CUARTOS', ['Joel', 'Diersis'], 'Diersis')]) == 'mal',
       'cuando el lector la lee: igual, acertó; con otro que pasa, no; si no la lee, no se sabe')
    corre(dict(H, crudo=T.replace(' contra ', ' vs ')), None)
    ok(leer(tmp)['llaves']['777'].get('por') == 'el lector' and ya_se_sabe(q[0][2], tmp) and not ya_se_sabe('X · WOF · 23/12', tmp),
       'y la pregunta se cierra sola')
    ok(contestada({id_de(q[0][2])}, 'No, la leyó mal', tmp) == 1 and leer(tmp)['llaves']['777']['juicio'] == 'mal' and not ya_se_sabe(q[0][2], tmp),
       'lo que contesta Dlx manda')
    corre(dict(H, crudo=T.replace('Joel contra', 'Joel  contra').replace('[Kai] vs', '[Kay] vs')), bien, tmp + '9')
    corre(dict(H, crudo=T + '\nGracias a todos'), bien, tmp + '9')
    ok(resumen(leer(tmp + '9'))['propuestas'] == 2, 'si la llave cambia se vuelve a preguntar, y la propuesta de antes sigue en la cuenta')
    r = resumen(leer(tmp))
    ok((r['propuestas'], r['bien'], r['mal'], r['por_senal']) == (1, 0, 1, {'renglon': [0, 1]}), 'el resumen cuenta aciertos por señal')
    c = pregunta('COPA X', propone({'suma': [], 'ganador': [], 'campeon': 'Ana'}, T))
    ok('no encontró al campeón. El mensaje dice: «🥇 CAMPEÓN: Ana». La IA entiende: «el campeón es Ana»' in c, 'el campeón que falta, con el renglón del podio')
    # lo que falla no frena, y se prueba hasta INTENTOS veces
    t2 = tmp + '2'
    for _i in range(INTENTOS + 2):
        ok_ = corre(H, None, t2) == []
    n = len(visto)
    ok(ok_ and leer(t2)['llaves']['777']['intentos'] == INTENTOS and leer(t2)['uso'] == {'2026-12-23': INTENTOS}, 'sin JSON válido: nada, y a la tercera se deja')
    t3 = tmp + '3'
    for raro in ({'rondas': ['x']}, {'rondas': [{'r': 1, 'b': [{'l': 5}]}]}):
        ok(corre(dict(H, msg_id=str(len(raro)) + str(id(raro))), raro, t3) == [], 'un JSON con otra forma tampoco rompe')

    def explota(_t):
        raise OSError('sin red')
    with contextlib.redirect_stdout(sal):
        sin_red = correr([(H, 'X', 'WOF', '23/12', '')], None, tmp + '4', pedir=explota, ahora=ahora)
    ok(sin_red == [], 'sin red tampoco')

    def sin_token(_t):
        raise SystemExit('falta el token')
    muchas = [(dict(H, msg_id=str(i)), 'X', 'WOF', '23/12', '') for i in range(40)]
    with contextlib.redirect_stdout(sal):
        correr(muchas, None, tmp + '7', pedir=sin_token, ahora=ahora)
    ok(leer(tmp + '7')['uso'] == {'2026-12-23': 2}, 'ni sin el token, y a los dos fallos seguidos no espera más')
    ok(corre(H, bien, tmp + '8', anotar=explota) == [] and leer(tmp + '8')['llaves']['777']['que'] == 'fallo'
       and len(corre(H, bien, tmp + '8', anotar=lambda q: None)) == 1, 'si la pregunta no se pudo anotar, se vuelve a preguntar')
    # los topes
    n = len(visto)
    with contextlib.redirect_stdout(sal):
        correr(muchas, None, tmp + '5', pedir=pide(bien), ahora=ahora)
        uno = len(visto) - n
        for _i in range(6):
            correr(muchas, None, tmp + '5', pedir=pide(bien), ahora=ahora)
        dia = len(visto) - n
        correr(muchas, None, tmp + '5', pedir=pide(bien), ahora=ahora + datetime.timedelta(days=1))
    ok((uno, dia, len(visto) - n) == (TOPE_CORRIDA, TOPE_DIA, TOPE_DIA + TOPE_CORRIDA), '%d por corrida y %d por día' % (TOPE_CORRIDA, TOPE_DIA))
    os.environ['SEGUNDA_LECTURA'] = '0'
    with contextlib.redirect_stdout(sal):
        n = len(visto)
        nada = correr([(H, 'X', 'WOF', '23/12', '')], None, tmp + '6', pedir=pide(bien), ahora=ahora)
    ok(nada == [] and len(visto) == n and not os.path.exists(tmp + '6'), 'apagada no pregunta ni escribe')
    del os.environ['SEGUNDA_LECTURA']
    print('\n   %s\n' % ('todo bien' if not mal else '🔴 %d mal' % len(mal)))
    return len(mal)


if __name__ == '__main__':
    if '--auto' in sys.argv:
        raise SystemExit(1 if _self_check() else 0)
    if '--resumen' in sys.argv:
        print(json.dumps(resumen(), ensure_ascii=False, indent=1))
        raise SystemExit(0)
    print(__doc__)
