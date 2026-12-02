# La Habitación

Videojuego en primera persona y 3D ambientado por completo en una habitación.
No hay misiones, enemigos ni más mapa: puedes caminar, mirar a tu alrededor y,
cuando estés junto a la silla, sentarte frente al PC.

Al sentarte se abre la pantalla del ordenador con el programa original
**NostalgiaXML OS — Analizador de incidencias**.

## Cómo jugar

Abre `index.html` en un navegador de escritorio con WebGL. Para evitar
restricciones de los navegadores al cargar el programa en un `iframe`, también
puedes servir la carpeta con un servidor local:

```bash
python3 -m http.server 8000
```

Después visita <http://localhost:8000/>.

- **W A S D** o flechas: caminar.
- **Ratón**: mirar en primera persona (se captura al entrar).
- **Shift**: correr.
- **E** o **Enter**: sentarse cuando aparece el aviso junto a la silla.
- **F**: levantarse del PC y volver a la habitación.
- **Esc**: pausa mientras caminas.

Dentro del programa también hay un botón **LEVANTARSE DEL PC [F]**.
El botón **Usar solo el PC** permite acceder directamente al programa sin
recorrer la habitación.

## Estructura

- `index.html`: menú, HUD, pausa y pantalla del ordenador.
- `game.js`: pequeño motor WebGL propio (sin librerías ni recursos externos),
  geometría y texturas procedurales, colisiones, movimiento, cámara en primera
  persona y transición sentarse/levantarse.
- `nostalgiaxml_os_analizador_de_incidencias(1).html`: programa original que se
  ejecuta dentro del monitor al sentarse; se conserva sin modificaciones.

El juego funciona sin conexión una vez cargados los archivos. El documento del
PC conserva sus propias dependencias externas (Tailwind y fuentes), tal como
estaban en el HTML original.