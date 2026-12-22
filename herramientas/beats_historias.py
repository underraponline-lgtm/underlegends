# -*- coding: utf-8 -*-
"""🎧 LOS BEATS DE LAS HISTORIAS: los instrumentales de verdad que suenan en las historias de la página (21/11/2026).

Dlx, 21/11/2026: *«ahí a la sesión principal le añadí la lista de beatmakers permitidos… puedes usar beats así… para
que algunas historias también tengan beats así. Pero también intenta integrar bien las instrumentales en las
historias»*.

    python herramientas/beats_historias.py              # qué hay y qué falta, sin bajar nada
    python herramientas/beats_historias.py --hacer      # baja lo que falta, recorta y deja la lista de la página
    python herramientas/beats_historias.py --auto       # self-check

⚠️ SÓLO CON PERMISO, como la prueba de micro (`grabador/voz/hacer_beat.py`): el beatmaker tiene que estar en
`datos/beatmakers.json`, o el beat tiene que decir «Free» o «Uso libre» (y entonces va `uso_libre`). Cada beat se
acredita en la historia que lo toca, con el link a su video.

Lo que hace con cada uno de `ELEGIDOS`:
  · lo baja de YouTube con yt-dlp, sólo el audio, a una carpeta temporal (el original NO entra al repo)
  · busca dónde arranca de verdad (`donde_arranca()`: salta la intro) y corta `LARGO` segundos
  · lo deja en −16 LUFS (todos igual de fuerte: la página baja el volumen general) con fundidos cortitos en las puntas
    para que no hagan clic; los fundidos largos los hace la página, que cruza un beat con el siguiente
  · AAC de 96 kbps en `.m4a` (Safari, Chrome y Firefox lo tocan) en `bot/paginas/beats/`
  · y escribe `web/src/beats_lista.json`: por estilo (boombap, trap, drill), archivo, título, beatmaker y link

Los estilos son los de las historias (`beatDe()` de web/src/arriba.jsx): boom bap para lo que se festeja, drill para lo
que es pelea, trap para el chat que explota, el rango y tu servidor.
"""
import concurrent.futures as futuros
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARPETA = os.path.join(BASE, 'bot', 'paginas', 'beats')
LISTA = os.path.join(BASE, 'web', 'src', 'beats_lista.json')
#: cuántos segundos de cada beat: una tanda de historias del mismo estilo dura eso o menos; si dura más, la página cruza
#: al siguiente beat del mismo estilo
LARGO = 42
ESTILOS = ('boombap', 'trap', 'drill')

