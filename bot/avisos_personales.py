# -*- coding: utf-8 -*-
"""LOS AVISOS DE CADA UNO: subiste de rango, desbloqueaste una tarjeta.

    python bot/avisos_personales.py            qué avisaría, sin tocar nada
    python bot/avisos_personales.py --aplicar  deja la cola en KV y guarda el estado
    python bot/avisos_personales.py --auto     el self-check, sin red

🔑 Dlx, 25/09/2026, a las ideas de Mi cuenta: «todas». La cuarta: que te
llegue un aviso al celular cuando te pasa algo a vos.

CÓMO VIAJA, SIN NINGÚN SECRETO NUEVO
------------------------------------
El ciclo ya escribe KV con su llave. Deja la cola en `avisos:personales` y el
vigía del Worker —que corre cada minuto— la lee, la manda a los dispositivos
que esa persona vinculó y la borra (`personales()` en `bot/avisos.js`). Una
ruta para que el ciclo le hable al Worker habría pedido un secreto compartido
nuevo, y los tokens nuevos quedaron para el final (Dlx).

QUÉ AVISA
---------
· 🃏 una tarjeta que pasó a tenerse. Sale de `cs` de `subir_datos.armar()`,
  que ya pregunta a R2 y al requisito: cuando llega el aviso, la carta está.
· 🏅 el primer rango —a los 10 eventos, la misma puerta que la carta— y
  📈 cada vez que sube.
· 📉 TE PASARON EN EL RANKING (Dlx, 13/10/2026: «hacer todo», del research
  de enganche: en las ligas de Duolingo, que te pasen es lo que te hace
  volver). Tu puesto oficial de la Temporada bajó desde la última corrida:
  quién es el de arriba ahora y cuánto OVR te lleva. Una vez por día como
  mucho (el id lleva el día), y a quien no tiene puesto (fuera de concurso)
  nada.

· 💰 TU CABEZA TIENE PRECIO (Dlx, 09/12/2026: «que este tipo de cosas
  aparezcan en tus avisos… y mira qué otras cosas pueden ir ahí»): cuánto vale
  hoy (por tu racha o porque alguien la puso), si estás en el Most Wanted de
  la semana y 🏹 si cazaste a alguien. Antes nadie te lo decía: había que
  entrar a «Se busca». `cabezas()`; va con `tipo: 'cabeza'`.

⚠️ BAJAR DE RANGO NO SE AVISA. Es un dato público —está en la página— pero un
aviso al celular para decirte que bajaste no suma. Si Dlx lo quiere, es una
línea: `AVISA_BAJADA`.

⚠️ LA PRIMERA VEZ QUE SE VE A ALGUIEN NO SE LE AVISA NADA: se anota cómo está.
Sin eso, la primera corrida le diría a 331 personas «desbloqueaste tu
Servidor».

⚠️ LA COLA SALE PARA TODOS Y LA FILTRA EL OBJETO: acá no se sabe quién vinculó
un dispositivo. Quien no vinculó ninguno no recibe nada; su aviso se descarta
allá.
"""
import hashlib
import io
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (BASE, SCR, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)

ESTADO = os.path.join(BASE, 'datos', 'avisos_personales.json')
#: la misma clave que `COLA_PERSONAL` de `bot/avisos.js`
COLA = 'avisos:personales'
#: el perfil, en la dirección de la Liga (01/10/2026: /freestyle-rap). Los `/#/r/…` viejos siguen andando
WEB = 'https://underlegends.pages.dev/freestyle-rap/r/'
AVISA_BAJADA = False
#: cómo se nombra cada carta en un aviso: «tu tarjeta Competitiva»
NOMBRE = {'temporada': 'de Temporada', 'competitivo': 'Competitiva',
          'pais': 'de País', 'servidor': 'de Servidor'}
#: de peor a mejor. El signo de A a D es un tercio del tramo (`CLAUDE.md`)
ORDEN = ['E', 'D−', 'D', 'D+', 'C−', 'C', 'C+', 'B−', 'B', 'B+',
         'A−', 'A', 'A+', 'S', 'SS', 'SSS']


def _rg(x):
    """La letra con el signo menos de verdad (U+2212), como `ORDEN`."""
    return str(x or '').strip().replace('-', '−')


def _nivel(x):
    x = _rg(x)
    return ORDEN.index(x) if x in ORDEN else -1


def _id(*partes):
    """El id de un aviso: el objeto no manda dos veces el mismo (30 días).

    🔴 LLEVA EL ARRANQUE DE LA TEMPORADA. Sin eso, quien desbloqueaba una
    tarjeta en la fase de prueba no recibía el aviso de la misma tarjeta en la
    T1 —el 5/10 se resetea todo y se vuelven a ganar—: el objeto lo daba por
    mandado. Revisión del 25/09/2026. `inicio()` cambia justo el día del
    arranque, así que la prueba y la T1 dan ids distintos.
    """
    from comun import temporada as _TMP
    partes = (str(_TMP.inicio())[:10],) + partes
    return hashlib.sha1('|'.join(str(p) for p in partes).encode('utf-8')).hexdigest()[:16]


