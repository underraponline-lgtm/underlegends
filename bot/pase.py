# -*- coding: utf-8 -*-
"""EL PASE DE RAPERO: 50 niveles por temporada, sólo para los miembros de DRA, que se suben con XP de Tareas.

    python bot/pase.py            lo que se le mandaría al objeto, sin mandar nada
    python bot/pase.py --auto     el self-check, sin red ni archivos
    python bot/pase.py --aplicar  se lo manda al objeto (lo hace el ciclo, paso 2b4b)

Dlx, 27/09/2026: *«eso sí me gustaría que sólo para DRA»* y *«lo de pase viene con TAREAS no misiones»*. El 04/10:
*«8. B, como Brawl Stars»*; a la propuesta (30 niveles, cinco Tareas, premios de perfil), *«3. A»*; y el 05/10, *«si
sigue con todo eso»*. El 06/10: *«a mí me gustaría que se base en Brawl Stars más o menos»*, y al borrador, *«1, sí»*;
los premios nuevos (marcos, fondos, sobres…), *«ninguno de momento»*; en el 30, *«B»* (el Salón del Pase).

LAS REGLAS (los números, acá arriba: van con el rebalanceo del final)
--------------------------------------------------------------------
- **Sólo los miembros de DRA**: el rol Miembro (`datos/verificados.json`). Los demás ven qué es y cómo sumarse.
- **Las Tareas dan XP y la XP sube de nivel**, como en Brawl Stars. Tres tipos:
  - **diarias** (`DIARIAS`): `POR_DIA` por día, que cambian a la medianoche del este; la primera está siempre y las
    demás se turnan día por día;
  - **semanales** (`SEMANALES`): se renuevan el lunes a las 11 AM ET, con las misiones y los multiplicadores
    (`multiplicadores.periodo()`);
  - **de temporada** (`TEMPORADA`): duran hasta el final, y se cumplen en cualquier orden.
- **Las Tareas no son las Misiones** (Dlx, 06/10: *«hay TAREAS y misiones que son diferentes»*): las Misiones —jugar,
  ganar duelos, llegar lejos— son para todos y suman a la Temporada; las Tareas son de la Liga y de la página, y de
  DRA queda una sola, jugar ahí.
- 🆕 **Desde la semana del 19/10 (`TAREAS_DESDE`)**, Dlx, 14/10/2026 (*«mejorá las misiones del pase»*): una diaria
  más en el turno («Seguí a un rapero»: las mismas dos por día) y dos de temporada («Votá en 5 encuestas», «Poné
  precio a 5 cabezas»), todas de cosas que el objeto ya cuenta; y los textos dicen cómo se cumple cada una (los 20
  segundos de una llave en vivo, con qué se pone un precio). **Las semanales no cambian**: ver `config()`.
- **Una cumplida no se pierde**: el objeto la anota (`pase_hecho`), así que una llave corregida no te baja de nivel.
- **Cada nivel cuesta `XP_NIVEL`** (los primeros `XP_PRIMEROS`) **y paga `TIENDA_NIVEL` Puntos de Tienda**; algunos
  dan algo para tu perfil (`ESPECIALES`): la tarjeta de Temporada, dos insignias, dos títulos, el nombre dorado y,
  desde el 18/10/2026, tu carta con brillo en las llaves (el 8).
  **El último deja la insignia de la temporada, que queda para siempre, y te pone en el Salón del Pase.**
- **Después del último nivel sigue la cola** (`COLA`): cada tanto de XP, más Puntos de Tienda (Dlx, 06/10: *«2. B»*,
  poco en cada nivel y el resto después del 30).
- ☁️ **Y el CIELO** (`CIELO_XP`, desde el 29/11/2026; Dlx, 20/11: *«un drop por nivel y un cofre cada 10»*): cada
  nivel después del último da un Dragón Drop y cada diez un cofre, que se cobran con un toque en la página.
- **Llegar a `PUBLICAR` sale en Publicaciones**, para que te feliciten (Dlx, 06/10: *«5. c»*).
- **Con la temporada nueva se arranca de cero.** Lo de esta semana de prueba también: se reinicia el lunes 12/10 con la
  T1.
- **Las tarjetas no cambian** (Dlx: la web es la pared, las cartas son los afiches; 06/10: *«7. A»*).

QUIÉN SABE QUÉ
- **Jugar en DRA y cazar a un buscado**: el ciclo (acá), con las llaves y el Most Wanted.
- **Los días** (los de la racha: `activo`), **felicitar** y **mirar una llave en vivo** (`pase_log`) y **poner un
  precio** (`precios`): el objeto, que los ve pasar.
- La cuenta, los premios y lo que se muestra: el objeto (`paseDe()` en `bot/avisos.js`). Esto le manda los números,
  las Tareas (con qué mide cada una: `MIDE`), las semanas, quiénes son miembros y lo que hizo cada uno en los eventos.

⚠️ VA DIRECTO AL OBJETO, NO POR KV (`/avisos/pase-ciclo`, con la clave del ciclo). KV tiene 1.000 escrituras por día
y se gastan (el 05/10 iban 931 antes del mediodía); la lista de miembros cambia todos los días. El objeto guarda sólo
si cambió (`v`).
"""
import datetime as dt
import hashlib
import io
import json
import os
import re
import sys
import clave_ciclo as CC  # noqa: E402  la clave del ciclo, en un solo lugar

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)

