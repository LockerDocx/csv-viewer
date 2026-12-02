# Habitación 3D — Videojuego en Primera Persona

Videojuego 3D en primera persona en el que controlas a un hombre que puede desplazarse libremente por una habitación completamente detallada. Al acercarse al escritorio del ordenador, puede sentarse en la silla y la pantalla del monitor CRT se activa, abriendo el sistema operativo y analizador de incidencias XML (`nostalgiaxml_os_analizador_de_incidencias(1).html`) para interactuar con él en su totalidad.

---

## 🎮 Características Principales

1. **Perspectiva en Primera Persona ("Eres un hombre")**:
   - Altura de cámara realista a nivel de ojos (1.70 m al estar de pie, 1.12 m al sentarse).
   - Brazos y manos 3D masculinos visibles en primera persona con mangas de camisa azul/marino, que se balancean suavemente al caminar y se apoyan en el escritorio al sentarse.
   - Cuerpo masculino visible al inclinar la vista hacia abajo (torso, pantalones vaqueros y calzado de cuero).
   - Movimiento fluido con balanceo de cabeza (*head bobbing*), aceleración, frenado e inercia.

2. **Mapa Completo: La Habitación 3D**:
   - Suelo de parqué de madera con vetas, brillo y clavos generados proceduralmente en Canvas.
   - Paredes con zócalos y molduras de techo clásicas.
   - Ventana amplia con persianas venecianas que proyectan sombras lineales, con vistas nocturnas al cielo estrellado, la luna y la silueta de rascacielos iluminados.
   - Puesto de trabajo con escritorio de madera oscura, lámpara de banquero con pantalla de cristal esmeralda y luz cálida, torre de PC retro con ranuras para disquetes 3.5"/5.25" y LED de disco parpadeante, teclado mecánico, alfombrilla, ratón retro, taza de café y notas adhesivas.
   - Monitor CRT vintage con carcasa beige, curvatura de tubo catódico, botones de ajuste, LED de encendido y pantalla activa con salvapantallas de fósforo verde.
   - Silla de oficina ergonómica giratoria con ruedas cromadas y cojín acolchado donde sentarse.
   - Cama completa con cabecero de madera, edredón azul marino y almohadas.
   - Mesilla de noche con reloj despertador digital de 7 segmentos en LED rojo ("23:42") y lámpara auxiliar.
   - Armario ropero de doble puerta con tiradores dorados.
   - Estantería con libros de diversos lomos y colores, y pequeña planta suculenta en maceta.
   - Puerta de madera con marco y picaporte de latón.
   - Alfombra decorativa vintage en el centro del suelo.
   - Papelera metálica con bolas de papel arrugado junto al escritorio.
   - Pósteres retro de arquitectura de microprocesadores y temática ciberpunk 90s, y tablón de corcho con notas.
   - Sistema de colisiones AABB completo contra paredes y muebles con deslizamiento suave.

3. **Interacción con el Ordenador**:
   - Al aproximarse a la silla del escritorio, aparece un indicador en el HUD: `[E] Sentarse en el PC`.
   - La retícula central se transforma y emite un destello dorado.
   - Al pulsar `E` (o hacer clic sobre la silla):
     - Transición suave y cinemática de la cámara hacia la posición sentada en la silla (1.12 m).
     - La orientación de la cámara se alinea directamente con la pantalla del monitor CRT.
     - Los brazos se posicionan de forma natural sobre el escritorio, teclado y ratón.
     - Efectos de sonido procedurales de crujido de la silla y desmagnetización (*degauss*) + pitido POST del PC.
     - La pantalla del PC se enciende con destello CRT y despliega de forma interactiva el programa `nostalgiaxml_os_analizador_de_incidencias(1).html`.
     - El usuario puede interactuar con el 100% de las funciones del analizador XML (cargar archivos, ver reglas, revisar incidencias, ejecutar tests).
   - Para ponerse de pie:
     - El usuario puede pulsar la tecla `ESC`, `Q` o hacer clic en el botón superior `[ESC / Q] 🪑 LEVANTARSE DE LA SILLA`.
     - La cámara se eleva de nuevo a 1.70 m y da un paso atrás, devolviendo el control total para seguir caminando por la habitación.

4. **Efectos de Sonido Procedurales (Web Audio API)**:
   - Pasos sobre madera sincronizados con el ritmo de la marcha y carrera.
   - Crujido mecánico del resorte de la silla de oficina al sentarse y levantarse.
   - Encendido CRT (golpe de bobina de desmagnetización, zumbido de flyback y pitido de arranque del sistema).
   - Apagado CRT y clics de interruptores mecánicos.
   - Zumbido ambiental y de ventilación del cuarto.
   - 100% sin dependencias de archivos externos de audio (sin fallos 404).

---

## 🕹️ Controles

| Tecla / Entrada | Acción |
|---|---|
| **W, A, S, D** o **Flechas** | Caminar por la habitación |
| **Ratón** | Mirar alrededor en 360° (*Pointer Lock*) |
| **Shift** | Correr |
| **E**, **F**, **Enter** o **Clic** | Sentarse en el PC (al estar cerca de la silla) |
| **ESC**, **Q** o **Botón UI** | Levantarse de la silla del PC |
| **Botón 🔊** | Activar / silenciar efectos de sonido |

---

## 🚀 Cómo Ejecutar

Basta con abrir `index.html` en cualquier navegador web moderno (Google Chrome, Firefox, Microsoft Edge, Safari):

```bash
# Opción 1: Servidor local con Python
python3 -m http.server 8080

# Luego abrir en el navegador:
# http://localhost:8080
```

```bash
# Opción 2: Abrir directamente el archivo index.html en el navegador
```