#: 🎚️ LOS ELEGIDOS, a mano, de los canales de los beatmakers con permiso (21/11/2026: se buscó el canal de los 51 de
#: `datos/beatmakers.json` y se miraron sus beats): `(id de YouTube, estilo, título, beatmaker, uso libre)`.
#: ⚠️ NUNCA uno con música de otro adentro, aunque el beatmaker tenga permiso: los «remake» y los «remix» de canciones
#: (Undbts, IroníaZka), ni los que samplean algo conocido (el Chavo del 8, Pac-Man). El permiso es del beatmaker, no de
#: la canción que usó. Doce beatmakers, cinco o seis por estilo, para que no suene siempre el mismo
ELEGIDOS = [
    # 🏆 boom bap: lo que se festeja (campeón, títulos, premios, debut, felicitaciones)
    ('ldB0NsRR7FI', 'boombap', 'Mamma Mia', 'Azerbeats', False),
    ('Xj2mSVi8nuU', 'boombap', 'Ghetto Boyz', 'Denek Beats', True),
    ('n8pcg_I3_6Y', 'boombap', 'Love and Shit', 'Viruz Beatmaker', True),
    ('AWVhgT_6U5k', 'boombap', '1938', 'Lauto Beats', True),
    ('u2jc4sovPMQ', 'boombap', 'Achimega', 'DJ Bootrax', False),
    # (los canales que pasó Dlx el mismo 21/11: ShadowBeats es @ShadowBeatsEc; de MaxiBeats, sólo los de uso libre)
    ('HSUKGndN7e8', 'boombap', 'Zona', 'ShadowBeats', True),
    ('FUUxcz7Z3t4', 'boombap', 'Nunca antes', 'MaxiBeats', True),
    # ⚔️ drill: lo que es pelea (desafíos, cara a cara, polémica, cazas, finales)
    ('GlYx0rVW_2E', 'drill', 'El Abismo', 'Jd Beats', True),
    ('2jgBgHaauOw', 'drill', 'Andrómeda', '7mobeats', False),
    ('eoSW8pn3_54', 'drill', 'Hollow', 'Deejay Santy', False),
    ('Tgg0ukxgsUA', 'drill', 'Chernobyl', 'Denek Beats', True),
    ('7bkwA2n_8VA', 'drill', 'Devil Drill', "Alejandre's Beats", True),
    ('vlhkUfakt6Y', 'drill', 'Barras', 'ChessBeats', False),
    # 🔥 trap: el chat que explota, el raid, el rango, tu servidor y tu crew
    ('6H87vrztX8Y', 'trap', 'Surf', 'Aelat Beats', True),
    ('2-TnW6usTok', 'trap', 'Slow Wind', 'Lauto Beats', True),
    ('uxvQHo26NUg', 'trap', 'Ghost City', 'Eznar Beats', False),
    ('kdQouGTJwzc', 'trap', 'Hijōshiki', 'Jd Beats', True),
    ('V4czXKXrBj8', 'trap', 'Beat Trap #2', 'ZkN', True),
    ('wUNb4HkQe3A', 'trap', 'Virus', 'Versey', False),
    ('cm_WEUnd7ec', 'trap', 'Atlántico', 'NYQST', False),

    # 🎚️ LA TANDA 2 (Dlx, 22/11/2026: «instales más beats de esos canales, exceptuando de los canales de ingleses»). Se
    # miraron los últimos 40 videos de cada canal de datos/beatmakers.json en español, y entró sólo lo que dice su estilo en
    # el título. Afuera: los canales en inglés o sin confirmar (LethalNeedle, HB Beats, Tower Beatz, Extremo, Black One), lo
    # que samplea algo reconocible («Insert Coin / Pac-Man», «Aurora (Himno Sampleado)», los «Navidad», «Tin-Tan»), las
    # colaboraciones con productores que no están en la lista (las nuevas de Azerbeats) y los formatos con voz. Como mucho
    # uno por beatmaker y estilo, salvo donde había poco drill
    # 🏆 boom bap
    ('ZnRtpt2WIjs', 'boombap', 'Paris Under', '7mobeats', False),
    ('xBdlIVuLeYI', 'boombap', 'Vinilo', 'Deejay Santy', False),
    ('L4JERKgzlfI', 'boombap', 'OG', 'Denek Beats', False),
    ('6IFAv6yFum0', 'boombap', 'Tormenta de Paz', 'Denzel Beats', True),
    ('sL3JTJNv9LQ', 'boombap', 'Joga Bonito', 'MaxiBeats', True),
    ('kYSvMkJAxZA', 'boombap', 'Saxo', 'ShadowBeats', True),
    ('sSceV-8c-_4', 'boombap', 'Saturno', 'Viruz Beatmaker', True),
    ('H5P_aPMRo3E', 'boombap', 'Sky', 'P4nteraa', False),
    ('2ji092bQ8eo', 'boombap', 'Última Oportunidad', 'DJ Bootrax', False),
    ('gqWMYsK13o0', 'boombap', 'Frontera', 'Mancillador', True),
    # 🔥 trap
    ('ewrN2rlzjrw', 'trap', 'Gitana', 'Deejay Santy', False),
    ('jwE7l9RrXC8', 'trap', 'Neon', 'Denek Beats', False),
    ('uWu97h2S5Q8', 'trap', 'Profundo', 'Denzel Beats', False),
    ('m7K_9HncQHY', 'trap', 'Contrario', 'Dominio Music', False),
    ('MENO49B4jlI', 'trap', 'Rum Rum', 'GianBeatz', False),
    ('K0cOftejzM4', 'trap', 'Barnard', 'Lauto Beats', False),
    ('fckn0R1VLfw', 'trap', 'Wars', 'Versey', False),
    ('vSlqiuumESw', 'trap', 'Beat Trap #1', 'ZkN', True),
    ('0hMAlzK_FD0', 'trap', 'Snake Fury', "Alejandre's Beats", True),
    # ⚔️ drill
    ('VZkfHXR2u6c', 'drill', 'Warzone', '7mobeats', False),
    ('IrtKB8GLt-o', 'drill', 'JYO', 'GianBeatz', False),
    ('s31iKWMxMNE', 'drill', 'CTS', 'GianBeatz', False),
    ('-UxeX328IDQ', 'drill', 'Real Drill', 'Ignacio BEATS', False),
    ('4BOEFuFzRdk', 'drill', 'Gloria Eterna', 'Jd Beats', True),
    ('zgJeeSZH9WA', 'drill', 'White City', 'Jd Beats', True),
    ('dLMX9gEwB_E', 'drill', 'Beauty Death', 'Dominio Music', False),
    # ── tanda 3 (22/12/2026): Dlx, «hay poca variedad de beats que tenemos en la librería… se repiten casi siempre los mismos».
    # De los últimos 150 videos de cada canal con permiso, los que dicen su estilo en el título. Afuera: los que cuentan que
    # llevan un sample o música de otro (dos de GianBeatz sobre «Ours Samplus», varios de ShadowBeats y Jd Beats), los que
    # prohíben las competencias o sólo dejan las de la calle (Cervecero, y «No Importa», «Tundra» y «Sauce Black», que ya
    # estaban), los que piden licencia o son sólo para ensayar (Skills, Feel Good, Flamenco, Dropping, Traport, Arabic), los
    # remixes y los de una canción o serie conocida
    ('BRjyeeW6MPQ', 'boombap', 'Aleluya', '7mobeats', True),
    ('Q0OoTIiTV08', 'boombap', 'Aventurero', '7mobeats', True),
    ('rnJMShUuM6Q', 'boombap', 'Uppercut', '7mobeats', True),
    ('VsP6C6UPaSk', 'boombap', 'Antaño', '7mobeats', True),
    ('1yJhEY6kI9A', 'boombap', 'Sneaky', "Alejandre's Beats", True),
    ('K6HatnEGBIg', 'boombap', 'Si Tengo Tu Magia', "Alejandre's Beats", True),
    ('0jnacdSsl_A', 'boombap', 'City', 'Deejay Santy', True),
    ('Anj7zDNnKcU', 'boombap', 'Símil', 'Deejay Santy', True),
    ('k5mwSdcRI5g', 'boombap', 'Coffee', 'Deejay Santy', True),
    ('SNGMRjoP1ao', 'boombap', 'Rest', 'Denek Beats', True),
    ('4lm-vv3vqO4', 'boombap', 'Clarinet', 'Denek Beats', True),
    ('VUPDNy3iCe8', 'boombap', 'Rappaz', 'Denek Beats', True),
    ('76pmNyZd-JQ', 'boombap', 'Venezia', 'Denek Beats', True),
    ('xlW6AGLfPKw', 'boombap', 'Tyrone', 'Denek Beats', True),
    ('_FbciQPVaVA', 'boombap', 'Attack', 'Denzel Beats', True),
    ('OiE5yRSxpsA', 'boombap', 'Assyrian', 'Denzel Beats', True),
    ('ieGjvN1t6U0', 'boombap', 'Impares', 'Denzel Beats', True),
    ('J7RFZR6iAps', 'boombap', 'Buenas Tardes', 'Dominio Music', True),
    ('NR1-76Yr2ng', 'boombap', 'Pesado', 'Dominio Music', True),
    ('2tmAf7uVXbI', 'boombap', 'Musical Box', 'Dominio Music', True),
    ('l_BLZrRqh0A', 'boombap', 'Pájaro Sin Alas', 'Dominio Music', True),
    ('2-BHgG1ZH4A', 'boombap', 'Sea', 'Eznar Beats', True),
    ('9ZPQiNtms-8', 'boombap', 'Magic Boy', 'Eznar Beats', True),
    ('o40qKOagfZo', 'boombap', 'War', 'Eznar Beats', True),
    ('_Jzhq7mjSHk', 'boombap', 'Niebla', 'Lauto Beats', True),
    ('nWvbKWGAny4', 'boombap', 'Chill Fight', 'Lauto Beats', True),
    ('kLdTxguvB_s', 'boombap', 'Tardaste', 'MaxiBeats', True),
    ('j4ON1b3qvKg', 'boombap', 'Dominus', 'MaxiBeats', True),
    ('3qPcmOMN_pU', 'boombap', 'Bobi', 'MaxiBeats', True),
    ('uR1tCsznxs0', 'boombap', 'Sumatra', 'MaxiBeats', True),
    ('587DWpaZ_BY', 'boombap', 'Again', 'P4nteraa', True),
    ('1X3efVBCED0', 'boombap', 'Puertas de Desamor', 'ProxerBeats', False),
    ('JDBW4Ie6Bkg', 'boombap', 'Selva', 'ShadowBeats', True),
    ('hSyj3HzPXz0', 'boombap', 'Capoeira', 'Versey', False),
    ('ajXbKkMkJHo', 'boombap', 'Chinese', 'Versey', False),
    ('l1-zkbW4XK4', 'boombap', 'Krater', 'Viruz Beatmaker', True),
    ('wqpU5jZlWvg', 'boombap', 'Inferno', 'Viruz Beatmaker', True),
    ('Z1Q06QdWKRc', 'trap', 'Summer Time', "Alejandre's Beats", True),
    ('xUa57veaFHE', 'trap', 'Magic Night', "Alejandre's Beats", True),
    ('3IFV7AvHcyk', 'trap', 'El Bajista', 'Deejay Santy', True),
    ('kQoeaJwowm4', 'trap', 'Massacre', 'Denek Beats', True),
    ('GlE2HDwUDBc', 'trap', 'Strain', 'Denek Beats', True),
    ('XoBmYrbTM_k', 'trap', 'Hung Up', 'Denzel Beats', True),
    ('PMJLK6wPAzs', 'trap', 'Siniestro', 'Denzel Beats', True),
    ('Szz2WFDjm8A', 'trap', 'Black Eagle', 'Dominio Music', True),
    ('8qXTHQkyCic', 'trap', 'Esto Es Guerra', 'Dominio Music', True),
    ('qNsUHc4rwTc', 'trap', 'Nebula', 'Eznar Beats', True),
    ('iH-VFZlc6CE', 'trap', 'Oldies', 'Eznar Beats', True),
    ('ly-j-ZJlYYQ', 'trap', 'Ritual', 'Eznar Beats', True),
    ('uIFDlp_gtsw', 'trap', 'Spaces', 'Eznar Beats', True),
    ('aZZ0hIuGYuY', 'trap', 'Bandos', 'Eznar Beats', True),
    ('4tj5QUjnppY', 'trap', 'Ring', 'Jd Beats', True),
    ('3JNFBPMa1JI', 'trap', 'Orquestal', 'Jd Beats', True),
    ('froNru9Lp3E', 'trap', 'Box', 'Jd Beats', True),
    ('762DAJ3PTgY', 'trap', 'Gravity', 'Jd Beats', True),
    ('j7sC10_YeYE', 'trap', 'Cueca Trap', 'Mancillador', True),
    ('pxnlR9ryTIw', 'trap', 'Trance', 'ProxerBeats', False),
    ('IUtF60w4Qhg', 'trap', 'Bacán', 'ShadowBeats', True),
    ('uB3lqnqo7BA', 'trap', 'Ilution', 'Viruz Beatmaker', True),
    ('Cjq4Hps8PYk', 'drill', 'Ángeles', '7mobeats', True),
    ('L9JBx-btIEk', 'drill', 'Yakuza', '7mobeats', True),
    ('4Se1oT4Y6w4', 'drill', 'Criminal Orchesta', 'Dominio Music', True),
    ('VbzhzdWQuOE', 'drill', 'Juggernaut', 'Jd Beats', True),
    ('JQyz-b19Low', 'drill', 'Invictus', 'Jd Beats', True),
    ('sN8tg5nsEDA', 'drill', 'Dojo', 'Jd Beats', True),
    ('SuPnY4oCeDk', 'drill', 'Valhalla', 'Jd Beats', True),
    ('DIEcWSGUzU0', 'drill', 'Acorazado', 'Jd Beats', True),
    ('7HioWCnDqVA', 'drill', 'The Bloop', 'Jd Beats', True),
    ('Ytv1AiTkE5g', 'drill', 'Knight', 'Jd Beats', True),
    ('V_z7QoV0rlc', 'drill', 'Fusca', 'ShadowBeats', True),
    ('pYVIwmZl5lQ', 'drill', 'Wena', 'ShadowBeats', True),
    ('KznGraClpxI', 'drill', 'Keta', 'ShadowBeats', True),
    ('rOu_JIz7tZU', 'drill', 'Honor', 'ShadowBeats', True),
    ('goa3ITlmMiM', 'drill', 'Yeca', 'ShadowBeats', True),
    ('SVrf7fFVnqw', 'drill', 'Death Boy', 'Versey', False),
]


