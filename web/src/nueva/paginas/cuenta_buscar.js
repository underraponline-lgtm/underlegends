// El buscador de Ajustes (dibujo final, cuenta.html): entiende lo que la gente escribe («no veo bien», «me hackearon»), aguanta
// faltas y tildes, y lleva a la fila exacta. Las palabras de cada fila están en `BF`; las filas, en `FILAS`: `[cuadro, título, texto]`.
// ⚠️ Si se agrega o se cambia de nombre una fila en `cuenta_ajustes.jsx`, va también aquí: sin eso el buscador abre su cuadro, pero no la señala.
const sin = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const EJEMPLOS = ['No veo bien', 'Que no suene nada', 'Me hackearon', 'Se me olvidan los eventos'];
const FILAS = [
  ["perfil", "Tu nombre en la Liga", ""],
  ["perfil", "Tu frase, hasta 80 letras", ""],
  ["perfil", "Instagram", ""],
  ["perfil", "YouTube", ""],
  ["perfil", "TikTok", ""],
  ["perfil", "Tu música", ""],
  ["perfil", "Tu nombre en los servidores", ""],
  ["estilo", "Tus estilos de juego", "Hasta tres. Salen al costado de tu tarjeta"],
  ["estilo", "Emblemas", "Los que muestras junto a tu nombre"],
  ["estilo", "Tu título", "Los que te dio el Pase"],
  ["estilo", "Looks guardados", "TAG, marco y fondo juntos, para cambiarlos de una"],
  ["fondo", "En tu perfil", ""],
  ["fondo", "Cuando te toca batalla", ""],
  ["fondo", "Subir o cambiar tu imagen", "Pasa por una revisión antes de verse"],
  ["videos", "Agrega una batalla tuya", ""],
  ["videos", "Los que ya mandaste", "Mira cómo quedó cada uno"],
  ["videos", "Un video no es mío", "Dínoslo y lo quitamos"],
  ["ciudad", "Ciudad", ""],
  ["ciudad", "Avisarme de plazas cerca", "Cuando se arme una en tu ciudad"],
  ["servidor", "Cambiar de servidor", "Te preguntamos antes de confirmar"],
  ["crew", "Ver la crew", "Su semana y sus puntos"],
  ["crew", "Recibir invitaciones de otras crews", ""],
  ["crew", "Salir de la crew", "Te preguntamos antes"],
  ["siguiendo", "Sigues a", "Raperos, servidores y organizadores"],
  ["siguiendo", "Gente que te puede gustar", "Rivales y compañeros de tus eventos"],
  ["retos", "Quién te puede retar", ""],
  ["retos", "Cuándo sueles rapear", ""],
  ["retos", "Busco dupla", "Sales en la lista de quien busca pareja"],
  ["bloqueados", "Bloquear a alguien", ""],
  ["pagina", "Tu tema", "Puesto"],
  ["pagina", "Color principal", ""],
  ["pagina", "Color de apoyo", ""],
  ["pagina", "Fondo de la página", ""],
  ["lobby", "Lo primero que ves", ""],
  ["lobby", "Videos y cortos", ""],
  ["lobby", "Publicaciones de la gente", ""],
  ["lobby", "Plazas cerca", ""],
  ["lobby", "Busca rival", ""],
  ["avisos", "Cuando te toca", "El momento de tu batalla"],
  ["avisos", "Antes de cada evento", "De los eventos donde te anotaste"],
  ["avisos", "Eventos nuevos de tus servidores", "Al minuto de que un servidor anuncia uno"],
  ["avisos", "Tus resultados", "Puntos, insignias y puesto"],
  ["avisos", "Si te retan o te contestan la hora", ""],
  ["avisos", "Si alguien te comenta o te sigue", ""],
  ["avisos", "Tu racha y tus Drops", "Antes de que pierdas la racha"],
  ["avisos", "Con cuánto tiempo", ""],
  ["avisos", "No molestar", ""],
  ["accesibilidad", "Tamaño de la letra", ""],
  ["accesibilidad", "Letra más fácil de leer", "Más ancha, más separada y sin títulos apretados"],
  ["accesibilidad", "Más contraste", "Letras y bordes más marcados"],
  ["accesibilidad", "Colores para daltonismo", "Verde y rojo pasan a azul y naranja"],
  ["accesibilidad", "Sin imágenes detrás de la letra", "El texto queda sobre un color liso"],
  ["accesibilidad", "Subrayar los enlaces", ""],
  ["accesibilidad", "Menos animaciones", "Quita las animaciones"],
  ["accesibilidad", "Botones más grandes", "Más fáciles de tocar"],
  ["accesibilidad", "Esconder los círculos flotantes", "La radio y los premios dejan de flotar"],
  ["accesibilidad", "Que nada suene solo", "Ni la radio ni los videos"],
  ["accesibilidad", "Subtítulos en los videos", "Cuando el video los tenga"],
  ["radio", "Radio", ""],
  ["radio", "Canal al abrir", ""],
  ["radio", "Volumen al empezar", ""],
  ["radio", "Sonidos", "El de la entrada, los botones, los Drops y la ruleta"],
  ["datos", "Que los videos empiecen solos", ""],
  ["datos", "Gastar menos internet", "Sin imágenes ni videos de fondo"],
  ["hora", "Idioma", ""],
  ["hora", "Reloj", ""],
  ["hora", "Elegir otra zona", "Tomamos la de tu teléfono o computadora"],
  ["instalar", "Instalarla aquí", "Queda con su ícono y casi no ocupa"],
  ["premium", "Lo que te da", "Todo, en una página"],
  ["premium", "Elegir mi letra", "La de tu nombre"],
  ["privacidad", "Quién puede comentarme", ""],
  ["privacidad", "Bajar mis datos", "Todo lo que la Liga guarda de ti"],
  ["privacidad", "Mis datos", "Qué guarda la Liga de ti y cómo borrarlo"],
  ["seguridad", "Avisarme si entran en otro dispositivo", ""],
  ["seguridad", "Cerrar mi cuenta aquí", "Vuelves a entrar cuando quieras"],
  ["seguridad", "Olvidar este dispositivo", "Borra de aquí quién eres, tus ajustes y tus avisos. Tu cuenta no se toca"],
  ["seguridad", "Borrar mi cuenta", "Borra tus tarjetas, tu foto y todo lo tuyo. No se puede deshacer"],
  ["algo-mal", "Pedir ayuda", "Un resultado, un premio, tu país o un video"],
  ["algo-mal", "Cómo funciona la Liga", "La guía completa"],
  ["algo-mal", "Volver a ver la introducción", "Desde el principio"],
  ["algo-mal", "Novedades", "Lo que cambió en la página"],
  ["algo-mal", "Términos", "Las reglas de la página"],
  ["privacidad", "No publicar mis batallas", ""],
  ["privacidad", "Ocultar mi foto", ""],
  ["privacidad", "Usar una foto mía en los videos", ""],
  ["privacidad", "Dejar que la Liga comente con mi foto", ""],
  ["privacidad", "Publicar lo mío solo", ""],
  ["privacidad", "Mostrar cuando estoy rapeando", ""],
  ["seguridad", "Cerrar mi cuenta en los demás dispositivos", ""],
  ["algo-mal", "Cambiar de país", ""],
  ["algo-mal", "Recuperar una cuenta de antes", ""],
  ["siguiendo", "Te siguen", ""],
  ["premium", "Ver qué trae", ""],
];
const BF = {
'Tu nombre en la Liga':'nombre aka apodo nick alias llamo sobrenombre renombrar usuario mal escrito',
'Tu frase, hasta 80 letras':'frase bio biografia descripcion lema acerca presentacion estado',
'Instagram':'instagram ig insta red redes social sociales enlace link','YouTube':'youtube yt canal red redes social enlace link suscriptores','TikTok':'tiktok tik tok red redes social enlace link',
'Tus estilos de juego':'estilo flow punchline metricas replica rapeo tecnica','Emblemas':'emblema insignia medalla icono logro mostrar','Tu título: Del Pase':'titulo debajo rango texto','Looks guardados':'look marco efecto tag conjunto guardar apariencia',
'En tu perfil':'fondo imagen portada banner perfil decorar foto escenario','Cuando te toca batalla':'fondo imagen batalla versus vs escenario','Subir o cambiar tu imagen':'premium subir imagen foto fondo galeria propia personalizar',
'Agrega una batalla tuya':'video batalla grabacion agregar subir enlace','Los nueve que ya salen':'video quitar ajeno equivocado sale aparece soy ese mio otro',
'Cambiar de servidor':'servidor comunidad casa mudarme otro ffa represento','Ver la crew':'crew equipo grupo integrantes miembros','Salir de la crew':'salir dejar abandonar irme crew equipo grupo renunciar',
'Sigues a 12':'sigo siguiendo seguidos dejar seguir amigos','Te siguen 8':'seguidores siguen sigue quien fans amigos','Gente que te puede gustar':'gente conocer sugerencias rivales amigos recomendar',
'Cuando te toca':'aviso notificacion avisar turno toca batalla llegan alerta campana molesta mandan mandar mensajes manden sonar','Antes de cada evento':'aviso notificacion recordatorio recordar olvido tarde minutos antes evento alarma','Eventos nuevos de tus servidores':'aviso notificacion evento nuevo torneo compe enterarme spam mandan mandar mensajes manden publicidad','Tus resultados':'aviso notificacion resultado puntos gane puesto','Si alguien te comenta o te sigue':'aviso notificacion comentario seguidor escriben',
'Estilos listos':'premium tema apariencia estilo personalizar decorar bonita diferente look skin','Base':'tema modo oscuro claro noche dia negro blanco brillo oscura clara','Color principal':'color rosa tema botones cambiar personalizar','Color de apoyo':'color verde segundo tema personalizar','Tu tema':'color colores servidor tema temas fondo escena personalizar ffa dra snk apariencia','Fondo de la página':'fondo imagen pagina negro liso foto decorar',
'Lo primero que ves':'lobby inicio orden primero portada arriba','Videos y cortos':'lobby esconder ocultar cortos reels','Publicaciones de la gente':'lobby esconder ocultar muro','Plazas cerca':'lobby esconder ocultar plazas','Busca rival':'lobby esconder ocultar',
'Si te retan o te contestan la hora':'aviso notificacion reto retan contesta','Tu racha y tus Drops':'aviso notificacion racha perder drops','Con cuánto tiempo':'aviso minutos antes hora adelantado temprano recordatorio','No molestar':'silencio molestar noche dormir horario callar aviso notificacion madrugada',
'Letra más fácil de leer':'letra leer dislexia dislexico cuesta apretada separada legible fuente','Sin imágenes detrás de la letra':'fondo imagen quitar distrae leer liso','Subrayar los enlaces':'enlaces links subrayar distinguir','Botones más grandes':'boton botones grande dedo tocar equivoco aprieto pequeño','Esconder los círculos flotantes':'circulo circulos flotante estorba tapan molesta esconder quitar premios','Más tiempo para leer los avisos':'rapido alcanzo leer tiempo aviso desaparece lento','Subtítulos en los videos':'subtitulos sordo oigo escucho letra video texto',
'Canal al abrir':'canal radio beats rimas temas empezar','Volumen al empezar':'volumen alto bajo bajito fuerte radio musica',
'Que los videos empiecen solos':'video automatico solo reproducir empiezan autoplay parar','Gastar menos internet':'internet datos megas gasta lento carga wifi ahorrar plan señal','Idioma':'idioma ingles english lenguaje español traducir language',
'Ciudad':'ciudad ubicacion vivo mudé mude cerca plaza','Avisarme de plazas cerca':'aviso notificacion plaza cerca ciudad','Tu música':'spotify soundcloud musica cancion tema enlace link artista','Recibir invitaciones de otras crews':'invitacion invitar crew invitan',
'Quién te puede retar':'reto retar retan retarme rival nadie batalla','Cuándo sueles rapear':'horario hora cuando suelo tarde noche disponible','Busco dupla':'dupla pareja compañero equipo 2vs2','Bloquear a alguien':'bloquear bloquea acoso molesta molestando insulta hater quitar',
'Mostrar cuando estoy rapeando':'conectado linea invisible ocultar rapeando estado','Avisarme si entran en otro dispositivo':'seguridad aviso entrar dispositivo hackeo','Radio':'radio musica cancion quitar apagar callar silenciar parar estorba molesta esconder mover circulo sonando','Sonidos':'sonido ruido efectos callar silenciar mudo volumen molesta silencio',
'Tamaño de la letra':'letra texto grande chico chica chiquita pequeño pequeña agrandar tamaño veo ver leo leer vista lentes ojos zoom ciego borroso','Más contraste':'contraste veo ver leer distingo claro vista bordes ciego apagado','Colores para daltonismo':'daltonismo daltonico color rojo verde confundo distingo veo','Menos animaciones':'movimiento animacion mueve marea mareo mareado lento lenta traba laggea rapido epilepsia quieto','Que nada suene solo':'suena suene sonido solo automatico musica ruido callar silenciar silencio mudo autoplay video',
'Reloj':'reloj hora formato militar am pm 24 12 13 15 18 20','Elegir otra zona':'zona horaria hora pais viaje equivocada diferente mal adelantada atrasada',
'Instalarla aquí':'instalar app aplicacion descargar bajar celular telefono icono inicio escritorio',
'Lo que te da':'premium beneficios pagar gratis precio ventajas','Elegir mi letra':'premium letra fuente tipografia nombre bonita','Ver qué trae':'premium beneficios probar gratis precio ventajas',
'No publicar mis batallas':'batalla batallas video videos youtube redes instagram tiktok publicar publicada privado privacidad verguenza grabar graban grabacion salir sacar quitar esconder ocultar oir','Ocultar mi foto':'ocultar foto cara avatar inicial privacidad esconder quitar','Dejar que la Liga comente con mi foto':'comentario comentarios simulado cara foto privacidad','Usar una foto mía en los videos':'foto cara privacidad salir video silueta esconder ocultar mostrar','Publicar lo mío solo':'publicar publica muro compartir automatico privado privacidad ocultar esconder batallas victorias resultados','Quién puede comentarme':'comentario comentar comenten amigos molestan insultan acoso bloquear privado odio hater privacidad escribirme',
'Cerrar mi cuenta en los demás dispositivos':'hackearon hackeo robaron robo cuenta otro telefono celular computadora dispositivo sesion cerrar abierta perdi seguridad contraseña entraron','Bajar mis datos':'datos descargar copia informacion privacidad saben guardan','Borrar mi cuenta':'borrar eliminar cuenta desaparecer cerrar irme siempre borrarme abandonar quiero dejar retirarme',
'Pedir ayuda':'ayuda error problema falla puntos resultado mal faltan quitaron premio llego soporte reclamo reportar contacto pais bandera equivocado corregir humano persona funciona cuenta perdi','Cómo funciona la Liga':'guia funciona reglas entiendo aprender explicacion','Volver a ver la introducción':'introduccion tutorial empezar principio otra vez','Novedades y términos':'novedades cambios actualizacion terminos reglas condiciones legal'};
Object.assign(BF, {
  "Cambiar de país": "pais bandera nacionalidad equivocado mal cambiar mudarme argentina chile colombia mexico",
  "Recuperar una cuenta de antes": "hackearon hackeo robaron robo perdi perdida recuperar vieja anterior antes entrar acceso",
  "Tu nombre en los servidores": "apodo servidor numero letra tag discord",
  "Tu música": "spotify musica canciones soundcloud artista",
  "Los que ya mandaste": "video enviado mandado revision",
  "Un video no es mío": "video ajeno equivocado soy ese mio otro quitar",
  "Tu tema": "tema color colores oscuro claro fondo apariencia personalizar decorar pagina",
  "Color principal": "color colores personalizar decorar",
  "Color de apoyo": "color colores personalizar decorar",
  "Fondo de la página": "fondo imagen personalizar decorar pagina",
  "Volumen al empezar": "volumen alto bajo radio musica sonido",
  "Olvidar este dispositivo": "prestado ajeno publico computadora compartida olvidar borrar",
  "Cerrar mi cuenta aquí": "salir cerrar sesion desconectar logout",
  "Mis datos": "datos informacion privacidad borrar guardan",
  "Sigues a": "sigo siguiendo seguidos dejar seguir amigos",
  "Te siguen": "seguidores siguen sigue quien fans amigos",
  "Tu título": "titulo debajo rango texto",
  "Ciudad": "ciudad donde vivo ubicacion plazas cerca mudarme",
  "Avisarme de plazas cerca": "plaza plazas cerca ciudad aviso",
  "Novedades": "novedades cambios actualizacion nuevo",
  "Términos": "terminos reglas condiciones legal"
});
/** Lo que se busca aquí y vive en otra página: `[título, dónde, ruta, palabras]` */
const FUERA = [
  ['Tu foto y tus tarjetas', 'Inventario', 'inventario', 'foto avatar tarjeta carta imagen perfil marco efecto tag animada subir'],
  ['Tus puntos y tu Pase', 'Pase', 'pase', 'puntos nivel pase misiones tareas'],
  ['Salir de mi cuenta', 'Tu cuenta', '!salir', 'salir salgo salirme cerrar sesion desconectar deslogear cuenta logout otra'],
];
const VACIAS = new Set('liga diga digan estar usar uso aun todavia nunca mucho mas menos bien gracias hola a al algo alguien algun alguna aqui asi ayudame cambia cambiar cambio como con cosa cosas cual cuando de deja dejar del desde donde el ella en entre es esa ese eso esta este esto estoy hace hacer hago hay haya la las le les llama lo los me mi mia mio mis muy necesito ni no nos o pagina para pero pon poner ponerle ponga por porque puede puedo pues q que quiero quien quitar quita quitarle saber se sea ser si sin sobre son soy su sus te tener tengo ti todo todos tu tus un una uno va veces voy web y ya yo'.split(' '));
const trozos = (t) => sin(t).toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim().split(' ').filter(Boolean);
/** Cuántas letras cambian entre dos palabras (con las que se cruzan) */
const lejos = (a, b) => {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let p = [...Array(b.length + 1).keys()], pp;
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1] ? 1 : 0));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1);
    }
    pp = p; p = c;
  }
  return p[b.length];
};
const parecidas = (a, q) => (a === q ? 3 : a.length > 2 && q.length > 2 && (a.startsWith(q) || (q.startsWith(a) && a.length > 3)) ? 2.4
  : a.length > 4 && q.length > 4 && a.slice(0, 5) === q.slice(0, 5) ? 2 : q.length > 3 && a.length > 3 && lejos(a, q) <= (Math.min(q.length, a.length) > 7 ? 2 : 1) ? 1.5 : 0);
