<img src="assets/icon.svg" width="64" height="64" alt="">

# Estrato

Juego web de construcción de fábricas en primera persona, **cooperativo desde el día 0**, en un **mundo procedural infinito**.
Three.js + shaders propios · servidor autoritativo con Bun · casi todo procedural (árboles, rocas, ramas y plantas se modelan con Blender desde un script).

## Arrancar

```bash
bun install
bun run dev          # http://localhost:3000  (cliente + servidor co-op con HMR)
```

Co-op: abre `http://<host>:3000/?room=mi-sala` en varias máquinas/pestañas. Con `&sandbox=1` (o la casilla "Modo libre" del menú) una sala **nueva** nace con todas las recetas desbloqueadas; una sala guardada conserva su modo.

| Script | Qué hace |
|---|---|
| `bun run dev` | Servidor de desarrollo con hot reload |
| `bun run start` | Producción |
| `bun run typecheck` | TypeScript estricto |
| `bun run lint` / `bun run format` | Biome: lint (sin `any`) y formato (120 columnas) |
| `bun test` | Tests de protocolo, mundo, sala co-op y tamaño de archivos |
| `bun run check` | Todo lo anterior junto (úsalo antes de cada commit) |

### Convenciones
- **Archivos pequeños**: máximo 200 líneas, una responsabilidad por archivo. Un test (`tests/codebase.test.ts`) falla si alguno se pasa.
- **Tipado estricto**: sin `any` ni `as unknown as` (Biome lo bloquea). Mensajes de red y eventos tipados de punta a punta.
- **GLSL en módulos propios** (`*.glsl.ts`, `*Shader.ts`) separado de la lógica.

Parámetros de URL para desarrollo: `quality=low|medium|high`, `pr=1` (pixel ratio máx.), `bloom=0|1`, `aa=0|1`, `shadow=2048`, `grass=8`.

## Controles

WASD moverse · Shift correr · Espacio saltar · Ctrl/C agacharse · Clic minar / talar · E recoger ramas / abrir máquina · Q computadora de muñeca · M mapa táctico · K tecnologías · T marcar un punto · V escanear yacimientos (mantener V: cambiar entre Ferrita, Carbón, Cobre y Titanio) · F inspeccionar herramienta · H/1 guardar herramienta · Tab jugadores · F3 rendimiento

Construyendo: Clic colocar · R / rueda girar · F invertir el sentido de un elevador de cinta · Clic derecho o Q cancelar. Tendiendo cinta: R cambia entre cinta normal y Mk2 si llevas las dos; apuntando a una cinta normal con cintas Mk2, Clic la mejora y E la quita. Con cimientos, rampas y muros: mantener X desmonta la pieza apuntada.

## Ciclo de juego

