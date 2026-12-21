# Estrato · Auditoría previa a G16

Este informe describe la situación anterior a [UX6](UX6.md). El script de auditoría ya aplica las nuevas reglas de transporte y especialización.

**Decisión recomendada.** Mantener la escala industrial obligatoria. Corregir la señal de fin prematuro, medir los atascos de las fases 2 a 4 y hacer que el diagnóstico explique una pérdida de ritmo. Posponer cualquier aumento global de costes.

## Evidencia y límites

Reproducir con `bun tools/audit/progression.ts`. Lee 9 fases, 33 objetivos, 7 proyectos, 32 tecnologías, 145 recetas de fabricación, 102 tipos de máquina y 221 ítems. Usa las rutas nominales de UX5. La simulación envía eventos sintéticos al registro real del servidor sin abrir partidas. No estima tiempos de exploración, construcción, viajes, investigación, errores ni cooperación.

| Fase | Objetivos | Unidades de fase | Productos distintos en sus cadenas | Máquinas simultáneas | Minutos de certificación | Entregas de proyecto | Unidades transportadas exigidas |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | 4 | 100 | 4 | — | — | — | — |
| 2 | 3 | 190 | 9 | — | — | — | — |
| 3 | 2 | 100 | 14 | 6 | 2 | 120 | — |
| 4 | 2 | 255 | 33 | 16 y 20 | 3 + 3 | 500 | 240 |
| 5 | 3 | 50 | 18 | — | — | — | — |
| 6 | 3 | 38 | 21 | 32 | 4 | 240 | 640 |
| 7 | 5 | 72 | 25 | 38 | 4 | 240 | 1.920 |
| 8 | 7 | 9 | 10 | 48 | 5 | 720 | 1.200 |
| 9 | 4 | — | — | 64 | 10 | 2.680 | 2.400 |

Productos incluye el resultado y los insumos únicos de toda la carga de fase. Excluye kits, investigación y proyectos. Entregas suma superficie y órbita. Transporte mide descargas válidas, que pueden servir también a una entrega. Evitar sumar las columnas como coste total. Las ventanas perfectas ocupan 31 minutos secuenciales en una campaña nueva. Pueden coincidir con otras actividades.

## Dónde intervenir

1. **Falso final, prioridad máxima.** [CampaignSystem](../src/server/campaign/CampaignSystem.ts) marca completada la fase 4 y cada expansión. [El HUD](../src/client/campaign/CampaignHud.ts) suprime la próxima acción y muestra la insignia. [El Nexo](../src/client/campaign/cargoPanel.ts) ofrece iniciar la siguiente fase. Mantener el estado de guardado y cambiar la presentación a «Fase completada · Activa la fase 5 en el Nexo», con el número correspondiente hasta la 9. Medir cuántos encuentran la continuación sin ayuda.
2. **Aprendizaje inicial.** [La detección](../src/server/campaign/detect.ts) acredita la primera cinta por su destino aun vacía. En fase 3 basta colocar el manufacturador y cumplir la condición energética. El primer transporte aceptado y el primer producto real son mejores indicadores de aprendizaje. Hacerlos visibles sin bloquear partidas previas. En fase 2 observar si se entiende el arranque de la bomba antes de pedir vapor, gases y protección.
3. **La fase 4 concentra el salto.** Dos certificaciones, fisión, tren y dron, más el estreno petroquímico. [La comprobación de salidas](../src/server/petro/process.ts) incluye cualquier planta activa de la sala. Más de cinco segundos de bloqueo acumulado invalidan el minuto, incluso en plantas ajenas al proyecto. Una media energética de 3 MW cumple el contador aunque haya cortes. Mostrar máquina, intervalo y causa en I. Probar una planta remota bloqueada por otro jugador.
4. **Respiro tras la fase 4.** La fase 5 introduce refrigeración y confinamiento. La ruta más amplia de un solo producto pasa de 17 a 18 productos. Mantener el respiro para aprender física. En fase 7 el transporte se triplica frente a la 6. En la 8 comprobar que un jugador sepa conectar los siete hitos orbitales con las entregas del astillero.
5. **La escala es real, la integración se demuestra parcialmente.** [El servidor](../src/server/machines/power.ts) cuenta fabricantes y plantas activas con suministro de al menos 90 %. El Faro exige 64 durante 45 segundos acumulados de cada minuto durante diez minutos consecutivos. Las cinco salidas finales requieren unas 17 máquinas nominales dedicadas según UX5, antes de proveedores. Las restantes pueden trabajar en otras cadenas. Un minuto fallido reinicia la racha. Conviene enseñar la contribución de cada línea y conservar libertad de diseño.
6. **Prueba de acumulación.** Las siete certificaciones aceptaron todas las entregas y transportes al inicio, seguidos de minutos válidos con producción registrada en ráfagas. [Industry](../src/server/industry/Industry.ts) comprueba acumulados orbitales al cierre de cada minuto. El stock adelantado cubre ventanas futuras. La prueba aísla los contadores, no demuestra una fábrica física autosuficiente. Conservar reservas como estrategia y probar un reto de reposición después de una perturbación. El [test existente del Faro](../tests/server/industry/beacon.test.ts) alimenta máquinas y vacía salidas desde el propio test.
7. **Tecnologías candidatas a observación.** Once ramas quedan fuera de las rutas estándar de producto del script. Varias se usan por objetivos, transporte o edificios. Priorizar lógica, robótica, alta tensión y ciclo combinado para medir investigación, colocación y uso efectivo. Probar si ayudan a resolver una parada o ampliar producción antes de hacerlas obligatorias.
8. **Final y repetición.** [Primer amanecer](../src/shared/horizon/dawn.ts) ya pide sincronización, refrigeración y uso energético. Tras el Faro, [los contratos](../src/shared/industry/contracts.ts) conservan las cinco cuotas y 64 máquinas, bajan a cinco minutos y reducen tren y dron a la mitad. La entrega combinada pasa de 2.680 a 580, luego 1.750 en la repetición 10 y 6.950 en la 50. La bonificación del manufacturador pasa de 21,88 % a 23,53 % tras el primer repetible. Alternar retos de red aislada, recuperación de cortes y transporte con capacidad limitada. Medir cuántas repeticiones provocan rediseños voluntarios.

## Validación antes de prometer 100 horas

Seguir el [piloto de G15](ROADMAP-G15-G20.md) con consentimiento. Separar seis sesiones individuales y dos parejas. Objetivos del piloto: seis de ocho primeras líneas entregando en 20 minutos y ocho de diez personas capaces de explicar el siguiente objetivo. Registrar tiempo activo por jugador y tiempo de colonia por separado, excluyendo inactividad. Seguir las mismas colonias durante varias sesiones.

- Inicio: primera entrega automática, primera avería resuelta sin ayuda y vuelta voluntaria en siete días.
- Fases 2 a 4: tiempo montando frente a esperando, pérdidas de racha por causa, intentos por certificación y paso de la 4 a la 5.
- Fases 5 a 9: distinguir tiempo de rediseño, exploración y espera. Registrar abandonos y partidas aún abiertas junto con las completadas.
- Después del Faro: primer contrato repetido, ampliaciones voluntarias y regreso a 30 días. Informar por separado de quienes superan 100 horas y de la mediana de campaña. Un piloto pequeño detecta fricción, sin establecer una duración representativa.

**Criterio para G16.** Con el mismo déficit de circuitos, preparar una cinta saturada, una entrega tardía y una rama desconectada. Comprobar si el jugador encuentra el origen, lo comparte y confirma la recuperación en el siguiente minuto. Aprovechar P para localizar e I para explicar la evolución.
