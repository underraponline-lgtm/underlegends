# -*- coding: utf-8 -*-
"""📋 LA PLANTILLA DE LLAVE: cómo escribir una llave para que el bot la lea sola. Recomendada, no obligatoria.

    python bot/plantilla_llave.py --auto                 el self-check (sin red): el lector la lee entera y las copias
    python bot/plantilla_llave.py --copias               reescribe las dos copias (bot/plantilla_llave.js, web/src/…json)
    python bot/plantilla_llave.py --publicar FFA DDF     qué haría en el canal de llaves de cada uno (sólo lee Discord)
    python bot/plantilla_llave.py --publicar FFA DDF --aplicar   la publica y la fija (o edita la que ya fijó)

Dlx, 01/12/2026, a la revisión de las llaves de la T1 (`privado/llaves_t1/salud.md`, §4, punto 5): *«haz todos»*. El
12/10 se propuso sin un ejemplo y no se entendió; ahora va con las cinco reglas y el ejemplo, en tres lugares:

    · un panel fijado en el canal de llaves de cada servidor (esto, con `--publicar`; por ahora FFA y DDF),
    · el botón «📋 Plantilla» de `/llave` (`pl:ver` en bot/worker.js; «📄 El ejemplo, para copiar» es `pl:ej`),
    · la pestaña «Para organizar» de la Guía de la página (`web/src/guia2.jsx`, `/freestyle-rap/guia/organizar`).

🔑 UN SOLO LUGAR: el texto vive acá. `bot/plantilla_llave.js` (el Worker) y `web/src/plantilla_llave.json` (la página)
son copias que escribe `--copias`, y el self-check se pone rojo si se separan.

🔎 EL EJEMPLO SE PASÓ POR EL LECTOR ANTES DE MANDARLO (lo pedía el punto 5). Tal como estaba en el informe, Python leía
bien las rondas y el campeón, pero NO el tercer puesto: `🥉 Number` sin la palabra no es una etiqueta que el lector
conozca, y el renglón «Walk-in: Tato (entró en cuartos)» debajo del podio se leía como un segundo nombre del tercer
puesto (el promedio de los dos). Por eso el podio lleva el puesto escrito (`🥉 Tercer puesto: Number`) y el walk-in va
al lado del nombre, que es lo que ya decía la regla 4. Con eso salen las ocho batallas con su ganador
(`leer_ejemplo()`), y el ejemplo es también un caso de `bot/llaves_casos.json`: la página en vivo lo lee igual.

⚠️ SÓLO LEE DISCORD SIN `--aplicar`, y con `--aplicar` publica UNA vez por canal: si ya hay una plantilla nuestra fijada
ahí, la edita (`avisar una vez, y editar`). Sin permiso para escribir no hace nada; sin permiso para fijar, la deja
publicada sin fijar y lo dice.
"""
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

WEB = 'https://underlegends.pages.dev'
API = 'https://discord.com/api/v10'
#: dónde se publica por ahora (Dlx, 01/12/2026: «sólo FFA y DDF», los que ya contestan las preguntas del bot)
SERVIDORES = ('FFA', 'DDF')
JS = os.path.join(SCR, 'plantilla_llave.js')
WEB_JSON = os.path.join(BASE, 'web', 'src', 'plantilla_llave.json')

TITULO = '📋 Plantilla de llave'
INTRO = ('Si escribes tu llave así, el bot de la **Liga Global** la lee solo y tus resultados entran al ranking sin '
         'preguntarte nada. Es una recomendación, no una obligación: tu llave cuenta igual.')