1. **Recolectar**: mena de ferrita, carbón y mena de cobre con el pico (los 3 yacimientos iniciales son de ferrita; fuera de ellos, cerca de un 45 % son de ferrita, un 25 % de carbón y un 30 % de cobre, y alrededor del inicio siempre hay carbón y cobre). El cobre se reconoce de lejos: roca casi negra con vetas verdes y racimos de malaquita. El **escáner** (V) lanza un pulso que marca durante 10 s los 3 yacimientos más cercanos del recurso elegido a menos de 320 m, con una columna de luz y su distancia; manteniendo V se alterna entre Ferrita, Carbón y Cobre; talando árboles (5 golpes aprox.) consigues troncos y ramas, y los árboles **no vuelven a crecer**. También quedan algunas ramas sueltas por el suelo (E).
2. **Fabricar** desde la computadora de muñeca (Q): un holograma proyectado desde el brazo con páginas Fabricar (categorías, planos, costes, cola de 8 trabajos cancelables), Inventario, Equipo y Máquina. Recetas en `shared/data/recipes.ts`.
3. **Colocar** máquinas (Inventario → Colocar, hasta 20 m): un holograma verde/rojo muestra dónde se puede construir, con flechas en sus bocas (ámbar ENTRADA hacia dentro, cian SALIDA hacia fuera; también hay franjas de esos colores en las bocas construidas). Las máquinas tienen escala industrial y un faldón enterrado de 0,8 m: no se pueden poner donde una esquina quedaría por encima de él; los compañeros ven tu vista previa con tu color y nombre, y cualquiera puede marcar un punto con T. Las reglas (`shared/rules/placement.ts`) son las mismas en cliente y servidor.
4. **Conectar**: el cable es un objeto (2 rollos por 3 de ferrita). Desde el inventario o la página de una máquina eliges "Tender cable": clic en una máquina y clic en otra; cada rollo cubre 4 m y un tramo llega hasta 30 m (`shared/rules/wiring.ts`). Para llegar más lejos, los **postes eléctricos** (6 ferrita + 1 cable): con el modo cable activo, clic en el suelo coloca un poste y lo conecta, y la línea sigue desde él. Conexiones máximas: extractor 1, fundidora 1, ensamblador 1, generador 4, poste 4 (el almacén no lleva cable). Quitar un cable o desmontar devuelve los rollos.
5. **Redes**: todo lo unido por cables es una red (`shared/rules/network.ts`). Sus generadores con combustible suman potencia; si no alcanza, todas las máquinas de la red van más lentas por igual. Cortar un tramo divide la red.
6. **Automatizar**: el extractor se ancla sobre un yacimiento y llena su almacén interno (60 u.) mientras su red tenga energía, con lo que dé ese yacimiento (mena de ferrita, carbón o mena de cobre). El generador quema ramas (15 MJ), troncos (70 MJ) o carbón (120 MJ). Con E se abre su página: estado, recoger, cargar combustible, cable, desmontar.
7. **Fundir**: la **fundidora** (25 mena + 10 ramas, consume 60 kW) convierte mena de ferrita en **lingotes de ferrita** y mena de cobre en **lingotes de cobre**, a 30/min, el mismo ritmo que un extractor; cambia de receta sola cuando entra otro mineral con la entrada vacía. Se carga con mena desde su página y se recogen los lingotes; solo consume energía cuando tiene mena y hueco en la salida (60 + 60 u.). Las recetas de fundición son una tabla en `shared/data/production/smelting.ts`: otro mineral es otra fila.
8. **Almacenar**: el **almacén** (Logística: 20 lingotes + 4 troncos) guarda hasta 600 u. entre todos los objetos y es compartido: lo que guarda uno lo retira otro. No usa energía.
9. **Bocas**: cada máquina declara sus bocas de entrada/salida (`ports` en `shared/data/machines.ts`, todas a 0,9 m, por encima del césped; la de arriba del elevador, un piso más alta), alineadas con las bocas de los modelos (un test compara ambas). Extractor: salida; generador: entrada; fundidora, almacén y soporte: entrada y salida; divisor: 1 entrada y 3 salidas; unificador: 3 entradas y 1 salida; ensamblador: 2 entradas (A y B, juntas en su lado -X) y 1 salida. Con varias del mismo tipo se numeran (SALIDA 1, 2, 3) en el holograma de construcción, que también muestra el resumen ("1 ENTRADA · 3 SALIDAS") y gira con R. Al tender cinta solo se apunta a bocas que dan hacia el jugador, nunca a la que queda oculta detrás de la máquina.
10. **Cintas transportadoras** (Logística: 2 lingotes → 2 cintas; cada cinta cubre 2 m, un tramo mide de 1,5 a 28 m). "Tender cinta" desde el inventario o desde la página de una máquina (por boca): clic en una boca y luego en una del otro tipo, en cualquier orden (balizas cian = salida, ámbar = entrada). El holograma sigue la misma curva que medirá el servidor (`shared/rules/beltCurve.ts`, Bézier que sale y entra por la dirección de cada boca, 0,35 m sobre el terreno), verde con su longitud y coste o rojo con el motivo (`shared/rules/belts.ts`: una cinta por boca, distancia, pendiente máx. 0,6, cintas suficientes). Desde una salida, clic en el suelo coloca un **soporte** (+1 cinta) y la línea sigue desde él. Los objetos avanzan a 1,5 m/s separados 0,75 m: el extractor da lo que saca (mena o carbón) y la fundidora sus lingotes, y los soportes pasan lo que les llega, aunque el final de la línea no lo acepte; el almacén, que guarda de todo, solo envía lo que acepta el final de la línea. Entregan en la fundidora (mena de su receta), el ensamblador (los ingredientes de su receta), el almacén (todo) o el generador (combustible). Si el destino está lleno, o no acepta lo que llega (carbón en una fundidora), la cinta se detiene en cola delante de él y sigue cuando hay hueco o cuando cambias el final de la línea. E sobre una cinta (en modo cinta) o "Quitar" en la página la retira y devuelve sus cintas y lo que lleve encima; desmontar una máquina retira sus cintas y los soportes que queden sueltos. Si no cabe en el inventario, no se quita nada.
11. **Divisor y unificador** (Logística: 6 lingotes + 2 cintas cada uno; sin energía, guardan 1 objeto). El **divisor** recibe una cinta por detrás y reparte entre sus 3 salidas (frente y lados) por turnos, 1 → 2 → 3; se salta las salidas sin cinta o atascadas, así la línea no se para mientras quede una libre: un extractor de carbón y un divisor alimentan varios generadores. El **unificador** toma de sus 3 entradas por turnos y lo manda todo por la salida del frente (varias fundidoras o extractores a un almacén). El turno lo lleva cada máquina en el servidor (`server/belts/routers.ts`), así la primera cinta tendida no se lo lleva todo; no se guarda (tras reiniciar empieza por la boca 1). Su página muestra las 4 bocas con su cinta o el botón para tender una. Desmontarlos devuelve el kit, el objeto que guarden y sus cintas con lo que lleven.
12. **Ensamblar**: el **ensamblador** (Extracción: 20 lingotes de ferrita + 12 de cobre + 6 cables; consume 120 kW, 1 cable) es la primera máquina de 2 entradas → 1 salida. En su página (E) se elige la receta: **Viga de Acero** (2 lingotes de ferrita + 1 carbón, 4 s) o **Circuito** (1 lingote de ferrita + 2 de cobre, 4 s), 15/min a plena potencia (tabla en `shared/data/production/assembling.ts`). Cada ingrediente entra por cualquiera de sus dos bocas, por cinta o a mano (botón Cargar), con un tope de 60 u. por ingrediente: uno lleno nunca bloquea al otro. Solo consume energía con receta, ambos ingredientes y hueco en la salida (60 u.); la pieza sale por cinta o con Recoger. Cambiar de receta devuelve los ingredientes al inventario (si no caben, no cambia); lo fabricado se queda para recoger. Ejemplo: extractor de ferrita → fundidora → boca A y extractor de cobre → fundidora → boca B, salida → almacén: circuitos sin tocar nada. El ciclo de fundidora y ensamblador es uno solo (`shared/rules/production.ts`), que también leen su página y su pantalla.
13. **Pantallas**: extractor, fundidora, generador, almacén, ensamblador, bomba, turbina y nexo llevan una pantalla integrada (1,4 × 0,7 m a la altura de la vista) con su estado en vivo, legible a varios metros: banda verde trabajando, ámbar en espera / baja potencia / lleno, roja sin red o sin combustible; cifras grandes y una barra (`client/machines/MachineScreen.ts`, textos en `machineStatus.ts`). Cada pantalla solo se redibuja cuando cambia lo que muestra.
14. **Humo y sonido** (solo cliente): las máquinas que trabajan echan humo y suenan. El generador saca humo oscuro por la chimenea, más denso y alto cuanto más se le pide; la fundidora, humo gris cálido y alguna brasa que sube; el extractor levanta polvo del color de lo que perfora (ferrita, carbón o cobre) junto a la broca y bajo el borde de su base; y cada golpe de la prensa del ensamblador lanza chispas. Son dos pools fijos de partículas instanciadas (`client/machines/fx/`) que la brisa arrastra en la misma dirección que mece la hierba; se emiten a menos de 180 m (desde 90 m, la mitad) y la columna se disipa sola al parar. Los hologramas no echan humo. Sonido 3D (`client/audio/MachineAudio.ts`): 7 voces HRTF se reparten entre las máquinas en marcha más cercanas, audibles hasta 38 m y con fundido al entrar y salir. Generador: motor grave de 50–75 Hz que sube con la carga, con escape. Extractor: motor y golpeteo de la broca. Fundidora: rugido de quemador sobre un zumbido de 100 Hz. Ensamblador: servo con un golpe neumático en cada prensada. Bomba: motor eléctrico y agua corriendo. Turbina: un silbido que sube con la carga sobre el siseo del vapor, que sale en una columna blanca alta por su torre. Construir suena a anclaje pesado con silbido hidráulico, desmontar a desenganche metálico descendente (en 3D, también para los compañeros), y conectar un cable o una cinta a un chasquido mecánico.
15. **Agua y vapor**: la **bomba de agua** (Energía: 4 vigas + 10 lingotes de cobre + 2 circuitos) es una plataforma flotante: solo se coloca sobre agua de al menos 0,35 m de fondo ("Debe ir en el agua") y queda a nivel del mar (`machineGroundY` en `shared/rules/placement.ts`). Con energía (45 kW, 1 cable) llena su depósito de 30 L a 2 L/s (120 L/min) y deja de consumir cuando no tiene adónde mandarla. La **turbina de vapor** (Energía: 10 vigas + 6 circuitos + 15 lingotes de cobre; en tierra firme, hasta 4 cables) da 720 kW: quema combustible como el generador (a mano o por cinta en su boca frontal) y además gasta agua de su caldera de 30 L, 1 L/s a plena carga; sin agua no genera. Cada generador o turbina de una red aporta su propia potencia y reparten la carga. La **tubería** (Logística: 2 lingotes de ferrita + 1 de cobre → 2; cada una cubre 2 m, un tramo mide de 1,5 a 32 m y sube hasta 1,2 m por metro) se tiende como el cable: "Tender tubería" desde el inventario o la página de una bomba, turbina o soporte, clic en una y clic en otra; clic en el suelo coloca un **soporte de tubería** (+1 tubería) y la línea sigue desde él, que admite hasta 4 tramos para ramificar. Bomba y turbina tienen una brida azul (1 tubería cada una) que debe dar hacia el tramo (`shared/rules/pipes.ts`). Todo lo unido por tuberías es una red de agua (`server/pipes/PipeSim.ts`): el agua de sus bombas se reparte a partes iguales entre las calderas con hueco, y las tuberías se iluminan en azul mientras pasa agua. Una bomba alimenta dos turbinas a plena carga. Para arrancar, un generador conectado a la red alimenta la bomba hasta que la turbina tiene agua; desde ahí la turbina mantiene su propia bomba. E sobre una tubería (en modo tubería) o "Quitar" en la página la retira; desmontar una máquina retira sus tuberías y los soportes sueltos, devolviéndolo todo.

