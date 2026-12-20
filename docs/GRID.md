# G14 · Ingeniería eléctrica y control industrial

![Render de Blender de los siete equipos eléctricos](g14-grid.webp)

El render muestra los modelos sin las lecturas dinámicas que dibuja el cliente en las pantallas.

## Sala de control en el juego

![Sala de control y subestación en una red de prueba](g14-dispatch.webp)

Cinco extractores solicitan 450 kW a un generador de 240 kW. La sala mantiene P1 y P2 en servicio. Las filas rojas identifican las tres ramas desconectadas.

![Prioridades activas y ramas desconectadas en RIG](g14-priorities.webp)

## Protege la alimentación de agua

1. Fabrica una subestación, interruptores de prioridad y una sala de control en **Fabricar → Energía**.
2. Conecta el generador y la sala directamente a la subestación. Lleva un cable desde la subestación a cada interruptor y otro desde el interruptor hasta el equipo o poste que alimenta.
3. Entra en la sala y abre su panel. Asigna P1 a la bomba, P2 y P3 a dos extractores y P5 al extractor que puede esperar. También puedes ajustar cada interruptor en su propio panel.
4. Con 240 kW disponibles y los cuatro equipos solicitando 315 kW, el último extractor se desconecta. La bomba y los otros dos consumen 225 kW. Al pausar uno de ellos, el tercero vuelve a arrancar.

El sistema retira grupos completos desde P5 hasta P1. Si ni siquiera alcanza para el grupo más importante en uso, sus máquinas comparten la potencia. Las redes sin interruptores conservan el reparto proporcional. Un segundo cable directo al generador puede puentear la protección. En una cadena de interruptores manda el menos protegido.

La sala controla solo los interruptores de su red. Muestra demanda, potencia disponible, reservas, cortes y generación de ciclo combinado. La subestación admite 16 conexiones y permite consultar la red.

## Generación, reserva y transporte

- **Geotermia**. Compara la lectura del holograma antes de colocar la central. Produce entre 600 y 2400 kW de día y de noche según las coordenadas. Requiere terreno natural y 80 m de separación entre centrales.
- **Banco industrial**. Almacena 1200 MJ, carga hasta 3,6 MW y entrega hasta 6 MW. Puede compartir red con baterías pequeñas. Para reconectar una rama usando baterías se comprueba que la reserva sostenga el déficit durante cinco segundos.
- **Transformadores**. Alcanzan 240 m entre sí, 120 m hasta una torre y 60 m hasta una subestación. Los demás enlaces mantienen su alcance habitual.
- **Canalización**. Coloca dos cajas en cimientos continuos y conéctalas. Para seguir un muro, alinea las cajas a medio metro del borde en el mismo lado. Si retiras el apoyo intermedio, el cable vuelve a quedar suspendido. La distancia entre cajas incluye el desnivel.

Los equipos se desbloquean con las tecnologías existentes de energía solar, alta tensión, lógica y fabricación industrial. La configuración de prioridades persiste en la partida. La simulación recalcula las ramas cuando cambia el cableado.