REGLAS = [
    'El nombre del evento en el primer renglón, siempre igual, y no lo cambies después.',
    'Una ronda por título, escrita de corrido (`CUARTOS`, no `C U A R T O S`).',
    'Una batalla por renglón: `Nombre 🇦🇷 vs Nombre 🇨🇱`, con la bandera de cada uno.',
    'Al terminar, el podio con 🥇 🥈 🥉 y el puesto escrito (`🥇 Campeón: Nombre`). Si alguien entró de walk-in o volvió '
    'revivido, escríbelo entre paréntesis al lado de su nombre: `Tato 🇸🇻 (walk-in)`.',
    'Si te equivocas, edita el mismo mensaje: no publiques otro.',
]
EJEMPLO = '\n'.join([
    '# NOMBRE DEL EVENTO VOL. 3',
    '1 vs 1 · 29/11',
    '',
    '## CUARTOS',
    'Makmah 🇻🇪 vs Mito 🇦🇷',
    'Number 🇺🇾 vs Deko 🇦🇷',
    'Leyenda 🇦🇷 vs Tato 🇸🇻',
    'Vilca 🇵🇪 vs Shadow 🇨🇴',
    '',
    '## SEMIFINALES',
    'Makmah 🇻🇪 vs Number 🇺🇾',
    'Tato 🇸🇻 vs Vilca 🇵🇪',
    '',
    '## TERCER PUESTO',
    'Number 🇺🇾 vs Vilca 🇵🇪',
    '',
    '## FINAL',
    'Makmah 🇻🇪 vs Tato 🇸🇻',
    '',
    '🥇 Campeón: Makmah 🇻🇪',
    '🥈 Subcampeón: Tato 🇸🇻',
    '🥉 Tercer puesto: Number 🇺🇾',
])
CIERRE = 'Copia el ejemplo, cambia los nombres y publícalo en el canal de llaves de tu servidor.'
#: lo que el lector tiene que sacar del ejemplo: (ronda, lados, ganador), en orden
ESPERADO = [
    ('CUARTOS', ['Makmah 🇻🇪', 'Mito 🇦🇷'], 'Makmah 🇻🇪'), ('CUARTOS', ['Number 🇺🇾', 'Deko 🇦🇷'], 'Number 🇺🇾'),
    ('CUARTOS', ['Leyenda 🇦🇷', 'Tato 🇸🇻'], 'Tato 🇸🇻'), ('CUARTOS', ['Vilca 🇵🇪', 'Shadow 🇨🇴'], 'Vilca 🇵🇪'),
    ('SEMIFINALES', ['Makmah 🇻🇪', 'Number 🇺🇾'], 'Makmah 🇻🇪'), ('SEMIFINALES', ['Tato 🇸🇻', 'Vilca 🇵🇪'], 'Tato 🇸🇻'),
    ('TERCER LUGAR', ['Number 🇺🇾', 'Vilca 🇵🇪'], 'Number 🇺🇾'), ('FINAL', ['Makmah 🇻🇪', 'Tato 🇸🇻'], 'Makmah 🇻🇪'),
]
#: la marca con la que se reconoce la plantilla ya fijada en un canal (para editarla en vez de publicar otra)
MARCA = 'Plantilla de llave'
#: la franja de arriba: la de «Eventos» del bot (bot/vista.js `portada()`, `PORTADA_V`)
PORTADA = WEB + '/discord/portada-eventos.png?v=1'
COLOR = 0xE41373


def datos():
    """Lo que leen la página y el Worker."""
    return {'titulo': TITULO, 'intro': INTRO, 'reglas': REGLAS, 'ejemplo': EJEMPLO, 'cierre': CIERRE}


def texto_reglas():
    return '\n'.join('**%d.** %s' % (i + 1, r) for i, r in enumerate(REGLAS))


def mensaje():
    """El panel, en Componentes V2: la franja, el texto, las reglas y el ejemplo en un bloque de código (que en Discord
    se copia con un toque), y debajo «El ejemplo, para copiar» (`pl:ej`, sólo a quien lo toca) y la Guía."""
    dentro = [
        {'type': 12, 'items': [{'media': {'url': PORTADA}, 'description': 'Under Legends · Eventos'}]},
        {'type': 10, 'content': '## %s\n%s' % (TITULO, INTRO)},
        {'type': 14, 'divider': True, 'spacing': 1},
        {'type': 10, 'content': texto_reglas()},
        {'type': 10, 'content': '**Ejemplo**\n```text\n%s\n```' % EJEMPLO},
        {'type': 10, 'content': '-# %s' % CIERRE},
    ]
    fila = {'type': 1, 'components': [
        {'type': 2, 'style': 2, 'label': 'El ejemplo, para copiar', 'emoji': {'name': '📄'}, 'custom_id': 'pl:ej'},
        {'type': 2, 'style': 5, 'label': 'La guía para organizar', 'emoji': {'name': '📖'},
         'url': WEB + '/freestyle-rap/guia/organizar?de=dc-plantilla-llave'}]}
    return {'flags': 32768, 'components': [{'type': 17, 'accent_color': COLOR, 'components': dentro}, fila],
            'allowed_mentions': {'parse': []}}