16. **Zonas tóxicas, salud y equipo**: más allá de 160 m de la base hay bolsas de gas tóxico (`shared/world/toxicity.ts`, determinista: el aire es tóxico por encima de 0,35). Cada mundo garantiza una, en tierra firme, a 240–285 m de la base, y los yacimientos dentro del gas son siempre de **titanio** (mena de titanio → lingote en la fundidora, 3 s), con uno garantizado en esa bolsa. El gas se ve de lejos: una bruma amarillo-verdosa a ras de suelo (`client/world/hazards/ToxicGas.ts`), y dentro la niebla espesa y se tiñe. La **salud** (0–100) la lleva el servidor (`server/survival/HazardSystem.ts`): sin protección el gas quita 16–22 PS/s (más cuanto más espeso) y, al llegar a 0, el jugador se despierta en la base con toda la salud y todo lo que llevaba; en aire limpio o filtrado se recupera a 8 PS/s. El **Respirador R-7** (Fabricar › Equipo: 4 circuitos + 2 vigas + 10 carbón, 6 s) se equipa en la ranura ROSTRO de la pestaña Equipo, o con EQUIPAR en el inventario, y protege al 100 % (`server/survival/GearSystem.ts`; el equipo se guarda por nombre como el inventario y los compañeros ven la máscara puesta). HUD: barra de salud, viñeta verde que late más rápido cuanto menos salud, alerta "ATMÓSFERA TÓXICA · EQUIPA UN RESPIRADOR" con contador Geiger y alarma, o "FILTRO ACTIVO · PROTEGIDO" en verde.
17. **Mapa táctico** (M, o la pestaña MAPA de la computadora; solo cliente, `client/holo/map/`): el terreno determinista dibujado en tiles de 128 m (64 px, caché LRU, como mucho 2 tiles nuevos por frame): agua azul más oscura cuanto más honda con la orilla clara, tierra en verdes de radar con sombreado de relieve, curvas de nivel cada 4 m (más marcadas cada 20 m), bosques más verdes y el gas tóxico rayado en verde ácido. Encima, en vivo: cables, cintas y tuberías; las máquinas con su estado (verde trabajando, ámbar en espera, rojo sin energía o parada); los yacimientos que conoces (pasando a menos de 70 m o barriéndolos con el escáner V; se recuerdan por sala en el navegador); tú y tus compañeros como flechas orientadas (fijadas al borde si quedan fuera) y los pings activos. Rueda: zoom suave de 100 a 900 m de ancho alrededor del cursor. Arrastrar: mover el mapa. Clic corto: ping para todos en ese punto (el mismo mensaje que T). CENTRAR, Espacio o C vuelven a seguirte. El panel lateral tiene la leyenda, interruptores de capas y las coordenadas, la distancia y el aire bajo el cursor.