// frases que no salen palabra por palabra: van primero
const FRASES = [[/premium/, 'Lo que te da', 'Ver qué trae'], [/corto de vista|miope/, 'Tamaño de la letra'], [/ruid(o|it)/, 'Sonidos'], [/(otro|nuevo) nombre|nombre nuevo/, 'Tu nombre en la Liga'],
  [/quien(es)? me sigue/, 'Te siguen'], [/ya no quiero (estar|seguir|mas)|(retirar|salir|ir|borrar)me de la (liga|pagina)/, 'Borrar mi cuenta'], [/hacke|robaron|perdi (mi|la) cuenta/, 'Recuperar una cuenta de antes'], [/\b(pais|bandera)\b/, 'Cambiar de país'],
  [/premio|banea|banear|suspend|sancion|expulsa/, 'Pedir ayuda'], [/bloquea/, 'Bloquear a alguien'], [/\bmi (foto|avatar|imagen)\b/, 'Tu foto y tus tarjetas'], [/no (es|son) mi[oa]s?|no soy yo/, 'Un video no es mío'],
  [/\b(avisos?|notific\w+)$/, 'Cuando te toca'], [/volumen/, 'Volumen al empezar'], [/^(personaliza\w*|decorar) .*|cambiar.* color/, 'Tu tema'], [/\bing(l|r)es\b|english/, 'Idioma']];

