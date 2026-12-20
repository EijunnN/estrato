# Estrato · Propuesta de G15 a G20

**Decisión recomendada.** Probar G15 con gente que nunca haya jugado antes de producir otra familia de máquinas. Mantener el requisito de construir megafábricas. Hacer que cada expansión responda a una pregunta que el jugador ya tenga en su partida.

La promesa de Estrato es poder enviarle un enlace a un amigo, montar juntos una primera línea y terminar coordinando una fábrica que se extiende desde la superficie hasta el borde de un agujero negro. La primera cinta debería anticipar ese destino. La última entrega debería dejar ver todo lo que construyeron para conseguirlo.

## Punto de partida comprobado

El catálogo compartido registra 102 tipos de máquina, 221 ítems, 32 tecnologías y 145 recetas de fabricación. La campaña tiene nueve fases. Los números G indican bloques de desarrollo, independientes de las fases jugables.

- **Fases 1 a 4.** Exploración, suministro eléctrico, automatización, vapor, gases, logística de larga distancia y ensamblaje orbital. La primera entrega pide 60 lingotes de ferrita y 40 de cobre. AURA ya acompaña al jugador hasta su primera línea automática.
- **G4 a G6.** Física avanzada, energía de fusión y antimateria, gravedad controlada y transporte gravitacional. Ocupan las fases 5 a 7.
- **G7 y G8.** Estación, EVA, asteroides, industria orbital y Corona de la singularidad. Ya existen perturbaciones y ventanas de operación en el espacio profundo.
- **G9 y G10.** Certificaciones industriales de producción sostenida, extracción por niveles, vetas profundas y cadenas de manufactura. El panel I ya compara capacidad, producción y causas de parada.
- **G11.** Petróleo, plantas con varias salidas, presión y generación con combustibles. La campaña ya penaliza dejar subproductos bloqueados.
- **G12 y G13.** Transporte continental, trenes, camiones, cisternas, aeronaves, rutas grabadas y horarios. Un vehículo conserva la carga que no consigue entregar.
- **G14.** Reserva, subestaciones, geotermia, alta tensión y desconexión de ramas por prioridad. Ya se puede proteger la bomba que mantiene viva una central de vapor.

Las siete certificaciones de campaña exigen 6, 16, 20, 32, 38, 48 y 64 máquinas activas en las fases 3, 4, 4, 6, 7, 8 y 9. El Faro exige diez minutos consecutivos con al menos 45 segundos por minuto de producción simultánea al 90 % de suministro o más. El siguiente paso de diseño es que el jugador pueda averiguar dónde intervenir y coordinar una solución.

Fuentes del código — [campaña](../src/shared/campaign/phases.ts), [expansiones](../src/shared/campaign/expansions.ts), [certificaciones](../src/shared/industry/contracts.ts), [catálogo](../src/shared/data/). Las cifras antiguas del README y la tabla de INDUSTRY.md requieren actualización.

## G15 · Primera señal

**Pregunta del jugador.** ¿Para qué estoy construyendo esto?

Al llegar, el visor recoge una transmisión incompleta de la estación. El Nexo muestra la pieza que falta, los dos materiales de la primera entrega y la silueta de su destino. AURA usa los pasos de la expedición guiada actual. Quien ya conoce el juego puede empezar directamente.

1. En cuanto el jugador monta su primera línea, el visor permite seguir un lingote desde la fundidora hasta el Nexo. Si termina en un almacén, se reconoce la automatización y se explica cómo entregar el material.
2. Ante una parada, AURA señala una causa comprobable y una acción concreta. Por ejemplo, marcar el generador vacío que dejó sin corriente a la fundidora. Respetar silencio, subtítulos e idioma de cada operador.
3. La primera entrega aceptada ilumina una sección de la proyección orbital. Al completar la fase, la estación responde con una señal visible desde la fábrica. Conservar los requisitos de lanzamiento existentes.
4. Si entra un amigo, ve qué falta y puede elegir una tarea libre, como montar el cobre mientras el anfitrión prepara la ferrita. Tareas voluntarias, sin permisos exclusivos. Al volver, mostrar lo terminado, lo pendiente y el último problema abierto.

**Primer prototipo.** Reutilizar Nexo, AURA, marcadores y progreso autoritativo. Una sola cadena de diagnóstico, una animación de señal y una tarjeta compartida. Sin edificio nuevo. Probar entrega manual, cinta, partida avanzada, regreso, desconexión y dos jugadores entregando a la vez. No duplicar carga ni volver a conceder recompensas.

**Decisión de continuidad.** Observar primero cinco sesiones con la versión actual. Después probar con diez personas nuevas, cuatro en dos parejas y seis a solas. Objetivo de diseño por sesión: al menos seis de ocho sesiones con una línea entregando sin intervención externa antes de 20 minutos. Preguntar individualmente qué se está construyendo y para qué. Buscar ocho respuestas claras de diez. Registrar el primer atasco y si regresan voluntariamente en siete días, con consentimiento. Son señales cualitativas de un piloto pequeño. Si falla el tendido de cables, corregir esa interacción antes de añadir más diálogos.

## G16 · Pulso de fábrica

**Pregunta.** ¿Por qué estoy produciendo 18 circuitos por minuto si necesito 30?

Desde una fila de I, enfocar la línea en el mundo. Mostrar flujo real, capacidad y primer bloqueo observado. Seguir las dependencias desde el producto hasta una cinta saturada, una entrega tardía o una rama sin energía. Distinguir lo medido de una estimación. Si faltan datos, indicarlo. Compartir la ubicación con un compañero mediante un marcador.