# ⚠️ NO SE IMPORTA grabador/voz/hacer_beat.py (21/11/2026, la CI en rojo con la 7.54): esa herramienta es de la prueba de
# micro y crece por su lado —ahora trae numpy, `ritmo` y un modelo de IA para contar las barras, y ya no tiene
# `donde_arranca()`—. Cargarla rompía este self-check en un runner limpio (`No module named 'ritmo'`) y habría roto el
# próximo `--hacer`. Acá van las tres cosas que hacen falta, chicas y sin dependencias; el permiso sale del MISMO archivo
# (`datos/beatmakers.json`) con la misma forma de comparar nombres
PERMISOS = os.path.join(BASE, 'datos', 'beatmakers.json')


def clave(n):
    n = re.sub(r'\(.*?\)', '', n or '')
    n = unicodedata.normalize('NFKD', n).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]', '', n.lower())


def _ficha(beatmaker):
    with io.open(PERMISOS, encoding='utf-8') as f:
        lista = json.load(f)['beatmakers']
    return next((b for b in lista if clave(b['nombre']) == clave(beatmaker)), None)


def con_permiso(beatmaker, libre=True):
    """El nombre como figura en datos/beatmakers.json, o None si no está. ⚠️ De los que tienen `solo_uso_libre` (MaxiBeats:
    Dlx, 21/11/2026, «sólo los que dicen uso libre»), sólo con un beat de uso libre. 🚫 Y de los que tienen `no_usar`
    (LethalNeedle: Dlx, 22/12/2026), ninguno, tampoco los que dicen «Free»."""
    b = _ficha(beatmaker)
    if not b or b.get('no_usar') or (b.get('solo_uso_libre') and not libre):
        return None
    return b['nombre']