#: la primera semana del Pase: la de prueba, que arrancó el lunes 05/10/2026 a las 11 AM ET
DESDE = '2026-10-05'
# 🐉 HASTA EL 50 DESDE EL 12/11/2026 (Dlx: «sorpresa… y cheto», y al balance, «no me gusta que después del nivel 30 en
# cada nivel haya un drop»). Del 31 al 50 cuesta lo mismo que del 9 al 30 (`XP_NIVEL`): la mitad de los miembros va por el
# 5, y más caro sólo lo completaría el dueño. Lo que da cada uno, en `ESPECIALES`; los drops, en bot/avisos.js
NIVELES = 50
#: la XP de cada nivel: los primeros, baratos (el arranque tiene que sentirse), y después todos iguales
XP_PRIMEROS, PRIMEROS, XP_NIVEL = 300, 3, 1000
#: 🎯 LA CURVA SIN LA PARED DEL 4 (Dlx, 25/10/2026: «dale», al informe «Pase de rapero enganche», cambio 2). Del 3 al 4 el
#: costo saltaba de 300 a 1.000 (×3,3) y el 56 % del Pase estaba trabado entre el 1 y el 3. Ahora sube de a poco: lo que
#: cuesta cada nivel hasta el 8, y `XP_NIVEL` desde el 9. ⚠️ NINGÚN UMBRAL SUBE (el self-check lo exige): nadie baja de
#: nivel, y quien queda por encima del suyo sube y cobra solo. Desde la semana del lunes `CURVA_DESDE`, no a mitad de una
XP_COSTOS = (300, 300, 300, 500, 600, 700, 800, 900)
CURVA_DESDE = '2026-10-26'
#: después del último nivel: cada `COLA[0]` de XP paga `COLA[1]` Puntos de Tienda
COLA = (1000, 300)
#: lo que el objeto sabe contar. `activo`: días de la racha · `fel`: felicitaciones · `vivo`: llaves en vivo
#: distintas (abrirla en la página 20 s, o desde el 21/11/2026 mirar el evento 20 minutos en la llamada: lo cuenta Railway,
#: `grabador/vivo.js`, y lo anota `publico()` de bot/avisos.js; la misma llave cuenta una vez) · `precio`: precios por cabeza · `dra`: eventos jugados en DRA · `caza`: buscados cazados (estos dos, del
#: ciclo). Si se agrega uno, también en `PASE_MIDE` de `bot/avisos.js`
#: `t1`: eventos jugados en un servidor Tier 1 (20/11/2026, del ciclo, como `dra`)
MIDE = ('activo', 'fel', 'vivo', 'precio', 'dra', 'caza', 'voto', 'apuesta', 'sigue', 'promo', 'cm', 't1')
#: las Tareas: `(id, texto, cómo se cumple, qué mide, meta, xp)`, en el orden en que se muestran
DIARIAS = (
    ('entrar', 'Entra hoy', 'Con tu cuenta en la página, usando el bot o jugando un evento.', 'activo', 1, 150),
    ('felicitar1', 'Felicita a alguien', 'Con 👏 en una publicación de Publicaciones.', 'fel', 1, 150),
    ('vivo1', 'Mira una llave en vivo', 'Abre con tu cuenta la llave de un evento mientras se disputa, y déjala abierta 20 '
     'segundos.', 'vivo', 1, 150),
)
#: 🆕 LAS TAREAS NUEVAS (Dlx, 14/10/2026: «mejorá las misiones del pase»), desde la semana del lunes 19/10, con las
#: Misiones nuevas: lo de esta semana no cambia a mitad de camino
TAREAS_DESDE = '2026-10-19'
#: 🆕 las diarias desde `TAREAS_DESDE`: una más en el turno, «Seguí a un rapero» —la única que se puede hacer cualquier
#: día: mirar una llave en vivo pide que haya un evento—. Las mismas dos por día (`POR_DIA`), así que la XP de un día
#: no cambia. ⚠️ EN ESTE ORDEN A PROPÓSITO: con él, el 18/10 y el 19/10 dan la misma Tarea que con la lista de antes
#: (el objeto revisa hoy y ayer cuando le llega la lista nueva: otro orden le cambiaba la Tarea a un día ya empezado)
DIARIAS_NUEVAS = (
    DIARIAS[0],
    DIARIAS[2],
    ('sigue1', 'Sigue a un rapero', 'Desde su perfil, con ⭐ Seguir.', 'sigue', 1, 150),
    DIARIAS[1],
)
#: 🎯 LAS DIARIAS QUE SIEMPRE SE PUEDEN CUMPLIR (Dlx, 25/10/2026: «agregar todas las 5», el informe, cambio 4): «Mira una
#: llave en vivo» se iba de la rotación diaria —un día sin evento era una Tarea imposible— y queda en las semanales y las
#: de temporada. Desde la semana del 26/10 (`CURVA_DESDE`), con la curva. ⚠️ EN ESTE ORDEN A PROPÓSITO: con él, el lunes
#: 26/10 da la misma Tarea que con la lista de antes («Sigue a un rapero»), así que no cambia un día empezado
DIARIAS_SIEMPRE = (
    DIARIAS[0],
    DIARIAS_NUEVAS[2],
    DIARIAS[1],
)
#: 💬 «COMENTA UNA PUBLICACIÓN» (Dlx, 12/11/2026: «sí a las dos, hazlas»): una diaria más en el turno, desde el
#: `COMENTAR_DESDE`. ⚠️ EN ESTE ORDEN A PROPÓSITO, como las de antes: el objeto revisa hoy y ayer cuando le llega la lista
#: nueva, y con éste el 11/11 sigue dando «Sigue a un rapero» y el 12/11 «Felicita a alguien» (los dos con la lista de
#: antes). La primera «Comenta» es el 13/11. Vale lo mismo que las otras: la XP de un día no cambia. Cuenta un comentario
#: por publicación (`pase_log`, `comentar()` en bot/avisos.js)
COMENTAR_DESDE = '2026-11-12'
DIARIAS_CM = (
    DIARIAS[0],
    DIARIAS[1],
    ('comentar1', 'Comenta una publicación', 'En Publicaciones, con tu cuenta: un comentario en cualquier publicación.',
     'cm', 1, 150),
    DIARIAS_NUEVAS[2],
)
#: cuántas diarias hay cada día: la primera siempre, y las demás se turnan día por día
POR_DIA = 2
SEMANALES = (
    ('dias', 'Entra 3 días', 'Tres días cualesquiera de la semana: la página con tu cuenta, el bot o un evento.',
     'activo', 3, 500),
    ('felicitar', 'Felicita a 3 personas', 'Con 👏 en Publicaciones: tres publicaciones distintas.', 'fel', 3, 500),
    ('dra', 'Compite en un evento de DRA', 'Cualquier evento de DRA de esta semana.', 'dra', 1, 500),
    ('vivo', 'Mira 2 llaves en vivo', 'Dos llaves distintas mientras se juegan, con tu cuenta: 20 segundos cada una en la '
     'página, o 20 minutos en la llamada del evento.', 'vivo', 2, 500),
    ('precio', 'Pon precio a una cabeza', 'En la Tienda, con tus Puntos de Tienda: a cualquiera de los buscados.',
     'precio', 1, 500),
    # 🏆 LA TAREA DEL TIER 1 (20/11/2026, el plan de los tiers; Dlx: «Como 6.ª semanal»): lleva gente a sus eventos. Vale
    # desde la semana del 16/11 (`SEMANALES_DESDE`): el objeto no la paga en las semanas de antes ni le cuenta para el sorteo
    ('t1', 'Compite en un servidor Tier 1', 'Cualquier evento de un servidor Tier 1 de esta semana (DRA también cuenta).', 't1', 1, 500),
)
#: 🏆 desde qué semana vale cada semanal que se sumó después (el lunes, en hora del este): sin esto, el objeto la revisaría
#: en TODAS las semanas del Pase y la pagaría para atrás (ver `config()`)
SEMANALES_DESDE = {'t1': '2026-11-16T00:00'}
TEMPORADA = (
    ('fel10', 'Felicita a 10 personas', 'En toda la temporada, con 👏 en Publicaciones.', 'fel', 10, 1500),
    ('vivo5', 'Mira 5 llaves en vivo', 'En toda la temporada: en la página, o 20 minutos en la llamada del evento.', 'vivo',
     5, 1500),
    ('dra3', 'Compite en 3 eventos de DRA', 'En toda la temporada.', 'dra', 3, 2000),
    ('fel20', 'Felicita a 20 personas', 'En toda la temporada.', 'fel', 20, 2000),
    ('vivo10', 'Mira 10 llaves en vivo', 'En toda la temporada: en la página, o 20 minutos en la llamada del evento.',
     'vivo', 10, 2000),
    ('caza', 'Caza a un buscado', 'Gánale a un buscado del Most Wanted, en cualquier servidor de la Liga.', 'caza', 1,
     3000),
    ('dra5', 'Compite en 5 eventos de DRA', 'En toda la temporada.', 'dra', 5, 3000),
    ('dias30', 'Entra 30 días', 'En toda la temporada: la página con tu cuenta, el bot o un evento.', 'activo', 30,
     3000),
)
#: 🆕 dos de temporada más desde `TAREAS_DESDE`, de cosas de la página que el objeto ya cuenta y ninguna Tarea pedía
#: con DRA organizando: votar las encuestas (dos por semana: El Elegido y el ×2) y el precio por cabeza de la Tienda.
#: Como toda Tarea de temporada, cuentan desde el arranque del Pase: quien ya votó 5 veces la cumple al aparecer
TEMPORADA_NUEVAS = (
    ('voto5', 'Vota en 5 encuestas', 'En toda la temporada: El Elegido del Most Wanted y el ×2 de cada semana, en la '
     'página.', 'voto', 5, 1500),
    ('precio5', 'Pon precio a 5 cabezas', 'En toda la temporada, en la Tienda: cinco precios, a los buscados que '
     'quieras.', 'precio', 5, 2000),
    # 📣 (Dlx, 16/10/2026): abrir lo que promocionan los raperos de los servidores. Ver `promoVio()` en bot/avisos.js
    ('promo10', 'Abre 10 promos', 'En toda la temporada: el video o el link de algo que promociona un rapero, desde '
     'Publicaciones, un perfil, un servidor o las historias.', 'promo', 10, 1500),
)
#: 🏠 MIENTRAS DRA NO ORGANICE, SUS TRES TAREAS SE CAMBIAN POR ESTAS (Dlx, 12/10/2026, «6. B»). DRA no había hecho
#: ningún evento en la T1, así que «Jugá un evento en DRA» y las dos de temporada no las podía cumplir nadie: eran 5.500
#: XP fuera de alcance. Las de reemplazo no piden jugar —eso es de las Misiones— y valen lo mismo. Vuelven solas cuando
#: DRA juega un evento en los últimos `DRA_DIAS` días (`dra_activo()`). Con ids propios: lo cumplido de una no es de otra
SIN_DRA = {
    'dra': ('voto', 'Vota en una encuesta', 'El Elegido del Most Wanted o el ×2 de la semana, en la página.', 'voto', 1,
            500),
    'dra3': ('apuesta3', 'Apuesta en 3 batallas en vivo', 'Con tus Puntos de Tienda, en el chat de un servidor con el bot '
             'en vivo.', 'apuesta', 3, 2000),
    'dra5': ('sigue5', 'Sigue a 5 raperos', 'Desde su perfil, con ⭐ Seguir.', 'sigue', 5, 3000),
}
#: 🌙 EN PRETEMPORADA NO HAY BUSCADOS (Dlx, 25/12/2026), así que «Caza a un buscado» sería imposible: se cambia por ésta,
#: que vale lo mismo y se puede hacer cualquier día. Vuelve sola con la temporada que sigue. Lo ya cumplido no se pierde:
#: `caza` va al `legado` (`config()`)
SIN_MW = {
    'caza': ('comenta10', 'Comenta en 10 publicaciones', 'En toda la temporada: en Publicaciones, con tu cuenta, un '
             'comentario por publicación.', 'cm', 10, 3000),
}
#: y los textos que nombran a El Elegido y al ×2: en pretemporada no se votan (`encuestas.x2()`), y quedan la de la página,
#: una por semana, y las de los MES AWARDS
VOTO_PRE = {'voto': 'Cualquiera de las que estén abiertas en la página.',
            'bvoto': 'Cualquiera de las que estén abiertas en la página.',
            'voto5': 'En toda la temporada, en la página: cualquiera de las que estén abiertas.'}
DRA_DIAS = 14
#: 👋 LA BIENVENIDA (Dlx, 25/10/2026: el informe, cambio 6): tres Tareas de una sola vez que enseñan la página. Como las de
#: temporada, cuentan desde el arranque: quien ya las hizo las cobra al aparecer
BIENVENIDA = (
    ('bfel', 'Felicita a alguien', 'Con 👏 en una publicación de Publicaciones.', 'fel', 1, 200),
    ('bsigue3', 'Sigue a 3 raperos', 'Desde su perfil, con ⭐ Seguir.', 'sigue', 3, 200),
    ('bvoto', 'Vota en una encuesta', 'El Elegido del Most Wanted o el ×2 de la semana, en la página.', 'voto', 1, 200),
)
#: ⭐ LAS TAREAS ESPECIALES (Dlx, 25/10/2026: «sí dale»): cortas y con su ventana de tiempo (hora del este). Se muestran
#: desde `ESPECIAL_ANTES` días antes, con su cuenta atrás, y hasta una semana después de terminar
ESPECIALES_TAREAS = (
    ('halloween', 'Noche de Halloween: mira 2 llaves en vivo', 'El sábado 31/10, de 6 PM a medianoche (hora del este), en '
     'cualquier servidor de la Liga.', 'vivo', 2, 1000, '2026-10-31T18:00', '2026-11-01T00:00'),
)
ESPECIAL_ANTES = 7
#: ×2 LAS SEMANAS DE XP DOBLE (Dlx, 25/10/2026: el informe, cambio 8): las Tareas cumplidas adentro valen el doble. Se
#: anuncian con tiempo en la página. De lunes a lunes, 11 AM ET, como las semanas del Pase
XP_DOBLE = (('2026-11-23T11:00', '2026-11-30T11:00', 2), ('2026-12-21T11:00', '2026-12-28T11:00', 2))
#: 🛟 LA SEMANA DE GRACIA (Dlx, 25/10/2026: el informe, cambio 5): la semanal que no cumpliste sigue abierta una semana
#: más y paga en su semana. Desde la del 19/10: lo de antes no se paga para atrás
GRACIA_DESDE = '2026-10-19'
#: 👥 LA META DE LA CREW (Dlx, 25/10/2026: «dale»): si entre todos los de la crew con Pase cumplen `CREW[1]` Tareas por
#: cabeza en la semana (con piso y techo), cada uno gana `CREW[0]` XP
CREW = (300, 5, 10, 60)
#: 💎 EL PASE PREMIUM (Dlx, 25/10/2026). Lo desbloquea cualquiera de DOS roles de DRA: desbloquearlo paga de una vez lo de
#: los niveles ya pasados, y mientras lo tengas tus Tareas dan `BOOST`% más de XP. Lo que da la fila es de cómo te ves:
#: nunca suma al ranking. ⚠️ El precio no va en ningún lado
#:   · `ROL_PREMIUM`, «Pase T»: el de la SUSCRIPCIÓN DEL SERVIDOR (integración `guild_subscription`). Discord se lo da a
#:     quien la paga y NADIE más puede ponerlo, ni el bot ni un admin: por eso no sirve para sortear.
#:   · `ROL_REGALO`, «Pase Premium» (creado el 25/10/2026; Dlx: «otra forma y otro rol de conseguir el temporada»): el que
#:     el bot le pone al ganador del sorteo (`sortear()` en bot/avisos.js) y el que Dlx da en los eventos.
ROL_PREMIUM = '1054496803548049463'
ROL_REGALO = '1563941336531607575'
ROLES_PREMIUM = (ROL_PREMIUM, ROL_REGALO)
#: 🎫 LOS PODIOS DE LA PRE-TEMPORADA (la Liga Global versión 1), con el Pase de la T1 (Dlx, 27/10/2026: «no será t2 sino
#: t1»): el top 3 del Competitivo y de la Temporada, por `herramientas/pase_regalo.py`. `PERMANENTE`, los dos #1 —Konan y
#: Bloody—: «sólo Bloody y Konan lo tendrán permanente». ⚠️ Al arrancar la T2, si `ROL_REGALO` se limpia, a estos dos
#: NO se les saca: es para todas las temporadas. Los otros cuatro, sólo la T1. Valen (Kibak) no estaba en DRA: tiene
#: hasta el 03/11/2026 para entrar y reclamarlo, si no, no se le da (`REGALO_PLAZO`)
PERMANENTE = {'680268290962227243': 'Konan', '692881329573986317': 'Bloody'}
REGALO_T1 = {'513409344512065580': 'Axinu', '768561204707983361': 'Abyssus', '1048744067313451050': 'MCO',
             '894017160756736091': 'Valen'}
