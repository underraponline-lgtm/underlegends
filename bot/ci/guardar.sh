#!/usr/bin/env bash
# ════════════════════════════════════════════════════════════════════
# GUARDAR LO QUE SOBREVIVE ENTRE CORRIDAS: el sello, los pools y los
# respaldos de identidad.
#
# 🔴 VIVE EN UN ARCHIVO Y NO EN EL `.yml` PORQUE LO LLAMAN DOS TRABAJOS.
# Desde el 24/09/2026 el ciclo está partido en `escuchar` (cada media
# hora, barato) y `dibujar` (sólo cuando hay algo, caro), y los dos
# tienen que commitear. Copiar estas 130 líneas en los dos lugares es
# exactamente la forma que este repo documenta cinco veces —el rango en
# cinco sitios, `escudo()` escrito tres— y que siempre termina igual:
# una copia se queda vieja y nadie se entera.
#
# Se llama así, desde el workflow:
#     bash bot/ci/guardar.sh
# ════════════════════════════════════════════════════════════════════
set -euo pipefail

# 🔴 LOS POOLS TAMBIEN, Y NO ES OPCIONAL. El paso 1 los
# **reescribe** desde el Sheet en cada corrida y estan
# trackeados, asi que dejarlos sin commitear tiene dos costos:
#
#  · `git pull --rebase --autostash` tiene que hacer stash y
#    pop de archivos de 200 KB. Si el pop conflictua, el pull
#    falla, el push no ocurre y **el sello se pierde despues de
#    haber subido las cartas** — trabajo hecho que la proxima
#    corrida repite entera.
#  · el repo empieza a mentir. `CLAUDE.md` dice que `datos/` es
#    la unica fuente de verdad; con los pools viejos ahi, quien
#    clone y corra algo local dibuja con datos de otro dia.
#
# Commitearlos hace el rebase limpio y mantiene el repo cierto.
# El diff es grande sólo cuando el Sheet cambió, que es
# exactamente cuando queremos que quede registrado.
#
# 🔴 `canales_llaves.json` TAMBIEN, Y SIN EL LA OPTIMIZACION NO
# EXISTE. Es la memoria de en que canales aparecen llaves: sin
# commitearla, cada corrida arranca sin memoria, cae al barrido
# completo —48 s en vez de 1— y el ciclo por hora vuelve a no
# entrar en la cuota. No falla: sale mas caro, en silencio.
#
# 🔴 `padron.json` DESDE EL 22/09: el paso 2 lo reescribe y es
# la fuente de identidad. Sin commitearlo, el repo se queda
# con el de la última vez que alguien corrió el script a mano
# — que fue lo que pasó: el archivo era del 19/09 y le
# faltaban 5 personas y 330 marcas de verificado.
#
# 🔴 Y LOS TRES RESPALDOS DE IDENTIDAD, DESDE EL 22/09/2026.
# `verificados.json`, `servidores_de.json` y `fotos_etag.json`
# los **reescribe** el ciclo y no los commiteaba nadie: solo
# entraban al repo cuando alguien lo hacia a mano. Medido ese
# dia: el del porton era de hace 15 horas y el de servidores de
# hace 17, mientras el ciclo los refrescaba cada hora.
#
# 🔴 `crews.json` Y `crews_vivas.json` DESDE EL 19/10/2026: el paso 0a2 los
# baja del objeto en `escuchar`, y `dibujar` NO corre ese paso —dibuja con lo
# que `escuchar` commiteó—. Sin guardarlos, las cartas seguían con la lista
# de crews escrita a mano: una crew que arma la gente no llegaba a una carta.
# 🔴 `avisados.json` DESDE EL 23/09/2026, Y ES EL QUE DLX VIO.
# Es la memoria de que llaves ya se anunciaron en Discord. Sin
# commitearla el runner arranca **sin memoria** y vuelve a
# anunciar las mismas llaves cada hora: el #349 y el #350 a la
# 1:34, 1:42, 1:51… que es exactamente lo que Dlx reporto con
# seis capturas de `#registros`.
#
# ⚠️ EL DEDUP YA ESTABA Y NO ALCANZABA, que es lo que hay que
# aprender de este: `bot/avisar.py` deduplicaba bien desde el
# commit anterior, andaba perfecto en esta PC, y el archivo
# donde anota **se borraba con el runner**. Un dedup cuyo
# estado no sobrevive no es un dedup — es la misma forma que
# `mapa_viejo()` mirando `mtime`.
#
# ⚠️ NO ROMPE MIENTRAS TODO ANDE, y por eso no se habia visto:
# los tres se refrescan al empezar la corrida, asi que dentro de
# la corrida son de ahora. Lo que son es **el respaldo de cuando
# el servicio no contesta** —`verificados.cargar()` esta escrito
# para eso—, y un respaldo de hace 17 horas en un runner limpio
# le saca la carta a quien se verifico en el medio. El respaldo
# que nadie actualiza es el caso que este proyecto ya se comio
# con `servidores_de.json` a los 3 dias: 19 entraban, 11 salian
# y 5 habian cambiado de servidor.
ARCHIVOS="datos/ig_premios.json datos/rachas_precio.json datos/dinamicas_abiertas.json datos/llaves_confirmadas.json datos/muro_campeones.json datos/staff_web_dia.json datos/postulaciones_sv.json datos/altas_descartadas.json datos/grabaciones_auditoria.json datos/mejor_pos_pais.json datos/llaves_canceladas.json datos/cartas_liga.json datos/tags_ganados.json datos/tags_elegidos.json datos/estilos.json datos/estilos_niveles.json datos/eventos_estilo.json datos/eventos_nuevos.json datos/pases_t1.json datos/redes.json datos/cartas_selladas.json datos/releer_llaves.json datos/promos.json datos/mes_awards.json datos/semanas.json datos/niveles.json datos/cartas_r2.json datos/dra_hub.json datos/foros_dra.json \
          datos/competitivo_pool.json datos/temporada_pool.json \
          datos/bloqueados.json datos/canales_llaves.json \
          datos/padron.json datos/verificados.json datos/verificados_desde.json datos/akas_a_mano.json \
          datos/servidores_de.json datos/fotos_etag.json \
          datos/anuncios.json datos/avisados.json datos/inactivos.json datos/regreso.json datos/generaciones.json datos/cyphers_convoca.json datos/avisos_diario.json datos/top5.json \
          datos/akas.json datos/decisiones.json datos/a_mano.json datos/insignias_a_mano.json \
          datos/bloqueadas_selladas.json datos/web_sello.json \
          datos/bot_en.json datos/bot_guilds.json datos/alertas.json datos/servidores.json datos/llaves_sin_sumar.json \
          datos/llaves_t1.json datos/llaves_links.json datos/verificacion_llaves.json datos/notas_eventos.json datos/gente_eventos.json datos/publicadores_llaves.json datos/competencias.json \
          datos/autoverificar.json datos/autoidentificar.json datos/inscritos_hist.json datos/escala.json \
          datos/iconos_sv.json datos/comunidad.json datos/roles_discord.json datos/servidor_elegido.json \
          datos/avisos_personales.json datos/arranque.json \
          datos/fuera_desde.json datos/mw.json \
          datos/multiplicadores.json datos/vistos.json \
          datos/rivales.json datos/insignias.json datos/lunes.json datos/precios.json datos/muro.json datos/redes_socios.json \
          datos/batallas_sin_ganador.json datos/veredictos.json datos/jurados.json datos/vitrinas_diseno.json \
          datos/autores_llaves.json datos/podio_menciones.json datos/equipos_llaves.json \
          datos/identidad_llaves.json datos/nombres_llaves.json datos/formatos_llaves.json \
          datos/invitaciones.json datos/ranking_semana.json datos/finales.json datos/salud_lector.json datos/salud_llaves.json datos/llaves_cambiadas.json datos/recalculados.json \
          datos/estado_escuchar.json datos/estado_dibujar.json \
          datos/por_servidor.json datos/cancelados.json datos/divisiones.json datos/divisiones_prueba.json datos/crews_tiers.json datos/anuncio_programado.json datos/crews.json datos/crews_vivas.json datos/og_links.json datos/favoritos.json datos/chats_dia.json datos/chats_cursor.json \
          datos/ocr_anuncios.json datos/ocr_llaves.json datos/misiones.json \
          datos/pase_niveles.json datos/pase_premium.json datos/conservan.json datos/fases_llaves.json datos/debutantes.json datos/avisos_ganadores.json datos/ultima_vez.json datos/videos.json datos/liga_shorts_fuente.json datos/global_clips.json datos/ligas.json datos/ligas_tablas.json datos/ligas_control.json datos/ligas_grabar.json datos/ascenso.json datos/ascenso_msgs.json datos/videos_propios.json datos/agenda.json datos/decidir_solas.json datos/decidir_ia.json datos/segunda_lectura.json datos/decidir_examen.json datos/decidir_modelo.json datos/vigilancia.json datos/grabadas.json datos/oidos.json datos/writing.json \
          datos/t1_resultados.json datos/t1_1v1.json datos/t1_eventos.json datos/t1_contador.json \
          datos/t1_vitrina_temporada.json datos/t1_vitrina_competitivo.json datos/t1_vitrina_podios.json datos/t1_vitrina_duelos.json datos/t1_vitrina_mundial.json \
          datos/t1_lista.json datos/t1_akas.json datos/t1_pendientes.json datos/t1_decidir.json datos/t1_config.json \
          datos/t1_temporada_pool.json datos/t1_competitivo_pool.json"