/** `cuadros`: `[{ id, t, gt }]`, los que esta persona tiene hoy. Devuelve la función que busca: `(texto) => [{ t, d, c, ir }]`, hasta cinco */
export function buscador(cuadros) {
  const C = new Map(cuadros.map((c) => [c.id, c])), L = [];
  FILAS.forEach(([c, t, d]) => {
    const q = C.get(c);
    if (!q) return;
    L.push({ t, c, d: q.gt + ', ' + q.t, w: [...trozos(t).filter((z) => !VACIAS.has(z)).map((z) => [z, 1.35]), ...trozos(BF[t] || '').map((z) => [z, 1]), ...trozos(q.t).map((z) => [z, 0.75]),
      ...trozos(d).filter((z) => !VACIAS.has(z) && z.length > 3).map((z) => [z, 0.6])] });
  });
  FUERA.forEach(([t, d, ir, p]) => L.push({ t, d, ir, w: [...trozos(t).map((z) => [z, 1.2]), ...trozos(p).map((z) => [z, 1])] }));
  const busca = (texto) => {
    let q = trozos(texto);
    const u = q.filter((x) => !VACIAS.has(x) && x.length > 1);
    if (u.length) q = u;
    if (!q.length) return [];
    const M = q.map((z) => L.map((e) => e.w.reduce((m, [a, p]) => Math.max(m, parecidas(a, z) * p), 0)));
    const P = M.map((m) => 1 / Math.sqrt(Math.max(1, m.filter((v) => v > 1.4).length)));
    return L.map((e, n) => ({ e, n: M.reduce((s, m, k) => s + m[n] * (0.35 + P[k]), 0) / q.length, c: M.filter((m) => m[n] > 0.9).length / q.length }))
      .filter((x) => x.c >= 0.3 && x.n > 0.34).map((x) => ({ ...x, n: x.n * (0.5 + x.c / 2) })).sort((a, b) => b.n - a.n).filter((x, k, a) => x.n > a[0].n * 0.5).slice(0, 5).map((x) => x.e);
  };
  return (texto) => {
    const s = trozos(texto).join(' '), p = FRASES.find((x) => x[0].test(s)), R = busca(texto), e = p && L.find((x) => p.indexOf(x.t) > 0);
    return e ? [e, ...R.filter((x) => x !== e)].slice(0, 5) : R;
  };
}
