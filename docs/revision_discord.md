# La revisión de permisos de Discord: la guía y las respuestas

Discord revisa los *privileged intents* del bot porque pasó los 10.000 usuarios. **Plazo: jueves 24/12/2026.** Si no se
manda a tiempo, se quitan los permisos (se pueden volver a pedir). Mientras revisan, todo sigue andando. Se repite **una vez
por año**. Reescrito el 19/12/2026: las respuestas del 27/09 ya no eran verdad.

Las respuestas van en inglés porque las lee gente de Discord. **Si el bot cambia, primero se corrige acá y en
[la privacidad](../bot/paginas/privacidad.html), y después se manda.**

## 1 · Qué tocar, paso a paso (unos 20 minutos)

Antes: que la privacidad nueva ya esté en línea. Abre <https://underlegends.pages.dev/privacidad> y mira que diga
«19 de diciembre de 2026».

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

### Dos respuestas dependen de si ya se hizo un cambio en el bot

| | Si ya se hizo | Si todavía no |
|---|---|---|
| **A.** Apagar los dos programas que aprenden solos (`bot/decidir_aprende.py` y `ulaya_aprende.yml`) y borrar lo que aprendió el primero | contesta **No** en «train machine learning» | contesta **Yes** |
| **B.** Que `/borrar-mis-datos` también corte las inscripciones y las frases nuevas de esa persona, y borre las guardadas | contesta **Yes** en «opt-out» | contesta **No** |

En la parte 2, cada una trae su texto para los dos casos. No marques la versión «ya se hizo» sin que esté hecho. Al hacer A
se saca de la privacidad la frase «Además, un programa nuestro aprendió…» (y la inglesa); al hacer B, se corrige lo de
«escríbenos» en la parte de borrar.

## 2 · Las respuestas

### Application Details

**What does your application do?**

> It is the bot of Liga Global de Freestyle en Español, a Spanish-language freestyle rap league run across about 20 partner
> Discord servers. In the servers it appears as ULAYA, LIGA GLOBAL or the server's own bot name. It (1) turns the tournament
> brackets posted in event channels into results, rankings and player cards, (2) builds a public event calendar from the
> announcements, (3) verifies players and gives league roles, (4) joins the voice call of league events and records the
> battles, which become clips on our website, YouTube and Instagram, and (5) offers community features in the servers: live
> bracket messages, tickets, staff applications, an optional anti-raid, drops and a season pass. People use it through slash
> commands (/card, /versus, /perfil, /verificar, /crew, /website, /borrar-mis-datos to delete their data), buttons, or by
> mentioning it. It has no prefix commands. In about ten other servers that added the bot it only answers commands and
> mentions, and reads no message text. Website: https://underlegends.pages.dev

**Do you have a public Privacy Policy telling your users about their data usage?** → **Yes**

**Where is your Privacy Policy available?**

> On our website, in Spanish and English, linked from the site, and in the app's settings in the Developer Portal.

**Please share a link to your Privacy Policy.** → `https://underlegends.pages.dev/privacidad`

**Which intents are you applying for?** → **Server Members Intent** y **Message Content Intent**

### Server Members Intent

**Why do you need the Server Members (Guild Members) intent?**

> Brackets and sign-ups are written by people, who type rapper names, not user IDs. To know which account a name belongs to,
> we compare it with the usernames and nicknames of the members of the partner servers, so looking up one known ID at a time
> is not enough. We also use the member list to: check on a schedule who has the league's Member role (only verified players
> get all their cards); read the country role each player chose, shown on their card; know which partner servers a player is
> in, so /card shows the right one; get the avatar for the card; give and remove league roles (rank, level, division); show
> server staff and organizers; and count the size of the community. We list members by REST every half hour. Besides the
> partner servers, we check two other servers the bot is in, only to find the account of someone who already competes. We do
> not use Presence.

(Si en Railway `BIENVENIDA` vale `1`, agrega al final: «We also receive member join events to welcome newcomers in our main
server.» El código la trae apagada y desde acá no se ve cómo está.)

**Please provide links to screenshots and/or videos that demonstrate your use case** → captura 2 (parte 3)

**Are you storing any API Data off-platform (outside of Discord)?** → **Yes**

**Are you storing API Data for 30 days or less?** → **No**

Si hay lugar para explicar:

> For league players: user ID, names, avatar, country and league roles, and partner-server membership, while they are part of
> the league. For two partner servers (Discord Rap Español and Freestyle For All) we also keep the user ID and partner-server
> membership of members who don't compete. Stored on Cloudflare (Workers KV, Durable Objects, R2), in the organization's
> Google Sheets and in our GitHub repository, which is public: it holds rapper names, countries, user IDs and server
> membership. This is stated in our privacy policy.

**How do users contact you to request deletion of their activity data?**

> With the slash command /borrar-mis-datos (/delete-my-data in English), which deletes their profile, cards, photo and linked
> data right away; by email at underlegendscontacto@gmail.com; or by asking a league admin in our main server
> (https://discord.gg/SFVnEmVnKz). We answer within 30 days.

**Are you encrypting the data that you store at rest, as is required by our developer policy?** → **Yes**

(Cierto: Cloudflare, Google, GitHub, Railway y Discord cifran lo que guardan. Que el repositorio sea público es otra cosa, y
por eso se dice arriba.)

### Message Content Intent

**Can users opt-out of having their message content data tracked?**

- Con el cambio B hecho → **Yes**. Si hay lugar para explicar:

> Yes. With /borrar-mis-datos a person deletes their data and goes on an opt-out list: we stop storing their sign-ups and stop
> quoting their messages. Each server's staff can also turn off the daily reading of its general chat. Event results stay in
> the league's history; on request we replace the name.

- Sin el cambio B → **No**. Si hay lugar para explicar:

> Not completely. With /borrar-mis-datos a person deletes their profile, cards and linked data, and we stop quoting their
> messages. But a sign-up they post in an event channel is still read and stored, and older stored messages are removed when
> they ask us by email. Each server's staff can turn off the daily reading of its general chat.

**Are you storing message content data off-platform (outside of Discord)?** → **Yes**

**Are you storing user message content data for 30 days or less?** → **No**

Si hay lugar para explicar:

> Event channels: the bracket and its result, the announcement's data, sign-ups (the text, username and user ID: the latest
> 4,000, in our public GitHub repository) and every version of judges' verdicts are kept as the league's record. General chat
> of the partner servers, read once a day: we keep counts for 40 days, short quotes used in our website's stories (40 days;
> in a private archive until the season ends), and messages that report cheating, scams, raids or problems with the league,
> for staff, until the season ends. The rest is discarded after reading.

**How do users contact you to request deletion of their activity data?** → la misma respuesta de arriba.

**Are you encrypting the data that you store at rest, as is required by our developer policy?** → **Yes**

**Will the message content data be used to train machine learning or AI Models?**

- Con el cambio A hecho → **No**. Si hay lugar para explicar:

> No. We don't train or fine-tune any model with it. Some text is sent to AI models run by service providers only to get an
> answer (inference): Cloudflare Workers AI reads event posters and picks the topic of newcomers' questions; Groq receives
> names, sign-up and bracket facts, and battle transcripts. Both act as our service providers
> and their terms say they don't use it for their own purposes.

- Sin el cambio A → **Yes**. Si hay lugar para explicar:

> Yes, in a very limited way, and we ask for your permission. Two small in-house statistical models (logistic regressions; the
> first has 17 weights) are ours only: one matches a name written in a bracket to a player, and learns from counts taken from
> sign-ups and brackets (for example, how many times an account signed up with that name); the other estimates who won a
> battle from voice measurements, and takes the real winner from the bracket. No message text goes into them, no language
> model is trained, and we can turn them off if you prefer.

**Why do you need the Message Content intent?**

> Organizers, players and other bots post the league's events as normal messages that are not addressed to our bot. We read:
> (1) tournament brackets and results, often posted by other bots, to record who competed, advanced and won, live; (2) event
> announcements, for the public calendar; (3) sign-ups, to know who takes part; (4) judges' verdicts and league tables; (5)
> links in promotion channels; (6) newcomers' questions and introductions in our main server; (7) answers to our writing
> games; (8) once a day, each partner server's general chat, for activity counts, stories on our website and reports of
> cheating or scams (server staff can turn this off); and (9) about once a day, the latest 25 messages of each non-staff text
> channel in partner servers, to find where brackets are posted; anything that isn't a bracket is discarded. Slash commands can't replace this: the content
> already exists in those channels, is written by people and bots we don't control, and is edited during the event. We never
> read direct messages, and we only DM the bot's owner and people who pressed a button asking for a reminder.

**Please provide links to screenshots and/or videos that demonstrate your use case** → captura 1 (parte 3)

