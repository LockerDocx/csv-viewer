# La Habitación — NostalgiaXML OS

Videojuego en primera persona realizado con CSS 3D y JavaScript, sin dependencias externas. El mapa completo es una única habitación cerrada. El jugador es un hombre del que se ven el cuerpo, los brazos y las manos en primera persona; puede caminar por la habitación con colisiones, mirar con el ratón y **la única interacción del juego es sentarse en el PC**.

Al sentarse, la cámara se acerca a la silla y se abre a pantalla completa el programa del HTML original, `nostalgiaxml_os_analizador_de_incidencias(1).html`, en modo embebido. El programa conserva su arranque BIOS/CRT, filtros, tablas, exportación y sonidos.

## Ejecutar

Se recomienda servir la carpeta con un servidor estático para que el iframe y el bloqueo de puntero funcionen igual en todos los navegadores:

```bash
python3 -m http.server 8000
```

Después abre `http://localhost:8000/`.

También se puede abrir `index.html` directamente, aunque algunos navegadores restringen `pointer lock` o los iframes bajo `file://`.

## Controles

| Acción | Control |
| --- | --- |
| Empezar / capturar ratón | Clic en **ENTRAR EN LA HABITACIÓN** |
| Caminar | `WASD` o flechas |
| Mirar | Ratón (o arrastrar si no hay bloqueo de puntero) |
| Sentarse en el PC | Acercarse a la silla, mirar al monitor y pulsar `E` |
| Levantarse del PC | `ESC` o el botón **LEVANTARSE** |
| Volver a capturar el ratón | Clic en **CONTINUAR** |

No hay salto, inventario, puertas ni otros objetos interactivos: todo el mapa es la habitación y toda la interacción es el PC.

## Archivos

- `index.html`: escena, HUD, menú y marco de la pantalla del PC.
- `game.css`: materiales 3D, habitación, cuerpo en primera persona e interfaz.
- `game.js`: motor de cámara CSS 3D, colisiones, movimiento, interacción y transición al PC.
- `nostalgiaxml_os_analizador_de_incidencias(1).html`: programa CRT original, con un modo `?pc=1` añadido para ocupar la pantalla del monitor y enviar `ESC` al juego.
- `vendor/tailwind-fallback.css`: copia local y ligera de las utilidades Tailwind que usa el HTML original, para que el programa funcione sin conexión si el CDN no está disponible. Si el CDN sí carga, sus estilos siguen teniendo prioridad.

El HTML original también sigue funcionando de forma independiente al abrirlo sin `?pc=1`.
