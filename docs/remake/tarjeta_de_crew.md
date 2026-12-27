# La tarjeta de crew y el creador de logos

> **Desde el 27/12/2026 la tarjeta entera es del chat de Crews**, también su estilo, el editor, el selector del Inventario y `/card`
> (Dlx, al remake: «la idea es que crews se encargue de todo eso, no tú»). Al remake se le avisa lo que toque a la página nueva.

La función está hecha en la rama `claude/crews-para-ti`. Falta cómo se ve y cómo se usa en la página. Las reglas viven en dos
archivos, que usan igual el bot y la página: **no se copian ni se vuelven a escribir en la interfaz**.

| archivo | qué trae |
|---|---|
| `bot/escudo_piezas.js` | todas las piezas del logo, su dibujo y con qué se gana cada adorno |
| `bot/crew_carta.js` | todo lo que se elige en la tarjeta, la cuadrícula, qué se gana y la validación |
| `web/src/crewcarta.jsx` | `CartaCrew` (el dibujo), `cifrasCrew()`, `cifrasSuyas()` y `useCarta()` |
| `web/src/crewtaller.jsx` | **el editor entero, funcionando**: `<TallerCrew>` y sus partes, `<Lienzo>` (la tarjeta con el arrastre resuelto) y `<Pieza>` |
| `web/src/css/crewtaller.css` | la ropa de ese editor, con los colores y letras del kit; es lo que se cambia |
| `web/src/escudo.jsx` | `Escudo`, `leerEscudo`, `codigoEscudo`: igual que antes, ahora con las piezas nuevas |

## La tarjeta

**Es la Temporada en edición Crew** (acordado el 27/12/2026 con el chat General): la misma medida, **300 × 438**, y el mismo OVR, que sale de
`datos/temporada_pool.json` y acá no se vuelve a calcular. No es una tarjeta aparte ni se regala: la tiene quien ya tiene la Temporada
(`tieneEdicion(v, k)` de `crewcarta.jsx`). La persona elige en su Inventario entre «Normal» y «De mi crew»; viene en «Normal».

**La pide la gente, no el tier: 5 miembros verificados.** Si bajan de cinco hay una semana de plazo; pasada, la tarjeta se apaga, el diseño
queda guardado y vuelve sola con el quinto. La regla es `porGente()` de `bot/crew_carta.js` y los avisos los manda `cartasPorGente()`
de `bot/crews.js`. En una crew sin su tarjeta, cada uno ve su Temporada normal.

**Es de cada rapero, no de la crew** (Dlx, 27/12/2026: *«que aparezca el perfil del usuario, así como las demás tarjetas… que sea la
cara del usuario y así demuestra que es participante de la crew»*). El Líder diseña **un modelo** y a cada miembro le sale con su foto,
su nombre y sus cifras. Lo guardado no nombra a nadie: quién es lo dice `de`. Mostrar a los compañeros es una pieza que el Líder pone o no.

```jsx
<CartaCrew carta={v.c.carta} de="konan" v={v} cifras={cifrasCrew(v, liga, puesto)} suyas={(k) => cifrasSuyas(v, k, liga, semana)}
  cara={(k) => url} foto={(escena) => url} tier={{ nombre, color }} puesto={puesto} />
```

`v` es una crew de `armarCrews()`. `semana` son sus puntos de la semana; sin ese dato, esa cifra no sale. Sin foto (`cara` vacío) va la
silueta de la Liga. Un dato que la persona no tiene (su letra, su país) no se dibuja. La foto pide el tamaño más grande que haya, y
nunca se estira.

El Líder elige entre 15 plantillas, 14 paletas (y cuatro que salen del color de su crew), 15 formas, 8 escenas, 17 fondos, textura y su
fuerza, 19 marcos, 11 letras y sus efectos. **Dónde va cada pieza lo dice la plantilla** (Dlx, 27/12/2026: *«que sigan nuestra plantilla,
pero no del todo, sino que pueden intercambiar»*): la mitad está decidida y la otra mitad es suya.

- **Del rapero**: su OVR, foto (de fondo o en diez pieles, una con la forma del logo de la crew), nombre, sus cifras (las seis de la Temporada y hasta dos más de otras 8), rol, rango,
  país y desde cuándo está.
- **De la crew**: logo, nombre, sigla, frase, sus cifras (16 para elegir), tier, puesto, semanas unidas, países, fundación, la figura, el
  Líder y los compañeros.