18. **Progresión cooperativa** (K, o la pestaña TECNOLOGÍA): un árbol de tecnologías compartido por toda la sala y guardado con ella (`shared/data/tech.ts`, data-driven: cada tecnología tiene requisitos, coste en materiales y las recetas que desbloquea por su campo `tech` en `recipes.ts`). Desde el inicio se fabrican generador, extractor, cable, poste, fundidora y el **Nexo de investigación** (Construcción: 15 mena + 6 ramas). Árbol: **Logística básica** (30 lingotes → almacén y cinta) → **Distribución industrial** (40 lingotes + 16 cintas → divisor y unificador) **Ensamblaje y Electrónica** (50 lingotes de ferrita + 40 de cobre → ensamblador) y **Arquitectura industrial** (40 lingotes + 10 troncos → cimiento, rampa y muro) → **Energía a Vapor** (20 vigas + 15 circuitos + 30 cobre → tubería, bomba y turbina) y **Supervivencia Tóxica** (16 circuitos + 12 vigas + 40 carbón → respirador); Distribución + Supervivencia Tóxica → **Logística avanzada** (25 titanio + 20 circuitos + 20 vigas → cinta Mk2, divisor inteligente y elevador de cinta); **Enlace de Estrato** (50 titanio + 40 circuitos + 40 vigas), el hito que cierra la primera fase. Cualquier jugador fija la investigación activa con INVESTIGAR; lo entregado a cada tecnología se guarda aparte, así que cambiar de investigación no pierde nada. Se entrega en cualquier Nexo (todos alimentan la misma investigación): a mano desde su página (E: barra por material, ENTREGAR por material o "ENTREGAR TODO LO QUE TENGO"; solo se toma lo que falta) o **por cinta** por sus 2 bocas de entrada, que solo aceptan lo que aún falta (un almacén al otro extremo solo manda eso, contando lo que ya va de camino). La entrega que completa una tecnología la desbloquea al instante para todos: cartel y acorde de logro, y nuevos planos en Fabricar. El servidor rechaza fabricar recetas no investigadas (`server/tech/TechSystem.ts`); Fabricar las sigue mostrando, con "Requiere: …" y un atajo al árbol. HUD: tarjeta de objetivo arriba a la derecha con los materiales que faltan. El Nexo (`tools/blender/machines/nexus.py`) no necesita energía; su anillo escáner gira mientras hay investigación y su pantalla muestra la tecnología activa y su %. En una sala sandbox todo está desbloqueado.

