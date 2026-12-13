# 🚀 Invasores — Juego del Avión

Juego arcade de naves espaciales desarrollado con **HTML5 Canvas**, **CSS3** y **JavaScript (Vanilla)**, diseñado para jugarse tanto en PC como en dispositivos móviles.

---

## ✨ Características principales

* **25 Niveles progresivos:** Dificultad gradual con oleadas de naves enemigas, disparos y partículas de explosión.
* **5 Jefes cada 5 niveles (Niveles 5, 10, 15, 20 y 25):**
  * Cada jefe mide la mitad del ancho horizontal del lienzo y se desplaza de izquierda a derecha.
  * Realiza disparos normales, lanza bombas con metralla y ejecuta ataques de rayo láser con aviso previo.
  * **Vida escalonada:** Inicia en **500 HP** en el jefe del Nivel 5 y escala progresivamente hasta **3,000 HP** en el jefe del Nivel 25.
* **Sistema de puntuación y Rayo Láser recargable:**
  * Cada nave enemiga destruida otorga **10 puntos**.
  * Cada **200 puntos** acumulados se carga el Rayo Láser del jugador (indicado en la punta de la nave, con brillo intermitente al estar listo).
  * El rayo dura **5 segundos**, limpia enemigos y proyectiles en su trayectoria e inflige **20 puntos de daño por segundo** al jefe; los disparos normales causan **10 puntos de daño** por impacto.
* **Pantalla completa automática en móviles:** Al pulsar **JUGAR AHORA** (o jugar de nuevo) en dispositivos móviles/táctiles, solicita el modo pantalla completa y sale de él al finalizar la partida (cuando el navegador lo permite).
* **Récord local y pausa:** Guarda automáticamente la puntuación máxima en `localStorage` y permite pausar o reanudar la partida en cualquier momento.
* **Audio retro sin dependencias externas:** Efectos de sonido generados en tiempo real con **Web Audio API**.

---

## 🎮 Controles

### En PC
* `⬅️` / `➡️` *(Flechas izquierda / derecha)*: Mover la nave.
* `A`: Disparar munición.
* `S`: Activar el Rayo Láser (cuando esté cargado a 200 pts).
* `P` o `Esc`: Pausar / reanudar el juego.

### En dispositivos móviles
* **Control circular izquierdo:** Arrastra hacia la izquierda o derecha para mover la nave.
* **Botón `🔥 FUEGO` (derecha):** Disparar munición.
* **Botón `⚡ RAYO` (derecha):** Activar el Rayo Láser cuando esté cargado.

---

## 📁 Estructura del proyecto

```text
invasores/
├── index.html          # Estructura principal, HUD y pantallas del juego
├── avion.css           # Estilos arcade, interfaz adaptable y controles móviles
├── README.md           # Documentación del proyecto
├── avion/
│   ├── main.js         # Estado del juego, HUD, colisiones, rayo láser y renderizado
│   ├── audio.js        # Recursos gráficos, estrellas de fondo y audio Web Audio API
│   ├── levels.js       # Configuración de los 25 niveles e IA de los jefes
│   └── controls.js     # Controles de teclado, joystick táctil y pantalla completa móvil
└── assets/
    ├── player.png      # Imagen de la nave del jugador
    ├── enemy.png       # Imagen de las naves enemigas
    └── boss.png        # Imagen de las naves jefe
