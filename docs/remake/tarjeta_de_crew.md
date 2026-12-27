# La tarjeta de crew y el creador de logos: el encargo para el remake

La función está hecha en la rama `claude/crews-para-ti`. Falta cómo se ve y cómo se usa en la página. Las reglas viven en dos
archivos, que usan igual el bot y la página: **no se copian ni se vuelven a escribir en la interfaz**.

| archivo | qué trae |
|---|---|
| `bot/escudo_piezas.js` | todas las piezas del logo, su dibujo y con qué se gana cada adorno |
| `bot/crew_carta.js` | todo lo que se elige en la tarjeta, la cuadrícula, qué se gana y la validación |
| `web/src/crewcarta.jsx` | `CartaCrew` (un dibujo neutro, para cambiar), `cifrasCrew()` y `useCarta()` |
| `web/src/crewtaller.jsx` | **el editor entero, funcionando**: `<TallerCrew>` y sus partes, `<Lienzo>` (la tarjeta con el arrastre resuelto) y `<Pieza>` |
| `web/src/css/crewtaller.css` | la ropa de ese editor, con los colores y letras del kit; es lo que se cambia |
| `web/src/escudo.jsx` | `Escudo`, `leerEscudo`, `codigoEscudo`: igual que antes, ahora con las piezas nuevas |

## La tarjeta

El Líder elige entre 12 plantillas, 14 paletas (y cinco colores libres), 13 formas, 8 escenas, 16 fondos, textura y su fuerza, 15 marcos,
9 letras y sus efectos; qué piezas van, su tamaño, su lado, si va suelta, en papel, en bloque, en cinta, subrayada o en caja, su color y su
inclinación; y **dónde va cada una**: es una cuadrícula de 12 por 16. Las piezas son 13: logo, nombre, sigla, frase, su gente, tier,
puesto, cifras (16 para elegir, hasta 6), la figura, el Líder, los países, las semanas unidas y desde cuándo.

**El idioma es el de la página de Crews del remake**: las mismas escenas (las claves son las de las portadas, sin el `ia-`), Archivo
condensada, el logo en círculo con aro grueso, placas de papel y de cinta. La foto de cada escena la trae la página: `foto={(cual) => url}`.
Si una escena nueva entra, va con su parte más clara medida (`ESCENAS`): con eso se sabe si la letra se lee.

### Elegir, mover e intercambiar

- **Tocar** una pieza la elige. **Arrastrarla** la mueve; soltada encima de otra, **cambian de lugar**, y lo del medio se corre lo justo.
- **Sin arrastrar** se puede todo: «Cambiar de lugar con otra» y se toca la segunda, o las flechas. Con teclado, Tab y las flechas.
- Cambiar la forma acomoda las piezas sola. Nunca queda una encima de otra ni cortada.

`useCarta(inicial, mia.meritos)` lo resuelve: `carta`, `elegida`, `tocar`, `cambiando`, `pedirCambio`, `soltar`, `empujar`, `intercambiar`,
`poner`, `sacar`, `alinear`, `vestir`, `cifras`, `cambiar`, `ponerDe`, `plantilla`, `alAzar`, `deshacer`, `rehacer`, `aviso` (lo que pasó, en
palabras: hay que mostrarlo) y qué está mal (`problemas`, `noSeLee`, `cerradas`, `lista`). Para mostrar un catálogo con lo cerrado y lo
que falta: `opciones('efecto', mia.meritos)`. Lo próximo que se abre: `proximo(mia.meritos)`.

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

El catálogo ya es uno solo con el de la maqueta: donde los dos tenían la misma pieza quedó el nombre y el dibujo de la maqueta, así que
sus códigos valen acá tal cual. Son 21 formas, 42 símbolos y 16 divisiones. Los escudos que ya existen se dibujan igual.

Las formas, símbolos, divisiones y bordes nuevos aparecen solos en el creador de hoy. **Faltan los controles de lo nuevo**: textura,
segundo símbolo, tamaño, giro, espejo, posición, relieve y adorno (`EXTRAS`). Los adornos se ganan (`ABRE_ADORNO`, `adornoCerrado()`)
y no se pierden al bajar. La cinta es de todas.

## Lo que decide el remake

El estilo final de cada cosa y del editor; dónde se ve la tarjeta (la página
de la crew, el ranking) y si se descarga como imagen. En una lista larga, `quieta` apaga los efectos.

## Al publicar

1. `comun/logo_crew.py` está en la huella de las cuatro cartas: medir viejo contra nuevo y resellar antes, con
   `herramientas/resellar_estilos.py` de modelo. Si no, se redibujan las cartas de todos.
2. Primero el Worker y después el ciclo: los méritos se dan por mandados cuando el Worker dice cuántos anotó.
3. `bot/paginas/inicio/` no va en la rama: se construye al integrar.