19. **Construcción modular** (Fabricar › Construcción, tras investigar Arquitectura industrial): **Cimiento 8×8** (4 lingotes; losa de 1 m con zapatas de 3 m que salvan la pendiente), **Rampa 8×8** (4 lingotes; sube 2 m a 14°: dos rampas, un piso) y **Muro 8×4** (3 lingotes). Desde el inventario, CONSTRUIR abre el modo de piezas: el holograma encaja donde lo hará el servidor (`shared/rules/structures.ts`, mismas reglas en ambos lados). Apuntando cerca de otra pieza encaja en su rejilla de 8 m, a ras de su superficie; una rampa sube 2 m desde su vecina o baja hasta ella según hacia dónde mire (R), así que se encadenan. Los muros van sobre el borde de un cimiento o encima de otro muro (+4 m), y un cimiento apuntado sobre un muro es el piso de arriba. Suelta, una pieza va a la rejilla libre de 2 m, con la losa justo por encima del terreno más alto bajo ella (se sube andando); en el agua flota a nivel del mar, para muelles y puentes. No se construye sobre árboles, yacimientos ni máquinas. Encima de un cimiento se colocan máquinas, postes y soportes de cinta o de tubería (no extractores ni bombas): sin comprobar pendiente ni agua, a la altura de la losa (`y` de la máquina, guardada en la sala), en pasos de 1 m y 45°, y pueden ocupar varios cimientos a la misma altura; las cintas y tuberías salen de esa altura. Mantener X sobre una pieza (en el modo de piezas) la desmonta y la devuelve, salvo que tenga algo encima: una máquina en un cimiento, un muro en su borde, o un muro o un piso sobre un muro. En el cliente, todas las piezas se dibujan con 4 mallas instanciadas (`client/structures/`), las zapatas solo bajo losas cerca del suelo, la hierba no asoma bajo ellas y el mapa táctico las muestra en gris. El jugador anda sobre losas pegadas sin juntas, sube las rampas sin tropiezos y los muros le cortan el paso; si queda dentro de una losa (al construirla donde está), sube a ella.
20. **Logística avanzada** (Fabricar › Logística, tras investigar Logística avanzada). **Cinta Mk2** (1 lingote de titanio + 1 viga → 2, 2 s): el doble de rápida (3 m/s frente a 1,5; `beltSpeed(tier)` en `shared/rules/belts.ts`, la usan la simulación y el dibujo), así que una línea llena mueve 4 objetos/s en vez de 2. Se tiende igual que la normal (R alterna si llevas las dos); los soportes intermedios cuestan siempre una cinta normal. Una cinta normal se **mejora en el sitio** apuntándola en modo cinta con cintas Mk2 (Clic): cobra las Mk2, devuelve las normales y los objetos que lleva siguen encima. Al quitarla devuelve cintas Mk2. Se ve con raíles claros de titanio y galones cian y violeta que corren al doble. **Divisor inteligente** (8 lingotes de ferrita + 4 circuitos + 4 de titanio, 4 s): como el divisor, pero cada salida (Recto, Izquierda, Derecha) tiene una regla elegida en su página: CUALQUIERA, EXCEDENTE, CERRADA o un objeto concreto (flechas ◀ ▶). Cada objeto va antes a una salida de su objeto; si no hay o están atascadas, a una CUALQUIERA; y solo si todas esas están atascadas, al EXCEDENTE; CERRADA no recibe nunca. Dentro de un mismo rango reparte por turnos (`server/belts/routers.ts`), y un almacén en la entrada solo manda lo que alguna salida acepta. **Elevador de cinta** (6 vigas + 4 cintas + 2 de titanio, 4 s): torre de 5,5 m con una boca abajo detrás y otra 4 m más arriba delante, justo a la altura de las cintas de un piso de cimientos sobre muros. Pasa hasta un objeto por tick, como un soporte, con su cadena animada. Sube por defecto; F al colocarlo, o el botón de su página (solo sin cintas puestas), lo invierte para bajar, y las marcas ENTRADA/SALIDA se intercambian en vivo. Todos los sitios que preguntan si una boca es entrada o salida usan `portKindOf` (`shared/data/ports.ts`).