REGALO_PLAZO = {'894017160756736091': '2026-11-03'}
#: 👥 EL EQUIPO DE LA LIGA, CON EL PASE PREMIUM ILIMITADO (Dlx, 17/11/2026: «que el staff de la liga y los owners de cada
#: servidor, o sea socios, tengan pase premium ilimitado», «o sea el equipo puesto por mí», y con la captura de los diez
#: del canal: «que todos estos tengan pase premium y sigue el ejemplo… trelok es el representante de cypherhood en este
#: caso»). Todas las temporadas y sin rol de Discord: entran en `premium_ids()`, igual que `PERMANENTE`. Cada cuenta se
#: buscó en DRA por el nombre de la captura y salió una sola (Benji Price no está en la Lista: el premium igual le llega).
#: Dlx no va: el objeto le desbloquea todo (`DUENO`). Para sumar o sacar a alguien, se cambia esta lista
EQUIPO = {
    '694719521461764126': 'Jothaze',
    '563072268830244864': 'ajoel08',
    '734945161158852630': 'Benji Price',
    '597257327464284163': 'Trelok (representante de Cypherhood)',
    '554330098812059679': 'Catarsis',
    '1440039366654165212': 'Leonart',
    '1462602972197556237': 'Lil Drako',
    '1150099153238630410': 'Drexx',
    '1555067257376346122': 'Zaik',
}
BOOST = 20
PREMIUM = {
    1: ('marco', 'Premium'),
    3: ('reaccion', '🔥'),
    5: ('fondo', 'perfil'),
    7: ('color', 'elegir'),
    10: ('titulo', 'Del Pase'),
    12: ('reaccion', '🎤'),
    15: ('marco', 'Plata'),
    18: ('fondo', 'pagina'),
    20: ('emblema', 'Pase premium'),
    25: ('marco', 'Oro'),
    30: ('carta', 'Edición premium'),
}
#: Puntos de Tienda por cada nivel (la billetera arranca con 5.000: `precios.INICIAL`)
TIENDA_NIVEL = 150
#: el color del nombre: el dorado del Pase
COLOR = '#F5C542'
#: los niveles que dan algo más que Tienda: `nivel: (tipo, valor)`. El último es la insignia de la temporada
ESPECIALES = {
    # 🎟️ la Temporada es la recompensa del nivel 1 (Dlx, 05/10/2026: «C», «nivel 1»): la desbloquea `verificados.puede()`
    1: ('tarjeta', 'Temporada'),
    5: ('insignia', 'Pase Bronce'),
    # ✨ tu carta brilla en las llaves (Dlx, 18/10/2026: «carta chica + Pase»): la página la dibuja con brillo dorado.
    # Con la curva nueva pasa al 4 (`NIVEL_BRILLO`): el primer nivel caro, como premio de la pared
    8: ('llave', 'Tu carta brilla en las llaves'),
    10: ('titulo', 'De la casa'),
    15: ('insignia', 'Pase Plata'),
    20: ('color', COLOR),
    # 🏛️ «Pilar de UL» y no «de DRA» (Dlx, 25/10/2026: «cambiemos el título de PILAR DE DRA a PILAR DE UL»)
    25: ('titulo', 'Pilar de UL'),
    30: ('insignia', 'Pase Oro'),
    # 🐉 del 31 al 50 (12/11/2026): Puntos en los comunes, un premio fijo en el 33, 38, 43 y 48, un Dragón Drop en el 35 y
    # el 45 y la Caja del Campeón (a la vista) en el 40 y el 50. Lo que trae cada caja: `CAJAS` de bot/avisos.js
    33: ('titulo', 'Escama de Oro'),
    35: ('drop', 'Dragón Drop'),
    38: ('insignia', 'Pase Platino'),
    40: ('caja', '40'),
    43: ('titulo', 'Rey Dragón'),
    45: ('drop', 'Dragón Drop'),
    48: ('insignia', 'Pase Diamante'),
    50: ('caja', '50'),
}
#: 🐉 después del último nivel, un Dragón Drop cada tantos XP (además de la cola de Puntos): lo cuenta el objeto.
#: ☁️ EN 0 DESDE EL CIELO (29/11/2026): el CIELO da un drop por nivel, o sea uno cada 1.000 XP; con éste encima serían
#: 1,33 por nivel. Los `dc<j>` que ya se dieron se quedan (a la fecha, sólo el dueño pasó el 50). El objeto todavía
#: sabe pagarlo (`premiarPase()`): volver a ponerlo es cambiar este número
DROP_COLA = 0
#: ☁️ EL CIELO DEL PASE (Dlx, 20/11/2026: una zona después del 50, y «un drop por nivel y un cofre cada 10»). La XP sigue
#: contando pasado el último nivel y cada `CIELO_XP` es un nivel del CIELO (51, 52, …): da un Dragón Drop, y cada
#: `CIELO_COFRE_CADA` niveles del CIELO (el 60, el 70…) también el cofre `CIELO_COFRE` (`COFRES` de bot/avisos.js: 1 es
#: el Flight case, un Vinilo seguro, tres drops más y 1.000 Puntos). Hasta `CIELO_MAX` niveles.
#:   · EL PASO ES `XP_NIVEL` (1.000), el de los últimos niveles y el de la cola de Puntos (`COLA[0]`): así el nivel 51
#:     cuesta lo mismo que el 50 y cada nivel del CIELO es también un paso de la cola (sus 300 Puntos siguen pagándose
#:     solos, como hasta ahora). Un paso propio separaría las dos cuentas sin ganar nada.
#:   · SE COBRA CON UN TOQUE, como en Brawl Stars (`/avisos/pase-cielo`, `paseCieloCobrar()`): cada nivel una vez, con
#:     su origen como llave (`pase:<temp>:cielo<j>` el drop y `cofre5:<t>:pase:<temp>:cielo<j>` el cofre: `dropDar()` no
#:     repite). Lo de la pista de antes se sigue pagando solo.
#:   · ES IGUAL CON Y SIN PREMIUM: la fila premium es de cómo te ves y los drops no lo son. El premium igual llega antes,
#:     con su +`BOOST` % de XP
CIELO_XP = XP_NIVEL
CIELO_COFRE_CADA = 10
CIELO_COFRE = 1
CIELO_MAX = 200
#: ✨ LA EDICIÓN LIMITADA TAMBIÉN VA POR CARTA (Dlx, 26/10/2026: «recuerda cada carta tiene sus tags, eso de edición
#: limitada… en cada tarjeta no»). Cada título del Pase se pone en UNA carta, la que dice: `{título: carta}`. Lo leen el
#: objeto (`tagElige()`, viaja en `cfg.titulo_carta`), el Inventario y `tags_inventario.revisar()`. Un título que no está
#: acá no se puede poner en ninguna: uno nuevo tiene que decir su carta (el self-check lo pide).
TITULO_CARTA = {'Del Pase': 'competitivo', 'De la casa': 'servidor', 'Pilar de UL': 'temporada',
                'Escama de Oro': 'temporada', 'Rey Dragón': 'competitivo'}
#: ⚠️ los títulos que NO salen del Pase (los de la semana de nuevos, los de los drops, el de los referidos) dicen su carta
#: en el objeto, desde sus propias listas: `TITULOS_FUERA` en bot/avisos.js. Acá no se copian
#: ✨ desde qué nivel brilla tu carta en las llaves (lo lee `subir_web.py` para la página, con `nivel_brillo()`): el 8
#: con la curva de antes; el 4 desde `CURVA_DESDE` (Dlx, 25/10/2026: «dale», el informe, cambio 7)
NIVEL_BRILLO_VIEJO, NIVEL_BRILLO = 8, 4
#: los niveles que salen en Publicaciones para que te feliciten (Dlx, 06/10/2026: «5. c»). El último, además, es el
#: Salón del Pase (Dlx, 06/10: «4. B»)
PUBLICAR = (10, 30, 50)

WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'


def umbrales(curva=True):
    """La XP total que pide cada nivel, del 1 al último: `[300, 600, 900, 1400, 2000, …]` con la curva nueva;
    `[300, 600, 900, 1900, …]` con la de antes (`curva=False`)."""
    out, t = [], 0
    for n in range(1, NIVELES + 1):
        if curva:
            t += XP_COSTOS[n - 1] if n <= len(XP_COSTOS) else XP_NIVEL
        else:
            t += XP_PRIMEROS if n <= PRIMEROS else XP_NIVEL
        out.append(t)
    return out


def curva_activa(ahora=None):
    """¿Ya corre la curva nueva? Desde la semana del lunes `CURVA_DESDE` (la del Pase, la de las semanales)."""
    import multiplicadores as MU
    return MU.periodo(ahora or dt.datetime.now(dt.timezone.utc))[0] >= CURVA_DESDE


