/**
 * underlegends.pages.dev — el hub de la Liga Global.
 *
 * 🔴 LA PAGINA ES ESTATICA Y LOS DATOS VIENEN POR UNA SOLA RUTA. Ese
 * reparto es todo el diseño: Cloudflare Pages sirve estáticos **gratis e
 * ilimitados**, así que el HTML, el CSS, el JS y las imágenes no tocan
 * el presupuesto del Worker. Lo único que pasa por él es `/api/lobby`,
 * un json de ~13 KB que `bot/subir_web.py` deja masticado en KV una vez
 * por ciclo.
 *
 * ⚠️ POR ESO LA PAGINA PUEDE CRECER SIN COSTAR NADA. El límite que manda
 * en el proyecto son **10 ms de CPU por request** del Worker, y buscar,
 * filtrar, ordenar y mostrar cartas pasó a ser trabajo del navegador de
 * quien mira. Ordenar 200 filas ahí es gratis; hacerlo en el Worker sale
 * del presupuesto de todos.
 *
 * ⚠️ Y NO TIENE UNA COPIA DE NADA. Los datos salen de la misma clave que
 * lee el Worker del bot. Tener el payload en dos lados es la forma que
 * este repo ya documenta cinco veces —el rango en cinco sitios, el
 * fallback de `escudo()` escrito tres— y que siempre termina igual: uno
 * se queda viejo y nadie se entera porque los dos contestan 200.
 *
 * ⚠️ SOLO SE DEJA PASAR LA RUTA DE LECTURA, y eso no es paranoia: `/` del
 * Worker es el endpoint de interacciones de Discord. Si este proxy
 * reenviara cualquier cosa habría DOS URLs por las que llegan POST
 * firmados, y una de ellas sin que Discord lo sepa.
 *
 * 🔔 LA EXCEPCION SON LOS AVISOS DE EVENTOS (24/09/2026): cinco rutas
 * nombradas una por una —ver `AVISOS`— que el Worker atiende en
 * `/avisos/*` antes de mirar si algo es de Discord.
 *
 * ⚠️ UN PROYECTO DE PAGES NO SE RENOMBRA: el nombre ES el subdominio.
 * Éste nació como `liga-global` y pasó a `underlegends` creando el
 * proyecto nuevo. El viejo **no se borró**: quedaría un link muerto por
 * nada, así que sirve un 301 hacia acá (ver `bot/paginas_viejas/`).
 */
const ORIGEN = 'https://liga-global-bot.liga-global-ul.workers.dev';

// 🔌 CÓMO SE LLEGA AL WORKER DEL BOT (27/12/2026). Por su dirección pública, cada pedido que no sale del borde cuenta DOS
// veces en el cupo del día (éste y el del Worker). Con el enlace directo de Cloudflare (service binding `BOT`, se agrega en
// el panel del proyecto de Pages) es el mismo pedido y cuenta una sola. Sin el enlace, o si falla antes de contestar un GET,
// va por la dirección de siempre: agregarlo o sacarlo no cambia nada de lo que se ve.
// ⚠️ Un POST que falló no se repite: pudo haber llegado
let BOT = null;
async function alBot(u, init) {
  if (!BOT) return fetch(u, init);
  if (init && init.method && init.method !== 'GET') return BOT.fetch(new Request(u, init));
  try { return await BOT.fetch(new Request(u, init)); } catch (e) { return fetch(u, init); }
}

// 🔔 LAS RUTAS DE LOS AVISOS, UNA POR UNA Y CON SU METODO. Son las únicas
// que pasan escritura, y la regla de arriba sigue en pie: ninguna de estas
// llega al `POST /` del Worker —las interacciones de Discord—, porque el
// Worker las atiende en `/avisos/*` antes de mirar nada más. Y se nombran
// enteras en vez de reenviar un prefijo: un prefijo deja pasar la ruta que
// alguien agregue mañana sin pensar en esto.
const AVISOS = {
  '/api/avisos/clave': 'GET',
  '/api/avisos/estado': 'GET',
  '/api/avisos/alta': 'POST',
  '/api/avisos/baja': 'POST',
  '/api/avisos/probar': 'POST',
  // sólo le llega a quien eligió el servidor de prueba: ver `SV_PRUEBA`
  '/api/avisos/simular': 'POST',
  // 🔑 los avisos de cada uno (25/09/2026): ver `vincular()` en bot/avisos.js
  '/api/avisos/vincular': 'POST',
  '/api/avisos/desvincular': 'POST',
  // 🐉 el Tesoro del Dragón por la app instalada y la campana (20/11/2026): ver `appTesoro()` en bot/avisos.js
  '/api/avisos/app-tesoro': 'POST',
  // 🔑 las llaves que se están jugando (27/09/2026): ver `llaves()` en bot/avisos.js
  '/api/avisos/vivo': 'GET',
  // 🔑 las encuestas (27/09/2026): cuántos votos lleva cada una, y votar. Ver
  // `validarVoto()` en bot/avisos.js: quién vota lo dice Discord, no la página
  '/api/avisos/encuestas': 'GET',
  '/api/avisos/votar': 'POST',
  // ⚔️ las batallas libres, de verdad (12/11/2026): ver `libreCrear()` en bot/avisos.js
  '/api/avisos/libres': 'POST', '/api/avisos/libre-crear': 'POST', '/api/avisos/libre-resultado': 'POST', '/api/avisos/libre-cancelar': 'POST',
  // 🗳️ «¿quién gana la liga?» (14/10/2026): cuántos votos lleva cada uno, y votar. Ver `validarVotoLiga()` en
  // bot/avisos.js: quién vota lo dice la sesión; qué liga y entre quiénes, el ciclo
  '/api/avisos/ligas-votos': 'GET',
  '/api/avisos/liga-votar': 'POST',
  // un error en una llave (28/09/2026): con la sesión, como el voto
  '/api/avisos/reportar': 'POST',
  // 🏷️ tu «#N» en el apodo, servidor por servidor, desde tu perfil (21/10/2026): ver `numeralPagina()` en bot/worker.js
  '/api/avisos/numeral': 'POST',
  // 🏷️ tu apodo (los seis estilos), desde tu perfil (18/11/2026): ver `apodoPagina()` en bot/worker.js
  '/api/avisos/apodo': 'POST',
  // 🔑 el precio por cabeza (28/09/2026): cuánto vale cada cabeza, poner un
  // precio y ver tu billetera. Ver `validarPrecio()` en bot/avisos.js
  '/api/avisos/precios': 'GET',
  '/api/avisos/precio': 'POST',
  '/api/avisos/billetera': 'POST',
  // 🔑 seguir raperos (28/09/2026): seguir, a quién seguís y cuántos siguen a
  // cada uno. Ver `seguir()` en bot/avisos.js: quién sigue lo dice Discord
  '/api/avisos/seguir': 'POST',
  '/api/avisos/sigo': 'POST',
  '/api/avisos/ui': 'POST',
  '/api/avisos/seguidores': 'GET',
  // 🫂 gente de la Liga en tus mismos servidores (21/11/2026). Ver `misServidores()` en bot/avisos.js
  '/api/avisos/mis-servidores': 'POST',
  // 🔑 «tu servidor» (28/09/2026): elegirlo, y cuál eligió cada perfil.
  // Ver `miServidor()` en bot/avisos.js
  '/api/avisos/mi-servidor': 'POST',
  '/api/avisos/servidores': 'GET',
  // 👥 las crews (19/10/2026, bot/crews.js): todas, una acción, la tuya, y lo del dueño. Quién actúa lo dice Discord
  '/api/avisos/crews': 'GET',
  '/api/avisos/crew': 'POST',
  '/api/avisos/crew-mia': 'POST',
  // 🛍️ la Tienda (17/11/2026, bot/tienda.js): lo tuyo y una acción. El catálogo no pasa por acá (clave del ciclo)
  '/api/avisos/tienda': 'POST',
  '/api/avisos/tienda-accion': 'POST',
  '/api/avisos/tienda-arte': 'POST',
  // 👀 el arte liviano, para dibujar en toda la página lo que cada uno tiene puesto (tanda 3): público y guardado en el borde
  '/api/avisos/tienda-uso': 'GET',
  '/api/avisos/dueno/crew': 'POST',
  // 🙈 «ocultar mi foto» (02/10/2026): en Mi cuenta → Privacidad. Ver `miFoto()` en bot/avisos.js
  '/api/avisos/mi-foto': 'POST',
  '/api/avisos/mis-batallas': 'POST',
  // 👏 felicitar un logro de Publicaciones, y cuántos lleva cada uno (02/10/2026). Ver `validarAplauso()` en
  // bot/avisos.js: quién felicita lo dice Discord; qué publicación, el muro
  '/api/avisos/felicitar': 'POST',
  // 💬 los comentarios de Publicaciones (12/11/2026): escribir, leer, borrar el tuyo, y quién deja usar su cara. Ver
  // `validarComentario()` y `comentar()` en bot/avisos.js
  '/api/avisos/comentar': 'POST',
  '/api/avisos/comentarios': 'GET',
  '/api/avisos/comentario-borrar': 'POST',
  '/api/avisos/comentario-reportar': 'POST',
  // 🗳️ «¿Quién gana la final?» en Publicaciones (12/11/2026): los votos abiertos y votar. Ver `qgFinales()`
  '/api/avisos/qg-finales': 'GET',
  '/api/avisos/qg-votar-web': 'POST',
  '/api/avisos/cm-mio': 'POST',
  '/api/avisos/muro-mio': 'POST',
  '/api/avisos/dueno/cm-permiso': 'POST',
  '/api/avisos/dueno/cm-permisos': 'POST',
  // 🐉 los Dragón Drops (12/11/2026): los tuyos y la barra del día, y abrir uno. Ver `dropsDe()` y `dropAbrir()` en bot/avisos.js
  '/api/avisos/drops': 'POST',
  '/api/avisos/drop-abrir': 'POST',
  // 🐉 el drop del día del Pase (15/11/2026). Ver `paseDiaAbrir()` en bot/avisos.js
  '/api/avisos/pase-dia': 'POST',
  // ☁️ cobrar el CIELO del Pase (29/11/2026). Ver `paseCieloCobrar()` en bot/avisos.js
  '/api/avisos/pase-cielo': 'POST',
  // 🐣 las misiones para nuevos y las redes que seguiste (13/11/2026). Ver `nuevoDe()` en bot/avisos.js
  '/api/avisos/nuevo': 'POST',
  // 🎁 los referidos (17/11/2026): tu link, a quién trajiste y llegar por uno. Ver `refMio()` en bot/avisos.js
  '/api/avisos/ref': 'POST',
  // 📖 las historias que viste, en tu cuenta (18/10/2026)
  '/api/avisos/historias': 'POST',
  '/api/avisos/panel-socio': 'POST',
  '/api/avisos/socio-ajustes': 'POST',
  '/api/avisos/socio-final': 'POST',
  '/api/avisos/socio-equipo': 'POST',
  '/api/avisos/socio-repre': 'POST',
  // 🛡️ el staff de cada servidor (16/11/2026): sus roles, sus llaves y sus ligas
  '/api/avisos/socio-roles': 'POST',
  '/api/avisos/mods': 'POST',
  '/api/avisos/socio-llave': 'POST',
  '/api/avisos/socio-liga': 'POST',
  '/api/avisos/socio-staff': 'POST',
  '/api/avisos/socio-pagina': 'POST',
  // 🤖 el perfil del bot en ese servidor (23/11/2026): `socioPerfil()` de bot/avisos.js; con la foto, grande
  '/api/avisos/socio-perfil': 'POST',
  '/api/avisos/dueno-socios': 'POST',
  '/api/avisos/promo-vio': 'POST',
  '/api/avisos/promo-extender': 'POST',
  '/api/avisos/dueno-logs': 'POST',
  // ⚖️ cómo le va a El Jurado en vivo, con los comentarios (privados): `panel()` de bot/jurado.js (13/12/2026)
  '/api/avisos/dueno-jurado': 'POST',
  // 🧠 la IA de ULAYA (22/12/2026, bot/ulaya_ia.js): lo que la Guía no contesta, y su panel (sólo Dlx)
  '/api/avisos/ulaya': 'POST',
  '/api/avisos/dueno-ulaya': 'POST',
  '/api/avisos/pedido': 'POST',
  '/api/avisos/liga-seguir': 'POST',
  '/api/avisos/mis-ligas': 'POST',
  '/api/avisos/mis-pedidos': 'POST',
  '/api/avisos/dueno-pedido': 'POST',
  '/api/avisos/aplausos': 'GET',
  // 🎬 LOS REELS (24/11/2026): «¿quién ganó?» con tu cuenta y cuántos votos lleva cada video (el reparto, sólo con 20), y
  // cuánto se mira cada uno, sin nada de nadie. Ver `reelsVoto()` y `reelsVistos()` en bot/avisos.js
  '/api/avisos/reels-voto': 'POST', '/api/avisos/reels-votos': 'GET',
  '/api/avisos/reels-vistos': 'POST', '/api/avisos/reels-stats': 'GET',
  // 🌆 qué fondo de VS usa cada servidor (25/11/2026): el que subió o eligió en su panel, para el escenario de la batalla
  '/api/avisos/vs-fondos': 'GET',
  // 🔔 el panel de la campana (02/10/2026): lo que se te avisó, con tu sesión. Ver `bandeja()` en bot/avisos.js
  '/api/avisos/bandeja': 'POST',
  // 🔥 la racha diaria y los niveles (04/10/2026): la tuya con tu sesión, y la de cada perfil. Ver `rachaDe()` y
  // `niveles()` en bot/avisos.js
  '/api/avisos/racha': 'POST',
  // 🎁 el premio de la semana (13/10/2026)
  '/api/avisos/semanal': 'POST',
  '/api/avisos/niveles': 'GET',
  // 🎟️ el Pase de rapero (05/10/2026): el tuyo y «miré una llave en vivo» con tu sesión, y el de cada perfil. Ver
  // `paseDe()`, `paseVivo()` y `pases()` en bot/avisos.js. ⚠️ `pase-ciclo` NO va acá: es sólo del ciclo, con su clave
  '/api/avisos/pase': 'POST',
  '/api/avisos/pase-vivo': 'POST',
  // 🎟️ (25/10/2026) tus avisos del Pase, tu color premium, el sorteo del premium y entrar a él
  '/api/avisos/pase-avisos': 'POST',
  '/api/avisos/pase-color': 'POST',
  '/api/avisos/sorteo': 'POST',
  '/api/avisos/sorteo-entrar': 'POST',
  // 🖼️ tus marcos de carta y elegir cuál llevar (25/10/2026)
  '/api/avisos/marcos': 'POST',
  '/api/avisos/marco-elige': 'POST',
  '/api/avisos/carta-principal': 'POST', '/api/avisos/cierre-elige': 'POST', '/api/avisos/dueno/cierre': 'POST',
  // 👤 la tanda 2 del perfil (27/10/2026): tu frase y tus emblemas, lo público de un perfil y quitar una frase reportada
  '/api/avisos/perfil-mio': 'POST', '/api/avisos/perfil-extra': 'POST', '/api/avisos/dueno/frase': 'POST',
  // 🏷️ tus TAGs y elegir cuál lleva cada carta (25/10/2026)
  '/api/avisos/tags-mios': 'POST',
  '/api/avisos/tag-elige': 'POST',
  // 🎭 tu estilo de juego y elegirlo (16/11/2026)
  '/api/avisos/juego-mio': 'POST',
  '/api/avisos/juego-elige': 'POST',
  // 👗 tus looks guardados del Inventario: verlos, guardar uno y borrarlo (17/11/2026)
  '/api/avisos/looks': 'POST',
  '/api/avisos/look-guardar': 'POST',
  '/api/avisos/look-borrar': 'POST',
  // 🏆 tus Pases premium de campeón de liga y usar uno (15/11/2026)
  '/api/avisos/vales': 'POST',
  '/api/avisos/vale-usar': 'POST',
  // 🎁 la prueba del Pase Premium (28/11/2026): ver si puedes y reclamarla. Ver bot/premium_regalos.js
  '/api/avisos/premium-prueba': 'POST',
  '/api/avisos/pases': 'GET',
  // 📊 una visita sin cuenta, una vez por día y por navegador (04/10/2026): ver `visita()` en bot/avisos.js
  '/api/avisos/visita': 'POST',
  // 👀 «estoy en la página», de cada pestaña, y lo que ve Dlx de eso (23/11/2026): ver `aqui()` en bot/avisos.js
  '/api/avisos/aqui': 'POST', '/api/avisos/dueno-ahora': 'POST',
  // 👣 qué lleva a qué y el camino de una persona, sólo para Dlx (25/12/2026)
  '/api/avisos/dueno-pasos': 'POST',
  // 🔗 la invitación a un servidor donde está el bot, sólo para Dlx (26/12/2026)
  '/api/avisos/dueno-invita': 'POST',
  // 🏠 anotarte al evento de nuevos o al de regreso, con tu sesión (26/12/2026). Ver bot/lobby_eventos.js
  '/api/avisos/lobby-evento': 'POST',
  // 🧭 el tutorial (12/10/2026): qué vio un navegador, sin nada de nadie. Ver `tutorial()` en bot/avisos.js
  '/api/avisos/tutorial': 'POST',
  // 📊 qué secciones se abren (12/10/2026): una por navegador y por día. Ver `seccion()` en bot/avisos.js
  '/api/avisos/seccion': 'POST',
  // 👆 qué se toca en toda la página (16/10/2026), de a tandas. Ver `clics()` en bot/avisos.js
  '/api/avisos/clics': 'POST',
  // 🐞 un error de la página, para el Dashboard (19/10/2026, web/src/errores.js): nunca de quién
  '/api/avisos/error': 'POST',
  // 🔒 el Dashboard del dueño: el Worker comprueba que es Dlx (ver `/avisos/dueno` en bot/avisos.js)
  '/api/avisos/dueno': 'POST',
  // ⚙️ un ajuste del Dashboard (sólo Dlx)
  '/api/avisos/dueno/ajuste': 'POST',
  // ▶️ correr el ciclo ahora, desde el Dashboard (sólo Dlx)
  '/api/avisos/dueno/ciclo': 'POST',
  // 🎬 tus batallas en video (12/10/2026): pedir, ver y quitar las tuyas, reportar la de otro, y aprobar lo raro (sólo
  // Dlx). Ver `misVideos()` en bot/avisos.js. ⚠️ `videos-ciclo` y `videos-estados` NO van acá: son del ciclo
  '/api/avisos/mis-videos': 'POST',
  '/api/avisos/video-reportar': 'POST',
  '/api/avisos/dueno/video': 'POST',
  // 📣 qué hacer con un reporte de una llave (13/10/2026, sólo Dlx). ⚠️ `reportes-estados` NO va acá: es del ciclo
  '/api/avisos/dueno/reporte': 'POST',
  // 👀 quién está mirando qué caso de Pendientes (25/10/2026)
  '/api/avisos/dueno/viendo': 'POST',
  '/api/avisos/dueno/caso': 'POST',
  // 🔁 avisarle a alguien de la lista de primerizos que vuelva (25/10/2026). ⚠️ `primerizos-ciclo` NO va acá: es del ciclo
  '/api/avisos/dueno/vuelve': 'POST',
  // 🧊 «Ya le escribí» a quien se frenó (26/12/2026). ⚠️ `frenado-ciclo` NO va acá: es del ciclo
  '/api/avisos/dueno/frenado': 'POST',
  // 🎙️ «Listo» en un evento sin grabar (26/12/2026). ⚠️ `sin-grabar-ciclo` NO va acá: es del ciclo y del grabador
  '/api/avisos/dueno/sin-grabar': 'POST',
  // 🔎 los probadores de la página (26/12/2026): lo de cada uno con su sesión, y el área del Dashboard. Ver bot/probadores.js
  '/api/avisos/muro-voto': 'POST',
  '/api/avisos/probador': 'POST', '/api/avisos/dueno/probadores': 'POST',
  // 🎟️ el sorteo del premium para el Dashboard (12/11/2026): quién entró, los anteriores y volver a sortear
  '/api/avisos/dueno/sorteo': 'POST',
  // 🗂️ la ficha de una persona para el staff y sus notas (25/10/2026)
  '/api/avisos/dueno/ficha': 'POST', '/api/avisos/dueno/cuenta-dc': 'POST', '/api/avisos/dueno/nota': 'POST',
  // ✅ contestar ✅ Decidir desde el Dashboard (13/10/2026, sólo Dlx). ⚠️ `decidir-ciclo` y `decidir-estados` NO van acá
  '/api/avisos/dueno/decidir': 'POST',
  // ✋ «A mano» desde el Dashboard (01/12/2026, sólo el owner). ⚠️ `a-mano-ciclo` y `a-mano-estados` NO van acá: son del ciclo
  '/api/avisos/dueno/a-mano': 'POST',
  // 🚀 lanzar un video a las redes (26/12/2026, Dlx y los admins). `lanzar-ciclo` no va acá: es del motor
  '/api/avisos/dueno/lanzar': 'POST', '/api/avisos/dueno/lanzar-parte': 'POST',
  // 📈 los números de las redes (26/12/2026, Dlx y los admins). `redes-ciclo` no va acá: es del motor
  '/api/avisos/dueno/redes': 'POST', '/api/avisos/dueno/uso': 'POST',
  // 📺 la clave de Instagram/TikTok del directo de hoy (01/12/2026, sólo el owner). ⚠️ `directo-ciclo` NO va acá: es del grabador
  '/api/avisos/dueno/directo': 'POST', '/api/avisos/dueno/mando': 'POST',
  // 🏷️ los roles de cada perfil (cualquiera) y ponerlos (sólo Dlx), 13/10/2026. ⚠️ `roles-estados` NO va acá
  '/api/avisos/roles': 'GET',
  '/api/avisos/dueno/rol': 'POST', '/api/avisos/dueno/permisos': 'POST', '/api/avisos/dueno/llave-cuenta': 'POST', '/api/avisos/dueno/vs-fondo': 'POST',
  // 🖼️ tu fondo (13/10/2026): subirlo y verlo (con tu sesión), los aprobados (cualquiera) y revisarlos (sólo Dlx)
  '/api/avisos/mi-historia': 'POST', '/api/avisos/fondo': 'POST', '/api/avisos/mi-fondo': 'POST', '/api/avisos/fondos': 'GET', '/api/avisos/dueno/fondo': 'POST',
  // 📸 tu foto de tarjeta (13/10/2026): subirla y verla (con tu sesión) y revisarla (quien puede)
  '/api/avisos/foto-carta': 'POST', '/api/avisos/mi-foto-carta': 'POST', '/api/avisos/dueno/foto-carta': 'POST',
  // 📣 seguir a un organizador (12/10/2026): con tu sesión. Ver `seguirOrg()` en bot/avisos.js
  '/api/avisos/seguir-org': 'POST',
  // 🏟️ seguir a un servidor y ⭐ calificar el evento que jugaste (20/11/2026): con tu sesión. Ver `seguirSv()` y `calificar()`
  '/api/avisos/seguir-sv': 'POST', '/api/avisos/calificar': 'POST',
  // 🏛️ el consejo de socios, desde el Dashboard (20/11/2026). Ver `consejoDueno()`
  '/api/avisos/dueno/consejo': 'POST',
};