## Mundo

- Infinito y determinista: cada sala tiene una semilla (`roomSeed(nombre)`); servidor y clientes generan lo mismo en cualquier coordenada sin transferir el mapa.
- Yacimientos por **regiones de 192 m**, vegetación/rocas/ramas por **chunks de 64 m**. Los ids codifican su origen, así el servidor valida cualquier acción regenerando solo ese trozo.
- El servidor guarda únicamente **cambios** (yacimientos minados, ramas recogidas, árboles talados, máquinas, cables, cintas con los objetos que llevan, tuberías y el agua de bombas y turbinas, inventarios y el equipo puesto) y los **persiste en SQLite** (`bun:sqlite`, `data/estrato.sqlite`, o la ruta de `ESTRATO_DB`): al abrir la sala, cada 15 s, al cerrarla, al apagar el servidor y antes de cada recarga en caliente. Cada sala es una fila con su JSON, con versión de formato (`SAVE_VERSION` 8 en `server/persist/roomSave.ts`: la 8 añade el nivel de las cintas, los filtros del divisor inteligente y el sentido del elevador) y se siguen cargando las salas de la 1 a la 7.
- No hay cuentas: el inventario se guarda **por nombre de jugador** dentro de cada sala; al volver con el mismo nombre lo recuperas (la cola de fabricación pendiente se devuelve al inventario al salir).
- Cliente: streaming por presupuesto de ms/frame, LOD de terreno en 3 anillos con faldones, vegetación instanciada con 2 LODs.
- Modelos hechos en Blender (`assets/world/`), todos instanciados:
  - **Árboles**: 3 frondosos, 2 coníferas, 2 arbustos — troncos ramificados con raíces, copas de tarjetas de hojas con recorte alfa y núcleo opaco. El LOD lejano conserva la silueta con una fracción de los triángulos.
  - **Rocas**: canto rodado con musgo, roca fracturada, losa de estratos y menhir erosionado; esculpidas con fracturas, grietas y surcos, con musgo, líquenes y AO horneados. Dos LODs y colisión según su forma.
  - **Pilas de ramas** (recogibles): ramas con horquillas y muñones, cortes de madera clara, musgo y un tronco partido.
  - **Vegetación baja** (solo cliente, determinista): helechos con brotes enrollados en los bosques, hierba alta con espigas en los prados, manchas de margaritas, botones de oro y lupinos, y **setas bioluminiscentes** que laten al pie de los árboles. Se encogen al borde de su radio para no aparecer de golpe.

