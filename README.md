<img src="assets/icon.svg" width="64" height="64" alt="">

# Estrato

Juego web de construcción de fábricas en primera persona, **cooperativo desde el día 0**, en un **mundo procedural infinito**.
Three.js + shaders propios · servidor autoritativo con Bun · sin assets externos (todo procedural).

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
    world/                WorldScene + streaming/ terrain/ physics/ rock/ vegetation/ deposits/ grass/ water/
tests/                    codebase (tamaño/estructura), shared/, server/, support/
```

### Decisiones de rendimiento
- Paso de simulación fijo + render interpolado: física estable a cualquier Hz.
- Césped: una sola draw call instanciada; envuelve toroidalmente alrededor de la cámara en el vertex shader y lee alturas de una textura → cero trabajo de CPU por frame.
- Viewmodel: compresión de profundidad en el vertex shader → nunca atraviesa paredes, sin pase extra.
- Post en un único pase fusionado (bloom + tonemapping + viñeta) sobre buffer half-float.
- Resolución dinámica: baja la escala si el frame supera ~19 ms y la recupera con margen.
- Red: movimiento binario a 20 Hz, broadcast con pub/sub nativo de Bun, interpolación con reloj de servidor estimado.
