# -*- coding: utf-8 -*-
"""👀 «¿LO LEÍ BIEN?»: CUANDO UNA LLAVE TERMINA, EL BOT LE MUESTRA AL ORGANIZADOR CÓMO LA LEYÓ.

    python bot/lo_lei_bien.py --auto       el self-check (sin red)
    python bot/lo_lei_bien.py              qué haría ahora (sólo lee los archivos)
    python bot/lo_lei_bien.py --aplicar    lo hace (el paso 2b4c2 del ciclo)

Dlx, 01/12/2026, al punto 4 de la revisión de las llaves de la T1 (`privado/llaves_t1/salud.md`): *«haz todos»*. Hoy el
bot sólo pregunta lo que sabe que no entendió (`bot/finales.py`); los errores caros son los que cree que entendió: un
nombre perdido, walk-in falsos, una palabra de ronda cobrando. Así que cuando la llave tiene campeón, el bot le manda
al organizador LA IMAGEN QUE YA DIBUJA `/llave` (`kit.html_llave()`) con dos botones:

    ✅ Está bien        la llave queda «confirmada por el organizador» (en la página, en «Ver llave»);
    ✏️ Algo está mal    un formulario corto (qué está mal, hasta 300 letras, y la batalla si quiere) que llega a
                        ✅ Decidir y al Dashboard como un 📣 Reporte de ese evento (`que: 'organizador'`).

DÓNDE (Dlx, 07/12/2026: «mencioné por el hilo a los organizadores… en vez de cada una de las llaves»): en EL HILO DEL
ORGANIZADOR, el de su buzón (`_su_hilo()`): todas sus llaves en un solo hilo privado, no uno por llave. Si tiene uno
abierto (bot/buzon.js, con 6 h de vida o más), ahí; si no, se le abre uno privado en el canal de la llave y se le
anota al buzón como su hilo (cuenta para «uno cada 24 h» y se borra solo a las 48 h). Sin organizador conocido (la
llave la publicó un bot) o sin permiso para eso, lo de antes:
Hasta el 07/12 (Dlx, 06/12/2026: «que cree eso en el hilo del organizador… no en el canal de llaves»): en un HILO sobre el
mensaje de la llave (`_hilo()`), con la mención afuera del recuadro (adentro no suena; y mencionarlo lo suma al hilo).
Sin permiso para el hilo, en el chat de staff del servidor (`finales.canales_staff()`), con el link a la llave. Nunca
suelto en el canal de llaves: eran un mensaje grande por evento, contestando a la llave. Hasta el 06/12 iba ahí.

🧹 CONFIRMADA, SE BORRA (Dlx, 06/12/2026: «cuando alguien confirme, que el mensaje sea borrado porque spamea»): lo hace el
Worker al tocar ✅ (el hilo entero si es un hilo de la pregunta, «👀 ¿Lo leí bien? · …»; en el hilo del organizador,
SÓLO la pregunta: el hilo tiene sus otros avisos). Si la llave cambia después, `_editar()` no
encuentra el mensaje y pregunta de nuevo en el mismo hilo.

🚫 ¿ALGUIEN NO VINO? (22/12/2026, `bot/no_vino.py`): entre el recuadro y los botones, un menú opcional con los que se
anotaron y no están en la llave. A quien marcan se le corta la racha. Lo contestado queda en `falta` de ese evento, con la
última elección (se puede corregir), y vale para cualquier versión de la llave. Prendido el 22/12/2026 en FFA y DDF (`MENU_NO_VINO`).

⚠️ NO FRENA LOS PUNTOS: la llave paga como siempre y la corrección entra como cualquier reporte. Retener hasta que
confirmen castigaría a los servidores donde el organizador no contesta.

⚠️ UNA VEZ POR EVENTO (`datos/llaves_confirmadas.json`, lo guarda `bot/ci/guardar.sh`), y SI LA LLAVE CAMBIA DESPUÉS SE
EDITA EL MISMO MENSAJE: la imagen nueva, «la llave cambió», y los botones otra vez, con la versión nueva en su
`custom_id` (`lb:<ok|mal>:<evento>:<organizador>:<versión>`): lo confirmado de una versión vieja no confirma la nueva.

⚠️ SÓLO EN `SERVIDORES` (por ahora FFA y DDF, los que ya contestan: 37 de 41 llaves preguntadas) y sólo las llaves
desde `DESDE`: las de antes no se preguntan. Los demás, cuando Dlx diga: se agregan a `SERVIDORES`.

⚠️ UN «ESTÁ BIEN» DE UN ORGANIZADOR OBSERVADO NO VALE COMO PRUEBA (`datos/organizadores_observados.json`): queda anotado
y la página no muestra el ✓.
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
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
import clave_ciclo as CC  # noqa: E402  la clave del ciclo, en un solo lugar

ESTADO = os.path.join(BASE, 'datos', 'llaves_confirmadas.json')
LLAVES = os.path.join(BASE, 'datos', 'llaves_t1.json')
API = 'https://discord.com/api/v10'
WEB = 'https://underlegends.pages.dev'
#: 👀 dónde se pregunta (Dlx, 01/12/2026: «empezar en FFA y DDF», los que ya contestan las preguntas del bot)
SERVIDORES = ('FFA', 'DDF')
#: sólo las llaves de este día en adelante: las de antes no se preguntan nunca
DESDE = '2026-12-01'
#: una llave de hace más días no se pregunta por primera vez (se cargó tarde: el organizador ya no se acuerda)
DIAS = 3
#: hasta cuántos días después de preguntar se edita el mensaje si la llave cambia
EDITAR_DIAS = 14
#: cuántos mensajes (nuevos o editados) por corrida: cada uno dibuja una imagen
TOPE = 4
#: 🚫 el menú de «no vino». ⚠️ Se prende con el Worker YA desplegado (`lb:falta`): antes, tocarlo dice «ya no anda»
MENU_NO_VINO = True


def _cargar():
    try:
        with io.open(ESTADO, encoding='utf-8') as f:
            d = json.load(f) or {}
    except (OSError, ValueError):
        d = {}
    return d.get('llaves') if isinstance(d.get('llaves'), dict) else {}


def _guardar(llaves):
    with io.open(ESTADO, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'_leeme': ('«¿Lo leí bien?» (bot/lo_lei_bien.py, Dlx 01/12/2026): a qué llaves terminadas se les mostró al '
                              'organizador cómo las leyó el bot, el mensaje (para editarlo si la llave cambia) y lo que '
                              'contestó. Una vez por evento, por su número.'),
                   'llaves': llaves}, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')


def _j(p, base):
    try:
        with io.open(p, encoding='utf-8') as f:
            return json.load(f) or base
    except (OSError, ValueError):
        return base


def _ahora_et():
    from zoneinfo import ZoneInfo
    return datetime.datetime.now(ZoneInfo('America/New_York')).strftime('%d/%m %I:%M %p ET').replace(' 0', ' ')


def _dia(x):
    try:
        return datetime.date.fromisoformat(str(x or '')[:10])
    except ValueError:
        return None


# ── qué se pregunta ──────────────────────────────────────────────────────────────────────────────────────────────────
def es_final(r):
    return str(r or '').strip().upper().replace(' ', '') in ('FINAL', 'GRANFINAL')


def tiene_campeon(L):
    """¿La llave tiene campeón? Una batalla de la final con ganador."""
    return any(es_final(R.get('r')) and any(b[1] for b in R.get('b') or [] if len(b) > 1) for R in (L or {}).get('rondas') or [])


def batallas(L):
    """`[(ronda, [lados], ganador)]`, lo que dibuja `kit.html_llave()`."""
    return [(R.get('r') or '', list(b[0] or []), b[1] or None) for R in (L or {}).get('rondas') or [] for b in R.get('b') or []
            if b and b[0]]


def huella(L):
    """Lo que la imagen muestra, en 12 letras: si cambia, el mensaje se edita."""
    t = json.dumps([(L or {}).get('nombre'), batallas(L)], ensure_ascii=False, sort_keys=True)
    return hashlib.sha1(t.encode('utf-8')).hexdigest()[:12]


def partes_link(u):
    """`(guild, canal, mensaje)` de un link de Discord, o `None`."""
    m = re.match(r'^https://discord\.com/channels/(\d+)/(\d+)/(\d+)/?$', str(u or ''))
    return m.groups() if m else None


def candidatas(llaves, estado, hoy):
    """Pura. Las llaves que se preguntan por primera vez: de `SERVIDORES`, desde `DESDE`, de los últimos `DIAS` días,
    con campeón, con su link y que no se preguntaron antes. La más vieja primero."""
    out = []
    for k, L in (llaves or {}).items():
        if not isinstance(L, dict) or str(k) in estado or L.get('sv') not in SERVIDORES:
            continue
        d = _dia(L.get('dia'))
        if not d or d < _dia(DESDE) or (hoy - d).days > DIAS or not tiene_campeon(L):
            continue
        if not any(partes_link(u) for u in L.get('links') or []):
            continue
        out.append(str(k))
    return sorted(out, key=lambda x: int(x) if x.isdigit() else 0)


def para_editar(llaves, estado, hoy):
    """Pura. Las ya preguntadas cuya llave cambió (otra imagen), hasta `EDITAR_DIAS` días después de preguntar."""
    out = []
    for k, f in sorted((estado or {}).items()):
        L = (llaves or {}).get(k)
        if not isinstance(f, dict) or not f.get('msg') or not isinstance(L, dict):
            continue
        d = _dia(f.get('dia_pregunta'))
        if d and (hoy - d).days <= EDITAR_DIAS and huella(L) != f.get('huella'):
            out.append(k)
    return out


# ── 🚫 ¿alguien no vino? ──────────────────────────────────────────────────────────────────────────────────────────────
def menu_falta(k, autor, v, nombres, marcados=()):
    """El texto y el menú, o `[]` si no hay a quién mostrar. ⚠️ El texto empieza con 🚫: así lo encuentra el Worker
    (`lbFalto()` y `lbContestado()`) para cambiarlo por lo que se marcó, o para sacarlo al confirmar la llave."""
    nombres = [str(n)[:100] for n in dict.fromkeys(list(marcados) + list(nombres)) if n][:25]
    if not nombres:
        return []
    t = ('🚫 Anotado: no vino %s. Se le corta la racha. ¿Te equivocaste? Cámbialo aquí mismo.' % ', '.join('**%s**' % _md(n) for n in marcados)
         if marcados else '🚫 **¿Alguien se anotó y no vino sin avisar?** Opcional: se le corta la racha. Si nadie faltó, no toques nada.')
    return [{'type': 10, 'content': t},
            {'type': 1, 'components': [{'type': 3, 'custom_id': 'lb:falta:%s:%s:%d' % (k, autor or '0', v), 'min_values': 0,
                                        'max_values': len(nombres), 'placeholder': 'Elige a quien no vino',
                                        'options': [{'label': n, 'value': n, 'default': n in marcados} for n in nombres]}]}]


def _menu(k, L, f=None):
    """`(nombres, marcados)` de la llave `k`. Nunca frena la pregunta: si algo falla, sin menú."""
    if not MENU_NO_VINO:
        return (), ()
    try:
        import no_vino as NV
        return NV.de_la_llave(k, _j(LLAVES, {})), tuple(((f or {}).get('falta') or {}).get('nombres') or ())
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ #%s: sin el menú de «no vino» (%r)' % (k, e))
        return (), ()


# ── el mensaje ───────────────────────────────────────────────────────────────────────────────────────────────────────
def _md(s):
    return re.sub(r'([*_`~|>\\])', r'\\\1', str(s or '')).strip()


def nombre_de(L):
    n = re.sub(r'^[\s_*~|`]+|[\s_*~|`]+$', '', str((L or {}).get('nombre') or '')).strip()
    return n if n and not n.lower().startswith('(sin t') else 'tu llave del %s' % ((L or {}).get('fecha') or 'último evento')


def mensaje(k, L, autor, url, v, color, staff_link='', cambio='', falta=((), ())):
    """El mensaje, en Componentes V2: la mención afuera del recuadro (adentro no suena), la imagen y los dos botones
    con la versión de la llave en su `custom_id`. `staff_link`: va al chat de staff, con el link a la llave. `cambio`:
    la llave cambió después de preguntar (una edición: no menciona a nadie). `falta`: lo de `_menu()`."""
    autor = str(autor or '') if str(autor or '').isdigit() else ''
    nom = nombre_de(L)
    arriba = []
    if autor and not cambio:
        arriba.append({'type': 10, 'content': '<@%s>' % autor})
    t = ('### 👀 ¿Lo leí bien?\n¡Hola! Soy el bot de la **Liga Global**. Así leí %s **%s**%s: mírala y toca un botón.'
         % ('tu llave de' if autor else 'la llave de', _md(nom), ' (%s)' % L.get('fecha') if L.get('fecha') else ''))
    if staff_link:
        t += '\nNo puedo escribir en el canal de la llave, así que pregunto acá: [ver la llave](%s).' % staff_link
    dentro = [{'type': 10, 'content': t},
              {'type': 12, 'items': [{'media': {'url': url}, 'description': ('La llave de %s, como la leyó el bot' % nom)[:1000]}]}]
    if cambio:
        dentro.append({'type': 10, 'content': '🔁 **La llave cambió el %s**: esta es la imagen nueva. ¿Ahora está bien?' % cambio})
    dentro.append({'type': 10, 'content': '-# Los puntos ya cuentan: esto sólo sirve para corregir lo que leí mal. Lo puede marcar '
                                          'quien publicó la llave o alguien del staff.'})
    a = autor or '0'
    fila = {'type': 1, 'components': [
        {'type': 2, 'style': 3, 'label': 'Está bien', 'emoji': {'name': '✅'}, 'custom_id': 'lb:ok:%s:%s:%d' % (k, a, v)},
        {'type': 2, 'style': 2, 'label': 'Algo está mal', 'emoji': {'name': '✏️'}, 'custom_id': 'lb:mal:%s:%s:%d' % (k, a, v)},
        {'type': 2, 'style': 5, 'label': 'La llave', 'emoji': {'name': '📋'}, 'url': '%s/freestyle-rap/llave/%s?de=dc-lo-lei-bien' % (WEB, k)}]}
    # ⚠️ `replied_user: False`, como `finales.py`: la mención de arriba ya le suena, y contestar a la llave no suma otra
    m = {'flags': 32768, 'components': arriba + [{'type': 17, 'accent_color': color, 'components': dentro}] + menu_falta(k, a, v, *falta) + [fila],
         'allowed_mentions': {'users': [autor] if autor and not cambio else [], 'parse': [], 'replied_user': False}}
    if m['allowed_mentions']['users']:
        m['allowed_mentions'].pop('parse')
    return m


# ── lo que contestaron ───────────────────────────────────────────────────────────────────────────────────────────────
def aplicar(estado, resp, observados=frozenset(), huella_de=None):
    """Pura sobre `estado` (lo cambia). `resp`: `{'<evento>:<versión>': {que: 'ok'|'mal', quien, t}}` del objeto. Sólo
    cuenta lo de la versión que se está mostrando. Devuelve cuántas cosas nuevas anotó."""
    n = 0
    for kv, x in sorted((resp or {}).items(), key=lambda y: (y[1] or {}).get('t') or 0 if isinstance(y[1], dict) else 0):
        k, _, v = str(kv).partition(':')
        f = (estado or {}).get(k)
        # 🚫 «no vino»: la última elección, de la versión que sea (la llave puede cambiar; quién faltó, no)
        if v.endswith(':f') and isinstance(f, dict) and isinstance(x, dict):
            t, quien = int(x.get('t') or 0), str(x.get('quien') or '')
            if t > int((f.get('falta') or {}).get('t') or 0):
                obs = bool(huella_de and quien and huella_de(quien) in observados)
                f['falta'] = {'nombres': [str(y)[:100] for y in x.get('nombres') or []][:25], 'quien': quien, 't': t, 'prueba': not obs}
                n += 1
            continue
        if not isinstance(f, dict) or not isinstance(x, dict) or str(f.get('v')) != v:
            continue
        quien = str(x.get('quien') or '')
        por = 'org' if quien and quien == str(f.get('autor') or '') else 'otro'
        if x.get('que') == 'ok' and not f.get('conf'):
            obs = bool(huella_de and quien and huella_de(quien) in observados)
            f['conf'] = {'quien': quien, 't': int(x.get('t') or 0), 'por': por, 'prueba': not obs}
            n += 1
        elif x.get('que') == 'mal' and not f.get('mal'):
            f['mal'] = {'quien': quien, 't': int(x.get('t') or 0), 'por': por}
            n += 1
    return n


def confirmadas(estado=None):
    """Los números de los eventos que su organizador (o su staff) confirmó, y que valen: para «Ver llave» de la página
    (`subir_web._con_nota()`). Lo de un organizador observado no."""
    estado = _cargar() if estado is None else estado
    return {k for k, f in (estado or {}).items() if isinstance(f, dict) and (f.get('conf') or {}).get('prueba')}


def respuestas():
    """`{'<evento>:<versión>': {...}}` del objeto (`/avisos/llaves-conf`, con la clave del ciclo), o `None`."""
    try:
        import requests
        import avisar as AV
        t = AV._token()
        if not t:
            return None
        r = requests.get(AV.WORKER + '/avisos/llaves-conf', headers={'x-lg-ciclo': CC.clave(t)}, timeout=20)
        d = r.json() if r.ok else None
        return d if isinstance(d, dict) else None
    except Exception:                                    # noqa: BLE001
        return None


# ── Discord ──────────────────────────────────────────────────────────────────────────────────────────────────────────
def _color(sv):
    try:
        c = (_j(os.path.join(BASE, 'datos', 'colores_sv_marca.json'), {}).get('usar') or {}).get(sv) or ''
        return int(str(c).lstrip('#'), 16) if c else 0xE41373
    except ValueError:
        return 0xE41373


def _autor(s, canal, msg):
    """`(id del autor o '', código)` del mensaje de la llave. Un webhook o un bot no es un organizador: `''`."""
    try:
        r = s.get('%s/channels/%s/messages/%s' % (API, canal, msg), timeout=20)
    except Exception:                                    # noqa: BLE001
        return '', None
    if r.status_code != 200:
        return '', r.status_code
    a = (r.json() or {}).get('author') or {}
    return ('' if a.get('bot') or (r.json() or {}).get('webhook_id') else str(a.get('id') or '')), 200


def _imagen(k, L):
    """La imagen de `/llave` (`kit.html_llave()`) de esta llave, en R2. La URL."""
    import kit as K
    sv = L.get('sv') or ''
    os.makedirs(K.SALIDA, exist_ok=True)
    ruta = os.path.join(K.SALIDA, 'leida_%s.png' % k)
    K.foto(K.html_llave(nombre_de(L), batallas(L), sv, K._sv_datos(sv)), ruta)
    sello = hashlib.sha1(open(ruta, 'rb').read()).hexdigest()[:10]
    return K.subir(ruta, 'kit/leida-%s-%s.png' % (k, sello))


def _postear(s, canal, m):
    try:
        r = s.post('%s/channels/%s/messages' % (API, canal), data=json.dumps(m), timeout=20)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ ¿lo leí bien?: %s' % str(e)[:60])
        return None, ''
    if r.status_code in (200, 201):
        return r.status_code, str(r.json().get('id') or '')
    print('   ⚠️ ¿lo leí bien?: Discord dijo %s %s' % (r.status_code, r.text[:100]))
    return r.status_code, ''


def nombre_hilo(L):
    """El nombre del hilo de la pregunta (Discord: hasta 100)."""
    return ('👀 ¿Lo leí bien? · %s' % nombre_de(L))[:100]


def _codigo(r):
    try:
        return (r.json() or {}).get('code')
    except ValueError:
        return None


def _barrer(s, canal, hilo=''):
    """🧹 Borra del canal de la llave el «X started a thread: 👀 ¿Lo leí bien? · …» (tipo 18) que deja Discord al abrir un
    hilo público (Dlx, 07/12/2026, con la captura de KOM VOL.14: «make sure to always eliminate these messages bc looks
    ugly»). Sólo los del bot y con este nombre: nunca toca otro mensaje. Cuántos borró."""
    try:
        r = s.get('%s/channels/%s/messages?limit=50' % (API, canal), timeout=20)
        ms = r.json() if r.status_code == 200 else []
    except Exception:                                    # noqa: BLE001
        return 0
    n = 0
    for m in ms if isinstance(ms, list) else []:
        ref = (m.get('message_reference') or {}).get('channel_id')
        if m.get('type') != 18 or not (m.get('author') or {}).get('bot') \
                or not (str(m.get('content') or '').startswith('👀 ¿Lo leí bien?') or (hilo and ref == str(hilo))):
            continue
        try:
            if s.delete('%s/channels/%s/messages/%s' % (API, canal, m['id']), timeout=20).status_code in (200, 204):
                n += 1
        except Exception:                                # noqa: BLE001
            pass
    return n


def _hilo(s, canal, msg, nom, autor=''):
    """`(id del hilo o '', código)`. 🔒 PRIVADO primero (Dlx, 07/12/2026: «it shouldn't do that if it is a private
    one»): un hilo privado no deja el «X started a thread» en el canal de la llave y sólo lo ven el organizador (se lo
    suma) y los mods. Sin permiso para hilos privados, el de antes: un hilo público sobre el mensaje de la llave
    (Discord lo numera igual que el mensaje), y se barre el aviso que deja. `''` si no hay permiso para ninguno;
    `(None, None)` si hay que probar en otra corrida."""
    try:
        r = s.post('%s/channels/%s/threads' % (API, canal), timeout=20,
                   data=json.dumps({'name': nom[:100], 'type': 12, 'invitable': False, 'auto_archive_duration': 1440}))
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ ¿lo leí bien?: %s' % str(e)[:60])
        return None, None
    if r.status_code in (200, 201):
        h = str(r.json().get('id') or '')
        if autor:
            try:
                s.put('%s/channels/%s/thread-members/%s' % (API, h, autor), timeout=20)
            except Exception:                            # noqa: BLE001
                pass                                     # la mención de la pregunta también lo suma
        _barrer(s, canal, h)
        return h, r.status_code
    if r.status_code == 429 or r.status_code >= 500:
        return None, None
    try:
        r = s.post('%s/channels/%s/messages/%s/threads' % (API, canal, msg),
                   data=json.dumps({'name': nom[:100], 'auto_archive_duration': 1440}), timeout=20)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ ¿lo leí bien?: %s' % str(e)[:60])
        return None, None
    if r.status_code in (200, 201):
        h = str(r.json().get('id') or msg)
        _barrer(s, canal, h)
        return h, r.status_code
    if _codigo(r) == 160004:                              # la llave ya tiene su hilo: se pregunta en ése
        return str(msg), 200
    if r.status_code == 429 or r.status_code >= 500:
        return None, None
    print('   ⚠️ ¿lo leí bien?: no pude abrir el hilo (%s %s)' % (r.status_code, r.text[:80]))
    return '', r.status_code


#: 📬 el hilo del organizador cuando no tiene uno abierto: el mismo nombre que los del buzón (bot/buzon.js `nombreHilo()`)
NOMBRE_SU_HILO = '📬 Tus avisos'
#: (la prueba) `cuerpo -> dict` en lugar del Worker
OBJETO = None


def _objeto(cuerpo):
    """Le pregunta al buzón del objeto (`/avisos/buzon`, con la clave del ciclo). `None` si no contesta."""
    if OBJETO:
        return OBJETO(cuerpo)
    try:
        import requests
        import avisar as AV
        t = AV._token()
        if not t:
            return None
        r = requests.post(AV.WORKER + '/avisos/buzon', data=json.dumps(cuerpo).encode('utf-8'), timeout=20,
                          headers={'x-lg-ciclo': CC.clave(t), 'content-type': 'application/json'})
        return r.json() if r.ok else None
    except Exception:                                    # noqa: BLE001
        return None


def _su_hilo(s, autor, canal, sv, nuevo=False):
    """📬 El hilo privado del organizador (07/12/2026): el de su buzón si tiene uno abierto, o uno nuevo en el canal de la
    llave, que se le anota al buzón. El id; `''` si no se pudo (se cae al hilo de la llave); `None` si hay que probar en
    otra corrida. Con `nuevo`, no pregunta por el abierto (ya no estaba)."""
    if not nuevo:
        x = _objeto({'fase': 'de', 'quien': autor})
        if x is None:
            return None
        if x.get('hilo'):
            return str(x['hilo'])
    try:
        r = s.post('%s/channels/%s/threads' % (API, canal), timeout=20,
                   data=json.dumps({'name': NOMBRE_SU_HILO, 'type': 12, 'invitable': False, 'auto_archive_duration': 1440}))
    except Exception:                                    # noqa: BLE001
        return None
    if r.status_code in (200, 201):
        h = str(r.json().get('id') or '')
        try:
            s.put('%s/channels/%s/thread-members/%s' % (API, h, autor), timeout=20)
        except Exception:                                # noqa: BLE001
            pass                                         # la mención de la pregunta también lo suma
        _objeto({'fase': 'registrar', 'quien': autor, 'hilo': h, 'sv': sv or ''})
        return h
    if r.status_code == 429 or r.status_code >= 500:
        return None
    return ''


def _en_su_hilo(s, autor, canal, sv, m):
    """📬 Pregunta en el hilo del organizador. `(hilo, id del mensaje)`; `('', '')` si no se pudo; `None` para otra corrida."""
    h = _su_hilo(s, autor, canal, sv)
    if h is None:
        return None
    if not h:
        return '', ''
    cod, mid = _postear(s, h, m)
    if cod is None:
        return None
    if not mid and cod in (403, 404):
        # su hilo ya no está (lo borraron o venció): uno nuevo
        h = _su_hilo(s, autor, canal, sv, nuevo=True)
        if h is None:
            return None
        cod, mid = _postear(s, h, m) if h else (cod, '')
    return (h, mid) if mid else ('', '')


def _preguntar(s, k, L, hoy):
    """Manda la pregunta de la llave `k`. Lo que se anota en el estado, o `None` si hay que probar en otra corrida."""
    import finales as FIN
    links = [p for p in map(partes_link, L.get('links') or []) if p]
    g, canal, msg = links[-1]
    autor, cod = _autor(s, canal, msg)
    if cod is None:
        return None
    if cod != 200:
        print('   ⏸️ #%s: no pude leer el mensaje de la llave (%s): no se pregunta' % (k, cod))
        return {'n': int(k), 'sv': L.get('sv'), 'sin': 'mensaje %s' % cod, 'dia_pregunta': hoy.isoformat()}
    url = _imagen(k, L)
    color = _color(L.get('sv'))
    falta = _menu(k, L)
    m = mensaje(k, L, autor, url, 1, color, falta=falta)
    # 🧵 EN SU HILO, NO EN EL CANAL DE LLAVES (Dlx, 06/12/2026: «que cree eso en el hilo del organizador y le envíe eso
    # ahí, no en el canal de llaves»): un hilo sobre el mensaje de la llave, y la pregunta adentro. La mención de arriba
    # suma al organizador al hilo, así que le suena igual. Sin permiso para el hilo, el chat de staff: nunca el canal
    # 📬 primero en EL HILO DEL ORGANIZADOR (07/12/2026): todas sus llaves en uno, no un hilo por llave
    su = _en_su_hilo(s, autor, canal, L.get('sv'), m) if autor else ('', '')
    if su is None:
        return None
    if su[1]:
        hilo, cod_h = su[0], 200
        cod, mid = 200, su[1]
        donde, canal_p = 'buzon', hilo
    else:
        hilo, cod_h = _hilo(s, canal, msg, nombre_hilo(L), autor)
        if cod_h is None:
            return None
        cod, mid = (_postear(s, hilo, m) if hilo else (403, ''))
        donde, canal_p = 'hilo', hilo
    if cod is None:
        return None
    if cod == 403:
        # 🛡️ sin permiso en el canal de la llave: el chat de staff, como `finales.py`
        mid, canal_p, donde = '', '', ''
        try:
            cs = s.get('%s/guilds/%s/channels' % (API, g), timeout=20).json()
        except Exception:                                # noqa: BLE001
            cs = []
        for c in FIN.canales_staff(cs if isinstance(cs, list) else []):
            _c, mid = _postear(s, c, mensaje(k, L, autor, url, 1, color,
                                             staff_link='https://discord.com/channels/%s/%s/%s' % (g, canal, msg), falta=falta))
            if mid:
                canal_p, donde = c, 'staff'
                break
    elif not mid:
        # 🔁 lo de Discord que pasa (un 429, un 5xx) se prueba en la corrida siguiente; lo que no (un 400), se anota una vez
        if cod == 429 or cod >= 500:
            return None
        return {'n': int(k), 'sv': L.get('sv'), 'sin': 'discord %s' % cod, 'dia_pregunta': hoy.isoformat()}
    print('   👀 #%s %s · %s: %s' % (k, nombre_de(L)[:30], L.get('sv'), 'le pregunté a <@%s>%s' % (autor or 'nadie', ' (en el chat de staff)'
                                                                     if donde == 'staff' else '') if mid else 'sin permiso en ningún canal'))
    return {'n': int(k), 'sv': L.get('sv'), 'autor': autor, 'canal': canal_p, 'msg': mid, 'donde': donde, 'v': 1, 'barrido': True,
            'huella': huella(L), 'url': url, 'dia_pregunta': hoy.isoformat(), 'preguntada': _ahora_et(),
            **({} if mid else {'sin': 'sin permiso'})}


def _editar(s, k, L, f):
    """La llave cambió: la imagen nueva en el MISMO mensaje, y los botones con la versión nueva."""
    url = _imagen(k, L)
    v = int(f.get('v') or 1) + 1
    m = mensaje(k, L, f.get('autor'), url, v, _color(L.get('sv')),
                staff_link=('https://discord.com/channels/%s' % '/'.join(partes_link((L.get('links') or [''])[-1]) or ())
                            if f.get('donde') == 'staff' else ''), cambio=_ahora_et(), falta=_menu(k, L, f))
    try:
        r = s.patch('%s/channels/%s/messages/%s' % (API, f['canal'], f['msg']), data=json.dumps(m), timeout=20)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ ¿lo leí bien?: %s' % str(e)[:60])
        return False
    if r.status_code == 404 and f.get('donde') == 'buzon':
        # 🧹 la confirmaron y se borró la pregunta: la llave cambió después, así que se pregunta otra vez en su hilo
        links = [p for p in map(partes_link, L.get('links') or []) if p]
        su = _en_su_hilo(s, f.get('autor') or '', links[-1][1], L.get('sv'), m) if links and f.get('autor') else ('', '')
        if su is None:
            return False
        if not su[1]:
            f['huella'] = huella(L)      # sin dónde preguntar: no se vuelve a probar cada corrida
            return False
        f.update(canal=su[0], msg=su[1])
    elif r.status_code == 404 and f.get('donde') == 'hilo':
        # 🧹 la confirmaron y se borró (el Worker, al tocar ✅): la llave cambió después, así que se pregunta otra vez en
        # su hilo (o en uno nuevo, si se fue entero). Sin mencionar: es la misma llave
        links = [p for p in map(partes_link, L.get('links') or []) if p]
        hilo, cod_h = _hilo(s, links[-1][1], links[-1][2], nombre_hilo(L), f.get('autor') or '') if links else ('', 403)
        if cod_h is None:
            return False
        cod, mid = _postear(s, hilo, m) if hilo else (403, '')
        if not mid:
            f['huella'] = huella(L)      # sin dónde preguntar: no se vuelve a probar cada corrida
            return False
        f.update(canal=hilo, msg=mid)
    elif r.status_code != 200:
        print('   ⚠️ #%s: no pude editar la pregunta (%s)' % (k, r.status_code))
        if r.status_code in (403, 404):
            f['huella'] = huella(L)      # el mensaje ya no está: no se vuelve a probar cada corrida
        return False
    f.update(v=v, huella=huella(L), url=url, cambio=_ahora_et())
    f.pop('conf', None)
    f.pop('mal', None)
    print('   🔁 #%s %s: la llave cambió, edité la pregunta (versión %d)' % (k, nombre_de(L)[:30], v))
    return True


def correr(aplicar_=False):
    estado = _cargar()
    from zoneinfo import ZoneInfo
    hoy = datetime.datetime.now(ZoneInfo('America/New_York')).date()
    llaves = _j(LLAVES, {})
    cambio = 0
    if aplicar_:
        resp = respuestas()
        if resp:
            import verificar_llaves as VL
            cambio += aplicar(estado, resp, VL.observados(), VL.huella_de)
    nuevas = candidatas(llaves, estado, hoy)
    editar = para_editar(llaves, estado, hoy)
    if not aplicar_:
        for k in nuevas:
            print('   👀 le preguntaría por #%s %s · %s' % (k, nombre_de(llaves[k])[:30], llaves[k].get('sv')))
        for k in editar:
            print('   🔁 editaría la pregunta de #%s (la llave cambió)' % k)
        print('   (simulacro: no escribí nada)')
        return 0
    # 🧹 los «started a thread» que quedaron de antes del 07/12/2026 (y de las que no pudieron barrerse al abrir el hilo):
    # una vuelta por canal de llave, sólo las preguntas de los últimos días que no se barrieron todavía
    barrer = {}
    for k, f in estado.items():
        if f.get('donde') == 'hilo' and not f.get('barrido') and k in llaves                 and (hoy - datetime.date.fromisoformat(f.get('dia_pregunta') or '2000-01-01')).days <= 3:
            links = [p for p in map(partes_link, llaves[k].get('links') or []) if p]
            if links:
                barrer.setdefault(links[-1][1], []).append(k)
    if nuevas or editar or barrer:
        import requests
        import avisar as AV
        t = AV._token()
        if t:
            s = requests.Session()
            s.headers.update({'Authorization': 'Bot ' + t, 'Content-Type': 'application/json'})
            for c, ks in barrer.items():
                n = _barrer(s, c)
                if n:
                    print('   🧹 ¿lo leí bien?: borré %d aviso(s) de «started a thread» en el canal de la llave' % n)
                for k in ks:
                    estado[k]['barrido'] = True
                cambio += 1
            hechas = 0
            for k in editar:
                if hechas >= TOPE:
                    break
                try:
                    cambio += _editar(s, k, llaves[k], estado[k])
                except (Exception, SystemExit) as e:     # noqa: BLE001  SystemExit: el navegador no bajó
                    print('   ⚠️ #%s: no pude editar (%r)' % (k, e))
                hechas += 1
            for k in nuevas:
                if hechas >= TOPE:
                    break
                try:
                    x = _preguntar(s, k, llaves[k], hoy)
                except (Exception, SystemExit) as e:     # noqa: BLE001
                    print('   ⚠️ #%s: no pude preguntar (%r)' % (k, e))
                    x = None
                if x:
                    estado[k] = x
                    cambio += 1
                hechas += 1
        else:
            print('   ⚠️ ¿lo leí bien?: sin token')
    if cambio:
        _guardar(estado)
    print('   👀 ¿lo leí bien?: %d pregunta(s) nueva(s), %d editada(s) posible(s), %d confirmada(s) en total'
          % (len(nuevas), len(editar), len(confirmadas(estado))))
    return 0


# ── el self-check ────────────────────────────────────────────────────────────────────────────────────────────────────
def self_check():
    """`[lo que salió mal]`."""
    malos = []
    hoy = datetime.date(2026, 12, 2)
    L = {'n': 740, 'nombre': '__ COPA X __', 'sv': 'FFA', 'fecha': '01/12', 'dia': '2026-12-01',
         'links': ['https://discord.com/channels/1/2/3'],
         'rondas': [{'r': 'Semifinales', 'b': [[['Ana', 'Bea'], 'Ana', ''], [['Cami', 'Dora'], 'Cami', '']]},
                    {'r': 'Final', 'b': [[['Ana', 'Cami'], 'Ana', '']]}]}
    sin = dict(L, rondas=[{'r': 'Final', 'b': [[['Ana', 'Cami'], '', 'sin ganador: espera en ✅ Decidir']]}])
    ll = {'740': L, '741': dict(L, sv='LKR'), '742': dict(L, dia='2026-11-30'), '743': sin, '744': dict(L, links=[]),
          '745': dict(L, dia='2026-12-02', sv='DDF'), '746': dict(L, dia='2026-12-01')}
    if candidatas(ll, {'746': {}}, hoy) != ['740', '745']:
        malos.append('a quién se pregunta: FFA y DDF, desde el 01/12, con campeón y link, una vez (%s)' % candidatas(ll, {'746': {}}, hoy))
    if candidatas(ll, {}, datetime.date(2026, 12, 9)):
        malos.append('una llave de hace más de %d días no se pregunta por primera vez' % DIAS)
    m = mensaje('740', L, '832733202769641554', 'https://pub-x.r2.dev/kit/leida-740-a.png', 1, 0x26045B)
    top = m['components']
    if top[0] != {'type': 10, 'content': '<@832733202769641554>'} or top[1]['type'] != 17 or m['flags'] != 32768:
        malos.append('la mención va afuera del recuadro, arriba, y el mensaje es V2')
    if m['allowed_mentions'] != {'users': ['832733202769641554'], 'replied_user': False}:
        malos.append('suena sólo el organizador (%s)' % m['allowed_mentions'])
    if '<@' in json.dumps(top[1], ensure_ascii=False):
        malos.append('adentro del recuadro no hay menciones')
    if not any(c['type'] == 12 and c['items'][0]['media']['url'].endswith('leida-740-a.png') for c in top[1]['components']):
        malos.append('la imagen va en el recuadro')
    ids = [b.get('custom_id') or b.get('url') for b in top[2]['components']]
    if ids != ['lb:ok:740:832733202769641554:1', 'lb:mal:740:832733202769641554:1', WEB + '/freestyle-rap/llave/740?de=dc-lo-lei-bien'] \
            or any(len(str(x)) > 100 for x in ids):
        malos.append('los botones: Está bien, Algo está mal (con la versión) y La llave (%s)' % ids)
    if 'COPA X' not in json.dumps(m, ensure_ascii=False) or '__' in top[1]['components'][0]['content']:
        malos.append('el nombre sin los guiones bajos del organizador')
    texto = json.dumps(m, ensure_ascii=False)
    if '—' in texto or re.search(r'\b(vos|tenés|podés|tocá|mirá)\b', texto):
        malos.append('el texto: de tú y sin rayas')
    e = mensaje('740', L, '832733202769641554', 'u', 2, 1, cambio='02/12 9:00 PM ET')
    if e['components'][0]['type'] != 17 or e['allowed_mentions'] != {'users': [], 'parse': [], 'replied_user': False} or ':2' not in json.dumps(e) \
            or 'La llave cambió' not in json.dumps(e, ensure_ascii=False):
        malos.append('la edición: sin mencionar, «la llave cambió» y los botones con la versión nueva')
    st = mensaje('740', L, '', 'u', 1, 1, staff_link='https://discord.com/channels/1/2/3')
    if st['components'][0]['type'] != 17 or 'ver la llave](https://discord.com/channels/1/2/3)' not in json.dumps(st, ensure_ascii=False) \
            or 'lb:ok:740:0:1' not in json.dumps(st):
        malos.append('al chat de staff y sin organizador conocido: con el link y sin mención')
    # 🧵 el hilo sobre la llave: nuevo, el que ya tenía (160004) o ninguno (sin permiso: al staff, nunca al canal)
    class _R:
        def __init__(self, c, d): self.status_code, self.d, self.text = c, d, ''
        def json(self): return self.d
    class _S:
        """Discord de mentira: `rutas[(método, final de la url)]` = respuesta (o lista de respuestas, una por pedido)."""
        def __init__(self, rutas): self.rutas, self.pedidos, self.cuerpo = rutas, [], None
        def _r(self, m, url, data=None):
            self.pedidos.append((m, url.replace(API, ''), json.loads(data) if data else None))
            for (mm, fin), r in self.rutas.items():
                if mm == m and url.endswith(fin):
                    return r.pop(0) if isinstance(r, list) else r
            return _R(404, {})
        def post(self, url, data=None, timeout=0):
            self.cuerpo = json.loads(data)
            return self._r('POST', url, data)
        def put(self, url, timeout=0): return self._r('PUT', url)
        def get(self, url, timeout=0): return self._r('GET', url.split('?')[0])
        def delete(self, url, timeout=0): return self._r('DELETE', url)
    sis = [{'id': '90', 'type': 18, 'author': {'bot': True}, 'content': '👀 ¿Lo leí bien? · KOM VOL.14'},
           {'id': '91', 'type': 18, 'author': {'bot': True}, 'content': 'otro hilo', 'message_reference': {'channel_id': '77'}},
           {'id': '92', 'type': 18, 'author': {'bot': False}, 'content': '👀 ¿Lo leí bien? · X'},
           {'id': '93', 'type': 0, 'author': {'bot': True}, 'content': '👀 ¿Lo leí bien? · X'}]
    sn = _S({('POST', '/channels/2/threads'): _R(201, {'id': '77'}), ('PUT', '/thread-members/5'): _R(204, {}),
             ('GET', '/channels/2/messages'): _R(200, sis), ('DELETE', '/messages/90'): _R(204, {}), ('DELETE', '/messages/91'): _R(204, {})})
    if _hilo(sn, '2', '3', nombre_hilo(dict(L, nombre='X' * 200)), '5') != ('77', 201) or len(sn.cuerpo['name']) > 100 \
            or not sn.cuerpo['name'].startswith('👀 ¿Lo leí bien? · ') or sn.cuerpo.get('type') != 12 or sn.cuerpo.get('invitable') is not False \
            or ('PUT', '/channels/77/thread-members/5', None) not in sn.pedidos:
        malos.append('el hilo nuevo: privado, su id, el organizador adentro y un nombre de hasta 100')
    if sorted(p[1] for p in sn.pedidos if p[0] == 'DELETE') != ['/channels/2/messages/90', '/channels/2/messages/91']:
        malos.append('el aviso «started a thread»: se borran sólo los del bot, de tipo 18 y de esta pregunta (%s)' % sn.pedidos)
    sp = _S({('POST', '/channels/2/threads'): _R(403, {'code': 50013}), ('POST', '/messages/3/threads'): _R(201, {'id': '3'}),
             ('GET', '/channels/2/messages'): _R(200, sis[:1]), ('DELETE', '/messages/90'): _R(204, {})})
    if _hilo(sp, '2', '3', 'x') != ('3', 201) or ('DELETE', '/channels/2/messages/90', None) not in sp.pedidos:
        malos.append('sin permiso para hilos privados: el público sobre la llave, y se barre su aviso')
    if _hilo(_S({('POST', '/channels/2/threads'): _R(403, {}), ('POST', '/messages/3/threads'): _R(400, {'code': 160004})}), '2', '3', 'x') != ('3', 200) \
            or _hilo(_S({('POST', '/threads'): _R(403, {'code': 50013})}), '2', '3', 'x')[0] != '' \
            or _hilo(_S({('POST', '/channels/2/threads'): _R(429, {})}), '2', '3', 'x') != (None, None):
        malos.append('el hilo: el que ya tenía la llave, sin permiso nada, y un 429 se prueba después')
    # 📬 el hilo del organizador (07/12/2026): el abierto de su buzón, o uno nuevo que se le anota
    global OBJETO
    al = []

    def _obj(c, hilo=''):
        al.append(c)
        return {'hilo': hilo} if c['fase'] == 'de' else {'ok': True}
    try:
        OBJETO = lambda c: _obj(c, '55')                 # noqa: E731
        sa = _S({('POST', '/channels/55/messages'): _R(200, {'id': '501'})})
        if _en_su_hilo(sa, '5', '2', 'FFA', m) != ('55', '501') or any(p[1].endswith('/threads') for p in sa.pedidos):
            malos.append('con su hilo de avisos abierto, la pregunta va ahí y no se abre ningún hilo')
        al.clear()
        OBJETO = _obj
        sb = _S({('POST', '/channels/2/threads'): _R(201, {'id': '66'}), ('PUT', '/thread-members/5'): _R(204, {}),
                 ('POST', '/channels/66/messages'): _R(200, {'id': '601'})})
        if _en_su_hilo(sb, '5', '2', 'FFA', m) != ('66', '601') \
                or [c['fase'] for c in al] != ['de', 'registrar'] or al[1] != {'fase': 'registrar', 'quien': '5', 'hilo': '66', 'sv': 'FFA'}:
            malos.append('sin hilo abierto: uno privado en el canal de la llave, con su nombre de buzón, y se le anota al buzón (%s)' % al)
        crear = [p for p in sb.pedidos if p[1] == '/channels/2/threads']
        if not crear or crear[0][2] != {'name': NOMBRE_SU_HILO, 'type': 12, 'invitable': False, 'auto_archive_duration': 1440}:
            malos.append('el hilo nuevo del organizador: privado y llamado como los del buzón')
        al.clear()
        OBJETO = lambda c: _obj(c, '77')                 # noqa: E731
        sc = _S({('POST', '/channels/77/messages'): _R(404, {'code': 10003}), ('POST', '/channels/2/threads'): _R(201, {'id': '88'}),
                 ('POST', '/channels/88/messages'): _R(200, {'id': '801'})})
        if _en_su_hilo(sc, '5', '2', 'FFA', m) != ('88', '801'):
            malos.append('si su hilo ya no estaba: se abre otro')
        OBJETO = lambda c: None                          # noqa: E731
        if _en_su_hilo(sc, '5', '2', 'FFA', m) is not None:
            malos.append('sin el objeto, se prueba en otra corrida')
        OBJETO = _obj
        if _en_su_hilo(_S({('POST', '/channels/2/threads'): _R(403, {'code': 50013})}), '5', '2', 'FFA', m) != ('', ''):
            malos.append('sin permiso para abrirle un hilo: se cae al hilo de la llave')
    finally:
        OBJETO = None
    # los cambios de la llave: otra imagen, se edita; la misma, no
    est = {'740': {'msg': '9', 'huella': huella(L), 'dia_pregunta': '2026-12-01', 'v': 1, 'autor': '5'}}
    if para_editar(ll, est, hoy) or para_editar(dict(ll, **{'740': dict(L, rondas=L['rondas'][:1])}), est, hoy) != ['740'] \
            or para_editar(dict(ll, **{'740': dict(L, rondas=L['rondas'][:1])}), est, datetime.date(2026, 12, 30)):
        malos.append('editar sólo si la imagen cambió, y hasta %d días después' % EDITAR_DIAS)
    # lo que contestaron: la versión que se muestra, quién y si vale como prueba
    est = {'740': {'v': 2, 'autor': '5'}, '741': {'v': 1, 'autor': '5'}, '742': {'v': 1, 'autor': '5'}}
    resp = {'740:1': {'que': 'ok', 'quien': '5', 't': 1}, '740:2': {'que': 'ok', 'quien': '6', 't': 2},
            '741:1': {'que': 'ok', 'quien': '7', 't': 3}, '742:1': {'que': 'mal', 'quien': '5', 't': 4}, '999:1': {'que': 'ok'}}
    n = aplicar(est, resp, {'h7'}, lambda q: 'h' + q)
    if n != 3 or est['740']['conf'] != {'quien': '6', 't': 2, 'por': 'otro', 'prueba': True} \
            or est['741']['conf']['prueba'] or est['742']['mal']['por'] != 'org' or est['742'].get('conf'):
        malos.append('lo contestado: sólo la versión de ahora, el staff vale, el observado no (%s)' % est)
    if confirmadas(est) != {'740'}:
        malos.append('la página muestra ✓ sólo en lo confirmado que vale (%s)' % confirmadas(est))
    if aplicar(est, resp, set(), None):
        malos.append('lo ya anotado no se vuelve a anotar')
    # 🚫 «no vino»: entre el recuadro y los botones, sin nadie no sale, lo marcado queda elegido, y vale la última elección
    mf = mensaje('740', L, '5', 'u', 3, 1, falta=(['Eze', 'Vandu'], ('Vandu',)))['components']
    sel = mf[3]['components'][0] if len(mf) == 5 else {}
    if len(mf) != 5 or not mf[2]['content'].startswith('🚫 Anotado: no vino **Vandu**') or sel.get('custom_id') != 'lb:falta:740:5:3' \
            or [(o['value'], o['default']) for o in sel['options']] != [('Vandu', True), ('Eze', False)] or sel['min_values'] != 0 or sel['max_values'] != 2:
        malos.append('el menú de «no vino» (%s)' % mf[2:4])
    if menu_falta('740', '5', 1, ()) or len(m['components']) != 3:
        malos.append('sin nadie que mostrar, el menú no sale')
    est = {'740': {'v': 2, 'autor': '5'}, '741': {'v': 1, 'autor': '5'}}
    resp = {'740:1:f': {'que': 'falta', 'nombres': ['Eze'], 'quien': '5', 't': 9}, '740:2:f': {'que': 'falta', 'nombres': [], 'quien': '5', 't': 12},
            '741:1:f': {'que': 'falta', 'nombres': ['Eze'], 'quien': '7', 't': 3}}
    if aplicar(est, dict(resp, **{'740:2:f': dict(resp['740:2:f'], t=1)}), {'h7'}, lambda q: 'h' + q) != 3 or est['740']['falta']['nombres'] != ['Eze'] \
            or est['741']['falta']['prueba'] or aplicar(est, resp, set(), None) != 1 or est['740']['falta']['nombres'] != [] or aplicar(est, resp, set(), None):
        malos.append('quién no vino: la última elección de cualquier versión, se puede corregir y el observado no vale (%s)' % est)
    if batallas(L)[-1] != ('Final', ['Ana', 'Cami'], 'Ana') or not tiene_campeon(L) or tiene_campeon(sin):
        malos.append('las batallas para la imagen y el campeón')
    return malos


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        malos = self_check()
        for x in malos:
            print('   ❌ %s' % x)
        print('   %s ¿lo leí bien?: a quién, el mensaje, los botones con su versión, la edición y lo contestado'
              % ('❌' if malos else '✅'))
        return 1 if malos else 0
    return correr('--aplicar' in sys.argv)


if __name__ == '__main__':
    sys.exit(main())