// 🔑 «MI CUENTA»: el login y lo que se hace con ese permiso, nombradas una por
// una igual que los avisos. POST, JSON chico, nunca en caché.
//
// 🔴 EL 25/09/2026 NACIERON `/cuenta/redes` Y `/cuenta/foto` EN EL WORKER Y NO
// ACÁ, y lo mismo `vincular` en los avisos: la página recibía su propio HTML
// en vez de la respuesta y decía «No pude leer tus redes» (Dlx, con captura).
// Las pruebas llamaban al Worker directo y daban verde. Ahora
// `bot/probar_local.mjs` saca de app.js y campana.js cada `/api/…` que la
// página pide y prueba que este proxy lo deje pasar.
const CUENTA = {
  '/api/cuenta': '/cuenta',
  '/api/cuenta/redes': '/cuenta/redes',
  '/api/cuenta/foto': '/cuenta/foto',
  // 🔑 «Salir» cierra la sesión (28/09/2026)
  '/api/cuenta/salir': '/cuenta/salir',
  // 🔑 verificarse desde la página, entrando a DRA (01/10/2026)
  '/api/cuenta/verificar': '/cuenta/verificar',
  // 🔗 los roles vinculados de Discord (19/10/2026, `bot/paginas/vincular/`)
  '/api/cuenta/rol': '/cuenta/rol',
  // 👀 a quién mira como propio quien no está verificado, para marcarle su lugar en el Ranking (13/11/2026)
  '/api/cuenta/mira': '/cuenta/mira',
  // 🤝 unirte a los Tier 1 que elegiste, con tu permiso (13/11/2026)
  '/api/cuenta/unirse': '/cuenta/unirse',
};

// 🔑 LA SESIÓN (28/09/2026): entrar con Discord una vez. La cookie `lg_ses`
// —HttpOnly: el JS de la página no la ve— viaja al Worker como `x-lg-ses`,
// y el `Set-Cookie` del Worker vuelve tal cual. Ver `sesionNueva()` en
// bot/avisos.js. Sólo en los POST: lo que se lee (GET) es público y se cachea.
// 🛡️ lo que va en toda respuesta de la API (04/10/2026): que el navegador no adivine otro tipo que el que dice. Las
// cabeceras de la página (los archivos) están en `_headers`
const SEGURO = { 'x-content-type-options': 'nosniff' };

// ⚡ EL BORDE, DE VERDAD (09/11/2026). Todo lo público se pedía con `cf: { cacheTtl, cacheEverything }` y NO SE GUARDABA:
// un subpedido a un Worker de workers.dev no pasa por el caché. Medido ese día: `/api/avisos/estado` pedido dos veces con
// 25 s de diferencia, en la misma ciudad (IAD) y con 30 s de caché, salió armado dos veces por el objeto (`medidas.t`
// distinto). O sea que cada pestaña abierta llegaba al Worker y al objeto en cada vuelta, y el objeto —que se duerme a
// los 10 s— lo armaba de cero. Acá se guarda con la API de caché, que en Pages sí anda (también en *.pages.dev).
// · la clave es una ruta que nadie pide (`/__borde/…`), así el caché nunca contesta solo un pedido de la página
// · lo que ve el navegador es lo de antes, igual (`cab`): el tiempo largo es sólo del borde
// · `fresco`: no lee lo guardado y lo reemplaza (`?r=` de `refrescarPases()`, después de elegir un marco)
// · se guarda sólo un 200: un error del objeto no se repite durante `ttl`
// · es por ciudad de Cloudflare: cada una arma su copia una vez cada `ttl`
// 🛡️ `?r=` SÓLO DONDE LA PÁGINA LO USA, Y NO EN RÁFAGA (21/11/2026, la revisión de seguridad de ese día). Cualquier GET
// con `?r=` saltaba el borde, así que un script con `?r=` en `/api/avisos/comentarios` o `/seguidores` llegaba al objeto
// en cada pedido —esas se arman leyendo miles de filas— y en minutos se comía las 5 millones de filas leídas del día:
// el objeto (sesiones, campana, Tienda) quedaba caído para todos hasta las 00:00 UTC. La página lo pide en tres lugares
// (crews.js, pase.js, puesto.js), cada uno después de una acción: más de uno por segundo por ruta, sale lo guardado
// (un segundo y no más: quien acaba de elegir un marco tiene que ver lo suyo)
const FRESCO_RUTAS = new Set(['/api/avisos/crews', '/api/avisos/pases', '/api/avisos/tienda-uso',
  // 📡 lo que cambia desde el Dashboard (30/12/2026, `web/src/al_dia.js`)
  '/api/avisos/vivo', '/api/avisos/fondos', '/api/avisos/vs-fondos', '/api/ahora', '/api/radio', '/api/redes-premio']);
const FRESCO_ULT = new Map();
function frescoPermitido(ruta) {
  if (!FRESCO_RUTAS.has(ruta)) return false;
  const ahora = Date.now();
  if (ahora - (FRESCO_ULT.get(ruta) || 0) < 1000) return false;
  FRESCO_ULT.set(ruta, ahora);
  return true;
}

// 🛟 LA ÚLTIMA COPIA BUENA (27/12/2026): con `buena`, cada 200 se guarda además un día, en otra clave que un error nunca
// pisa, y sale esa cuando lo que hay es un 5xx (o no hubo respuesta). Un tropiezo de KV dejaba a todos en «No pude cargar
// los datos» los 15 s que el borde guarda el error, aunque un minuto antes hubiera una copia buena. Va con `x-lg-vieja: 1`
// y `no-store`: el navegador vuelve a preguntar enseguida.
// ⚠️ SÓLO PARA LO PÚBLICO QUE HACE FALTA PARA ABRIR (`/api/lobby` y `BUENAS`). Nunca para algo con sesión, ni para lo que
// cambia al minuto (`/api/ahora`): ahí una copia de ayer sería mentira
const BUENA_S = 86400;
const BUENAS = new Set(['/api/perfiles', '/api/muro', '/api/caras']);
async function laBuena(url, cab) {
  try {
    const b = await caches.default.match(new Request(url.origin + '/__buena' + url.pathname, { method: 'GET' }));
    return b ? new Response(b.body, { status: 200, headers: { ...cab, 'cache-control': 'no-store', 'x-lg-vieja': '1' } }) : null;
  } catch (e) { return null; }
}

async function delBorde(ctx, url, ttl, pedir, cab, fresco, buena = false) {
  const clave = new Request(url.origin + '/__borde' + url.pathname, { method: 'GET' });
  if (!fresco) {
    try {
      const hay = await caches.default.match(clave);
      const b = hay && buena && hay.status >= 500 ? await laBuena(url, cab) : null;
      if (b) return b;
      if (hay) return new Response(hay.body, { status: hay.status, headers: hay.status === 200 ? cab : { ...cab, 'cache-control': 'no-store' } });
    } catch (e) { /* sin caché: se pide */ }
  }
  let r, cuerpo;
  try { r = await pedir(); cuerpo = await r.arrayBuffer(); } catch (e) {
    if (!buena) throw e;
    r = new Response(null, { status: 502 });
    cuerpo = '{"error":"red"}';
  }
  // 🔴 UN ERROR DEL WORKER TAMBIÉN SE GUARDA, 15 s (10/11/2026): en la caída del 09/11 cada pestaña siguió preguntando a
  // su ritmo y cada pregunta llegaba al Worker (los 100.000 pedidos del día son de todo: el bot de Discord también).
  // Así, mientras algo está caído, cada ciudad pregunta una vez cada 15 s por ruta; la página se queda con lo que tenía.
  // ⚠️ Sólo los 5xx: un 429 es el freno de UNA IP, y guardarlo se lo daría a todos los de esa ciudad
  const guardar = r.status === 200 ? ttl : r.status >= 500 ? Math.min(ttl, 15) : 0;
  if (guardar) {
    try {
      const guarda = caches.default.put(clave, new Response(cuerpo, { status: r.status,
        headers: { ...cab, 'cache-control': `public, max-age=${guardar}` } }));
      if (ctx && ctx.waitUntil) ctx.waitUntil(guarda.catch(() => {})); else await guarda.catch(() => {});
    } catch (e) { /* sin caché: sale igual */ }
  }
  if (buena && r.status === 200) {
    try {
      const guarda = caches.default.put(new Request(url.origin + '/__buena' + url.pathname, { method: 'GET' }),
        new Response(cuerpo, { status: 200, headers: { ...cab, 'cache-control': `public, max-age=${BUENA_S}` } }));
      if (ctx && ctx.waitUntil) ctx.waitUntil(guarda.catch(() => {})); else await guarda.catch(() => {});
    } catch (e) { /* sin caché: sale igual */ }
  }
  const b = buena && r.status >= 500 ? await laBuena(url, cab) : null;
  if (b) return b;
  return new Response(cuerpo, { status: r.status, headers: r.status === 200 ? cab : { ...cab, 'cache-control': 'no-store' } });
}

// 🔁 la sesión que el Worker acaba de alargar: la misma cookie, con su tiempo entero otra vez. ⚠️ Igual que
// `cookieSesion()` y `SESION_DIAS` de bot/avisos.js (Pages no los puede importar; lo vigila bot/probar_local.mjs)
const cookieDeNuevo = (ses) => `lg_ses=${ses}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${400 * 86400}`;

function sesion(req) {
  const m = /(?:^|;\s*)lg_ses=([A-Za-z0-9_-]{30,100})/.exec(req.headers.get('cookie') || '');
  return m ? m[1] : '';
}

// 📊 LA VISITA, UNA VEZ CADA 6 HORAS POR IP (revisión del 05/10/2026). Es lo único que cualquiera escribe sin entrar:
// sin tope, un script empujaba el contador y gastaba filas del objeto (techo: 100.000 escritas por día). Acá y no en el
// Worker porque el Worker ve la IP de este proxy, no la de quien visita. En la memoria de cada instancia: no es un
// candado, es un freno —la página ya avisa una vez por día y por navegador—
const VISITAS = new Map();
function visitaRepetida(req, que) {
  const ip = req.headers.get('cf-connecting-ip') || '';
  if (!ip) return false;
  const k = que ? ip + '|' + que : ip;
  const ahora = Date.now();
  if (VISITAS.size > 20000) VISITAS.clear();
  if (ahora - (VISITAS.get(k) || 0) < 6 * 3600000) return true;
  VISITAS.set(k, ahora);
  return false;
}

// 👀 «ESTOY EN LA PÁGINA», CON FRENO POR IP (23/11/2026). Cada pestaña avisa cada 4 minutos, así que 40 avisos en 10
// minutos son 16 pestañas abiertas desde la misma IP (una casa, un colegio): más que eso es un script que quiere inflar
// el número o gastar filas del objeto. Como el de la visita: en la memoria de cada instancia, un freno y no un candado
const AQUI_IP = new Map();
function aquiDeMas(req) {
  const ip = req.headers.get('cf-connecting-ip') || '';
  if (!ip) return false;
  const ahora = Date.now();
  if (AQUI_IP.size > 20000) AQUI_IP.clear();
  const x = AQUI_IP.get(ip);
  if (!x || ahora - x.t > 600000) { AQUI_IP.set(ip, { t: ahora, n: 1 }); return false; }
  x.n++;
  return x.n > 40;
}

// 👥 lo que cambia la lista pública de las crews: una acción de la gente y lo del dueño (ver el final de `avisos()`)
const CREW_ACCION = { '/api/avisos/crew': 1, '/api/avisos/dueno/crew': 1 };

// 🗃️ LO PÚBLICO QUE CASI NO CAMBIA, MÁS TIEMPO EN EL NAVEGADOR (27/12/2026): volver a abrir la página lo pedía de nuevo a los
// 20 s. ⚠️ Sólo lo que nadie espera ver cambiar después de tocar algo: los marcos (`/pases`), los fondos, las crews, los
// seguidores y los votos siguen en 20 s, y lo en vivo también
const EN_NAVEGADOR = { '/api/avisos/clave': 3600, '/api/avisos/vs-fondos': 600, '/api/avisos/reels-stats': 600, '/api/avisos/niveles': 120 };

