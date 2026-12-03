# Una casa de noche — Videojuego en primera persona

Explora una casa 3D de noche como un hombre en primera persona. Desde el dormitorio se puede salir al recibidor y al salón, continuar a la cocina y entrar en el baño. En el dormitorio también puedes tumbarte en la cama o sentarte ante el ordenador para abrir el analizador XML (`nostalgiaxml_os_analizador_de_incidencias(1).html`).

---

## 🎮 Características Principales

1. **Perspectiva en Primera Persona ("Eres un hombre")**:
   - Altura de cámara realista a nivel de ojos (1.70 m al estar de pie, 1.12 m al sentarse).
   - Brazos y manos 3D masculinos visibles en primera persona con mangas de camisa azul/marino, que se balancean suavemente al caminar y se apoyan en el escritorio al sentarse.
   - Cuerpo masculino visible al inclinar la vista hacia abajo (torso, pantalones vaqueros y calzado de cuero).
   - Movimiento fluido con balanceo de cabeza (*head bobbing*), aceleración, frenado e inercia.

2. **Mapa: la casa**:
   - Dormitorio, recibidor, salón, cocina y baño conectados por pasos transitables y con colisiones en paredes y muebles.
   - Salón con sofá, mesa, televisión y planta; cocina con nevera, fregadero, fogones y mesa; baño con lavabo, inodoro y ducha.
   - Suelo de parqué de madera con vetas, brillo y clavos generados proceduralmente en Canvas.
   - Paredes con zócalos y molduras de techo clásicas.
   - Ventana abierta con hoja abatible y vistas nocturnas a la ciudad; se puede cerrar y volver a abrir.
   - Puesto de trabajo con escritorio de madera oscura, lámpara de banquero con pantalla de cristal esmeralda y luz cálida, torre de PC retro con ranuras para disquetes 3.5"/5.25" y LED de disco parpadeante, teclado mecánico, alfombrilla, ratón retro, taza de café y notas adhesivas.
   - Monitor CRT vintage con carcasa beige, curvatura de tubo catódico, botones de ajuste, LED de encendido y pantalla activa con salvapantallas de fósforo verde.
   - Silla de oficina ergonómica giratoria con ruedas cromadas y cojín acolchado donde sentarse.
   - Cama completa con cabecero de madera, edredón azul marino y almohadas.
   - Mesilla de noche con reloj despertador digital de 7 segmentos en LED rojo ("23:42") y lámpara auxiliar.
   - Armario ropero de doble puerta con tiradores dorados.
   - Estantería con libros de diversos lomos y colores, y pequeña planta suculenta en maceta.
   - Un paso abierto comunica el dormitorio con el resto de la casa.
   - Alfombra decorativa vintage en el centro del suelo.
   - Papelera metálica con bolas de papel arrugado junto al escritorio.
   - Pósteres retro de arquitectura de microprocesadores y temática ciberpunk 90s, y tablón de corcho con notas.
   - Sistema de colisiones AABB completo contra paredes y muebles con deslizamiento suave.

3. **Interacciones**:
   - Acércate a un objeto y míralo hasta que aparezca el indicador; pulsa `E` o haz clic para interactuar.
   - La cama permite tumbarse, mirar alrededor y levantarse con `E`, `Q` o `ESC`.
   - Además de la ventana, se pueden encender y apagar lámparas, luces y televisión, abrir la nevera y manejar el grifo y la ducha. Son interacciones visuales sencillas.

4. **Interacción con el Ordenador**:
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

5. **Mundo vivo: ciclo día/noche y ciudad real**:
   - Ciclo completo de día y noche (10 minutos por día): el cielo, la niebla, el sol, la luna y las luces ambientales cambian de tono e intensidad; las farolas se encienden al anochecer.
   - La ventana no es una foto: hay una ciudad con profundidad en 3 capas (fachadas cercanas con ventanas iluminadas aleatorias, manzanas intermedias y skyline lejano).
   - Tráfico real: coches que circulan por la calle con faros, pilotos traseros y haces de luz que barren la habitación por la noche; farolas, antenas con balizas rojas parpadeantes.
   - El sonido de la calle (rumor de tráfico) se atenúa de verdad al cerrar la ventana y vuelve al abrirla.

6. **Simulación de vida en la casa**:
   - **Cocinar**: coge un huevo de la nevera, enciende el fuego, rompelo en la sartén y espera a que la tortilla se cuje (con chisporroteo). Sacala con un plato en las manos.
   - **Platos**: pila de platos en la encimera; llevarlos, ponerlos en la mesa del comedor, comer (recupera el hambre) y fregar el plato sucio en el fregadero.
   - **Baño**: levantar/bajar la tapa del inodoro, usarlo (la vejiga debe estar baja), tirar de la cadena (con sonido de cisterna) y limpiar el retrete con el cepillo porque queda sucio tras usarlo.
   - **Ducha**: ducharse restablece la higiene al 100% con ruido de agua real.
   - **Televisor con programas reales**: 4 canales (informativo, deportes, cine, documentales) con rótulos en pantalla; pulsa E de nuevo para cambiar de canal.
   - **Necesidades**: hambre, higiene y vejiga decaen con el tiempo y se muestran en el HUD.

7. **Rendimiento y sonido**:
   - Pixel ratio limitado a 1.5 y edificios estáticos con matrices congeladas para mantener 60fps.
   - Nuevos sonidos procedurales: tráfico callejero, ducha, cisterna, chisporroteo al cocinar, agua y masticar.

8. **Efectos de Sonido Procedurales (Web Audio API)**:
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
| **W, A, S, D** o **Flechas** | Caminar por la casa |
| **Ratón** | Mirar alrededor (*Pointer Lock*); haz clic en el juego para recuperar el control del ratón |
| **Shift** | Correr |
| **E**, **F**, **Enter** o **Clic** | Interactuar con el objeto señalado |
| **E**, **ESC** o **Q** | Levantarse de la cama |
| **ESC**, **Q** o **Botón UI** | Levantarse de la silla del PC (al escribir en el programa, `Q` escribe normalmente) |
| **Botón 🔊** | Activar / silenciar efectos de sonido |

---

## 🚀 Cómo Ejecutar

Abre `index.html` en un navegador moderno con WebGL. Three.js y algunas dependencias del programa integrado se cargan desde CDN, por lo que se necesita conexión a Internet. Se recomienda un servidor local para que el juego y el iframe compartan origen:

```bash
# Opción 1: Servidor local con Python
python3 -m http.server 8080

# Luego abrir en el navegador:
# http://localhost:8080
```

También se puede abrir el archivo directamente, aunque algunos navegadores restringen el acceso al iframe en `file://`; en ese caso, utiliza el servidor local y el botón para levantarte del PC.

## Comprobación rápida

```bash
node tests/house.test.js
```

La prueba sin dependencias comprueba la conectividad de las habitaciones, la selección y el cambio de estado de las interacciones, las transiciones de cama y PC, el mundo exterior (tráfico y ciclo día/noche) y la simulación de vida completa (cocinar, platos, comer, inodoro, cadena, cepillo, ducha y canales de TV). Para comprobar el renderizado y el control del ratón se necesita además un navegador con WebGL.