# ── las copias ───────────────────────────────────────────────────────────────────────────────────────────────────────
def js():
    return ('// 📋 LA PLANTILLA DE LLAVE (Dlx, 01/12/2026: «haz todos»). ⚠️ GENERADO por `python bot/plantilla_llave.py --copias`:\n'
            '// no se edita a mano. El texto vive en bot/plantilla_llave.py y su self-check se pone rojo si esto se separa.\n'
            '// La usan el botón «📋 Plantilla» de /llave (`pl:ver`) y «📄 El ejemplo, para copiar» (`pl:ej`) en bot/worker.js.\n'
            'export const PLANTILLA = %s;\n\n'
            '// el panel tal como se fija en el canal de llaves (`--publicar`); efímero, con `flags | 64`\n'
            'export const PLANTILLA_MSG = %s;\n'
            % (json.dumps(datos(), ensure_ascii=False, indent=2), json.dumps(mensaje(), ensure_ascii=False, indent=2)))


def web_json():
    return json.dumps(dict(datos(), _leeme='GENERADO por `python bot/plantilla_llave.py --copias`: no se edita a mano.'),
                      ensure_ascii=False, indent=1) + '\n'


def _leer(p):
    try:
        with io.open(p, encoding='utf-8') as f:
            return f.read()
    except OSError:
        return ''


def copias(escribir=False):
    """`[archivos que no coinciden]`; con `escribir`, los reescribe."""
    mal = []
    for p, t in ((JS, js()), (WEB_JSON, web_json())):
        if _leer(p) != t:
            mal.append(os.path.relpath(p, BASE))
            if escribir:
                with io.open(p, 'w', encoding='utf-8', newline='\n') as f:
                    f.write(t)
    return mal


# ── el lector ────────────────────────────────────────────────────────────────────────────────────────────────────────
def leer_ejemplo(texto=EJEMPLO):
    """`(título, [(ronda, lados, ganador)])` tal como lo lee el ciclo: `traducir()` y después `resolver()`."""
    import escuchar as E
    import llaves_a_entrada as L
    t = E.traducir(E.plano(texto))
    return L.titulo(texto), [(r, list(b), g) for r, b, g, _z in E.resolver(t)]


# ── publicar en el canal de llaves ───────────────────────────────────────────────────────────────────────────────────
VER, ENVIAR, GESTIONAR, HISTORIAL, ADMIN = 1 << 10, 1 << 11, 1 << 13, 1 << 16, 1 << 3
FIJAR = 1 << 51


def permisos(guild, roles, mis_roles, canal, yo):
    """Pura. Los permisos efectivos del bot en `canal` (el cálculo de Discord: @everyone, sus roles y las excepciones del
    canal, en ese orden). `roles`: los del servidor (`/guilds/<g>/roles`)."""
    por_id = {str(r.get('id')): int(r.get('permissions') or 0) for r in roles or []}
    base = por_id.get(str(guild), 0)
    for r in mis_roles or []:
        base |= por_id.get(str(r), 0)
    if base & ADMIN:
        return (1 << 53) - 1
    ows = {str(o.get('id')): o for o in (canal or {}).get('permission_overwrites') or []}
    ev = ows.get(str(guild))
    if ev:
        base = (base & ~int(ev.get('deny') or 0)) | int(ev.get('allow') or 0)
    allow = deny = 0
    for r in mis_roles or []:
        o = ows.get(str(r))
        if o:
            allow |= int(o.get('allow') or 0)
            deny |= int(o.get('deny') or 0)
    base = (base & ~deny) | allow
    m = ows.get(str(yo))
    if m:
        base = (base & ~int(m.get('deny') or 0)) | int(m.get('allow') or 0)
    return base


def que_falta(p):
    """Lo que le falta al bot para publicar y fijar, en palabras (`[]` si nada)."""
    out = []
    if not p & VER:
        out.append('ver el canal')
    if not p & ENVIAR:
        out.append('enviar mensajes')
    if not p & HISTORIAL:
        out.append('leer el historial')
    if not (p & GESTIONAR or p & FIJAR):
        out.append('fijar mensajes')
    return out


def canal_de(sv, guild, canales, llaves, setup=None):
    """Pura. El canal de llaves de `sv`: el de la llave más nueva que el bot leyó de ese servidor, entre los canales que
    se llaman de llaves (`escuchar.canal_de_llaves()`) o que el servidor eligió en `/setup`. `None` si no hay."""
    import escuchar as E
    cands = {str(c) for c, x in (canales or {}).items()
             if str((x or {}).get('guild') or '') == str(guild) and E.canal_de_llaves((x or {}).get('canal'))}
    cands |= {str(c) for c, x in (setup or {}).items() if str((x or {}).get('guild') or '') == str(guild)}
    if not cands:
        return None
    mejor = None
    for L in (llaves or {}).values():
        if not isinstance(L, dict) or L.get('sv') != sv:
            continue
        for u in L.get('links') or []:
            p = str(u).rstrip('/').split('/')
            if len(p) >= 3 and p[-2] in cands and p[-1].isdigit() and (mejor is None or int(p[-1]) > mejor[0]):
                mejor = (int(p[-1]), p[-2])
    return mejor[1] if mejor else sorted(cands)[0]