La foto, el OVR, el nombre y las seis cifras del rapero, y el logo y el nombre de la crew, van siempre, y los tres primeros tienen un tamaño mínimo que el
taller no deja bajar. Con la foto de fondo, nada puede tapar la cara. Si van las
dos piezas de cifras, lo que se repite dice «Puntos crew». A las crews que la Liga pasó el 19/10/2026 no se les sabe la fecha de su gente,
así que ahí no sale ni «desde cuándo está» ni la fundación.

**El idioma es el de la página de Crews del remake**: las mismas escenas (las claves son las de las portadas, sin el `ia-`), Archivo
condensada, el logo en círculo con aro grueso, placas de papel y de cinta. La foto de cada escena la trae la página: `foto={(cual) => url}`.
Si una escena nueva entra, va con su parte más clara medida (`ESCENAS`): con eso se sabe si la letra se lee.

### La plantilla manda, y se intercambia

**No se guardan posiciones.** Se guarda la plantilla y lo que el Líder eligió en ella, y `armar()` calcula dónde va todo. Lo que llegue con
posiciones, tamaños o cifras puestas a mano se ignora. Lo que se puede elegir:

- **Cambiar dos de lugar**, si la plantilla las deja: el lugar guarda su tamaño y su placa, y la que entra se viste como la que salió.
- **Pasar una parte al otro lado** (la foto con lo que la acompaña, o la columna de cifras).
- **Llenar los lugares libres** con lo que se lee ahí: rol, rango, país, sigla, puesto, la frase… Lo que no cabe con letra legible no se ofrece.
- **De qué lado van los estilos de juego**: derecha o izquierda, siempre a la altura de la Temporada.
- **Cómo va puesta cada pieza**, con hasta dos placas además de las que trae la plantilla.

**Una elección cierra otras, y la página dice cuál y por qué** (`ladoCerrado()`, `avisoDe()`):

- Una columna angosta de cifras, o el nombre de costado, cierra ese lado para los estilos. Si esa parte pasa al otro lado, los estilos se
  van solos al contrario y sale el aviso.
- Una escena tapa el fondo (elegir un fondo quita la escena) y deja la textura suave.
- La línea de corte es sólo de la plantilla Entrada.

**Las ideas** (`sugerencias(carta, méritos, tanda)`): seis maneras de armarla desde la que tiene, con su plantilla y sus colores. Cada una
junta escena o fondo, textura, marco y letra que ya se probaron juntos, con un cambio de lugar, y sólo usa lo que la crew ya abrió. Un
conjunto nuevo se agrega en `CONJUNTOS`.

La prueba arma las 352 maneras de ordenar las quince plantillas en las quince formas, y ninguna encima, corta o tapa la cara.

`useCarta(inicial, mia.meritos)` lo resuelve: `carta`, `elegida` (una pieza o un hueco, `h0`), `cambia` (con cuáles puede cambiar), `elegir`,
`intercambiar`, `darVuelta`, `estilosA`, `huecos`, `llenar`, `vestir`, `frase`, `cambiar`, `ponerDe`, `plantilla`, `alAzar`, `deshacer`,
`rehacer`, `aviso` (lo que pasó, en palabras: hay que mostrarlo) y qué está mal (`noSeLee`, `cerradas`, `lista`). Para mostrar un catálogo
con lo cerrado y lo que falta: `opciones('efecto', mia.meritos)`. Lo próximo que se abre: `proximo(mia.meritos)`.

## Lo que manda la página

A `/api/avisos/crew`, como las demás acciones de crews: `carta_guardar` y `carta_enviar` con `carta`, y `carta_retirar`. En `crewMia`,
al Líder le llega `carta: {borrador, espera, aprobada, motivo, cambio_ms, gente, pide, faltan, hasta, prendida}` y a todos `meritos: {t, tm, u}`. En la lista pública, cada crew
trae `mer: [mejor tier, semanas unidas]` y `carta`, sólo si está aprobada y prendida (cinco verificados, o su semana de plazo). Los errores ya tienen
su texto en `errorCrew()`. Con `<TallerCrew gente={mia.carta}>` el taller dice cuántos faltan y hasta cuándo (`faltaGente()`).

**Dashboard**: `crews_cartas` trae las que esperan. Se contesta a `/avisos/dueno/crew` con `que: 'carta'`, `crew`, `v` (la versión que
se miró) y `si: true`, o `motivo` para pedir un arreglo, o `quitar: true`. Las ve quien puede revisar los logos.