def _num(x):
    """3 → «3»; 2.5 → «2,5»: el OVR como lo escribe la página."""
    x = round(float(x or 0), 1)
    return str(int(x)) if x == int(x) else str(x).replace('.', ',')


def _ahora_iso():
    import datetime as _dt
    return _dt.datetime.now(_dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def eventos(antes, hoy):
    """Los avisos entre dos estados `{did: {'k', 'n', 'rg', 'cs'}}`. Una lista.

    ⚠️ QUIEN NO ESTABA EN `antes` NO RECIBE NADA: es la primera vez que se lo
    ve, y lo que tiene no es novedad para él.
    """
    out = []
    t = _ahora_iso()
    for did, h in sorted(hoy.items()):
        a = antes.get(did)
        if a is None:
            continue
        url = WEB + (h.get('k') or '')
        for c in sorted(set(h.get('cs') or []) - set(a.get('cs') or [])):
            out.append({'id': _id(did, 'carta', c), 'quien': did,
                        'titulo': '🃏 Desbloqueaste tu tarjeta %s' % NOMBRE.get(c, c),
                        'cuerpo': 'Ya está en tu perfil y en /card.', 'url': url})
        ra, rh = _rg(a.get('rg')), _rg(h.get('rg'))
        if rh and rh != ra:
            if not ra:
                out.append({'id': _id(did, 'rango', rh), 'quien': did,
                            'titulo': '🏅 Ya tienes rango: %s' % rh,
                            'cuerpo': 'Llegaste a los eventos del Competitivo: tu rango es %s.' % rh,
                            'url': url})
            elif _nivel(rh) > _nivel(ra):
                out.append({'id': _id(did, 'rango', rh), 'quien': did,
                            'titulo': '📈 Subiste a rango %s' % rh,
                            'cuerpo': 'Antes eras %s. Mira tu perfil.' % ra, 'url': url})
            elif AVISA_BAJADA:
                out.append({'id': _id(did, 'baja', rh), 'quien': did,
                            'titulo': '📉 Ahora eres rango %s' % rh,
                            'cuerpo': 'Antes eras %s.' % ra, 'url': url})
        # 📉 te pasaron: tu puesto bajó desde la última corrida. Va al perfil, que dice tu próxima meta
        pa, ph, arr = a.get('pos'), h.get('pos'), h.get('arriba')
        if pa and ph and ph > pa and arr:
            d = arr[1]
            cuerpo = ('%s es el #%d y te lleva %s de OVR.' % (arr[0], ph - 1, _num(d)) if d > 0
                      else '%s es el #%d, con tu mismo OVR: el próximo evento los separa.' % (arr[0], ph - 1))
            out.append({'id': _id(did, 'pasado', t[:10]), 'quien': did,
                        'titulo': '📉 Te pasaron: ahora eres #%d de la Temporada' % ph,
                        'cuerpo': cuerpo, 'url': url})
    # ⚠️ CON FECHA: el objeto no manda lo de más de una semana, y la cola se
    # recorta por fecha (`encolar()`), porque ya no se borra al leerla
    for e in out:
        e['t'] = t
    return out


#: 💰 dónde se ven los precios y el Most Wanted
URL_CABEZAS = 'https://underlegends.pages.dev/freestyle-rap/ranking/mw'
#: una caza de hace más de esto ya no se avisa (el objeto tampoco repite: la clave lleva el evento y la cabeza)
CAZA_HORAS = 48


def _pts(n):
    return '{:,}'.format(int(n)).replace(',', '.')


def cabezas(hoy, precios=None, mw=None, ahora=None, clave=None):
    """💰 Los avisos del precio por cabeza, de lo que dejó el ciclo (`datos/precios.json` y `datos/mw.json`). Sin estado: la
    clave de cada aviso lleva el monto, la semana o el evento, y el objeto no manda dos veces la misma. Nunca dice quién
    puso un precio (`Tu cabeza…`), como la página. A quien no está en `hoy` (sin cuenta), nada."""
    import datetime as _dt

    def j(n):
        try:
            with io.open(os.path.join(BASE, 'datos', n), encoding='utf-8') as f:
                return json.load(f) or {}
        except (OSError, ValueError):
            return {}
    precios = j('precios.json') if precios is None else precios
    mw = j('mw.json') if mw is None else mw
    ahora = ahora or _dt.datetime.now(_dt.timezone.utc)
    if clave is None:
        from comun.claves import clave
    t = ahora.strftime('%Y-%m-%dT%H:%M:%SZ')
    de = {}
    for did, h in (hoy or {}).items():
        if h.get('k'):
            de.setdefault(h['k'], did)
    quien = lambda n: de.get(clave(str(n or '')))          # noqa: E731

    def fresco(x):
        try:
            d = _dt.datetime.strptime(str(x), '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=_dt.timezone.utc)
        except ValueError:
            return False
        return ahora - _dt.timedelta(hours=CAZA_HORAS) <= d <= ahora + _dt.timedelta(hours=1)
    out = []

    def poner(did, ident, titulo, cuerpo):
        out.append({'id': ident, 'quien': did, 'tipo': 'cabeza', 'titulo': titulo, 'cuerpo': cuerpo, 'url': URL_CABEZAS, 't': t})
    ra = (precios.get('rachas') or {}) if isinstance(precios, dict) else {}
    # 💰 lo que vale cada cabeza hoy: lo de su racha más lo que le pusieron
    vale, racha = {}, {}
    for x in ra.get('activas') or []:
        did = quien(x.get('cabeza'))
        if did:
            vale[did] = vale.get(did, 0) + int(x.get('monto') or 0)
            racha[did] = int(x.get('racha') or 0)
    gente = set()
    for x in precios.get('precios') or []:
        did = quien(x.get('cabeza')) if x.get('e') == 'activo' else None
        if did:
            vale[did] = vale.get(did, 0) + int(x.get('monto') or 0)
            gente.add(did)
    for did, n in sorted(vale.items()):
        if n <= 0:
            continue
        if did in gente and did in racha:
            por = 'Llevas %d duelos ganados seguidos y además le pusieron precio a tu cabeza' % racha[did]
        elif did in racha:
            por = 'Llevas %d duelos ganados seguidos' % racha[did]
        else:
            por = 'Alguien le puso precio a tu cabeza'
        poner(did, _id(did, 'cabeza', str(n)), '💰 Tu cabeza vale %s Puntos' % _pts(n), por + ': quien te gane en un evento se los lleva.')
    # 🎯 el Most Wanted de la semana
    act = mw.get('actual') or {}
    if act.get('id') and str(act.get('fin') or '') > t:
        for x in act.get('buscados') or []:
            did = quien(x.get('n')) if x.get('estado') == 'suelto' else None
            if did:
                poner(did, _id(did, 'mw', str(act['id'])), '🎯 Estás en el Most Wanted de la semana',
                      'Vales %s puntos: te van a buscar. Aguanta hasta el lunes.' % _pts(x.get('valor') or 0))
    # 🏹 a quién cazaste en estos dos días
    cazas = [(x.get('cabeza'), x.get('ev') or {}, [(p[0], p[1]) for p in x.get('por') or [] if len(p) > 1], 'Puntos de Tienda')
             for x in list(precios.get('precios') or []) + list(ra.get('cobradas') or []) if x.get('e', 'cazado') == 'cazado']
    for x in act.get('buscados') or []:
        c = x.get('caza') or {}
        if x.get('estado') == 'cazado':
            cazas.append((x.get('n'), {'n': c.get('n'), 'nombre': c.get('evento'), 't': c.get('t')},
                          [(p.get('n'), p.get('cobra')) for p in c.get('por') or []], 'puntos'))
    for cabeza, ev, por, unidad in cazas:
        if not cabeza or not fresco(ev.get('t')):
            continue
        nom = str(ev.get('nombre') or '').strip()
        for n, monto in por:
            did = quien(n)
            if did and monto:
                poner(did, _id(did, 'caza', '%s-%s-%s' % (ev.get('n'), clave(str(cabeza)), unidad[0])), '🏹 Cazaste a %s' % cabeza,
                      'Te llevas %s %s%s.' % (_pts(monto), unidad, ' por ganarle en ' + nom if nom and 'titulo' not in nom else ''))
    return out


def estado_de_hoy():
    """`{discord_id: {'k': clave, 'n': nombre, 'rg': letra, 'cs': [cartas]}}`.

    🔑 LAS CARTAS SALEN DE `subir_datos.armar()`, lo mismo que el bot sirve:
    `cs` ya mira R2 y el requisito. Y la letra, de la misma puerta que la
    web y la carta (`subir_web._letra()`: nada debajo de 10 eventos).
    """
    import subir_datos as SD
    from comun.claves import clave as _clave
    pares, _n, _c = SD.armar()
    cs, clave_de = {}, {}
    for p in pares:
        k, v = p.get('key') or '', p.get('value')
        if k.startswith('p:'):
            try:
                cs[k[2:]] = json.loads(v)
            except (TypeError, ValueError):
                pass
        elif k.startswith('d:'):
            clave_de[k[2:]] = v
    # 🔴 LA LETRA SALE DEL SCORE (`comun.rangos.de_score()`), NO DEL `rango`
    # DEL POOL DE TEMPORADA: ése es el color de la carta, que sale del OVR.
    # Medido el 25/09/2026, Hassan: `rango` SSS con Score 46.4 —B—. El día
    # que llegara a 10 eventos, el aviso le habría dicho «Subiste a rango
    # SSS» con la carta y el Sheet diciendo B. Revisión de ese día.
    #
    # ⚠️ Y AHORA DE `comun.rangos.letra_de()`, la misma de la carta y de la
    # página: la letra es la del pool competitivo, con su puerta.
    from comun.rangos import letra_de
    letra = {}
    try:
        with io.open(os.path.join(BASE, 'datos', 'temporada_pool.json'), encoding='utf-8') as f:
            for x in json.load(f):
                rg = letra_de(x.get('raw')) if x.get('raw') else ''
                if rg:
                    letra[_clave(x['raw'])] = _rg(rg)
    except (OSError, ValueError):
        pass
    # 📉 el puesto oficial de la Temporada (sin los de fuera de concurso) y quién está justo arriba, con cuánto OVR
    # te lleva: para «te pasaron». Lo mismo que muestra el Ranking (`pos`, `ovr` del pool)
    puesto, arriba = {}, {}
    try:
        with io.open(os.path.join(BASE, 'datos', 'temporada_pool.json'), encoding='utf-8') as f:
            of = sorted((x for x in json.load(f) if x.get('raw') and x.get('pos') and not x.get('fc')),
                        key=lambda x: x['pos'])
        for i, x in enumerate(of):
            k = _clave(x['raw'])
            puesto[k] = x['pos']
            if i:
                arriba[k] = [of[i - 1]['raw'], round(float(of[i - 1].get('ovr') or 0) - float(x.get('ovr') or 0), 1)]
    except (OSError, ValueError, TypeError):
        pass
    out = {}
    for did, k in clave_de.items():
        p = cs.get(k) or {}
        out[did] = {'k': k, 'n': p.get('n') or '', 'rg': letra.get(k, ''),
                    'cs': sorted(p.get('cs') or [])}
        if puesto.get(k):
            out[did]['pos'] = puesto[k]
            if arriba.get(k):
                out[did]['arriba'] = arriba[k]
    return out


def frescas():
    """`{nombre: {cartas}}` dibujadas con los datos de hoy, o `None`.

    🔑 «YA ESTÁ EN /card» TIENE QUE SER VERDAD CUANDO LLEGA. Quien pasa el
    requisito puede tener en R2 una carta vieja —de la pre-temporada— y `cs`
    la cuenta enseguida, así que el aviso salía antes del redibujo: abría
    /card y veía los números viejos. Revisión del 25/09/2026. Es la misma
    pregunta que decide qué dibujar: el sello contra la huella de hoy, por
    la primera parte (los datos). Un cambio sólo de dibujo no frena el aviso.

    ⚠️ SI NO SE PUEDE MEDIR, `None`: se avisa como antes.
    """
    try:
        import que_cambio as QC
        hoy = QC.huellas()
        with io.open(QC.SELLO, encoding='utf-8') as f:
            sello = (json.load(f) or {}).get('cartas') or {}
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude mirar qué cartas están dibujadas (%s)' % str(e)[:60])
        return None
    out = {}
    for quien, cs in hoy.items():
        s = sello.get(quien) or {}
        out[quien] = {c for c, h in cs.items()
                      if s.get(c) and s[c].partition(':')[0] == h.partition(':')[0]}
    return out


def sin_dibujar(antes, hoy, fr):
    """`hoy` sin las cartas NUEVAS que todavía no están dibujadas.

    ⚠️ SÓLO LAS NUEVAS: una que ya tenía y se está redibujando por un evento
    no se saca, o al volver se avisaría «desbloqueaste» otra vez. Y al no
    quedar anotada, la corrida que la dibuja la encuentra nueva y la avisa.
    """
    if fr is None:
        return hoy
    out = {}
    for did, h in hoy.items():
        ya = set((antes.get(did) or {}).get('cs') or [])
        listas = fr.get(h.get('n') or '', set())
        out[did] = dict(h, cs=[c for c in h.get('cs') or [] if c in ya or c in listas])
    return out


def _leer_estado():
    try:
        with io.open(ESTADO, encoding='utf-8') as f:
            return json.load(f).get('gente')
    except (OSError, ValueError):
        return None


def _guardar_estado(hoy):
    """Sólo lo que hace falta comparar: la letra, las cartas y el puesto de la Temporada."""
    gente = {did: dict({'rg': h['rg'], 'cs': h['cs']}, **({'pos': h['pos']} if h.get('pos') else {}))
             for did, h in sorted(hoy.items())}
    with io.open(ESTADO, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'_leeme': 'Cómo estaba cada uno la última vez que se miró: la letra de rango y '
                             'las tarjetas que tiene, y su puesto de la Temporada. Lo escribe '
                             'bot/avisos_personales.py para saber qué avisar (subiste de rango, '
                             'desbloqueaste una tarjeta, te pasaron).',
                   'gente': gente}, f, ensure_ascii=False, indent=0, sort_keys=True)


# ── 🎤 «TE TOCA»: de los nombres de una llave al Discord ID ──────────────────
#
# Dlx, 01/10/2026: «podrías arrancar eso que te avisen por la web cuando te
# toque». Lo avisa el vigía (`turnos()` en bot/avisos.js), que lee las llaves
# en vivo cada minuto; de qué cuenta es cada nombre lo dice este índice, armado
# con lo que ya está decidido —la Lista (`raw` y `full`) y los alias—. ⚠️ Una
# clave de dos personas se saca: ante la duda no se avisa a nadie, porque «te
# toca» a quien no le toca es peor que no avisar.

#: la clave de KV que lee el vigía
TURNOS = 'turnos:nombres'


def clave_turno(nombre):
    """⚠️ La misma que `claveTurno()` de bot/avisos.js: sin banderas, sin tildes ni signos, en minúsculas."""
    import re
    import unicodedata
    s = re.sub('[\U0001F1E6-\U0001F1FF]', '', str(nombre or ''))
    return ''.join(c for c in unicodedata.normalize('NFKD', s) if c.isalnum()).lower()


def indice_turnos(padron, alias):
    """`{clave: discord_id}` de quien tiene Discord ID: sus nombres de la Lista y sus alias, sin las claves que chocan."""
    out, chocan, por_nombre = {}, set(), {}

    def poner(nombre, did):
        k = clave_turno(nombre)
        if not k:
            return
        if k in out and out[k] != did:
            chocan.add(k)
        out.setdefault(k, did)

    for r in padron or ():
        did = str(r.get('discord_id') or '').strip()
        if not did.isdigit():
            continue
        for n in (r.get('raw'), r.get('full')):
            if n:
                poner(n, did)
                por_nombre.setdefault(clave_turno(n), set()).add(did)
    for a, canon in (alias or {}).items():
        dids = por_nombre.get(clave_turno(canon)) or set()
        if len(dids) == 1:
            poner(a, next(iter(dids)))
    for k in chocan:
        out.pop(k, None)
    return out


def oficiales(padron, idx):
    """`{discord_id: nombre de la Lista, sin bandera}` de las cuentas del índice de «te toca»."""
    import re as _re
    quedan = set(idx.values())
    out = {}
    for r in padron or ():
        did = str(r.get('discord_id') or '').strip()
        if did in quedan and did not in out and r.get('raw'):
            n = _re.sub('[\U0001F1E6-\U0001F1FF]', '', str(r['raw'])).strip()
            if n:
                out[did] = n
    return out


def donde_estan(idx, servidores_de):
    """`{discord_id: [servidores]}` de las cuentas del índice, de `datos/servidores_de.json` (lo mide Discord).

    🔔 PARA MENCIONAR EN EL CHAT DE CADA SERVIDOR (18/11/2026, Dlx con una captura del bot en vivo de FFA: «tú sabes
    quién es Valen, ¿por qué no lo etiquetas?»). El bot en vivo menciona sólo a quien está en el servidor de ese chat
    (`genteChat()` de avisos.js: si no, Discord dibuja «@unknown-user»), y eso lo sacaba de `persona`, que tiene SÓLO a
    los verificados. Valen está en FFA y en SR, no en DRA: sin ficha, el bot no se animaba. Con esto lo sabe de todos.
    ⚠️ Sólo las cuentas del índice (~800, ~40 KB): las demás no se pueden mencionar igual.
    """
    quedan = set(idx.values())
    return {d: sorted(set(svs)) for d, svs in (servidores_de or {}).items() if d in quedan and svs}


def subir_turnos(aplicar):
    """El índice a KV, sólo si cambió (se lee antes y se compara: una escritura de KV por cambio, no por corrida)."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'padron.json'), encoding='utf-8') as f:
            padron = json.load(f)
        with io.open(os.path.join(BASE, 'datos', 'akas.json'), encoding='utf-8') as f:
            alias = (json.load(f) or {}).get('alias') or {}
    except (OSError, ValueError) as e:
        print('   🎤 te toca: no pude leer la Lista o los alias (%s)' % str(e)[:60])
        return
    idx = indice_turnos(padron, alias)
    # 🔔 y en qué servidores está cada cuenta, para mencionarla en el chat de ese servidor (ver `donde_estan()`). Sin el
    # archivo, nada: el Worker sigue con `persona`, como antes
    try:
        with io.open(os.path.join(BASE, 'datos', 'servidores_de.json'), encoding='utf-8') as f:
            donde = donde_estan(idx, json.load(f))
    except (OSError, ValueError):
        donde = {}
    # 🪪 y el nombre de la Liga de cada cuenta (17/11/2026, Dlx: «si alguien escribe velatzzzz, debería mostrarse con su
    # aka oficial, Velatz»): el aviso de «te toca» escribe a la gente como la conoce la Liga, no como la escribió la llave
    nuevo = json.dumps({'v': 1, 'n': idx, 'o': oficiales(padron, idx), 's': donde}, ensure_ascii=False, sort_keys=True,
                       separators=(',', ':'))
    print('   🎤 te toca: %d nombre(s) con su Discord ID' % len(idx))
    if not aplicar:
        return
    import requests
    import subir_datos as SD
    import fotos as F
    s = requests.Session()
    s.headers['Authorization'] = 'Bearer ' + F.env('CLOUDFLARE_API_TOKEN')
    try:
        r = s.get('%s/values/%s' % (SD.API, TURNOS), timeout=30)
        if r.status_code == 200 and r.content.decode('utf-8') == nuevo:
            return
        r = s.put('%s/values/%s' % (SD.API, TURNOS),
                  files={'value': (None, nuevo), 'metadata': (None, '{}')}, timeout=30)
        print('      %s' % ('subido a KV' if r.status_code == 200 else '⚠️ no pude subirlo (%s)' % r.status_code))
    except (OSError, ValueError) as e:
        print('      ⚠️ no pude subirlo (%s)' % str(e)[:60])


def encolar(nuevos):
    """Suma los avisos a la cola de KV. `True` si quedó escrita.

    ⚠️ SE LEE LA COLA ANTES DE ESCRIBIR, por `bulk/get` —el de a una da el
    valor viejo justo después de escribir, ver `subir_datos.py`—: si el vigía
    todavía no la leyó, lo de la corrida anterior no se pierde. Y repetir no
    hace daño: el objeto anota cada aviso en `hechos` antes de mandarlo.
    """
    import requests
    import subir_datos as SD
    import fotos as F
    s = requests.Session()
    s.headers['Authorization'] = 'Bearer ' + F.env('CLOUDFLARE_API_TOKEN')
    previa = []
    try:
        r = s.post('%s/bulk/get' % SD.API, json={'keys': [COLA]}, timeout=30)
        v = ((r.json().get('result') or {}).get('values') or {}).get(COLA)
        v = v.get('value') if isinstance(v, dict) else v
        previa = json.loads(v) if isinstance(v, str) else (v or [])
    except (ValueError, OSError):
        # ⚠️ SIN LEERLA NO SE ESCRIBE: se pisaría lo que el vigía todavía no
        # mandó. `False` hace que el estado no se guarde y se reintente.
        return False
    # ⚠️ LO DE MÁS DE UNA SEMANA SE VA: el objeto ya no borra la cola
    import datetime as _dt
    desde = (_dt.datetime.now(_dt.timezone.utc) - _dt.timedelta(days=7)).strftime('%Y-%m-%dT%H:%M:%SZ')
    previa = [a for a in previa if isinstance(a, dict) and str(a.get('t') or '') >= desde]
    ya = {a.get('id') for a in previa}
    cola = previa + [a for a in nuevos if a['id'] not in ya]
    r = s.put('%s/values/%s' % (SD.API, COLA),
              files={'value': (None, json.dumps(cola[-200:], ensure_ascii=False)),
                     'metadata': (None, '{}')}, timeout=30)
    return r.status_code == 200


def main():
    aplicar = '--aplicar' in sys.argv
    hoy = estado_de_hoy()
    antes = _leer_estado()
    print('\n══ LOS AVISOS DE CADA UNO ══\n')
    print('   %d persona(s) con Discord ID y tarjeta' % len(hoy))
    # 🎤 el índice de «te toca»: nunca frena los avisos de cada uno
    try:
        subir_turnos(aplicar)
    except Exception as e:                                # noqa: BLE001
        print('   🎤 te toca: ⚠️ %s' % str(e)[:80])
    if antes is None:
        print('   primera vez: anoto cómo está cada uno y no aviso nada')
        if aplicar:
            _guardar_estado(hoy)
            print('   ✅ %s' % os.path.relpath(ESTADO, BASE))
        return 0
    hoy = sin_dibujar(antes, hoy, frescas())
    evs = eventos(antes, hoy)
    # 💰 lo del precio por cabeza: nunca frena los demás
    try:
        evs += cabezas(hoy)
    except Exception as e:                                # noqa: BLE001
        print('   💰 el precio por cabeza: ⚠️ %s' % str(e)[:80])
    for e in evs[:20]:
        print('   %-20s %s' % (hoy[e['quien']]['n'][:20], e['titulo']))
    if len(evs) > 20:
        print('   … y %d más' % (len(evs) - 20))
    if not evs:
        print('   nada nuevo para avisar')
    if not aplicar:
        print('\n   (simulacro: no toqué nada — corré con --aplicar)\n')
        return 0
    if evs and not encolar(evs):
        # ⚠️ SI LA COLA NO SE PUDO ESCRIBIR, EL ESTADO NO SE GUARDA: así la
        # próxima corrida vuelve a encontrar los mismos cambios y los manda.
        print('   ⚠️ no pude dejar la cola en KV: lo intento en la próxima corrida')
        return 0
    _guardar_estado(hoy)
    print('   ✅ %d aviso(s) en la cola · estado guardado' % len(evs))
    return 0


def _self_check():
    print('')
    print('  avisos_personales.py — self-check, sin red')
    print('')
    mal = 0

    def ok(cond, que):
        nonlocal mal
        mal += not cond
        print('   %s %s' % ('ok' if cond else '🔴', que))

    base = {'k': 'konan', 'n': 'Konan', 'rg': '', 'cs': ['servidor']}
    nueva = dict(base, cs=['servidor', 'temporada'])
    ok(sin_dibujar({'1': base}, {'1': nueva}, {'Konan': {'servidor'}})['1']['cs'] == ['servidor'],
       'una tarjeta nueva que todavía no se dibujó con los datos de hoy espera')
    ok(sin_dibujar({'1': nueva}, {'1': nueva}, {'Konan': set()})['1']['cs'] == ['servidor', 'temporada'],
       'una que ya tenía y se está redibujando no se saca (si no, se avisaría otra vez)')
    ok(sin_dibujar({'1': base}, {'1': nueva}, None)['1']['cs'] == nueva['cs'],
       'sin poder medir, como antes')
    ok(eventos({}, {'1': base}) == [], 'a quien se ve por primera vez no se le avisa nada')
    ok(eventos({'1': base}, {'1': base}) == [], 'sin cambios, nada')
    e = eventos({'1': base}, {'1': dict(base, cs=['servidor', 'temporada'])})
    ok(len(e) == 1 and 'Temporada' in e[0]['titulo'] and e[0]['url'].endswith('/freestyle-rap/r/konan'),
       'una tarjeta nueva, un aviso con el link al perfil')
    e = eventos({'1': base}, {'1': dict(base, rg='B')})
    ok(len(e) == 1 and e[0]['titulo'] == '🏅 Ya tienes rango: B', 'el primer rango')
    e = eventos({'1': dict(base, rg='B')}, {'1': dict(base, rg='A-')})
    ok(len(e) == 1 and e[0]['titulo'] == '📈 Subiste a rango A−', 'subir, con el signo bien escrito')
    ok(eventos({'1': dict(base, rg='A')}, {'1': dict(base, rg='B+')}) == [], 'bajar no se avisa')
    ok(eventos({'1': dict(base, rg='A−')}, {'1': dict(base, rg='A-')}) == [],
       'el mismo rango escrito con otro guion no es un cambio')
    # 📉 te pasaron
    e = eventos({'1': dict(base, pos=5)}, {'1': dict(base, pos=6, arriba=['Bea', 2])})
    ok(len(e) == 1 and e[0]['titulo'] == '📉 Te pasaron: ahora eres #6 de la Temporada'
       and e[0]['cuerpo'] == 'Bea es el #5 y te lleva 2 de OVR.', 'te pasaron: tu puesto nuevo, quién y cuánto te lleva')
    e = eventos({'1': dict(base, pos=5)}, {'1': dict(base, pos=6, arriba=['Bea', 0])})
    ok(len(e) == 1 and 'mismo OVR' in e[0]['cuerpo'], 'empatados: el próximo evento los separa')
    ok(eventos({'1': dict(base, pos=6)}, {'1': dict(base, pos=5, arriba=['Bea', 1])}) == [], 'subir no es que te pasaron')
    ok(eventos({'1': base}, {'1': dict(base, pos=6, arriba=['Bea', 1])}) == [],
       'sin puesto la vez anterior (recién llegado o la primera corrida con esto), nada')
    a1 = eventos({'1': dict(base, pos=5)}, {'1': dict(base, pos=6, arriba=['Bea', 2])})
    a2 = eventos({'1': dict(base, pos=6)}, {'1': dict(base, pos=8, arriba=['Cid', 1])})
    ok(a1[0]['id'] == a2[0]['id'], 'una vez por día: el segundo del mismo día tiene el mismo id y el objeto no lo repite')
    a = eventos({'1': base}, {'1': dict(base, rg='S')})
    b = eventos({'1': base}, {'1': dict(base, rg='S')})
    ok(a[0]['id'] == b[0]['id'], 'el mismo aviso tiene el mismo id (el objeto no lo repite)')
    ok(_nivel('SSS') > _nivel('A+') > _nivel('A') > _nivel('A−') > _nivel('E'), 'el orden de los rangos')
    # 🎤 te toca: ⚠️ los mismos casos que `claveTurno()` en bot/avisos_prueba.mjs
    ok([clave_turno(x) for x in ('Geoka 🇦🇷', 'Júpiter 🇲🇽', 'tito calderon 🇦🇷', 'Park-Ji Sung🇰🇷', '𝐑𝐚𝐧𝐠𝐨')]
       == ['geoka', 'jupiter', 'titocalderon', 'parkjisung', 'rango'],
       'la clave de un nombre: sin bandera, tildes ni signos (igual que en el vigía)')
    idx = indice_turnos([{'raw': 'Ana', 'full': 'Ana 🇦🇷', 'discord_id': '1'},
                         {'raw': 'Bea', 'full': 'Bea 🇨🇱', 'discord_id': '2'},
                         {'raw': 'ana', 'full': 'ANA 🇲🇽', 'discord_id': '3'},
                         {'raw': 'Cami', 'full': 'Cami', 'discord_id': ''}], {'cf': 'Bea'})
    ok(idx == {'bea': '2', 'cf': '2'},
       'el índice: la Lista y los alias; sin Discord ID no entra, y un nombre de dos personas tampoco  %s' % idx)
    ok(donde_estan(idx, {'2': ['SR', 'FFA', 'FFA'], '3': ['DRA'], '9': ['FFA'], '1': []}) == {'2': ['FFA', 'SR']},
       'dónde está cada cuenta del índice (para mencionarla en el chat de ese servidor): sólo las del índice, sin repetir')
    # 💰 el precio por cabeza
    import datetime as _dt
    ah = _dt.datetime(2026, 12, 9, 20, tzinfo=_dt.timezone.utc)
    g = {'1': {'k': 'ana'}, '2': {'k': 'bea'}, '3': {'k': 'cami'}}
    pr = {'precios': [{'cabeza': 'Ana', 'monto': 500, 'e': 'activo'}, {'cabeza': 'Bea', 'monto': 700, 'e': 'devuelto'},
                      {'cabeza': 'Zeta', 'monto': 900, 'e': 'cazado', 'por': [['Cami', 900]], 'ev': {'n': 5, 'nombre': 'COPA', 't': '2026-12-09T02:00:00Z'}},
                      {'cabeza': 'Vieja', 'monto': 900, 'e': 'cazado', 'por': [['Cami', 900]], 'ev': {'n': 4, 'nombre': 'COPA', 't': '2026-12-01T02:00:00Z'}}],
          'rachas': {'activas': [{'cabeza': 'Ana', 'racha': 4, 'monto': 2400}, {'cabeza': 'SinCuenta', 'racha': 9, 'monto': 6500}], 'cobradas': []}}
    mw = {'actual': {'id': '2026-12-07', 'fin': '2026-12-14T16:00:00Z', 'buscados': [{'n': 'Bea', 'estado': 'suelto', 'valor': 5000},
                                                                                     {'n': 'Ana', 'estado': 'cazado', 'valor': 1}]}}
    xs = cabezas(g, pr, mw, ah, clave=lambda n: n.lower())
    ok([(x['quien'], x['titulo']) for x in xs] == [('1', '💰 Tu cabeza vale 2.900 Puntos'), ('2', '🎯 Estás en el Most Wanted de la semana'),
                                                  ('3', '🏹 Cazaste a Zeta')] and all(x['tipo'] == 'cabeza' for x in xs),
       'tu cabeza: la racha más lo que le pusieron, el Most Wanted y a quién cazaste (sólo lo de 48 h y con cuenta)  %s' % [x['titulo'] for x in xs])
    ok(cabezas(g, pr, mw, ah, clave=lambda n: n.lower())[0]['id'] == xs[0]['id'] and 'por ganarle en COPA' in xs[2]['cuerpo']
       and cabezas({}, pr, mw, ah, clave=str.lower) == [] and cabezas(g, {}, {}, ah, clave=str.lower) == [],
       'el mismo monto, el mismo aviso; sin datos o sin cuenta, nada')
    print('')
    print('   %s' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return 1 if mal else 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    sys.exit(_self_check() if '--auto' in sys.argv else main())
