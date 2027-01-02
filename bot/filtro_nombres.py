# -*- coding: utf-8 -*-
"""✏️ ¿VALE ESTE NOMBRE? Las reglas del AKA que alguien se compra en la Tienda (02/12/2026).

    import filtro_nombres  (desde bot/; vive acá y no en comun/ porque comun/ entra en la huella de las cuatro cartas)
    validar('El Tigre', actual='Tigrito', ocupados={}, yo='tigrito')   -> ('El Tigre', '')
    validar('x')                                                        -> ('', 'aka_corto')

    python bot/filtro_nombres.py     el self-check (y que las listas sean las mismas que las de bot/tienda.js)

Dlx: «haz que el cambio de AKA de la tienda esté disponible». No había ningún filtro de nombres en el proyecto: el
alta automática toma el nombre de Discord tal cual, y el de «A mano» lo escribe Dlx. Un nombre que se compra lo escribe
cualquiera, así que va con reglas:

  · de 2 a 20 caracteres a la vista, con al menos 2 letras o números
  · letras y números de cualquier alfabeto, espacios y unos pocos signos (. - _ ' ! ? & + * ~ ^ ( )): sin @ (una
    mención), sin # ni < > (un canal o una mención de Discord), sin barras (rompen el apodo «#N | CREW | Nombre») y sin
    emojis
  · sin links («discord», «http», «www.», «.gg», «.com»…)
  · sin palabras feas (`FEAS`, enteras; las peores, `FEAS_DENTRO`, también pegadas a otra): con el «leet» pasado a
    letras («put0» es «puto»)
  · que no sea de OTRA persona: ni su nombre en la Lista ni uno de sus alias (`ocupados`: clave -> clave del dueño)
  · que no sea de un famoso (`sheet/famosos.es_famoso()`, la regla del alta)

⚠️ LAS MISMAS REGLAS VIVEN EN bot/tienda.js (`validarAka()`), para no cobrar algo que el ciclo va a rechazar seguro. La
que manda es ésta: el ciclo vuelve a revisar con la Lista de verdad (`bot/a_mano.py`, `aka`) y, si no pasa, los Puntos
vuelven solos. El self-check compara las listas de las dos.
"""
import os
import re
import sys
import unicodedata

AQUI = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(AQUI)
if BASE not in sys.path:
    sys.path.insert(0, BASE)
from comun.claves import clave  # noqa: E402

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

MIN, MAX = 2, 20
#: las palabras que no van en un nombre, enteras (después de pasar el «leet» a letras). La misma lista que `AKA_FEAS`
FEAS = ('puta', 'puto', 'putita', 'mierda', 'verga', 'vrga', 'pendejo', 'pendeja', 'marica', 'maricon',
        'culero', 'culera', 'cabron', 'cabrona', 'chingada', 'chingado', 'pinga', 'zorra', 'perra', 'coño', 'cono', 'concha',
        'conchatumadre', 'malparido', 'malparida', 'gonorrea', 'hijueputa', 'hijodeputa', 'idiota', 'imbecil', 'estupido',
        'retrasado', 'mongolico', 'subnormal', 'sudaca', 'negrata', 'violador', 'pedofilo', 'porno', 'sexo', 'pene', 'vagina',
        'fuck', 'fucker', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'whore', 'slut', 'nigga', 'nigger', 'faggot', 'retard',
        'nazi', 'hitler', 'kkk')
#: y las que no van ni siquiera pegadas a otra palabra (`AKA_FEAS_DENTRO`)
FEAS_DENTRO = ('hijodeputa', 'hijueputa', 'conchatumadre', 'malparido', 'nigger', 'nigga', 'faggot',
               'maricon', 'pedofil', 'violador', 'hitler')
