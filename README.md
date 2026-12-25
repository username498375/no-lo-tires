# ¡No lo tires! — v2.0.0

Minijuego de equilibrio para una o dos personas en un mismo dispositivo.

- Empieza directamente en **1P**: cada objeto estabilizado suma un punto. El récord personal se guarda localmente, bajo una clave exclusiva de este minijuego.
- Cambia a **2P** con el selector de la cabecera para alternar turnos y competir por victorias.
- El objeto se desplaza automáticamente. Arrástralo horizontalmente para ajustar su posición, gíralo con las flechas y pulsa **¡Soltar!**. La distancia de caída se mantiene en 180 unidades físicas.
- La cámara asciende con la torre manteniendo el tamaño visual de los objetos. Durante una caída normal permanece inmóvil; si un objeto desciende y alcanza el 88 % de la altura del tablero, lo sigue hacia abajo.
- Una caída que se resuelve sobre la mesa no termina la partida. Solo se pierde cuando algún objeto toca el suelo. Tras una derrota, la cámara muestra la escena completa si el tamaño de los objetos lo permite, o desciende hasta el suelo.
- 14 ilustraciones originales; gravedad y colisiones entre cuerpos rígidos convexos, con fricción y rotación a 120 Hz.
- No transmite información de los jugadores. Si no se puede utilizar el almacenamiento local, el récord continúa disponible en la sesión.

## Jugar

https://username498375.github.io/no-lo-tires/

## Desarrollo

Web estática sin dependencias externas. Desde la raíz:

```sh
python3 -m http.server 8000
```

Abrir http://localhost:8000. Controles de teclado: Q/E para girar, flechas izquierda/derecha para desplazar, espacio o flecha abajo para soltar.

## Pruebas

```sh
node --test tests/*.test.mjs
```
