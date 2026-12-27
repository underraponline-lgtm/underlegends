# La revisión de permisos de Discord: la guía y las respuestas

✅ **MANDADO EL 24/12/2026.** Presence apagado; Server Members y Message Content, prendidos (comprobado con la API ese día).

Discord revisa los *privileged intents* del bot porque pasó los 10.000 usuarios. **Plazo: jueves 24/12/2026.** Si no se
manda a tiempo, se quitan los permisos (se pueden volver a pedir). Mientras revisan, todo sigue andando. Se repite **una vez
por año**. Reescrito el 19/12/2026: las respuestas del 27/09 ya no eran verdad.

Las respuestas van en inglés porque las lee gente de Discord. **Si el bot cambia, primero se corrige acá y en
[la privacidad](../bot/paginas/privacidad.html), y después se manda.**

## 1 · Qué tocar, paso a paso (unos 20 minutos)

Antes: que la privacidad nueva ya esté en línea. Abre <https://underlegends.pages.dev/privacidad> y mira que diga
«24 de diciembre de 2026».

1. Entra en <https://discord.com/developers/applications> y abre **UL - Liga Global Web**.
2. Menú de la izquierda, **General Information**. Baja y pega:
   - **Terms of Service URL**: `https://underlegends.pages.dev/terminos`
   - **Privacy Policy URL**: `https://underlegends.pages.dev/privacidad`
   - Toca **Save Changes**.
3. Menú de la izquierda, **Bot**. Baja hasta **Privileged Gateway Intents**:
   - **Presence Intent**: apágalo. No lo usa nada, así que no se rompe nada.
   - **Server Members Intent** y **Message Content Intent**: déjalos **prendidos**. Si los apagas, el bot deja de leer las
     llaves y de saber quién es cada uno.
   - Toca **Save Changes**.
4. En la misma página, **Public Bot: déjalo prendido**. Apagado, sólo tú puedes sumar el bot: el link que usan los dueños de
   los servidores socios (el de /súmate y el kit) les daría error. Los servidores que ya lo tienen no dependen de eso: la
   opción dice quién puede **agregarlo**. (La guía vieja decía que lo apagaras; ya no.)
5. Arriba de esa página, **Bot**, está el aviso con el botón para pedir los permisos (dice **Request Intents** o parecido).
   Tócalo.
6. Copia las respuestas de la parte 2. En la pregunta de qué permisos, marca **Server Members Intent** y
   **Message Content Intent**. **Presence Intent, no.**
7. En los links de capturas, pega los de la parte 3.
8. Marca la casilla del final y toca **Submit**. Guarda una captura de la pantalla que sale después.