## El creador de logos

El catálogo ya es uno solo con el de la maqueta: donde los dos tenían la misma pieza quedó el nombre y el dibujo de la maqueta, así que
sus códigos valen acá tal cual. Son 21 formas, 42 símbolos y 16 divisiones. Los escudos que ya existen se dibujan igual.

Las formas, símbolos, divisiones y bordes nuevos aparecen solos en el creador de hoy. **Faltan los controles de lo nuevo**: textura,
segundo símbolo, tamaño, giro, espejo, posición, relieve y adorno (`EXTRAS`). Los adornos se ganan (`ABRE_ADORNO`, `adornoCerrado()`)
y no se pierden al bajar. La cinta es de todas.

## El TAG, el marco y el efecto (27/12/2026)

Dlx: *«necesitamos el tag porque el tag va en todas; entonces es un elemento más a personalizar, el lugar supongo y la forma»* y *«los
efectos… y todo lo demás que va para las tarjetas de Temporada»*.

- **El TAG va siempre** y es el mismo que esa persona lleva en su Temporada (`tg` del payload). El Líder elige **el lugar** (en la foto,
  sobre o debajo del nombre, arriba o abajo de todo) y **la forma** (ocho). El color dice el nivel y no se elige. En el taller es una
  pestaña más; el lugar que esa plantilla no deja aparece cerrado y dice por qué (`tagCerrado()`).
- **El marco del Pase** va por fuera del contorno, y el de la crew queda adentro: se ven los dos.
- **El efecto de la Tienda** va en el lugar del efecto que eligió el Líder: con los dos a la vez no se lee ninguno. Quien no tiene uno
  propio muestra el de la crew.
- **Los tres siguen la forma de la tarjeta** (`web/src/forma.js` y `crew_encima.jsx`): el escudo, el arco o la rasgada, con sus estilos de
  juego, y no una caja rectangular alrededor. Una forma nueva no necesita nada más; un efecto nuevo que nazca en el borde, tampoco.
- En el Inventario se prueban sobre «De mi crew» igual que sobre «Normal».

## Aprobar los diseños

Dashboard → Pendientes → Imágenes (`web/src/dash_crewcarta.jsx`): el diseño con tres personas de esa crew, grande y del tamaño de las
listas. **Aprobar**, o **Pedir arreglo** con el motivo. Abajo, las que ya se ven, con «Quitar».

## Cuál muestra cada uno (27/12/2026)

- En el Inventario, en la Temporada, cada quien elige «Normal» o «De mi crew» (por defecto, Normal). Sólo sale si su crew tiene la
  tarjeta a la vista. Se guarda con `carta_usar` en su fila de `crew_miembros` (`ed`): al salir o cambiar de crew se borra sola. Si la
  tarjeta de la crew se apaga, se ve la normal, y vuelve sin elegirla otra vez.
- `/api/avisos/crews` trae `ed`, las claves de quienes la eligieron. `edicionDe()` (`web/src/crews.js`) dice cuál mostrar.
- `web/src/crewedicion.jsx` la dibuja en vivo en el Inventario y en el visor de tarjetas, en el lugar de la Temporada. Las fotos de las
  escenas están en `bot/paginas/escenas/crew/`.

## Lo que falta

Las imágenes que arma Python con varias tarjetas juntas (los afiches y el versus) siguen con la Temporada normal.

## La imagen de cada una (27/12/2026)

`bot/cartas_crew.py` le saca la foto a la misma pieza de la página (`#/marco/<clave>/crew/-/-`), con la foto congelada de la temporada.
Corre en el ciclo y en el redibujo a pedido, que sale solo cuando alguien elige «De mi crew».

- **Qué sube**: `<clave>/crew.webp` y su chica, **peladas** (en las listas la página les pone encima el marco y el efecto de cada uno), y
  `<clave>/crew-m.webp` si se mueve o si lleva un marco o un efecto: ésa ya los trae puestos. Mide 900 × 1314, o 990 × 1314 si lleva estilos.
- **Cuándo la rehace**: si cambió lo de esa persona o el diseño, en la corrida siguiente; si sólo se movió lo de los demás (el puesto de la
  crew, un compañero), a las 12 horas. Una corrida saca fotos por 8 minutos como mucho y sigue en la próxima.
