# UX6 · Progresión y longevidad

## Avanzar

La campaña tiene nueve fases. El lanzamiento de la cuarta habilita el siguiente capítulo en el Nexo. Hasta la octava, el HUD y las partidas guardadas distinguen una fase terminada del final de la campaña. El inicio de cada expansión sigue siendo una decisión compartida desde el Nexo.

El panel **P** orienta el arranque de vapor y divide la fase 4 en refrigeración y fisión, conexión de tren y dron, petroquímica y carga orbital. Los botones llevan al primer requisito de investigación pendiente o a la ficha del equipo desbloqueado. Las entregas, investigaciones y obras adelantadas siguen siendo válidas.

## Certificaciones

En **I** se muestran los objetivos por minuto, la racha y los déficits de la última ventana. En los proyectos nuevos de campaña se aplican estas reglas.

- El contador simultáneo considera las salidas requeridas y los insumos de sus rutas estándar. También cuentan recetas alternativas con esas salidas. Se comprueba qué se produce, sin exigir que cada unidad acabe físicamente en el Nexo.
- Los pozos cuentan si se exige producción de crudo. Una salida de fluido bloqueada en una planta ajena a la cadena ya no invalida el minuto. El panel indica la última planta que bloqueó la producción y distingue litros, potencia y segundos.
- Hasta el primer minuto válido se acredita un máximo del 75 % por medio de transporte y por producto orbital. Al superar ese minuto se habilita el resto, incluso si después se pierde la racha. El exceso de carga orbital queda en la estación. El transporte terrestre sigue entregando la mercancía y solo se limita el crédito del proyecto. El Nexo acepta reservas completas.
- Se conservan las condiciones de los proyectos que ya estaban activos en partidas anteriores. La partida mantiene su versión. Los campos nuevos del progreso son opcionales.

## Tras el Faro y el primer amanecer

Activa un contrato en **I** y consulta los ritmos y la investigación en **P**. Cada especialización requiere seis minutos consecutivos. En cada minuto el servicio debe estar operativo al menos 45 segundos, además de las cuotas industriales. Dos instalaciones simultáneas no duplican el tiempo.

| Especialización | Servicio | Cambio de producción o transporte |
|---|---|---|
| Automatización | Sensor lógico emitiendo señal | Más circuitos y procesadores |
| Alta tensión | Transformador alimentado en red con consumo | Más vigas, tren y carretera |
| Robótica | Torre en funcionamiento con drones instalados | Motores y carga por dron |
| Ciclo combinado | Central generando electricidad | Polímeros y potencia generada por ciclo combinado |

Cada vuelta de cuatro contratos añade cuatro máquinas simultáneas, desde 64 hasta 88. Las cuotas específicas crecen hasta la séptima vuelta. Los volúmenes de carga continúan creciendo. El modo libre permite ensayar sin exigir el servicio.

## Bitácora voluntaria

En **I → Bitácora**, cada operador decide si activa el registro local para su nombre, sala y semilla. No hay envío a un servidor de analítica. La opción de desactivar y borrar elimina el registro de esa combinación.

La bitácora guarda tiempo activo por fase, tiempo individual y cooperativo, rachas perdidas, proyectos certificados observados y la primera entrega a almacén o Nexo detectada por la sala durante el registro. Conserva los totales y las últimas 20 sesiones. Excluye pestañas ocultas, ventanas sin foco y tiempo tras 60 segundos de inactividad. Al volver tras más de 30 minutos se abre una sesión nueva.

Las salidas y los regresos sirven para investigar atascos con el consentimiento del participante. Una sesión sin retorno registrado puede significar un cambio de dispositivo, una pausa o un borrado. Estos datos locales no permiten estimar por sí solos la retención del conjunto de jugadores.

## Comprobación

Ejecuta `bun tools/audit/progression.ts` para simular los siete registros de certificación con un envío inicial y reposición. El script comprueba la contabilidad mediante eventos sintéticos. Ejecuta `bun run check` para validar también simulación, persistencia, navegación y traducciones.
