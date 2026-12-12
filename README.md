🚀 Invasores — Juego del Avión

Juego arcade de naves espaciales desarrollado con HTML5 Canvas, CSS3 y JavaScript (Vanilla), diseñado para jugarse tanto en PC como en dispositivos móviles.

✨ Características principales

25 Niveles progresivos: Dificultad gradual con oleadas de naves enemigas, disparos y partículas de explosión.

5 Jefes cada 5 niveles (Niveles 5, 10, 15, 20 y 25):

Cada jefe mide la mitad del ancho horizontal de la pantalla y se mueve de izquierda a derecha.

Realiza disparos normales, lanza bombas con metralla y ejecuta ataques de rayo láser con aviso previo.

Vida escalonada: Inicia en 500 HP en el jefe del Nivel 5 y escala progresivamente hasta 3,000 HP en el jefe del Nivel 25.

Sistema de puntuación y Rayo Láser recargable:

Cada nave enemiga destruida otorga 10 puntos.

Cada 200 puntos acumulados se carga el Rayo Láser del jugador (indicado en la punta de la nave con brillo intermitente al estar listo).

El rayo dura 5 segundos, limpia enemigos y proyectiles en su trayectoria e inflige 20 puntos de daño por segundo al jefe; los disparos normales causan 10 puntos de daño por impacto.

Récord local y pausa: Guarda automáticamente la puntuación máxima en localStorage y permite pausar la partida.

🎮 Controles

En PC

⬅️ / ➡️ (Flechas izquierda / derecha): Mover la nave.

A: Disparar munición.

S: Activar el Rayo Láser (cuando esté cargado a 200 pts).

P o Esc: Pausar / reanudar el juego.

En dispositivos móviles

Control circular izquierdo: Arrastra hacia la izquierda o derecha para mover la nave.

Botón 🔥 FUEGO (derecha): Disparar munición.

Botón ⚡ RAYO (derecha): Activar el Rayo Láser cuando esté cargado.

📁 Estructura del proyecto

invasores/
├── avion.html          # Estructura principal, HUD y pantallas del juego
├── avion.css           # Estilos arcade, interfaz adaptable y controles móviles
├── avion.js            # Lógica del juego, 25 niveles, jefes, rayo láser y audio Web Audio API
├── README.md           # Documentación del proyecto
└── assets/
    ├── player.jpg      # Imagen de la nave del jugador
    ├── enemy.jpg       # Imagen de las naves enemigas
    └── boss.jpg        # Imagen de las naves jefe


🌐 Publicación en GitHub Pages

Sube todos los archivos y la carpeta assets/ a un repositorio en GitHub.

Ve a Settings > Pages.

En Branch, selecciona main y la carpeta / (root), luego haz clic en Save.

Accede a la URL generada por GitHub Pages (https://<tu-usuario>.github.io/<nombre-repo>/avion.html).
