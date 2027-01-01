# -*- coding: utf-8 -*-
"""🏆 EL CAMPEÓN DE CADA PLAZA EN EL RANKING GLOBAL: lo que cuenta la propia plaza en su Instagram.

    python bot/global_campeones.py --ver     baja los textos y dice qué finales tienen campeón y por qué post
    python bot/global_campeones.py --auto    self-check sin red

31/12/2026. Los títulos de YouTube dicen quién llegó a la final y casi nunca quién la ganó: 122 de 125 finales no tenían
campeón, así que nadie de plaza sumaba el título. Dlx: «hay cuentas de Instagram que tienen información reciente». Los
textos los baja el motor privado (`campeones_ig.py`, una vez por día) a R2: aquí sólo se emparejan, y al repo va el
campeón con el link del post, nunca el texto.

⚠️ NO SE ADIVINA. Un campeón entra sólo si:
  · el post es de una cuenta de ESA plaza (`ig` en `datos/global_canales.json`) y de esos días;
  · el mismo post nombra a LOS DOS finalistas (así no se confunde con otra fecha que ganó la misma persona);
  · lo que dice señala a uno solo («X campeón… en la final contra Y»), y ningún otro post dice lo contrario.
Si falta algo, la final queda sin ganador, como hasta ahora.
"""
import datetime as dt
import io
import json
import os
import re
import sys
import unicodedata

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
sys.path.insert(0, os.path.dirname(AQUI))
from comun import claves                                 # noqa: E402

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

CANALES = os.path.join(os.path.dirname(AQUI), 'datos', 'global_canales.json')
RESULTADOS_R2 = 'motor/plazas/resultados.json'
ANTES, DESPUES = 25, 14         # días: el video sale después de la fecha, y a veces su día es aproximado


# ── leer un texto ───────────────────────────────────────────────
def plano(s):
    """Sin tildes, sin letras de adorno (𝗖𝗔𝗠𝗣𝗘𝗢́𝗡) y en minúscula; las medallas y el 🆚 se quedan como palabras."""
    s = unicodedata.normalize('NFKC', str(s or ''))
    for a, b in (('🥇', ' _oro_ '), ('🥈', ' _plata_ '), ('🥉', ' _bronce_ '), ('🆚', ' vs ')):
        s = s.replace(a, b)
    s = unicodedata.normalize('NFD', s.lower())
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9ñ_.,:;!?\n@-]+', ' ', s)


def marcar(texto, a, b):
    """El texto con cada finalista cambiado por `<A>` o `<B>`. Reconoce el nombre suelto, el de dos palabras y el que
    va dentro de su cuenta («kg.oficial.rap», «lokofree_oficial»); con menos de 4 letras, sólo si es la palabra entera."""
    quien = {'A': claves.clave(a), 'B': claves.clave(b)}
    if not quien['A'] or not quien['B'] or quien['A'] in quien['B'] or quien['B'] in quien['A']:
        return ''
    t, out, i = plano(texto).split(), [], 0
    ks = [claves.clave(w) for w in t]
    while i < len(t):
        paso, marca = 1, None
        for m, q in quien.items():
            trozos = [claves.clave(x) for x in re.split(r'[^a-z0-9ñ]+', t[i])]
            if ks[i] == q or q in trozos or (len(q) >= 4 and q in ks[i]):
                marca = m
            else:
                for n in (2, 3):                          # «jc snake», «el hugo», «libre pensamiento»
                    if len(t) >= i + n and ''.join(ks[i:i + n]) == q and all(ks[i:i + n]):
                        marca, paso = m, n
            if marca:
                break
        if marca:
            if not out or out[-1] != '<%s>' % marca:      # «KG kg.oficial.rap» es uno solo
                out.append('<%s>' % marca)
            fin = t[i + paso - 1][-1]
            if fin in ',;:.!?':
                out.append(fin)
        else:
            out.append(t[i])
        i += paso
    return ' '.join(out)