## Arquitectura

Organizado por **dominio**: cada carpeta agrupa una sola cosa (máx. 8 archivos; si crece, se divide en subcarpetas).

```
src/
  shared/                 Código común cliente/servidor (determinista)
    net/                  protocol: binario (movimiento) + JSON (eventos)
    data/                 constants, items, recipes, machines, tech, structures (registros data-driven); production/ (tablas de fundición y ensamblaje)
    rules/                placement (dónde puede ir cada máquina), wiring (cables), network (redes eléctricas), belts + beltCurve (cintas), pipes (tuberías), structures (encaje de cimientos, rampas y muros)
    util/                 math, noise (simplex), lruCache
    world/                terrain, worldgen, deposits, toxicity (zonas tóxicas), vegetation, ids
  server/                 Bun.serve + WebSocket pub/sub
    Room, RoomManager     sala co-op autoritativa (solo guarda cambios)
    state/                DepositLedger, BranchLedger, TreeLedger, CraftQueue, Inventories, GatherSystem, players
    persist/              RoomStore (SQLite) y roomSave (qué se guarda y cómo se restaura)
    machines/             BuildSystem (construir, vistas previas, marcas, tala), WireSystem (cables y postes), MachineUse (usar y desmontar), routerOps (filtros del divisor inteligente, sentido del elevador), MachineSim + consumers (redes, extracción, fundición)
    belts/                BeltSim (objetos en las cintas), BeltSystem (tender, soportes, quitar), beltIo (qué da y qué acepta cada máquina), routers (turnos de divisor y unificador)
    pipes/                PipeSim (redes de agua: bombas → calderas), PipeSystem (tender, soportes, quitar)
    survival/             GearSystem (equipar y guardar el respirador), HazardSystem (salud en el gas, desmayo y vuelta a la base)
    tech/                 TechSystem (investigación de la sala: activa, entregas a mano y por cinta, desbloqueos, sandbox)
    structures/           StructureSystem (colocar y desmontar cimientos, rampas y muros; guardado compacto)
  client/
    main.ts, Game.ts      arranque y raíz de composición (index.html, styles.css)
    app/                  ajustes persistidos, tipos globales
    core/                 Loop (paso fijo), Input, Events, Spring
    audio/ net/ session/  audio procedural (efectos, voces 3D de las máquinas), NetClient, sesión del jugador + handlers de red
    render/               Renderer (post HDR), Quality, Lighting, MenuCamera, InstancePool
      sky/                cielo + planetas (GLSL en *.glsl.ts)
    player/               PlayerController, CameraRig, colisión
      viewmodel/          brazos + pico: animation/ (poses, acciones, balanceo), rig/ (modelos, IK)
    remote/               otros jugadores: interpolación + avatar/ (rig, animación, nombre)
    systems/              minería y tala, interacción (E), construcción, tendido de cable, marcas (T), árboles cayendo, partículas
    scanner/              escáner de yacimientos (V, mantener V)
    items/                modelos de ítems (items.glb) para cintas, iconos y la vista 3D
    holo/                 computadora de muñeca: panel holográfico, UI en canvas, vista 3D, pages/, map/ (mapa táctico), tech/ (árbol, panel del Nexo)
    structures/           cimientos, rampas y muros: mallas instanciadas, colisión, modo de piezas, máscara de hierba
    machines/             modelos de máquinas, animación, cables, vistas previas de compañeros; fx/ humo, polvo y chispas
    belts/                cintas (malla, banda animada, objetos instanciados) y modo de tendido (BeltMode)
    pipes/                tuberías (malla con bridas, zancos y anillos azules con caudal) y modo de tendido (PipeMode)
    character/            traje: piezas de Blender, material del traje, pantalla de muñeca
    ui/                   hud/, menu/, styles/, dom
    world/                WorldScene + streaming/ terrain/ physics/ rock/ vegetation/ groundcover/ models/ deposits/ grass/ water/ hazards/ (gas tóxico)
tests/                    codebase (tamaño/estructura), shared/, server/, assets/ (glb), support/
tools/blender/            generador de modelos y atlas (Python dentro de Blender)
  character/              traje en primera y tercera persona → assets/character/character.glb
  structures/             cimiento (losa y zapatas), rampa y muro → assets/structures/structures.glb
  machines/               extractor, generador, poste, fundidora, almacén, soporte de cinta, divisor, unificador, ensamblador, bomba de agua, turbina de vapor, soporte de tubería, nexo de investigación, divisor inteligente (smart_splitter.py) y elevador de cinta (lift.py) → assets/machines/machines.glb
  items/                  mena, carbón, lingote, troncos, ramas, cable y cinta (models.py); cobre, lingote de cobre, viga, circuito, tubería y cinta Mk2 (metals.py); titanio, lingote de titanio y respirador (survival.py) → assets/items/items.glb
```

