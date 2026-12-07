<img src="assets/icon.svg" width="64" height="64" alt="">

# Estrato

Juego web de construcción de fábricas en primera persona, **cooperativo desde el día 0**, en un **mundo procedural infinito**.
Three.js + shaders propios · servidor autoritativo con Bun · casi todo procedural (árboles, rocas, ramas y plantas se modelan con Blender desde un script).

## Arrancar

```bash
bun install
bun run dev          # http://localhost:3000  (cliente + servidor co-op con HMR)
```

Co-op: abre `http://<host>:3000/?room=mi-sala` en varias máquinas/pestañas.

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

WASD moverse · Shift correr · Espacio saltar · Ctrl/C agacharse · Clic minar · E recoger ramas · F inspeccionar herramienta · H/1 guardar herramienta · Tab jugadores · F3 rendimiento

## Mundo

- Infinito y determinista: cada sala tiene una semilla (`roomSeed(nombre)`); servidor y clientes generan lo mismo en cualquier coordenada sin transferir el mapa.
- Yacimientos por **regiones de 192 m**, vegetación/rocas/ramas por **chunks de 64 m**. Los ids codifican su origen, así el servidor valida cualquier acción regenerando solo ese trozo.
- El servidor guarda únicamente **cambios** (yacimientos minados, ramas recogidas, inventarios).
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
    data/                 constants, items (registro data-driven)
    util/                 math, noise (simplex), lruCache
    world/                terrain, worldgen, deposits, vegetation, ids
  server/                 Bun.serve + WebSocket pub/sub
    Room, RoomManager     sala co-op autoritativa (solo guarda cambios)
    state/                DepositLedger, BranchLedger, players
  client/
    main.ts, Game.ts      arranque y raíz de composición (index.html, styles.css)
    app/                  ajustes persistidos, tipos globales
    core/                 Loop (paso fijo), Input, Events, Spring
    audio/ net/ session/  audio procedural, NetClient, sesión del jugador + handlers de red
    render/               Renderer (post HDR), Quality, Lighting, MenuCamera, InstancePool
      sky/                cielo + planetas (GLSL en *.glsl.ts)
    player/               PlayerController, CameraRig, colisión
      viewmodel/          brazos + pico: animation/ (poses, acciones, balanceo), rig/ (modelos, IK)
    remote/               otros jugadores: interpolación + avatar/ (rig, animación, nombre)
    systems/              minería, interacción (E), partículas
    ui/                   hud/, menu/, styles/, dom
    world/                WorldScene + streaming/ terrain/ physics/ rock/ vegetation/ groundcover/ models/ deposits/ grass/ water/
tests/                    codebase (tamaño/estructura), shared/, server/, assets/ (world.glb), support/
tools/blender/            generador de modelos y atlas (Python dentro de Blender)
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

El juego busca las mallas por nombre (`<tipo>_<variante>_lod<n>[_<parte>]`); `tests/assets/worldModels.test.ts` falla si falta alguna. Si cambias el número de variantes, actualiza `VARIANTS` en `src/client/world/models/modelLibrary.ts`.

### Decisiones de rendimiento
- Paso de simulación fijo + render interpolado: física estable a cualquier Hz.
- Césped: una sola draw call instanciada; envuelve toroidalmente alrededor de la cámara en el vertex shader y lee alturas de una textura → cero trabajo de CPU por frame.
- Viewmodel: compresión de profundidad en el vertex shader → nunca atraviesa paredes, sin pase extra.
- Post en un único pase fusionado (bloom + tonemapping + viñeta) sobre buffer half-float.
- Resolución dinámica: baja la escala si el frame supera ~19 ms y la recupera con margen.
- Red: movimiento binario a 20 Hz, broadcast con pub/sub nativo de Bun, interpolación con reloj de servidor estimado.