# entre el nombre y lo que se dice de él no puede haber otro finalista, ni otra frase, ni una pregunta («¿quién campeona?»)
_LIBRE = r'(?:(?!<[AB]>|\?|[.;] |\bquien\b|\bsub ?campeon|_plata_|_bronce_).){0,%d}?'
_PALABRAS = r'(?:(?!(?:y|e|a|vs|contra|ante) )[^\s<]+ ){0,%d}'      # «campeón internacional 2026 KG», no «campeón y KG»
_PIERDE = [
    r'_plata_ (?:[^\s<]+ )?<X>',                          # «🥈 yakushpip0.8 PIPE»: su cuenta y después su nombre
    r'\bsub ?campeon(?:es)?\b ?:? ?' + _LIBRE % 12 + '<X>',
    r'<X>' + _LIBRE % 30 + r'(?:\bsub ?campeon|\bsegundo (?:lugar|puesto)|_plata_ ?(?:$|[.,!]))',
    r'\b(?:final|batallon|batalla|duelo|replica)\b' + _LIBRE % 45 + r'\b(?:contra|versus|vs|ante|frente a|sobre) <X>',
    r'\bfinal\b' + _LIBRE % 14 + r'\ba(?: la (?:revelacion|sorpresa)' + _LIBRE % 20 + r')? <X>',
    r'\bfinal\W+(?:contra|vs|ante) <X>',
    r'\b(?:venc|gan|derrot|super|elimin)[a-z]*\b' + _LIBRE % 25 + r'\ba <X>',
    r'\b(?:impuso|impon[a-z]*|imponiendose)\b' + _LIBRE % 40 + r'\b(?:a|ante|frente a|sobre|contra) <X>',
]
_GANA = [
    r'_oro_ ?<X>',
    r'<X>' + _LIBRE % 60 + r'\b(?:bi|tri|tetra|penta)?campeon(?:a)?\b',
    r'\b(?:bi|tri|tetra|penta)?campeon(?:a)?\b ?:? ?' + _PALABRAS % 4 + '<X>',
    r'\bganador(?:a)?\b ?:? ?' + _PALABRAS % 3 + '<X>',
    r'<X>' + _LIBRE % 25 + r'\bganador(?:a)?\b',
    r'<X>' + _LIBRE % 40 + r'\b(?:(?:logro|volvio a|vuelve a) (?:ganar|adueñarse|coronarse)|se coron[a-z]+|se consagr[a-z]+|campeono|se quedo con|gano la|'
    r'gana la|se lle(?:va|vo) (?:el (?:titulo|primer)|la (?:fecha|corona|victoria|final|medalla)))\b',
]
# lo que se ganó en equipo no dice quién ganó la final de uno contra uno
_EN_EQUIPO = re.compile(r'\b(?:campeones|ganadores|equipazo|(?:pandilla|dupla|trio|pareja)s? (?:campeona|ganadora|campeon|ganador)|[2-9] ?vs ?[2-9])\b')
_HAY = re.compile(r'campeon|ganador|coron|titulo|medalla|victoria|\bgan(?:o|a|ar)\b|venci|impuso')


def _sitios(patrones, m, t):
    """Los lugares del texto donde `m` cumple alguno: el sitio es el de su marca, para poder descontar los que pierde."""
    out = set()
    for p in patrones:
        for x in re.finditer(p.replace('<X>', '(<%s>)' % m), t):
            out.add(x.start(1))
    return out


def gana_en(texto, a, b):
    """`'a'`, `'b'` o `None`: quién ganó la final entre `a` y `b` según UN post."""
    t = marcar(texto, a, b)
    if '<A>' not in t or '<B>' not in t or not _HAY.search(t) or _EN_EQUIPO.search(t):
        return None
    voto = {}
    for m in 'AB':
        pierde = _sitios(_PIERDE, m, t)
        voto[m] = (len(_sitios(_GANA, m, t) - pierde), len(pierde))
    a_gana = (voto['A'][0] > 0 and voto['A'][1] == 0) and voto['B'][0] == 0
    b_gana = (voto['B'][0] > 0 and voto['B'][1] == 0) and voto['A'][0] == 0
    return 'a' if a_gana and not b_gana else 'b' if b_gana and not a_gana else None


