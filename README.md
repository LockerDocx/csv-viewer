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
   - Además de la ventana, se pueden encender y apagar lámparas, luces y televisión, abrir la nevera y manejar el grifo y la ducha. Ventana, nevera, libro y tapa del retrete tienen bisagras con aceleración/frenado suaves; invertir una apertura no provoca saltos de posición.
   - **Nuevas acciones cotidianas**: abrir y leer el libro del salón, regar la planta con su regadera (la tierra se oscurece y no admite más agua), lavarse las manos con el grifo abierto, lavar el plato usado y beber el vaso de agua de la mesa.
   - Comer, beber, regar y limpiar tienen duración, animaciones de manos/utensilios y una barra de progreso. Durante la acción se detiene el movimiento y se impide iniciar otra. El plato y su comida se ven en primera persona; comer deja el plato sucio y hay que lavarlo antes de servir de nuevo. Para lavarlo, llévalo vacío al fregadero y abre el grifo.
   - **Final opcional de la ventana**: mirando la ventana completamente abierta, pulsa `R`. Un diálogo explica que saltar termina la partida con la muerte del personaje; puedes cancelar con `ESC` o «Seguir en casa». Al confirmar hay un acercamiento, paso por el marco, breve caída con aceleración y fundido a negro **antes del impacto**, sin sangre, heridas, gritos ni sonido de impacto. La pantalla final permite reiniciar toda la partida. Caminar contra la ventana nunca activa este final. Puedes elegir «Solo fundido» (por defecto si el sistema solicita movimiento reducido) u omitir la animación.
   - **Luna**, una muñeca inflable adulta que siempre aparece completamente vestida (jersey, falda, mallas y zapatillas), ofrece gestos cariñosos aptos para todos los públicos: saludar, dar un abrazo, hacerle un cumplido y darle un beso en la mejilla con corazones, animación suave y fundido. No hay desnudez, contenido sexual ni animaciones explícitas. Cada gesto aumenta el contador de cariño del HUD.

4. **Simulación de vida en la casa** (`js/house.js`):
   - **Cocina**: la nevera contiene pollo, huevos, leche y tomate que puedes coger una vez abierta la puerta. No se sustituye lo que ya llevas al coger otro alimento. Pon comida cruda en la sartén del fuego: se cocina en ~6 s con chisporroteo y un "ding" al estar lista. Coge un plato, sirve la comida cocinada y cómetela en la mesa.
   - **Baño**: levanta o cierra la tapa del retrete, úsalo (con mucha probabilidad queda sucio), tira de la cadena (sonido de cisterna) y límpialo con el cepillo. Puedes abrir la ducha y ducharte de verdad, con sonido de agua.
   - **Salón**: la televisión tiene 5 canales "reales" (Telenoticias 24h, Deportes, Cine Clásico, Documental, Música Retro) dibujados proceduralmente con logotipo, gráficos y líneas de barrido.

5. **Mundo vivo** (`js/world.js`):
   - Ciclo día/noche completo (~36 min por día) que cambia cielo, niebla, sol/luna e intensidad de las luces; reloj visible en el HUD.
   - La ventana ya no es un cartel: al otro lado hay una ciudad 3D con edificios de ventanas iluminadas, tráfico animado en dos sentidos con faros y luces traseras, luna y estrellas que aparecen al anochecer.
   - Ruido de calle constante que se atenúa al cerrar la ventana y con la distancia al mundo exterior.

6. **Interacción con el Ordenador**:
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

7. **Efectos de Sonido Procedurales (Web Audio API)**:
   - Pasos sobre madera sincronizados con el ritmo de la marcha y carrera.
   - Crujido mecánico del resorte de la silla de oficina al sentarse y levantarse.
   - Encendido CRT (golpe de bobina de desmagnetización, zumbido de flyback y pitido de arranque del sistema).
   - Apagado CRT y clics de interruptores mecánicos.
   - Zumbido ambiental y de ventilación del cuarto.
   - Tráfico de la calle (atenuado por la ventana cerrada), cisterna del retrete, ducha, sartén cocinando y campanilla de comida lista.
   - 100% sin dependencias de archivos externos de audio (sin fallos 404).

---

## 🕹️ Controles

| Tecla / Entrada | Acción |
|---|---|
| **W, A, S, D** o **Flechas** | Caminar por la casa |
| **Ratón** | Mirar alrededor (*Pointer Lock*); haz clic en el juego para recuperar el control del ratón |
| **Shift** | Correr |
| **E**, **F**, **Enter** o **Clic** | Interactuar con el objeto señalado |
| **R** mirando la ventana abierta | Confirmación del final opcional (ESC cancela) |
| **E**, **ESC** o **Q** | Levantarse de la cama |
| **E** o **Clic** sobre Luna | Abrir el menú de gestos cariñosos (saludo, abrazo, cumplido, beso en la mejilla) |
| **ESC** | Cerrar el menú de Luna y volver a caminar |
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

La prueba sin dependencias comprueba la conectividad de las habitaciones, la selección de las 29 interacciones del entorno, las transiciones de cama y PC, los gestos de Luna, las tareas temporizadas, bisagras reversibles, lavado de platos, bloqueo de movimiento y el final de la ventana (confirmar/cancelar/omitir/reiniciar, movimiento reducido y estado terminal). Usa dobles de Three.js y DOM; **no es una prueba visual ni una medición de FPS**. Los modelos siguen siendo procedurales y estilizados, no fotorrealistas.

### Recorrido de revisión en navegador (WebGL)

1. Abrir/cerrar ventana y nevera, invertir el movimiento a mitad y comprobar que no hay saltos. No debe poder cogerse comida con la nevera cerrada.
2. Leer el libro y regar la planta en el salón. Ver tapa, regadera, chorro y tierra húmeda; intentar regar otra vez.
3. Cocinar → servir → comer en la mesa → llevar el plato sucio al fregadero → abrir el grifo → lavar. Comprobar utensilio, plato visible, progreso y devolución del control. Dejar el plato para lavarse las manos o beber agua.
4. Levantar la tapa, usar y limpiar el retrete; observar el cepillo y la desaparición gradual de la mancha. Abrir/cerrar ducha, también con audio silenciado.
5. Mirar la ventana abierta y pulsar `R`: cancelar con botón y con ESC. Volver a confirmar: comprobar caída, negro antes del impacto, fin y reinicio. Repetir con «Solo fundido» y con «Omitir animación». No se puede salir caminando ni interactuar después del final.
6. Confirmar que cama, PC (incluida escritura en el iframe) y Luna siguen funcionando.
