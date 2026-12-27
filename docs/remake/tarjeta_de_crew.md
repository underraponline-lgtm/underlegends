# La tarjeta de crew y el creador de logos: el encargo para el remake

La función está hecha en la rama `claude/crews-para-ti`. Falta cómo se ve y cómo se usa en la página. Las reglas viven en dos
archivos, que usan igual el bot y la página: **no se copian ni se vuelven a escribir en la interfaz**.

| archivo | qué trae |
|---|---|
| `bot/escudo_piezas.js` | todas las piezas del logo, su dibujo y con qué se gana cada adorno |
| `bot/crew_carta.js` | todo lo que se elige en la tarjeta, la cuadrícula, qué se gana y la validación |
| `web/src/crewcarta.jsx` | `CartaCrew` (un dibujo neutro, para cambiar), `cifrasCrew()` y `useCarta()` |
| `web/src/escudo.jsx` | `Escudo`, `leerEscudo`, `codigoEscudo`: igual que antes, ahora con las piezas nuevas |

## La tarjeta

El Líder elige silueta, fondo, textura y su fuerza, marco, letra, efecto, cinco colores libres, una frase, qué cifras van y en
qué forma, y **dónde va cada pieza**: es una cuadrícula de 12 por 16, y cada pieza tiene lugar, tamaño y lado.

`useCarta(inicial, mia.meritos)` ya resuelve el editor: `carta`, `mover`, `poner`, `sacar`, `alinear`, `cifras`, `cambiar`,
`plantilla`, `alAzar`, `deshacer`, `rehacer`, y qué está mal (`problemas`, `noSeLee`, `cerradas`, `lista`). Para mostrar un
catálogo con lo cerrado y lo que falta: `opciones('efecto', mia.meritos)`. Lo próximo que se abre: `proximo(mia.meritos)`.

- `poner()` devuelve `null` si la pieza no entra, y `useCarta` deja la tarjeta como estaba: hay que decírselo a la persona.
- Las piezas cerradas se pueden probar en el borrador, y no se pueden mandar.
- El contraste se valida contra los colores del fondo, no contra la textura ni el efecto: un efecto fuerte no puede ir encima de
  las cifras.

## Lo que manda la página

A `/api/avisos/crew`, como las demás acciones de crews: `carta_guardar` y `carta_enviar` con `carta`, y `carta_retirar`. En `crewMia`,
al Líder le llega `carta: {borrador, espera, aprobada, motivo, cambio_ms}` y a todos `meritos: {t, tm, u}`. En la lista pública, cada crew
trae `mer: [mejor tier, semanas unidas]` y `carta`, sólo si está aprobada y la crew está en Diamante o más. Los errores ya tienen
su texto en `errorCrew()`.

**Dashboard**: `crews_cartas` trae las que esperan. Se contesta a `/avisos/dueno/crew` con `que: 'carta'`, `crew`, `v` (la versión que
se miró) y `si: true`, o `motivo` para pedir un arreglo, o `quitar: true`. Las ve quien puede revisar los logos.

## El creador de logos

Las formas, símbolos, divisiones y bordes nuevos aparecen solos en el creador de hoy. **Faltan los controles de lo nuevo**: textura,
segundo símbolo, tamaño, giro, espejo, posición, relieve y adorno (`EXTRAS`). Los adornos se ganan (`ABRE_ADORNO`, `adornoCerrado()`)
y no se pierden al bajar. La cinta es de todas.

## Lo que decide el remake

El estilo de cada silueta, marco, letra y efecto; cómo se arrastra una pieza en el celular; dónde se ve la tarjeta (la página
de la crew, el ranking) y si se descarga como imagen. En una lista larga, `quieta` apaga los efectos.

## Al publicar

1. `comun/logo_crew.py` está en la huella de las cuatro cartas: medir viejo contra nuevo y resellar antes, con
   `herramientas/resellar_estilos.py` de modelo. Si no, se redibujan las cartas de todos.
2. Primero el Worker y después el ciclo: los méritos se dan por mandados cuando el Worker dice cuántos anotó.
3. `bot/paginas/inicio/` no va en la rama: se construye al integrar.