### Regenerar los modelos

`assets/world/world.glb` (todas las mallas) y `assets/world/foliage.webp` (atlas de hojas y flores) salen de `tools/blender/` y se regeneran con Blender (probado con 5.3) en modo sin interfaz, en unos 5 s:

```bash
blender -b -P tools/blender/build.py                      # escribe assets/world/
blender -b -P tools/blender/build.py -- --preview <dir>   # además renderiza vistas previas (EEVEE)
```

| Archivo | Qué define |
|---|---|
| `trees.py` | recetas de árboles (semillas, alturas, ramas, nº de hojas) |
| `rocks.py` | esculpido y pintado de las 4 rocas |
| `props.py` | pilas de ramas, helechos, hierba alta, flores y setas luminosas |
| `atlas.py` | hojas, frondas, briznas y flores modeladas en plano y renderizadas al atlas |
| `common.py` | piezas comunes: esqueleto con Skin, tarjetas, tornos, AO por rayos, diezmado |
| `preview.py` | renders de comprobación |

El personaje y las máquinas usan un kit de piezas de superficie dura (`tools/blender/kit.py`: biselados, tornos, carcasas, AO) y atributos por vértice que lee el material del traje (tinte del color del jugador, brillo, rugosidad, metal):

```bash
blender -b -P tools/blender/character/build.py -- [--preview <dir>]
blender -b -P tools/blender/machines/build.py -- [--preview <dir>]
blender -b -P tools/blender/items/build.py -- [--preview <dir>]
blender -b -P tools/blender/structures/build.py -- [--preview <dir>]
```

El juego busca las mallas por nombre (`<tipo>_<variante>_lod<n>[_<parte>]`); `tests/assets/worldModels.test.ts` falla si falta alguna. Si cambias el número de variantes, actualiza `VARIANTS` en `src/client/world/models/modelLibrary.ts`.

### Decisiones de rendimiento
- Paso de simulación fijo + render interpolado: física estable a cualquier Hz.
- Cimientos, rampas y muros: una malla instanciada por modelo (4 draw calls para cientos de piezas), reconstruida solo cuando cambian.
- Césped: una sola draw call instanciada; envuelve toroidalmente alrededor de la cámara en el vertex shader y lee alturas de una textura → cero trabajo de CPU por frame.
- Viewmodel: compresión de profundidad en el vertex shader → nunca atraviesa paredes, sin pase extra.
- Post en un único pase fusionado (bloom + tonemapping + viñeta) sobre buffer half-float.
- Resolución dinámica: baja la escala si el frame supera ~19 ms y la recupera con margen.
- Red: movimiento binario a 20 Hz, broadcast con pub/sub nativo de Bun, interpolación con reloj de servidor estimado.