LEET = {'0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's'}
_BANDERA = re.compile('[\U0001F1E6-\U0001F1FF]')
_LINK = re.compile(r'https?|www\.|discord|\.gg\b|\.(com|net|org|io|xyz|ly|me|tv|gg)\b', re.I)
_SIGNOS = set(" .-_'!?&+*~^()")


def limpio(s):
    """Sin caracteres de control, sin bandera y sin espacios de más (como `validarAka()`)."""
    s = re.sub(r'[\x00-\x1f\x7f]', ' ', str(s or ''))
    s = _BANDERA.sub('', s)
    return re.sub(r'\s+', ' ', s).strip()


def _clave_sin_respaldo(n):
    """`comun.claves.clave()` sin su respaldo para un nombre sin letras (acá un nombre así no vale: `aka_corto`)."""
    s = unicodedata.normalize('NFD', _BANDERA.sub('', str(n or '')).replace('❓', '').strip().lower())
    return ''.join(c for c in s if c.isalnum())


def _permitido(c):
    cat = unicodedata.category(c)
    return cat[0] in ('L', 'M', 'N') or c in _SIGNOS


def feo(nombre):
    """¿Lleva una palabra fea? Por palabra entera y, las peores, también pegadas."""
    base = unicodedata.normalize('NFD', str(nombre or ''))
    base = ''.join(c for c in base if not unicodedata.combining(c)).lower()
    base = ''.join(LEET.get(c, c) for c in base)
    palabras = [w for w in re.split(r'[^a-zñ]+', base) if w]
    if any(w in FEAS or re.sub(r'(.)\1+', r'\1', w) in FEAS for w in palabras):
        return True
    junto = re.sub(r'[^a-zñ]', '', base)
    seco = re.sub(r'(.)\1+', r'\1', junto)
    return any(w in junto or w in seco for w in FEAS_DENTRO)


def con_codigo(x):
    """¿Este nombre trae una etiqueta adentro, o empieza como una orden («--todas»)? Un nombre así no entra solo a la Lista: lo mira
    una persona. «LASD9<3» es un corazón y pasa: después del signo no viene una letra"""
    s = str(x or '').strip()
    return bool(re.search(r'<\s*[a-z/!?]', s, re.I)) or s.startswith(('-', '::'))


def validar(nuevo, actual='', ocupados=None, yo='', famoso=None):
    """`(nombre limpio, '')` si vale, o `('', código)`: los mismos códigos que `validarAka()` de bot/tienda.js.
    `famoso` es la función que dice si es de un famoso (por defecto, `sheet/famosos.es_famoso`)."""
    n = limpio(nuevo)
    largo = len(n)
    if largo > MAX:
        return '', 'aka_largo'
    if _LINK.search(n):
        return '', 'aka_link'
    if not n or not all(_permitido(c) for c in n):
        return '', 'aka_signos'
    k = _clave_sin_respaldo(n)
    if largo < MIN or len(k) < MIN:
        return '', 'aka_corto'
    if n == limpio(actual):
        return '', 'aka_mismo'
    if feo(n):
        return '', 'aka_feo'
    due = (ocupados or {}).get(k)
    if due is not None and due != (yo or ''):
        return '', 'aka_ocupado'
    if famoso is None:
        sys.path.insert(0, os.path.join(BASE, 'sheet'))
        import famosos as FA
        famoso = FA.es_famoso
    if famoso(n):
        return '', 'aka_famoso'
    return n, ''


#: lo que se le dice a la persona (en la campana, cuando el ciclo lo rechaza: «Tu cambio de AKA no se hizo»)
MOTIVOS = {
    'aka_largo': 'El nombre tiene más de %d caracteres' % MAX,
    'aka_corto': 'El nombre necesita al menos %d letras o números' % MIN,
    'aka_signos': 'El nombre sólo puede llevar letras, números, espacios y . - _ \' ! ? & + * ~ ^ ( )',
    'aka_link': 'El nombre no puede llevar links',
    'aka_mismo': 'Ya te llamas así',
    'aka_feo': 'Ese nombre no pasa el filtro de palabras',
    'aka_ocupado': 'Ese nombre ya es de otra persona de la Liga',
    'aka_famoso': 'Ese nombre es de un rapero conocido',
}


def _lista_js(src, nombre):
    m = re.search(r'export const %s = \[([^\]]*)\]' % nombre, src)
    return tuple(re.findall(r"'([^']*)'", m.group(1))) if m else None


def _self_check():
    fallas = []

    def ok(c, que):
        print('   %s %s' % ('✅' if c else '❌', que))
        if not c:
            fallas.append(que)

    no_fam = lambda n: False                               # noqa: E731
    ok(validar('El Tigre', famoso=no_fam) == ('El Tigre', ''), 'un nombre común vale')
    ok(validar('  Ana   María 🇦🇷 ', famoso=no_fam) == ('Ana María', ''), 'sin bandera ni espacios de más')
    ok(validar('Ржунимагу', famoso=no_fam)[1] == '' and validar('Lázaro', famoso=no_fam)[1] == '', 'cualquier alfabeto, con tildes')
    ok(validar('x', famoso=no_fam)[1] == 'aka_corto' and validar('!!', famoso=no_fam)[1] == 'aka_corto', 'dos letras o números como mínimo')
    ok(validar('a' * 21, famoso=no_fam)[1] == 'aka_largo' and validar('a' * 20, famoso=no_fam)[1] == '', 'veinte como máximo')
    ok(validar('<@123>', famoso=no_fam)[1] == 'aka_signos' and validar('#canal', famoso=no_fam)[1] == 'aka_signos'
       and validar('A | B', famoso=no_fam)[1] == 'aka_signos' and validar('Fuego 🔥', famoso=no_fam)[1] == 'aka_signos',
       'sin menciones, canales, barras ni emojis')
    ok(validar('discord.gg/x', famoso=no_fam)[1] in ('aka_link', 'aka_signos') and validar('miweb.com', famoso=no_fam)[1] == 'aka_link',
       'sin links')
    ok(validar('Put0', famoso=no_fam)[1] == 'aka_feo' and validar('El Hijodeputa', famoso=no_fam)[1] == 'aka_feo'
       and validar('Conchita', famoso=no_fam)[1] == '' and validar('Penelope', famoso=no_fam)[1] == '',
       'las palabras feas, también con números en vez de letras; las que sólo se parecen, no')
    ok(validar('Tigrito', actual='Tigrito 🇨🇴', famoso=no_fam)[1] == 'aka_mismo', 'no al mismo nombre')
    oc = {'oasis': 'oasis', 'parkjisunk': 'oasis'}
    ok(validar('Oasis', ocupados=oc, yo='makmah', famoso=no_fam)[1] == 'aka_ocupado'
       and validar('Park Ji Sunk', ocupados=oc, yo='oasis', actual='Oasis', famoso=no_fam)[1] == '',
       'no el nombre ni el alias de otro; su propio alias sí')
    ok(validar('Chutyy', famoso=None)[1] == 'aka_famoso' and validar('Trueno Jr', famoso=None)[1] == '',
       'los famosos, con la regla del alta (`es_famoso`)')
    src = open(os.path.join(BASE, 'bot', 'tienda.js'), encoding='utf-8').read()
    ok(_lista_js(src, 'AKA_FEAS') == FEAS, 'las palabras feas son las mismas que en bot/tienda.js (`AKA_FEAS`)')
    ok(_lista_js(src, 'AKA_FEAS_DENTRO') == FEAS_DENTRO, 'y las de adentro (`AKA_FEAS_DENTRO`)')
    ok(re.search(r'export const AKA_MIN = %d;' % MIN, src) and re.search(r'export const AKA_MAX = %d;' % MAX, src),
       'y los largos (`AKA_MIN`, `AKA_MAX`)')
    print('\n%s' % ('❌ %d mal' % len(fallas) if fallas else '✅ el filtro de nombres anda, igual que el de la Tienda'))
    return 1 if fallas else 0


if __name__ == '__main__':
    sys.exit(_self_check())