# ── emparejar ───────────────────────────────────────────────────
def cuentas_de(evento_id, canales):
    """Las cuentas de la plaza de un evento. El id es `yt-<slug>-…` y un slug puede empezar como otro: gana el más largo."""
    c = max((c for c in canales if evento_id.startswith('yt-%s-' % c['slug'])), key=lambda c: len(c['slug']), default=None)
    return list((c or {}).get('ig') or [])


def campeon(b, posts):
    """`(lado, link)` del campeón de la final `b` según los posts de su plaza; `(None, '')` si no está claro."""
    try:
        f = dt.date.fromisoformat(b['evento']['fecha'])
    except (KeyError, TypeError, ValueError):
        return None, ''
    votos = {}
    for p in posts:
        try:
            d = (dt.date.fromisoformat(p[0]) - f).days
        except (TypeError, ValueError, IndexError):
            continue
        if -ANTES <= d <= DESPUES:
            g = gana_en(p[2], b['a']['nombre'], b['b']['nombre'])
            if g:
                votos.setdefault(g, []).append((abs(d), p[1]))
    if len(votos) != 1:
        return None, ''
    g, xs = next(iter(votos.items()))
    return g, min(xs)[1]


def poner(batallas, textos, canales, previas=()):
    """Pone el campeón en las finales que no lo tienen. Devuelve cuántas. Una final que ayer lo tuvo y hoy no se puede
    volver a comprobar (la plaza borró el post, R2 no contestó) lo conserva, si siguen siendo los mismos dos."""
    antes = {b['id']: b for b in previas or [] if b.get('campeon_ig')}
    n = 0
    for b in batallas:
        if b.get('fuente') != 'youtube' or b.get('ronda') != 'final' or b.get('gana'):
            continue
        posts = [p for h in cuentas_de(b['evento']['id'], canales) for p in (textos.get(h) or {}).get('p') or []]
        g, link = campeon(b, posts)
        v = antes.get(b['id'])
        if not g and v and [v[s]['nombre'] for s in 'ab'] == [b[s]['nombre'] for s in 'ab']:
            g, link = v['gana'], v['campeon_ig']
        if g:
            b['gana'], b['campeon_ig'] = g, link
            n += 1
    return n


def _canales():
    with io.open(CANALES, encoding='utf-8') as f:
        return json.load(f)['canales']


def bajar():
    """Los textos guardados en R2. Sin credencial o sin red, vacío: el ranking sale igual, con los campeones de ayer."""
    try:
        import subir_cartas as SC
        r = SC.sesion().get('%s/objects/%s' % (SC.API, RESULTADOS_R2), timeout=30)
        d = r.json() if r.status_code == 200 else {}
        return d if isinstance(d, dict) else {}
    except Exception:                                    # noqa: BLE001
        return {}


def completar(batallas, previas=()):
    """Lo que llama `global_ranking.py --leer`. Devuelve el renglón para el registro."""
    textos = bajar()
    n = poner(batallas, textos, _canales(), previas)
    fin = [b for b in batallas if b.get('fuente') == 'youtube' and b.get('ronda') == 'final']
    return '%d finales con campeón por el Instagram de su plaza (%d de %d finales de plaza ya lo dicen; %d cuentas leídas)' % (
        n, sum(1 for b in fin if b.get('gana')), len(fin), len(textos))


