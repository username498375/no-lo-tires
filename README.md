# ¡No lo tires! — v1.2.1

Juego local de equilibrio para dos jugadores en un mismo dispositivo.

- El objeto de cada turno se desplaza automáticamente de izquierda a derecha por encima de la pila. También puedes arrastrarlo horizontalmente para detener el movimiento automático y ajustar la posición, sin bajar la altura. Puedes girarlo a izquierda o derecha en pasos de 30 grados. Pulsa **¡Soltar!** en el momento oportuno para que caiga desde una altura mayor, con un recorrido claramente visible.
- 14 objetos de casa con ilustraciones infantiles originales.
- Gravedad y colisiones entre cuerpos rígidos convexos, con fricción y rotación, simuladas a 120 Hz.
- El turno se alterna cuando los objetos están estables. Los objetos no se rompen al chocar entre sí. Solo se pierde cuando algún objeto toca el suelo, no cuando vuelca sobre la mesa.
- El marcador se conserva entre rondas durante la sesión. No transmite ni persiste información de los jugadores.

## Desarrollo
Sitio estático sin dependencias externas, archivos servidos desde la raíz del repositorio. Para iniciar un servidor web local, desde el directorio raíz:

```sh
python3 -m http.server 8000
```

Abrir http://localhost:8000. Controles de teclado opcionales: Q/E para girar, flechas izquierda/derecha para desplazar, espacio o flecha abajo para soltar.