def es_nuestra(m, yo):
    """¿Es la plantilla que ya fijó el bot?"""
    if str(((m or {}).get('author') or {}).get('id') or '') != str(yo):
        return False
    return MARCA in json.dumps((m or {}).get('components') or [], ensure_ascii=False)


def _j(p, base):
    try:
        with io.open(p, encoding='utf-8') as f:
            return json.load(f) or base
    except (OSError, ValueError):
        return base


def _fijados(s, c):
    """Los mensajes fijados del canal: la ruta nueva de Discord (`messages/pins`) y, si no está, la de antes."""
    r = s.get('%s/channels/%s/messages/pins' % (API, c), timeout=20)
    if r.ok:
        return [x.get('message') or {} for x in (r.json() or {}).get('items') or []]
    r = s.get('%s/channels/%s/pins' % (API, c), timeout=20)
    return r.json() if r.ok and isinstance(r.json(), list) else []


def publicar(svs, aplicar=False):
    import requests
    import avisar as AV
    t = AV._token()
    if not t:
        print('🔴 sin el token del bot (.env): no puedo mirar Discord')
        return 1
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + t, 'Content-Type': 'application/json'})
    yo = str((s.get(API + '/users/@me', timeout=20).json() or {}).get('id') or '')
    servidores = _j(os.path.join(BASE, 'datos', 'servidores.json'), {}).get('servidores') or {}
    mem = _j(os.path.join(BASE, 'datos', 'canales_llaves.json'), {})
    llaves = _j(os.path.join(BASE, 'datos', 'llaves_t1.json'), {})
    mal = 0
    for sv in svs:
        sv = sv.upper()
        if sv not in SERVIDORES:
            print('⏸️ %s: por ahora sólo %s (Dlx, 01/12/2026). Los demás, cuando Dlx diga' % (sv, ' y '.join(SERVIDORES)))
            continue
        g = str((servidores.get(sv) or {}).get('guild_id') or '')
        c = canal_de(sv, g, mem.get('canales'), llaves, mem.get('setup_ll')) if g else None
        if not c:
            print('🔴 %s: no encontré su canal de llaves' % sv)
            mal += 1
            continue
        canal = s.get('%s/channels/%s' % (API, c), timeout=20).json() or {}
        roles = s.get('%s/guilds/%s/roles' % (API, g), timeout=20).json() or []
        miembro = s.get('%s/guilds/%s/members/%s' % (API, g, yo), timeout=20).json() or {}
        p = permisos(g, roles if isinstance(roles, list) else [], miembro.get('roles') or [], canal, yo)
        falta = que_falta(p)
        print('📋 %s · #%s (%s)%s' % (sv, canal.get('name') or '?', c, ': le falta ' + ', '.join(falta) if falta else ': con todos los permisos'))
        if not p & VER or not p & ENVIAR:
            print('   ⏸️ sin permiso para escribir ahí: no publico nada')
            continue
        ya = next((m for m in _fijados(s, c) if es_nuestra(m, yo)), None) if p & HISTORIAL else None
        if not aplicar:
            print('   (simulacro) %s' % ('editaría la plantilla fijada (%s)' % ya['id'] if ya else 'la publicaría y la fijaría'))
            continue
        if ya:
            r = s.patch('%s/channels/%s/messages/%s' % (API, c, ya['id']), data=json.dumps(mensaje()), timeout=20)
            print('   %s editada (%s)' % ('✅' if r.ok else '🔴', r.status_code))
            mal += not r.ok
            continue
        r = s.post('%s/channels/%s/messages' % (API, c), data=json.dumps(mensaje()), timeout=20)
        if not r.ok:
            print('   🔴 Discord dijo %s %s' % (r.status_code, r.text[:120]))
            mal += 1
            continue
        mid = str(r.json().get('id') or '')
        print('   ✅ publicada: https://discord.com/channels/%s/%s/%s' % (g, c, mid))
        if p & GESTIONAR or p & FIJAR:
            rp = s.put('%s/channels/%s/messages/pins/%s' % (API, c, mid), timeout=20)
            if rp.status_code == 404:
                rp = s.put('%s/channels/%s/pins/%s' % (API, c, mid), timeout=20)
            print('   %s fijada (%s)' % ('📌' if rp.status_code == 204 else '⚠️ no se pudo fijar:', rp.status_code))
        else:
            print('   ⚠️ publicada sin fijar: falta el permiso para fijar mensajes en ese canal')
    return 1 if mal else 0