# 🔴 CADA PALABRA DE LA LISTA TIENE QUE SER UN `datos/*.json`, Y SE MIRA.
# El 24/09/2026 a las 5:22 PM ET entró un `\n` literal —una edición con
# heredoc se comió la barra— y `bash -n` dio bien, porque es sintaxis
# válida: `git add` lo tomó como archivo, murió con «pathspec '\n' did
# not match», el trabajo quedó en rojo, `dibujar` se salteó y la corrida
# no guardó nada. Mejor morir acá, diciendo por qué, que ahí.
# ⚠️ Y UN ARCHIVO NUEVO DE LA LISTA TIENE QUE ESTAR YA EN EL REPO, aunque
# sea vacío: `chequeos.yml` pide que cada uno exista. `mw.json` lo crea el
# ciclo, y el push que lo sumó quedó en rojo (27/09/2026).
for f in $ARCHIVOS; do
  case "$f" in
    datos/*.json) ;;
    *) echo "🔴 ARCHIVOS tiene algo que no es un archivo de datos: «$f»"; exit 1 ;;
  esac
done
# 🔴 LOS DOS ULTIMOS FALTARON DOS DIAS, Y COSTABAN 48 VECES POR DIA.
# Medido el 24/09/2026 en cuatro corridas seguidas: las mismas 186
# Bloqueadas se redibujaban y se subian a R2 en CADA corrida —con la
# bajada de Chromium y de 427 fotos para eso— y el hub se volvia a
# desplegar en Cloudflare Pages en cada corrida, «el sitio cambió». Los
# dos pasos tenian su sello y los dos lo escribian bien: el archivo
# moria con el runner. Es la octava vez que esta lista se queda corta;
# por eso ahora, mas abajo, el guardado AVISA lo que no guarda.
# ⚠️ `bot_en.json` DESDE `--solo-dibujar`: el trabajo `dibujar` ya no
# vuelve a preguntarle a Discord en qué servidores está el bot, así
# que lo lee del commit de `escuchar` — y sin esto leía el del 24/09
# a la madrugada, con DRA y FFA, y lo escribía en KV al final.
# 🔴 LO QUE EL CICLO CAMBIO Y ESTA LISTA NO GUARDA, DICHO EN VOZ ALTA.
# Una lista escrita a mano se queda corta sola —pasó ocho veces— y
# no falla: el estado se pierde con el runner y la corrida siguiente
# repite el trabajo. Esto no decide nada; sólo lo pone en el log.
# ⚠️ Los `entrada_*.json` no son estado: son la copia del día de lo
# que ya está en `Resultados`, y se rehacen de Discord.
# 🗑️ Y LO DE QUIEN PIDIÓ SALIR, AFUERA ANTES DE COMMITEAR (19/12/2026, `bot/bajas.py`): el ciclo lo saca al arrancar, pero
# un paso del medio puede haberlo vuelto a leer de Discord, y este repo es público y no olvida. Sin `datos/olvidados.json`
# (nadie pidió salir, o este trabajo no trajo las bajas) no hace nada. Nunca frena el guardado
if [ -f datos/olvidados.json ]; then
  python bot/bajas.py --datos || echo "⚠️ bot/bajas.py falló: lo de quien pidió salir no se revisó"
fi
# 🔒 Y LO QUE CADA UNO ESCRIBIÓ AL INSCRIBIRSE, A R2 (19/12/2026, `bot/insc_privadas.py`): en el repo quedan la cuenta, la hora y
# el servidor. ⚠️ DESPUÉS de las bajas (lo sacado no sube) y ANTES de mirar qué cambió: abiertos, los dos archivos cuentan como
# cambiados. Si algo falla, vuelven a como estaban en el repo: nunca se commitean abiertos
python bot/insc_privadas.py --cerrar || git checkout -q HEAD -- datos/anuncios.json datos/gente_eventos.json
SUELTOS=""
for f in $(git diff --name-only -- datos/; \
           git ls-files --others --exclude-standard -- datos/); do
  case " $ARCHIVOS " in
    *" $f "*) ;;
    *) case "$f" in datos/entrada_*.json) ;; *) SUELTOS="$SUELTOS $f" ;; esac ;;
  esac
done
if [ -n "$SUELTOS" ]; then
  echo "🔴 el ciclo cambió y NO se guarda:$SUELTOS"
  echo "   la corrida siguiente no lo va a ver — ¿falta en ARCHIVOS?"
fi
# 🔴 `git diff` NO VE UN ARCHIVO QUE GIT TODAVÍA NO CONOCE. Un estado que
# el ciclo crea por primera vez —`autoverificar.json` el 25/09/2026— daba
# «nada cambió» y no se guardaba nunca: la corrida siguiente arrancaba sin
# él, lo volvía a crear y tampoco. Y `git add` de un archivo de la lista
# que no existe muere. Se pregunta de a uno (auditoría del 25/09/2026).
cambio() {
  [ -f "$1" ] || return 1
  if git ls-files --error-unmatch -- "$1" >/dev/null 2>&1; then
    ! git diff --quiet -- "$1"
  else
    return 0
  fi
}
hay_cambios() {
  for f in $ARCHIVOS; do cambio "$f" && return 0; done
  return 1
}
existentes() {
  for f in $ARCHIVOS; do [ -f "$f" ] && printf '%s ' "$f"; done
  return 0
}
if ! hay_cambios; then
  echo "nada cambió: no hay nada que commitear"
  exit 0
fi
git config user.name  "liga-global-ciclo"
git config user.email "ciclo@users.noreply.github.com"
# 🔴 SE SINCRONIZA ANTES DE COMMITEAR, NO DESPUES, Y ESTO
# CAMBIO EL 22/09/2026 PORQUE SE PERDIO UN SELLO.
#
# Antes era: commitear, `git pull --rebase`, push, y hasta tres
# reintentos. Falla de dos maneras a la vez:
#
#  · Un rebase que conflictua deja el repo **con archivos sin
#    resolver**, asi que el `git pull` del reintento 2 muere en
#    «Pulling is not possible because you have unmerged files»
#    y el 3 tambien. Tres intentos de los cuales solo uno podia
#    andar. Medido: los tres fallaron con el mismo mensaje.
#  · Y reintentar no servia igual: el conflicto es
#    **determinista** —los commits del otro siguen ahi—, asi
#    que lo unico que cambiaba entre intentos era el reloj.
#
# Ahora: guardar lo generado aparte, poner el arbol EXACTAMENTE
# en origin, volver a poner lo generado, commitear y empujar.
# Sin rebase no hay conflicto posible.
#
# 🔴 Y SÓLO LO QUE ESTA CORRIDA CAMBIÓ SE PONE ENCIMA DE ORIGIN.
# Antes se volvía a poner la lista ENTERA, también lo que la
# corrida no tocó y traía tal cual del checkout. Mientras cada
# trabajo reescribía todo daba igual; desde `--solo-dibujar`, el
# trabajo `dibujar` no reescribe los pools ni `avisados.json`, y
# si dura más que media hora —un redibujo de dos horas— al
# terminar DEVOLVÍA A SU VERSIÓN VIEJA lo que `escuchar` había
# commiteado mientras tanto. Con `avisados.json`, eso es la
# memoria de qué llaves ya se anunciaron: avisos repetidos en
# Discord. Visto el 24/09/2026 leyendo este archivo, antes de
# que pasara.
#
# ⚠️ Y SE PARTE SIEMPRE DE LO QUE LA CORRIDA GENERÓ, también en
# los reintentos. El reintento de antes copiaba el árbol ya
# unido, así que lo que había traído de origin la primera vez
# pasaba a contar como «mío» en la segunda.
CAMBIADOS=""
for f in $ARCHIVOS; do
  if cambio "$f"; then
    CAMBIADOS="$CAMBIADOS $f"
  fi
done
echo "cambió en esta corrida:${CAMBIADOS:- nada}"
mkdir -p /tmp/gen/orig
for f in $CAMBIADOS; do cp "$f" "/tmp/gen/orig/$(basename "$f")"; done
# la BASE de los sellos: como estaban en el checkout. Ver unir_sellos.py
for f in cartas_selladas bloqueadas_selladas; do
  git show "HEAD:datos/$f.json" > "/tmp/gen/base_$f.json" 2>/dev/null || true
done
# ✋ LO QUE TAMBIÉN SE ESCRIBE A MANO SE UNE: ver herramientas/unir_a_mano.py. El 19/12/2026 esto le borró a Dlx la
# decisión de la #771, subida mientras corría el ciclo
A_MANO=" decisiones a_mano akas_a_mano insignias_a_mano recalculados nombres_llaves formatos_llaves servidores t1_lista akas anuncio_programado "
# 👥 Y LO QUE ESCRIBEN `escuchar` Y `dibujar`, que pueden correr a la vez: también se une (02/01/2027, ver la misma herramienta)
DOS_TRABAJOS=" cartas_r2 og_links alertas avisos_personales tags_ganados "
for f in $A_MANO $DOS_TRABAJOS; do
  git show "HEAD:datos/$f.json" > "/tmp/gen/base_$f.json" 2>/dev/null || true
done

# 🔴 EL SELLO SE **UNE**, NO SE ELIGE. Para los pools, el
# padron y el inventario de R2 «gana el mio» es correcto: son
# mediciones y la mia es la de recien. El sello no: el mio sale
# del checkout, que puede ser mas VIEJO que el de origin —fue
# el caso, checkout de las 18:57 contra un sello de las 19:35—.
# Quedarme con el mio tira los sellos de la corrida anterior y
# la siguiente redibuja todo, que es el bucle de 120 min por
# hora que `always()` existe para cortar.
sincronizar() {
  git fetch -q origin "${GITHUB_REF_NAME}"
  git reset -q --hard "origin/${GITHUB_REF_NAME}"
  for f in $CAMBIADOS; do
    b="$(basename "$f" .json)"
    if [ "$b" = "cartas_selladas" ] || [ "$b" = "bloqueadas_selladas" ]; then
      python herramientas/unir_sellos.py "/tmp/gen/orig/$b.json" "$f" "$f" "/tmp/gen/base_$b.json"
    elif [ -f "$f" ] && case "$A_MANO$DOS_TRABAJOS" in *" $b "*) true ;; *) false ;; esac; then
      python herramientas/unir_a_mano.py "/tmp/gen/orig/$b.json" "$f" "$f" "/tmp/gen/base_$b.json" || cp "/tmp/gen/orig/$b.json" "$f"
    else
      cp "/tmp/gen/orig/$b.json" "$f"
    fi
  done
}

sincronizar
if ! hay_cambios; then
  echo "despues de sincronizar no queda nada nuevo"
  exit 0
fi
git add -- $(existentes)
# ⚠️ EN HORA DEL ESTE, que es la que lee Dlx: «I told you to refer
# everything as my local time zone EST» (24/09/2026). Decía «UTC».
# ⚠️ POR PYTHON Y NO POR `TZ=… date`: sin la base de husos, `date` no
# falla — devuelve UTC y le pone «ET» igual. Medido en esta PC: dijo
# «12:09 AM ET» a las 8:09 PM. Si Python no puede, se dice UTC, que es
# la verdad.
MENSAJE="ciclo: $(python -c "import datetime as d, zoneinfo as z; t = d.datetime.now(z.ZoneInfo('America/New_York')); print(t.strftime('%Y-%m-%d ') + t.strftime('%I:%M %p').lstrip('0') + ' ET')" 2>/dev/null || date -u '+%Y-%m-%d %H:%M UTC')"
git commit -q -m "$MENSAJE"
# ⚠️ EL REINTENTO SIGUE, PERO AHORA PUEDE GANAR: lo unico que
# puede fallar es que alguien haya empujado entre el fetch y el
# push, y ahi volver a sincronizar SI cambia el resultado.
for i in 1 2 3; do
  git push -q origin "HEAD:${GITHUB_REF_NAME}" && exit 0
  echo "push rechazado, reintento $i"
  sincronizar
  git add -- $(existentes)
  git commit -q -m "$MENSAJE" || true
  sleep 5
done
echo "no pude empujar el sello despues de 3 intentos"
exit 1