⚠️ El formulario se ve sólo con tu cuenta, así que las preguntas salen de dos guías de otros bots que lo muestran
([Modmail](https://docs.modmail.dev/frequently-asked-questions/intents-review) y
[MEE6](https://help.mee6.xyz/en/articles/729843-how-to-fill-discord-s-privileged-intents-form-for-your-custom-bot)). Si
aparece una que no está acá, o pide menos letras, mándame una captura antes de enviar.

### Antes de mandar, tiene que estar en línea

Las respuestas cuentan el bot con lo del 19/12/2026 puesto. **No lo mandes hasta que estas cuatro cosas estén** (las revisa
Claude, no Dlx):

1. el Worker desplegado: `/borrar-mis-datos` borra también lo que la persona escribió (`olvidar()` de `bot/avisos.js`);
2. una corrida del ciclo después de subir el código: los textos de las inscripciones ya no están en `datos/anuncios.json`
   (`python bot/insc_privadas.py` dice «cerrada»);
3. la página desplegada, con la privacidad y los términos nuevos;
4. el punto 2 y el 3 de los clics, hechos.

## 2 · Lo que se mandó (24/12/2026, enviado por Dlx)

El texto exacto, copiado del formulario. **Es el punto de partida de la revisión del año que viene**: primero se compara con
lo que el bot hace ese día. Lo mandó su cuenta; queda esperar la respuesta de Discord.

### Application Details

**What does your application do?**

> UL - Liga Global Web is the bot of Liga Global de Freestyle en Español, a freestyle rap league in Spanish that we run with
> about 20 partner Discord servers. In each server people see it as ULAYA, LIGA GLOBAL or with the server's own bot name.
>
> The main thing it does is read the tournament brackets that people post in the event channels, and turn them into results,
> rankings and player cards. It also makes a public calendar of the events from the announcements, verifies players and gives
> them their league roles. When there is a league event, it joins the voice call and records the battles, and then those
> become clips on our website and our social media, like YouTube and Instagram.
>
> It has other features for the servers too, like live bracket messages, tickets, staff applications, an optional anti-raid,
> drops and a season pass. People use it with slash commands like /card, /versus, /perfil, /verificar, /crew and /website, with
> buttons, or by mentioning it. They can also delete their data with /borrar-mis-datos. It has no prefix commands.
>
> There are about 13 other servers that added the bot and are not partners. There it answers commands and mentions, and it
> does not read any other message. You can see everything at https://underlegends.pages.dev

**Public Privacy Policy?** → **Yes** · **Where?**

> It is on our website in Spanish and English, and also in the app's settings in the Developer Portal.

**Link** → `https://underlegends.pages.dev/privacidad`

**Which intents?** → **Server Members Intent** y **Message Content Intent**. Presence no se pidió, y se apagó el mismo día.

### Server Members Intent

**Why do you need the Guild Members intent?**

> In our league, the brackets and the sign-ups are written by people, and they type rapper names and not user IDs. So to know
> which account a name belongs to, we compare it with the usernames and nicknames of the members of the partner servers.
> Looking up one ID at a time is not enough, because we don't know the ID yet.
>
> We also use the member list for other things. We check who has the league's Member role, because only verified players get
> all their cards. We read the country role that each player picked, because it shows on their card. We check which partner
> servers a player is in, so /card shows the right one, and we get their avatar for the card. We also give and remove the
> league roles (rank, level and division), show who is the staff and the organizers of each server, and count how big the
> community is.
>
> The bot gets the member list by REST about every half hour, and it gets the member join events to welcome new people in our
> main server. Besides the partner servers, we also check five other servers where the bot is, but only to find the account
> and the country role of someone who already competes. We don't use Presence.

**Links** → los tres de la parte 3.

**Off-platform?** → **Yes** · **30 days or less?** → **No** · **Encrypted at rest?** → **Yes**

**How do users contact you to request deletion of their activity data?**

> They can use the slash command /borrar-mis-datos (in English it is /delete-my-data), and it deletes their profile, cards,
> photo and linked data right away. If they competed, their rapper name, country and ID stay with the results, but they can
> ask us to replace the name. They can also send us an email at underlegendscontacto@gmail.com, or ask a league admin in our
> main server (https://discord.gg/SFVnEmVnKz). We answer within 30 days.

### Message Content Intent

**Opt-out?** → **Yes** · **Off-platform?** → **Yes** · **30 days or less?** → **No** · **Encrypted at rest?** → **Yes**

**How do users contact you to request deletion of their activity data?**

> They can use the slash command /borrar-mis-datos (in English it is /delete-my-data). It deletes their profile right away and
> puts them on an opt-out list. Their stored sign-ups, quotes and flagged messages are deleted in the next update, within a
> day, and we don't store their new sign-ups or chat messages. The results of the events where they competed stay in the
> history of the league with their name, country and ID, but they can ask us to replace the name. They can also send us an
> email at underlegendscontacto@gmail.com, or ask a league admin in our main server (https://discord.gg/SFVnEmVnKz). We answer
> within 30 days.

**Will the message content data be used to train machine learning or AI Models?** → **No**

🔴 **Ese «No» es verdad mientras `PERMISO = False` en `bot/modelos_permiso.py`.** Usar una IA para contestar no es
entrenarla. Si alguna vez algo aprende de los mensajes, primero se pide permiso a Discord y se corrige esta respuesta.

**Why do you need the Message Content intent?**

> People post our events as normal messages, and those messages are not for our bot. Organizers write them, players write them,
> and a lot of times another bot posts them. That is why slash commands can't replace this.
>
> We read the brackets and the results, so we know live who competed, who advanced and who won. We also read the event
> announcements for our calendar, the sign-ups, the judges' verdicts, the league tables, the links in the promotion channels,
> the beats that play in the events, and the answers to the writing games. In our main server we also read the questions and
> introductions of new people.
>
> Once a day we read the general chat of each partner server for activity counts, for the stories on our website, and to find
> reports of cheating or scams. The staff of each server can turn this off. Also about once a day, we look at the latest 25
> messages of the text channels that are not for staff, to find where the brackets are posted. If it is not a bracket, we
> discard it.
>
> We don't train AI models with message content. We had made two very small models of our own. One learned to match a name in a
> bracket with a player, from numbers like how many times an account signed up with that name. The other was made to estimate
> who won a battle. Both are turned off, and we won't turn them on without Discord's permission.

**Links** → los dos de la llave (parte 3).

## 3 · Los links que se mandaron

⚠️ **Los dos mensajes de Discord no se borran hasta que contesten.**

1. La respuesta del bot a `/card`, en DRA:
   <https://discord.com/channels/841017460341604382/1501084645138104340/1585595506694951002>
2. La llave «19 CUP VALENCIA», en Dimensión del Freestyle:
   <https://discord.com/channels/1469009547971526659/1470097588635176960/1583948980763500565>
3. La misma llave en la página: <https://underlegends.pages.dev/freestyle-rap/llave/825>

**La verificación de la app es otra cosa** (App Verification: pasar de 100 servidores, con el documento de identidad de Dlx).
No hace falta para esta revisión. Al verificarla ya no se puede cambiar el nombre sin el soporte de Discord: antes, decidirlo.

## 4 · De dónde sale cada respuesta (para la revisión del año que viene)

| Qué | Dónde está |
|---|---|
| Anuncios e inscripciones | `bot/anuncios.py:1438`, `bot/avisos.js:13226` y `:14612`; 3 días en el objeto (`avisos.js:278`); en el repo, la cuenta y la hora (`datos/anuncios.json`, las últimas 4.000) y el nombre anotado (`inscritos_hist.json`); el texto y el usuario, en R2 (`bot/insc_privadas.py`) |
| Llaves, en vivo y en el ciclo | `bot/avisos.js:13494`, `bot/escuchar.py:4836`; `datos/llaves_t1.json` |
| La búsqueda de canales de llaves: los últimos 25 mensajes de cada canal de texto que no es de staff, cada 20 horas | `bot/escuchar.py:4836` (`barrer()`) y `:4311` (`_canales()`) |
| Votaciones y resultados, con cada versión | `bot/avisos.js:14557` y `:14572` |
| Ligas, promociones, retos escritos, dinámicas | `bot/ligas.py:2636`, `bot/promos.py:362`, `bot/writing.py:541`, `bot/dinamicas.js:233` |
| El chat general, una vez por día | `bot/chats.py:841`; números 40 días en `datos/chats_dia.json`, frases y archivo en KV (`chats.py:675`), para el staff 30 días (`avisos.js`, `chatsCiclo()`) |
| Contar mensajes para los drops, sin texto | `grabador/drops_chat.js:64` |
| Los nuevos de DRA y «preséntate» | `grabador/recibidor.js:1`, `bot/recibidor.js:288`, `grabador/presentate.js:1` |
| La lista de miembros | `bot/verificados.py:124`, `bot/fotos.py:169`, `herramientas/servidores_de.py:200`, `sheet/pais_por_rol.py:179`, `bot/mes_otros.py:619`, `bot/roles_elo.py:97` |
| La voz: cuándo entra, el 🔴, la entrega | `grabador/index.js:14` (la regla), `:30` (no avisa con un mensaje), `:486` y `:796`; cuánto se oye en la página, `bot/grabados.js:54` |
| Groq | `bot/decidir_ia.py:838` y, en el motor, `ia.py` (sólo texto) |
| La IA de Cloudflare | `bot/avisos.js:4707` (afiches) y `:6389` (imágenes que sube la gente), `bot/recibidor.js:291` |
| Los dos programas que aprenden, **en pausa** | `bot/modelos_permiso.py` (el interruptor), `bot/decidir_aprende.py`, `bot/ulaya_aprende.py` |
| Borrar lo de alguien | `bot/bajas.py` (archivos y KV), `bot/worker.js:3868`, `bot/avisos.js:17490`, `bot/olvidar.py` |
| Los avisos por privado, sólo a quien tocó el botón | `bot/recordatorios.js` y `bot/turno_boton.js` (el botón), vigilados por `herramientas/sin_dm.py` |

Las reglas de Discord que se leyeron el 19/12/2026: [Developer Policy](https://support-dev.discord.com/hc/en-us/articles/8563934450327-Discord-Developer-Policy),
[Developer Terms](https://support-dev.discord.com/hc/en-us/articles/8562894815383-Discord-Developer-Terms-of-Service),
[la guía de la revisión](https://docs.discord.com/developers/gateway/getting-started-with-privileged-intent-review) y
[cuándo no hace falta el permiso](https://docs.discord.com/developers/gateway/you-might-not-need-a-privileged-intent).