def nivel_brillo(ahora=None):
    """✨ El nivel desde el que brilla tu carta en las llaves: el 4 con la curva nueva, el 8 antes."""
    return NIVEL_BRILLO if curva_activa(ahora) else NIVEL_BRILLO_VIEJO


def premios(curva=True):
    """`[[nivel, tienda, tipo, valor], …]` de los `NIVELES`: lo que da cada uno. `tipo` vacío: sólo Tienda. Con la
    curva nueva, el brillo en las llaves está en el `NIVEL_BRILLO` y no en el 8."""
    esp = dict(ESPECIALES)
    if curva:
        esp[NIVEL_BRILLO] = esp.pop(NIVEL_BRILLO_VIEJO)
    out = []
    for n in range(1, NIVELES + 1):
        tipo, valor = esp.get(n, ('', ''))
        out.append([n, TIENDA_NIVEL, tipo, valor])
    return out


def _ms_et(iso):
    """`AAAA-MM-DDTHH:MM` en hora del este -> ms UTC."""
    import zoneinfo
    t = dt.datetime.fromisoformat(iso).replace(tzinfo=zoneinfo.ZoneInfo('America/New_York'))
    return int(t.timestamp() * 1000)


def especiales(ahora):
    """⭐ Las especiales para mostrar ahora: las que empiezan en `ESPECIAL_ANTES` días o menos y las que terminaron hace
    una semana o menos. `[[id, texto, cómo, mide, meta, xp, ini_ms, fin_ms], …]`"""
    t = int(ahora.timestamp() * 1000)
    out = []
    for e in ESPECIALES_TAREAS:
        ini, fin = _ms_et(e[6]), _ms_et(e[7])
        if ini - ESPECIAL_ANTES * 86400000 <= t <= fin + 7 * 86400000:
            out.append(list(e[:6]) + [ini, fin])
    return out


def premios_premium():
    """`[[nivel, tienda, tipo, valor], …]` de la fila premium: los 30, con lo de `PREMIUM` donde lo hay."""
    return [[n, TIENDA_NIVEL] + list(PREMIUM.get(n, ('', ''))) for n in range(1, NIVELES + 1)]