- **Dónde sale**: `/card` (`crew-m` si la tiene), las listas, el perfil, el visor y «Descargar». Sin imagen todavía, la Temporada normal.
- **Quién sabe si vale**: el objeto (`crewImagenDe()` de `bot/crews.js`). Si la persona vuelve a «Normal», sale de la crew o la tarjeta se
  apaga, `/card` vuelve a la normal al instante.
- En la página, para pedir la que toca se usa siempre `liga.cartaUrl(k, 'temporada')`: ya devuelve la de crew si es la que eligió. Donde se
  tenga que ver la normal (Inventario, Tienda, Pase), `cartaUrl(k, 'temporada', chica, true)` o `<Carta normal>`.

## Las tres que dibujó el remake (27/12/2026)

`tribuna` (una tela colgada, con el nombre de la crew de costado), `hola` (la etiqueta «Hola, soy de…», con el nombre en marcador) y
`persiana` (el mural en la cortina de un local). Los dibujos traían tres cifras y ningún estilo de juego; acá llevan las seis y el lugar de
los estilos, y **cada parte se elige suelta**: las formas `tela` y `etiqueta`, el fondo `persiana`, la textura `tela`, los marcos `costura`,
`pegatina` y `riel`, las letras `llena` (se ensancha hasta ocupar su lugar) y `marcador` (`web/src/marcador.jsx`, un trazo por letra; si a un
nombre le falta una, va condensado), la placa `pleno` (de lado a lado), la piel `parche`, la pieza `hola` y el nombre de costado (`v`).
Si una forma no deja lugar para el nombre de costado, `acomodar()` lo acuesta.

## La crítica del remake (27/12/2026)

- **La crew primero** en siete de las quince: Pared pintada, El número manda, Mural, Mitad y mitad y las tres del remake.
- **Las cifras no van siempre en la fila de abajo**: cinco plantillas las llevan en columna, de a dos o de a tres.
- **Con colores claros no hay velo borroso** (`esClara()`, `Papel()`): lavaba la foto y se veía como neblina. Va una placa de papel cortado.
- **La segunda crítica** (27/12/2026, dos revisores por separado): la foto era chica, los nombres largos se partían mal («EL / RIMADOR
  INTERNACIONAL»), las siglas medían 8 px y había bordes borrosos. Ahora hay foto Alta y Muy grande, los nombres se parten en dos líneas
  parejas (`parte()`), una cifra muy larga se achica sola sin llevarse a las demás, las placas miden lo que mide su texto (`abraza()`) y
  la foto «Se deshace en puntos» (`enPuntos()`) en vez de borrosa. «Hasta el borde» llega al filo de la tarjeta y la corta su forma.

## Al publicar

1. `comun/logo_crew.py` está en la huella de las cuatro cartas: medir viejo contra nuevo y resellar antes, con
   `herramientas/resellar_estilos.py` de modelo. Si no, se redibujan las cartas de todos.
2. Primero el Worker y después el ciclo: los méritos se dan por mandados cuando el Worker dice cuántos anotó.
3. `bot/paginas/inicio/` no va en la rama: se construye al integrar.

## Las seis cifras y los estilos de juego (27/12/2026)

- **Las seis de la Temporada van siempre** (`SEIS`): PTS, EVT, POD, MIS, RCH y MW, con las mismas siglas, orden y formato que
  `01_Temporada/normal_v3.py` (lo compara la prueba). La plantilla dice
  dónde van y en qué forma: en fila, en columna, de a dos, de a tres o de a tres a lo ancho (`doble`).
- **Los estilos de juego** salen por el borde derecho, o por el izquierdo si el Líder lo elige, a las mismas alturas y del mismo tamaño que en la Temporada (`EST_X`, `EST_Y`,
  `EST_LADO`, atados a `comun/estilos_juego.py` por la prueba). Son de cada rapero: el Líder sólo elige de qué lado van, y quien no
  eligió ninguno no los lleva. Toman los colores de la tarjeta; el nivel se lee igual que en las otras.
- ⚠️ **Sobresalen unos 22 px**: la tarjeta se dibuja con `overflow: visible`, y lo que la contenga no puede cortarla. Dos tarjetas
  juntas se comparan por el cuerpo (300 × 438). La imagen sale de 330 de ancho, como la Temporada con estilos.
- **Los datos**: `rch`, `caz` y `czd` ya venían en cada fila del lobby. Se suman `mic` (cuántas misiones cumplió; `mis` son los puntos)
  y `ej` (`[[estilo, nivel], …]`), sólo de quien está en una crew: `_de_crew()` de `bot/subir_web.py`.