**Prueba de salida.** Preparar tres fábricas con el mismo déficit aparente y causas distintas. El jugador debe localizar la causa y comprobar la recuperación en el siguiente intervalo. Cubrir bucles, rutas mixtas y almacenes intermedios. Calcular el detalle bajo demanda y compartir solo los datos de la línea consultada.

## G17 · Distritos industriales

**Pregunta.** ¿Cómo ampliamos la colonia sin rehacer a mano cada ruta?

Delimitar en el mapa un distrito, darle nombre y fijar una reserva mínima y una demanda por minuto. Los almacenes y estaciones existentes anuncian excedentes. Los vehículos autorizados eligen entregas entre recorridos válidos según prioridad, capacidad y tiempo. Las rutas manuales siguen funcionando. Cada carga queda reservada una sola vez. Un compañero puede encargarse de un distrito sin bloquear al resto.

**Prueba de salida.** Dos plantas compiten por cobre. Cambiar la prioridad redirige el próximo despacho disponible. Una interrupción de suministro agota la reserva de forma visible. Guardar a mitad del trayecto, reconectar y comprobar conservación de materiales. Introducir el sistema con el proyecto continental, sin invalidar certificaciones previas.

## G18 · Mareas de la singularidad

**Pregunta.** ¿Puede sostenerse mi fábrica cuando cambia el entorno?

Extender la previsión de perturbaciones de G8 a la superficie y la estación. Durante una marea anunciada, la transmisión de la Corona pierde capacidad y se abre una ventana de producción de alto rendimiento en órbita. El jugador decide si acumular energía, priorizar ramas, aplazar envíos o aprovechar el pico con reservas locales. El cielo, los instrumentos y el sonido anticipan el cambio.

**Prueba de salida.** Superar un ciclo con dos estrategias comprobadas, una con reservas y otra redistribuyendo carga. El pronóstico debe coincidir entre clientes y sobrevivir a una recarga. Introducirlo en un ensayo activado por la colonia después de aprender a operar la Corona. Sin daños aleatorios, castigo por estar desconectado ni reinicios de certificaciones ganadas.

## G19 · El puente orbital

**Pregunta.** ¿Qué obra justifica producir a esta escala?

Construir un anillo de transferencia visible desde tierra, con segmentos que llegan físicamente desde varios distritos. Los cargueros de G7 llevan materiales y devuelven componentes de microgravedad. Cada tramo activo abre una nueva capacidad de transferencia. La puesta en marcha exige mantener flujos de ida y vuelta durante una marea. El estado de la obra se comparte en el cielo, en el mapa y en la estación.

**Prueba de salida.** La nueva fase posterior al Faro exige industria sostenida en ambas regiones. Un almacén precargado por sí solo no puede completarla. Validar dos configuraciones de fábrica y una partida individual antes de fijar tasas. Conservar acceso al final de G8 en partidas antiguas. El anillo tiene que cambiar el transporte cotidiano tras su inauguración.

## G20 · Segunda luz

**Pregunta.** ¿Qué merece la pena hacer con toda esa energía?

La colonia envía una semilla industrial por el puente. Elegir entre varios destinos con mapas de recursos y ventanas energéticas conocidas. Empezar por un único enclave remoto automatizado, representado en el mapa, con balance verificable de suministros y retornos. La colonia original sigue produciendo. La primera señal recibida del enclave repite el motivo sonoro de G15 y muestra el recorrido de los materiales desde la fábrica fundadora.

**Prueba de salida.** La expansión debe alterar al menos una decisión en la fábrica original. Probar dos destinos con estrategias de abastecimiento distintas, una expedición recuperable tras fallo y reanudación sin duplicar cargamentos. Abrir una segunda superficie 3D solo si el piloto demuestra que los jugadores quieren habitarla y hay presupuesto técnico.

## Rendimiento y orden de inversión

Ejecución local con Bun 1.5.0. En logística, 10.000 almacenes, 100 trenes y 100 camiones dieron 1,66 ms en el percentil 95 y 34,50 ms de máximo. En petroquímica, 5.012 máquinas y 4.654 tuberías dieron 8,92 ms por paso de 0,1 s. Se reproducen con `bun tools/freight/bench.ts` y `bun tools/petro/bench.ts`. Son pruebas independientes con intervalos y cargas distintos. Excluyen el coste de una sesión completa con red y renderizado.

Antes de G17, conservar partidas de referencia con 1.000, 5.000 y 10.000 máquinas, tráfico y producción reales. Repetir un recorrido por fábrica, mapa y órbita con uno, cuatro y ocho clientes. Anotar hardware, resolución, tiempos de fotograma y tick p50/p95/p99, memoria, tráfico, pausas de guardado y reconexiones. Presupuesto provisional para el equipo objetivo a 1080p: 16,7 ms por fotograma habitual y menos de 33,3 ms en p95. En servidor a 20 Hz mantener el p95 por debajo de 40 ms. Definir qué tamaño se soporta con esos objetivos después de medir.

**Orden de inversión.** Autorizar primero el piloto de G15 y la medición del cliente. G16 y G17 dependen de que los jugadores estén llegando a esos problemas. Prototipar G18 en una sala de ensayo antes de alterar la campaña. G19 y G20 son la dirección creativa a largo plazo. Mantener juego individual, cooperativo, modo local, traducciones ES/EN y migración de partidas como criterios de entrega para cada bloque.