def cielo(xp, curva=True):
    """☁️ `(n, lleva, de)`: cuántos niveles del CIELO lleva una XP, cuánto del que sigue y cuánto pide (`CIELO_XP`).
    Antes del último nivel, `(0, 0, CIELO_XP)`. ⚠️ LA MISMA CUENTA QUE `paseCielo()` DE `bot/avisos.js`."""
    tope = umbrales(curva)[-1]
    if xp < tope:
        return 0, 0, CIELO_XP
    n = min(CIELO_MAX, (xp - tope) // CIELO_XP)
    return n, (0 if n >= CIELO_MAX else (xp - tope) - n * CIELO_XP), CIELO_XP


def premios_cielo(j):
    """☁️ Lo que da el nivel `j` del CIELO (el `NIVELES + j` de la pista): `['drop']`, y cada `CIELO_COFRE_CADA` también
    `['cofre', CIELO_COFRE]`. ⚠️ LO MISMO QUE `cieloPremios()` DE `bot/avisos.js`."""
    if not 1 <= j <= CIELO_MAX:
        return []
    return [['drop']] + ([['cofre', CIELO_COFRE]] if j % CIELO_COFRE_CADA == 0 else [])


def diarias_de(dia, lista=None):
    """Las diarias de un día `AAAA-MM-DD` (hora del este): la primera siempre, y las demás se turnan. `lista`, las
    diarias de donde salen; sin ella, las de ese día (`DIARIAS_NUEVAS` desde `TAREAS_DESDE`).

    ⚠️ LA MISMA CUENTA QUE `paseDelDia()` DE `bot/avisos.js`: el día como número (días desde 1970) elige."""
    if lista is None:
        lista = (DIARIAS_CM if dia >= COMENTAR_DESDE else DIARIAS_SIEMPRE if dia >= CURVA_DESDE
                 else DIARIAS_NUEVAS if dia >= TAREAS_DESDE else DIARIAS)
    n = (dt.date.fromisoformat(dia) - dt.date(1970, 1, 1)).days
    resto = lista[1:]
    if not resto:
        return list(lista[:1])
    return [lista[0]] + [resto[(n + j) % len(resto)] for j in range(min(POR_DIA - 1, len(resto)))]


def dra_activo(evs, ahora):
    """🏠 ¿DRA jugó algún evento en los últimos `DRA_DIAS` días? `evs` con `sv` y su instante `t` (`hechas()`)."""
    desde = ahora - dt.timedelta(days=DRA_DIAS)
    return any(ev.get('sv') == 'DRA' and ev.get('t') and desde <= ev['t'] <= ahora for ev in evs or [])


def config(temp, dra=True, nuevas=True, curva=True, cm=True, mw=True):
    """Lo que lee el objeto: los números y los textos. La temporada (`temp`) separa un Pase del siguiente. Sin `dra`
    (DRA no está organizando), sus Tareas van cambiadas por las de `SIN_DRA`. Sin `nuevas` (antes de `TAREAS_DESDE`),
    las diarias y las de temporada de antes. Sin `mw` (pretemporada: no hay Most Wanted), la de cazar va cambiada por la
    de `SIN_MW` y lo que ya se cumplió sigue valiendo.

    ⚠️ LAS SEMANALES NO CAMBIAN, y es a propósito: el objeto revisa TODAS las semanas del Pase con la misma lista
    (`paseRevisar()`), así que una semanal nueva se pagaría también en las semanas que ya pasaron. Para sumar una sin
    eso, el objeto tiene que saber desde qué semana vale cada una: es un cambio del Worker, y se despliega aparte."""
    def una(t):
        t = SIN_DRA[t[0]] if not dra and t[0] in SIN_DRA else SIN_MW[t[0]] if not mw and t[0] in SIN_MW else t
        return [t[0], t[1], VOTO_PRE.get(t[0], t[2]) if not mw else t[2]] + list(t[3:])
    lista = lambda xs: [una(t) for t in xs]              # noqa: E731
    out = {'temp': temp or 'prueba', 'niveles': NIVELES, 'umbrales': umbrales(curva), 'cola': list(COLA), 'drop_cola': DROP_COLA,
           # ☁️ el CIELO: [XP por nivel, cada cuántos un cofre, qué cofre, cuántos niveles como mucho]
           'cielo': [CIELO_XP, CIELO_COFRE_CADA, CIELO_COFRE, CIELO_MAX],
           'diarias': lista(DIARIAS_CM if nuevas and curva and cm else DIARIAS_SIEMPRE if nuevas and curva
                            else DIARIAS_NUEVAS if nuevas else DIARIAS), 'por_dia': POR_DIA,
           'semanales': lista(SEMANALES),
           'semanales_desde': {k: _ms_et(v) for k, v in SEMANALES_DESDE.items()},
           'temporada': lista(TEMPORADA + (TEMPORADA_NUEVAS if nuevas else ())), 'premios': premios(curva),
           'publicar': list(PUBLICAR)}
    # 🎟️ lo del 25/10/2026 (Dlx: «haz todo de una»): la bienvenida, la XP doble, la gracia, la crew y la fila premium. Las
    # especiales dependen de la hora: las pone `armar()`
    out.update({'bienvenida': lista(BIENVENIDA), 'especiales': [],
                'doble': [[_ms_et(a), _ms_et(b), m] for a, b, m in XP_DOBLE], 'gracia_desde': GRACIA_DESDE,
                'crew': list(CREW), 'boost': BOOST, 'premium': premios_premium(), 'rol_regalo': ROL_REGALO,
                'titulo_carta': dict(TITULO_CARTA)})
    # ⚠️ LA SEMANA DE PRUEBA TENÍA «Completá tus misiones», que ya no es una Tarea: lo que se cumplió sigue valiendo lo
    # que vale una semanal (si no, a quien sólo tenía ésa se le iba el nivel 1, y con él la tarjeta de Temporada)
    if out['temp'] == 'prueba':
        out['legado'] = {'misiones': SEMANALES[0][5]}
    if not mw:
        out['legado'] = dict(out.get('legado') or {}, **{t[0]: t[5] for t in TEMPORADA if t[0] in SIN_MW})
    return out


def semanas(ahora, a=None):
    """`[[id, inicio_ms, fin_ms], …]` del Pase de esta temporada, hasta la de `ahora` incluida.

    Desde el arranque de la temporada si ya pasó; si no (la prueba), desde `DESDE`. `a` es el arranque, para el
    self-check."""
    import multiplicadores as MU
    a = MU._arranque() if a is None else a
    if a and a <= ahora:
        t = a
    else:
        t = MU.periodo(dt.datetime.fromisoformat(DESDE + 'T16:00:00+00:00'), a)[1]
    out = []
    while t <= ahora and len(out) < 60:
        sid, ini, fin = MU.periodo(t, a)
        out.append([sid, int(ini.timestamp() * 1000), int(fin.timestamp() * 1000)])
        t = fin
    return out


def _gente(ev):
    """Los que jugaron un evento: la tabla y los dos lados de cada batalla (como `racha._gente()`)."""
    import racha as RA
    return RA._gente(ev)


def buscador(dids):
    """`f(nombre) -> discord_id` o `None`: primero el nombre tal cual, después normalizado (sin banderas ni
    tildes). ⚠️ Un normalizado que comparten dos personas («SOL» y «SOL🇵🇪») no se usa: no se adivina."""
    import construir_padron as PAD
    por, dobles = {}, set()
    for raw, d in dids.items():
        n = PAD.norm(raw)
        if n in por and por[n] != d:
            dobles.add(n)
        por.setdefault(n, d)
    for n in dobles:
        por.pop(n, None)
    return lambda x: dids.get(x) or por.get(PAD.norm(x or ''))


def _cazas(mw):
    """`[(instante, [nombres de los cazadores]), …]` del Most Wanted de la temporada (`MW.periodos()`)."""
    import most_wanted as MW
    out = []
    for per in MW.periodos(mw or {}):
        for b in per.get('buscados') or []:
            c = b.get('caza') or {}
            t = str(c.get('t') or '')
            por = [y.get('n') for y in c.get('por') or [] if y.get('n')]
            if not t or not por:
                continue
            try:
                ti = dt.datetime.fromisoformat(t.replace('Z', '+00:00'))
            except ValueError:
                continue
            out.append((ti if ti.tzinfo else ti.replace(tzinfo=dt.timezone.utc), por))
    return out


def hechas(sems, evs, cazas, quien_es, miembros, t1=None):
    """`{discord_id: {semana: [eventos en DRA, buscados cazados, eventos en un Tier 1]}}` de los miembros que hicieron algo
    de eso. `t1`, las siglas de los servidores Tier 1 (`datos/niveles.json`).

    `evs` son los de `most_wanted.cargar_todo()` (con `sv` y su instante `t`); `cazas`, los de `_cazas()`;
    `quien_es`, `buscador()`. Cuenta eventos, no batallas: dos rondas del mismo evento son uno."""
    out = {}

    t1 = set(t1 or ())

    def suma(did, sid, i):
        if did and did in miembros:
            x = out.setdefault(did, {}).setdefault(sid, [0, 0, 0])
            x[i] += 1
    for sid, ini, fin in sems:
        dentro = lambda t: t and ini <= t.timestamp() * 1000 < fin
        for ev in evs:
            if not dentro(ev.get('t')) or (ev.get('sv') != 'DRA' and ev.get('sv') not in t1):
                continue
            for did in {quien_es(raw) for raw in _gente(ev)}:
                if ev.get('sv') == 'DRA':
                    suma(did, sid, 0)
                if ev.get('sv') in t1:
                    suma(did, sid, 2)
        for t, por in cazas:
            if dentro(t):
                for did in {quien_es(raw) for raw in por}:
                    suma(did, sid, 1)
    return out


def armar(ahora=None):
    """Lo que va al objeto: `{v, cfg, sem, miembros, hechas}`. `None` si no se sabe quiénes son miembros."""
    import most_wanted as MW
    import multiplicadores as MU
    import precios as PR
    import verificados as VE
    from comun import temporada as T
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    ids, _cuando = VE.cargar()
    if not ids:
        return None
    pool, evs, _R = MW.cargar_todo(todos=True, ahora=ahora)
    sems = semanas(ahora)
    miembros = sorted(ids)
    # 🏆 los Tier 1 de hoy, para la semanal de jugar en uno (`datos/niveles.json`, lo que escribe bot/tiers.py)
    try:
        with io.open(os.path.join(BASE, 'datos', 'niveles.json'), encoding='utf-8') as f:
            t1 = {sv for sv, t in ((json.load(f) or {}).get('niveles') or {}).items() if t == 1}
    except (OSError, ValueError):
        t1 = set()
    h = hechas(sems, evs, _cazas(MW.leer()), buscador(PR.discords(pool)), set(miembros), t1)
    # 🆕 las Tareas nuevas entran con la semana del 19/10 (`TAREAS_DESDE`), no a mitad de ésta
    nuevas = MU.periodo(ahora)[0] >= TAREAS_DESDE
    # 🎯 la curva nueva y el brillo en el 4, desde la semana del 26/10 (`CURVA_DESDE`)
    import zoneinfo
    hoy_et = ahora.astimezone(zoneinfo.ZoneInfo('America/New_York')).strftime('%Y-%m-%d')
    cfg = config(MU.temporada_actual(ahora), dra=dra_activo(evs, ahora), nuevas=nuevas, curva=curva_activa(ahora),
                 cm=hoy_et >= COMENTAR_DESDE,
                 # 🌙 con el margen de `MW.TARDE`: las llaves de la última noche se leen después, y quien cazó ahí la cumple
                 mw=not T.descanso((ahora - MW.TARDE).isoformat()))
    cfg['especiales'] = especiales(ahora)
    # 💎 quién tiene el premium: los del rol `ROL_PREMIUM` de DRA (`verificados.refrescar()` los deja en
    # datos/pase_premium.json). Son Discord IDs: van aparte, nunca en `cfg` (que es público)
    out = {'cfg': cfg, 'premium': premium_ids(),
           'sem': sems,
           'miembros': miembros, 'hechas': h,
           # 🏆 una temporada de Pase premium para cada campeón de liga (15/11/2026): ver `vales_campeones()`
           # 🎟️ y uno para el campeón de cada evento en que un Tier 1 regala un Pase (20/11/2026): ver `bot/pases_t1.py`
           'vales': vales_campeones() + _vales_t1(),
           # 🐣 el Pase Premium de la temporada para los que jugaron un evento de nuevos (28/11/2026): `[{q, ll}]`, uno por
           # persona (bot/premium_nuevos.py). Discord IDs: aparte de `cfg`, como `premium`
           'nuevos_prem': _nuevos_prem(),
           # 🥚 los Dragón Drops por ganar (la tanda 1 del rework, 17/11/2026): ver bot/drops_merito.py
           'drops': drops_por_ganar(),
           # 🎁 los premios que prometió la Liga (La Apertura, 22/12/2026): bot/premios_especiales.py
           'dados': _dados(),
           # 💼 el sueldo fijo del staff, cada lunes (25/12/2026): quién ayudó y los sin identificar. bot/staff_lunes.py. Con
           # Discord IDs: aparte de `cfg`, como `premium`
           'staff_lunes': _staff_lunes(),
           # 🏅 el extra de cada mes para el staff, uno por área (26/12/2026): bot/staff_mes.py. También con Discord IDs
           'staff_mes': _staff_mes(),
           # 🔔 quién puede votar los MES AWARDS abiertos, para los avisos de la campana: ver `mes_votan()`
           'mes_votan': mes_votan(ahora)}
    out['v'] = hashlib.sha256(json.dumps(out, sort_keys=True, ensure_ascii=False).encode('utf-8')).hexdigest()[:16]
    return out


def vales_de_salon(sl):
    """🏆 `[{o, k, m}]`: un Pase premium por cada título del Salón de campeones (`ligas.salon()`), al perfil del campeón.
    `o`, el origen —`liga:<liga>:<último día de esa temporada>`—, es lo que el objeto no repite: el mismo título no da
    dos. Sin perfil (todavía no se sabe quién es en la Liga), no sale: entra en la corrida en que aparezca. Pura."""
    out = []
    for x in sl or []:
        k = (x.get('ks') or {}).get(x.get('c'))
        lid, ult = str(x.get('id') or ''), str(x.get('ult') or '')[:10]
        if not k or not lid or not re.match(r'^\d{4}-\d{2}-\d{2}$', ult):
            continue
        m = 'Campeón de %s' % (x.get('n') or lid) + (' (temporada %s)' % x['lt'] if x.get('lt') else '')
        out.append({'o': 'liga:%s:%s' % (lid, ult), 'k': k, 'm': m[:120]})
    return sorted(out, key=lambda v: v['o'])


def _nuevos_prem():
    """🐣 Los que jugaron un evento de nuevos (`premium_nuevos.vales()`): nunca frena el Pase."""
    try:
        import premium_nuevos as _PN
        return _PN.vales()
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ el Pase Premium de los eventos de nuevos: %s' % str(e)[:80])
        return []


def _vales_t1():
    """🎟️ Los Pases que regalan los Tier 1 (`pases_t1.vales_ciclo()`): nunca frena el Pase."""
    try:
        import pases_t1 as _PT
        return _PT.vales_ciclo()
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ los Pases de regalo de los Tier 1: %s' % str(e)[:80])
        return []


def vales_campeones():
    """🏆 LOS CAMPEONES DE LIGA GANAN UNA TEMPORADA DE PASE PREMIUM (Dlx, 15/11/2026: «los campeones de liga reciben una
    temporada de 1 pase premium, que lo pueden usar en su inventario, ya sea para esta o para cualquier temporada que
    deseen»). Del mismo Salón que ve la página, con los nombres llevados al perfil igual que en Ligas (`subir_web._clave`):
    así el Pase llega al mismo perfil que dice «campeón». El objeto lo guarda en el Inventario (`premium_vale`) y cada uno
    lo usa cuando quiere (`valeUsar()` en bot/avisos.js). Nunca frena el Pase: si algo falla, esta vuelta no da ninguno."""
    try:
        import ligas as _LG
        import subir_web as _SW
        with io.open(os.path.join(BASE, 'datos', 'temporada_pool.json'), encoding='utf-8') as f:
            pool = json.load(f) or []
        claves = {p['raw']: _SW._clave(p) for p in pool if p.get('raw')}
        return vales_de_salon(_LG.salon(claves=claves))
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ los Pases premium de los campeones no salen en esta vuelta: %s' % str(e)[:120])
        return []


def mes_votan(ahora=None, d=None):
    """🔔 Quién puede votar los MES AWARDS que se están votando, para la campana (Dlx, 17/11/2026, a «¿dónde más se recuerda
    votar?»: «A»): `{mes, nombre, abre, cierra, sv: {SV: [discord_id]}, siglas}`, o None si no se vota nada. Los que
    jugaron ahí (`mes_awards.votantes()`); los que lo eligieron como su servidor los suma el objeto (`avisosMes()`).
    ⚠️ Son Discord IDs: van al objeto en el paquete del Pase, nunca a la página."""
    try:
        import mes_awards as MA
        d = MA.leer() if d is None else d
        todas = MA.encuestas(ahora, d)
        out = {}
        lista = [e for e in todas if e.get('sv')]
        if lista:
            vt = MA.votantes(lista, d)
            mes = str(lista[0]['id']).split(':')[1]
            m = (d.get('meses') or {}).get(mes) or {}
            sv = {}
            for e in lista:
                sv.setdefault(e['sv'], set()).update(vt.get(e['id']) or [])
            siglas = {}
            try:
                with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
                    todos = (json.load(f) or {}).get('servidores') or {}
                siglas = {k: (todos.get(k) or {}).get('sigla') or k for k in sv}
            except (OSError, ValueError):
                pass
            out.update({'mes': mes, 'nombre': MA.nombre_mes(mes), 'abre': m.get('abre'), 'cierra': m.get('cierra'),
                        'sv': {k: sorted(v) for k, v in sorted(sv.items())}, 'siglas': siglas})
        # 🏆 la gala de la temporada: la vota cualquiera; el aviso, a los que jugaron en la temporada
        gl = [e for e in todas if e.get('gala')]
        if gl:
            temp = gl[0]['gala']
            g = (d.get('galas') or {}).get(temp) or {}
            out['gala'] = {'temp': temp, 'abre': g.get('abre'), 'cierra': g.get('cierra'), 'ids': MA.jugaron(temp)}
        # 🔔 ya hay nominados de la gala: para quien pidió «Avísame cuando salgan» (28/12/2026)
        gn = MA.gala(d, ahora)
        if gn and gn.get('cats') and not gn.get('cerrado'):
            out['gala_nom'] = str(gn['temp']).lower()
        return out or None
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ los avisos de los MES AWARDS no salen en esta vuelta: %s' % str(e)[:120])
        return None


def _staff_lunes():
    """💼 El sueldo de este lunes (`staff_lunes.ciclo()`), o None. Nunca frena el Pase; al log sólo van cantidades."""
    try:
        import staff_lunes as SL
        r = SL.ciclo()
        print('   💼 el sueldo del staff, lunes %s (%s): %d cobran, %d sin identificar' % (
            r['lunes'], 'prendido' if r['activo'] else 'apagado', sum(x['cobra'] for x in r['gente']), len(r['sin'])))
        return r
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ el sueldo del staff no sale en esta vuelta: %s' % str(e)[:120])
        return None


def _staff_mes():
    """🏅 El extra del mes (`staff_mes.ciclo()`), o None. Nunca frena el Pase; al log sólo van cantidades."""
    try:
        import staff_mes as SM
        r = SM.ciclo()
        print('   🏅 el extra del staff, %s (%s): %d de %d áreas con ganador' % (
            r['mes'], 'prendido' if r['activo'] else 'apagado', sum(bool(a['top']) for a in r['areas']), len(r['areas'])))
        return r
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ el extra del staff no sale en esta vuelta: %s' % str(e)[:120])
        return None


def _dados():
    """🎁 Los premios especiales de hoy (`premios_especiales.premios()`). Nunca frena el Pase."""
    try:
        import premios_especiales as PE
        return PE.premios()
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ los premios especiales no salen en esta vuelta: %s' % str(e)[:120])
        return []


def drops_por_ganar():
    """🥚 Lo que se ganó compitiendo desde el arranque de la tanda 1 (`drops_merito.premios()`), para el objeto. Nunca frena
    el Pase: si algo falla, esta vuelta no manda ninguno y la próxima los manda (el objeto no repite)."""
    try:
        import drops_merito as DM
        return DM.premios()
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ los Dragón Drops por ganar no salen en esta vuelta: %s' % str(e)[:120])
        return []


def premium_ids():
    """💎 Los Discord IDs con el Pase premium: los de alguno de los roles (`ROLES_PREMIUM`, de datos/pase_premium.json),
    los dos `PERMANENTE` (Konan y Bloody, todas las temporadas: hasta el 17/11/2026 sólo lo decía el comentario, y lo
    sostenía el rol) y el `EQUIPO` de la Liga."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'pase_premium.json'), encoding='utf-8') as f:
            roles = [str(x) for x in (json.load(f) or {}).get('ids') or []]
    except (OSError, ValueError):
        roles = []
    return sorted(set(roles) | set(PERMANENTE) | set(EQUIPO))


def mandar(d):
    """Al objeto, con la clave del ciclo. `True` si lo tomó."""
    import requests
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        print('   ⚠️ sin DISCORD_TOKEN: no le mando el Pase al objeto')
        return False
    k = CC.clave(tok)
    try:
        r = requests.post(WORKER + '/avisos/pase-ciclo', data=json.dumps(d, ensure_ascii=False).encode('utf-8'),
                          headers={'x-lg-ciclo': k, 'content-type': 'application/json'}, timeout=30)
        x = r.json() if r.ok else {}
    except (OSError, ValueError) as e:
        print('   ⚠️ el objeto no tomó el Pase (%s)' % str(e)[:80])
        return False
    if not r.ok:
        print('   ⚠️ el objeto no tomó el Pase: contestó %s' % r.status_code)
        return False
    print('   ✅ %s · %d miembros · %d con algo del ciclo%s'
          % ('cambió' if x.get('cambio') else 'igual que antes', len(d['miembros']), len(d['hechas']),
             (' · %d Tarea(s) nueva(s)' % x['niveles']) if x.get('niveles') else ''))
    return True


NIVELES_ARCHIVO = os.path.join(BASE, 'datos', 'pase_niveles.json')


def traer_niveles():
    """`{temp, niveles: {discord_id: nivel}, hitos: [[discord_id, nivel, ms, clave], …]}` del objeto
    (`/avisos/pase-niveles`, con la clave del ciclo), o `None`.

    🔑 LA TEMPORADA ES LA RECOMPENSA DEL NIVEL 1 (Dlx, 05/10/2026: «C», «nivel 1»): con esto el portón
    (`verificados.puede()`) sabe a quién dibujársela. Y los hitos (`PUBLICAR`) van a Publicaciones: `bot/muro.py`."""
    import requests
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        return None
    k = CC.clave(tok)
    try:
        r = requests.get(WORKER + '/avisos/pase-niveles', headers={'x-lg-ciclo': k}, timeout=20)
        d = r.json() if r.ok else None
    except (OSError, ValueError):
        return None
    if not isinstance(d, dict) or not isinstance(d.get('niveles'), dict):
        return None
    hitos = []
    for h in d.get('hitos') or []:
        if (isinstance(h, list) and len(h) >= 3 and str(h[0]).isdigit() and isinstance(h[1], int)
                and isinstance(h[2], int)):
            hitos.append([str(h[0]), h[1], h[2], str(h[3] if len(h) > 3 else '')[:80]])
    # 🎟️ los sorteos del premium (25/10/2026): `[id, clave del ganador, ms, personas, boletos, semilla]`, sin Discord IDs
    sorteos = [[str(x[0])[:30], str(x[1] or '')[:80], x[2], x[3], x[4], str(x[5])[:64]] for x in d.get('sorteos') or []
               if isinstance(x, list) and len(x) >= 6 and isinstance(x[2], int) and isinstance(x[3], int) and isinstance(x[4], int)]
    return {'temp': str(d.get('temp') or ''), 'niveles': {str(q): int(n) for q, n in d['niveles'].items()
                                                         if str(q).isdigit() and isinstance(n, int)},
            'hitos': sorted(hitos, key=lambda h: (h[2], h[0], h[1])), 'sorteos': sorteos}


def guardar_niveles(d):
    """A `datos/pase_niveles.json`, sólo si cambió (lo commitea el ciclo). Devuelve si escribió.

    🔴 CON DOS FRENOS (revisión del 05/10/2026), porque de este archivo sale quién tiene la Temporada: si el objeto
    perdiera lo suyo y contestara vacío, guardarlo le sacaba la tarjeta a todos —y `bot/fuera.py` arrancaba el reloj
    para borrarlas—. Sin temporada (el objeto no tiene el Pase cargado) no se guarda; y en la MISMA temporada los niveles
    sólo crecen (`pase_hecho` no se borra salvo con /borrar-mis-datos), así que perder la mitad de la gente no es gente
    que bajó: es el objeto. El cambio de temporada sí vacía: es la T1 arrancando de cero."""
    previo = leer_niveles()
    if not d.get('temp'):
        print('   ⚠️ el objeto no tiene el Pase cargado: no toco los niveles guardados')
        return False
    hitos = d.get('hitos') or []
    sorteos = d.get('sorteos') or []
    if (previo is not None and previo.get('temp') == d['temp'] and previo.get('niveles') == d['niveles']
            and (previo.get('hitos') or []) == hitos and (previo.get('sorteos') or []) == sorteos):
        return False
    if (previo is not None and previo.get('temp') == d['temp'] and len(previo.get('niveles') or {}) >= 6
            and len(d['niveles']) < len(previo['niveles']) / 2):
        print('   🔴 el objeto dice %d con nivel y había %d en la misma temporada: eso no es gente bajando, es el objeto. '
              'No toco los niveles guardados' % (len(d['niveles']), len(previo['niveles'])))
        return False
    out = {'_leeme': 'Quién tiene nivel en el Pase de rapero de la temporada (Discord ID: nivel) y quién llegó a los '
                     'niveles que se publican (hitos: Discord ID, nivel, cuándo en ms y la clave de su perfil). Lo trae '
                     'bot/pase.py del objeto en cada corrida; lo leen verificados.puede() (la Temporada es el premio '
                     'del nivel 1) y bot/muro.py (Publicaciones).',
           'temp': d['temp'], 'niveles': dict(sorted(d['niveles'].items())), 'hitos': hitos, 'sorteos': sorteos}
    with io.open(NIVELES_ARCHIVO, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write('\n')
    return True


def leer_niveles(ruta=None):
    """`{temp, niveles, hitos}` de `datos/pase_niveles.json`, o `None` si no está."""
    try:
        with io.open(ruta or NIVELES_ARCHIVO, encoding='utf-8') as f:
            d = json.load(f) or {}
        return {'temp': d.get('temp') or '', 'niveles': d.get('niveles') or {}, 'hitos': d.get('hitos') or [],
                'sorteos': d.get('sorteos') or []}
    except (OSError, ValueError):
        return None


def _self_check():
    print('\n══ EL PASE DE RAPERO ══\n')
    mal = 0

    def ok(c, q):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('✅' if c else '🔴', q))
    ps = premios()
    u = umbrales()
    ok(len(ps) == NIVELES and [p[0] for p in ps] == list(range(1, NIVELES + 1)) and len(u) == NIVELES,
       'cincuenta niveles, cada uno con su XP')
    # 👥 el equipo y los dos permanentes tienen el premium sin rol, y nadie del equipo es Dlx (él ya tiene todo)
    _ids = premium_ids()
    ok(set(EQUIPO) <= set(_ids) and set(PERMANENTE) <= set(_ids) and len(_ids) == len(set(_ids))
       and all(re.match(r'^[0-9]{17,20}$', q) for q in list(EQUIPO) + list(PERMANENTE)) and '739338101603696681' not in EQUIPO,
       'el equipo de la Liga (%d) y los dos permanentes tienen el Pase premium sin rol' % len(EQUIPO))
    ok(u[:8] == [300, 600, 900, 1400, 2000, 2700, 3500, 4400] and u[8] - u[7] == XP_NIVEL
       and all(b > a for a, b in zip(u, u[1:])),
       'la curva nueva: 300 tres veces, del 4 al 8 de 500 a 900, y 1.000 desde el 9; la XP pedida sólo crece  %s' % u[:9])
    viejos = umbrales(False)
    ok(viejos[:4] == [300, 600, 900, 1900] and all(a <= b for a, b in zip(u, viejos)),
       'ningún umbral sube con la curva nueva: nadie baja de nivel (antes: %s)' % viejos[:5])
    _lun = dt.datetime(2026, 10, 26, 15, 30, tzinfo=dt.timezone.utc)
    ok(not curva_activa(_lun - dt.timedelta(hours=1)) and curva_activa(_lun) and nivel_brillo(_lun) == 4
       and nivel_brillo(_lun - dt.timedelta(hours=1)) == 8 and premios(False)[7][2] == 'llave' and premios()[3][2] == 'llave'
       and premios()[7][2] == '',
       'la curva y el brillo en el 4 arrancan con la semana del lunes 26/10, no a mitad de una')
    ok(ps[-1][2] == 'caja' and ps[29][2] == 'insignia' and all(p[1] > 0 for p in ps),
       'todos pagan Tienda; el 30 es la insignia de Oro y el 50, la Caja del Campeón')
    ok([p[0] for p in ps if p[2] == 'drop'] == [35, 45] and [p[0] for p in ps if p[2] == 'caja'] == [40, 50]
       and all(not p[2] or p[0] in (33, 35, 38, 40, 43, 45, 48, 50) for p in ps[30:]),
       'del 31 al 50, un drop no en cada nivel (Dlx): el 35 y el 45, y las cajas en el 40 y el 50')
    _tits = {str(p[3]) for p in ps + premios_premium() if p[2] == 'titulo'}
    ok(_tits == set(TITULO_CARTA) and set(TITULO_CARTA.values()) <= {'temporada', 'competitivo', 'servidor', 'pais'},
       'cada título del Pase dice en qué carta va (✨ edición limitada, una carta cada uno)  %s' % sorted(_tits))
    ok({p[2] for p in ps if p[2]} == {'tarjeta', 'insignia', 'titulo', 'color', 'llave', 'drop', 'caja'} and ps[0][2] == 'tarjeta'
       and ps[NIVEL_BRILLO - 1][2] == 'llave',
       'el nivel 1 es la tarjeta de Temporada; los demás premios: insignias, títulos, color y el brillo en las llaves (el 4)')
    todas = DIARIAS_NUEVAS + SEMANALES + TEMPORADA + TEMPORADA_NUEVAS
    ids = [t[0] for t in todas]
    ok(len(ids) == len(set(ids)) and all(t[3] in MIDE and t[4] >= 1 and t[5] > 0 for t in todas),
       'cada Tarea tiene un id único, mide algo que el objeto sabe contar, y da XP')
    ok(not [t for t in todas if 'misi' in t[0] or 'misi' in t[1].lower()],
       'ninguna Tarea es una Misión (Dlx, 06/10: «hay TAREAS y misiones que son diferentes»)')
    ok(sum(1 for t in todas if t[3] == 'dra') == 3 and len(SEMANALES) == 6 and SEMANALES[-1][3] == 't1' and 't1' in SEMANALES_DESDE,
       'de DRA, jugar ahí (una semanal y dos de temporada); seis semanales, la del Tier 1 desde su semana (20/11/2026)')
    # 🏠 mientras DRA no organice, esas tres cambian (Dlx, 12/10/2026: «6. B»), valen lo mismo y no piden jugar
    sd = config('t1', dra=False)
    ids_sd = [t[0] for t in sd['semanales'] + sd['temporada']]
    ok(not any(t[3] == 'dra' for t in sd['semanales'] + sd['temporada'])
       and {'voto', 'apuesta3', 'sigue5'} <= set(ids_sd) and len(ids_sd) == len(set(ids_sd))
       and sum(t[5] for t in sd['semanales'] + sd['temporada'])
       == sum(t[5] for t in config('t1')['semanales'] + config('t1')['temporada'])
       and all(t[3] in MIDE for t in sd['semanales'] + sd['temporada']),
       'sin DRA organizando, sus tres Tareas cambian por otras que valen lo mismo')
    # 🌙 y en pretemporada, sin Most Wanted (25/12/2026)
    for _dra in (True, False):
        con, sin = config('t1', dra=_dra), config('t1', dra=_dra, mw=False)
        todas_de = lambda c: c['diarias'] + c['semanales'] + c['temporada'] + c['bienvenida']  # noqa: E731
        ids_c, ids_s = [t[0] for t in todas_de(con)], [t[0] for t in todas_de(sin)]
        ok('caza' in ids_c and 'caza' not in ids_s and 'comenta10' in ids_s and len(ids_s) == len(set(ids_s)) == len(ids_c)
           and sum(t[5] for t in todas_de(con)) == sum(t[5] for t in todas_de(sin))
           and all(t[3] in MIDE for t in todas_de(sin)) and sin['legado'] == {'caza': 3000} and 'legado' not in con
           and not [t for t in todas_de(sin) if 'Elegido' in t[2] or 'Most Wanted' in t[2]],
           '🌙 en pretemporada ninguna Tarea pide cazar ni nombra a El Elegido, la XP es la misma y lo cumplido vale (%s)'
           % ('con DRA' if _dra else 'sin DRA'))
    _ah = dt.datetime(2026, 10, 12, 23, tzinfo=dt.timezone.utc)
    ok(dra_activo([{'sv': 'DRA', 't': _ah - dt.timedelta(days=3)}], _ah)
       and not dra_activo([{'sv': 'DRA', 't': _ah - dt.timedelta(days=20)}, {'sv': 'FFA', 't': _ah}], _ah)
       and [t[0] for t in config('t1')['semanales']] == [t[0] for t in SEMANALES],
       'y vuelven solas cuando DRA juega un evento en las últimas dos semanas')
    # 📏 la regla de margen del informe: completar el Pase no puede pedir más de la mitad de lo que se puede juntar
    semanas_t1 = 11
    tope = semanas_t1 * (sum(t[5] for t in SEMANALES) + 7 * sum(t[5] for t in diarias_de('2026-10-12')))
    tope += sum(t[5] for t in TEMPORADA)
    # 🐉 con 50 niveles la regla mira el 30 (el Salón de antes): el 31–50 es para los que juegan todo, y aun así entra
    ok(u[29] <= tope / 2 and u[-1] <= tope, 'llegar al 30 pide %d XP de los %d que se pueden juntar en la T1 (menos de la '
       'mitad), y el 50 %d: alcanzable' % (u[29], tope, u[-1]))
    d1, d2 = diarias_de('2026-10-12'), diarias_de('2026-10-13')
    ok(len(d1) == POR_DIA and d1[0][0] == 'entrar' and d2[0][0] == 'entrar' and d1[1][0] != d2[1][0],
       'las diarias: «Entra hoy» siempre, y la otra se turna día por día  %s %s' % ([x[0] for x in d1],
                                                                                    [x[0] for x in d2]))
    c = config('t1')
    ok(c['temp'] == 't1' and c['umbrales'] == u and c['cola'] == [1000, 300] and c['publicar'] == [10, 30, 50]
       and all(len(t) == 6 for t in c['diarias'] + c['semanales'] + c['temporada']),
       'lo que va al objeto: umbrales, cola, las tres listas de Tareas y qué se publica')
    # ☁️ el CIELO (Dlx, 20/11/2026: «un drop por nivel y un cofre cada 10»)
    ok(c['cielo'] == [CIELO_XP, CIELO_COFRE_CADA, CIELO_COFRE, CIELO_MAX] and c['drop_cola'] == 0
       and CIELO_XP == XP_NIVEL == COLA[0] and 0 <= CIELO_COFRE <= 4,
       'el CIELO va al objeto, cuesta lo mismo que los últimos niveles y que un paso de la cola, y reemplaza al drop '
       'cada 3.000 XP (que queda en 0)')
    ok(cielo(u[-1] - 1) == (0, 0, CIELO_XP) and cielo(u[-1]) == (0, 0, CIELO_XP)
       and cielo(u[-1] + CIELO_XP - 1) == (0, CIELO_XP - 1, CIELO_XP) and cielo(u[-1] + 3 * CIELO_XP + 250) == (3, 250, CIELO_XP)
       and cielo(u[-1] + 10 ** 9)[0] == CIELO_MAX and cielo(u[-1] + 10 ** 9)[1] == 0,
       'el CIELO arranca en el %d: un nivel cada %d XP, con tope en %d' % (u[-1], CIELO_XP, CIELO_MAX))
    ok(premios_cielo(1) == [['drop']] and premios_cielo(9) == [['drop']]
       and premios_cielo(10) == [['drop'], ['cofre', CIELO_COFRE]] and premios_cielo(20)[1:] == [['cofre', CIELO_COFRE]]
       and premios_cielo(0) == [] and premios_cielo(CIELO_MAX + 1) == []
       and sum(len(premios_cielo(j)) - 1 for j in range(1, 31)) == 3,
       'cada nivel del CIELO da un drop, y cada diez un cofre (tres en los primeros treinta)')
    # 🆕 las Tareas nuevas (14/10/2026), desde la semana del 19/10
    viejo = config('t1', nuevas=False)
    ok(viejo['diarias'] == [list(t) for t in DIARIAS] and viejo['temporada'] == [list(t) for t in TEMPORADA]
       and viejo['semanales'] == c['semanales'],
       'antes del %s, las Tareas de siempre; y las semanales no cambian nunca (el objeto las pagaría para atrás)'
       % TAREAS_DESDE)
    _d = lambda dia, lst: [x[0] for x in diarias_de(dia, lst)]                          # noqa: E731
    ok(all(_d(dia, DIARIAS) == _d(dia, DIARIAS_NUEVAS) for dia in ('2026-10-18', '2026-10-19'))
       and diarias_de('2026-10-18') == diarias_de('2026-10-18', DIARIAS)
       and {_d('2026-10-%d' % k, None)[1] for k in (20, 21, 22)} == {'vivo1', 'sigue1', 'felicitar1'},
       'las diarias: el 18 y el 19 dan lo mismo con la lista vieja y la nueva (no cambia un día empezado), y desde '
       'el 20 se turnan las tres')
    ok(all(sum(t[5] for t in diarias_de('2026-10-%d' % k)) == 300 for k in range(12, 31)),
       'la XP de un día no cambia: dos diarias de 150')
    ids_n = [t[0] for x in (config('t1'), config('t1', dra=False)) for t in x['diarias'] + x['semanales'] + x['temporada']]
    ok({'sigue1', 'voto5', 'precio5'} <= set(ids_n)
       and all(len(set(i)) == len(i) for i in ([t[0] for t in x['diarias'] + x['semanales'] + x['temporada']]
                                                for x in (config('t1'), config('t1', dra=False))))
       and all(t[3] in MIDE for x in (config('t1'), config('t1', dra=False))
               for t in x['diarias'] + x['semanales'] + x['temporada']),
       'las nuevas miden cosas que el objeto ya cuenta, y ningún id se repite (con DRA y sin DRA): el objeto rechaza '
       'un Pase con una Tarea repetida')
    # 🎟️ lo del 25/10/2026: las diarias siempre cumplibles, la bienvenida, las especiales, la XP doble y el premium
    _d26 = lambda dia: [x[0] for x in diarias_de(dia)]                                   # noqa: E731
    ok(_d26('2026-10-26') == [x[0] for x in diarias_de('2026-10-26', DIARIAS_NUEVAS)]
       and all('vivo1' not in _d26('2026-10-%d' % k) for k in range(26, 32))
       and {_d26('2026-10-%d' % k)[1] for k in (27, 28)} == {'sigue1', 'felicitar1'},
       'desde el 26/10 la diaria ya no pide una llave en vivo (un día sin evento era imposible), y el 26 da lo mismo que antes')
    ok([t[0] for t in config('t1', cm=False)['diarias']] == ['entrar', 'sigue1', 'felicitar1']
       and [t[0] for t in config('t1', curva=False)['diarias']] == [t[0] for t in DIARIAS_NUEVAS],
       'y la lista que va al objeto es la nueva desde la curva (el objeto turna con ésa, no con la fecha)')
    # 💬 la de comentar (12/11/2026): el 11 y el 12 dan lo mismo con la lista de antes, y el 13 es la primera
    ok(all(_d(dia, DIARIAS_CM) == _d(dia, DIARIAS_SIEMPRE) for dia in ('2026-11-11', '2026-11-12'))
       and _d('2026-11-13', None)[1] == 'comentar1' and _d('2026-11-11', None)[1] == 'sigue1'
       and [t[0] for t in config('t1')['diarias']] == ['entrar', 'felicitar1', 'comentar1', 'sigue1']
       and all(sum(t[5] for t in diarias_de('2026-11-%d' % k)) == 300 for k in range(12, 20)),
       'la diaria de comentar: no cambia ni el 11 ni el 12 (el objeto los revisa al llegarle la lista), entra el 13, '
       'y la XP de un día sigue en 300')
    c2 = config('t1')
    ids2 = [t[0] for t in c2['diarias'] + c2['semanales'] + c2['temporada'] + c2['bienvenida']]
    ok(len(ids2) == len(set(ids2)) and all(t[3] in MIDE for t in c2['bienvenida']) and sum(t[5] for t in c2['bienvenida']) == 600,
       'la bienvenida: tres Tareas de 200 XP que miden lo que el objeto cuenta, sin repetir ids')
    _hw = dt.datetime(2026, 10, 30, 12, tzinfo=dt.timezone.utc)
    es = especiales(_hw)
    ok(len(es) == 1 and es[0][0] == 'halloween' and es[0][7] - es[0][6] == 6 * 3600000 and not especiales(_hw + dt.timedelta(days=40)),
       'la especial de Halloween: seis horas, se muestra con tiempo y se va después')
    ok(all(b - a == 7 * 86400000 and m == 2 for a, b, m in c2['doble']) and c2['boost'] == 20 and len(c2['premium']) == NIVELES
       and c2['premium'][0][2] == 'marco' and c2['premium'][29][2] == 'carta' and c2['crew'] == [300, 5, 10, 60],
       'la XP doble son semanas enteras; el premium: del marco a la carta (en el 30), +20 %; la crew: 300 XP')
    # 🔴 los frenos de los niveles (revisión del 05/10/2026): sobre una copia, nunca sobre el archivo de verdad
    global NIVELES_ARCHIVO
    import tempfile
    _real = NIVELES_ARCHIVO
    NIVELES_ARCHIVO = os.path.join(tempfile.mkdtemp(), 'niveles.json')
    try:
        diez = {str(10000 + i): 1 for i in range(10)}
        ok(guardar_niveles({'temp': 'prueba', 'niveles': diez}) and leer_niveles()['niveles'] == diez, 'se guardan')
        ok(not guardar_niveles({'temp': '', 'niveles': {}}) and leer_niveles()['niveles'] == diez,
           'el objeto sin el Pase cargado no borra los niveles')
        ok(not guardar_niveles({'temp': 'prueba', 'niveles': {'10000': 1}}) and leer_niveles()['niveles'] == diez,
           'en la misma temporada, perder la mitad de la gente es el objeto: no se guarda')
        h = [['10000', 10, 1760000000000, 'ana']]
        ok(guardar_niveles({'temp': 'prueba', 'niveles': diez, 'hitos': h}) and leer_niveles()['hitos'] == h,
           'un hito nuevo, con los mismos niveles, también se guarda (es lo que lee Publicaciones)')
        ok(guardar_niveles({'temp': 't1', 'niveles': {}}) and leer_niveles() == {'temp': 't1', 'niveles': {}, 'hitos': [], 'sorteos': []},
           'la temporada nueva sí arranca de cero')
    finally:
        NIVELES_ARCHIVO = _real
    U = dt.timezone.utc
    a = dt.datetime(2026, 10, 12, 4, 0, tzinfo=U)
    s = semanas(dt.datetime(2026, 10, 7, 12, 0, tzinfo=U), a)
    ok(len(s) == 1 and s[0][0] == '2026-10-05' and s[0][2] == int(a.timestamp() * 1000),
       'en la prueba: una semana, que corta en el arranque de la T1')
    s = semanas(dt.datetime(2026, 10, 21, 12, 0, tzinfo=U), a)
    ok(s[0][1] == int(a.timestamp() * 1000) and len(s) == 2, 'en la T1: desde el arranque, sin la prueba')
    ok(all(x[2] == y[1] for x, y in zip(s, s[1:])), 'las semanas van pegadas')
    t = dt.datetime(2026, 10, 6, 1, 0, tzinfo=U)
    sems = semanas(dt.datetime(2026, 10, 7, 12, 0, tzinfo=U), a)
    evs = [{'sv': 'DRA', 't': t, 'fase': {'Ana': 'Campeón'}, 'rondas': [[([['Ana'], ['Bea']], {'Ana'}, '')]]},
           {'sv': 'DRA', 't': t, 'fase': {'Ana': 'Octavos'}, 'rondas': []},
           {'sv': 'FFA', 't': t, 'fase': {'Cami': 'Campeón'}, 'rondas': []}]
    cazas = [(t, ['Cami🇨🇱']), (dt.datetime(2026, 9, 1, tzinfo=U), ['Ana'])]
    dids = {'Ana': '111111', 'Bea': '222222', 'Cami': '333333'}
    h = hechas(sems, evs, cazas, buscador(dids), {'111111', '333333'})
    ok(h.get('111111') == {'2026-10-05': [2, 0, 0]}, 'Ana jugó dos eventos en DRA (la caza de septiembre no es de la semana)')
    ok(hechas(sems, evs, cazas, buscador(dids), {'111111', '333333'}, {'DRA'}).get('111111') == {'2026-10-05': [2, 0, 2]},
       'y si DRA es Tier 1, esos dos cuentan también para la semanal del Tier 1')
    ok('222222' not in h, 'Bea jugó en DRA pero no es miembro: no entra')
    ok(h.get('333333') == {'2026-10-05': [0, 1, 0]}, 'Cami cazó a un buscado (su nombre con bandera la encuentra igual)')
    q = buscador({'SOL': '1', 'SOL🇵🇪': '2'})
    ok(q('SOL') == '1' and q('SOL🇵🇪') == '2' and q('Sol') is None, 'dos con el mismo nombre: no se adivina')
    mw = {'actual': {'id': 'x', 'temporada': 't1', 'buscados': [
        {'n': 'Bea', 'caza': {'t': '2026-10-13T22:00:00Z', 'por': [{'n': 'Ana'}, {'n': 'Cami'}]}},
        {'n': 'Dan', 'estado': 'suelto'}]}}
    cz = _cazas(mw)
    ok(len(cz) == 1 and cz[0][1] == ['Ana', 'Cami'] and cz[0][0].tzinfo is not None,
       'las cazas del Most Wanted, con su instante y sus cazadores')
    # 🏆 el Pase premium de los campeones de liga (15/11/2026): uno por título, al perfil del campeón
    vs = vales_de_salon([
        {'id': 'fmh-espana', 'n': 'FMH España', 'ult': '2026-11-11', 'lt': 5, 'c': 'Ortiz', 'ks': {'Ortiz': 'ortiz'}},
        {'id': 'fms-peru', 'n': 'FMS Perú', 'ult': '2026-10-15', 'c': 'LSD', 'ks': {}},
        {'id': 'fms-titans', 'n': 'FMS Titans', 'ult': '', 'c': 'Krtman', 'ks': {'Krtman': 'krtman'}},
        {'id': 'lkr-champions', 'n': 'Champions League LKR', 'ult': '2026-10-21T03:00:00Z', 'c': 'Mathhias',
         'ks': {'Mathhias': 'mathhias', 'Otro': 'otro'}}])
    ok([v['o'] for v in vs] == ['liga:fmh-espana:2026-11-11', 'liga:lkr-champions:2026-10-21']
       and vs[0] == {'o': 'liga:fmh-espana:2026-11-11', 'k': 'ortiz', 'm': 'Campeón de FMH España (temporada 5)'}
       and vs[1]['k'] == 'mathhias',
       'los Pases de los campeones: uno por título al perfil del campeón; sin perfil o sin fecha, todavía no  %s' % vs)
    print('\n  %s\n' % ('todo ok' if not mal else '🔴 %d problema(s)' % mal))
    return 1 if mal else 0


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        sys.exit(_self_check())
    d = armar()
    if d is None:
        print('   ⚠️ no sé quiénes son miembros (datos/verificados.json): no mando nada')
        return
    print('   el Pase · %s · %d semana(s) · %d miembros · %d con algo del ciclo'
          % (d['cfg']['temp'], len(d['sem']), len(d['miembros']), len(d['hechas'])))
    if '--aplicar' in sys.argv:
        mandar(d)
        # 🎟️ y quién tiene nivel, para el portón de la Temporada (el premio del nivel 1) y para Publicaciones
        n = traer_niveles()
        if n is None:
            print('   ⚠️ no pude traer los niveles del Pase: queda lo de la corrida anterior')
        else:
            print('   🎟️ %d con nivel 1 o más · %d hito(s)%s'
                  % (len(n['niveles']), len(n['hitos']), ' (guardado)' if guardar_niveles(n) else ''))


if __name__ == '__main__':
    main()