# ── el self-check ────────────────────────────────────────────────────────────────────────────────────────────────────
def self_check():
    """`[lo que salió mal]`."""
    malos = []
    titulo, bats = leer_ejemplo()
    if titulo != 'NOMBRE DEL EVENTO VOL. 3':
        malos.append('el título del ejemplo (%r)' % titulo)
    if bats != ESPERADO:
        malos.append('el lector no lee el ejemplo entero: %s' % [b for b in bats if b not in ESPERADO])
    todo = json.dumps(datos(), ensure_ascii=False) + json.dumps(mensaje(), ensure_ascii=False)
    if '—' in todo or '–' in todo:
        malos.append('una raya larga en el texto (Dlx: sin rayas)')
    if re.search(r'\b(vos|tenés|podés|escribí|copiá)\b', todo, re.I):
        malos.append('el texto va de tú, no de vos')
    m = mensaje()
    caja = m['components'][0]
    largo = sum(len(c.get('content') or '') for c in caja['components'])
    if m['flags'] != 32768 or caja['type'] != 17 or largo > 4000 or m['allowed_mentions'] != {'parse': []}:
        malos.append('el panel: V2, un recuadro, menos de 4.000 letras y sin mencionar a nadie (%d)' % largo)
    if [b.get('custom_id') or b.get('url') for b in m['components'][1]['components']] != \
            ['pl:ej', WEB + '/freestyle-rap/guia/organizar?de=dc-plantilla-llave']:
        malos.append('los botones del panel')
    if len(REGLAS) != 5 or MARCA not in json.dumps(m, ensure_ascii=False):
        malos.append('las cinco reglas y la marca para reconocerla')
    no = copias()
    if no:
        malos.append('las copias no coinciden (correr --copias): %s' % ', '.join(no))
    # los permisos: @everyone sin enviar, un rol con enviar y fijar, y el canal que se lo saca al rol
    roles = [{'id': '1', 'permissions': str(VER)}, {'id': '2', 'permissions': str(ENVIAR | GESTIONAR | HISTORIAL)}]
    canal = {'permission_overwrites': [{'id': '2', 'allow': '0', 'deny': str(GESTIONAR)}]}
    if que_falta(permisos('1', roles, ['2'], {}, '9')) or que_falta(permisos('1', roles, ['2'], canal, '9')) != ['fijar mensajes'] \
            or que_falta(permisos('1', [{'id': '1', 'permissions': str(ADMIN)}], [], {'permission_overwrites': [
                {'id': '1', 'allow': '0', 'deny': str(VER)}]}, '9')):
        malos.append('los permisos: el rol, la excepción del canal y el administrador')
    can = {'10': {'canal': '✦🔐︱llaves', 'guild': 'g'}, '11': {'canal': '✦🗳️︱votaciones', 'guild': 'g'},
           '12': {'canal': '『🔑』𝘓𝘭𝘢𝘷𝘦𝘴', 'guild': 'g'}, '13': {'canal': 'llaves', 'guild': 'otro'}}
    ll = {'1': {'sv': 'FFA', 'links': ['https://discord.com/channels/g/11/900', 'https://discord.com/channels/g/12/800']},
          '2': {'sv': 'FFA', 'links': ['https://discord.com/channels/g/10/700']}}
    if canal_de('FFA', 'g', can, ll) != '12' or canal_de('FFA', 'g', can, {}) != '10' or canal_de('FFA', 'x', can, ll) is not None:
        malos.append('el canal: el de la llave más nueva, sólo entre los de llaves de ese servidor')
    if not es_nuestra({'author': {'id': '9'}, 'components': m['components']}, '9') or es_nuestra({'author': {'id': '8'}, 'components': m['components']}, '9'):
        malos.append('reconocer la plantilla que ya fijó el bot')
    return malos


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--copias' in sys.argv:
        hechas = copias(escribir=True)
        print('reescritas: %s' % (', '.join(hechas) or 'nada, ya estaban'))
        return 0
    if '--publicar' in sys.argv:
        svs = [x for x in sys.argv[sys.argv.index('--publicar') + 1:] if not x.startswith('--')]
        return publicar(svs or list(SERVIDORES), aplicar='--aplicar' in sys.argv)
    malos = self_check()
    for x in malos:
        print('   ❌ %s' % x)
    print('   %s la plantilla de llave: el lector la lee entera, el panel y las copias' % ('❌' if malos else '✅'))
    return 1 if malos else 0


if __name__ == '__main__':
    sys.exit(main())