// 🙈 LO QUE SIN CUENTA ES IGUAL PARA TODOS, POR EL BORDE (27/12/2026): la Tienda para mirar y el sorteo se piden por POST, así
// que cada visita sin cuenta los hacía armar de nuevo en el objeto. ⚠️ Sólo con el cuerpo EXACTO que manda la página: con
// un permiso adentro la respuesta es de alguien, y va como siempre. La Tienda `anon` contesta lo mismo aunque haya sesión
const ANONIMO = { '/api/avisos/tienda': { cuerpo: '{"anon":1}', sesion: true }, '/api/avisos/sorteo': { cuerpo: '{}', sesion: false } };
const ANONIMO_TTL = 60;

// 📦 LO QUE LA PÁGINA CUENTA DE SÍ MISMA, EN UN PEDIDO (27/12/2026, web/src/contar.js): la visita, la sección, «estoy en la
// página» y los toques salían en cuatro. Van juntos hasta el Worker, que los reparte (`juntoPagina()` de bot/worker.js).
// ⚠️ LISTA CERRADA, y ninguno contesta nada que la página espere: algo con respuesta no va acá. Los dos códigos de la
// pestaña (`lg:aqui` y `lg:paso`) viajan juntos pero al objeto llegan separados, y no se guarda que vinieron en el mismo
const JUNTO = { visita: 200, seccion: 200, aqui: 200, clics: 9000 };          // cuánto puede medir cada uno, como en bot/avisos.js
const JUNTO_MAX = 8;
async function junto(req, url) {
  if (req.method !== 'POST') return new Response('no', { status: 405 });
  const crudo = await req.text();
  if (crudo.length > 12000) return new Response('demasiado grande', { status: 413 });
  const cab = { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' };
  let d = null;
  try { d = JSON.parse(crudo); } catch (e) { d = null; }
  const ps = (d && Array.isArray(d.p) ? d.p : []).slice(0, JUNTO_MAX).filter((x) => Array.isArray(x) && Object.hasOwn(JUNTO, x[0])
    && x[1] && typeof x[1] === 'object' && !Array.isArray(x[1]) && JSON.stringify(x[1]).length <= JUNTO[x[0]]);
  if (!ps.length) return new Response('{"error":"faltan datos"}', { status: 400, headers: cab });
  // los mismos frenos que por separado (ver `avisos()`): lo que ya contó hoy desde esa IP no sigue
  const van = ps.filter(([que, x]) => (que === 'seccion' ? !visitaRepetida(req, 's:' + String(x.ev || '').slice(0, 20))
    : que === 'aqui' ? !aquiDeMas(req) : que === 'visita' ? !visitaRepetida(req, x.ya === 1 ? 'sem' : '') : true));
  if (!van.length) return new Response('{"ok":true}', { headers: cab });
  const headers = { accept: 'application/json', 'content-type': 'application/json', 'x-lg-ip': ipDe(req) };
  if (sesion(req)) headers['x-lg-ses'] = sesion(req);
  const r = await alBot(ORIGEN + '/avisos/junto', { method: 'POST', headers, body: JSON.stringify({ p: van }) });
  return new Response(r.body, { status: r.status, headers: cab });
}

async function avisos(req, url, ctx) {
  const metodo = AVISOS[url.pathname];
  if (req.method !== metodo) return new Response('no', { status: 405 });
  // 🧭 lo del tutorial, con el mismo freno que la visita pero por cosa: el navegador ya cuenta cada una una sola vez.
  // 📊 Y las secciones (12/10/2026), igual: el nombre de la sección es la «cosa»
  const secc = url.pathname === '/api/avisos/seccion';
  if (url.pathname === '/api/avisos/tutorial' || secc) {
    const crudo = await req.text();
    let ev = '';
    try { ev = crudo.length <= 200 ? String((JSON.parse(crudo) || {}).ev || '').slice(0, 20) : ''; } catch (e) { ev = ''; }
    // lo que no es de la lista lo rechaza el Worker (`TUTO_EV`); acá sólo se frena lo repetido
    if (ev && visitaRepetida(req, (secc ? 's:' : '') + ev)) {
      return new Response('{"ok":true}', { headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO,
        'cache-control': 'no-store' } });
    }
    const r = await alBot(ORIGEN + (secc ? '/avisos/seccion' : '/avisos/tutorial'), { method: 'POST', headers: { 'content-type': 'application/json',
      accept: 'application/json', 'x-lg-ip': ipDe(req) }, body: JSON.stringify({ ev }) });
    return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO,
      'cache-control': 'no-store' } });
  }
  // 📱 el aviso que SÓLO dice «primera de la semana» (`ya`, 23/11/2026: pasa con la página abierta desde antes de que esto
  // saliera) lleva su propio freno: con el de la visita, el mismo navegador que ya contó hoy no llegaba nunca
  if ((url.pathname === '/api/avisos/aqui' && aquiDeMas(req)) || (url.pathname === '/api/avisos/visita'
    && visitaRepetida(req, /"ya"\s*:\s*1/.test(await req.clone().text().catch(() => '')) ? 'sem' : ''))) {
    return new Response('{"ok":true}', { headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO,
      'cache-control': 'no-store' } });
  }
  const init = { method: metodo, headers: { accept: 'application/json', 'x-lg-ip': ipDe(req) } };
  // 🚀 una parte (6 MB) del video que alguien sube para lanzarlo (26/12/2026): son bytes, así que pasa de largo sin leerla acá. El
  // Worker mira quién es antes de recibirla, y el tope es el mismo que `PARTE` de bot/lanzar.js
  if (url.pathname === '/api/avisos/dueno/lanzar-parte') {
    const largo = Number(req.headers.get('content-length')) || 0;
    if (!largo || largo > 6 * 1048576) return new Response('demasiado grande', { status: 413 });
    if (sesion(req)) init.headers['x-lg-ses'] = sesion(req);
    init.headers['content-length'] = String(largo);
    init.headers['content-type'] = 'application/octet-stream';
    init.body = req.body;
    init.duplex = 'half';
    const p = new URLSearchParams({ id: String(url.searchParams.get('id') || '').slice(0, 40), n: String(url.searchParams.get('n') || '').slice(0, 4) });
    const r = await alBot(ORIGEN + '/avisos/dueno/lanzar-parte?' + p, init);
    return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' } });
  }
  let ttl = 0;
  if (metodo === 'POST') {
    const cuerpo = await req.text();
    // 🖼️ una imagen de fondo es más que 4 KB: sólo esa ruta, y con su propio tope (el Worker lo vuelve a medir). Y el
    // logo de una crew (19/10/2026): viaja en el mismo pedido que la crea
    const grande = url.pathname === '/api/avisos/fondo' || url.pathname === '/api/avisos/mi-historia' || url.pathname === '/api/avisos/foto-carta' || url.pathname === '/api/avisos/crew'
      || url.pathname === '/api/avisos/socio-pagina' || url.pathname === '/api/avisos/socio-perfil';
    // 🌆 el fondo del VS del Dashboard (11/11/2026): una foto de 1.600 px, más grande que las otras. Sin esto la página la
    // cortaba en 4 KB y «Subir» daba 413 siempre (la revisión del 11/11). El Worker la vuelve a medir (1,6 MB)
    const vsf = url.pathname === '/api/avisos/dueno/vs-fondo';
    // ⚙️ un ajuste del Dashboard (18/11/2026): 16 KB, el mismo tope que `/avisos/dueno/ajuste` en bot/avisos.js desde el
    // 25/10 —las promos a mano, los links quitados, los beneficios de todos los servidores—. Acá seguía en 4 KB, así que
    // ese arreglo nunca llegó a la página: pasado eso, «⚠️ No se pudo: 413.». ⚠️ Si se mueve uno, se mueve el otro
    const aj = url.pathname === '/api/avisos/dueno/ajuste';
    const lz = url.pathname === '/api/avisos/dueno/lanzar';                // 🚀 los textos de seis redes: el mismo tope que bot/avisos.js
    if (cuerpo.length > (vsf ? 1700000 : grande ? 900000 : aj ? 16384 : lz ? 24000 : url.pathname === '/api/avisos/clics' ? 9000 : 4096)) return new Response('demasiado grande', { status: 413 });
    init.body = cuerpo;
    init.headers['content-type'] = 'application/json';
    const an = ANONIMO[url.pathname];
    if (an && cuerpo === an.cuerpo && (an.sesion || !sesion(req))) {
      return delBorde(ctx, url, ANONIMO_TTL, () => alBot(ORIGEN + url.pathname.slice('/api'.length), init),
        { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' }, false);
    }
    if (sesion(req)) init.headers['x-lg-ses'] = sesion(req);
  } else if (url.pathname.endsWith('/clave')) {
    // la clave pública no cambia: una hora en el borde
    ttl = 3600;
  } else if (url.pathname.endsWith('/vivo') || url.pathname.endsWith('/encuestas') || url.pathname.endsWith('/ligas-votos') ||
             url.pathname.endsWith('/precios') || url.pathname.endsWith('/aplausos') || url.pathname.endsWith('/comentarios') || url.pathname.endsWith('/qg-finales') ||
             url.pathname.endsWith('/estado') || url.pathname.endsWith('/avisos/crews')) {
    // ⚡ `/estado` también (revisión del 04/10/2026): la campana lo pide en cada visita, es público —cuántos,
    // cuándo, nunca quién— y cada pedido eran once lecturas de tablas enteras en el objeto que vigila
    // 👥 y las crews (18/11/2026): era el único GET público sin borde, así que cada visita al Inicio, al Perfil, a la Tienda
    // o al Ranking despertaba al objeto (`crewsPublico()` y la basura de las crews), aunque web/src/crews.js decía que «el
    // borde la guarda 20 s». Quien acaba de actuar no espera: ver `CREW_ACCION` abajo
    // ⚠️ 30 s EN EL BORDE: la página pregunta cada minuto y el vigía escribe
    // cada minuto; con esto, mucha gente mirando son pocos pedidos al Worker.
    // Los votos, igual: quien vota recibe su cuenta en la respuesta del voto
    ttl = 30;
  } else if (url.pathname === '/api/avisos/reels-votos') {
    // 🎬 los votos de un reel (24/11/2026): como los de las encuestas, 30 s; quien vota recibe su cuenta en la respuesta
    ttl = 30;
  } else if (url.pathname === '/api/avisos/vs-fondos') {
    // 🌆 el fondo de VS de cada servidor (25/11/2026): cambia cuando un socio elige otro en su panel; 10 minutos alcanza
    ttl = 600;
  } else if (url.pathname === '/api/avisos/reels-stats') {
    // 🎬 cuánto se mira cada reel, sumado de 7 días (24/11/2026): el objeto lo arma cada 10 minutos, y el borde igual
    ttl = 600;
  } else if (url.pathname.endsWith('/tienda-uso')) {
    // 🛍️ el arte de lo que se pone (~100 KB, el mismo para todos): cambia cuando se sube arte nuevo. La página lo guarda
    // por versión y pide `?r=` sólo si el borde le dio una vieja
    ttl = 600;
  } else if (url.pathname.endsWith('/seguidores') || url.pathname.endsWith('/servidores')) {
    // cuántos siguen a cada uno: se mira al abrir un perfil, y un minuto
    // de atraso no le cambia nada a nadie
    ttl = 60;
  } else if (url.pathname.endsWith('/pases') || url.pathname.endsWith('/niveles') || url.pathname.endsWith('/avisos/roles')
    || url.pathname.endsWith('/avisos/fondos')) {
    // 🎟️ el nivel del Pase y el de la racha de cada perfil (revisión del 05/10/2026): los pide CADA Inicio y CADA
    // perfil, y en el objeto son tablas enteras —el Pase, una persona por persona—. Con la Liga creciendo eran
    // millones de filas leídas por día (techo: 5 millones). Cinco minutos en el borde: un nivel nuevo se ve un rato
    // después, y el de cada uno, en su Pase, al instante (eso va con su sesión, no por acá)
    ttl = 300;
  }
  const cab = { 'content-type': 'application/json; charset=utf-8', ...SEGURO,
    'cache-control': metodo === 'GET' ? `public, max-age=${EN_NAVEGADOR[url.pathname] || 20}` : 'no-store' };
  // ⚡ por el borde de verdad (ver `delBorde()`); `?r=` es «lo de ahora»: después de elegir un marco (`refrescarPases()`)
  if (metodo === 'GET' && ttl) {
    // 🎬 LA ÚNICA GET CON UN DATO EN LA DIRECCIÓN (24/11/2026): el video de `/reels-votos?v=`. El resto de este proxy no
    // reenvía la `?…` y el borde guarda por la ruta, así que acá el video va validado al Worker y dentro de la clave del
    // borde (una copia por video, no la del primero para todos). Uno que no es un id de YouTube no se guarda: lo rechaza
    // el Worker (`rutaAvisos()`), sin borde
    if (url.pathname === '/api/avisos/reels-votos') {
      const v = url.searchParams.get('v') || '';
      if (!REEL_ID.test(v)) {
        const r = await alBot(ORIGEN + '/avisos/reels-votos', init);
        return new Response(r.body, { status: r.status, headers: { ...cab, 'cache-control': 'no-store' } });
      }
      return delBorde(ctx, new URL(url.origin + url.pathname + '/' + v), ttl, () => alBot(ORIGEN + '/avisos/reels-votos?v=' + v, init), cab, false);
    }
    return delBorde(ctx, url, ttl, () => alBot(ORIGEN + url.pathname.slice('/api'.length), init), cab,
      url.searchParams.has('r') && frescoPermitido(url.pathname));
  }
  const r = await alBot(ORIGEN + url.pathname.slice('/api'.length), init);
  // 👥 una crew que cambió (18/11/2026): se tira la copia de `/api/avisos/crews` del borde de esta ciudad antes de
  // contestar, así quien actuó ve la lista nueva al instante —la página la vuelve a pedir enseguida (`accionCrew()` de
  // web/src/crews.js)— y no hasta 30 s después. Los demás la ven con el borde, como el resto de lo público
  if (CREW_ACCION[url.pathname] && r.ok) {
    try { await caches.default.delete(new Request(url.origin + '/__borde/api/avisos/crews', { method: 'GET' })); } catch (e) { /* sin caché */ }
  }
  if (r.headers.get('x-lg-ses-nueva') === '1' && sesion(req)) cab['set-cookie'] = cookieDeNuevo(sesion(req));
  return new Response(r.body, { status: r.status, headers: cab });
}

// 🛡️ UN FRENO POR IP (Dlx, 14/10/2026: «Las dos», a «contra un DDoS que agote la cuota gratis»: este freno y, cuando
// haya, un dominio propio con la regla de Cloudflare). Medido ese día desde afuera: 60 pedidos seguidos a la API pasaban
// todos. ⚠️ LO QUE ARREGLA Y LO QUE NO: en el plan gratis un pedido que llega acá ya cuenta para los 100.000 del día
// aunque se lo rechace; lo que este freno corta es lo de atrás —el Worker, el objeto y KV—, así que una IP que inunda
// gasta la mitad y no toca los datos. Lo que frena ANTES de contar es la regla de Cloudflare de un dominio propio.
// ⚠️ Es por isolate (la memoria de esta copia del código en ese datacenter), no global: frena a una IP que manda
// muchísimos, no a un ataque desde miles de IPs (eso lo frena Cloudflare). El techo deja de sobra a una página normal
// (unos 10 pedidos al abrirla) y a muchos detrás de la misma IP (una escuela, un celular con CGNAT)
/** La IP para contar: IPv4 entera; IPv6 por su bloque /64, que es lo que tiene una casa o un celular (adentro de él
 * se cambia de dirección gratis, y contarlas sueltas dejaría pasar a quien las rota) */
const bloqueIP = (ip) => {
  const x = String(ip || '');
  if (x.indexOf(':') < 0) return x;
  const p = x.split(':');
  return p.slice(0, 4).join(':') + '::/64';
};
const LIMITE_IP = { max: 300, ventana: 60000, tope: 5000 };
const POR_IP = new Map();
/** ¿Esa IP ya pasó su techo en este minuto? Cuenta este pedido */
function demasiados(ip, ahora = Date.now()) {
  if (!ip) return false;
  let x = POR_IP.get(ip);
  if (!x || ahora - x.t0 >= LIMITE_IP.ventana) {
    x = { t0: ahora, n: 0 };
    POR_IP.set(ip, x);
    // la memoria se poda: un isolate vive horas
    if (POR_IP.size > LIMITE_IP.tope) {
      for (const [k, v] of POR_IP) if (ahora - v.t0 >= LIMITE_IP.ventana) POR_IP.delete(k);
      if (POR_IP.size > LIMITE_IP.tope) POR_IP.clear();
    }
  }
  x.n++;
  if (x.n === LIMITE_IP.max + 1) console.warn('[seguridad] freno por IP: más de ' + LIMITE_IP.max + ' pedidos en un minuto');
  return x.n > LIMITE_IP.max;
}
// 🛡️ la IP de quien mira, para el Worker (`x-lg-ip`): un subpedido le llega con la IP de Cloudflare, y sin esto su freno
// contaría a toda la página como una sola persona. Va en lo que no se cachea (lo que sí, casi no le llega)
const ipDe = (req) => req.headers.get('cf-connecting-ip') || '';
const muchos = () => new Response('{"error":"demasiados"}', { status: 429,
  headers: { 'content-type': 'application/json; charset=utf-8', 'retry-after': '60', 'cache-control': 'no-store',
    'x-content-type-options': 'nosniff' } });

// 🔗 LA VISTA PREVIA DE CADA PERFIL (Dlx, 13/10/2026: «quizás que el link de cada perfil tenga un fondo diferente? no sé
// qué tanto ocupe eso»). Al pegar `/freestyle-rap/r/<clave>` en Discord, WhatsApp o X, la vista previa trae su nombre,
// sus números y SU TARJETA de imagen, en vez del cartel de la Liga. ⚠️ SÓLO PARA LOS BOTS que arman la vista previa: a la
// gente le llega el index.html de siempre, sin pedir nada más. Ocupa poco: dos lecturas cacheadas (el lobby, y los
// perfiles sólo si no está entre los 200 de la tabla) por cada link pegado
// 🔎 Y LOS BUSCADORES Y LAS IA (21/11/2026, el plan de alcance; Dlx: «dale»). Googlebot y Bingbot ya estaban; faltaban
// la prueba en vivo de Search Console (`Google-InspectionTool`, que no dice «googlebot»), DuckDuckGo y los de las IA
// —ChatGPT, Claude, Perplexity—, que no corren JavaScript: sin esto leían «Cargando el ranking…» en cada página
const BOTS_VISTA = /discordbot|twitterbot|facebookexternalhit|facebot|whatsapp|telegrambot|slackbot|linkedinbot|embedly|skypeuripreview|redditbot|pinterest|vkshare|iframely|mastodon|bluesky|cardyb|googlebot|bingbot|applebot|google-inspectiontool|duckduckbot|gptbot|oai-searchbot|chatgpt-user|claudebot|claude-user|claude-searchbot|perplexitybot|perplexity-user/i;
const R2_CARTAS = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev';
const ORDEN_CARTA = ['temporada', 'servidor', 'competitivo', 'pais'];
const banderaDe = (cc) => (/^[a-z]{2}$/i.test(String(cc || ''))
  ? String.fromCodePoint(...[...String(cc).toUpperCase()].map((c) => 0x1F1E6 + c.charCodeAt(0) - 65)) : '');
// 🔴 EL INDEX.HTML DE LAS VISTAS PREVIAS SE PIDE SIN LAS CABECERAS DEL BOT (18/11/2026). Se le pasaban todas, con
// `If-None-Match` adentro: el ETag es el del index.html, el mismo en todas las rutas, así que un bot que revalidaba recibía
// de los estáticos un 304 sin cuerpo y esto lo devolvía como 200 VACÍO (medido ese día con curl: Discordbot y Googlebot,
// 0 bytes). Como ya hacía `vistaPais()` con los nombres. Y la respuesta sale sin ese ETag (`h.delete('etag')`): no cambia
// cuando cambian el OVR, el puesto o la imagen, y con él una revalidación daría por vigente una vista previa vieja
const plantilla = (env, url) => env.ASSETS.fetch(new Request(url.origin + '/'));

// 🔎 LO QUE LEEN GOOGLE Y LAS IA EN CADA VISTA (21/11/2026, el plan de alcance; Dlx: «dale»). Medido ese día: Google no
// tenía ni una página del sitio, no había dirección canónica ni datos estructurados, y sin JavaScript el cuerpo decía
// «Cargando el ranking…». Tres piezas, en todas las vistas de abajo:
//   · la dirección canónica (`/`, `/freestyle-rap` y `/freestyle-rap/` son la misma portada; sin barra final ni consulta);
//   · los datos estructurados: la marca (Under Legends) y el sitio, y lo que es cada página (un perfil es un ProfilePage);
//   · un `<noscript>` con el título y la bajada que ya dice la vista: lo leen los que no corren JavaScript (las IA) y no
//     se dibuja en ningún navegador. ⚠️ Es LO MISMO que ve la persona, dicho en texto: nada que la página no muestre.
// ⚠️ «Under Legends» es la marca (Dlx, 29/09/2026) y por eso va como nombre del sitio; el título de la portada lleva lo que
// la gente escribe en Google («batallas de rap online»). Nunca «Discord» en el nombre: lo prohíbe su guía de marca
const WEB = 'https://underlegends.pages.dev';
const escH = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SITIO = { '@type': 'WebSite', '@id': WEB + '/#sitio', name: 'Under Legends', alternateName: ['Liga Global de Freestyle', 'Liga Global'],
  url: WEB + '/freestyle-rap/', inLanguage: 'es', publisher: { '@id': WEB + '/#marca' } };
const MARCA = { '@type': 'Organization', '@id': WEB + '/#marca', name: 'Under Legends', url: WEB + '/freestyle-rap/', logo: WEB + '/ul-192.png',
  description: 'Batallas de rap y freestyle online en español: la Liga Global une los rankings de los servidores de rap de Discord en una sola tabla.' };

/** La dirección canónica de lo que se pidió: la portada es una sola, y sin barra final ni consulta */
function canonica(url) {
  const p = url.pathname.replace(/\/+$/, '').replace(/^\/en$/, '');   // `/en` es la portada: el inglés se pone en el navegador
  return WEB + (p === '' || p === '/freestyle-rap' ? '/freestyle-rap/' : p);
}

// 🔗 a dónde seguir para quien no corre JavaScript (Bing a veces, las IA siempre): hasta el 31/12/2026 había un solo enlace
const ENLACES = [['entrada', 'Dónde rapear online'], ['eventos', 'Eventos y torneos de esta semana'], ['ranking/temporada', 'Ranking de la temporada'],
  ['ranking/global', 'Ranking global de freestyle 2026'], ['ranking/competitivo', 'Ranking competitivo'], ['videos', 'Videos de batallas'], ['plazas', 'Plazas de freestyle cerca de ti'],
  ['ligas', 'Ligas'], ['socios', 'Servidores de rap online'], ['crews', 'Crews'], ['guia', 'Guía: puntos, rangos y formatos']]
  .map(([r, t]) => '<li><a href="' + WEB + '/freestyle-rap/' + r + '">' + t + '</a></li>').join('');

/** Le suma a una vista la canónica, sus datos estructurados y el texto para quien no corre JavaScript.
 *  `v`: `{titulo, desc, tipo ('inicio' | 'perfil' | 'pagina'), nombre?, img?, mas?: [líneas], can?}`. `can`, cuando la
 *  misma página se abre por más de una dirección (un servidor por su sigla, una crew con otras mayúsculas) */
function seo(rw, url, v) {
  const can = v.can || canonica(url);
  let pag;
  if (v.tipo === 'inicio') pag = null;
  else if (v.tipo === 'perfil') {
    pag = { '@type': 'ProfilePage', '@id': can, url: can, name: v.titulo, description: v.desc, inLanguage: 'es', isPartOf: { '@id': SITIO['@id'] },
      mainEntity: Object.assign({ '@type': 'Person', name: v.nombre || v.titulo, description: v.desc, url: can }, v.img ? { image: v.img } : {}) };
  } else {
    pag = { '@type': 'WebPage', '@id': can, url: can, name: v.titulo, description: v.desc, inLanguage: 'es', isPartOf: { '@id': SITIO['@id'] } };
  }
  const ld = { '@context': 'https://schema.org', '@graph': [MARCA, SITIO].concat(pag ? [pag] : []) };
  // `<` escapado: un nombre con «</script>» no puede cerrar el bloque
  const cab = '<link rel="canonical" href="' + escH(can) + '"><script type="application/ld+json">'
    + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>';
  const cuerpo = '<noscript><main><h1>' + escH(v.titulo) + '</h1><p>' + escH(v.desc) + '</p>'
    + (v.mas || []).filter(Boolean).map((x) => '<p>' + escH(x) + '</p>').join('')
    + '<p><a href="' + WEB + '/freestyle-rap/">Liga Global de Freestyle</a>: batallas de rap y freestyle online en español, '
    + 'de Under Legends.</p><ul>' + ENLACES + '</ul></main></noscript>';
  return rw.on('head', { element(el) { el.append(cab, { html: true }); } })
    .on('body', { element(el) { el.prepend(cuerpo, { html: true }); } });
}

/** La fila de alguien para su vista previa: `{f, temp, cartas}` (la tabla del lobby, o su perfil si no entra), o `null` */
// 🛡️ con la IP de quien pidió la vista previa (`x-lg-ip`, 18/11/2026), en ésta y en todos los subpedidos de las vistas
// previas: el freno de Pages es por isolate, y así también los cuenta el del Worker (ver `fetch()` de abajo)
async function fichaVista(k, req) {
  // 🛡️ una clave que no puede ser de nadie no le pregunta nada a nadie (21/11/2026): ver `jsonDelOrigen()`
  if (!CLAVE_VISTA.test(String(k || ''))) return null;
  const L = await jsonDelOrigen('/lobby?json=1', req);
  let f = L && (L.tabla || []).find((x) => x && x.k === k);
  if (!f) {
    const P = await jsonDelOrigen('/perfiles', req);
    f = P && P.p && P.p[k] && P.p[k].f;
  }
  return f ? { f, temp: String((L && L.temporada) || 'T1').toUpperCase(), cartas: (L && L.cartas) || [] } : null;
}

// ⚡ LO QUE LEEN LAS VISTAS, UNA VEZ POR MINUTO Y NO UNA POR PEDIDO (21/11/2026, la revisión de seguridad de ese día). Cada
// vista para un bot bajaba y parseaba el lobby (~250 KB) y, para quien no está entre los 200 de la tabla, `/perfiles`
// (~950 KB): el `cf.cacheTtl` no guarda nada contra workers.dev (ver `delBorde()`), así que con un User-Agent de bot —que
// se falsea gratis— cada pedido costaba dos subpedidos, dos lecturas de KV y casi todos los 10 ms de CPU. Y desde el
// sitemap (7.62), Google y las IA piden los 868 perfiles. Acá se guarda la promesa ya parseada en la memoria de cada
// instancia 60 s (una que falla no se guarda). ⚠️ Lo que devuelve se COMPARTE entre pedidos: las vistas sólo lo leen
const MEMO_JSON = new Map();
const CLAVE_VISTA = /^[\p{L}\p{N}][\p{L}\p{N}._-]{0,79}$/u;
function jsonDelOrigen(ruta, req) {
  const ahora = Date.now();
  const hay = MEMO_JSON.get(ruta);
  if (hay && ahora - hay.t < 60000) return hay.p;
  const p = alBot(ORIGEN + ruta, { headers: { accept: 'application/json', 'x-lg-ip': ipDe(req) }, cf: { cacheTtl: 300, cacheEverything: true } })
    .then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((v) => { if (v == null && MEMO_JSON.get(ruta) === nuevo) MEMO_JSON.delete(ruta); return v; });
  const nuevo = { t: ahora, p };
  MEMO_JSON.set(ruta, nuevo);
  if (MEMO_JSON.size > 16) MEMO_JSON.delete(MEMO_JSON.keys().next().value);
  return p;
}

/** Lo que dice la vista previa de alguien: `{titulo, desc, img, alt}`. Sin `img` queda el cartel de la Liga */
function textoVista(f, k, temp, cartas) {
  const nombre = String(f.n || k).trim();
  const titulo = nombre + (f.cc && !/[\u{1F1E6}-\u{1F1FF}]/u.test(nombre) ? ' ' + banderaDe(f.cc) : '') + ' · Liga Global de Freestyle';
  const partes = f.solo ? ['En la Liga Global por su rol'] : [f.pos ? '#' + f.pos + ' de la ' + temp : '', f.ovr ? 'OVR ' + f.ovr : '',
    // ⚠️ sin el servidor: se muestra sólo si lo eligió (Dlx, 12/10/2026), y eso no viaja en la fila
    f.rg ? 'Rango ' + f.rg : '', f.ev ? f.ev + (f.ev === 1 ? ' evento' : ' eventos') : ''].filter(Boolean);
  const desc = (partes.length ? partes.join(' · ') + '. ' : '') + 'Su perfil, sus tarjetas y sus batallas en la Liga Global de Freestyle.';
  const carta = ORDEN_CARTA.find((c) => (f.c || []).includes(c));
  let img = '';
  if (carta) {
    const i = (cartas || []).indexOf(carta);
    const v = typeof f.cv === 'string' && i >= 0 ? f.cv.split('.')[i] : '';
    img = R2_CARTAS + '/' + encodeURIComponent(k) + '/' + carta + '.webp' + (v ? '?v=' + v : '');
  }
  return { titulo, desc, img, alt: 'La tarjeta de ' + nombre };
}

/** El index.html con la vista previa de esa persona; `null` si no se sabe quién es (queda la de la Liga) */
async function vistaPerfil(req, env, k, url) {
  // 🛡️ una clave imposible no le pregunta nada a nadie, tampoco a R2 (21/11/2026, ver `jsonDelOrigen()`)
  if (!CLAVE_VISTA.test(String(k || ''))) return null;
  const [x, og] = await Promise.all([fichaVista(k, req).catch(() => null), hayOg('perfil', slugOg(k)).catch(() => '')]);
  if (!x) return null;
  const tv = textoVista(x.f, k, x.temp, x.cartas);
  // 🖼️ el cartel armado por el ciclo (17/11/2026, `bot/og_links.py`: su fondo, su carta y su nombre), si ya está. Es de
  // 1200 × 630, así que se quedan las medidas del cartel; sin él, la carta sola, como antes
  const { titulo, desc } = tv;
  const img = og || tv.img, alt = og ? 'El perfil de ' + String(x.f.n || k).trim() + ' en la Liga Global de Freestyle' : tv.alt;
  const pag = await plantilla(env, url);
  const poner = (atr, valor) => ({ element(el) { el.setAttribute(atr, valor); } });
  const sacar = { element(el) { el.remove(); } };
  let rw = new HTMLRewriter()
    .on('title', { element(el) { el.setInnerContent(titulo); } })
    .on('meta[property="og:title"]', poner('content', titulo))
    .on('meta[property="og:description"]', poner('content', desc))
    .on('meta[name="description"]', poner('content', desc))
    .on('meta[property="og:type"]', poner('content', 'profile'))
    .on('meta[property="og:url"]', poner('content', url.origin + url.pathname));
  if (img && og) {
    rw = rw.on('meta[property="og:image"]', poner('content', img))
      .on('meta[name="twitter:image"]', poner('content', img))
      .on('meta[property="og:image:alt"]', poner('content', alt));
  } else if (img) {
    // la tarjeta es vertical: sin las medidas del cartel (1200×630), que la deformarían
    rw = rw.on('meta[property="og:image"]', poner('content', img))
      .on('meta[name="twitter:image"]', poner('content', img))
      .on('meta[property="og:image:width"]', sacar)
      .on('meta[property="og:image:height"]', sacar)
      .on('meta[property="og:image:alt"]', poner('content', alt));
  }
  rw = seo(rw, url, { tipo: 'perfil', titulo, desc, nombre: String(x.f.n || k).trim(), img });
  const r = rw.transform(pag);
  const h = new Headers(r.headers);
  h.set('cache-control', 'public, max-age=300');
  h.delete('etag');
  return new Response(r.body, { status: 200, headers: h });
}

// 🏟️ Y LA DE CADA SERVIDOR (Dlx, 14/10/2026, con FRZ: «asegurate que FRZ tenga su link propio… o sea con su thumbnail
// personalizado»). `/freestyle-rap/sv/<SIGLA>` es la página de cada servidor, y pegada en Discord salía con el cartel de
// la Liga. La imagen ya existía —la de cada servidor, con su logo y su color (`/og/<sv>.png`, de
// `herramientas/banner_link.py`)—, sólo faltaba que su página la dijera. Igual que el perfil: sólo para los bots, con el
// lobby cacheado. Sin ese servidor en el lobby queda la de la Liga
async function vistaServidor(req, env, x, url) {
  const L = await jsonDelOrigen('/lobby?json=1', req);
  const X = String(x || '').toUpperCase();
  const s = L && (L.svs || []).find((y) => y && (y.sv === X || String(y.sigla || '').toUpperCase() === X));
  if (!s || !/^[A-Z]{2,5}$/.test(String(s.sv || ''))) return null;
  const nombre = String(s.nombre || s.sv).trim();
  const titulo = nombre + ' en la Liga Global de Freestyle';
  const desc = (s.tag ? String(s.tag).charAt(0) + String(s.tag).slice(1).toLowerCase() + '. ' : '')
    + 'Sus eventos, su gente y sus tarjetas, en el ranking mundial del freestyle online.';
  // 🎬 la de cine (bot/og_links.py, 18/11/2026), si ya está; si no, la de banner_link.py
  const img = (await hayOg('sv', slugOg(s.sv))) || url.origin + '/og/' + s.sv.toLowerCase() + '.png';
  const pag = await plantilla(env, url);
  const poner = (atr, valor) => ({ element(el) { el.setAttribute(atr, valor); } });
  const rw = seo(new HTMLRewriter(), url, { tipo: 'pagina', titulo: nombre + ' · Liga Global de Freestyle', desc,
    can: WEB + '/freestyle-rap/sv/' + s.sv })
    .on('title', { element(el) { el.setInnerContent(nombre + ' · Liga Global de Freestyle'); } })
    .on('meta[property="og:title"]', poner('content', titulo))
    .on('meta[property="og:description"]', poner('content', desc))
    .on('meta[name="description"]', poner('content', desc))
    .on('meta[property="og:url"]', poner('content', url.origin + url.pathname))
    .on('meta[property="og:image"]', poner('content', img))
    .on('meta[name="twitter:image"]', poner('content', img))
    .on('meta[property="og:image:alt"]', poner('content', titulo))
    // la barrita de color de Discord, la del servidor
    .on('meta[name="theme-color"]', poner('content', /^#[0-9a-f]{6}$/i.test(String(s.color || '')) ? s.color : '#29B298'));
  const out = rw.transform(pag);
  const h = new Headers(out.headers);
  h.set('cache-control', 'public, max-age=300');
  h.delete('etag');
  return new Response(out.body, { status: 200, headers: h });
}

// 🖼️ LA VISTA PREVIA DE CADA PÁGINA (Dlx, 19/10/2026, con el link de /crews pegado en Discord y el cartel de la Liga
// abajo: «quiero que cada página como la de crews tenga su propio thumbnail»). Las once del menú, cada una con su
// imagen (`/og/p/<pagina>.png`, de herramientas/banner_paginas.py: la misma piel, otra ilustración), su título y su
// bajada. Igual que el perfil y el servidor: sólo para los bots de vista previa; la persona recibe el index.html de
// siempre. ⚠️ El título y la bajada van acá y en banner_paginas.py: si se cambia uno, se cambia el otro
const PAGINAS = {
  ranking: ['Ranking', 'Los mejores del freestyle online, de todos los servidores, en una sola tabla.'],
  // 🗣️ «sube» y no «subí» (18/11/2026): la pasada de tú del 20/10 se lo había saltado acá y en el Pase
  crews: ['Crews', 'Arma la tuya, invita a tu gente y sube de tier cada semana.'],
  eventos: ['Eventos', 'Qué se juega hoy en cada servidor, con la llave en vivo y la campana.'],
  tarjetas: ['Tarjetas', 'Temporada, Competitiva, Servidor y País: tus números, en una carta.'],
  pase: ['Pase rapero', 'Tareas diarias y semanales, XP y niveles: sube y desbloquea.'],
  ligas: ['Ligas', 'Fechas, tablas y campeones de las ligas de los servidores socios.'],
  tienda: ['Tienda', 'Caza cabezas, apuesta en vivo y gasta tus Puntos de Tienda.'],
  publicaciones: ['Publicaciones', 'Campeones, rachas y crews que suben: el muro de todos los servidores.'],
  socios: ['Socios', 'Los servidores de rap online que suman al ranking mundial.'],
  guia: ['Guía', 'Puntos, rangos, tarjetas y TAGs, explicados en una página.'],
  salon: ['Salón de la fama', 'Los MES AWARDS, las promos y los que hicieron historia.'],
  // 🗺️ Plazas cerca de ti (05/12/2026): en el menú desde ese día
  plazas: ['Plazas cerca de ti', 'Las plazas, ligas y colectivos de freestyle a menos de 150 km de ti, con sus próximas fechas.'],
  // y las que no están en el menú pero se comparten (Dlx, 19/10/2026: «¿estás seguro que ésos son todos?»)
  cuenta: ['Tu cuenta', 'Entra con Discord: tus tarjetas, tu Pase, tus Puntos y tus avisos, en un lugar.'],
  cambios: ['Lo nuevo', 'Cada cambio de la página y del bot, con su versión y su hora.'],
  socio: ['El panel de tu servidor', 'Tu puntaje, cuándo hay actividad, tus raperos y los ajustes del bot, para los dueños.'],
  // 🆕 las tres que daban el cartel genérico (19/11/2026, Dlx: «sí, hazlas»). Sólo tienen la de cine (bot/og_links.py):
  // no hay `/og/p/<pagina>.png` de respaldo, así que mientras el ciclo no la arma va `og.png` (ver `SIN_PNG`)
  competencias: ['Competencias', 'La Copa de 32, la Liga de 10 y la Rapid: compite cada semana.'],
  invitar: ['Invita y gana', 'Tu link de invitación: quien entra con él recibe 500 Puntos de Tienda.'],
  inventario: ['Inventario', 'Tus marcos, TAGs, fondos y estilos: arma tu carta.'],
  // 🎬 (24/11/2026) los shorts de las batallas: sin imagen propia todavía, va og.png
  // 🆕 las que no tenían la suya (28/12/2026)
  comunidad: ['Comunidad', 'Lo que pasa en todos los servidores, y alguien para rapear ahora mismo.'],
  rival: ['¿Alguien para rapear?', 'Encuentra a alguien para rapear ahora. Nadie gana ni pierde puntos.'],
  avisos: ['Avisos', 'Elige de qué servidores quieres enterarte y te suena cuando sale un evento.'],
  soporte: ['Soporte', 'Cuéntanos qué pasó y te contestamos.'],
  colabora: ['Colabora', 'Para marcas y comunidades que quieran hacer algo con nosotros.'],
  postula: ['Únete al equipo', 'Organiza, conduce, sé jurado o DJ en las comunidades de freestyle online.'],
  tag: ['Tu tag', 'Tu nombre con tu propia letra.'],
  votar: ['Votar', 'Las votaciones abiertas de la Liga.'],
  reels: ['Videos', 'Los mejores momentos de las batallas de freestyle, con quién es quién.'],
  // 🚪 la Entrada, a donde llega quien es nuevo (31/12/2026): era la única importante sin título, texto ni canónica propios
  entrada: ['Dónde rapear online en español', 'Freestyle por voz, en vivo y gratis: entra a rapear, compite en los eventos de la semana o sólo escucha las batallas.'],
};
const SIN_PNG = new Set(['competencias', 'invitar', 'inventario', 'reels', 'comunidad', 'rival', 'avisos', 'soporte', 'colabora', 'postula', 'tag', 'votar', 'entrada']);
// los nombres viejos de algunas páginas, que siguen abriendo lo mismo: la misma vista previa
const ALIAS = { mundo: 'socios', duelos: 'ranking', videos: 'reels', postulaciones: 'postula' };
// `/cuenta` y `/cambios` son de toda la marca y viven en la raíz (`EN_RAIZ` de web/montar.py); el resto, en /freestyle-rap
const RUTA_PAGINA = new RegExp('^/(?:freestyle-rap/)?(' + Object.keys(PAGINAS).concat(Object.keys(ALIAS), ['llave', 'pais']).join('|') + ')(?:/|$)');
const R2_CREWS = /^https:\/\/pub-[a-z0-9]+\.r2\.dev\/crews\/[\w.-]+$/;

/** Un json del Worker del bot, cacheado 5 min (el lobby, las llaves viejas); `null` si no contestó. `req`, para la IP
 *  de quien pidió la vista previa (ver `fichaVista()`) */
async function pedirJson(ruta, req) {
  // ⚡ una vez por minuto por instancia (21/11/2026, ver `jsonDelOrigen()`)
  return jsonDelOrigen(ruta, req);
}

/** La imagen de un servidor (`/og/<sv>.png`, de banner_link.py: hay una por servidor con logo), o la de esa página */
function imagenSv(L, sv, url, pagina) {
  const s = L && (L.svs || []).find((y) => y && y.sv === sv);
  return s && s.logo && /^[A-Z]{2,5}$/.test(String(sv)) ? url.origin + '/og/' + String(sv).toLowerCase() + '.png' : url.origin + '/og/p/' + pagina + '.png';
}

// 🏟️ LA DE CADA LIGA (`/freestyle-rap/ligas/<id>`): su nombre, de qué servidor es y cuántas batallas lleva, con la imagen
// de ese servidor. La Clausura y el evento del Competitivo no son de un servidor: van con la de Ligas
async function vistaLiga(req, env, id, url) {
  const comp = ['Evento del Competitivo', 'Los 16 primeros del Competitivo de la T1 compiten entre ellos en enero.'];
  const fijas = { clausura: ['Clausura', 'Los 16 primeros de la Temporada 1, en una llave desde octavos, en enero.'],
    competitivo: comp, superliga: comp };   // la Superliga no se hace: su link viejo lleva al del Competitivo
  if (fijas[id]) {
    return conVista(req, env, url, { tab: fijas[id][0] + ' · Liga Global de Freestyle', titulo: fijas[id][0] + ' · Liga Global de Freestyle',
      desc: fijas[id][1], img: (await hayOg('pag', 'ligas')) || url.origin + '/og/p/ligas.png', alt: fijas[id][0] });
  }
  const L = await pedirJson('/lobby?json=1', req);
  // 🏟️ las ligas ya no viajan en el lobby (25/10/2026): van en `/ligas`, con lo del Inicio en `lobby`. El lobby viejo,
  // mientras el ciclo no haya subido uno nuevo, todavía las trae
  const LG = L && L.ligas ? null : await pedirJson('/ligas', req);
  const x = L && (((L.ligas || (LG && LG.lobby)) || {}).ligas || []).find((l) => l && l.id === id);
  if (!x || !x.n) return null;
  const s = (L.svs || []).find((y) => y && y.sv === x.sv);
  const nombre = String(x.n).trim();
  const desc = 'La liga de ' + (s ? s.nombre : x.sv) + (x.bat ? ' · ' + x.bat + ' batallas' : '') + '. Sus fechas, su tabla y sus campeones, en la Liga Global de Freestyle.';
  const og = (await hayOg('liga', slugOg(id))) || (x.sv ? await hayOg('sv', slugOg(x.sv)) : '');
  return conVista(req, env, url, { tab: nombre + ' · Liga Global de Freestyle', titulo: nombre + ' · Liga Global de Freestyle', desc,
    img: og || imagenSv(L, x.sv, url, 'ligas'), alt: nombre, color: s && /^#[0-9a-f]{6}$/i.test(String(s.color || '')) ? s.color : '' });
}

// 🏆 LA DE CADA LLAVE (`/freestyle-rap/llave/<n>`): el nombre del evento, su servidor, la fecha, cuántos jugaron y el
// campeón, con la imagen del servidor. Las del lobby primero; las viejas, de `/llaves`. Las en vivo (`v:…`) no: cambian
async function vistaLlave(req, env, n, url) {
  if (!/^\d{1,9}$/.test(n)) return null;   // 9 cifras: el registro de una llave de un servidor que no suma
  const L = await pedirJson('/lobby?json=1', req);
  let x = L && (L.llaves || {})[n];
  if (!x) { const T = await pedirJson('/llaves', req); x = T && T[n]; }
  if (!x || !x.nombre) return null;
  const s = L && (L.svs || []).find((y) => y && y.sv === x.sv);
  const camp = (x.tabla || []).filter((f) => Array.isArray(f) && f[1] === 'Campeón').map((f) => String(f[0]).trim()).slice(0, 2);
  // «(sin titulo)» es como el lector guarda la llave sin nombre: se la llama por su número (como su miniatura, bot/og_links.py).
  // ⏰ También «(sin titulo) 9:49 PM» y «… (2)»: la segunda sin título del mismo servidor y día (20/11/2026, `SIN_TITULO_RE`
  // de web/src/liga.js). Es la marca del lector, no un nombre
  const nombre = /^\(?\s*sin\s+t[ií]tulo\s*\)?(?:\s+\d{1,2}:\d{2}\s*[AP]M)?(?:\s*\(\d+\))?$/i.test(String(x.nombre).trim())
    ? 'Llave #' + n : String(x.nombre).trim();
  const desc = [x.fecha ? String(x.fecha) : '', s ? s.nombre : String(x.sv || ''), x.participantes ? x.participantes + ' participantes' : '',
    camp.length ? 'Campeón: ' + camp.join(' y ') : ''].filter(Boolean).join(' · ') + '. La llave completa, batalla por batalla.';
  const og = (await hayOg('llave', n)) || (x.sv ? await hayOg('sv', slugOg(x.sv)) : '');
  return conVista(req, env, url, { tab: nombre + ' · Liga Global de Freestyle', titulo: nombre + (x.sv ? ' · ' + x.sv : '') + ' · Liga Global',
    desc, img: og || imagenSv(L, x.sv, url, 'eventos'), alt: 'La llave de ' + nombre,
    color: s && /^#[0-9a-f]{6}$/i.test(String(s.color || '')) ? s.color : '' });
}

// 🌎 LA DE CADA PAÍS (`/freestyle-rap/pais/<cc>`): su nombre y cuántos raperos tiene, con su bandera (`/og/pais/<cc>.png`,
// de banner_paginas.py --paises). El nombre sale de `og/pais/nombres.json`, que el mismo script deja desde web/src/liga.js
async function vistaPais(req, env, cc, url) {
  cc = String(cc || '').toLowerCase();
  if (!/^[a-z]{2}$/.test(cc)) return null;
  const r = await env.ASSETS.fetch(new Request(url.origin + '/og/pais/nombres.json')).catch(() => null);
  const nombres = r && r.ok ? await r.json().catch(() => null) : null;
  if (!nombres || !nombres[cc]) return null;
  const L = await pedirJson('/lobby?json=1', req);
  const p = L && (L.paises || []).find((y) => y && String(y.cc).toLowerCase() === cc);
  const nombre = String(nombres[cc]);
  const desc = (p && p.n ? p.n + (p.n === 1 ? ' rapero' : ' raperos') + ' en la Liga Global. ' : '')
    + 'Su ranking, su OVR Nacional y sus tarjetas de País en el freestyle online.';
  return conVista(req, env, url, { tab: nombre + ' · Liga Global de Freestyle', titulo: nombre + ' en la Liga Global de Freestyle', desc,
    img: (await hayOg('pais', cc)) || url.origin + '/og/pais/' + cc + '.png', alt: 'La bandera de ' + nombre });
}

// 🌎 LA DE CADA FICHA DEL RANKING GLOBAL (`/freestyle-rap/ranking/global/<clave>`, 24/11/2026; Dlx: «Sí, hazlas»): su
// nombre, su puesto y su grupo, con su miniatura de cine (`og/glob/<clave>.jpg`, bot/og_links.py `_cine_global()`). Lo de cada
// uno sale de `global_vista.json` ({clave: [nombre, país, grupo, puesto]}, de bot/global_ranking.py): `global.json` entero
// son 300 KB y leerlo costaba 4 ms de CPU de los 10. Sin miniatura todavía, la del Ranking
const GRUPO_VISTA = { pro: 'Pro', plaza: 'Under', liga: 'Liga Global' };  // «Under» (Dlx, 25/11/2026)
async function vistaGlobal(req, env, k, url) {
  if (!k || k.length > 80) return null;
  const r = await env.ASSETS.fetch(new Request(url.origin + '/global_vista.json')).catch(() => null);
  const V = r && r.ok ? await r.json().catch(() => null) : null;
  const x = V && Object.prototype.hasOwnProperty.call(V, k) ? V[k] : null;
  if (!Array.isArray(x) || !x[0]) return null;
  const [n, , esc, pos] = x;
  const nombre = String(n).trim();
  const desc = (pos ? '#' + pos + ' del Ranking global de freestyle 2026' : 'En el Ranking global de freestyle 2026')
    + (GRUPO_VISTA[esc] ? ' · ' + GRUPO_VISTA[esc] : '') + '. Sus batallas de la temporada, su historia y su lugar contra los pros, el under y la Liga.';
  const img = (await hayOg('glob', slugOg(k))) || (await hayOg('pag', 'ranking')) || url.origin + '/og/p/ranking.png';
  return conVista(req, env, url, { tab: nombre + ' · Ranking global de freestyle', titulo: nombre + ' · Ranking global de freestyle',
    desc, img, alt: nombre + ' en el Ranking global de freestyle' });
}

// 🏆 LA DE CADA COMPETENCIA (`/freestyle-rap/competencia/<clave>`, 24/11/2026): su nombre y cuántos podios y campeones
// conocemos, de `global_historia.json` (50 KB: se lee entero, ~1 ms). La clave es `slugComp()` de web/src/global_datos.js
const slugComp = (n) => String(n || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
async function vistaCompetencia(req, env, id, url) {
  const r = await env.ASSETS.fetch(new Request(url.origin + '/global_historia.json')).catch(() => null);
  const H = r && r.ok ? await r.json().catch(() => null) : null;
  let nombre = '';
  let pod = 0, tit = 0;
  const camp = new Set();
  for (const h of Object.values((H && H.p) || {})) {
    for (const t of (h && h.t) || []) {
      if (slugComp(t[1]) !== id) continue;
      nombre = nombre || String(t[1]);
      pod++;
      if (t[0] === 1) { tit++; camp.add(h.s || ''); }
    }
  }
  if (!nombre) return null;
  const desc = (tit ? tit + (tit === 1 ? ' título' : ' títulos') + ' de ' + camp.size + (camp.size === 1 ? ' campeón' : ' campeones') + ' y ' : '')
    + pod + (pod === 1 ? ' podio' : ' podios') + ' en el Ranking global de freestyle: sus ediciones, quién más ganó y sus batallas de la temporada.';
  const img = (await hayOg('pag', 'ranking')) || url.origin + '/og/p/ranking.png';
  return conVista(req, env, url, { tab: nombre + ' · Ranking global de freestyle', titulo: nombre + ' · Ranking global de freestyle', desc, img, alt: nombre });
}

// 🎬 LA DE CADA REEL (`/freestyle-rap/reels/<id>`, 24/11/2026): quiénes se enfrentan, de qué batalla y de qué canal, con
// la miniatura del video en YouTube. Sale de `reels_vista.json` ({o: [ids en el orden del feed], r: {id: [título, canal,
// «A vs B»]}}), chico a propósito: nada de `global.json`, que costaba 4 ms de CPU de los 10. ⚠️ La miniatura de YouTube
// (`hqdefault`) mide 480×360 y no 1200×630: van sus medidas de verdad, si no Discord la recorta como si fuera el cartel
const R2_PUBLICO = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev';
const REEL_ID = /^(?:[A-Za-z0-9_-]{11}|ul-[a-z0-9-]{3,60})$/;   // como el de bot/avisos.js: también los shorts de la Liga (`ul-…`)
async function vistaReel(req, env, id, url) {
  if (!REEL_ID.test(String(id || ''))) return null;
  // 🎬 UN SHORT DE LA LIGA (`ul-<evento>-<n>`, 25/11/2026): sale del archivo de R2 que deja el robot (30 días), con su portada
  // parada. El id se arma igual que en web/src/reels.jsx (`armarHoy()`)
  if (String(id).startsWith('ul-')) {
    const ra = await fetch(R2_PUBLICO + '/reels/archivo.json', { cf: { cacheTtl: 300 } }).catch(() => null);
    const A = ra && ra.ok ? await ra.json().catch(() => null) : null;
    const nn = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const x = (Array.isArray(A) ? A : []).find((y) => y && 'ul-' + nn(y.ev).slice(0, 40) + '-' + y.k === id);
    if (!x) return null;
    const lim = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    const vs = (x.nombres || []).map(lim).join(' vs ');
    const RON = { octavos: 'Octavos', cuartos: 'Cuartos', semifinales: 'Semifinal', final: 'Final' };
    const de = [RON[String(x.ronda || '').toLowerCase()] || lim(x.ronda), lim(x.evento)].filter(Boolean).join(' de ');
    const tab = (vs || 'Short de la Liga') + ' · Videos';
    return conVista(req, env, url, { tab, titulo: tab, desc: ['Las mejores rimas de la batalla', de].filter(Boolean).join(' · '),
      img: x.portada || WEB + '/og.png', vertical: !!x.portada, alt: vs || 'Short de la Liga', can: WEB + '/freestyle-rap/videos/' + id });
  }
  const r = await env.ASSETS.fetch(new Request(url.origin + '/reels_vista.json')).catch(() => null);
  const V = r && r.ok ? await r.json().catch(() => null) : null;
  const x = V && V.r && Object.prototype.hasOwnProperty.call(V.r, id) ? V.r[id] : null;
  if (!Array.isArray(x)) return null;
  const limpio = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  const [titulo, canal, nombres] = [limpio(x[0]), limpio(x[1]), limpio(x[2])];
  if (!titulo && !nombres) return null;
  const tab = (nombres || titulo) + ' · Videos';
  const desc = [titulo, canal].filter(Boolean).join(' · ');
  return conVista(req, env, url, { tab, titulo: tab, desc, img: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg',
    ancho: 480, alto: 360, alt: nombres || titulo, can: WEB + '/freestyle-rap/videos/' + id });
}

/** El index.html con otra vista previa: `{tab, titulo, desc, img, alt, color?, can?}` sobre la página de siempre.
 *  `vertical` saca las medidas del cartel; `ancho` y `alto`, las de una imagen que no es el cartel (la de un reel) */
async function conVista(req, env, url, v) {
  const pag = await plantilla(env, url);
  const poner = (atr, valor) => ({ element(el) { el.setAttribute(atr, valor); } });
  const rw = seo(new HTMLRewriter(), url, { tipo: 'pagina', titulo: v.tab, desc: v.desc, can: v.can })
    .on('title', { element(el) { el.setInnerContent(v.tab); } })
    .on('meta[property="og:title"]', poner('content', v.titulo))
    .on('meta[property="og:description"]', poner('content', v.desc))
    .on('meta[name="description"]', poner('content', v.desc))
    .on('meta[property="og:url"]', poner('content', url.origin + url.pathname))
    .on('meta[property="og:image"]', poner('content', v.img))
    .on('meta[name="twitter:image"]', poner('content', v.img))
    .on('meta[property="og:image:alt"]', poner('content', v.alt || v.titulo))
    .on('meta[name="theme-color"]', poner('content', v.color || '#E41373'));
  // una tarjeta es vertical: sin las medidas del cartel (1200×630), que la deformarían (como en `vistaPerfil()`)
  if (v.vertical) {
    const sacar = { element(el) { el.remove(); } };
    rw.on('meta[property="og:image:width"]', sacar).on('meta[property="og:image:height"]', sacar);
  } else if (v.ancho && v.alto) {
    rw.on('meta[property="og:image:width"]', poner('content', String(v.ancho)))
      .on('meta[property="og:image:height"]', poner('content', String(v.alto)));
  }
  const out = rw.transform(pag);
  const h = new Headers(out.headers);
  h.set('cache-control', 'public, max-age=300');
  h.delete('etag');
  return new Response(out.body, { status: 200, headers: h });
}

// 🏟️ las páginas de adentro de otra, con su propio título (19/11/2026): «Suma tu servidor» vive en `socios/sumar` y es el
// link que Dlx le pasa al dueño de un servidor. La imagen es la de la página que la contiene
const SUBPAGINAS = { 'socios/sumar': ['Suma tu servidor', 'Debuta en el Tier 3 y asciende jugando: agrega el bot, escribe /setup y tus eventos suman a la tabla de la Liga.'],
  // 🔎 con lo que se escribe en Google: «ranking freestyle 2026», «ranking freestyle mundial» (autocompletado, 21/11/2026)
  'ranking/global': ['Ranking global de freestyle 2026', 'Los pros de FMS, Red Bull Batalla y God Level, las plazas y el freestyle '
    + 'online en una sola tabla, con sus batallas de la temporada. Se actualiza cada lunes.'],
  // 📊 las doce pestañas del Ranking decían todas lo mismo (31/12/2026): para Google eran doce copias de una página
  'ranking/temporada': ['Ranking de la temporada', 'Quién va primero en la temporada: los puntos, los eventos y los títulos de cada rapero, en todos los servidores.'],
  'ranking/competitivo': ['Ranking competitivo', 'Qué tan lejos llega cada rapero cuando compite: su Score de 0 a 100 y su rango, de la E a la SSS.'],
  'ranking/divisiones': ['Ranking por ELO', 'Sube si le ganas a alguien mejor que tú: la tabla que mide a quién le ganas.'],
  'ranking/servidores': ['Ranking de servidores de rap', 'Las comunidades de rap online en español, ordenadas por lo que hace su gente.'],
  'ranking/duelos': ['Ranking de duelos', 'Quién gana más batallas uno contra uno.'],
  'ranking/podios': ['Ranking de podios', 'Quién termina más veces entre los tres primeros.'],
  'ranking/rachas': ['Ranking de rachas', 'Quién lleva más eventos seguidos llegando lejos.'],
  'ranking/eventos': ['Quién compite más', 'Los raperos con más eventos en la temporada.'],
  'ranking/paises': ['Ranking de países', 'Argentina, Chile, Colombia, México y el resto: los puntos que suma la gente de cada país.'],
  'ranking/crews': ['Ranking de crews', 'Las crews de rap, por lo que suma su gente.'],
  'ranking/mw': ['Most Wanted', 'Los más buscados de la semana y quién los cazó.'],
  'ranking/ascensos': ['Ascensos y descensos', 'Las comunidades que suben y bajan de Tier según sus eventos.'] };

async function vistaPagina(req, env, pagina, url, sub) {
  const [nombre, desc] = (sub && SUBPAGINAS[pagina + '/' + sub]) || PAGINAS[pagina];
  // 🎬 la de cine (bot/og_links.py, 18/11/2026: Dlx, de las maquetas, «Yes, move them»), si ya está; si no, la de antes
  const img = (await hayOg('pag', pagina)) || url.origin + (SIN_PNG.has(pagina) ? '/og.png' : '/og/p/' + pagina + '.png');
  // 🔎 una dirección inventada debajo de una página (`/ligas/<svg>`, `/ranking/` + 2.000 letras) no es una página más
  // (21/11/2026, el sondeo de ese día): su canónica es la de la página madre, así Google no junta copias infinitas. Se
  // queda la suya sólo lo que parece una pestaña de verdad (una palabra: `ranking/global`, `competencias/mini`)
  const madre = WEB + (EN_RAIZ_VISTA.has(pagina) ? '/' : '/freestyle-rap/') + pagina;
  // y la misma página por dos direcciones (`/freestyle-rap/cuenta` y `/cuenta`) es una sola: la de su lugar (31/12/2026)
  const can = sub && (SUBPAGINAS[pagina + '/' + sub] || /^[a-z0-9-]{1,30}$/.test(String(sub))) ? madre + '/' + sub : madre;
  return conVista(req, env, url, { tab: nombre + ' · Liga Global de Freestyle', titulo: nombre + ' · Liga Global de Freestyle', desc,
    img, alt: nombre + ' en la Liga Global de Freestyle', can });
}
// las páginas de toda la marca, en la raíz (`EN_RAIZ` de web/montar.py)
const EN_RAIZ_VISTA = new Set(['cuenta', 'cambios', 'ajustes', 'dashboard']);

// 🎬 Y LA PORTADA (`/` y `/freestyle-rap`): el mismo título y la misma bajada del index.html, sólo con la imagen de cine en
// vez de `og.png` cuando ya está. 🔎 Desde el 21/11/2026 sale siempre (con la imagen o sin ella): lleva la marca, la
// canónica y el texto para las IA (ver `seo()`)
const INICIO = ['Batallas de rap online en español · Liga Global de Freestyle',
  'Batallas de freestyle online cada semana en servidores de Discord en español: el ranking mundial, tu tarjeta tipo FIFA, '
  + 'las llaves en vivo y el ranking global 2026.'];
async function vistaInicio(req, env, url) {
  const img = await hayOg('pag', 'inicio');
  const pag = await plantilla(env, url);
  const poner = (atr, valor) => ({ element(el) { el.setAttribute(atr, valor); } });
  let rw = seo(new HTMLRewriter(), url, { tipo: 'inicio', titulo: INICIO[0], desc: INICIO[1],
    mas: ['Cada semana se juegan torneos en los servidores de rap online socios de la Liga (FFA, DRA, Snake Rap, FRZ y más); '
      + 'cada batalla suma al ranking de la temporada, al Competitivo y al Ranking global, donde los de la Liga se miden con '
      + 'los profesionales de FMS, Red Bull Batalla y God Level y con las plazas.'] });
  if (img) rw = rw.on('meta[property="og:image"]', poner('content', img)).on('meta[name="twitter:image"]', poner('content', img));
  const out = rw.transform(pag);
  const h = new Headers(out.headers);
  h.set('cache-control', 'public, max-age=300');
  h.delete('etag');
  return new Response(out.body, { status: 200, headers: h });
}

// 👥 Y LA DE CADA CREW: su nombre, su descripción, cuántos son y su logo (`/avisos/crews` es público y se cachea 5 min).
// Sin logo, o si la crew no existe, la imagen de la página de crews
async function vistaCrew(req, env, id, url) {
  const j = await jsonDelOrigen('/avisos/crews', req);
  // 🔤 con otras mayúsculas también (19/11/2026): la página abre `/crew/ks` como KS (entidad2.jsx busca sin mirar mayúsculas),
  // y la vista previa le daba la genérica. Primero la exacta; después, la misma por su slug
  const cs = (j && j.crews) || [];
  const c = cs.find((x) => x && x.id === id) || cs.find((x) => x && slugOg(x.id) && slugOg(x.id) === slugOg(id));
  if (!c) return null;
  id = c.id;
  const nombre = String(c.nombre || id).trim();
  const n = (c.gente || []).length;
  // 📨 `/c/<código>` es una invitación y se dice (31/12/2026): lo abre gente que no nos conoce, desde un chat
  const invita = /^\/c\//.test(url.pathname);
  const desc = (c.desc ? String(c.desc).trim().slice(0, 160) + ' · ' : '') + n + (n === 1 ? ' integrante' : ' integrantes')
    + (c.sigla ? ' · ' + String(c.sigla).toUpperCase() : '') + ' · Una crew para competir en rap por voz, gratis y desde cualquier país.';
  // 🖼️ la miniatura armada por el ciclo (`bot/og_links.py`: logo, nombre, sigla y cuántos son), si ya está; si no, el logo
  const og = await hayOg('crew', slugOg(id));
  const img = og || (R2_CREWS.test(String(c.logo || '')) ? String(c.logo) : url.origin + '/og/p/crews.png');
  return conVista(req, env, url, { tab: nombre + ' · Liga Global de Freestyle', titulo: invita ? 'Únete a ' + nombre + ', crew de la Liga Global' : nombre + ' · crew de la Liga Global', desc, img,
    alt: og ? nombre + ', una crew de la Liga Global de Freestyle' : 'El logo de ' + nombre,
    can: WEB + '/freestyle-rap/crew/' + encodeURIComponent(id) });
}

// 🎁 LAS MINIATURAS DE LOS LINKS CORTOS (17/11/2026, Dlx: «que tenga un thumbnail personalizable… de la crew en este caso,
// y en este caso el referral también»; «armada sola»). Las arma el ciclo (`bot/og_links.py`) en R2, `og/<tipo>/<slug>.jpg`,
// y acá se pregunta si ya está (HEAD, cinco minutos en el borde). El slug es el mismo en los dos lados: `slug_og()` en Python
function slugOg(x) {
  return String(x || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '').slice(0, 60);
}
// 🔄 Y CON SU VERSIÓN (19/11/2026, Dlx, con la invitación de su link: «esta ya estaba remakeada, porque sigue apareciendo
// este viejo»). Discord —y WhatsApp, y los demás— guarda la imagen por su DIRECCIÓN, y la de cada link era siempre la
// misma (`og/ref/dlx.jpg`): el ciclo la rehízo en R2 con el diseño de cine el 18/11 y Discord seguía mostrando la de
// antes. La huella del archivo (el ETag del mismo HEAD) cambia con cada subida, así que va en la dirección como el `?v=`
// de las tarjetas: imagen nueva, dirección nueva. R2 no mira la consulta
async function hayOg(tipo, slug) {
  if (!slug) return '';
  const u = R2_CARTAS + '/og/' + tipo + '/' + slug + '.jpg';
  const r = await fetch(u, { method: 'HEAD', cf: { cacheTtl: 300, cacheEverything: true } }).catch(() => null);
  if (!r || !r.ok) return '';
  const v = String(r.headers.get('etag') || '').replace(/[^0-9a-f]/gi, '').slice(0, 12);
  return v ? u + '?v=' + v : u;
}

// 🎁 Y LA DE CADA LINK DE REFERIDO (`/i/<clave>`): «X te invita», con su miniatura o, si todavía no está, su tarjeta.
// Sólo si el link está abierto esta temporada (`/avisos/ref-link`); si no, la vista de siempre
async function vistaRef(req, env, k, url) {
  const [x, rl] = await Promise.all([fichaVista(k, req).catch(() => null),
    alBot(ORIGEN + '/avisos/ref-link?k=' + encodeURIComponent(k), { headers: { accept: 'application/json', 'x-lg-ip': ipDe(req) },
      cf: { cacheTtl: 60, cacheEverything: true } }).then((r) => (r.ok ? r.json() : null)).catch(() => null)]);
  if (!x || !rl || !rl.activo) return null;
  const nombre = String(x.f.n || k).trim();
  const og = await hayOg('ref', slugOg(k));
  const tv = textoVista(x.f, k, x.temp, x.cartas);
  return conVista(req, env, url, { tab: nombre + ' te invita · Liga Global de Freestyle', titulo: nombre + ' te invita a la Liga Global de Freestyle',
    desc: 'Torneos de freestyle online todas las semanas, tu tarjeta y el ranking mundial. Entra con su link: 500 Puntos de Tienda de bienvenida.',
    img: og || tv.img || url.origin + '/og.png', alt: nombre + ' te invita a la Liga Global de Freestyle', color: '#29B298', vertical: !og && !!tv.img });
}

export default {
  async fetch(req, env, ctx) {
    BOT = env && env.BOT && typeof env.BOT.fetch === 'function' ? env.BOT : null;
    const url = new URL(req.url);
    const ua = req.headers.get('user-agent') || '';

    // 🛡️ EL FRENO POR IP, ANTES QUE NADA (18/11/2026; ver `demasiados()`). Estaba abajo, después de las vistas previas, y
    // todas devuelven antes de llegar: contaba a la gente —que en esas rutas recibe el index.html y no cuesta nada— y
    // nunca a un bot, que es el único que dispara pedidos al Worker (y de ahí a KV y al objeto). Y el UA se falsea
    // gratis. Ahora cuenta también todo lo que pide un bot de vista previa y los links cortos (`/c/` le pregunta al
    // objeto en cada visita, también de la gente)
    if ((url.pathname.indexOf('/api/') === 0 || /^\/(?:i|c)\//.test(url.pathname) || BOTS_VISTA.test(ua)
      || url.pathname.indexOf('/freestyle-rap/r/') === 0
      || url.pathname.indexOf('/freestyle-rap/sv/') === 0 || url.pathname.indexOf('/freestyle-rap/crew/') === 0
      || url.pathname.indexOf('/freestyle-rap/llave/') === 0 || url.pathname.indexOf('/freestyle-rap/pais/') === 0
      || url.pathname.indexOf('/freestyle-rap/ligas/') === 0)
      && demasiados(bloqueIP(ipDe(req)))) return muchos();

    // 🎁 LOS LINKS CORTOS (17/11/2026, Dlx: «que el link sea corto para no asustar»): `/i/<clave>` es el de referido y
    // `/c/<código>` el de una crew. A la persona la llevan a la página (`/freestyle-rap/invitar?ref=` o la crew con `?u=`); a los bots de vista previa
    // les dan la miniatura (`vistaRef()`, `vistaCrew()`)
    // 🔤 CON LETRAS DE CUALQUIER ALFABETO (18/11/2026): la clave sale de `comun/claves.clave()`, que deja la ø, el cirílico y
    // el resto, y esto sólo aceptaba [a-z0-9] sobre la dirección sin decodificar: `/i/t%C3%B8ki%C3%B8` (TøKiØ, #49) no
    // redirigía y caía en una ruta que la página no conoce, sin `?ref=`. ⚠️ La misma expresión tiene que estar en
    // `REF_COD` (bot/avisos.js) y en `COD` (web/src/referidos.js): si no, el link llega y se pierde en el paso siguiente
    const crudoRef = req.method === 'GET' && /^\/i\/([^/?#]{1,720})\/?$/.exec(url.pathname);
    let kRef = '';
    if (crudoRef) { try { kRef = decodeURIComponent(crudoRef[1]); } catch (e) { kRef = ''; } }
    const mRef = kRef && /^[\p{L}\p{N}][\p{L}\p{N}._-]{0,59}$/u.test(kRef);
    if (mRef) {
      const k = kRef.toLowerCase();
      if (BOTS_VISTA.test(ua)) { const v = await vistaRef(req, env, k, url).catch(() => null); if (v) return v; }
      // a la página que le dice quién lo invitó y qué hacer (invitar.jsx); `?ref=` lo anota referidos.js
      return Response.redirect(url.origin + '/freestyle-rap/invitar?ref=' + encodeURIComponent(k), 302);
    }
    const mCod = req.method === 'GET' && /^\/c\/([a-hjkmnp-z2-9]{10})\/?$/i.exec(url.pathname);
    if (mCod) {
      const cod = mCod[1].toLowerCase();
      const r = await alBot(ORIGEN + '/avisos/crew-link?cod=' + cod, { headers: { accept: 'application/json', 'x-lg-ip': ipDe(req) } })
        .catch(() => null);
      const j = r && r.ok ? await r.json().catch(() => null) : null;
      const id = j && j.crew ? String(j.crew) : '';
      if (id && BOTS_VISTA.test(ua)) { const v = await vistaCrew(req, env, id, url).catch(() => null); if (v) return v; }
      return Response.redirect(url.origin + (id ? '/freestyle-rap/crew/' + encodeURIComponent(id) + '?u=' + cod : '/freestyle-rap/crews'), 302);
    }

    // 🖼️ la vista previa de cada página, sólo para los bots: una liga, una llave o un país tienen la suya; las demás, la de
    // su página (ver `vistaPagina()` y las tres de arriba)
    if (req.method === 'GET' && BOTS_VISTA.test(ua) && /^\/(?:freestyle-rap\/?|en\/?)?$/.test(url.pathname)) {
      const v = await vistaInicio(req, env, url).catch(() => null);
      if (v) return v;
    }
    const mPag = req.method === 'GET' && BOTS_VISTA.test(ua) && RUTA_PAGINA.exec(url.pathname);
    if (mPag) {
      const pagina = ALIAS[mPag[1]] || mPag[1];
      const resto = url.pathname.slice(mPag[0].length).replace(/\/$/, '');
      let id = resto;
      try { id = decodeURIComponent(resto); } catch (e) { /* tal cual */ }
      let v = null;
      if (id && pagina === 'ligas') v = await vistaLiga(req, env, id, url).catch(() => null);
      else if (id && mPag[1] === 'llave') v = await vistaLlave(req, env, id, url).catch(() => null);
      else if (id && mPag[1] === 'pais') v = await vistaPais(req, env, id, url).catch(() => null);
      // 🎬 un reel (24/11/2026): si no está en `reels_vista.json`, la de la página de Reels (abajo)
      else if (id && pagina === 'reels') v = await vistaReel(req, env, id, url).catch(() => null);
      else if (pagina === 'ranking' && /^global\/[^/]+$/.test(id)) v = await vistaGlobal(req, env, id.slice(7), url).catch(() => null);
      // una ficha que no está (vieja, mal escrita): la del Ranking global, no la del Ranking
      if (!v && pagina === 'ranking' && /^global\//.test(id)) v = await vistaPagina(req, env, pagina, url, 'global').catch(() => null);
      if (!v && PAGINAS[pagina]) v = await vistaPagina(req, env, pagina, url, id).catch(() => null);
      if (v) return v;
    }
    // 🪪 y la del perfil de cada uno del Ranking global (24/11/2026, `#/global/<clave>`): la misma que su ficha
    const mGlob = req.method === 'GET' && /^\/freestyle-rap\/global\/([^/?#]{1,80})\/?$/.exec(url.pathname);
    if (mGlob && BOTS_VISTA.test(ua)) {
      let id = mGlob[1];
      try { id = decodeURIComponent(id); } catch (e) { /* tal cual */ }
      const v = (await vistaGlobal(req, env, id, url).catch(() => null)) || (await vistaPagina(req, env, 'ranking', url, 'global').catch(() => null));
      if (v) return v;
    }
    // 🏆 y la de cada competencia (24/11/2026, `#/competencia/<clave>`): ver `vistaCompetencia()`
    const mComp = req.method === 'GET' && /^\/freestyle-rap\/competencia\/([a-z0-9-]{1,80})\/?$/.exec(url.pathname);
    if (mComp && BOTS_VISTA.test(ua)) {
      const v = (await vistaCompetencia(req, env, mComp[1], url).catch(() => null)) || (await vistaPagina(req, env, 'ranking', url, 'global').catch(() => null));
      if (v) return v;
    }
    // 👥 y la de cada crew (ver `vistaCrew()`)
    const mCrew = req.method === 'GET' && /^\/freestyle-rap\/crew\/([^/?#]{1,60})\/?$/.exec(url.pathname);
    if (mCrew && BOTS_VISTA.test(ua)) {
      let id = mCrew[1];
      try { id = decodeURIComponent(id); } catch (e) { /* tal cual */ }
      const v = await vistaCrew(req, env, id, url).catch(() => null);
      if (v) return v;
    }

    // 🏟️ la vista previa de cada servidor, sólo para los bots (ver `vistaServidor()`)
    const mSv = req.method === 'GET' && /^\/freestyle-rap\/sv\/([A-Za-z]{2,5})\/?$/.exec(url.pathname);
    if (mSv && BOTS_VISTA.test(req.headers.get('user-agent') || '')) {
      const v = await vistaServidor(req, env, mSv[1], url).catch(() => null);
      if (v) return v;
    }

    // 🔗 la vista previa de cada perfil, sólo para los bots (ver `vistaPerfil()`)
    const mPerfil = req.method === 'GET' && /^\/freestyle-rap\/r\/([^/?#]{1,80})\/?$/.exec(url.pathname);
    if (mPerfil && BOTS_VISTA.test(req.headers.get('user-agent') || '')) {
      let k = mPerfil[1];
      try { k = decodeURIComponent(k); } catch (e) { /* tal cual */ }
      const v = await vistaPerfil(req, env, k, url).catch(() => null);
      if (v) return v;
    }

    // 🛡️ UN POST TIENE QUE VENIR DE ESTA PÁGINA (04/10/2026, la lista de seguridad de Dlx: «CSRF»). La cookie de la
    // sesión es SameSite=Strict, pero un formulario de otra página podía mandar a `/api/cuenta` el permiso de OTRA
    // persona —la de quien arma la trampa— y dejarle a la víctima esa sesión: votaba, seguía y gastaba Puntos como el
    // otro sin saberlo. Los navegadores mandan `Origin` en todo POST; si viene y no es éste, no pasa. Sin `Origin`
    // (el ciclo, un navegador viejo) pasa como antes. ⚠️ El freno por IP ya no va acá: está al principio de `fetch()`
    if (req.method === 'POST' && url.pathname.indexOf('/api/') === 0) {
      const o = req.headers.get('origin');
      if (o !== null && o !== url.origin) return new Response('no', { status: 403, headers: SEGURO });
    }

    if (url.pathname === '/api/avisos/junto') return junto(req, url);
    if (AVISOS[url.pathname]) return avisos(req, url, ctx);

    // 🎙️💎 LOS EVENTOS GRABADOS (28/11/2026, bot/grabados.js). La lista va con la sesión de quien mira —cada uno oye algo
    // distinto: 30 s, su batalla entera o todo con el Premium—, así que NUNCA por el borde. El audio llega sellado (vence a
    // las 2 h) y se reenvía tal cual, con su Range: `media-src 'self'` sólo deja sonar lo de este origen
    if (url.pathname === '/api/grabados') {
      if (req.method !== 'GET') return new Response('no', { status: 405 });
      // 📚 el índice de todos los eventos grabados (`?lista=1`) es igual para todos: sin sesión y por el borde
      if (url.search === '?lista=1') {
        return delBorde(ctx, new URL(url.origin + '/api/grabados/lista'), 300,
          () => alBot(ORIGEN + '/grabados?lista=1', { headers: { accept: 'application/json', 'x-lg-ip': ipDe(req) } }),
          { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'public, max-age=60' });
      }
      // sin cuenta, la de una llave es igual para todos (los 30 s de prueba): un minuto en el borde, una copia por llave
      const una = !sesion(req) && /^\?ll=(\d{1,9})$/.exec(url.search);
      if (una) {
        return delBorde(ctx, new URL(url.origin + '/api/grabados/ll/' + una[1]), 60,
          () => alBot(ORIGEN + '/grabados?ll=' + una[1], { headers: { accept: 'application/json', 'x-lg-ip': ipDe(req) } }),
          { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' }, false);
      }
      const hs = { accept: 'application/json', 'x-lg-ip': ipDe(req) };
      if (sesion(req)) hs['x-lg-ses'] = sesion(req);
      const r = await alBot(ORIGEN + '/grabados' + url.search, { method: 'GET', headers: hs });
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' } });
    }
    if (url.pathname.indexOf('/api/grabados/a/') === 0 || url.pathname.indexOf('/api/voto/a/') === 0) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('no', { status: 405 });
      const hs = { 'x-lg-ip': ipDe(req) };
      if (req.headers.get('range')) hs.range = req.headers.get('range');
      const r = await alBot(ORIGEN + url.pathname.slice(4), { method: req.method, headers: hs });
      const vuelta = { ...SEGURO };
      for (const k of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'cache-control', 'content-disposition']) {
        const v = r.headers.get(k);
        if (v) vuelta[k] = v;
      }
      return new Response(req.method === 'HEAD' ? null : r.body, { status: r.status, headers: vuelta });
    }

    // 🗺️ «PLAZAS CERCA DE TI» (04/12/2026, bot/plazas.js). Sin el Premium cada uno ve abiertas las plazas a menos de 150 km
    // (05/12/2026), y el recorte lo hace el Worker. DÓNDE ESTÁS sale de acá: la ubicación del botón «Usar mi ubicación»
    // (`?lat=&lng=`) o, si no, la ciudad aproximada que Cloudflare saca de la conexión (`req.cf`), las dos redondeadas a
    // 0,1° (~11 km) antes de salir de este archivo; no se guardan. Con sesión va su cookie y NUNCA por el borde (cada uno
    // ve otra cosa); sin sesión se guarda en el borde 5 minutos POR CUADRO de 0,1° (los de la misma zona ven lo mismo)
    if (url.pathname === '/api/plazas') {
      if (req.method !== 'GET') return new Response('no', { status: 405 });
      const cab = { 'content-type': 'application/json; charset=utf-8', ...SEGURO };
      const r1 = (x) => Math.round(x * 10) / 10;
      const qla = Number(url.searchParams.get('lat')), qlo = Number(url.searchParams.get('lng'));
      const cf = req.cf || {};
      const gps = url.searchParams.get('lat') && url.searchParams.get('lng') && Number.isFinite(qla) && Number.isFinite(qlo);
      const la = gps ? qla : Number(cf.latitude), lo = gps ? qlo : Number(cf.longitude);
      // 🎯 la EXACTA (el botón, 06/12/2026: «la que pide permiso de tu ubicación exacta») va a 0,01° (~1 km); la aproximada sigue a 0,1°
      const r2 = (x) => Math.round(x * 100) / 100;
      const geo = Number.isFinite(la) && Number.isFinite(lo) && (gps || cf.latitude) ? (gps ? r2(la) + ',' + r2(lo) + ',gps' : r1(la) + ',' + r1(lo) + ',ip') : '';
      const pais = /^[A-Za-z]{2}$/.test(String(cf.country || '')) ? String(cf.country).toLowerCase() : '';
      const pedir = (ses) => alBot(ORIGEN + '/plazas', { method: 'GET',
        headers: Object.assign({ accept: 'application/json', 'x-lg-ip': ipDe(req), 'x-lg-geo': geo, 'x-lg-pais': pais }, ses ? { 'x-lg-ses': ses } : {}) });
      if (!sesion(req)) return delBorde(ctx, new URL(url.origin + '/api/plazas/' + (geo || pais || 'x')), 300, () => pedir(''), { ...cab, 'cache-control': 'public, max-age=60' });
      const r = await pedir(sesion(req));
      return new Response(r.body, { status: r.status, headers: { ...cab, 'cache-control': 'no-store' } });
    }

    // 🔔 EL AVISO AL TOQUE DE LAS PLAZAS (05/12/2026, bot/plazas.js): prenderlo (con tu punto, sólo con el Pase), apagarlo o
    // ver si lo tienes. Con la sesión, así que NUNCA por el borde
    if (url.pathname === '/api/plazas/aviso' || url.pathname === '/api/plazas/enviar' || url.pathname === '/api/plazas/mis-envios'
      || url.pathname === '/api/plazas/voy') {
      if (req.method !== 'POST') return new Response('no', { status: 405 });
      const cab = { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' };
      // sin sesión también va: el Worker contesta «sin_sesion» (como todas las de la cuenta)
      const hs = { 'content-type': 'application/json', accept: 'application/json', 'x-lg-ip': ipDe(req) };
      if (sesion(req)) hs['x-lg-ses'] = sesion(req);
      const r = await alBot(ORIGEN + url.pathname.slice(4), { method: 'POST', body: (await req.text()).slice(0, 800), headers: hs });
      return new Response(r.body, { status: r.status, headers: cab });
    }

    // 📸 LAS FOTOS PARA LOS VIDEOS (19/12/2026, bot/fotos_video.js): sólo el dueño, y lo comprueba el Worker con la sesión. La
    // imagen viaja en el cuerpo, ya recortada: el mismo tope que las demás (el Worker la vuelve a medir)
    if (url.pathname === '/api/fotos-video') {
      if (req.method !== 'POST') return new Response('no', { status: 405 });
      const cuerpo = await req.text();
      if (cuerpo.length > 1000000) return new Response('demasiado grande', { status: 413 });
      const hs = { 'content-type': 'application/json', accept: 'application/json', 'x-lg-ip': ipDe(req) };
      if (sesion(req)) hs['x-lg-ses'] = sesion(req);
      const r = await alBot(ORIGEN + '/fotos-video', { method: 'POST', body: cuerpo, headers: hs });
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' } });
    }
    // 🗳️ VOTAR LAS RIMAS DE UN VIDEO (19/12/2026, bot/voto_rimas.js): con la sesión, así que NUNCA por el borde. El audio
    // llega sellado (vence a las 2 h) y se reenvía con su Range, como el de los eventos grabados
    if (url.pathname === '/api/voto' || /^\/api\/voto\/(votar|enviar|dueno)$/.test(url.pathname)) {
      const post = url.pathname !== '/api/voto';
      if (req.method !== (post ? 'POST' : 'GET')) return new Response('no', { status: 405 });
      const hs = { accept: 'application/json', 'x-lg-ip': ipDe(req) };
      if (sesion(req)) hs['x-lg-ses'] = sesion(req);
      if (post) hs['content-type'] = 'application/json';
      const r = await alBot(ORIGEN + url.pathname.slice(4) + (post ? '' : url.search), { method: req.method, headers: hs, body: post ? (await req.text()).slice(0, 20000) : undefined });
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' } });
    }

    // 🎯 «BUSCO BATALLA» (29/11/2026, bot/busco.js): lo que ve quien mira, y entrar o salir de la cola. Con la sesión, así que
    // NUNCA por el borde. Apagado hasta los 3.000: contesta `on: false`
    if (url.pathname === '/api/busco' || url.pathname === '/api/busco/entrar' || url.pathname === '/api/busco/salir') {
      const post = url.pathname !== '/api/busco';
      if (req.method !== (post ? 'POST' : 'GET')) return new Response('no', { status: 405 });
      // sin cuenta es igual para todos: ésa sí va por el borde (15 s)
      if (!post && !sesion(req)) {
        return delBorde(ctx, url, 15, () => alBot(ORIGEN + '/busco', { headers: { accept: 'application/json' } }),
          { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' }, false);
      }
      const hs = { accept: 'application/json', 'x-lg-ip': ipDe(req) };
      if (sesion(req)) hs['x-lg-ses'] = sesion(req);
      if (post) hs['content-type'] = 'application/json';
      const r = await alBot(ORIGEN + url.pathname.slice(4), { method: req.method, headers: hs, body: post ? (await req.text()).slice(0, 500) : undefined });
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' } });
    }

    // 💼 POSTULARSE AL STAFF (27/12/2026, bot/postulaciones.js `rutaWeb()`): a dónde se puede, las tuyas, y mandar una. Con la sesión:
    // NUNCA por el borde. Apagado hasta la página nueva: contesta `on: false`
    if (url.pathname === '/api/postular') {
      if (req.method !== 'GET' && req.method !== 'POST') return new Response('no', { status: 405 });
      const hs = { accept: 'application/json', 'content-type': 'application/json', 'x-lg-ip': ipDe(req) };
      if (sesion(req)) hs['x-lg-ses'] = sesion(req);
      const r = await alBot(ORIGEN + '/postular', { method: req.method, headers: hs, body: req.method === 'POST' ? (await req.text()).slice(0, 6000) : undefined });
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' } });
    }

    // 📻 LA RADIO (27/12/2026, bot/radio.js): la lista por el borde, un minuto. `x-lg-ahora` es la hora buena, puesta en cada
    // respuesta: con el reloj de cada teléfono, cada uno oiría otra parte. El mando es del dueño, con su sesión
    if (url.pathname === '/api/radio') {
      if (req.method !== 'GET') return new Response('no', { status: 405 });
      return delBorde(ctx, url, 60, () => alBot(ORIGEN + '/radio', { headers: { accept: 'application/json' } }),
        { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store', 'x-lg-ahora': String(Date.now()) }, url.searchParams.has('r') && frescoPermitido(url.pathname));
    }
    // 📤 un audio del dueño, derecho a R2 (28/12/2026): el cuerpo no se lee acá
    if (url.pathname === '/api/radio/subir') {
      if (req.method !== 'POST' || !sesion(req)) return new Response('no', { status: req.method === 'POST' ? 401 : 405 });
      const r = await alBot(ORIGEN + '/radio/subir?canal=' + encodeURIComponent(url.searchParams.get('canal') || ''), { method: 'POST', body: req.body,
        headers: { 'content-type': req.headers.get('content-type') || '', 'content-length': req.headers.get('content-length') || '', 'x-lg-ses': sesion(req), 'x-lg-ip': ipDe(req) } });
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' } });
    }
    if (url.pathname === '/api/radio/mando') {
      if (req.method !== 'POST') return new Response('no', { status: 405 });
      const hs = { accept: 'application/json', 'content-type': 'application/json', 'x-lg-ip': ipDe(req) };
      if (sesion(req)) hs['x-lg-ses'] = sesion(req);
      const r = await alBot(ORIGEN + '/radio/mando', { method: 'POST', headers: hs, body: (await req.text()).slice(0, 1000) });
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' } });
    }

    // ⚙️ LO QUE CADA QUIEN ELIGE DE SU CUENTA (28/12/2026, bot/gustos.js): la lista de duplas es pública y va por el borde; lo
    // tuyo, con la sesión y nunca por ahí
    if (url.pathname === '/api/gustos/duplas') {
      if (req.method !== 'GET') return new Response('no', { status: 405 });
      return delBorde(ctx, url, 300, () => alBot(ORIGEN + '/gustos/duplas', { headers: { accept: 'application/json' } }),
        { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'public, max-age=60' }, false);
    }
    if (url.pathname === '/api/gustos' || url.pathname === '/api/gustos/copia') {
      const post = req.method === 'POST', copia = url.pathname === '/api/gustos/copia';
      if ((post && copia) || (!post && req.method !== 'GET')) return new Response('no', { status: 405 });
      const hs = { accept: 'application/json', 'x-lg-ip': ipDe(req) };
      if (sesion(req)) hs['x-lg-ses'] = sesion(req);
      if (post) hs['content-type'] = 'application/json';
      const r = await alBot(ORIGEN + url.pathname.slice(4), { method: req.method, headers: hs, body: post ? (await req.text()).slice(0, 1000) : undefined });
      const sale = { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' };
      if (copia && r.status === 200) sale['content-disposition'] = 'attachment; filename="mis-datos-under-legends.json"';
      return new Response(r.body, { status: r.status, headers: sale });
    }

    // 💬 LO QUE LE ESCRIBIERON A ALGUIEN EN SU PERFIL (28/12/2026): público, por el borde. ⚠️ `delBorde()` guarda por camino y no
    // por lo que va después del `?`: la clave va en el camino, o todos verían lo del primero
    if (url.pathname === '/api/comentarios-de') {
      const k = url.searchParams.get('k') || '';
      if (req.method !== 'GET' || !k || k.length > 80) return new Response('no', { status: 400 });
      return delBorde(ctx, new URL(url.origin + '/api/comentarios-de/' + encodeURIComponent(k)), 30,
        () => alBot(ORIGEN + '/avisos/comentarios-de?k=' + encodeURIComponent(k), { headers: { accept: 'application/json' } }),
        { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'public, max-age=20' }, false);
    }
    // 🛒 LOS TEMAS, LAS HISTORIAS PAGADAS Y «AVÍSAME» (28/12/2026, bot/extras.js): quién salió es público y va por el borde
    if (url.pathname === '/api/extras/historias') {
      if (req.method !== 'GET') return new Response('no', { status: 405 });
      return delBorde(ctx, url, 60, () => alBot(ORIGEN + '/extras/historias', { headers: { accept: 'application/json' } }),
        { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'public, max-age=60' }, false);
    }
    // 🏠 lo que faltaba en «Tu panel» (28/12/2026, bot/panel_extras.js): sólo POST, con tu sesión
    if (url.pathname === '/api/panel-extras' || url.pathname === '/api/acordar') {
      if (req.method !== 'POST') return new Response('no', { status: 405 });
      const hp = { accept: 'application/json', 'x-lg-ip': ipDe(req), 'content-type': 'application/json' };
      if (sesion(req)) hp['x-lg-ses'] = sesion(req);
      const r = await alBot(ORIGEN + url.pathname.slice(4), { method: 'POST', headers: hp, body: (await req.text()).slice(0, 1000) });
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' } });
    }
    if (url.pathname === '/api/extras') {
      const post = req.method === 'POST';
      if (!post && req.method !== 'GET') return new Response('no', { status: 405 });
      const hs = { accept: 'application/json', 'x-lg-ip': ipDe(req) };
      if (sesion(req)) hs['x-lg-ses'] = sesion(req);
      if (post) hs['content-type'] = 'application/json';
      const r = await alBot(ORIGEN + '/extras', { method: req.method, headers: hs, body: post ? (await req.text()).slice(0, 500) : undefined });
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' } });
    }

    // ✒️ UN TAG PARA CADA QUIEN (27/12/2026, bot/tag_propio.js): los puestos son públicos y van por el borde; lo tuyo, con la
    // sesión y nunca por ahí. Apagado hasta la página nueva: contesta `on: 0`
    // 📷 las historias de las últimas 24 horas (28/12/2026, bot/mi_historia.js): iguales para todos, un minuto en el borde
    if (url.pathname === '/api/historias-hoy') {
      if (req.method !== 'GET') return new Response('no', { status: 405 });
      return delBorde(ctx, url, 60, () => alBot(ORIGEN + '/avisos/historias-hoy', { headers: { accept: 'application/json' } }),
        { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'public, max-age=30' }, false);
    }
    if (url.pathname === '/api/tag-propio/todos') {
      if (req.method !== 'GET') return new Response('no', { status: 405 });
      return delBorde(ctx, url, 300, () => alBot(ORIGEN + '/tag-propio/todos', { headers: { accept: 'application/json' } }),
        { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'public, max-age=60' }, false);
    }
    if (url.pathname === '/api/tag-propio') {
      const post = req.method === 'POST';
      if (!post && req.method !== 'GET') return new Response('no', { status: 405 });
      const hs = { accept: 'application/json', 'x-lg-ip': ipDe(req) };
      if (sesion(req)) hs['x-lg-ses'] = sesion(req);
      if (post) hs['content-type'] = 'application/json';
      const r = await alBot(ORIGEN + '/tag-propio', { method: req.method, headers: hs, body: post ? (await req.text()).slice(0, 2000) : undefined });
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' } });
    }

    // 🎁 LOS PREMIOS POR SEGUIR NUESTRAS REDES (27/12/2026, bot/redes_premio.js): cuáles sigues y qué escalón cobras. Con la
    // sesión: NUNCA por el borde. Apagado de fábrica: contesta `on: 0`
    if (url.pathname === '/api/redes-premio') {
      const post = req.method === 'POST';
      if (!post && req.method !== 'GET') return new Response('no', { status: 405 });
      // sin cuenta es igual para todos: ésa sí va por el borde (60 s)
      if (!post && !sesion(req)) {
        return delBorde(ctx, url, 60, () => alBot(ORIGEN + '/redes-premio', { headers: { accept: 'application/json' } }),
          { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' }, url.searchParams.has('r') && frescoPermitido(url.pathname));
      }
      const hs = { accept: 'application/json', 'x-lg-ip': ipDe(req) };
      if (sesion(req)) hs['x-lg-ses'] = sesion(req);
      if (post) hs['content-type'] = 'application/json';
      const r = await alBot(ORIGEN + '/redes-premio', { method: req.method, headers: hs, body: post ? (await req.text()).slice(0, 500) : undefined });
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' } });
    }

    // 🙋 ANOTARSE A UN EVENTO (27/12/2026, bot/anotarse.js): lo tuyo, anotarte y bajarte. Con la sesión: NUNCA por el borde.
    // Apagado hasta la página nueva: contesta `on: 0`
    if (url.pathname === '/api/anotarse' || url.pathname === '/api/anotarse/anotar' || url.pathname === '/api/anotarse/bajar') {
      const post = url.pathname !== '/api/anotarse';
      if (req.method !== (post ? 'POST' : 'GET')) return new Response('no', { status: 405 });
      // sin sesión la respuesta es la misma para todos («está prendido»): ésa sí va por el borde, un minuto
      if (!post && !sesion(req)) {
        return delBorde(ctx, url, 60, () => alBot(ORIGEN + '/anotarse', { headers: { accept: 'application/json' } }),
          { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' }, false);
      }
      const hs = { accept: 'application/json', 'x-lg-ip': ipDe(req) };
      if (sesion(req)) hs['x-lg-ses'] = sesion(req);
      if (post) hs['content-type'] = 'application/json';
      const r = await alBot(ORIGEN + url.pathname.slice(4), { method: req.method, headers: hs, body: post ? (await req.text()).slice(0, 2000) : undefined });
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' } });
    }

    // 🔁 LOS QUE VUELVEN (28/11/2026, bot/regreso.js): tus revanchas y tu crew, y el llamado. Con la sesión de quien mira
    // (cada uno ve lo suyo), así que NUNCA por el borde. Apagado hasta el sí de Dlx: contesta `on: false`
    if (url.pathname === '/api/regreso' || url.pathname === '/api/regreso/llamar') {
      const post = url.pathname === '/api/regreso/llamar';
      if (req.method !== (post ? 'POST' : 'GET')) return new Response('no', { status: 405 });
      // sin cuenta es igual para todos: ésa sí va por el borde (60 s)
      if (!post && !sesion(req)) {
        return delBorde(ctx, url, 60, () => alBot(ORIGEN + '/regreso', { headers: { accept: 'application/json' } }),
          { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' }, false);
      }
      const hs = { accept: 'application/json', 'x-lg-ip': ipDe(req) };
      if (sesion(req)) hs['x-lg-ses'] = sesion(req);
      if (post) hs['content-type'] = 'application/json';
      const r = await alBot(ORIGEN + url.pathname.slice(4), { method: req.method, headers: hs, body: post ? (await req.text()).slice(0, 2000) : undefined });
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'no-store' } });
    }

    // 🎧 «AHORA MISMO» (28/11/2026): las llamadas públicas de los socios, con números (bot/ahora.js). La página pregunta cada
    // minuto con la pestaña a la vista; 30 s en el borde: mucha gente mirando son pocos pedidos al Worker
    if (url.pathname === '/api/ahora') {
      if (req.method !== 'GET') return new Response('no', { status: 405 });
      return delBorde(ctx, url, 30, () => alBot(ORIGEN + '/ahora', { method: 'GET', headers: { accept: 'application/json' } }),
        { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'public, max-age=20' }, url.searchParams.has('r') && frescoPermitido(url.pathname));
    }

    // 🎬 LAS MEJORES RIMAS DE CADA VIDEO (27/12/2026, bot/voto_rimas.js): el video, el segundo, el perfil y la nota. Cambia
    // cuando se publica un video, así que diez minutos en el borde alcanzan. Apagado contesta `on: 0`
    if (url.pathname === '/api/minutazos') {
      if (req.method !== 'GET') return new Response('no', { status: 405 });
      return delBorde(ctx, url, 600, () => alBot(ORIGEN + '/minutazos', { method: 'GET', headers: { accept: 'application/json' } }),
        { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'public, max-age=300' }, false);
    }

    if (url.pathname === '/api/lobby') {
      if (req.method !== 'GET') return new Response('no', { status: 405 });
      // El Worker sirve el lobby como HTML; lo que hace falta acá es el
      // json crudo. `?json=1` se lo pide (ver `/lobby` en worker.js).
      // ⚡ por el borde de verdad: ver `delBorde()` (el `cf.cacheTtl` de antes no guardaba nada)
      const pedir = () => alBot(ORIGEN + '/lobby?json=1', { method: 'GET', headers: { accept: 'application/json' } });
      // ⚠️ 60 s DE CACHE Y `stale-while-revalidate`: el ciclo escribe una
      // vez por hora, pero la cuenta atrás corre en el navegador, así que
      // una copia de hace un minuto no atrasa el contador ni un segundo.
      //
      // 🔴 EL `stale-while-revalidate` ERA 600 Y ESO ENGAÑA MIRANDO. Dlx
      // reportó el 24/09/2026 que la tarjeta de Makma seguía vieja y que
      // le salía la de Servidor: las dos cosas eran ESTE encabezado. La
      // carta ya estaba redibujada y el payload ya ofrecía su Temporada —
      // su navegador estaba sirviendo una copia de hasta **diez minutos**
      // mientras revalidaba por detrás.
      //
      // ⚠️ Diez minutos está bien para un dato que cambia cada media hora
      // y está MAL cuando alguien está mirando si un arreglo llegó: la
      // página se ve rota y no lo está. 120 s conserva casi toda la
      // ganancia —la segunda visita sigue siendo instantánea— y deja de
      // mostrar un mundo de hace diez minutos.
      return delBorde(ctx, url, 60, pedir, { 'content-type': 'application/json; charset=utf-8', ...SEGURO,
        'cache-control': 'public, max-age=60, stale-while-revalidate=120' }, false, true);
    }

    // 🔑 LOS PERFILES, por el mismo camino que el lobby: el Worker los lee
    // de KV y acá se reenvían. Se piden sólo al abrir un perfil.
    // el calendario para Google y Apple (webcal): el Worker lo tiene en KV
    if (url.pathname === '/api/calendario.ics' || url.pathname === '/calendario.ics') {
      return delBorde(ctx, url, 600, () => alBot(ORIGEN + '/calendario.ics', { headers: { accept: 'text/calendar' } }),
        { 'content-type': 'text/calendar; charset=utf-8', ...SEGURO, 'cache-control': 'public, max-age=900' }, false);
    }
    // «Mi cuenta» con Discord: el permiso va al Worker, que le pregunta a Discord
    if (CUENTA[url.pathname]) {
      if (req.method !== 'POST') return new Response('no', { status: 405 });
      const cuerpo = await req.text();
      // las redes elegidas viajan en el cuerpo: 2 KB alcanzan de sobra
      if (cuerpo.length > 2048) return new Response('grande', { status: 413 });
      // 🔁 «¿quién soy?» (`recordarQuien()` de cuenta.js) sin sesión: se contesta acá, sin gastar un pedido del Worker por visita
      if (url.pathname === '/api/cuenta' && !sesion(req) && cuerpo.indexOf('"token"') < 0) {
        return new Response('{"error":"sesion"}', { status: 401, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SEGURO } });
      }
      const hs = { 'content-type': 'application/json', 'x-lg-ip': ipDe(req) };
      if (sesion(req)) hs['x-lg-ses'] = sesion(req);
      const r = await alBot(ORIGEN + CUENTA[url.pathname], { method: 'POST', body: cuerpo, headers: hs });
      const vuelta = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SEGURO };
      // la sesión: el Worker la abre (entrar) o la cierra (salir) con su cookie
      if (r.headers.get('set-cookie')) vuelta['set-cookie'] = r.headers.get('set-cookie');
      return new Response(r.body, { status: r.status, headers: vuelta });
    }
    // 🔑 las llaves viejas, a pedido: ver `llaveVieja()` en app.js. Y el muro
    // de Publicaciones (28/09/2026): ver `pedirMuro()`
    // 🏟️ y el detalle de las ligas (14/10/2026): las fechas y el flyer de cada una, al abrir Ligas
    if (url.pathname === '/api/perfiles' || url.pathname === '/api/llaves' || url.pathname === '/api/muro' ||
        url.pathname === '/api/ligas' || url.pathname === '/api/salon' || url.pathname === '/api/tags' || url.pathname === '/api/semanas'
        || url.pathname === '/api/competencias' || url.pathname === '/api/duelos' || url.pathname === '/api/calendario'
        || url.pathname === '/api/divisiones') {
      if (req.method !== 'GET') return new Response('no', { status: 405 });
      // ⚡ por el borde de verdad: ver `delBorde()`
      return delBorde(ctx, url, 60, () => alBot(ORIGEN + url.pathname.slice(4), { method: 'GET', headers: { accept: 'application/json' } }),
        { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'public, max-age=60, stale-while-revalidate=120' }, false,
        BUENAS.has(url.pathname));
    }

    // 🧑 LAS CARAS DE QUIENES QUEDAN FUERA DE LA TABLA (29/11/2026): eran `avs` del lobby, y se fueron a su ruta porque el
    // lobby se pasó de su tope por cuarta vez por ellas (`CLAVE_CARAS` de bot/subir_web.py). Cambian poco —cuando entra
    // alguien nuevo o cambia su foto— y la página las guarda un día y las vuelve a pedir sólo si cambió su huella
    // (`caras_v` del lobby, `pedirCaras()` de datos.js): 10 minutos en el borde alcanzan, y le ahorran al Worker los
    // pedidos de todas las pestañas que abren a la vez. Datos públicos: viajaban en el lobby
    if (url.pathname === '/api/caras') {
      if (req.method !== 'GET') return new Response('no', { status: 405 });
      return delBorde(ctx, url, 600, () => alBot(ORIGEN + '/caras', { method: 'GET', headers: { accept: 'application/json' } }),
        { 'content-type': 'application/json; charset=utf-8', ...SEGURO, 'cache-control': 'public, max-age=600' }, false, BUENAS.has(url.pathname));
    }

    // `/lobby` era la ruta de antes. Se conserva como redirección: es la
    // que está en los commits y en cualquier link ya pasado.
    if (url.pathname === '/lobby' || url.pathname === '/lobby/') {
      return Response.redirect(url.origin + '/', 301);
    }

    // Todo lo demás son los archivos de `bot/paginas/`. En modo avanzado
    // el `_worker.js` recibe TODO, así que hay que pasarle la pelota a
    // los estáticos a mano — si no, la página no existe.
    return env.ASSETS.fetch(req);
  },
};