# ── self-check ──────────────────────────────────────────────────
# Frases armadas con la forma de los posts de verdad (los nombres son de sus eventos públicos; el texto no es el suyo)
CASOS = [
    ('TENEMOS CAMPEÓN INTERNACIONAL 🇵🇪🔥 kg.oficial.rap KG se lleva el título tras una batalla en el escenario contra Nahual Dexo nahual_dexo', 'KG', 'NAHUAL DEXO', 'a'),
    ('fórmula es el mejor 🔥 formulaaa_ng10 logró ganar la fecha en una final contra rodrigoz05 aka Rodrix', 'FÓRMULA', 'RODRIX', 'a'),
    ('Una jornada entera. 🏆 Campeón: rife_eoc 🥈 Subcampeón: 11parker._ Gracias a todos', 'RIFE', 'PARKER', 'a'),
    ('🇦🇷 Rife vs Parker en la final 🏆 Muchas gracias a toda la gente', 'RIFE', 'PARKER', None),
    ('OTRA CORONA 👑 🥇 reyess.hh campeonó y se clasifica, tras una final contra mzeta.thno', 'REYES', 'MZETA', 'a'),
    ('La final x el cupo 🇨🇱 mzeta.thno 🆚 reyess.hh ¿quién campeona?', 'REYES', 'MZETA', None),
    ('🥇 galleta.iraki venció en Octavos a deeppsounnd en Cuartos a chocheflay y en la final 🥈 yakushpip0.8 PIPE para coronarse como Campeón', 'GALLETA', 'PIPE', 'a'),
    ('𝗛𝗢𝗥𝗨𝗦 𝗘𝗦 𝗘𝗟 𝗖𝗔𝗠𝗣𝗘𝗢𝗡 ⚡️ 🥇 venció en semifinales a lucob.lw y en la gran final a 🥈 psyduck.egoo', 'HORUS', 'PSYDUCK', 'a'),
    ('CAEL CAMPEÓN DE LA DESPEDIDA 🤩 cael_diego logró ganar en una final histórica contra jc.snake', 'JC SNAKE', 'CAEL', 'b'),
    ('RODRIX CAMPEÓN 🔥 logró la hazaña tras ganar en una final épica versus grego.tl', 'GREGO', 'RODRIX', 'b'),
    ('La réplica que enfrentó a chocheflay y lucasbestia10 en la Final y que definió a chocheflay como Campeón', 'CHOCHE', 'BESTIA', 'a'),
    ('satimsan ganador de la fecha ! 🏆 _g_dicht_ se lleva el segundo lugar 🥈', 'SATIM', 'GDICHT', 'a'),
    ('Deafc__ vuelve a ganar la Liga en una gran fecha! se impuso en octavos a Letrao y la final a la revelación de la tarde El Hugo 🔥', 'DEAFC', 'EL HUGO', 'a'),
    ('HDR - PARKER | CAMPEONES de Pandillas 🥇 lo acompañaron 11parker._ y vencieron a los de rife_eoc', 'RIFE', 'PARKER', None),
    ('ARKANE es bicampeón y HEAT suma otra final y puntos en la tabla de la season 5. Campeón: arkane 🥈 Subcampeón: heat', 'ARKANE', 'HEAT', 'a'),
    ('El camino de el campeón fue: 8vos roninthekidd semifinal drakotdn final vs Bobby 🏆 se quedó con el cupo. Chang', 'Chang', 'Bobby', None),
    ('MATA es el ganador, ganando en la final a ACK 🥈 eltitoack', 'ACK', 'MATA', 'b'),
    ('Fuertes declaraciones del Campeón y subcampeón de la noche edwarsfiguee y cobo_msk', 'FIGUEER', 'COBO', None),
    ('NEXUS vs VUSCOOH: los dos llegan a 12 campeonatos', 'NEXUS', 'VUSCOOH', None),
    ('VUSCOOH ES EL CAMPEÓN 👑 rumbo a la nacional', 'NEXUS', 'VUSCOOH', None),
]