## 3 · Las dos capturas (las saca Dlx con el teléfono)

No se pudieron preparar desde acá: la de Discord pide una cuenta adentro del servidor, y la página muestra nombres y caras.

1. **Message Content: la misma llave en los dos lados.** Dos capturas, una al lado de la otra o en el mismo álbum:
   - En Discord, la llave «19 CUP VALENCIA» de Dimensión del Freestyle:
     <https://discord.com/channels/1469009547971526659/1470097588635176960/1583948980763500565>. Que se vea el nombre del canal.
   - En la página, la misma: <https://underlegends.pages.dev/freestyle-rap/llave/825>. Baja hasta la llave.
2. **Server Members: `/verificar` y `/card` tuyos** en Discord Rap Español: que se vea que el bot sabe tu rol Miembro y tu país.

Son nombres de rapero, que ya son públicos. Que no salga el chat de otra gente ni un correo: recorta.

**Dónde subirlas:** a Google Drive, con **Share → General access → Anyone with the link**. No uses el link de una imagen
mandada por Discord: vence. Antes de pegarlos, ábrelos en una ventana de incógnito. Un video corto de la pantalla (30
segundos) sirve igual o mejor: Discord dice que «are especially valuable».

## 4 · De dónde sale cada respuesta (para la revisión del año que viene)

| Qué | Dónde está |
|---|---|
| Anuncios e inscripciones | `bot/anuncios.py:1438`, `bot/avisos.js:13223` y `:14606`; se guardan en `datos/anuncios.json` (4.000: `anuncios.py:1657`) y 3 días en el objeto (`avisos.js:278`) |
| Llaves, en vivo y en el ciclo | `bot/avisos.js:13489`, `bot/escuchar.py:6390`; `datos/llaves_t1.json` |
| La búsqueda de canales de llaves: los últimos 25 mensajes de cada canal de texto que no es de staff, cada 20 horas | `bot/escuchar.py:4836` (`barrer()`) y `:4311` (`_canales()`) |
| Votaciones y resultados, con cada versión | `bot/avisos.js:14552` y `:14566` |
| Ligas, promociones, retos escritos, dinámicas | `bot/ligas.py:2636`, `bot/promos.py:362`, `bot/writing.py:541`, `bot/dinamicas.js:233` |
| El chat general, una vez por día | `bot/chats.py:841`; números 40 días en `datos/chats_dia.json`, frases y archivo en KV (`chats.py:675`), para el staff 30 días (`avisos.js`, `chatsCiclo()`) |
| Contar mensajes para los drops, sin texto | `grabador/drops_chat.js:64` |
| Los nuevos de DRA y «preséntate» | `grabador/recibidor.js:1`, `bot/recibidor.js:288`, `grabador/presentate.js:1` |
| La lista de miembros | `bot/verificados.py:124`, `bot/fotos.py:169`, `herramientas/servidores_de.py:200`, `sheet/pais_por_rol.py:179`, `bot/mes_otros.py:619`, `bot/roles_elo.py:97` |
| La voz: cuándo entra, el 🔴, la entrega | `grabador/index.js:14` (la regla), `:30` (no avisa con un mensaje), `:486` y `:796`; cuánto se oye en la página, `bot/grabados.js:54` |
| Groq | `bot/decidir_ia.py:838` y, en el motor, `ia.py` (sólo texto) |
| La IA de Cloudflare | `bot/avisos.js:4707` (afiches) y `:6389` (imágenes que sube la gente), `bot/recibidor.js:291` |
| Los dos programas que aprenden | `bot/decidir_aprende.py`, `bot/ulaya_aprende.py` |
| Borrar lo de alguien | `bot/worker.js:3867`, `bot/avisos.js:17441`, `bot/olvidar.py` |
| Los recordatorios por privado | `bot/recordatorios.js`, vigilado por `herramientas/sin_dm.py` |

Las reglas de Discord que se leyeron el 19/12/2026: [Developer Policy](https://support-dev.discord.com/hc/en-us/articles/8563934450327-Discord-Developer-Policy),
[Developer Terms](https://support-dev.discord.com/hc/en-us/articles/8562894815383-Discord-Developer-Terms-of-Service),
[la guía de la revisión](https://docs.discord.com/developers/gateway/getting-started-with-privileged-intent-review) y
[cuándo no hace falta el permiso](https://docs.discord.com/developers/gateway/you-might-not-need-a-privileged-intent).