def donde_arranca(ruta, largo):
    """El primer segundo en el que el beat ya suena a pleno (salta intros habladas o en silencio): el primer momento desde
    el que `SOSTENIDO_S` seguidos no bajan del nivel «a pleno» (el percentil 80 menos 2), y 1 s antes, para que entre con
    su golpe. ⚠️ No el primer golpe: en los de DJ Bootrax el primer golpe cae adentro de la intro."""
    r = subprocess.run(['ffmpeg', '-nostats', '-i', ruta, '-af', 'ebur128', '-f', 'null', '-'],
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    filas = re.findall(r't:\s*([0-9.]+).*?S:\s*(-?[0-9.]+|-inf)', r.stderr)
    puntos = [(float(t), float(s)) for t, s in filas if s != '-inf']
    if not puntos:
        return 0.0
    sostenido = 8
    niveles = sorted(s for _, s in puntos)
    pleno = niveles[int(len(niveles) * 0.8)] - 2
    total = puntos[-1][0]
    for i, (t, _) in enumerate(puntos):
        if t + largo > total:
            break
        tramo = [s for u, s in puntos[i:] if u <= t + sostenido]
        if tramo and min(tramo) >= pleno:
            return max(0.0, round(t - 1, 1))
    return 0.0


def archivo_de(beatmaker, titulo, clave):
    return '%s-%s.m4a' % (clave(beatmaker)[:24], clave(titulo)[:28] or 'beat')


def bajar(vid, dir_):
    import yt_dlp
    o = {'quiet': True, 'no_warnings': True, 'format': 'bestaudio/best', 'outtmpl': os.path.join(dir_, '%(id)s.%(ext)s'),
         'noplaylist': True, 'socket_timeout': 30}
    with yt_dlp.YoutubeDL(o) as y:
        info = y.extract_info('https://www.youtube.com/watch?v=' + vid, download=True)
        return y.prepare_filename(info)


def recortar(origen, salida, desde):
    fin = LARGO - 0.4
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(desde), '-t', str(LARGO), '-i', origen,
                    '-af', 'afade=t=in:d=0.05,afade=t=out:st=%s:d=0.4,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=44100' % fin,
                    '-ac', '2', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', salida], check=True)


def lista(elegidos, clave):
    out = {e: [] for e in ESTILOS}
    for vid, estilo, titulo, bm, libre in elegidos:
        out[estilo].append({'a': archivo_de(bm, titulo, clave), 't': titulo, 'b': bm, 'u': 'https://youtu.be/' + vid,
                            **({'libre': 1} if libre else {})})
    return out


def correr(hacer=False):
    faltan, sin_permiso = [], []
    for vid, estilo, titulo, bm, libre in ELEGIDOS:
        if estilo not in ESTILOS:
            sin_permiso.append((titulo, 'estilo «%s» no existe' % estilo))
            continue
        if not con_permiso(bm, libre) and not (libre and not _ficha(bm)):
            sin_permiso.append((titulo, '%s no está en datos/beatmakers.json' % bm))
            continue
        if not os.path.exists(os.path.join(CARPETA, archivo_de(bm, titulo, clave))):
            faltan.append((vid, estilo, titulo, bm, libre))
    for t, por in sin_permiso:
        print('   ❌ %s: %s' % (t, por))
    print('   🎧 %d elegidos · %d ya recortados · faltan %d' % (len(ELEGIDOS), len(ELEGIDOS) - len(faltan) - len(sin_permiso), len(faltan)))
    if sin_permiso:
        return 1
    if not hacer:
        return 0
    os.makedirs(CARPETA, exist_ok=True)
    tmp = tempfile.mkdtemp(prefix='beats_')
    try:
        def uno(x):
            vid, estilo, titulo, bm, _libre = x
            try:
                origen = bajar(vid, tmp)
                desde = donde_arranca(origen, LARGO)
                salida = os.path.join(CARPETA, archivo_de(bm, titulo, clave))
                recortar(origen, salida + '.tmp.m4a', desde)
                os.replace(salida + '.tmp.m4a', salida)      # cortado a la mitad no queda un recorte roto con nombre bueno
                return '   ✅ %-34s %-8s desde %5.1f s · %4.0f KB' % (os.path.basename(salida), estilo, desde, os.path.getsize(salida) / 1e3)
            except Exception as e:                       # noqa: BLE001
                return '   ⚠️ %s (%s): %s' % (titulo, vid, str(e)[:120])
        with futuros.ThreadPoolExecutor(4) as ex:            # de a cuatro: casi todo es esperar a YouTube
            for linea in ex.map(uno, faltan):
                print(linea, flush=True)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    hechos = [e for e in ELEGIDOS if os.path.exists(os.path.join(CARPETA, archivo_de(e[3], e[2], clave)))]
    with io.open(LISTA, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(lista(hechos, clave), f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('   📝 web/src/beats_lista.json: %s' % ', '.join('%s %d' % (e, sum(1 for x in hechos if x[1] == e)) for e in ESTILOS))
    return 0


def _self_check():
    malos = 0

    def ok(c, que):
        nonlocal malos
        print('  %s %s' % ('✅' if c else '❌', que))
        malos += 0 if c else 1
    ok(all(e[1] in ESTILOS for e in ELEGIDOS), 'cada elegido tiene un estilo de las historias')
    ok(all(con_permiso(e[3], e[4]) or (e[4] and not _ficha(e[3])) for e in ELEGIDOS),
       'todos con permiso: el beatmaker en datos/beatmakers.json (y de uso libre si lo pide) o un beat de uso libre de otro')
    ok(con_permiso('MaxiBeats', False) is None and con_permiso('MaxiBeats', True) == 'MaxiBeats',
       'de MaxiBeats, sólo los beats de uso libre (Dlx, 21/11/2026)')
    ok(con_permiso('LethalNeedleBeats', True) is None and not any('lethal' in clave(e[3]) for e in ELEGIDOS),
       'de LethalNeedle, ninguno: lo suyo gratis no dice para qué se puede usar (Dlx, 22/12/2026)')
    ok(clave("Alejandre's Beats (ex)") == 'alejandresbeats' and con_permiso('AZERBEATS') == 'Azerbeats' and con_permiso('nadie raro') is None,
       'el permiso compara nombres como la prueba de micro: sin tildes, mayúsculas ni signos')
    ok(len({e[0] for e in ELEGIDOS}) == len(ELEGIDOS), 'ningún beat dos veces')
    try:
        doc = json.load(io.open(LISTA, encoding='utf-8'))
    except (OSError, ValueError):
        doc = {}
    archivos = [x['a'] for e in ESTILOS for x in doc.get(e, [])]
    ok(all(os.path.exists(os.path.join(CARPETA, a)) for a in archivos), 'cada beat de la lista de la página está en bot/paginas/beats/')
    sueltos = [f for f in (os.listdir(CARPETA) if os.path.isdir(CARPETA) else []) if f.endswith('.m4a') and f not in archivos]
    ok(not sueltos, 'y no queda ningún recorte sin su crédito en la lista %s' % sueltos[:3])
    ok(all(x.get('b') and x.get('u') for e in ESTILOS for x in doc.get(e, [])), 'cada beat de la página lleva su beatmaker y su link')
    print('\n%s' % ('✅ los beats de las historias' if not malos else '❌ %d falla(s)' % malos))
    return 1 if malos else 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:                                    # noqa: BLE001
        pass
    a = sys.argv[1:]
    sys.exit(_self_check() if '--auto' in a else correr(hacer='--hacer' in a))