def _auto():
    mal = []

    def ok(c, que):
        if not c:
            mal.append(que)
    for t, a, b, espera in CASOS:
        g = gana_en(t, a, b)
        ok(g == espera, '%s vs %s: esperaba %r y salió %r · %s' % (a, b, espera, g, marcar(t, a, b)[:150]))
        al_reves = {'a': 'b', 'b': 'a', None: None}[espera]
        ok(gana_en(t, b, a) == al_reves, 'al revés, %s vs %s da otra cosa' % (b, a))
    ok(gana_en('REY CAMPEÓN en la final contra Reyes', 'REY', 'REYES') is None, 'un nombre dentro del otro no se decide')

    canales = [{'slug': 'dem', 'ig': ['x']}, {'slug': 'dem-peru', 'ig': ['y']}, {'slug': 'sin'}]
    ok(cuentas_de('yt-dem-peru-fecha-8', canales) == ['y'] and cuentas_de('yt-dem-fecha', canales) == ['x']
       and cuentas_de('yt-sin-x', canales) == [] and cuentas_de('yt-otro-x', canales) == [], 'la plaza de cada evento')

    def final(i='1', gana=None, ev='yt-dem-peru-f8', fecha='2026-10-10', r='final'):
        return {'id': 'yt:' + i, 'fuente': 'youtube', 'ronda': r, 'gana': gana, 'evento': {'id': ev, 'fecha': fecha},
                'a': {'nombre': 'CAEL'}, 'b': {'nombre': 'JC SNAKE'}}
    si, no = 'CAEL CAMPEÓN en una final contra jc.snake', 'JC SNAKE CAMPEÓN en una final contra CAEL'
    tx = {'y': {'p': [['2026-10-08', 'L1', si], ['2026-10-09', 'L2', si]]}, 'x': {'p': [['2026-10-08', 'L3', no]]}}
    bs = [final(), final('2', r='semifinal'), final('3', gana='b'), final('4', fecha='2026-12-10')]
    ok(poner(bs, tx, canales) == 1 and bs[0]['gana'] == 'a' and bs[0]['campeon_ig'] == 'L2', 'la final toma el campeón de SU plaza')
    ok(bs[1]['gana'] is None and bs[2]['gana'] == 'b' and 'campeon_ig' not in bs[2] and bs[3]['gana'] is None,
       'ni la semifinal, ni la que ya lo tenía, ni un post de otros días')
    contra = {'y': {'p': [['2026-10-08', 'L1', si], ['2026-10-09', 'L2', no]]}}
    f = final()
    ok(poner([f], contra, canales) == 0 and f['gana'] is None, 'dos posts que se contradicen no deciden')
    f = final()
    ok(poner([f], {}, canales, [bs[0]]) == 1 and f['gana'] == 'a', 'sin textos queda el campeón de la vez anterior')
    otra = final()
    otra['b'] = {'nombre': 'LOKO'}
    ok(poner([otra], {}, canales, [bs[0]]) == 0, 'y si cambiaron los finalistas, no')
    for c in _canales():
        ok(isinstance(c.get('ig', []), list) and all(re.fullmatch(r'[a-z0-9._]{2,30}', h) for h in c.get('ig', [])),
           'el Instagram de %s está mal escrito' % c['slug'])
    for m in mal:
        print('🔴', m)
    print('✅ global_campeones: bien (%d textos)' % len(CASOS) if not mal else '🔴 global_campeones: %d mal' % len(mal))
    return 1 if mal else 0


def _ver():
    d = json.load(io.open(os.path.join(os.path.dirname(AQUI), 'datos', 'global_batallas.json'), encoding='utf-8'))
    canales, textos = _canales(), bajar()
    n = 0
    for b in d['batallas']:
        if b.get('fuente') == 'youtube' and b.get('ronda') == 'final' and (not b.get('gana') or b.get('campeon_ig')):
            hs = cuentas_de(b['evento']['id'], canales)
            ps = [p for h in hs for p in (textos.get(h) or {}).get('p') or []]
            g, link = campeon(b, ps)
            n += bool(g)
            print('%s %-48s %s vs %s → %s %s' % (b['evento']['fecha'], b['evento']['nombre'][:48], b['a']['nombre'], b['b']['nombre'],
                                                 b[g]['nombre'] if g else '—', link if g else '(%d textos)' % len(ps)))
    print('%d con campeón' % n)


if __name__ == '__main__':
    sys.exit(_auto() if '--auto' in sys.argv else _ver())
